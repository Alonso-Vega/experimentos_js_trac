// Paso «speaker_identification» (motor 0.13.0): entrenamiento a criterio cara–descripción.
//
// Fila de hablantes con los 4 elegibles (en sus huecos fijos); debajo, la pregunta y la
// descripción breve. Tras el clic, «Correcto» / «Incorrecto» durante feedback_ms; después,
// el siguiente ensayo. Qué cuenta y cuándo termina lo decide nucleo/identificacion.js.

import { createIdentificationPhase } from "../nucleo/identificacion.js";
import { renderSpeakerRow } from "./hablantes.js";
import { escapeHTML } from "./textos.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

export function speakerIdentificationStep({ s, session, config, lang, tx, faces }) {
  return {
    kind: `speaker_identification:${s.id}`,
    async run(el, done) {
      const phase = createIdentificationPhase(session, { identId: s.id, criterionBlocks: s.criterion_blocks, maxBlocks: s.max_blocks, excludeIfNotMet: s.exclude_if_not_met === true });
      for (let tr = phase.next(); tr; tr = phase.next()) {
        let resolver = null;
        el.innerHTML = "";
        const wrap = document.createElement("div");
        wrap.className = "lab-task";
        el.appendChild(wrap);
        const states = Object.fromEntries(session.speakers.conditions.map((a) => [a.condition, "selectable"]));
        const onClick = (info) => {
          const r = phase.choose({ condition: info.condition, tAbs: info.tAbs, modality: info.modality, pointerdownAbs: info.pointerdownAbs });
          if (r && resolver) { const f = resolver; resolver = null; f(r); }
        };
        renderSpeakerRow(wrap, { speakers: session.speakers, faces, states, onSelect: onClick, onIgnored: onClick });
        const area = document.createElement("div");
        area.className = "lab-ident";
        area.innerHTML = `
          <div class="lab-ident-prompt">${tx[s.prompt_key]}</div>
          <div class="lab-ident-description">${escapeHTML(config.speakers.conditions[tr.target].short_description[lang])}</div>
          <div class="lab-wcst-feedback" aria-live="polite"></div>`;
        wrap.appendChild(area);
        const fb = area.querySelector(".lab-wcst-feedback");
        const answered = new Promise((res) => { resolver = res; });
        phase.onset(await raf());
        const { correct } = await answered;
        fb.textContent = tx[correct ? s.correct_key : s.incorrect_key];
        fb.className = `lab-wcst-feedback ${correct ? "gain" : "loss"}`;
        const on = await raf();
        session.log.appendAt("feedback_onset", on, { ident_id: s.id, trial_index: tr.trial_index, scheduled_ms: s.feedback_ms, correct });
        await wait(s.feedback_ms);
        fb.textContent = "";
        const off = await raf();
        session.log.appendAt("feedback_offset", off, { ident_id: s.id, trial_index: tr.trial_index });
      }
      done();
    },
  };
}
