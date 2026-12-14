// Pasos «wcst_feedback» (F6a) y «wcst_instructed» (F6b) del motor 0.12.0.
//
// Disposición: fila de hablantes arriba (vacía en F6a; en F6b, quien da la regla activo y
// los demás en gris), debajo las 4 cartas clave (se responde con un clic en una de ellas),
// debajo la carta de respuesta y, en F6a, el texto de la retroalimentación.
// Las cartas se dibujan en SVG. Qué cuenta y qué se registra lo decide nucleo/wcst.js.

import { createWcstFeedbackPhase, createWcstInstructedPhase, createWcstShapingPhase } from "../nucleo/wcst.js";
import { renderSpeakerRow, placeBubble } from "./hablantes.js";
import { escapeHTML } from "./textos.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

// Colores bien distinguibles (también impresos en gris); otros nombres se usan tal cual.
const COLORS = { red: "#d62020", green: "#1f9a3a", yellow: "#f2c200", blue: "#1f4fd1" };

function shapeSVG(shape, x, y, s, fill) {
  const f = `fill="${fill}"`;
  if (shape === "circle") return `<circle cx="${x}" cy="${y}" r="${s * 0.9}" ${f}/>`;
  if (shape === "triangle") return `<polygon points="${x},${y - s} ${x + s},${y + s * 0.85} ${x - s},${y + s * 0.85}" ${f}/>`;
  if (shape === "cross") {
    const w = s * 0.36;
    return `<path d="M${x - w},${y - s}H${x + w}V${y - w}H${x + s}V${y + w}H${x + w}V${y + s}H${x - w}V${y + w}H${x - s}V${y - w}H${x - w}Z" ${f}/>`;
  }
  if (shape === "star") {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(`${(x + r * Math.cos(a)).toFixed(2)},${(y + r * Math.sin(a)).toFixed(2)}`);
    }
    return `<polygon points="${pts.join(" ")}" ${f}/>`;
  }
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s}">${escapeHTML(shape)}</text>`;
}

const LAYOUT = {
  1: [[50, 65]],
  2: [[50, 40], [50, 92]],
  3: [[50, 33], [29, 92], [71, 92]],
  4: [[29, 40], [71, 40], [29, 92], [71, 92]],
};

/** Carta en SVG (viewBox 100 × 130). */
export function cardSVG(card) {
  const s = card.n <= 2 ? 21 : 17;
  const fill = COLORS[card.color] ?? card.color;
  const shapes = (LAYOUT[card.n] ?? []).map(([x, y]) => shapeSVG(card.shape, x, y, s, fill)).join("");
  return `<svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${card.n} ${escapeHTML(card.color)} ${escapeHTML(card.shape)}"><rect x="2" y="2" width="96" height="126" rx="8" fill="#fff" stroke="#333" stroke-width="2"/>${shapes}</svg>`;
}

/** Pantalla con fila de hablantes, cartas clave y hueco de la carta de respuesta. */
function renderTable(el, { session, faces, states, onSpeaker, wcst, onKey }) {
  el.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "lab-task";
  el.appendChild(wrap);
  renderSpeakerRow(wrap, { speakers: session.speakers, faces, states, onIgnored: onSpeaker, onSelect: onSpeaker });
  const area = document.createElement("div");
  area.className = "lab-wcst";
  area.innerHTML = `
    <div class="lab-wcst-keys">${wcst.key_cards.map((k, i) => `<button type="button" class="lab-wcst-key" tabindex="-1" data-key="${i}">${cardSVG(k)}</button>`).join("")}</div>
    <div class="lab-wcst-response"></div>
    <div class="lab-wcst-feedback" aria-live="polite"></div>`;
  wrap.appendChild(area);
  for (const b of area.querySelectorAll(".lab-wcst-key")) {
    let lastDown = null;
    b.addEventListener("pointerdown", (e) => { lastDown = { type: e.pointerType || "unknown", t: e.timeStamp }; });
    b.addEventListener("click", (e) => {
      const modality = lastDown ? lastDown.type : (e.detail === 0 ? "keyboard" : "unknown");
      const pd = lastDown?.t ?? null;
      lastDown = null;
      onKey({ keyIndex: Number(b.dataset.key), tAbs: e.timeStamp, modality, pointerdownAbs: pd });
    });
  }
  return { area, response: area.querySelector(".lab-wcst-response"), feedback: area.querySelector(".lab-wcst-feedback") };
}

export function wcstFeedbackStep({ s, session, config, tx, faces }) {
  return {
    kind: `wcst_feedback:${s.id}`,
    async run(el, done) {
      const phase = createWcstFeedbackPhase(session, { wcstId: s.id, step: s, wcst: config.wcst });
      let resolver = null;
      const view = renderTable(el, {
        session, faces, states: {}, wcst: config.wcst,
        onSpeaker: () => {},
        onKey: (r) => {
          const res = phase.respond(r); // fuera de un ensayo abierto se registra como ignorado
          if (res && resolver) { const f = resolver; resolver = null; f(res); }
        },
      });
      for (let tr = phase.next(); tr; tr = phase.next()) {
        view.feedback.textContent = "";
        view.feedback.className = "lab-wcst-feedback";
        view.response.innerHTML = cardSVG(tr.card);
        const answered = new Promise((res) => { resolver = res; });
        phase.onset(await raf());
        const { correct } = await answered;
        view.feedback.textContent = tx[correct ? s.correct_key : s.incorrect_key];
        view.feedback.className = `lab-wcst-feedback ${correct ? "gain" : "loss"}`;
        const on = await raf();
        session.log.appendAt("feedback_onset", on, { wcst_id: s.id, trial_index: tr.trial_index, scheduled_ms: s.feedback_ms, correct });
        await wait(s.feedback_ms);
        view.feedback.textContent = "";
        const off = await raf();
        session.log.appendAt("feedback_offset", off, { wcst_id: s.id, trial_index: tr.trial_index });
      }
      phase.end();
      done();
    },
  };
}

/**
 * Paso «wcst_shaping» (motor 0.14.0): moldeado de una regla con feedback decreciente.
 * Tras cada respuesta: si el ensayo lleva feedback, «Correcto/Incorrecto» durante
 * feedback_ms; si no, la misma pantalla sin texto durante el mismo tiempo (la duración del
 * ensayo no indica si hubo feedback). Los ciclos y tramos no se anuncian.
 */
export function wcstShapingStep({ s, session, config, tx, faces }) {
  return {
    kind: `wcst_shaping:${s.id}`,
    async run(el, done) {
      const phase = createWcstShapingPhase(session, { wcstId: s.id, step: s, wcst: config.wcst });
      let resolver = null;
      const view = renderTable(el, {
        session, faces, states: {}, wcst: config.wcst,
        onSpeaker: () => {},
        onKey: (r) => {
          const res = phase.respond(r);
          if (res && resolver) { const f = resolver; resolver = null; f(res); }
        },
      });
      for (let tr = phase.next(); tr; tr = phase.next()) {
        view.feedback.textContent = "";
        view.feedback.className = "lab-wcst-feedback";
        view.response.innerHTML = cardSVG(tr.card);
        view.area.style.visibility = "";
        const answered = new Promise((res) => { resolver = res; });
        phase.onset(await raf());
        const { correct, feedback } = await answered;
        if (feedback) {
          view.feedback.textContent = tx[correct ? s.correct_key : s.incorrect_key];
          view.feedback.className = `lab-wcst-feedback ${correct ? "gain" : "loss"}`;
        }
        const on = await raf();
        session.log.appendAt(feedback ? "feedback_onset" : "wcst_blank_onset", on, { wcst_id: s.id, trial_index: tr.trial_index, scheduled_ms: s.feedback_ms, ...(feedback ? { correct } : {}) });
        await wait(s.feedback_ms);
        view.feedback.textContent = "";
        const off = await raf();
        session.log.appendAt(feedback ? "feedback_offset" : "wcst_blank_offset", off, { wcst_id: s.id, trial_index: tr.trial_index });
        // Motor 0.17.0: pausa entre ensayos sin ninguna carta (iti_ms), para que se vea que
        // empieza otro ensayo, haya habido feedback o no. Mientras, las cartas no se pueden pulsar.
        if (s.iti_ms > 0) {
          view.area.style.visibility = "hidden";
          const io = await raf();
          session.log.appendAt("wcst_iti_onset", io, { wcst_id: s.id, trial_index: tr.trial_index, scheduled_ms: s.iti_ms, display: "blank" });
          await wait(s.iti_ms);
          const ioff = await raf();
          session.log.appendAt("wcst_iti_offset", ioff, { wcst_id: s.id, trial_index: tr.trial_index });
        }
      }
      done();
    },
  };
}

export function wcstInstructedStep({ s, session, config, tx, faces }) {
  return {
    kind: `wcst_instructed:${s.id}`,
    async run(el, done) {
      const phase = createWcstInstructedPhase(session, { wcstId: s.id, step: s, wcst: config.wcst });
      for (let i = 1; i <= phase.cycles.length; i++) {
        const cy = phase.cycle(i);
        const onSpeaker = (info) => cy.speakerClick({ condition: info.condition, tAbs: info.tAbs, modality: info.modality });
        // 1. Regla: bocadillo del hablante con «Continuar». Sin cartas.
        await new Promise((resolve) => {
          el.innerHTML = "";
          const wrap = document.createElement("div");
          wrap.className = "lab-task";
          el.appendChild(wrap);
          const row = renderSpeakerRow(wrap, { speakers: session.speakers, faces, states: cy.ruleSlotStates(), onIgnored: onSpeaker });
          const area = document.createElement("div");
          area.className = "lab-reading";
          area.innerHTML = `<div class="lab-bubble-down lab-ic-bubble">${escapeHTML(tx[s.rule_keys[cy.rule]])}
              <div class="lab-reading-close"><button type="button" class="lab-continue">${escapeHTML(tx[s.button_key ?? "continue_button"])}</button></div></div>`;
          wrap.appendChild(area);
          placeBubble(row, area.querySelector(".lab-bubble-down"), cy.condition);
          area.querySelector(".lab-continue").addEventListener("click", (e) => { cy.ruleContinue(e.timeStamp); resolve(); }, { once: true });
          raf().then((t) => cy.ruleOnset(t));
        });
        // 2. Ensayos del ciclo: la regla ya no se ve; los hablantes, según speakers_during_trials
        //    (motor 0.14.0: «hidden» = ningún hablante; por defecto, el que dio la regla activo).
        let resolver = null;
        let current = null;
        const view = renderTable(el, {
          session, faces, states: cy.trialSlotStates(), wcst: config.wcst, onSpeaker,
          onKey: (r) => {
            if (!current) { session.log.appendAt("input_ignored", r.tAbs, { reason: "wcst_no_trial_open", wcst_id: s.id, key_index: r.keyIndex + 1, modality: r.modality }); return; }
            if (current.respond(r) && resolver) { const f = resolver; resolver = null; current = null; f(); }
          },
        });
        for (let j = 1; j <= s.trials_per_cycle; j++) {
          const tr = cy.trial(j);
          view.response.innerHTML = cardSVG(tr.card);
          const answered = new Promise((res) => { resolver = res; });
          current = tr;
          tr.onset(await raf());
          await answered;
          // Pausa sin retroalimentación: la carta de respuesta desaparece durante inter_trial_ms.
          view.response.innerHTML = "";
          const on = await raf();
          session.log.appendAt("wcst_iti_onset", on, { wcst_id: s.id, trial_index: tr.card_position, scheduled_ms: s.inter_trial_ms });
          await wait(s.inter_trial_ms);
          const off = await raf();
          session.log.appendAt("wcst_iti_offset", off, { wcst_id: s.id, trial_index: tr.card_position });
        }
      }
      phase.end();
      done();
    },
  };
}
