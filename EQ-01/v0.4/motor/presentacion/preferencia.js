// Paso «paired_preference» (motor 0.10.0): preferencia por pares (F4).
//
// En cada ensayo, la fila de hablantes con los 2 del par elegibles (en sus huecos fijos) y
// los otros 2 en gris; debajo, la pregunta. Tras elegir no se señala nada: los huecos se
// vacían, aparece el punto de fijación (o nada) durante iti_ms y llega el siguiente ensayo.
// Qué cuenta como elección lo decide nucleo/preferencia.js.

import { createPreferencePhase } from "../nucleo/preferencia.js";
import { renderSpeakerRow, startCross } from "./hablantes.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

export function pairedPreferenceStep({ s, session, tx, faces }) {
  return {
    kind: `paired_preference:${s.id}`,
    async run(el, done) {
      const phase = createPreferencePhase(session, { prefId: s.id, repetitions: s.repetitions });
      const click = s.iti_display === "click";
      for (let k = 1; k <= phase.trials.length; k++) {
        const tr = phase.trial(k);
        // Motor 0.17.0: cada ensayo empieza con un clic en la cruz central.
        if (click) await startCross({ el, session, faces, areaClass: "lab-pref", ids: { pref_id: s.id, trial_index: tr.trial_index } });
        await new Promise((resolve) => {
          el.innerHTML = "";
          const wrap = document.createElement("div");
          wrap.className = "lab-task";
          el.appendChild(wrap);
          const onClick = (info) => {
            if (tr.choose({ condition: info.condition, tAbs: info.tAbs, modality: info.modality, pointerdownAbs: info.pointerdownAbs })) resolve();
          };
          renderSpeakerRow(wrap, { speakers: session.speakers, faces, states: tr.slotStates(), onSelect: onClick, onIgnored: onClick });
          const area = document.createElement("div");
          area.className = "lab-pref";
          area.innerHTML = `<div class="lab-pref-prompt">${tx[s.prompt_key]}</div>`;
          wrap.appendChild(area);
          raf().then((t) => tr.onset(t));
        });
        // Pausa entre ensayos: huecos vacíos (siguen ocupando su sitio) y punto de fijación.
        // Con «click», la cruz del ensayo siguiente hace de pausa.
        if (click) continue;
        el.innerHTML = "";
        const wrap = document.createElement("div");
        wrap.className = "lab-task";
        el.appendChild(wrap);
        renderSpeakerRow(wrap, { speakers: session.speakers, faces, states: {} });
        const area = document.createElement("div");
        area.className = "lab-pref";
        area.innerHTML = `<div class="lab-pref-fixation">${s.iti_display === "fixation" ? "+" : ""}</div>`;
        wrap.appendChild(area);
        const on = await raf();
        session.log.appendAt("fixation_onset", on, { pref_id: s.id, trial_index: tr.trial_index, scheduled_ms: s.iti_ms, display: s.iti_display });
        await wait(s.iti_ms);
        const off = await raf();
        session.log.appendAt("fixation_offset", off, { pref_id: s.id, trial_index: tr.trial_index });
      }
      phase.end();
      done();
    },
  };
}
