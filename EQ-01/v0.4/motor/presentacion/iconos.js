// Paso «icon_choice» (motor 0.11.0): coherencia relacional (F5).
//
// En cada ensayo, a la vez (mismo fotograma = inicio del ensayo): la fila de hablantes con
// el que habla activo (los demás en gris u ocultos), su bocadillo «Selecciona [nombre]» y
// los dos iconos, a izquierda y derecha. Tras elegir no se señala nada: huecos vacíos y
// punto de fijación (o nada) durante iti_ms. Qué cuenta lo decide nucleo/iconos.js.

import { createIconChoicePhase } from "../nucleo/iconos.js";
import { renderSpeakerRow, placeBubble, startCross } from "./hablantes.js";
import { escapeHTML } from "./textos.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

export function iconChoiceStep({ s, session, config, lang, tx, faces, icons }) {
  const byId = Object.fromEntries(config.icon_choice.icons.map((x) => [x.id, x]));
  return {
    kind: `icon_choice:${s.id}`,
    async run(el, done) {
      const phase = createIconChoicePhase(session, {
        icId: s.id, trialsPerSpeaker: s.trials_per_speaker, sideBalance: s.side_balance,
        otherSpeakers: s.other_speakers, iconChoice: config.icon_choice,
      });
      const click = s.iti_display === "click";
      for (let k = 1; k <= phase.trials.length; k++) {
        const tr = phase.trial(k);
        // Motor 0.17.0: cada ensayo empieza con un clic en la cruz central.
        if (click) await startCross({ el, session, faces, areaClass: "lab-ic", ids: { ic_id: s.id, trial_index: tr.trial_index } });
        await new Promise((resolve) => {
          el.innerHTML = "";
          const wrap = document.createElement("div");
          wrap.className = "lab-task";
          el.appendChild(wrap);
          const row = renderSpeakerRow(wrap, {
            speakers: session.speakers, faces, states: tr.slotStates(),
            onIgnored: (info) => tr.speakerClick({ condition: info.condition, tAbs: info.tAbs, modality: info.modality }),
          });
          const area = document.createElement("div");
          area.className = "lab-ic";
          const phrase = escapeHTML(tx[s.phrase_key]).replace("{name}", `<b>${escapeHTML(byId[tr.named].name[lang])}</b>`);
          area.innerHTML = `
            <div class="lab-bubble-down lab-ic-bubble">${phrase}</div>
            <div class="lab-ic-options">
              <button type="button" class="lab-ic-option" tabindex="-1" data-icon="${escapeHTML(tr.left_icon)}" data-side="left" aria-label="${escapeHTML(byId[tr.left_icon].name[lang])}"></button>
              <button type="button" class="lab-ic-option" tabindex="-1" data-icon="${escapeHTML(tr.right_icon)}" data-side="right" aria-label="${escapeHTML(byId[tr.right_icon].name[lang])}"></button>
            </div>`;
          wrap.appendChild(area);
          for (const b of area.querySelectorAll(".lab-ic-option")) {
            b.appendChild(icons[b.dataset.icon]); // imagen precargada (los dos iconos de un ensayo son distintos)
            let lastDown = null;
            b.addEventListener("pointerdown", (e) => { lastDown = { type: e.pointerType || "unknown", t: e.timeStamp }; });
            b.addEventListener("click", (e) => {
              const modality = lastDown ? lastDown.type : (e.detail === 0 ? "keyboard" : "unknown");
              const pd = lastDown?.t ?? null;
              lastDown = null;
              if (tr.choose({ icon: b.dataset.icon, tAbs: e.timeStamp, modality, pointerdownAbs: pd })) resolve();
            });
          }
          placeBubble(row, area.querySelector(".lab-ic-bubble"), tr.condition);
          raf().then((t) => tr.onset(t));
        });
        // Pausa: huecos vacíos (siguen ocupando su sitio), sin iconos, con punto de fijación.
        // Con «click», la cruz del ensayo siguiente hace de pausa.
        if (click) continue;
        el.innerHTML = "";
        const wrap = document.createElement("div");
        wrap.className = "lab-task";
        el.appendChild(wrap);
        renderSpeakerRow(wrap, { speakers: session.speakers, faces, states: {} });
        const area = document.createElement("div");
        area.className = "lab-ic";
        area.innerHTML = `<div class="lab-pref-fixation">${s.iti_display === "fixation" ? "+" : ""}</div>`;
        wrap.appendChild(area);
        const on = await raf();
        session.log.appendAt("fixation_onset", on, { ic_id: s.id, trial_index: tr.trial_index, scheduled_ms: s.iti_ms, display: s.iti_display });
        await wait(s.iti_ms);
        const off = await raf();
        session.log.appendAt("fixation_offset", off, { ic_id: s.id, trial_index: tr.trial_index });
      }
      phase.end();
      done();
    },
  };
}
