// EXPLI-03 · Archivo de la tarea (_tarea.csv): una fila por ensayo, por informe verbal y por
// bloque. Sin nombre, contacto ni número de ERLI (van en el archivo de datos personales).
// Tipos de fila (row_type):
//   trial          un ensayo (672 en una sesión completa)
//   verbal_report  un informe verbal (VR1–VR7, uno tras cada fase)
//   block_summary  un bloque (28): elecciones de cada clase y puntos al terminar el bloque
// Función de cada clase («role»), igual en las dos etapas, para analizarlas juntas:
//   best = casa / perro (+1) · delayed = coche / taza (−1 y +5 al final del bloque)
//   other1 = reloj / pantalla (−1) · other2 = silla / planta (−1)
// Se calcula a partir del registro bruto, así que también funciona con sesiones recuperadas.
// Las columnas se describen en protocolo.md, apartado 13.

import { deriveTables } from "./motor/datos/derive.js";
import { toCSV } from "./motor/datos/csv.js";

const DEMOGRAPHIC_FIELDS = [
  "age", "gender", "gender_otro", "education", "country_of_origin", "first_language", "macarthur_ladder",
  "employment", "handedness", "normal_or_corrected_vision", "colour_vision_difficulty", "previous_psych_experiments", "comments",
];
const ROLES = ["best", "delayed", "other1", "other2"]; // orden de phases[].options en config.js

const COLUMNS = [
  "row_type",
  "participant_code", "group", "language", "study_id", "study_version", "engine_version", "config_hash", "session_id", "is_test",
  "stage", "phase_number", "phase_id", "rule_present", "block_in_phase", "block_global", "trial_in_block", "trial_global",
  "exemplar", "position_best", "position_delayed", "position_other1", "position_other2",
  "chosen_class", "chosen_role", "chosen_position", "chosen_file", "rt_ms",
  "points_immediate", "total_points_after_trial",
  "delayed_choices_in_block", "delayed_points_in_block", "total_points_after_delayed",
  "n_best", "n_delayed", "n_other1", "n_other2", "prop_delayed", "total_points_end_of_block", "rule_click_latency_ms",
  "instruction_in_effect",
  ...DEMOGRAPHIC_FIELDS,
  "vr_number", "vr_text",
];
const CORNER_COLUMNS = { top_left: "option_top_left", top_right: "option_top_right", bottom_left: "option_bottom_left", bottom_right: "option_bottom_right" };

export default function exportar({ events, config }) {
  const t = deriveTables(events);
  const start = events.find((e) => e.type === "session_start");
  const demo = events.find((e) => e.type === "form_submitted" && e.form_id === "demograficos")?.values ?? {};
  const phases = config.phases.map((p) => p.id);
  const phaseCfg = Object.fromEntries(config.phases.map((p) => [p.id, p]));
  const roleOf = (phaseId, option) => ROLES[phaseCfg[phaseId].options.indexOf(option)] ?? null;
  const stageOf = (phaseId) => (phaseId.startsWith("Gen") ? "generalizacion" : "entrenamiento");
  const ruleIn = (phaseId) => Boolean(phaseCfg[phaseId].block_start_screen);
  // Latencia del clic en la regla de cada bloque (pantalla block_start:<fase>:<bloque>).
  const ruleLatency = {};
  for (const e of events) if (e.type === "screen_continue" && String(e.screen_id).startsWith("block_start:")) ruleLatency[e.screen_id] = e.latency_ms;

  const common = {
    participant_code: start.participant_id, group: start.condition, language: start.language,
    study_id: start.study_id, study_version: start.study_version, engine_version: start.engine_version,
    config_hash: start.config_hash, session_id: start.session_id, is_test: start.is_test,
  };
  const fixed = Object.fromEntries(DEMOGRAPHIC_FIELDS.map((f) => [f, demo[f] ?? null]));
  const phaseInfo = (id) => ({ stage: stageOf(id), phase_number: phases.indexOf(id) + 1, phase_id: id, rule_present: ruleIn(id) });
  const blockOf = (tr) => t.bloques.find((b) => b.block_index_global === tr.block_index_global);

  const rows = [];
  for (const tr of t.ensayos) {
    const blk = blockOf(tr);
    const opts = phaseCfg[tr.phase_id].options;
    const posOf = (role) => Object.keys(CORNER_COLUMNS).find((c) => tr[CORNER_COLUMNS[c]] === opts[ROLES.indexOf(role)]) ?? null;
    const isLast = tr.trial_index_block === phaseCfg[tr.phase_id].trials_per_block;
    rows.push({
      row_type: "trial",
      ...common,
      ...phaseInfo(tr.phase_id),
      block_in_phase: tr.block_index,
      block_global: tr.block_index_global,
      trial_in_block: tr.trial_index_block,
      trial_global: tr.trial_index_global,
      exemplar: tr.exemplar,
      position_best: posOf("best"), position_delayed: posOf("delayed"), position_other1: posOf("other1"), position_other2: posOf("other2"),
      chosen_class: tr.response_option,
      chosen_role: tr.response_option ? roleOf(tr.phase_id, tr.response_option) : null,
      chosen_position: tr.response_position,
      chosen_file: tr.response_stimulus_file,
      rt_ms: tr.latency_ms,
      points_immediate: tr.response_option ? tr.value_delivered_immediately : null,
      total_points_after_trial: tr.balance_available_after,
      delayed_choices_in_block: isLast ? blk?.[`n_choice_${opts[1]}`] ?? null : null,
      delayed_points_in_block: isLast ? blk?.value_delivered_at_block_end ?? null : null,
      total_points_after_delayed: isLast ? blk?.balance_available_end ?? null : null,
      instruction_in_effect: tr.instruction_id,
      ...fixed,
    });
  }

  for (const e of events) {
    if (e.type !== "form_submitted" || e.form_id !== "informe_verbal") continue;
    const n = Number(String(e.form_instance).replace(/\D/g, "")) || null; // VR1 … VR7 = tras la fase 1 … 7
    rows.push({
      row_type: "verbal_report",
      ...common,
      ...(n && phases[n - 1] ? phaseInfo(phases[n - 1]) : {}),
      ...fixed,
      vr_number: n,
      vr_text: e.values.response,
    });
  }

  for (const b of t.bloques) {
    const opts = phaseCfg[b.phase_id].options;
    const counts = Object.fromEntries(ROLES.map((r, i) => [`n_${r}`, b[`n_choice_${opts[i]}`] ?? 0]));
    rows.push({
      row_type: "block_summary",
      ...common,
      ...phaseInfo(b.phase_id),
      block_in_phase: b.block_index,
      block_global: b.block_index_global,
      ...counts,
      prop_delayed: b.n_responses ? Math.round((counts.n_delayed / b.n_responses) * 1e6) / 1e6 : null,
      delayed_points_in_block: b.value_delivered_at_block_end,
      total_points_end_of_block: b.balance_available_end, // incluye los +5 del bloque
      rule_click_latency_ms: ruleLatency[`block_start:${b.phase_id}:${b.block_index}`] ?? null,
      ...fixed,
    });
  }

  const now = new Date();
  const p = (x) => String(x).padStart(2, "0");
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
  const code = String(start.participant_id ?? "sin_codigo").replace(/[^A-Za-z0-9_-]/g, "_");
  return [{
    filename: `${start.is_test ? "PRUEBA_" : ""}${start.study_id}_${code}_${stamp}_tarea.csv`,
    content: toCSV(rows, COLUMNS),
    label: "Datos de la tarea (sin nombre, contacto ni ERLI)",
  }];
}
