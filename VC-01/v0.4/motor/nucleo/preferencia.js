// Preferencia por pares (motor 0.10.0; F4 de VC-01). Sin navegador.
//
// Ensayos: todos los pares de condiciones × «repetitions», en orden aleatorio (flujo propio
// derivado de la semilla y del id del paso: reproducible y sin alterar otras
// aleatorizaciones). Cada hablante aparece en su hueco fijo (session.speakers): el que está
// más a la izquierda del par es «left». Solo cuentan los clics sobre los 2 del par.
//
// Eventos: pref_start, pref_trial_start, pref_onset, pref_choice, pref_end; clics no
// válidos: input_ignored (reason speaker_inactive / pref_already_chosen).

const round3 = (x) => Math.round(x * 1000) / 1000;

/** Pares de condiciones ordenados por hueco (izquierda, derecha). */
export function conditionPairs(speakers) {
  const bySlot = speakers.conditions.slice().sort((a, b) => a.slot - b.slot);
  const pairs = [];
  for (let i = 0; i < bySlot.length; i++) for (let j = i + 1; j < bySlot.length; j++) pairs.push([bySlot[i], bySlot[j]]);
  return pairs;
}

/** Lista de ensayos de la sesión (aleatoria, reproducible con la semilla). */
export function buildPreferenceTrials(session, { prefId, repetitions }) {
  const pool = [];
  for (let r = 0; r < repetitions; r++) for (const p of conditionPairs(session.speakers)) pool.push(p);
  return session.deriveRng(`paired_preference:${prefId}`).shuffle(pool).map(([l, r], i) => ({
    trial_index: i + 1,
    left: l.condition, right: r.condition,
    left_slot: l.slot, right_slot: r.slot,
    pair_id: `${l.condition}-${r.condition}`,
  }));
}

export function createPreferencePhase(session, { prefId, repetitions }) {
  const trials = buildPreferenceTrials(session, { prefId, repetitions });
  const slotOf = (c) => session.speakers.conditions.find((a) => a.condition === c).slot;
  session.log.append("pref_start", { pref_id: prefId, repetitions, n_trials: trials.length });

  return {
    trials,
    /** Ensayo k (desde 1). */
    trial(k) {
      const t = trials[k - 1];
      let onsetAbs = null;
      let chosen = null;
      session.log.append("pref_trial_start", { pref_id: prefId, trial_index: t.trial_index, pair_id: t.pair_id, left: t.left, right: t.right, left_slot: t.left_slot, right_slot: t.right_slot });
      return {
        ...t,
        /** Estado de cada hueco: los 2 del par, elegibles; los otros, en gris. */
        slotStates() {
          const st = {};
          for (const a of session.speakers.conditions) st[a.condition] = a.condition === t.left || a.condition === t.right ? "selectable" : "inactive";
          return st;
        },
        onset(tAbs) {
          onsetAbs = tAbs;
          session.log.appendAt("pref_onset", tAbs, { pref_id: prefId, trial_index: t.trial_index });
        },
        /** Clic sobre un hablante. Devuelve true si cuenta como elección. */
        choose({ condition, tAbs, modality, pointerdownAbs = null }) {
          const inPair = condition === t.left || condition === t.right;
          if (!inPair || chosen) {
            session.log.appendAt("input_ignored", tAbs, {
              reason: chosen ? "pref_already_chosen" : "speaker_inactive",
              pref_id: prefId, trial_index: t.trial_index, clicked_condition: condition, clicked_slot: slotOf(condition), modality,
            });
            return false;
          }
          chosen = condition;
          session.log.appendAt("pref_choice", tAbs, {
            pref_id: prefId, trial_index: t.trial_index, pair_id: t.pair_id,
            chosen: condition, not_chosen: condition === t.left ? t.right : t.left,
            chosen_slot: slotOf(condition), chosen_side: condition === t.left ? "left" : "right",
            modality,
            latency_ms: onsetAbs == null ? null : round3(tAbs - onsetAbs),
            pointerdown_latency_ms: onsetAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - onsetAbs),
          });
          return true;
        },
      };
    },
    end() { session.log.append("pref_end", { pref_id: prefId }); },
  };
}

/**
 * Puestos de una ordenación de preferencias: 1 = la más elegida. Empates: puesto medio
 * (p. ej., dos condiciones empatadas en 2.º y 3.º lugar → 2.5 cada una).
 * @param {Record<string, number>} counts  veces elegida por condición
 * @returns {Record<string, number>}
 */
export function preferenceRanks(counts) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const ranks = {};
  let i = 0;
  while (i < entries.length) {
    let j = i;
    while (j + 1 < entries.length && entries[j + 1][1] === entries[i][1]) j++;
    const avg = (i + 1 + j + 1) / 2;
    for (let k = i; k <= j; k++) ranks[entries[k][0]] = avg;
    i = j + 1;
  }
  return ranks;
}
