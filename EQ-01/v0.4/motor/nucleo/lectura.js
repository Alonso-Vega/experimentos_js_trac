// Lectura de los textos de los hablantes (motor 0.10.0; F2 de VC-01). Sin navegador.
//
// 1. Vuelta guiada: los hablantes se leen uno a uno en el orden de lectura contrabalanceado
//    (session.speakers, reading_order). Solo se puede abrir el que toca.
// 2. Relectura libre: cualquiera, las veces que se quiera, sin límite de tiempo (se mide).
//    Se puede terminar cuando todos se han leído al menos una vez y no hay texto abierto.
// La pantalla solo informa (clic, bocadillo visible, «Cerrar», «Continuar»); aquí se decide
// qué está permitido y qué se registra.
//
// Eventos: reading_start, reading_open (clic que abre), reading_onset (bocadillo visible),
// reading_close (con duration_ms = cierre − bocadillo visible), reading_end. Las entradas no
// permitidas: input_ignored (reason reading_not_available / reading_already_open).

const round3 = (x) => Math.round(x * 1000) / 1000;

/**
 * @param {object} session
 * @param {{readingId:string, guidedMinMs?:number}} p
 *   guidedMinMs (motor 0.13.0): en la vuelta guiada, «Cerrar» no cuenta hasta pasados esos
 *   ms desde que el bocadillo es visible (0 = sin mínimo). En la relectura libre no se aplica.
 */
export function createReadingPhase(session, { readingId, guidedMinMs = 0 }) {
  const sp = session.speakers;
  if (!sp) throw new Error("La lectura de textos necesita hablantes (speakers).");
  const guidedOrder = sp.conditions.slice().sort((a, b) => a.reading_order - b.reading_order).map((a) => a.condition);
  const info = (c) => sp.conditions.find((a) => a.condition === c);
  const read = new Set();
  let round = "guided";
  let guidedIndex = 0;
  let open = null;      // { condition, openIndex, openAbs, onsetAbs }
  let openCount = 0;
  let ended = false;

  // Motor 0.15.0: dentro de un bucle de criterio, cada evento lleva {loop_id, attempt}.
  const at = session.attemptInfo ?? {};
  session.log.append("reading_start", { reading_id: readingId, guided_order: guidedOrder, ...at });

  const base = (c) => ({ reading_id: readingId, condition: c, face_id: info(c).face_id, slot: info(c).slot, reading_order: info(c).reading_order, ...at });
  const ignore = (tAbs, reason, c, modality) => session.log.appendAt("input_ignored", tAbs, { reason, reading_id: readingId, clicked_condition: c, clicked_slot: info(c)?.slot ?? null, round, modality, ...at });

  const phase = {
    guidedOrder,
    get round() { return round; },
    get ended() { return ended; },
    /** Hablante que toca en la vuelta guiada (null en la relectura libre). */
    get expected() { return round === "guided" ? guidedOrder[guidedIndex] : null; },
    get openCondition() { return open?.condition ?? null; },
    get readConditions() { return [...read]; },

    canOpen(c) { return !ended && !open && (round === "free" || c === guidedOrder[guidedIndex]); },

    /** Clic sobre un hablante. Devuelve true si se abre su texto. */
    open({ condition, tAbs, modality }) {
      if (ended) { ignore(tAbs, "reading_ended", condition, modality); return false; }
      if (open) { ignore(tAbs, "reading_already_open", condition, modality); return false; }
      if (!phase.canOpen(condition)) { ignore(tAbs, "reading_not_available", condition, modality); return false; }
      openCount += 1;
      open = { condition, openIndex: openCount, openAbs: tAbs, onsetAbs: null };
      session.log.appendAt("reading_open", tAbs, { ...base(condition), round, open_index: openCount, modality });
      return true;
    },

    /** El bocadillo ya se ve (primer fotograma). Desde aquí se mide la duración. */
    shown(tAbs) {
      if (!open || open.onsetAbs != null) return;
      open.onsetAbs = tAbs;
      session.log.appendAt("reading_onset", tAbs, { ...base(open.condition), round, open_index: open.openIndex });
    },

    /** Momento (reloj absoluto) a partir del cual «Cerrar» cuenta; null si no hay mínimo o aún no se ve el bocadillo. */
    closeAvailableAt() {
      if (!open || round !== "guided" || !guidedMinMs) return null;
      return open.onsetAbs == null ? null : open.onsetAbs + guidedMinMs;
    },

    /** El botón «Cerrar» se ha activado (solo para el registro). */
    closeEnabled(tAbs) {
      if (open) session.log.appendAt("reading_close_enabled", tAbs, { ...base(open.condition), round, open_index: open.openIndex, min_ms: guidedMinMs });    },

    /** «Cerrar». En la vuelta guiada pasa al siguiente; tras el cuarto, empieza la libre. */
    close({ tAbs, modality }) {
      if (!open) return false;
      // Motor 0.13.0: tiempo mínimo de lectura en la vuelta guiada.
      if (round === "guided" && guidedMinMs > 0 && (open.onsetAbs == null || tAbs - open.onsetAbs < guidedMinMs)) {
        ignore(tAbs, "reading_too_early", open.condition, modality);
        return false;
      }
      const from = open.onsetAbs ?? open.openAbs;
      session.log.appendAt("reading_close", tAbs, {
        ...base(open.condition), round, open_index: open.openIndex, modality,
        duration_ms: round3(tAbs - from), duration_from: open.onsetAbs != null ? "onset" : "click",
      });
      read.add(open.condition);
      open = null;
      if (round === "guided") {
        guidedIndex += 1;
        if (guidedIndex >= guidedOrder.length) round = "free";
      }
      return true;
    },

    canFinish() { return !ended && !open && round === "free" && read.size === guidedOrder.length; },

    /** «Continuar». Devuelve false (sin registrar nada) si aún no se puede. */
    finish({ tAbs }) {
      if (!phase.canFinish()) return false;
      ended = true;
      session.log.appendAt("reading_end", tAbs, { reading_id: readingId, n_openings: openCount, ...at });
      return true;
    },

    /** Estado de cada hueco ahora mismo (para renderSpeakerRow). */
    slotStates() {
      const st = {};
      for (const a of sp.conditions) {
        const c = a.condition;
        if (open) st[c] = c === open.condition ? "active" : "inactive";
        else if (round === "guided") st[c] = c === guidedOrder[guidedIndex] ? "selectable" : "inactive";
        else st[c] = "selectable";
      }
      return st;
    },
  };
  return phase;
}
