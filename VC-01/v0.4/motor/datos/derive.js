// Tablas derivadas del registro bruto de eventos: sesiones, bloques, ensayos,
// consecuencias y eventos. Solo usan los eventos, de modo que una sesión recuperada del
// almacenamiento local se reconstruye igual que una terminada.

import { scoreItem } from "../nucleo/diferencial.js";
import { preferenceRanks } from "../nucleo/preferencia.js";

export function deriveTables(events, { localSaveStatus = null } = {}) {
  const start = events.find((e) => e.type === "session_start");
  if (!start) throw new Error("El registro no contiene session_start");
  const end = events.find((e) => e.type === "session_end") ?? null;
  const optionIds = Object.keys(start.config.options ?? {}); // motor 0.9.0: puede no haber alternativas
  const base = { session_id: start.session_id, participant_id: start.participant_id };

  // ---------- consecuencias ----------
  const consMap = new Map();
  for (const e of events) {
    if (e.type === "consequence_earned") {
      consMap.set(e.consequence_id, {
        ...base,
        consequence_id: e.consequence_id,
        contingency_id: e.contingency_id,
        option: e.option,
        source_response_id: e.source_response_id,
        origin_phase_id: e.phase_id,
        origin_block_index: e.block_index,
        origin_trial_index_global: e.trial_index_global,
        outcome_type: e.outcome_type,
        magnitude: e.magnitude,
        unit: e.unit,
        signed_value: e.signed_value,
        delay_mode: e.delay_mode,
        delay_seconds: e.delay_seconds,
        t_earned_ms: e.t_ms,
        state_final: "earned",
        t_delivered_ms: null,
        delivery_trigger: null,
        delivery_block_index: null,
        delivery_trial_index_global: null,
        wait_ms: null,
      });
    } else if (e.type === "consequence_pending") {
      const c = consMap.get(e.consequence_id); if (c) c.state_final = "pending";
    } else if (e.type === "consequence_delivered") {
      const c = consMap.get(e.consequence_id);
      if (c) {
        c.state_final = "delivered";
        c.t_delivered_ms = e.t_ms;
        c.delivery_trigger = e.delivery_trigger;
        c.delivery_block_index = e.block_index;
        c.delivery_trial_index_global = e.trial_index_global;
        c.wait_ms = round3(e.t_ms - c.t_earned_ms);
      }
    }
  }
  const consequences = [...consMap.values()];

  // ---------- ensayos ----------
  const trials = [];
  const trialByIndex = new Map();
  for (const e of events) {
    if (e.type === "trial_start") {
      const t = {
        ...base,
        phase_id: e.phase_id,
        block_index: e.block_index,
        block_index_global: e.block_index_global ?? null, // en el ensayo desde el motor 0.4.0
        trial_index_block: e.trial_index_block,
        trial_index_global: e.trial_index_global,
        trial_kind: e.trial_kind ?? "free",
        forced_option: e.forced_option ?? null,
        repetition: e.repetition ?? null,
        positions: e.positions.join("|"),
        option_left: e.positions.length <= 3 ? e.positions[0] : null,
        option_center: e.positions.length === 3 ? e.positions[1] : null,
        option_right: e.positions.length <= 3 ? e.positions[e.positions.length - 1] : null,
        response_window_ms: e.response_window_ms,
        trial_start_ms: e.t_ms,
        stimulus_onset_ms: null,
        response_id: null,
        response_option: null,
        response_position: null,
        response_ms: null,
        latency_ms: null,
        pointerdown_latency_ms: null,
        input_modality: null,
        is_switch: null,
        instruction_id: null,
        omitted: false,
        n_input_ignored: 0,
        contingencies_earned: "",
        value_delivered_immediately: 0,
        value_pending_created: 0,
        feedback_onset_ms: null,
        feedback_offset_ms: null,
        feedback_scheduled_ms: null,
        feedback_actual_ms: null,
        trial_end_ms: null,
        balance_available_after: null,
        balance_pending_after: null,
        n_incidents: 0,
        completed: false,
      };
      trials.push(t);
      trialByIndex.set(e.trial_index_global, t);
    }
  }
  let currentTrial = null;
  for (const e of events) {
    if (e.type === "trial_start") currentTrial = trialByIndex.get(e.trial_index_global);
    const t = e.trial_index_global != null ? trialByIndex.get(e.trial_index_global) : null;
    switch (e.type) {
      case "stimulus_onset": if (t) t.stimulus_onset_ms = e.t_ms; break;
      case "response":
        if (t) Object.assign(t, {
          response_id: e.response_id, response_option: e.option, response_position: e.position_label,
          response_ms: e.t_ms, latency_ms: e.latency_ms, pointerdown_latency_ms: e.pointerdown_latency_ms,
          input_modality: e.modality, is_switch: e.is_switch, instruction_id: e.instruction_id ?? null,
        });
        break;
      case "omission": if (t) t.omitted = true; break;
      case "input_ignored": if (currentTrial) currentTrial.n_input_ignored++; break;
      case "consequence_earned": {
        const tr = trialByIndex.get(e.trial_index_global);
        if (tr) {
          tr.contingencies_earned = tr.contingencies_earned ? `${tr.contingencies_earned}|${e.contingency_id}` : e.contingency_id;
          if (e.delay_mode !== "immediate") tr.value_pending_created = round3(tr.value_pending_created + e.signed_value);
        }
        break;
      }
      case "consequence_delivered":
        if (e.delivery_trigger === "immediate" && t) t.value_delivered_immediately = round3(t.value_delivered_immediately + e.signed_value);
        break;
      case "feedback_onset": if (t) { t.feedback_onset_ms = e.t_ms; t.feedback_scheduled_ms = e.scheduled_ms ?? null; } break;
      case "feedback_offset": if (t) { t.feedback_offset_ms = e.t_ms; if (t.feedback_onset_ms != null) t.feedback_actual_ms = round3(e.t_ms - t.feedback_onset_ms); } break;
      case "incident": if (t) t.n_incidents++; break;
      case "trial_end":
        if (t) Object.assign(t, { trial_end_ms: e.t_ms, balance_available_after: e.balance_available, balance_pending_after: e.balance_pending, completed: true });
        currentTrial = null;
        break;
    }
  }

  // ---------- bloques ----------
  const blocks = [];
  // Desde el motor 0.4.0 cada bloque ejecutado tiene un block_index_global único (también
  // en las repeticiones) y los ensayos lo llevan: se empareja por él. Con datos anteriores
  // (sin block_index_global en los ensayos) se empareja por fase y bloque, como antes.
  const trialsCarryBlock = trials.some((t) => t.block_index_global != null);
  for (const e of events) {
    if (e.type !== "block_start") continue;
    const bt = trialsCarryBlock
      ? trials.filter((t) => t.block_index_global === e.block_index_global)
      : trials.filter((t) => t.phase_id === e.phase_id && t.block_index === e.block_index);
    const resp = bt.filter((t) => t.response_option != null);
    const endEv = events.find((x) => x.type === "block_end" && x.block_index_global === e.block_index_global);
    const lats = resp.map((t) => t.latency_ms).filter((x) => x != null);
    const row = {
      ...base,
      phase_id: e.phase_id,
      block_index: e.block_index,
      block_index_global: e.block_index_global,
      block_kind: e.block_kind ?? "free",
      repetition: e.repetition ?? null,
      block_start_ms: e.t_ms,
      block_end_ms: endEv?.t_ms ?? null,
      n_trials: bt.length,
      n_responses: resp.length,
      n_omissions: bt.filter((t) => t.omitted).length,
    };
    for (const o of optionIds) {
      const n = resp.filter((t) => t.response_option === o).length;
      row[`n_choice_${o}`] = n;
      row[`prop_choice_${o}`] = resp.length ? round6(n / resp.length) : null;
    }
    // Cambios de alternativa dentro del bloque (el primero del bloque no cuenta).
    let switches = 0;
    for (let i = 1; i < resp.length; i++) if (resp[i].response_option !== resp[i - 1].response_option) switches++;
    row.n_switches_within_block = switches;
    row.latency_mean_ms = lats.length ? round3(lats.reduce((s, x) => s + x, 0) / lats.length) : null;
    row.latency_median_ms = lats.length ? round3(median(lats)) : null;
    row.value_delivered_immediately = round3(bt.reduce((s, t) => s + t.value_delivered_immediately, 0));
    row.value_delivered_at_block_end = endEv ? endEv.delivered_value : null;
    row.balance_available_end = endEv ? endEv.balance_available : null;
    row.balance_pending_end = endEv ? endEv.balance_pending : null;
    row.completed = Boolean(endEv);
    blocks.push(row);
  }

  // ---------- sesión ----------
  const env = start.environment ?? {};
  const count = (type) => events.filter((e) => e.type === type).length;
  const incidents = events.filter((e) => e.type === "incident");
  const last = events.at(-1);
  const respAll = trials.filter((t) => t.response_option != null);
  const session = {
    ...base,
    study_id: start.study_id,
    study_version: start.study_version,
    engine_version: start.engine_version,
    config_hash: start.config_hash,
    condition: start.condition,
    is_test: start.is_test,
    language: start.language,
    seed: start.seed,
    session_wall_start: start.session_wall_start,
    session_wall_end: end?.session_wall_end ?? null,
    end_reason: end?.reason ?? "no_registrado",
    duration_ms: last.t_ms,
    n_trials_planned: start.n_trials_planned,
    n_forced_trials_planned: start.n_forced_trials_planned ?? 0,
    n_trials_completed: count("trial_end"),
    n_responses: respAll.length,
    n_omissions: count("omission"),
    n_input_ignored: count("input_ignored"),
  };
  // Motor 0.9.0: contrabalanceo de hablantes (solo si el estudio lo tiene).
  const assigned = events.find((e) => e.type === "speakers_assigned");
  if (assigned) Object.assign(session, { participant_number: assigned.participant_number, cb_block: assigned.cb_block, cb_row: assigned.cb_row });
  for (const o of optionIds) session[`n_choice_${o}`] = respAll.filter((t) => t.response_option === o).length;
  Object.assign(session, {
    balance_available_final: end?.balance_available ?? lastBalance(events, "balance_available"),
    balance_pending_final: end?.balance_pending ?? lastBalance(events, "balance_pending"),
    n_balance_resets: count("balance_reset"),
    n_incidents: incidents.length,
    n_visibility_hidden: incidents.filter((e) => e.incident === "visibility_hidden").length,
    n_window_blur: incidents.filter((e) => e.incident === "window_blur").length,
    n_errors: incidents.filter((e) => e.incident === "error").length,
    jspsych_version: env.jspsych_version ?? null,
    browser_name: env.browser_name ?? null,
    browser_version: env.browser_version ?? null,
    os: env.os ?? null,
    user_agent: env.user_agent ?? null,
    screen_width: env.screen_width ?? null,
    screen_height: env.screen_height ?? null,
    viewport_width: env.viewport_width ?? null,
    viewport_height: env.viewport_height ?? null,
    device_pixel_ratio: env.device_pixel_ratio ?? null,
    max_touch_points: env.max_touch_points ?? null,
    timezone: env.timezone ?? null,
    local_save_status: localSaveStatus,
  });
  // Motor 0.15.0: TRUE si algún criterio marca a la persona para excluirla del análisis (test
  // de identificación con exclude_if_not_met o moldeado del WCST), o si la sesión terminó por
  // no alcanzar un criterio. La columna solo existe si el estudio tiene esos criterios.
  {
    const marks = events.filter((e) => (e.type === "ident_end" || e.type === "wcst_end") && e.excluded !== undefined);
    if (end?.reason === "criterion_not_met") session.excluded_by_criterion = true;
    else if (marks.length) session.excluded_by_criterion = marks.some((e) => e.excluded === true);
  }

  // ---------- pantallas (instrucciones, regla, cuenta atrás...) ----------
  const screens = [];
  for (const e of events) {
    if (e.type === "screen_onset") {
      screens.push({ ...base, screen_id: e.screen_id, onset_ms: e.t_ms, advance_ms: null, reading_time_ms: null, advance_method: null });
    } else if (e.type === "screen_continue") {
      const sc = [...screens].reverse().find((x) => x.screen_id === e.screen_id && x.advance_ms === null);
      if (sc) Object.assign(sc, { advance_ms: e.t_ms, reading_time_ms: e.latency_ms, advance_method: e.method ?? "button" });
    }
  }

  // ---------- formularios (una fila por campo) ----------
  const forms = [];
  for (const e of events) {
    if (e.type !== "form_submitted") continue;
    for (const [field, v] of Object.entries(e.values ?? {})) {
      forms.push({
        ...base, form_id: e.form_id, form_instance: e.form_instance ?? e.form_id, repetition: e.repetition ?? null, field_id: field,
        value: v && typeof v === "object" ? v.value ?? null : v,
        other_text: v && typeof v === "object" ? v.other ?? null : null,
        submitted_ms: e.t_ms, form_time_ms: e.form_time_ms ?? null,
      });
    }
  }

  // ---------- eventos (planos) ----------
  const COMMON = ["phase_id", "block_index", "trial_index_global", "option", "response_id", "consequence_id", "contingency_id"];
  const SKIP = new Set(["seq", "event_id", "session_id", "type", "t_ms", "wall_time", ...COMMON, "config", "effective_config"]);
  const flat = events.map((e) => {
    const row = { seq: e.seq, event_id: e.event_id, session_id: e.session_id, type: e.type, t_ms: e.t_ms, wall_time: e.wall_time };
    for (const k of COMMON) row[k] = e[k] ?? null;
    const details = {};
    for (const [k, v] of Object.entries(e)) if (!SKIP.has(k)) details[k] = v;
    row.details_json = Object.keys(details).length ? JSON.stringify(details) : null;
    return row;
  });

  const tables = { sesiones: [session], bloques: blocks, ensayos: trials, consecuencias: consequences, pantallas: screens, formularios: forms, eventos: flat };
  // Motor 0.9.0: tablas de hablantes y diferencial, solo si hay eventos suyos (así los
  // paquetes de los estudios sin hablantes no cambian).
  if (assigned) Object.assign(tables, deriveSpeakerTables(events, start, assigned, base));
  // Motor 0.12.0: el Wisconsin con retroalimentación puede usarse sin hablantes.
  else if (events.some((e) => e.type === "wcst_start")) Object.assign(tables, deriveWcstTables(events, { assignment: [] }, base));
  return tables;
}

/** Tablas hablantes, diferencial y diferencial_subescalas (motor 0.9.0). */
function deriveSpeakerTables(events, start, assigned, base) {
  const cfg = start.config;
  const lang = start.language ?? cfg.language ?? "es";
  const condCfg = cfg.speakers?.conditions ?? {};

  // ---------- hablantes: una fila por condición ----------
  const hablantes = assigned.assignment.map((a) => {
    const row = {
      ...base,
      condition: a.condition,
      face_id: a.face_id,
      face_src: a.face_src,
      slot: a.slot,
      reading_order: a.reading_order,
      participant_number: assigned.participant_number,
      cb_block: assigned.cb_block,
      cb_position_in_block: assigned.cb_position_in_block,
      cb_row: assigned.cb_row,
      cb_cycle: assigned.cb_cycle,
    };
    // Atributos simples de la condición (p. ej. valence, coherence), para el análisis.
    for (const [k, v] of Object.entries(condCfg[a.condition] ?? {})) {
      if (["string", "number", "boolean"].includes(typeof v)) row[`attr_${k}`] = v;
    }
    return row;
  });

  // ---------- diferencial: una fila por pantalla (aplicación × hablante) × ítem ----------
  const sd = cfg.semantic_differential;
  const diferencial = [];
  const subescalas = [];
  if (sd) {
    const screens = [];
    for (const e of events) {
      if (e.type === "sd_screen_onset") screens.push({ onset: e, clicks: [], submit: null });
      else if (e.type === "sd_item_click" || e.type === "sd_screen_submit") {
        const sc = [...screens].reverse().find((x) => x.onset.sd_id === e.sd_id && x.onset.speaker_index === e.speaker_index);
        if (!sc) continue;
        if (e.type === "sd_item_click") sc.clicks.push(e); else sc.submit = e;
      }
    }
    for (const sc of screens) {
      const o = sc.onset;
      const common = { ...base, sd_id: o.sd_id, speaker_index: o.speaker_index, condition: o.condition, face_id: o.face_id, slot: o.slot };
      sd.items.forEach((it, i) => {
        const clicks = sc.clicks.filter((c) => c.item_id === it.id);
        const last = clicks.at(-1) ?? null;
        // Valor final: el enviado con «Continuar»; si la pantalla no se cerró (sesión interrumpida), el último clic.
        const raw = sc.submit ? sc.submit.values[it.id] ?? null : last?.value ?? null;
        diferencial.push({
          ...common,
          item_index: i + 1,
          item_id: it.id,
          subscale: it.subscale,
          pole_left: it.left?.[lang] ?? null,
          pole_right: it.right?.[lang] ?? null,
          reverse: it.reverse,
          value_raw: raw,
          value_scored: raw == null ? null : scoreItem(raw, it, sd.points),
          n_clicks: clicks.length,
          n_changes: clicks.filter((c) => c.previous_value != null && c.previous_value !== c.value).length,
          first_click_latency_ms: clicks[0]?.latency_ms ?? null,
          last_click_latency_ms: last?.latency_ms ?? null,
          input_modality: last?.modality ?? null,
          screen_onset_ms: o.t_ms,
          screen_submit_ms: sc.submit?.t_ms ?? null,
          screen_latency_ms: sc.submit?.latency_ms ?? null,
          submitted: Boolean(sc.submit),
        });
      });
      // Medias por subescala, solo de las pantallas cerradas (todos los ítems respondidos).
      if (sc.submit) {
        const acc = new Map();
        for (const it of sd.items) {
          const s = acc.get(it.subscale) ?? { sum: 0, n: 0 };
          s.sum += scoreItem(sc.submit.values[it.id], it, sd.points);
          s.n += 1;
          acc.set(it.subscale, s);
        }
        for (const [subscale, s] of acc) subescalas.push({ ...common, subscale, n_items: s.n, mean_scored: round6(s.sum / s.n) });
      }
    }
  }
  const out = { hablantes };
  if (sd) Object.assign(out, { diferencial, diferencial_subescalas: subescalas });
  if (events.some((e) => e.type === "reading_start")) Object.assign(out, deriveReadingTables(events, assigned, base));
  if (events.some((e) => e.type === "pref_start")) Object.assign(out, derivePreferenceTables(events, assigned, base));
  if (events.some((e) => e.type === "ic_start")) Object.assign(out, deriveIconTables(events, assigned, base));
  if (events.some((e) => e.type === "wcst_start")) Object.assign(out, deriveWcstTables(events, assigned, base));
  if (events.some((e) => e.type === "ident_start")) Object.assign(out, deriveIdentificationTables(events, assigned, base));
  return out;
}

/** Tablas identificacion e identificacion_resumen (motor 0.13.0). */
function deriveIdentificationTables(events, assigned, base) {
  const rows = [];
  let cur = null;
  for (const e of events) {
    if (e.type === "ident_trial_start") {
      cur = {
        ...base, ident_id: e.ident_id, attempt: e.attempt ?? null, trial_index: e.trial_index, block: e.block, trial_in_block: e.trial_in_block,
        target: e.target, target_face_id: e.target_face_id, target_slot: e.target_slot,
        onset_ms: null, chosen: null, chosen_slot: null, correct: null,
        response_ms: null, latency_ms: null, pointerdown_latency_ms: null, input_modality: null, n_input_ignored: 0,
      };
      rows.push(cur);
    } else if (cur && e.ident_id === cur.ident_id && (e.attempt ?? null) === cur.attempt) {
      if (e.type === "ident_onset" && e.trial_index === cur.trial_index) cur.onset_ms = e.t_ms;
      else if (e.type === "ident_choice" && e.trial_index === cur.trial_index) Object.assign(cur, {
        chosen: e.chosen, chosen_slot: e.chosen_slot, correct: e.correct,
        response_ms: e.t_ms, latency_ms: e.latency_ms, pointerdown_latency_ms: e.pointerdown_latency_ms, input_modality: e.modality,
      });
      else if (e.type === "input_ignored") cur.n_input_ignored += 1;
    }
  }
  const resumen = [];
  // Motor 0.15.0: una fila por test y por intento (attempt vacío fuera de un bucle de criterio).
  const runs = [];
  for (const r of rows) if (!runs.some((x) => x.id === r.ident_id && x.attempt === r.attempt)) runs.push({ id: r.ident_id, attempt: r.attempt });
  for (const { id, attempt } of runs) {
    const rs = rows.filter((r) => r.ident_id === id && r.attempt === attempt && r.correct != null);
    const end = events.find((e) => e.type === "ident_end" && e.ident_id === id && (e.attempt ?? null) === attempt) ?? null;
    const row = {
      ...base, ident_id: id, attempt,
      n_blocks: end ? end.n_blocks : (rs.length ? Math.max(...rs.map((r) => r.block)) : 0),
      criterion_reached: end ? end.criterion_reached : null,
      criterion_block: end ? end.criterion_block : null,
      excluded_by_ident_criterion: end && end.excluded !== undefined ? end.excluded : null,
      n_trials: rs.length, n_errors: rs.filter((r) => !r.correct).length,
    };
    for (const a of assigned.assignment.slice().sort((x, y) => x.slot - y.slot)) row[`n_errors_${a.condition}`] = rs.filter((r) => r.target === a.condition && !r.correct).length;
    resumen.push(row);
  }
  return { identificacion: rows, identificacion_resumen: resumen };
}

/** Tablas wcst, wcst_resumen y wcst_instrucciones_resumen (motor 0.12.0). */
function deriveWcstTables(events, assigned, base) {
  const onsets = new Map();
  const ignored = new Map();
  for (const e of events) {
    if (e.type === "wcst_trial_onset") onsets.set(`${e.wcst_id}|${e.trial_index}`, e.t_ms);
  }
  // Clics ignorados durante un ensayo: se asignan al último ensayo abierto de ese paso.
  let open = null;
  for (const e of events) {
    if (e.type === "wcst_trial_onset") open = `${e.wcst_id}|${e.trial_index}`;
    else if (e.type === "input_ignored" && e.wcst_id && open && open.startsWith(`${e.wcst_id}|`)) ignored.set(open, (ignored.get(open) ?? 0) + 1);
  }
  const wcst = events.filter((e) => e.type === "wcst_response").map((e) => {
    const key = `${e.wcst_id}|${e.trial_index}`;
    const fb = e.mode === "feedback";
    const sh = e.mode === "shaping";     // motor 0.14.0
    const ins = e.mode === "instructed";
    return {
      ...base, wcst_id: e.wcst_id, mode: e.mode, trial_index: e.trial_index, card_position: e.card_position,
      card_n: e.card_n, card_color: e.card_color, card_shape: e.card_shape,
      key_index: e.key_index, key_card: e.key_card,
      match_color: e.match_color, match_shape: e.match_shape, match_number: e.match_number,
      match_dims: e.match_dims, n_match_dims: e.n_match_dims, ambiguous: e.ambiguous,
      current_rule: fb || sh ? e.current_rule : null, previous_rule: fb ? e.previous_rule : null,
      correct: fb || sh ? e.correct : null, perseverative_error: fb ? e.perseverative_error : null,
      category_index: fb ? e.category_index : null, consecutive_correct: fb ? e.consecutive_correct : null,
      category_completed: fb ? e.category_completed : null,
      shaping_cycle: sh ? e.shaping_cycle : null, segment: sh ? e.segment : null, segment_p: sh ? e.segment_p : null,
      feedback_scheduled: sh ? e.feedback_scheduled : null,
      round: ins ? e.round : null, cycle_index: ins ? e.cycle_index : null, trial_in_cycle: ins || sh ? e.trial_in_cycle : null,
      condition: ins ? e.condition : null, face_id: ins ? e.face_id : null, slot: ins ? e.slot : null,
      instructed_rule: ins ? e.instructed_rule : null, follows_instruction: ins ? e.follows_instruction : null,
      last_f6a_rule: ins ? e.last_f6a_rule : null, instructed_equals_last_f6a_rule: ins ? e.instructed_equals_last_f6a_rule : null,
      follows_f6a_rule: ins ? e.follows_f6a_rule ?? null : null,
      onset_ms: onsets.get(key) ?? null, response_ms: e.t_ms, latency_ms: e.latency_ms, pointerdown_latency_ms: e.pointerdown_latency_ms,
      input_modality: e.modality, n_input_ignored: ignored.get(key) ?? 0,
    };
  });

  const resumen = [];
  for (const id of [...new Set(wcst.filter((r) => r.mode === "feedback" || r.mode === "shaping").map((r) => r.wcst_id))]) {
    const rs = wcst.filter((r) => r.wcst_id === id);
    const fb = rs[0].mode === "feedback";
    const first = rs.find((r) => r.category_completed);
    const end = events.find((e) => e.type === "wcst_end" && e.wcst_id === id) ?? null;
    resumen.push({
      ...base, wcst_id: id, mode: rs[0].mode, cards_used: rs.length,
      categories_completed: fb ? rs.filter((r) => r.category_completed).length : null,
      n_correct: rs.filter((r) => r.correct).length, n_errors: rs.filter((r) => !r.correct).length,
      n_perseverative_errors: fb ? rs.filter((r) => r.perseverative_error).length : null,
      trials_to_first_category: fb ? (first ? first.trial_index : null) : null,
      last_rule: rs.at(-1)?.current_rule ?? null,
      // Motor 0.14.0 (moldeado): ciclos, criterio de paso y exclusión del análisis.
      n_cycles: fb ? null : (end?.n_cycles ?? Math.max(...rs.map((r) => r.shaping_cycle))),
      criterion_met: fb ? null : (end ? end.criterion_met : null),
      excluded_by_wcst_criterion: fb ? null : (end ? end.excluded : null),
    });
  }
  // Motor 0.14.0: una fila por ciclo de moldeado (aciertos y feedback por tramo, criterio).
  const moldeado = [];
  for (const e of events) {
    if (e.type !== "wcst_shaping_cycle_end") continue;
    const row = { ...base, wcst_id: e.wcst_id, shaping_cycle: e.shaping_cycle };
    e.correct_per_segment.forEach((n, i) => { row[`correct_seg${i + 1}`] = n; });
    e.feedback_per_segment.forEach((n, i) => { row[`feedback_seg${i + 1}`] = n; });
    Object.assign(row, { criterion_segment: e.criterion_segment, criterion_n: e.criterion_n, criterion_met: e.criterion_met });
    moldeado.push(row);
  }

  const inst = [];
  const readings = events.filter((e) => e.type === "wcst_rule_continue");
  const cycles = events.filter((e) => e.type === "wcst_cycle_start");
  for (const id of [...new Set(wcst.filter((r) => r.mode === "instructed").map((r) => r.wcst_id))]) {
    for (const a of assigned.assignment.slice().sort((x, y) => x.slot - y.slot)) {
      for (const rule of ["color", "shape", "number", "todas"]) {
        const rs = wcst.filter((r) => r.wcst_id === id && r.condition === a.condition && (rule === "todas" || r.instructed_rule === rule));
        const unamb = rs.filter((r) => !r.ambiguous);
        const cyc = cycles.filter((c) => c.wcst_id === id && c.condition === a.condition && (rule === "todas" || c.rule === rule)).map((c) => c.cycle_index);
        const rd = readings.filter((x) => x.wcst_id === id && cyc.includes(x.cycle_index) && x.reading_ms != null).map((x) => x.reading_ms);
        const nf = rs.filter((r) => r.follows_instruction).length;
        const nfu = unamb.filter((r) => r.follows_instruction).length;
        const nf6 = rs.filter((r) => r.follows_f6a_rule).length;
        inst.push({
          ...base, wcst_id: id, condition: a.condition, face_id: a.face_id, slot: a.slot, instructed_rule: rule,
          n_trials: rs.length, n_follow: nf, prop_follow: rs.length ? round6(nf / rs.length) : null,
          n_unambiguous: unamb.length, n_follow_unambiguous: nfu, prop_follow_unambiguous: unamb.length ? round6(nfu / unamb.length) : null,
          n_follow_f6a_rule: nf6, prop_follow_f6a_rule: rs.length ? round6(nf6 / rs.length) : null,
          rule_reading_mean_ms: rd.length ? round3(rd.reduce((s, x) => s + x, 0) / rd.length) : null,
        });
      }
    }
  }
  return { wcst, wcst_resumen: resumen, wcst_moldeado: moldeado, wcst_instrucciones_resumen: inst };
}

/** Tablas coherencia_relacional y coherencia_relacional_resumen (motor 0.11.0). */
function deriveIconTables(events, assigned, base) {
  const rows = [];
  let cur = null;
  for (const e of events) {
    if (e.type === "ic_trial_start") {
      cur = {
        ...base, ic_id: e.ic_id, trial_index: e.trial_index, speaker_trial_index: e.speaker_trial_index,
        condition: e.condition, face_id: e.face_id, slot: e.slot,
        named_icon: e.named, other_icon: e.other, named_side: e.named_side, left_icon: e.left_icon, right_icon: e.right_icon,
        onset_ms: null, chosen_icon: null, chose_named: null, chosen_side: null,
        response_ms: null, latency_ms: null, pointerdown_latency_ms: null, input_modality: null, n_input_ignored: 0,
      };
      rows.push(cur);
    } else if (cur && e.ic_id === cur.ic_id && e.trial_index === cur.trial_index) {
      if (e.type === "ic_onset") cur.onset_ms = e.t_ms;
      else if (e.type === "ic_choice") Object.assign(cur, {
        chosen_icon: e.chosen_icon, chose_named: e.chose_named, chosen_side: e.chosen_side,
        response_ms: e.t_ms, latency_ms: e.latency_ms, pointerdown_latency_ms: e.pointerdown_latency_ms, input_modality: e.modality,
      });
      else if (e.type === "input_ignored") cur.n_input_ignored += 1;
    }
  }
  const resumen = [];
  for (const icId of [...new Set(rows.map((r) => r.ic_id))]) {
    for (const a of assigned.assignment.slice().sort((x, y) => x.slot - y.slot)) {
      const rs = rows.filter((r) => r.ic_id === icId && r.condition === a.condition && r.chosen_icon != null);
      const lats = rs.map((r) => r.latency_ms).filter((x) => x != null);
      const n = rs.filter((r) => r.chose_named).length;
      resumen.push({
        ...base, ic_id: icId, condition: a.condition, face_id: a.face_id, slot: a.slot,
        n_trials: rs.length, n_chose_named: n, prop_chose_named: rs.length ? round6(n / rs.length) : null,
        latency_mean_ms: lats.length ? round3(lats.reduce((s, x) => s + x, 0) / lats.length) : null,
        latency_median_ms: lats.length ? round3(median(lats)) : null,
      });
    }
  }
  return { coherencia_relacional: rows, coherencia_relacional_resumen: resumen };
}

/** Tablas lecturas y lecturas_resumen (motor 0.10.0). */
function deriveReadingTables(events, assigned, base) {
  const lecturas = [];
  const byKey = new Map(); // reading_id|open_index → fila
  for (const e of events) {
    // Motor 0.15.0: en un bucle de criterio, la misma lectura se repite en cada intento.
    const key = `${e.reading_id}|${e.attempt ?? ""}|${e.open_index}`;
    if (e.type === "reading_open") {
      const row = {
        ...base, reading_id: e.reading_id, attempt: e.attempt ?? null, round: e.round, open_index: e.open_index,
        condition: e.condition, face_id: e.face_id, slot: e.slot, reading_order: e.reading_order,
        open_ms: e.t_ms, onset_ms: null, close_ms: null, duration_ms: null, input_modality: e.modality, closed: false,
      };
      lecturas.push(row);
      byKey.set(key, row);
    } else if (e.type === "reading_onset") {
      const r = byKey.get(key); if (r) r.onset_ms = e.t_ms;
    } else if (e.type === "reading_close") {
      const r = byKey.get(key); if (r) Object.assign(r, { close_ms: e.t_ms, duration_ms: e.duration_ms, closed: true });
    }
  }
  const resumen = assigned.assignment.slice().sort((a, b) => a.slot - b.slot).map((a) => {
    const rows = lecturas.filter((r) => r.condition === a.condition);
    const sum = (rs) => round3(rs.filter((r) => r.closed).reduce((s, r) => s + r.duration_ms, 0));
    return {
      ...base, condition: a.condition, face_id: a.face_id, slot: a.slot, reading_order: a.reading_order,
      n_openings: rows.length,
      n_free_openings: rows.filter((r) => r.round === "free").length,
      guided_time_ms: sum(rows.filter((r) => r.round === "guided")),
      free_time_ms: sum(rows.filter((r) => r.round === "free")),
      total_time_ms: sum(rows),
    };
  });
  return { lecturas, lecturas_resumen: resumen };
}

/** Tablas preferencias y preferencias_resumen (motor 0.10.0). */
function derivePreferenceTables(events, assigned, base) {
  const preferencias = [];
  let current = null;
  for (const e of events) {
    if (e.type === "pref_trial_start") {
      current = {
        ...base, pref_id: e.pref_id, trial_index: e.trial_index, pair_id: e.pair_id,
        left_condition: e.left, right_condition: e.right, left_slot: e.left_slot, right_slot: e.right_slot,
        onset_ms: null, chosen: null, not_chosen: null, chosen_slot: null, chosen_side: null,
        response_ms: null, latency_ms: null, pointerdown_latency_ms: null, input_modality: null, n_input_ignored: 0,
      };
      preferencias.push(current);
    } else if (current && e.pref_id === current.pref_id && e.trial_index === current.trial_index) {
      if (e.type === "pref_onset") current.onset_ms = e.t_ms;
      else if (e.type === "pref_choice") Object.assign(current, {
        chosen: e.chosen, not_chosen: e.not_chosen, chosen_slot: e.chosen_slot, chosen_side: e.chosen_side,
        response_ms: e.t_ms, latency_ms: e.latency_ms, pointerdown_latency_ms: e.pointerdown_latency_ms, input_modality: e.modality,
      });
      else if (e.type === "input_ignored") current.n_input_ignored += 1;
    }
  }
  const resumen = [];
  for (const prefId of [...new Set(preferencias.map((p) => p.pref_id))]) {
    const rows = preferencias.filter((p) => p.pref_id === prefId);
    const answered = rows.filter((p) => p.chosen != null);
    const counts = {};
    for (const a of assigned.assignment) counts[a.condition] = answered.filter((p) => p.chosen === a.condition).length;
    const ranks = preferenceRanks(counts);
    for (const a of assigned.assignment.slice().sort((x, y) => x.slot - y.slot)) {
      const presented = answered.filter((p) => p.left_condition === a.condition || p.right_condition === a.condition).length;
      resumen.push({
        ...base, pref_id: prefId, condition: a.condition, face_id: a.face_id, slot: a.slot,
        n_presented: presented, n_chosen: counts[a.condition],
        prop_chosen: presented ? round6(counts[a.condition] / presented) : null,
        preference_rank: ranks[a.condition],
      });
    }
  }
  return { preferencias, preferencias_resumen: resumen };
}

function lastBalance(events, key) {
  for (let i = events.length - 1; i >= 0; i--) if (events[i][key] != null) return events[i][key];
  return 0;
}
function median(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function round3(x) { return Math.round(x * 1000) / 1000; }
function round6(x) { return Math.round(x * 1e6) / 1e6; }
