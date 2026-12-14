// Fila de hablantes (motor 0.9.0): los 4 huecos fijos de la parte superior de la pantalla.
//
// Cada hablante aparece SIEMPRE en el mismo hueco (session.speakers, calculado una vez al
// empezar). Los huecos se reservan en todas las pantallas de tarea, aunque estén vacíos,
// para que la tarea de debajo no se mueva y la localización ayude a recordar a cada hablante.
//
// Estados de un hueco:
//   empty       el hueco ocupa su sitio, pero no se ve nada
//   inactive    en gris y bloqueado; un clic se informa con onIgnored (entrada ignorada)
//   active      destacado (el hablante evaluado, el que habla…)
//   selectable  se puede elegir (F4, F5); un clic se informa con onSelect

import { SLOT_COUNT } from "../nucleo/hablantes.js";

export const SLOT_STATES = ["empty", "inactive", "active", "selectable"];

/**
 * Dibuja la fila de huecos dentro de «container».
 * @param {HTMLElement} container
 * @param {object} p
 * @param {object} p.speakers   session.speakers
 * @param {Record<string, HTMLImageElement>} p.faces  imagen precargada de cada cara (por face_id)
 * @param {Record<string, string>} p.states  estado de cada condición; las que falten, "empty"
 * @param {(info:{condition:string, slot:number, state:string, modality:string, tAbs:number})=>void} [p.onIgnored]
 * @param {(info:{condition:string, slot:number, modality:string, tAbs:number, pointerdownAbs:number|null})=>void} [p.onSelect]
 */
export function renderSpeakerRow(container, { speakers, faces, states = {}, onIgnored = null, onSelect = null }) {
  const row = document.createElement("div");
  row.className = "lab-speakers";
  const bySlot = Array(SLOT_COUNT).fill(null);
  for (const a of speakers.conditions) bySlot[a.slot - 1] = a;

  bySlot.forEach((a, i) => {
    const state = states[a.condition] ?? "empty";
    if (!SLOT_STATES.includes(state)) throw new Error(`Estado de hueco desconocido «${state}»`);
    const slot = document.createElement(state === "selectable" ? "button" : "div");
    slot.className = `lab-slot lab-slot-${state}`;
    slot.dataset.slot = String(i + 1);
    slot.dataset.condition = a.condition;
    if (state === "selectable") { slot.type = "button"; slot.tabIndex = -1; }
    if (state === "inactive") slot.setAttribute("aria-disabled", "true");
    if (state !== "empty") {
      const img = faces[a.face_id];
      // La misma imagen precargada se mueve de una pantalla a otra (ya está descodificada).
      if (img) slot.appendChild(img);
    }
    // Modalidad (ratón, dedo, lápiz) a partir del pointerdown previo, como en los ensayos de elección.
    let lastDown = null;
    slot.addEventListener("pointerdown", (e) => { lastDown = { type: e.pointerType || "unknown", t: e.timeStamp }; });
    slot.addEventListener("click", (e) => {
      const modality = lastDown ? lastDown.type : (e.detail === 0 ? "keyboard" : "unknown");
      const info = { condition: a.condition, slot: i + 1, state, modality, tAbs: e.timeStamp, pointerdownAbs: lastDown?.t ?? null };
      lastDown = null;
      if (state === "selectable") onSelect?.(info);
      else if (state !== "empty") onIgnored?.(info);
    });
    row.appendChild(slot);
  });
  container.appendChild(row);
  return row;
}

/**
 * Motor 0.15.0: un solo hablante, arriba y en el centro (diferencial con speaker_position
 * "center"). Mismo tamaño de cara que en la fila de huecos. Un clic sobre él no hace nada:
 * se informa con onIgnored (slot: "center").
 */
export function renderCenterSpeaker(container, { condition, faceId, faces, onIgnored = null }) {
  const row = document.createElement("div");
  row.className = "lab-speakers lab-speakers-center";
  const slot = document.createElement("div");
  slot.className = "lab-slot lab-slot-active";
  slot.dataset.slot = "center";
  slot.dataset.condition = condition;
  const img = faces[faceId];
  if (img) slot.appendChild(img);
  let lastDown = null;
  slot.addEventListener("pointerdown", (e) => { lastDown = { type: e.pointerType || "unknown", t: e.timeStamp }; });
  slot.addEventListener("click", (e) => {
    const modality = lastDown ? lastDown.type : (e.detail === 0 ? "keyboard" : "unknown");
    lastDown = null;
    onIgnored?.({ condition, slot: "center", state: "active", modality, tAbs: e.timeStamp });
  });
  row.appendChild(slot);
  container.appendChild(row);
  return row;
}

/**
 * Coloca un bocadillo (.lab-bubble-down) bajo un hablante: centrado en su hueco, sin
 * salirse de la pantalla, y con la flecha apuntando al centro del hueco. Motor 0.10.0
 * (F2); compartido con F5 desde el 0.11.0.
 */
export function placeBubble(row, bubble, condition) {
  const slot = row.querySelector(`[data-condition="${condition}"]`);
  const area = bubble.parentElement;
  const a = area.getBoundingClientRect();
  const sb = slot.getBoundingClientRect();
  const center = sb.left + sb.width / 2 - a.left;
  const w = bubble.getBoundingClientRect().width;
  const margin = 16;
  const left = Math.max(margin, Math.min(center - w / 2, a.width - w - margin));
  bubble.style.left = `${left}px`;
  bubble.style.setProperty("--lab-arrow-x", `${center - left}px`);
}
