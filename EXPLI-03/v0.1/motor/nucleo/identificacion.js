// Entrenamiento a criterio de la relación cara–descripción (motor 0.13.0; F2b de VC-01).
// Sin navegador.
//
// Bloques de ensayos: en cada bloque, cada condición una vez, en orden aleatorio (flujo
// propio derivado de la semilla, uno por bloque). En cada ensayo aparece la descripción breve
// de una condición (speakers.conditions.<H>.short_description) y se elige uno de los 4
// hablantes, en sus huecos fijos. Retroalimentación: correcto / incorrecto (sin indicar cuál
// era el correcto). Termina al encadenar «criterion_blocks» bloques sin errores, o al llegar
// a «max_blocks» bloques (entonces se registra que no se alcanzó el criterio y se continúa).
//
// Motor 0.15.0:
//   - dentro de un bucle de criterio (criterion_loop), cada evento lleva {loop_id, attempt}
//     y cada intento usa su propio flujo aleatorio (los bloques no se repiten igual);
//   - excludeIfNotMet: si no se alcanza el criterio, ident_end lleva excluded = true (la
//     sesión continúa; la persona queda marcada para excluirla del análisis).
//
// Eventos: ident_start, ident_block_start, ident_trial_start, ident_onset, ident_choice,
// ident_block_end, ident_end; clics fuera de un ensayo abierto: input_ignored.

const round3 = (x) => Math.round(x * 1000) / 1000;

export function createIdentificationPhase(session, { identId, criterionBlocks, maxBlocks, excludeIfNotMet = false }) {
  const sp = session.speakers;
  if (!sp) throw new Error("El entrenamiento a criterio necesita hablantes (speakers).");
  const conds = sp.conditions.slice().sort((a, b) => a.slot - b.slot);
  const info = (c) => sp.conditions.find((a) => a.condition === c);
  const at = session.attemptInfo ?? {};
  // Sin bucle, la misma etiqueta que en el 0.13.0 (mismos órdenes con la misma semilla).
  const rng = session.deriveRng(at.attempt ? `speaker_identification:${identId}:intento${at.attempt}` : `speaker_identification:${identId}`);
  let block = 0;            // bloque en curso (desde 1)
  let order = [];           // condiciones del bloque en curso
  let pos = 0;              // ensayos ya hechos en el bloque
  let blockErrors = 0;
  let cleanRun = 0;         // bloques seguidos sin errores
  let reached = false;
  let reachedAt = null;
  let trialGlobal = 0;
  let current = null;
  let ended = false;
  const startInfo = { ident_id: identId, criterion_blocks: criterionBlocks, max_blocks: maxBlocks, ...at };
  if (excludeIfNotMet) startInfo.exclude_if_not_met = true;
  session.log.append("ident_start", startInfo);

  const startBlock = () => {
    block += 1;
    order = rng.derive(`bloque${block}`).shuffle(conds.map((a) => a.condition));
    pos = 0;
    blockErrors = 0;
    session.log.append("ident_block_start", { ident_id: identId, block, order, ...at });
  };

  return {
    get ended() { return ended; },
    get criterionReached() { return reached; },
    get block() { return block; },
    /** Siguiente ensayo, o null si la fase ha terminado. */
    next() {
      if (ended) return null;
      if (block === 0 || pos >= order.length) {
        if (block > 0) {
          // cierre del bloque anterior
          cleanRun = blockErrors === 0 ? cleanRun + 1 : 0;
          session.log.append("ident_block_end", { ident_id: identId, block, n_errors: blockErrors, clean_run: cleanRun, ...at });
          if (cleanRun >= criterionBlocks) { reached = true; reachedAt = block; }
          if (reached || block >= maxBlocks) {
            ended = true;
            const endInfo = { ident_id: identId, criterion_reached: reached, criterion_block: reachedAt, n_blocks: block, ...at };
            if (excludeIfNotMet) endInfo.excluded = !reached;
            session.log.append("ident_end", endInfo);
            return null;
          }
        }
        startBlock();
      }
      const target = order[pos];
      trialGlobal += 1;
      current = { trial_index: trialGlobal, block, trial_in_block: pos + 1, target, onsetAbs: null, answered: false };
      session.log.append("ident_trial_start", { ident_id: identId, trial_index: trialGlobal, block, trial_in_block: pos + 1, target, target_face_id: info(target).face_id, target_slot: info(target).slot, ...at });
      return { ...current };
    },
    onset(tAbs) {
      if (!current) return;
      current.onsetAbs = tAbs;
      session.log.appendAt("ident_onset", tAbs, { ident_id: identId, trial_index: current.trial_index, ...at });
    },
    /** Clic sobre un hablante. Devuelve {correct} o null si no cuenta. */
    choose({ condition, tAbs, modality, pointerdownAbs = null }) {
      if (!current || current.answered) {
        session.log.appendAt("input_ignored", tAbs, { reason: "ident_no_trial_open", ident_id: identId, clicked_condition: condition, modality, ...at });
        return null;
      }
      current.answered = true;
      const correct = condition === current.target;
      if (!correct) blockErrors += 1;
      session.log.appendAt("ident_choice", tAbs, {
        ident_id: identId, trial_index: current.trial_index, block: current.block, trial_in_block: current.trial_in_block,
        target: current.target, chosen: condition, chosen_slot: info(condition).slot, correct, modality,
        latency_ms: current.onsetAbs == null ? null : round3(tAbs - current.onsetAbs),
        pointerdown_latency_ms: current.onsetAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - current.onsetAbs),
        ...at,
      });
      pos += 1;
      current = null;
      return { correct };
    },
  };
}

/**
 * Bucle de criterio (motor 0.15.0; F2 + F2b de VC-01). Sin navegador: decide, al final de
 * cada intento, si se sale (criterio alcanzado), se repite o se termina la sesión.
 * El criterio se lee del registro: el ident_end del test «check» en ese intento.
 *
 * @returns {{begin(n:number):void, settle(n:number):"met"|"retry"|"fail"}}
 */
export function createCriterionLoop(session, { loopId, check, maxAttempts, onFail = "end_session" }) {
  return {
    begin(n) { session.beginAttempt(loopId, n); },
    settle(n) {
      const end = session.log.events.findLast((e) => e.type === "ident_end" && e.ident_id === check && e.loop_id === loopId && e.attempt === n);
      const met = end?.criterion_reached === true;
      if (met || n >= maxAttempts) {
        const endedSession = !met && onFail === "end_session";
        session.endLoop(loopId, { criterion_met: met, n_attempts: n, max_attempts: maxAttempts, ended_session: endedSession });
        if (endedSession) session.finish("criterion_not_met");
        return met ? "met" : "fail";
      }
      return "retry";
    },
  };
}
