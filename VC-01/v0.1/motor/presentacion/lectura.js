// Paso «speaker_reading» (motor 0.10.0): lectura de los textos de los hablantes (F2).
//
// Fila de hablantes arriba; debajo, la indicación de la vuelta (guiada o libre) o, si hay
// un texto abierto, un bocadillo que sale del hablante (la flecha apunta a su hueco) con el
// botón «Cerrar». En la relectura libre aparece «Continuar». Qué está permitido y qué se
// registra lo decide nucleo/lectura.js; esta capa solo presenta e informa.

import { createReadingPhase } from "../nucleo/lectura.js";
import { renderSpeakerRow, placeBubble } from "./hablantes.js";
import { escapeHTML } from "./textos.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));

export function speakerReadingStep({ s, session, config, lang, tx, faces }) {
  return {
    kind: `speaker_reading:${s.id}`,
    run(el, done) {
      const phase = createReadingPhase(session, { readingId: s.id, guidedMinMs: s.guided_min_ms ?? 0 });
      const textOf = (c) => config.speakers.conditions[c].text[lang];

      const render = () => {
        el.innerHTML = "";
        const wrap = document.createElement("div");
        wrap.className = "lab-task";
        el.appendChild(wrap);
        const onClick = (info) => {
          // Todo clic sobre un hablante pasa por el núcleo: abre o queda como entrada ignorada.
          if (phase.open({ condition: info.condition, tAbs: info.tAbs, modality: info.modality })) render();
        };
        const row = renderSpeakerRow(wrap, { speakers: session.speakers, faces, states: phase.slotStates(), onSelect: onClick, onIgnored: onClick });

        const area = document.createElement("div");
        area.className = "lab-reading";
        wrap.appendChild(area);

        const openC = phase.openCondition;
        if (openC) {
          area.innerHTML = `
            <div class="lab-bubble-down lab-reading-bubble"><div class="lab-reading-text">${escapeHTML(textOf(openC))}</div>
              <div class="lab-reading-close"><button type="button" class="lab-continue">${escapeHTML(tx[s.close_button_key])}</button></div>
            </div>`;
          placeBubble(row, area.querySelector(".lab-reading-bubble"), openC);
          const closeBtn = area.querySelector(".lab-continue");
          closeBtn.addEventListener("click", (e) => {
            if (phase.close({ tAbs: e.timeStamp, modality: e.pointerType || (e.detail === 0 ? "keyboard" : "mouse") })) render();
          });
          // Motor 0.13.0: en la vuelta guiada, «Cerrar» se activa pasado el tiempo mínimo.
          const minMs = phase.round === "guided" ? (s.guided_min_ms ?? 0) : 0;
          if (minMs > 0) closeBtn.disabled = true;
          raf().then((t) => {
            phase.shown(t);
            if (minMs > 0) {
              const at = phase.closeAvailableAt();
              setTimeout(async () => {
                if (!closeBtn.isConnected) return;
                closeBtn.disabled = false;
                phase.closeEnabled(await raf());
              }, Math.max(0, at - performance.now()) + 5);
            }
          });
        } else {
          const free = phase.round === "free";
          area.innerHTML = `
            <div class="lab-reading-prompt">${tx[free ? s.free_prompt_key : s.guided_prompt_key]}</div>
            ${free ? `<div><button type="button" class="lab-continue" ${phase.canFinish() ? "" : "disabled"}>${escapeHTML(tx[s.button_key ?? "continue_button"])}</button></div>` : ""}`;
          if (free) {
            area.querySelector(".lab-continue").addEventListener("click", (e) => {
              if (phase.finish({ tAbs: e.timeStamp })) done();
            });
          }
        }
      };
      render();
    },
  };
}

