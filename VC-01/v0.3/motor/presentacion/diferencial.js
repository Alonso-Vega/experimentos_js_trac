// Paso «semantic_differential» (motor 0.9.0): una aplicación del diferencial semántico.
//
// Una pantalla por hablante, en el orden de nucleo/diferencial.js (speakerOrder). Arriba, la
// fila de hablantes: el evaluado activo y los demás en gris. Debajo, los ítems: polo
// izquierdo, «points» círculos sin números y polo derecho. «Continuar» se activa cuando
// todos los ítems tienen respuesta; antes se puede corregir cualquier ítem.
// Esta capa solo presenta e informa; qué se registra lo decide createSdApplication.

import { createSdApplication, sdSlotStates } from "../nucleo/diferencial.js";
import { renderCenterSpeaker, renderSpeakerRow } from "./hablantes.js";
import { escapeHTML } from "./textos.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));

/**
 * @param {object} p
 * @param {object} p.s        paso del flujo ({step: "semantic_differential", id, prompt_key, button_key?})
 * @param {object} p.session
 * @param {object} p.config   configuración efectiva
 * @param {string} p.lang
 * @param {object} p.tx       textos del idioma
 * @param {Record<string, HTMLImageElement>} p.faces
 */
export function semanticDifferentialStep({ s, session, config, lang, tx, faces }) {
  const sd = config.semantic_differential;
  return {
    kind: `semantic_differential:${s.id}`,
    async run(el, done) {
      const app = createSdApplication(session, { sdId: s.id, config });
      for (let k = 1; k <= app.order.length; k++) await runScreen(el, app.screen(k));
      app.end();
      done();
    },
  };

  function runScreen(el, scr) {
    return new Promise((resolve) => {
      el.innerHTML = "";
      const wrap = document.createElement("div");
      wrap.className = "lab-task";
      el.appendChild(wrap);

      // Fila de hablantes: el evaluado, activo; los demás, ocultos (huecos vacíos) o en gris,
      // según other_speakers (motor 0.10.0). Un clic en un hablante visible no hace nada: se
      // registra como entrada ignorada.
      const onIgnored = (info) => session.log.appendAt("input_ignored", info.tAbs, {
        reason: info.state === "active" ? "speaker_not_selectable" : "speaker_inactive",
        sd_id: s.id, clicked_condition: info.condition, clicked_slot: info.slot, modality: info.modality,
      });
      if (sd.speaker_position === "center") {
        // Motor 0.15.0: solo el evaluado, arriba y en el centro.
        renderCenterSpeaker(wrap, { condition: scr.condition, faceId: scr.info.face_id, faces, onIgnored });
      } else {
        const states = sdSlotStates(session.speakers, scr.condition, sd.other_speakers);
        renderSpeakerRow(wrap, { speakers: session.speakers, faces, states, onIgnored });
      }

      const area = document.createElement("div");
      area.className = "lab-sd";
      const points = Array.from({ length: sd.points }, (_, i) => i + 1);
      area.innerHTML = `
        <div class="lab-sd-prompt">${tx[s.prompt_key]}</div>
        <div class="lab-sd-items" role="group">
          ${sd.items.map((it) => `
            <div class="lab-sd-row" data-item="${escapeHTML(it.id)}" role="radiogroup" aria-label="${escapeHTML(it.left[lang])} – ${escapeHTML(it.right[lang])}">
              <span class="lab-sd-pole lab-sd-left">${escapeHTML(it.left[lang])}</span>
              <span class="lab-sd-points">
                ${points.map((v) => `<button type="button" class="lab-sd-point" role="radio" aria-checked="false" tabindex="-1" data-value="${v}" aria-label="${v}"></button>`).join("")}
              </span>
              <span class="lab-sd-pole lab-sd-right">${escapeHTML(it.right[lang])}</span>
            </div>`).join("")}
        </div>
        <div class="lab-sd-footer"><button type="button" class="lab-continue" disabled>${escapeHTML(tx[s.button_key ?? "continue_button"])}</button></div>`;
      wrap.appendChild(area);

      const btn = area.querySelector(".lab-continue");
      for (const row of area.querySelectorAll(".lab-sd-row")) {
        const itemId = row.dataset.item;
        for (const pt of row.querySelectorAll(".lab-sd-point")) {
          let lastDown = null;
          pt.addEventListener("pointerdown", (e) => { lastDown = { type: e.pointerType || "unknown" }; });
          pt.addEventListener("click", (e) => {
            const modality = lastDown ? lastDown.type : (e.detail === 0 ? "keyboard" : "unknown");
            lastDown = null;
            if (!scr.click({ itemId, value: Number(pt.dataset.value), tAbs: e.timeStamp, modality })) return;
            row.querySelectorAll(".lab-sd-point").forEach((b) => b.setAttribute("aria-checked", b === pt ? "true" : "false"));
            btn.disabled = !scr.canSubmit();
          });
        }
      }
      btn.addEventListener("click", (e) => {
        if (scr.submit(e.timeStamp, "button")) resolve();
      });
      raf().then((t) => scr.onset(t));
    });
  }
}
