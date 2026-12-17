// Paso «hedonic_rating» (motor 0.19.0): una aplicación de la valoración hedónica.
//
// Una pantalla por estímulo sobre fondo blanco: la pregunta, el estímulo centrado (mismo tamaño
// que en los ensayos de igualación), la explicación justo encima de la barra, la barra con sus
// rótulos y «Continuar». El tirador no aparece hasta el primer clic o toque en la barra: aparece
// donde se pulsa; después se puede arrastrar o volver a pulsar. El valor se fija al soltar.
// Qué se registra lo decide nucleo/valoracion.js.

import { createHedonicApplication, snapValue, valueToFrac } from "../nucleo/valoracion.js";
import { mtsStage } from "./igualacion.js";
import { escapeHTML } from "./textos.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));
const pct = (f) => `${(f * 100).toFixed(4)}%`;
const signed = (v) => (v > 0 ? `+${v}` : String(v));

/**
 * @param {object} p
 * @param {object} p.s        paso ({step: "hedonic_rating", id, prompt_key, explanation_key, button_key?})
 * @param {object} p.session
 * @param {object} p.hr       hedonic_rating de la configuración efectiva
 * @param {object} p.mts      matching_to_sample (tamaño de los estímulos y fondo)
 * @param {object} p.tx
 * @param {Record<string, HTMLImageElement>} p.images
 * @param {() => object} p.context  vuelta de los bucles en curso (se registra)
 * @param {() => number} p.nextRun  vez que se ejecuta este paso
 */
export function hedonicRatingStep({ s, session, hr, mts, tx, images, context, nextRun }) {
  return {
    kind: `hedonic_rating:${s.id}`,
    async run(el, done) {
      const app = createHedonicApplication(session, { ratingId: s.id, hr, ctx: context(), run: nextRun() });
      for (let k = 1; k <= app.order.length; k++) await runScreen(el, app.screen(k));
      app.end();
      done();
    },
  };

  function runScreen(el, scr) {
    return new Promise((resolve) => {
      const stage = mtsStage(el, mts);
      const wrap = document.createElement("div");
      wrap.className = "lab-hr";
      const ticks = hr.ticks ?? [];
      const L = hr.label_keys;
      wrap.innerHTML = `
        <div class="lab-hr-prompt">${tx[s.prompt_key]}</div>
        <div class="lab-hr-stim" style="width:${mts.stimulus_size * 100}vh;height:${mts.stimulus_size * 100}vh"></div>
        <div class="lab-hr-explanation">${tx[s.explanation_key]}</div>
        <div class="lab-hr-bar" role="slider" aria-valuemin="${hr.min}" aria-valuemax="${hr.max}">
          <div class="lab-hr-track"></div>
          ${ticks.map((t) => `<div class="lab-hr-tick" style="left:${pct(valueToFrac(t, hr))}"></div>`).join("")}
          <div class="lab-hr-thumb" hidden></div>
        </div>
        <div class="lab-hr-labels">
          <span style="left:0%">${escapeHTML(tx[L.min])}</span>
          <span style="left:50%">${escapeHTML(tx[L.mid])}</span>
          <span style="left:100%">${escapeHTML(tx[L.max])}</span>
        </div>
        ${hr.show_value ? `<div class="lab-hr-value" aria-live="polite"></div>` : ""}
        <div class="lab-hr-footer"><button type="button" class="lab-continue" disabled>${escapeHTML(tx[s.button_key ?? "continue_button"])}</button></div>`;
      stage.appendChild(wrap);
      const img = images[scr.stimulus].cloneNode(true);
      img.alt = "";
      img.draggable = false;
      wrap.querySelector(".lab-hr-stim").appendChild(img);

      const bar = wrap.querySelector(".lab-hr-bar");
      const thumb = wrap.querySelector(".lab-hr-thumb");
      const valueBox = wrap.querySelector(".lab-hr-value");
      const btn = wrap.querySelector(".lab-continue");
      const show = (v) => {
        thumb.hidden = false;
        thumb.style.left = pct(valueToFrac(v, hr));
        bar.setAttribute("aria-valuenow", String(v));
        if (valueBox) valueBox.textContent = signed(v);
      };
      const valueAt = (clientX) => {
        const r = bar.getBoundingClientRect();
        return snapValue((clientX - r.left) / r.width, hr);
      };

      // Pulsar: el tirador aparece (o salta) donde se pulsa. Arrastrar: se mueve. Soltar: se
      // fija el valor (método «click» si no se movió; «drag» si se arrastró).
      let drag = null;
      bar.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        bar.setPointerCapture?.(e.pointerId);
        const v = valueAt(e.clientX);
        drag = { id: e.pointerId, tDown: e.timeStamp, start: v, v, moved: false, type: e.pointerType || "unknown" };
        show(v);
      });
      bar.addEventListener("pointermove", (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const v = valueAt(e.clientX);
        if (v !== drag.v) { drag.v = v; drag.moved = true; show(v); }
      });
      const release = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        const method = d.moved ? "drag" : "click";
        scr.set({ value: d.v, tAbs: d.moved ? e.timeStamp : d.tDown, modality: d.type, method });
        if (scr.value !== null) show(scr.value); else thumb.hidden = true;
        btn.disabled = !scr.canSubmit();
      };
      bar.addEventListener("pointerup", release);
      bar.addEventListener("pointercancel", release);

      btn.addEventListener("click", (e) => { if (scr.submit(e.timeStamp)) resolve(); });
      raf().then((t) => scr.onset(t));
    });
  }
}
