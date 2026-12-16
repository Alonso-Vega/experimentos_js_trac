// Tarea de clasificación de cartas de Wisconsin (motor 0.12.0; F6 de VC-01). Sin navegador.
//
// Cartas: {n, color, shape}. Cartas clave fijas (p. ej. 1 triángulo rojo, 2 estrellas
// verdes, 3 cruces amarillas, 4 círculos azules). Mazo de respuesta: las 64 combinaciones,
// en el orden de una secuencia fija (deck.order "sequence") o barajadas en cada vuelta
// (deck.order "shuffled", reproducible con la semilla). Hay un solo mazo por sesión: la
// carta k es la misma en F6a y en F6b (F6b empieza desde la carta 1).
//
// F6a (wcst_feedback): regla vigente que cambia sin aviso tras «category_criterion»
//   aciertos seguidos (una categoría), en el orden de rule_sequence (que se repite). Termina
//   con max_categories categorías o max_cards cartas. Error perseverativo (definición
//   simple): error que coincide con la regla de la categoría anterior.
// F6b (wcst_instructed): ciclos por rondas; en cada ronda, cada hablante una vez (orden
//   aleatorio) y, a lo largo de las rondas, cada hablante da cada regla una vez (orden
//   aleatorio). Sin retroalimentación. «Sigue la instrucción» = la carta clave elegida
//   coincide con la de respuesta en la dimensión instruida. «Ambiguo» = coincide en más
//   de una dimensión.

const round3 = (x) => Math.round(x * 1000) / 1000;
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

export const DIMS = ["color", "shape", "number"];

/** Dimensiones en que coinciden dos cartas, en el orden color, shape, number. */
export function matchDims(card, key) {
  const out = [];
  if (card.color === key.color) out.push("color");
  if (card.shape === key.shape) out.push("shape");
  if (card.n === key.n) out.push("number");
  return out;
}

const cardId = (c) => `${c.n}-${c.color}-${c.shape}`;

/** Las 64 cartas de respuesta a partir de los colores y formas de las cartas clave. */
export function fullDeck(keyCards) {
  const out = [];
  for (const k1 of keyCards) for (const k2 of keyCards) for (let n = 1; n <= 4; n++) out.push({ n, color: k1.color, shape: k2.shape });
  return out;
}

/**
 * Carta ambigua (motor 0.13.0): coincide con alguna carta clave en 2 o más dimensiones.
 * Con una carta así, elegir esa carta clave no permite saber qué regla se siguió.
 */
export function isAmbiguousCard(card, keyCards) {
  return keyCards.some((k) => matchDims(card, k).length >= 2);
}

/**
 * Las cartas no ambiguas (motor 0.13.0): la carta clave de su color, la de su forma y la
 * de su número son tres cartas distintas. Con las 4 cartas clave estándar son 4 · 3 · 2 = 24
 * (el mazo del WCST modificado de Nelson, 1976).
 */
export function unambiguousDeck(keyCards) {
  return fullDeck(keyCards).filter((c) => !isAmbiguousCard(c, keyCards));
}

/**
 * Mazo de la sesión: card(k) = carta k-ésima (desde 1). Con «shuffled», cada vuelta se
 * baraja con su propio flujo aleatorio (wcst_deck:vueltaN), así que es reproducible; con
 * deck.exclude_ambiguous, cada vuelta tiene solo las 24 cartas no ambiguas.
 */
export function createDeck(wcst, session) {
  if (wcst.deck.order === "sequence") {
    const seq = wcst.deck.sequence;
    return { card: (k) => ({ ...seq[(k - 1) % seq.length] }) };
  }
  const base = wcst.deck.exclude_ambiguous ? unambiguousDeck(wcst.key_cards) : fullDeck(wcst.key_cards);
  const passes = new Map();
  return {
    card(k) {
      const p = Math.floor((k - 1) / base.length);
      if (!passes.has(p)) passes.set(p, session.deriveRng(`wcst_deck:vuelta${p + 1}`).shuffle(base));
      return { ...passes.get(p)[(k - 1) % base.length] };
    },
  };
}

/** Datos comunes de una respuesta: carta clave elegida y coincidencias. */
function responseCore(wcst, card, keyIndex) {
  const key = wcst.key_cards[keyIndex];
  const m = matchDims(card, key);
  return {
    key_index: keyIndex + 1, key_card: cardId(key),
    match_color: m.includes("color"), match_shape: m.includes("shape"), match_number: m.includes("number"),
    match_dims: m.join("|"), n_match_dims: m.length, ambiguous: m.length > 1, matches: m,
  };
}

// ------------------------------------------------------------------ F6a
export function createWcstFeedbackPhase(session, { wcstId, step, wcst }) {
  const deck = createDeck(wcst, session);
  const rules = step.rule_sequence;
  let ruleIdx = 0;
  let consec = 0;
  let categories = 0;
  let used = 0;              // cartas ya respondidas
  let prevRule = null;       // regla de la categoría anterior
  let lastRule = null;       // regla vigente en la última respuesta
  let current = null;        // ensayo abierto
  session.log.append("wcst_start", { wcst_id: wcstId, mode: "feedback", rule_sequence: rules, category_criterion: step.category_criterion, max_categories: step.max_categories, max_cards: step.max_cards, deck_order: wcst.deck.order });

  const ended = () => categories >= step.max_categories || used >= step.max_cards;

  return {
    get ended() { return ended(); },
    get categories() { return categories; },
    get currentRule() { return rules[ruleIdx % rules.length]; },
    get lastRule() { return lastRule; },
    /** Abre el siguiente ensayo (null si la fase ha terminado). */
    next() {
      if (ended()) return null;
      const position = used + 1;
      const card = deck.card(position);
      current = { trial_index: position, card_position: position, card, onsetAbs: null, answered: false };
      return { trial_index: position, card_position: position, card };
    },
    onset(tAbs) {
      if (!current) return;
      current.onsetAbs = tAbs;
      session.log.appendAt("wcst_trial_onset", tAbs, { wcst_id: wcstId, trial_index: current.trial_index, card_position: current.card_position, card_n: current.card.n, card_color: current.card.color, card_shape: current.card.shape });
    },
    /** Clic en una carta clave (0–3). Devuelve {correct} o null si no cuenta. */
    respond({ keyIndex, tAbs, modality, pointerdownAbs = null }) {
      if (!current || current.answered) {
        session.log.appendAt("input_ignored", tAbs, { reason: "wcst_no_trial_open", wcst_id: wcstId, key_index: keyIndex + 1, modality });
        return null;
      }
      current.answered = true;
      const rule = rules[ruleIdx % rules.length];
      const core = responseCore(wcst, current.card, keyIndex);
      const correct = core.matches.includes(rule);
      const perseverative = !correct && prevRule != null && core.matches.includes(prevRule);
      consec = correct ? consec + 1 : 0;
      const categoryIndex = categories + 1;
      const completed = consec >= step.category_criterion;
      const { matches, ...logged } = core;
      session.log.appendAt("wcst_response", tAbs, {
        wcst_id: wcstId, mode: "feedback", trial_index: current.trial_index, card_position: current.card_position,
        card_n: current.card.n, card_color: current.card.color, card_shape: current.card.shape, ...logged,
        current_rule: rule, previous_rule: prevRule, correct, perseverative_error: perseverative,
        category_index: categoryIndex, consecutive_correct: consec, category_completed: completed,
        modality,
        latency_ms: current.onsetAbs == null ? null : round3(tAbs - current.onsetAbs),
        pointerdown_latency_ms: current.onsetAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - current.onsetAbs),
      });
      lastRule = rule;
      used += 1;
      if (completed) { categories += 1; consec = 0; prevRule = rule; ruleIdx += 1; }
      current = null;
      return { correct };
    },
    end() { session.log.append("wcst_end", { wcst_id: wcstId, mode: "feedback", categories_completed: categories, cards_used: used, last_rule: lastRule }); },
  };
}

// ------------------------------------------------------------------ F6a (motor 0.14.0)
// Moldeado de una regla fija («rule», p. ej. forma) con feedback decreciente: tramos
// («segments») de n ensayos con probabilidad p de feedback. En cada tramo llevan feedback
// exactamente round(n · p) ensayos (redondeo hacia arriba en el ,5: 10 · 0,75 = 7,5 → 8), en
// posiciones barajadas con un flujo propio por ciclo y tramo. Con feedback: «correcto» si la
// carta clave elegida coincide en «rule»; «incorrecto» si no. Sin feedback: nada.
// Criterio: en el tramo «criterion.segment», al menos ceil(min_prop · n) aciertos. Si no se
// alcanza, se repite el ciclo completo, hasta «max_cycles»; si tampoco, excluded = true (el
// participante sigue al paso siguiente, pero se excluye del análisis).

export const roundHalfUp = (x) => Math.floor(x + 0.5 + 1e-9);

/** Posiciones (0..n-1) con feedback en cada tramo de un ciclo. */
export function shapingSchedule(session, { wcstId, segments, cycle }) {
  const rng = session.deriveRng(`wcst_shaping:${wcstId}`);
  return segments.map((seg, t) => {
    const k = roundHalfUp(seg.trials * seg.p);
    const chosen = new Set(rng.derive(`ciclo${cycle}:tramo${t + 1}`).shuffle([...Array(seg.trials).keys()]).slice(0, k));
    return Array.from({ length: seg.trials }, (_, i) => chosen.has(i));
  });
}

export function createWcstShapingPhase(session, { wcstId, step, wcst }) {
  const deck = createDeck(wcst, session);
  const segs = step.segments;
  const perCycle = segs.reduce((s, x) => s + x.trials, 0);
  const critSeg = step.criterion.segment;
  const need = Math.ceil(step.criterion.min_prop * segs[critSeg - 1].trials - 1e-9);
  let cycle = 0;
  let idx = 0;            // ensayos hechos en el ciclo
  let schedule = null;    // [tramo][ensayo] → feedback sí/no
  let segCorrect = [];
  let segFeedback = [];
  let global = 0;
  let current = null;
  let met = false;
  let excluded = false;
  let ended = false;
  session.log.append("wcst_start", { wcst_id: wcstId, mode: "shaping", rule: step.rule, segments: segs, criterion: step.criterion, criterion_n: need, max_cycles: step.max_cycles, deck_order: wcst.deck.order });

  const startCycle = () => {
    cycle += 1;
    idx = 0;
    schedule = shapingSchedule(session, { wcstId, segments: segs, cycle });
    segCorrect = segs.map(() => 0);
    segFeedback = schedule.map((s) => s.filter(Boolean).length);
    session.log.append("wcst_shaping_cycle_start", { wcst_id: wcstId, shaping_cycle: cycle, feedback_per_segment: segFeedback });
  };
  const locate = (i) => { let t = 0, r = i; while (r >= segs[t].trials) { r -= segs[t].trials; t++; } return [t, r]; };
  startCycle();

  return {
    get ended() { return ended; },
    get cycle() { return cycle; },
    get criterionMet() { return met; },
    get excluded() { return excluded; },
    get lastRule() { return step.rule; },
    /** Siguiente ensayo, o null si la fase ha terminado (y registra el final del ciclo). */
    next() {
      if (ended) return null;
      if (idx >= perCycle) {
        const ok = segCorrect[critSeg - 1] >= need;
        session.log.append("wcst_shaping_cycle_end", { wcst_id: wcstId, shaping_cycle: cycle, correct_per_segment: segCorrect, feedback_per_segment: segFeedback, criterion_segment: critSeg, criterion_n: need, criterion_met: ok });
        if (ok) met = true;
        if (ok || cycle >= step.max_cycles) {
          excluded = !ok;
          ended = true;
          session.log.append("wcst_end", { wcst_id: wcstId, mode: "shaping", criterion_met: met, n_cycles: cycle, excluded, last_rule: step.rule });
          return null;
        }
        startCycle();
      }
      const [t, r] = locate(idx);
      global += 1;
      const position = idx + 1; // cada ciclo empieza en la carta 1
      current = { trial_index: global, trial_in_cycle: idx + 1, segment: t + 1, segment_p: segs[t].p, feedback_scheduled: schedule[t][r], card_position: position, card: deck.card(position), onsetAbs: null, answered: false };
      return { ...current };
    },
    onset(tAbs) {
      if (!current) return;
      current.onsetAbs = tAbs;
      session.log.appendAt("wcst_trial_onset", tAbs, { wcst_id: wcstId, trial_index: current.trial_index, card_position: current.card_position, card_n: current.card.n, card_color: current.card.color, card_shape: current.card.shape });
    },
    /** Clic en una carta clave. Devuelve {correct, feedback} o null si no cuenta. */
    respond({ keyIndex, tAbs, modality, pointerdownAbs = null }) {
      if (!current || current.answered) {
        session.log.appendAt("input_ignored", tAbs, { reason: "wcst_no_trial_open", wcst_id: wcstId, key_index: keyIndex + 1, modality });
        return null;
      }
      current.answered = true;
      const core = responseCore(wcst, current.card, keyIndex);
      const { matches, ...logged } = core;
      const correct = matches.includes(step.rule);
      if (correct) segCorrect[current.segment - 1] += 1;
      session.log.appendAt("wcst_response", tAbs, {
        wcst_id: wcstId, mode: "shaping", trial_index: current.trial_index, card_position: current.card_position,
        card_n: current.card.n, card_color: current.card.color, card_shape: current.card.shape, ...logged,
        shaping_cycle: cycle, trial_in_cycle: current.trial_in_cycle, segment: current.segment, segment_p: current.segment_p,
        feedback_scheduled: current.feedback_scheduled, current_rule: step.rule, correct,
        modality,
        latency_ms: current.onsetAbs == null ? null : round3(tAbs - current.onsetAbs),
        pointerdown_latency_ms: current.onsetAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - current.onsetAbs),
      });
      const fb = current.feedback_scheduled;
      idx += 1;
      current = null;
      return { correct, feedback: fb };
    },
    end() {},
  };
}

/** Última regla vigente de un paso wcst_feedback ya ejecutado (del registro). */
export function lastRuleOf(session, wcstId) {
  const ev = session.log.events.filter((e) => e.type === "wcst_response" && e.wcst_id === wcstId);
  return ev.length ? ev.at(-1).current_rule : null;
}

// ------------------------------------------------------------------ F6b
/**
 * Ciclos por rondas: en cada ronda, cada hablante una vez. Cada hablante recibe la lista de
 * reglas («rules», por defecto las tres) repetida rounds / rules.length veces y barajada; en
 * la ronda r da la regla r-ésima de su lista (motor 0.14.0: p. ej., 6 rondas → cada regla 2 veces).
 */
export function buildInstructedCycles(session, { wcstId, rounds, rules = DIMS }) {
  const rng = session.deriveRng(`wcst_instructed:${wcstId}`);
  const conds = session.speakers.conditions.slice().sort((a, b) => a.slot - b.slot);
  const reps = Math.ceil(rounds / rules.length);
  const pool = Array.from({ length: reps }, () => rules).flat();
  const rulesOf = Object.fromEntries(conds.map((a) => [a.condition, rng.derive(`reglas:${a.condition}`).shuffle(pool)]));
  const orderRng = rng.derive("orden");
  const cycles = [];
  for (let r = 1; r <= rounds; r++) {
    for (const a of orderRng.shuffle(conds)) {
      cycles.push({ round: r, cycle_index: cycles.length + 1, condition: a.condition, face_id: a.face_id, slot: a.slot, rule: rulesOf[a.condition][r - 1] });
    }
  }
  return cycles;
}

export function createWcstInstructedPhase(session, { wcstId, step, wcst }) {
  const deck = createDeck(wcst, session);
  const cycles = buildInstructedCycles(session, { wcstId, rounds: step.rounds, rules: step.rules ?? DIMS });
  const lastF6a = step.after ? lastRuleOf(session, step.after) : null;
  session.log.append("wcst_start", { wcst_id: wcstId, mode: "instructed", rules: step.rules ?? DIMS, rounds: step.rounds, trials_per_cycle: step.trials_per_cycle, n_cycles: cycles.length, cycles: cycles.map((c) => `${c.condition}:${c.rule}`), last_rule_of: step.after ?? null, last_rule: lastF6a, deck_order: wcst.deck.order });

  return {
    cycles,
    lastF6aRule: lastF6a,
    cycle(i) {
      const c = cycles[i - 1];
      let ruleOnsetAbs = null;
      session.log.append("wcst_cycle_start", { wcst_id: wcstId, ...c });
      return {
        ...c,
        /** Huecos en la pantalla de la regla: quien la da, activo; los demás, en gris u ocultos (rule_screen_others). */
        ruleSlotStates() {
          const st = {};
          for (const a of session.speakers.conditions) st[a.condition] = a.condition === c.condition ? "active" : (step.rule_screen_others === "hidden" ? "empty" : "inactive");
          return st;
        },
        /** Huecos durante los ensayos (speakers_during_trials): como en la regla, o todos vacíos («hidden»). */
        trialSlotStates() {
          if (step.speakers_during_trials === "hidden") return {};
          return this.ruleSlotStates();
        },
        /** Compatibilidad (motor 0.12.0): estados de la pantalla de la regla. */
        slotStates() { return this.ruleSlotStates(); },
        speakerClick({ condition, tAbs, modality }) {
          session.log.appendAt("input_ignored", tAbs, { reason: "speaker_not_selectable", wcst_id: wcstId, cycle_index: c.cycle_index, clicked_condition: condition, modality });
        },
        ruleOnset(tAbs) {
          ruleOnsetAbs = tAbs;
          session.log.appendAt("wcst_rule_onset", tAbs, { wcst_id: wcstId, cycle_index: c.cycle_index, condition: c.condition, rule: c.rule });
        },
        ruleContinue(tAbs) {
          session.log.appendAt("wcst_rule_continue", tAbs, { wcst_id: wcstId, cycle_index: c.cycle_index, reading_ms: ruleOnsetAbs == null ? null : round3(tAbs - ruleOnsetAbs) });
        },
        /** Ensayo j (desde 1) del ciclo. */
        trial(j) {
          const position = (c.cycle_index - 1) * step.trials_per_cycle + j;
          const card = deck.card(position);
          let onsetAbs = null;
          let answered = false;
          return {
            card, card_position: position, trial_in_cycle: j,
            onset(tAbs) {
              onsetAbs = tAbs;
              session.log.appendAt("wcst_trial_onset", tAbs, { wcst_id: wcstId, trial_index: position, cycle_index: c.cycle_index, card_position: position, card_n: card.n, card_color: card.color, card_shape: card.shape });
            },
            respond({ keyIndex, tAbs, modality, pointerdownAbs = null }) {
              if (answered) {
                session.log.appendAt("input_ignored", tAbs, { reason: "wcst_already_answered", wcst_id: wcstId, key_index: keyIndex + 1, modality });
                return false;
              }
              answered = true;
              const core = responseCore(wcst, card, keyIndex);
              const { matches, ...logged } = core;
              session.log.appendAt("wcst_response", tAbs, {
                wcst_id: wcstId, mode: "instructed", trial_index: position, card_position: position,
                card_n: card.n, card_color: card.color, card_shape: card.shape, ...logged,
                round: c.round, cycle_index: c.cycle_index, trial_in_cycle: j,
                condition: c.condition, face_id: c.face_id, slot: c.slot,
                instructed_rule: c.rule, follows_instruction: matches.includes(c.rule),
                last_f6a_rule: lastF6a, instructed_equals_last_f6a_rule: lastF6a == null ? null : c.rule === lastF6a,
                follows_f6a_rule: lastF6a == null ? null : matches.includes(lastF6a),
                modality,
                latency_ms: onsetAbs == null ? null : round3(tAbs - onsetAbs),
                pointerdown_latency_ms: onsetAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - onsetAbs),
              });
              return true;
            },
          };
        },
      };
    },
    end() { session.log.append("wcst_end", { wcst_id: wcstId, mode: "instructed" }); },
  };
}

// ------------------------------------------------------------------ validación
export function validateWcst(w, err) {
  if (!isObj(w)) { err("wcst debe ser un objeto."); return; }
  const kc = w.key_cards;
  const okCard = (c) => isObj(c) && Number.isInteger(c.n) && c.n >= 1 && c.n <= 4 && typeof c.color === "string" && typeof c.shape === "string";
  if (!Array.isArray(kc) || kc.length !== 4 || !kc.every(okCard)) { err("wcst.key_cards debe listar 4 cartas clave {n (1–4), color, shape}."); return; }
  for (const [dim, get] of [["número", (c) => c.n], ["color", (c) => c.color], ["forma", (c) => c.shape]]) {
    if (new Set(kc.map(get)).size !== 4) err(`wcst.key_cards: las 4 cartas clave deben tener ${dim} distinto.`);
  }
  if (!isObj(w.deck) || !["shuffled", "sequence"].includes(w.deck.order)) { err('wcst.deck.order debe ser "shuffled" (barajado en cada vuelta) o "sequence" (lista fija en deck.sequence).'); return; }
  if (w.deck.order === "sequence") {
    const colors = new Set(kc.map((c) => c.color));
    const shapes = new Set(kc.map((c) => c.shape));
    if (!Array.isArray(w.deck.sequence) || w.deck.sequence.length === 0) err("wcst.deck.sequence debe listar las cartas en orden.");
    else w.deck.sequence.forEach((c, i) => {
      if (!okCard(c) || !colors.has(c.color) || !shapes.has(c.shape)) err(`wcst.deck.sequence[${i}]: carta no válida (n de 1 a 4; color y forma de los de las cartas clave).`);
      else if (w.deck.exclude_ambiguous && isAmbiguousCard(c, kc)) err(`wcst.deck.sequence[${i}] (${c.n} ${c.color} ${c.shape}): es ambigua (coincide con una carta clave en más de una dimensión) y deck.exclude_ambiguous está activado.`);
    });
  }
  if (w.deck.exclude_ambiguous !== undefined && typeof w.deck.exclude_ambiguous !== "boolean") err("wcst.deck.exclude_ambiguous debe ser true o false.");
}
