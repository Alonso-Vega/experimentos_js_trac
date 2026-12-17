// Diferencial semántico (motor 0.9.0): validación de la configuración, recodificación y
// medias por subescala. Sin navegador: se prueba con Node.
//
// Cada ítem es una escala bipolar de «points» puntos (p. ej. 7) entre un polo izquierdo y
// uno derecho. Valor bruto: 1 = punto más a la izquierda … points = más a la derecha.
// Valor recodificado: igual al bruto, o (points + 1 − bruto) si el ítem lleva reverse: true
// (ítems con el polo «alto» de su subescala a la izquierda). Así, en todas las subescalas,
// el valor alto significa lo mismo (más bueno, más coherente, más potente, más activo…).

const LANGS = ["es", "en"];
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

export const SPEAKER_ORDERS = ["random", "slot"];
// Motor 0.10.0: cómo se ven los demás hablantes mientras se evalúa a uno.
export const OTHER_SPEAKERS = ["hidden", "grey"];
// Motor 0.15.0: dónde aparece el evaluado. «slot»: en su hueco fijo (por defecto); «center»:
// solo él, arriba y en el centro (para evitar sesgos de posición). Con «center» no se ven los
// demás hablantes, así que other_speakers debe ser "hidden".
export const SPEAKER_POSITIONS = ["slot", "center"];

/**
 * Estado de cada hueco en la pantalla del hablante evaluado: él, activo; los demás, vacíos
 * («hidden»: su hueco sigue ocupando su sitio, pero no se ve nada) o en gris («grey»).
 */
export function sdSlotStates(speakers, evaluated, otherSpeakers) {
  const states = {};
  for (const a of speakers.conditions) states[a.condition] = a.condition === evaluated ? "active" : otherSpeakers === "grey" ? "inactive" : "empty";
  return states;
}

/** Valor recodificado de un ítem. */
export function scoreItem(raw, item, points) {
  if (!Number.isInteger(raw) || raw < 1 || raw > points) throw new Error(`Valor fuera de escala: ${raw} (1–${points})`);
  return item.reverse ? points + 1 - raw : raw;
}

/**
 * Medias por subescala de un hablante en una aplicación.
 * @param {object[]} items   ítems de la configuración
 * @param {Record<string, number>} values  valor bruto de cada ítem (id → 1..points)
 * @param {number} points
 * @returns {{subscale:string, n_items:number, mean_scored:number}[]}  en el orden en que aparecen las subescalas
 */
export function subscaleMeans(items, values, points) {
  const acc = new Map();
  for (const it of items) {
    if (!(it.id in values)) throw new Error(`Falta la respuesta al ítem ${it.id}`);
    const s = acc.get(it.subscale) ?? { sum: 0, n: 0 };
    s.sum += scoreItem(values[it.id], it, points);
    s.n += 1;
    acc.set(it.subscale, s);
  }
  return [...acc.entries()].map(([subscale, s]) => ({ subscale, n_items: s.n, mean_scored: round6(s.sum / s.n) }));
}

/** ¿Están respondidos todos los ítems? (condición para activar «Continuar»). */
export function isComplete(items, values) {
  return items.every((it) => Number.isInteger(values[it.id]));
}

/** Validación del apartado semantic_differential. */
export function validateSemanticDifferential(sd, err) {
  if (!isObj(sd)) { err("semantic_differential debe ser un objeto."); return; }
  if (!Number.isInteger(sd.points) || sd.points < 3 || sd.points > 11 || sd.points % 2 === 0) err("semantic_differential.points debe ser un número entero impar entre 3 y 11 (p. ej. 7).");
  if (!SPEAKER_ORDERS.includes(sd.speaker_order)) err(`semantic_differential.speaker_order debe ser uno de ${SPEAKER_ORDERS.join(", ")} (random: orden aleatorio de los hablantes en cada aplicación; slot: de izquierda a derecha).`);
  if (!OTHER_SPEAKERS.includes(sd.other_speakers)) err('semantic_differential.other_speakers debe ser "hidden" (los demás hablantes no se ven; sus huecos quedan vacíos) o "grey" (se ven en gris).');
  if (sd.speaker_position !== undefined && !SPEAKER_POSITIONS.includes(sd.speaker_position)) err('semantic_differential.speaker_position debe ser "slot" (el evaluado en su hueco) o "center" (el evaluado arriba y en el centro).');
  if (sd.speaker_position === "center" && sd.other_speakers !== "hidden") err('semantic_differential: con speaker_position "center", other_speakers debe ser "hidden" (los demás hablantes no se ven).');
  if (!Array.isArray(sd.items) || sd.items.length === 0) { err("semantic_differential.items debe listar al menos un ítem."); return; }
  const ids = new Set();
  sd.items.forEach((it, i) => {
    const w = `semantic_differential.items[${i}] (${it?.id ?? "sin id"})`;
    if (!/^[A-Za-z0-9_]+$/.test(it?.id ?? "")) err(`${w}: id no válido.`);
    if (ids.has(it?.id)) err(`${w}: id repetido.`);
    ids.add(it?.id);
    if (!/^[A-Za-z0-9_]+$/.test(it?.subscale ?? "")) err(`${w}: subscale no válida (letras, números o _).`);
    for (const pole of ["left", "right"]) for (const lang of LANGS) if (typeof it?.[pole]?.[lang] !== "string" || !it[pole][lang].trim()) err(`${w}: falta ${pole}.${lang}.`);
    if (typeof it?.reverse !== "boolean") err(`${w}: reverse debe ser true (el polo alto de la subescala está a la izquierda: se recodifica) o false.`);
  });
}

/**
 * Orden de los hablantes en una aplicación del diferencial: aleatorio (flujo propio
 * derivado de la semilla y del id de la aplicación, así que es reproducible y no altera
 * otras aleatorizaciones) o de izquierda a derecha.
 */
export function speakerOrder(session, sdId, mode) {
  const bySlot = session.speakers.conditions.slice().sort((a, b) => a.slot - b.slot).map((a) => a.condition);
  return mode === "random" ? session.deriveRng(`semantic_differential:${sdId}`).shuffle(bySlot) : bySlot;
}

/**
 * Registro de una aplicación del diferencial (p. ej., F1). La pantalla solo informa de lo
 * que ocurre; aquí se decide qué se registra y si se puede continuar.
 * Eventos: sd_application_start, sd_screen_onset, sd_item_click, sd_screen_submit, sd_application_end.
 */
export function createSdApplication(session, { sdId, config }) {
  const sd = config.semantic_differential;
  const order = speakerOrder(session, sdId, sd.speaker_order);
  const conditionInfo = (cond) => session.speakers.conditions.find((a) => a.condition === cond);
  session.log.append("sd_application_start", { sd_id: sdId, speaker_order: order, n_items: sd.items.length, points: sd.points });

  return {
    order,
    /** Pantalla del hablante número k (desde 1) de esta aplicación. */
    screen(k) {
      const condition = order[k - 1];
      const info = conditionInfo(condition);
      const values = {};
      let onsetAbs = null;
      let submitted = false;
      const base = { sd_id: sdId, speaker_index: k, condition, face_id: info.face_id, slot: info.slot };
      // Motor 0.15.0: solo se registra si no es la posición por defecto (los registros anteriores no cambian).
      if (sd.speaker_position === "center") base.speaker_position = "center";
      return {
        condition, info,
        onset(tAbs) {
          onsetAbs = tAbs;
          session.log.appendAt("sd_screen_onset", tAbs, { ...base, item_ids: sd.items.map((it) => it.id) });
        },
        /** Clic en un punto de un ítem. Se registra siempre (también los cambios). */
        click({ itemId, value, tAbs, modality }) {
          if (submitted) {
            session.log.appendAt("input_ignored", tAbs, { reason: "sd_already_submitted", item_id: itemId, modality, ...base });
            return false;
          }
          const item = sd.items.find((it) => it.id === itemId);
          if (!item || !Number.isInteger(value) || value < 1 || value > sd.points) throw new Error(`Respuesta no válida: ${itemId}=${value}`);
          const previous = values[itemId] ?? null;
          values[itemId] = value;
          session.log.appendAt("sd_item_click", tAbs, {
            ...base, item_id: itemId, value, previous_value: previous, modality,
            latency_ms: onsetAbs == null ? null : round3(tAbs - onsetAbs),
          });
          return true;
        },
        get values() { return { ...values }; },
        canSubmit() { return !submitted && isComplete(sd.items, values); },
        /** Cierra la pantalla. Devuelve false (y no registra nada) si faltan ítems. */
        submit(tAbs, method = "button") {
          if (!this.canSubmit()) return false;
          submitted = true;
          session.log.appendAt("sd_screen_submit", tAbs, {
            ...base, values: { ...values }, method,
            latency_ms: onsetAbs == null ? null : round3(tAbs - onsetAbs),
          });
          return true;
        },
      };
    },
    end() { session.log.append("sd_application_end", { sd_id: sdId }); },
  };
}

function round3(x) { return Math.round(x * 1000) / 1000; }
function round6(x) { return Math.round(x * 1e6) / 1e6; }
