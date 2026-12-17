// Igualación a la muestra simultánea (motor 0.19.0; EQ-01). Sin navegador.
//
// Un ensayo: la muestra sola en el centro; al pulsarla aparecen 3 comparaciones en 3 de las 4
// esquinas (la muestra sigue); al pulsar una comparación, pantalla de feedback (texto o en
// blanco) durante feedback_ms; después, el ensayo siguiente.
//
// Bloques (matching_to_sample.blocks), descritos con reglas, no con listas:
//   relations          [[fila de la muestra, fila de las comparaciones], …] (p. ej. [["A","B"]])
//   trials_per_relation ensayos por muestra concreta (A1–B, A2–B, A3–B) en cada hoja
//   repetitions        veces que se puede pasar la hoja (cada vez se baraja de nuevo)
//   feedback_p         probabilidad de feedback en cada ensayo (1, 0.5, 0…), decidida ensayo a ensayo
//   positions          "all_placements": las 24 colocaciones (esquina de la correcta × esquinas de
//                      las otras dos), cada una el mismo número de veces por relación;
//                      "balanced_correct": la correcta, el mismo número de veces en cada esquina por
//                      relación; las otras dos, al azar entre las 3 esquinas restantes
//   criterion          sin él: el bloque se pasa entero (p. ej. el pretest);
//                      {consecutive: n}: termina al llegar a n aciertos seguidos (contador desde 0 en
//                      cada bloque) o al máximo (hoja × repeticiones);
//                      {min_correct: n, stop_at_criterion}: prueba; se supera con n aciertos. Por
//                      defecto se pasa completa; con stop_at_criterion: true se detiene al llegar a n.
//                      Motor 0.21.0: {min_correct_per_type: n}: se supera con n aciertos en CADA tipo de
//                      relación (p. ej. A–C, C–A…); puede combinarse con min_correct (deben cumplirse
//                      los dos). reference_min_correct: criterio global de referencia que solo se
//                      registra (met_reference), p. ej. el del piloto.
//   max_trials         opcional (modo prueba): máximo de ensayos menor que hoja × repeticiones
//
// Motor 0.20.0 · escalera de feedback (criterion: {staircase: {advance_run, back_errors}}):
//   feedback_steps     probabilidades de feedback de cada escalón (EQ-01: 1, 0.75, 0.5, 0.25, 0),
//                      sin anunciar los cambios. Sustituye a feedback_p.
//   advance_run        sube un escalón cuando cada relación (A1–B, A2–B, A3–B) lleva ese número de
//                      aciertos seguidos en sus propios ensayos; en el último, el bloque termina
//                      (end_reason "criterion")
//   back_errors        baja un escalón con ese número de errores seguidos en una misma relación
//                      (en el primer escalón no se baja)
//   max_trials         obligatorio: tope del bloque (end_reason "max"); la hoja se genera de nuevo
//                      cada vez que se agota, así que las posiciones siguen equilibradas
//   Las rachas vuelven a 0 en cada cambio de escalón (evento mts_step_change).
//
// Bucles (paso mts_loop del flujo), que pueden anidarse: repiten sus pasos hasta que el bloque
// «until» se supera en una vuelta o hasta max_iterations vueltas. Este módulo lleva la pila de
// bucles para que cada ensayo y cada bloque sepan en qué vuelta están.
//
// Una sola respuesta por ensayo: click() decide qué cuenta según el estado del ensayo; todo lo
// demás se registra como input_ignored y no hace nada (el doble clic del piloto no puede ocurrir).
//
// Registro compacto (cabe más en el guardado del navegador): por ensayo, 4 eventos
//   mts_trial_start (aparece la muestra; todo el diseño del ensayo), mts_sample_response,
//   mts_choice (elección, acierto, latencias, feedback) y mts_trial_end (fin del feedback);
// por bloque, mts_block_start y mts_block_end; por bucle, mts_loop_start,
// mts_loop_iteration_start y mts_loop_end. Las tablas se derivan en datos/derive.js.

const round3 = (x) => Math.round(x * 1000) / 1000;

/** Esquinas: arriba izquierda, arriba derecha, abajo izquierda, abajo derecha. */
export const CORNERS = ["tl", "tr", "bl", "br"];
export const POSITION_RULES = ["all_placements", "balanced_correct"];
const others = (c) => CORNERS.filter((x) => x !== c);

/** Las 24 colocaciones [esquina de la correcta, de la 1.ª otra, de la 2.ª otra]. */
export function allPlacements() {
  const out = [];
  for (const c of CORNERS) for (const a of others(c)) for (const b of others(c)) if (a !== b) out.push([c, a, b]);
  return out;
}

/** Identificador del estímulo de una fila y una clase (A + 1 → "A1"). */
export const stimulusId = (row, cls) => `${row}${cls}`;

/** Ensayos de una hoja ya barajada. rng: flujo propio de esa hoja. */
export function buildSheet(spec, mts, rng) {
  const placeRng = rng.derive("posiciones");
  const list = [];
  for (const [sRow, cRow] of spec.relations) {
    for (const k of mts.classes) {
      const sample = stimulusId(sRow, k);
      const correct = stimulusId(cRow, k);
      const rest = mts.classes.filter((j) => j !== k).map((j) => stimulusId(cRow, j));
      const n = spec.trials_per_relation;
      const placements = [];
      if (spec.positions === "all_placements") {
        for (let r = 0; r < n / 24; r++) placements.push(...allPlacements());
      } else {
        for (const c of CORNERS) {
          for (let r = 0; r < n / 4; r++) {
            const [a, b] = placeRng.shuffle(others(c));
            placements.push([c, a, b]);
          }
        }
      }
      for (const [c, a, b] of placements) {
        const corners = { tl: null, tr: null, bl: null, br: null };
        corners[c] = correct;
        corners[a] = rest[0];
        corners[b] = rest[1];
        list.push({
          sample, sample_row: sRow, sample_class: k, comparison_row: cRow,
          relation: `${sample}-${cRow}`, relation_type: `${sRow}-${cRow}`,
          correct, correct_corner: c, corners,
        });
      }
    }
  }
  return rng.derive("orden").shuffle(list);
}

/** Ensayos de una hoja (sin barajar): relaciones × clases × ensayos por relación. */
export const sheetSize = (spec, mts) => spec.relations.length * mts.classes.length * spec.trials_per_relation;

/**
 * Máximo de ensayos de un bloque: hoja × repeticiones (o max_trials si es menor). En la escalera
 * de feedback (motor 0.20.0), max_trials (la hoja se genera de nuevo cada vez que se agota).
 */
export function maxTrialsOf(spec, mts) {
  if (blockType(spec) === "staircase") return spec.max_trials;
  const full = sheetSize(spec, mts) * spec.repetitions;
  return Number.isInteger(spec.max_trials) ? Math.min(full, spec.max_trials) : full;
}

/**
 * Tipo de bloque según su criterio: "staircase" (escalera de feedback, motor 0.20.0),
 * "criterion" (aciertos seguidos), "test" (mínimo de aciertos) o "fixed".
 */
export function blockType(spec) {
  if (spec.criterion?.staircase != null) return "staircase";
  if (spec.criterion?.consecutive != null) return "criterion";
  if (spec.criterion?.min_correct != null || spec.criterion?.min_correct_per_type != null) return "test";
  return "fixed";
}

/**
 * Controlador de la igualación a la muestra de una sesión: pila de bucles, numeración de
 * bloques y ensayos. Uno por sesión.
 * @param {object} session
 * @param {object} mts  matching_to_sample de la configuración efectiva
 */
export function createMtsController(session, mts) {
  const loops = []; // {id, iteration, results: {blockId: criterion_met}}
  const runsByBlock = {};
  let runIndex = 0;
  let trialIndex = 0;

  const loopPath = () => loops.map((l) => `${l.id}:${l.iteration}`).join("|") || null;
  const loopCtx = () => ({
    loop_path: loopPath(),
    outer_iteration: loops[0]?.iteration ?? null,
    inner_iteration: loops[1]?.iteration ?? null,
  });

  return {
    get loopContext() { return loopCtx(); },
    /** Vuelta en curso del bucle más interior (null fuera de un bucle). */
    get currentIteration() { return loops.at(-1)?.iteration ?? null; },

    beginLoop(id, { maxIterations, until }) {
      loops.push({ id, iteration: 0, results: {}, maxIterations, until });
      session.log.append("mts_loop_start", { loop_id: id, depth: loops.length, max_iterations: maxIterations, until, ...loopCtx() });
    },
    beginIteration(n) {
      const l = loops.at(-1);
      l.iteration = n;
      l.results = {};
      session.log.append("mts_loop_iteration_start", { loop_id: l.id, iteration: n, ...loopCtx() });
    },
    /**
     * Al final de cada vuelta: "met" (el bloque «until» se superó en esta vuelta; se sale),
     * "max" (vueltas agotadas sin superarlo; se sale y la sesión sigue) o "continue".
     */
    settleIteration() {
      const l = loops.at(-1);
      const met = l.results[l.until] === true;
      if (met || l.iteration >= l.maxIterations) {
        session.log.append("mts_loop_end", { loop_id: l.id, n_iterations: l.iteration, max_iterations: l.maxIterations, until: l.until, until_met: met, ...loopCtx() });
        loops.pop();
        return met ? "met" : "max";
      }
      return "continue";
    },

    /** Empieza una ejecución del bloque blockId. Devuelve el objeto de la ejecución. */
    startBlock(blockId) {
      const spec = mts.blocks[blockId];
      if (!spec) throw new Error(`matching_to_sample.blocks no tiene el bloque «${blockId}»`);
      runIndex += 1;
      runsByBlock[blockId] = (runsByBlock[blockId] ?? 0) + 1;
      const run = runsByBlock[blockId];
      const rng = session.deriveRng(`mts:${blockId}:${run}`);
      const fbRng = rng.derive("feedback");
      const txtRng = rng.derive("textos");
      const type = blockType(spec);
      const crit = spec.criterion ?? {};
      const maxTrials = maxTrialsOf(spec, mts);
      const ctx = { mts_block: blockId, block_run: run, run_index: runIndex, ...loopCtx() };
      const myLoops = loops.slice(); // bucles en que se ejecuta (para anotar el resultado)
      // Escalera de feedback (motor 0.20.0): escalón en curso (índice desde 0) y rachas por relación.
      const stair = type === "staircase" ? {
        steps: spec.feedback_steps, advance: crit.staircase.advance_run, back: crit.staircase.back_errors,
        step: 0, maxStep: 0, nAdv: 0, nBack: 0, done: false, okRun: {}, errRun: {},
        relations: spec.relations.flatMap(([a, b]) => mts.classes.map((k) => `${stimulusId(a, k)}-${b}`)),
      } : null;
      session.log.append("mts_block_start", {
        ...ctx, block_type: type, relations: spec.relations.map(([a, b]) => `${a}-${b}`), trials_per_relation: spec.trials_per_relation,
        sheet_size: sheetSize(spec, mts), repetitions: spec.repetitions ?? null, max_trials: maxTrials, feedback_p: stair ? null : spec.feedback_p,
        positions: spec.positions, criterion_consecutive: crit.consecutive ?? null, criterion_min_correct: crit.min_correct ?? null,
        ...(crit.min_correct_per_type != null ? { criterion_min_correct_per_type: crit.min_correct_per_type } : {}),
        ...(crit.reference_min_correct != null ? { reference_min_correct: crit.reference_min_correct } : {}),
        stop_at_criterion: type === "test" ? Boolean(crit.stop_at_criterion) : null,
        ...(stair ? { feedback_steps: stair.steps, staircase_advance_run: stair.advance, staircase_back_errors: stair.back } : {}),
      });

      let rep = 0;
      let sheet = [];
      let pos = 0;
      let n = 0;
      let nCorrect = 0;
      let consec = 0;
      let maxConsec = 0;
      let ended = false;
      let result = null;
      let current = null;
      // Motor 0.21.0: ensayos de cada tipo de relación en una hoja completa (para reescalar el
      // mínimo por tipo si el bloque se corta antes) y ensayos y aciertos de cada tipo hasta ahora.
      const typeTotal = Object.fromEntries(spec.relations.map(([a, b]) => [`${a}-${b}`, mts.classes.length * spec.trials_per_relation * (type === "test" ? 1 : 0)]).filter(([, v]) => v > 0));
      const typeSeen = {};
      const typeOk = {};

      const finish = (endReason) => {
        ended = true;
        // Motor 0.21.0: en las pruebas, criterio global (min_correct), por tipo de relación
        // (min_correct_per_type) o los dos; y criterio de referencia que solo se registra.
        let testInfo = null;
        if (type === "test") {
          const types = Object.keys(typeTotal);
          // Mínimo por tipo, reescalado (hacia arriba) si no salieron todos los ensayos del tipo (modo prueba).
          const needOf = (ty) => Math.ceil((crit.min_correct_per_type * (typeSeen[ty] ?? 0)) / typeTotal[ty]);
          testInfo = {
            type_counts: Object.fromEntries(types.map((ty) => [ty, [typeOk[ty] ?? 0, typeSeen[ty] ?? 0]])),
            min_type_correct: types.length ? Math.min(...types.map((ty) => typeOk[ty] ?? 0)) : null,
            met_per_type: crit.min_correct_per_type != null ? types.every((ty) => (typeOk[ty] ?? 0) >= needOf(ty)) : null,
            met_global: crit.min_correct != null ? nCorrect >= crit.min_correct : null,
            met_reference: crit.reference_min_correct != null ? nCorrect >= crit.reference_min_correct : null,
          };
        }
        const met = type === "criterion" || type === "staircase" ? endReason === "criterion"
          : type === "test" ? [testInfo.met_global, testInfo.met_per_type].filter((x) => x !== null).every(Boolean) : null;
        result = { end_reason: endReason, criterion_met: met, n_trials: n, n_correct: nCorrect };
        if (testInfo && (crit.min_correct_per_type != null || crit.reference_min_correct != null)) Object.assign(result, testInfo);
        if (stair) Object.assign(result, { final_step: stair.step + 1, max_step_reached: stair.maxStep + 1, n_step_advances: stair.nAdv, n_step_backs: stair.nBack });
        for (const l of myLoops) l.results[blockId] = met;
        session.log.append("mts_block_end", {
          ...ctx, block_type: type, n_trials: n, n_correct: nCorrect, max_consecutive: maxConsec, end_reason: endReason, criterion_met: met,
          ...(stair ? { final_step: stair.step + 1, max_step_reached: stair.maxStep + 1, n_step_advances: stair.nAdv, n_step_backs: stair.nBack } : {}),
          ...(testInfo ?? {}),
        });
      };

      /** Cambio de escalón: se registra y todas las rachas vuelven a 0. */
      const changeStep = (to, direction, tAbs, relation = null) => {
        const from = stair.step;
        stair.step = to;
        stair.maxStep = Math.max(stair.maxStep, to);
        if (direction === "advance") stair.nAdv += 1; else stair.nBack += 1;
        stair.okRun = {};
        stair.errRun = {};
        session.log.appendAt("mts_step_change", tAbs, {
          ...ctx, from_step: from + 1, to_step: to + 1, from_p: stair.steps[from], to_p: stair.steps[to], direction,
          relation, after_trial_in_block: n,
        });
      };

      const ignore = (t, tAbs, reason, info) => {
        if (t) t.ignored += 1;
        session.log.appendAt("input_ignored", tAbs, {
          reason, mts_block: blockId, mts_trial_index: t?.mts_trial_index ?? null,
          clicked: info.target, clicked_stimulus: info.stimulus ?? null, clicked_corner: info.corner ?? null, modality: info.modality ?? null,
        });
        return null;
      };

      return {
        ...ctx,
        spec,
        type,
        maxTrials,
        get ended() { return ended; },
        get result() { return result; },
        get consecutive() { return consec; },

        /** Siguiente ensayo, o null si el bloque ha terminado (y registra su final). */
        next() {
          if (ended) return null;
          if (current && current.state !== "closed") throw new Error("mts: hay un ensayo sin cerrar");
          current = null;
          if (type === "criterion" && consec >= crit.consecutive) finish("criterion");
          else if (stair?.done) finish("criterion");
          else if (type === "test" && crit.stop_at_criterion && nCorrect >= crit.min_correct) finish("stopped_at_criterion");
          else if (n >= maxTrials) finish(type === "criterion" || type === "staircase" ? "max" : "complete");
          if (ended) return null;
          if (pos >= sheet.length) {
            rep += 1;
            sheet = buildSheet(spec, mts, rng.derive(`hoja${rep}`));
            pos = 0;
          }
          const d = sheet[pos];
          pos += 1;
          n += 1;
          trialIndex += 1;
          // Feedback decidido al azar ensayo a ensayo (no se consume nada si p = 0). En la escalera,
          // con la probabilidad del escalón en curso.
          const p = stair ? stair.steps[stair.step] : spec.feedback_p;
          const scheduled = p > 0 ? fbRng.chance(p) : false;
          current = {
            ...d, mts_trial_index: trialIndex, trial_in_block: n, sheet_repetition: rep, trial_in_sheet: pos,
            feedback_p: p, feedback_step: stair ? stair.step + 1 : null, feedback_scheduled: scheduled,
            state: "sample_pending", onsetAbs: null, sampleAbs: null, compAbs: null, ignored: 0,
          };
          return { ...current, corners: { ...d.corners } };
        },

        /** Aparece la muestra (primer fotograma tras dibujarla). */
        sampleOnset(tAbs) {
          if (!current || current.state !== "sample_pending") return;
          current.state = "sample_open";
          current.onsetAbs = tAbs;
          session.log.appendAt("mts_trial_start", tAbs, {
            ...ctx, mts_trial_index: current.mts_trial_index, trial_in_block: current.trial_in_block,
            sheet_repetition: current.sheet_repetition, trial_in_sheet: current.trial_in_sheet,
            sample: current.sample, relation: current.relation, relation_type: current.relation_type,
            tl: current.corners.tl, tr: current.corners.tr, bl: current.corners.bl, br: current.corners.br,
            correct: current.correct, correct_corner: current.correct_corner,
            feedback_p: current.feedback_p, feedback_scheduled: current.feedback_scheduled,
            ...(stair ? { feedback_step: current.feedback_step } : {}),
          });
        },

        /** Aparecen las comparaciones (primer fotograma tras dibujarlas). */
        comparisonsOnset(tAbs) {
          if (!current || current.state !== "comparisons_pending") return;
          current.state = "comparisons_open";
          current.compAbs = tAbs;
        },

        /**
         * Un clic. target: "sample", "comparison" (con stimulus y corner) o "background".
         * Devuelve {action: "show_comparisons"}, {action: "feedback", correct, feedback, feedback_key}
         * o null (no cuenta: queda registrado como input_ignored).
         */
        click({ target, stimulus = null, corner = null, tAbs, modality = null, pointerdownAbs = null }) {
          const t = current;
          const info = { target, stimulus, corner, modality };
          if (!t || ended) return ignore(null, tAbs, "no_trial_open", info);
          if (t.state === "sample_open" && target === "sample") {
            t.state = "comparisons_pending";
            t.sampleAbs = tAbs;
            session.log.appendAt("mts_sample_response", tAbs, {
              mts_trial_index: t.mts_trial_index, modality,
              latency_ms: round3(tAbs - t.onsetAbs),
              pointerdown_latency_ms: pointerdownAbs == null ? null : round3(pointerdownAbs - t.onsetAbs),
            });
            return { action: "show_comparisons" };
          }
          if (t.state === "comparisons_open" && target === "comparison") {
            t.state = "feedback";
            const correct = stimulus === t.correct;
            if (correct) { nCorrect += 1; consec += 1; } else consec = 0;
            if (type === "test") {
              typeSeen[t.relation_type] = (typeSeen[t.relation_type] ?? 0) + 1;
              if (correct) typeOk[t.relation_type] = (typeOk[t.relation_type] ?? 0) + 1;
            }
            if (consec > maxConsec) maxConsec = consec;
            let key = null;
            if (t.feedback_scheduled) {
              const keys = correct ? mts.feedback_keys.correct : mts.feedback_keys.incorrect;
              key = keys[Math.floor(txtRng.next() * keys.length)];
            }
            session.log.appendAt("mts_choice", tAbs, {
              mts_trial_index: t.mts_trial_index, chosen: stimulus, chosen_corner: corner, is_correct: correct, modality,
              comparisons_onset_ms: t.compAbs == null ? null : session.log.relative(t.compAbs),
              latency_ms: t.compAbs == null ? null : round3(tAbs - t.compAbs),
              pointerdown_latency_ms: t.compAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - t.compAbs),
              consecutive_correct: consec, n_correct_in_block: nCorrect, feedback_key: key,
            });
            // Escalera (motor 0.20.0): rachas de la relación de este ensayo; retroceso con
            // back_errors errores seguidos en una relación (salvo en el primer escalón); avance
            // cuando todas las relaciones llevan advance_run aciertos seguidos (en el último
            // escalón, el bloque termina al cerrar este ensayo).
            if (stair) {
              const rel = t.relation;
              if (correct) { stair.okRun[rel] = (stair.okRun[rel] ?? 0) + 1; stair.errRun[rel] = 0; }
              else { stair.errRun[rel] = (stair.errRun[rel] ?? 0) + 1; stair.okRun[rel] = 0; }
              if (!correct && stair.errRun[rel] >= stair.back && stair.step > 0) changeStep(stair.step - 1, "back", tAbs, rel);
              else if (stair.relations.every((r) => (stair.okRun[r] ?? 0) >= stair.advance)) {
                if (stair.step === stair.steps.length - 1) stair.done = true;
                else changeStep(stair.step + 1, "advance", tAbs);
              }
            }
            return { action: "feedback", correct, feedback: t.feedback_scheduled, feedback_key: key };
          }
          const reason = {
            sample_pending: "sample_not_drawn",
            sample_open: "not_the_sample",
            comparisons_pending: "comparisons_not_drawn",
            comparisons_open: target === "sample" ? "sample_during_comparisons" : "not_a_comparison",
            feedback: "during_feedback",
            closed: "trial_closed",
          }[t.state] ?? "not_counted";
          return ignore(t, tAbs, reason, info);
        },

        /** Fin de la pantalla de feedback (con texto o en blanco). Cierra el ensayo. */
        endTrial({ feedbackOnAbs, feedbackOffAbs }) {
          const t = current;
          if (!t || t.state !== "feedback") return;
          t.state = "closed";
          session.log.appendAt("mts_trial_end", feedbackOffAbs, {
            mts_trial_index: t.mts_trial_index,
            feedback_onset_ms: feedbackOnAbs == null ? null : session.log.relative(feedbackOnAbs),
            feedback_actual_ms: feedbackOnAbs == null ? null : round3(feedbackOffAbs - feedbackOnAbs),
            n_input_ignored: t.ignored,
          });
        },
      };
    },
  };
}

// ------------------------------------------------------------------ validación
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const isInt = (x, min = -Infinity) => Number.isInteger(x) && x >= min;

/**
 * Valida matching_to_sample. groups: grupos de group.available (o [] si el estudio no tiene grupos).
 */
export function validateMts(m, err, { groups = [], texts = {} } = {}) {
  if (!isObj(m)) { err("matching_to_sample debe ser un objeto."); return; }
  const rowsOk = Array.isArray(m.rows) && m.rows.length >= 2 && m.rows.every((r) => typeof r === "string" && /^[A-Za-z]+$/.test(r)) && new Set(m.rows).size === m.rows.length;
  if (!rowsOk) err('matching_to_sample.rows debe listar las filas de estímulos, distintas y solo con letras (p. ej. ["A", "B", "C", "D"]).');
  const classesOk = Array.isArray(m.classes) && m.classes.length === 3 && m.classes.every((k) => isInt(k, 0) || (typeof k === "string" && /^[A-Za-z0-9]+$/.test(k))) && new Set(m.classes).size === 3;
  if (!classesOk) err("matching_to_sample.classes debe listar 3 clases distintas (p. ej. [1, 2, 3]): cada ensayo presenta las 3 comparaciones de una fila.");
  // Sets de estímulos: uno por grupo (o «default» si el estudio no tiene grupos).
  const sets = m.stimulus_sets;
  const want = groups.length ? groups : ["default"];
  if (!isObj(sets)) err(`matching_to_sample.stimulus_sets debe indicar la carpeta de estímulos de cada ${groups.length ? "grupo" : "estudio (clave «default»)"}.`);
  else {
    for (const g of want) if (typeof sets[g] !== "string" || !sets[g].trim()) err(`matching_to_sample.stimulus_sets.${g}: falta la carpeta de estímulos${groups.length ? " de ese grupo" : ""}.`);
    for (const k of Object.keys(sets)) if (!want.includes(k)) err(`matching_to_sample.stimulus_sets.${k}: ${groups.length ? "no es un grupo de group.available" : "sin grupos, la única clave admitida es «default»"}.`);
  }
  if (!/^(png|jpe?g|webp|svg)$/.test(m.file_extension ?? "")) err('matching_to_sample.file_extension debe ser "png", "jpg", "jpeg", "webp" o "svg".');
  const num = (x) => typeof x === "number" && Number.isFinite(x);
  if (!num(m.stimulus_size) || m.stimulus_size <= 0 || m.stimulus_size > 0.6) err("matching_to_sample.stimulus_size debe ser el lado largo de cada estímulo en alturas de ventana (entre 0 y 0,6; p. ej. 0.25).");
  const pt = (p) => Array.isArray(p) && p.length === 2 && p.every(num);
  if (!pt(m.sample_position)) err("matching_to_sample.sample_position debe ser [x, y] en alturas de ventana desde el centro (p. ej. [0, 0]).");
  if (!isObj(m.corner_positions) || CORNERS.some((c) => !pt(m.corner_positions[c]))) err(`matching_to_sample.corner_positions debe dar [x, y] (alturas de ventana desde el centro; y positiva hacia arriba) de las 4 esquinas: ${CORNERS.join(", ")}.`);
  if (!isInt(m.feedback_ms, 0)) err("matching_to_sample.feedback_ms debe ser un entero ≥ 0 (duración de la pantalla de feedback, en ms).");
  const fk = m.feedback_keys;
  if (!isObj(fk) || !["correct", "incorrect"].every((k) => Array.isArray(fk[k]) && fk[k].length >= 1 && fk[k].every((x) => typeof x === "string"))) err("matching_to_sample.feedback_keys debe listar las claves de texto del feedback: correct: [...] e incorrect: [...] (se elige una al azar en cada ensayo).");
  if (m.background !== undefined && (typeof m.background !== "string" || !/^#[0-9a-fA-F]{3,8}$|^[a-z]+$/.test(m.background))) err('matching_to_sample.background debe ser un color (p. ej. "#ffffff").');
  if (!isObj(m.blocks) || Object.keys(m.blocks).length === 0) { err("matching_to_sample.blocks debe definir al menos un bloque."); return; }
  for (const [id, b] of Object.entries(m.blocks)) {
    const w = `matching_to_sample.blocks.${id}`;
    if (!/^[A-Za-z0-9_]+$/.test(id)) err(`${w}: id no válido (letras, números o _).`);
    if (!isObj(b)) { err(`${w}: debe ser un objeto.`); continue; }
    if (!Array.isArray(b.relations) || b.relations.length === 0 || b.relations.some((r) => !Array.isArray(r) || r.length !== 2 || (rowsOk && r.some((x) => !m.rows.includes(x))) || r[0] === r[1])) err(`${w}: relations debe listar pares [fila de la muestra, fila de las comparaciones] de filas distintas de rows (p. ej. [["A", "B"]]).`);
    if (!isInt(b.trials_per_relation, 1)) err(`${w}: trials_per_relation debe ser un entero ≥ 1 (ensayos por muestra en cada hoja).`);
    const isStair = isObj(b.criterion) && b.criterion.staircase !== undefined;
    if (isStair) {
      // Motor 0.20.0: escalera de feedback (feedback_steps, criterion.staircase y max_trials).
      const st = b.criterion.staircase;
      const okP = (p) => typeof p === "number" && p >= 0 && p <= 1;
      if (!Array.isArray(b.feedback_steps) || b.feedback_steps.length < 2 || !b.feedback_steps.every(okP)) err(`${w}: feedback_steps debe listar al menos 2 probabilidades de feedback entre 0 y 1, del primer escalón al último (p. ej. [1, 0.75, 0.5, 0.25, 0]).`);
      if (b.feedback_p !== undefined) err(`${w}: con la escalera de feedback no se usa feedback_p (las probabilidades van en feedback_steps).`);
      if (b.repetitions !== undefined) err(`${w}: con la escalera de feedback no se usa repetitions (el bloque termina por el criterio o al llegar a max_trials).`);
      if (!isInt(b.max_trials, 1)) err(`${w}: la escalera de feedback necesita max_trials (máximo de ensayos del entrenamiento, p. ej. 504).`);
      if (!isObj(st) || !isInt(st.advance_run, 1) || !isInt(st.back_errors, 1)) err(`${w}: criterion.staircase necesita advance_run (aciertos seguidos en cada relación para subir de escalón) y back_errors (errores seguidos en una relación para bajar), enteros ≥ 1.`);
      if (Object.keys(b.criterion).length !== 1) err(`${w}: criterion.staircase no se puede combinar con otros criterios.`);
    } else {
      if (b.feedback_steps !== undefined) err(`${w}: feedback_steps solo se usa con criterion.staircase (escalera de feedback).`);
      if (!isInt(b.repetitions, 1)) err(`${w}: repetitions debe ser un entero ≥ 1.`);
      if (typeof b.feedback_p !== "number" || !(b.feedback_p >= 0 && b.feedback_p <= 1)) err(`${w}: feedback_p debe estar entre 0 y 1 (probabilidad de feedback en cada ensayo).`);
    }
    if (!POSITION_RULES.includes(b.positions)) err(`${w}: positions debe ser "all_placements" (las 24 colocaciones) o "balanced_correct" (la correcta, lo mismo en cada esquina).`);
    else if (isInt(b.trials_per_relation)) {
      const k = b.positions === "all_placements" ? 24 : 4;
      if (b.trials_per_relation % k !== 0) err(`${w}: con positions "${b.positions}", trials_per_relation debe ser múltiplo de ${k}.`);
    }
    if (b.max_trials !== undefined && !isInt(b.max_trials, 1)) err(`${w}: max_trials debe ser un entero ≥ 1.`);
    if (b.criterion !== undefined && !isStair) {
      const c = b.criterion;
      const hasC = isObj(c) && c.consecutive !== undefined;
      const hasM = isObj(c) && (c.min_correct !== undefined || c.min_correct_per_type !== undefined);
      const nTotal = Array.isArray(b.relations) && classesOk && isInt(b.trials_per_relation) ? b.relations.length * 3 * b.trials_per_relation : null;
      if (!isObj(c) || hasC === hasM) err(`${w}: criterion debe ser {consecutive: n} (aciertos seguidos) o una prueba ({min_correct: n} y/o {min_correct_per_type: n}), no los dos.`);
      else if (hasC && !isInt(c.consecutive, 1)) err(`${w}: criterion.consecutive debe ser un entero ≥ 1.`);
      else if (hasM) {
        if (c.min_correct !== undefined) {
          if (!isInt(c.min_correct, 0)) err(`${w}: criterion.min_correct debe ser un entero ≥ 0.`);
          else if (nTotal !== null && c.min_correct > nTotal) err(`${w}: criterion.min_correct (${c.min_correct}) es mayor que los ensayos de la prueba.`);
        }
        // Motor 0.21.0: mínimo en cada tipo de relación (cada tipo tiene 3 clases × trials_per_relation ensayos).
        if (c.min_correct_per_type !== undefined) {
          if (!isInt(c.min_correct_per_type, 0)) err(`${w}: criterion.min_correct_per_type debe ser un entero ≥ 0 (aciertos mínimos en cada tipo de relación).`);
          else if (isInt(b.trials_per_relation) && c.min_correct_per_type > 3 * b.trials_per_relation) err(`${w}: criterion.min_correct_per_type (${c.min_correct_per_type}) es mayor que los ensayos de cada tipo de relación (${3 * b.trials_per_relation}).`);
          if (c.stop_at_criterion) err(`${w}: stop_at_criterion solo se admite con un criterio global (min_correct) sin min_correct_per_type.`);
        }
        if (c.reference_min_correct !== undefined && (!isInt(c.reference_min_correct, 0) || (nTotal !== null && c.reference_min_correct > nTotal))) err(`${w}: criterion.reference_min_correct debe ser un entero entre 0 y los ensayos de la prueba (criterio de referencia que solo se registra).`);
        if (c.stop_at_criterion !== undefined && typeof c.stop_at_criterion !== "boolean") err(`${w}: criterion.stop_at_criterion debe ser true (se detiene al llegar al mínimo, como el piloto) o false (completa).`);
        if (isInt(b.repetitions) && b.repetitions !== 1) err(`${w}: una prueba (min_correct) debe tener repetitions: 1.`);
      }
      if (isObj(c) && c.reference_min_correct !== undefined && !hasM) err(`${w}: reference_min_correct necesita un criterio de prueba que decida (min_correct o min_correct_per_type).`);
    }
  }
  if (m.outcome !== undefined) {
    const o = m.outcome;
    if (!isObj(o) || typeof o.test !== "string" || typeof o.loop !== "string") err("matching_to_sample.outcome debe indicar test (id del bloque que decide la clasificación, p. ej. la equivalencia) y loop (id del bucle que lo contiene).");
    else if (!isObj(m.blocks[o.test]) || blockType(m.blocks[o.test]) !== "test") err(`matching_to_sample.outcome.test «${o.test}» debe ser una prueba (con criterion.min_correct o criterion.min_correct_per_type).`);
  }
  for (const k of ["correct", "incorrect"]) for (const key of fk?.[k] ?? []) for (const lang of ["es", "en"]) if (texts[lang] && typeof texts[lang][key] !== "string") err(`Falta texts.${lang}.${key} (texto del feedback).`);
}
