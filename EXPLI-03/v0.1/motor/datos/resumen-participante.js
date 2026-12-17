// Fila resumen del participante (motor 0.21.0; EQ-01): una sola fila con todo lo de la sesión,
// con columnas FIJAS (las mismas en todas las sesiones del estudio, vacías si no aplican), para
// apilar los archivos _resumen_participante.csv de todos los participantes y hacer gráficas de grupo.
//
// Las columnas se calculan a partir de la configuración, no de lo que pasó en la sesión:
//   - por bloque de matching_to_sample (en el orden de blocks): totales de todas sus ejecuciones y
//     columnas para cada ejecución posible (r1, r2…), cuyo número máximo sale de los bucles del flujo
//     (p. ej. B–A dentro de 3 ciclos × 3 vueltas → 9);
//   - por aplicación de la valoración (pasos hedonic_rating del flujo): cada estímulo y la media por fila.
// Los nombres de tipo de relación van sin guion (A-C → AC). Proporciones de 0 a 1; tiempos en ms.

const round3 = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null);
const round6 = (x) => (Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : null);
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
function median(xs) {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const tag = (type) => String(type).replace(/[^A-Za-z0-9]/g, "");

/** Ejecuciones máximas de cada bloque y de cada valoración según los bucles del flujo. */
export function maxRunsFromFlow(flow = []) {
  const blocks = {};
  const ratings = {};
  const walk = (list, mult, outsideLoop) => {
    for (const s of list) {
      const m = s.only_iteration != null ? outsideLoop : mult;
      if (s.step === "mts_loop") walk(s.steps ?? [], m * (s.max_iterations ?? 1), m);
      else if (s.step === "mts_block") blocks[s.block] = (blocks[s.block] ?? 0) + m;
      else if (s.step === "hedonic_rating") ratings[s.id] = (ratings[s.id] ?? 0) + m;
    }
  };
  walk(flow, 1, 1);
  return { blocks, ratings };
}

/** Resumen del TR de la elección (aciertos y errores) y de su inversa, de un conjunto de ensayos. */
function rt(prefix, trials) {
  const out = {};
  for (const [k, sel] of [["correct", (t) => t.correct === true], ["incorrect", (t) => t.correct === false]]) {
    const xs = trials.filter(sel).map((t) => t.choice_latency_ms).filter((x) => x != null && x > 0);
    out[`${prefix}_rt_mean_${k}_ms`] = round3(mean(xs));
    out[`${prefix}_rt_median_${k}_ms`] = round3(median(xs));
    out[`${prefix}_inverse_rt_mean_${k}_per_s`] = round6(mean(xs.map((x) => 1000 / x)));
  }
  return out;
}

/**
 * @param {object} p
 * @param {object} p.cfg      configuración usada (la efectiva si es modo prueba)
 * @param {object} p.start    evento session_start
 * @param {object} p.session  fila de la tabla «sesiones»
 * @param {object} p.t        tablas de igualación y valoración ya derivadas
 * @returns {object[]} una fila
 */
export function buildParticipantSummary({ cfg, start, session, t }) {
  const m = cfg.matching_to_sample;
  const { blocks: maxB, ratings: maxR } = maxRunsFromFlow(cfg.flow);
  const ens = t.igualacion_ensayos ?? [];
  const blk = t.igualacion_bloques ?? [];
  const typ = t.igualacion_tipos ?? [];
  const hr = t.valoracion ?? [];
  const answered = ens.filter((r) => r.correct !== null);
  const row = {
    participant_id: start.participant_id, session_id: start.session_id, group: start.condition ?? null,
    language: start.language ?? null, is_test: start.is_test, study_id: start.study_id, study_version: start.study_version,
    engine_version: start.engine_version, config_hash: start.config_hash, session_wall_start: start.session_wall_start,
    end_reason: session.end_reason, duration_min: Number.isFinite(session.duration_ms) ? round3(session.duration_ms / 60000) : null,
    mts_outcome: session.mts_outcome ?? null, mts_outcome_iteration: session.mts_outcome_iteration ?? null,
    mts_outcome_reference: session.mts_outcome_reference ?? null, mts_outcome_reference_iteration: session.mts_outcome_reference_iteration ?? null,
    mts_outer_iterations: session.mts_outer_iterations ?? null, mts_inner_loop_iterations: session.mts_inner_loop_iterations ?? null,
    mts_n_trials: answered.length, mts_n_correct: answered.filter((r) => r.correct).length,
    mts_prop_correct: answered.length ? round6(answered.filter((r) => r.correct).length / answered.length) : null,
  };

  for (const [id, spec] of Object.entries(m?.blocks ?? {})) {
    const runsMax = maxB[id] ?? 0;
    if (!runsMax) continue; // bloque definido pero no usado en el flujo
    const type = spec.criterion?.staircase ? "staircase" : spec.criterion?.consecutive != null ? "criterion"
      : (spec.criterion?.min_correct != null || spec.criterion?.min_correct_per_type != null) ? "test" : "fixed";
    const types = spec.relations.map(([a, b]) => `${a}-${b}`);
    const rowsB = blk.filter((b) => b.mts_block === id);
    const tr = answered.filter((r) => r.mts_block === id);
    const k = tr.filter((r) => r.correct).length;
    Object.assign(row, {
      [`${id}_n_runs`]: rowsB.length, [`${id}_n_trials`]: tr.length, [`${id}_n_correct`]: k,
      [`${id}_prop_correct`]: tr.length ? round6(k / tr.length) : null,
      ...rt(id, tr),
    });
    for (let r = 1; r <= runsMax; r++) {
      const b = rowsB.find((x) => x.block_run === r) ?? null;
      const p = `${id}_r${r}`;
      row[`${p}_outer_iteration`] = b?.outer_iteration ?? null;
      row[`${p}_n_trials`] = b ? b.n_trials : null;
      row[`${p}_prop_correct`] = b ? b.prop_correct : null;
      if (type !== "fixed") {
        row[`${p}_end_reason`] = b ? b.end_reason : null;
        row[`${p}_met`] = b ? b.criterion_met : null;
      }
      if (type === "test" && spec.criterion?.reference_min_correct != null) row[`${p}_met_reference`] = b ? b.met_reference : null;
      if (type === "staircase") {
        row[`${p}_max_step`] = b ? b.max_step_reached : null;
        row[`${p}_n_advances`] = b ? b.n_step_advances : null;
        row[`${p}_n_backs`] = b ? b.n_step_backs : null;
      }
      if ((type === "test" || type === "fixed") && types.length > 1) {
        for (const ty of types) row[`${p}_${tag(ty)}_prop`] = b ? (typ.find((x) => x.run_index === b.run_index && x.relation_type === ty)?.prop_correct ?? null) : null;
      }
    }
  }

  // Valoración: valor de cada estímulo en cada aplicación y media por fila de estímulos.
  const stimuli = cfg.hedonic_rating?.stimuli ?? [];
  const rowsOf = [...new Set(stimuli.map((s) => String(s).match(/^[A-Za-z]+/)?.[0]).filter(Boolean))].sort();
  for (const [rid, runsMax] of Object.entries(maxR)) {
    for (let r = 1; r <= runsMax; r++) {
      const p = runsMax > 1 ? `hr_${rid}_r${r}` : `hr_${rid}`;
      const mine = hr.filter((x) => x.rating_id === rid && x.rating_run === r && x.completed);
      for (const s of stimuli) row[`${p}_${s}`] = mine.find((x) => x.stimulus === s)?.value ?? null;
      for (const ro of rowsOf) {
        const vals = mine.filter((x) => x.stimulus_row === ro).map((x) => x.value);
        row[`${p}_${ro}_mean`] = round3(mean(vals));
      }
    }
  }
  return [row];
}
