// Paso «mts_block» (motor 0.19.0): un bloque de igualación a la muestra simultánea.
//
// Pantalla blanca a toda la ventana. Posiciones y tamaños en alturas de ventana desde el centro
// (como las unidades «height» de PsychoPy): la muestra en sample_position; las comparaciones en
// corner_positions; cada imagen conserva su proporción y su lado largo mide stimulus_size × alto.
// Esta capa solo dibuja y avisa de cada clic; qué cuenta y qué se registra lo decide
// nucleo/igualacion.js (createMtsController → startBlock).

import { CORNERS } from "../nucleo/igualacion.js";

const raf = () => new Promise((res) => requestAnimationFrame(res));
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

/** Coloca un elemento centrado en [x, y] (alturas de ventana; y positiva hacia arriba). */
export function placeAt(node, [x, y], size) {
  node.style.left = `calc(50% + ${x * 100}vh)`;
  node.style.top = `calc(50% - ${y * 100}vh)`;
  if (size != null) {
    node.style.width = `${size * 100}vh`;
    node.style.height = `${size * 100}vh`;
  }
}

/** Caja de un estímulo con su imagen (copia de la precargada). */
export function stimulusBox(img, { role, stimulus, corner = null }) {
  const box = document.createElement("div");
  box.className = `lab-mts-stim lab-mts-${role}`;
  box.dataset.mts = role;
  box.dataset.stimulus = stimulus;
  if (corner) box.dataset.corner = corner;
  const copy = img.cloneNode(true);
  copy.alt = "";
  copy.draggable = false;
  box.appendChild(copy);
  return box;
}

/** Escenario blanco a toda la ventana (también lo usa la valoración hedónica). */
export function mtsStage(el, mts) {
  el.innerHTML = "";
  const stage = document.createElement("div");
  stage.className = "lab-mts";
  stage.style.background = mts.background ?? "#ffffff";
  stage.addEventListener("dblclick", (e) => e.preventDefault());
  stage.addEventListener("dragstart", (e) => e.preventDefault());
  el.appendChild(stage);
  return stage;
}

/**
 * @param {object} p
 * @param {object} p.s           paso del flujo ({step: "mts_block", block})
 * @param {object} p.controller  createMtsController de la sesión
 * @param {object} p.mts         matching_to_sample de la configuración efectiva
 * @param {object} p.tx          textos del idioma
 * @param {Record<string, HTMLImageElement>} p.images  imágenes precargadas del set del grupo
 */
export function mtsBlockStep({ s, controller, mts, tx, images }) {
  return {
    kind: `mts_block:${s.block}`,
    async run(el, done) {
      const run = controller.startBlock(s.block);
      const stage = mtsStage(el, mts);
      const fb = document.createElement("div");
      fb.className = "lab-mts-feedback";
      fb.setAttribute("aria-live", "polite");
      stage.appendChild(fb);

      // Un único receptor de clics para toda la pantalla: el núcleo decide si cuenta.
      let handler = null;
      let lastDown = null;
      stage.addEventListener("pointerdown", (e) => {
        lastDown = { t: e.timeStamp, type: e.pointerType || "unknown", node: e.target.closest("[data-mts]") };
      });
      stage.addEventListener("click", (e) => {
        const node = e.target.closest("[data-mts]");
        const info = node ? { target: node.dataset.mts, stimulus: node.dataset.stimulus ?? null, corner: node.dataset.corner ?? null } : { target: "background" };
        const same = lastDown && lastDown.node === node;
        const modality = same ? lastDown.type : (e.detail === 0 ? "keyboard" : "unknown");
        const pd = same ? lastDown.t : null;
        lastDown = null;
        const r = run.click({ ...info, tAbs: e.timeStamp, modality, pointerdownAbs: pd });
        if (r && handler) handler(r);
      });

      const clearStimuli = () => stage.querySelectorAll(".lab-mts-stim").forEach((n) => n.remove());

      for (let tr = run.next(); tr; tr = run.next()) {
        clearStimuli();
        fb.textContent = "";
        fb.className = "lab-mts-feedback";
        // 1. La muestra sola.
        const sample = stimulusBox(images[tr.sample], { role: "sample", stimulus: tr.sample });
        placeAt(sample, mts.sample_position, mts.stimulus_size);
        stage.appendChild(sample);
        const sampleClicked = new Promise((res) => { handler = (r) => { if (r.action === "show_comparisons") res(); }; });
        run.sampleOnset(await raf());
        await sampleClicked;
        // 2. Las comparaciones, en 3 de las 4 esquinas; la muestra sigue.
        for (const c of CORNERS) {
          const id = tr.corners[c];
          if (!id) continue;
          const box = stimulusBox(images[id], { role: "comparison", stimulus: id, corner: c });
          placeAt(box, mts.corner_positions[c], mts.stimulus_size);
          stage.appendChild(box);
        }
        const chosen = new Promise((res) => { handler = (r) => { if (r.action === "feedback") res(r); }; });
        run.comparisonsOnset(await raf());
        const r = await chosen;
        handler = null;
        // 3. Feedback: texto centrado sin estímulos, o la misma pantalla en blanco.
        clearStimuli();
        if (r.feedback && r.feedback_key) {
          fb.textContent = tx[r.feedback_key];
          fb.className = `lab-mts-feedback ${r.correct ? "gain" : "loss"}`;
        }
        const on = await raf();
        await wait(mts.feedback_ms);
        fb.textContent = "";
        const off = await raf();
        run.endTrial({ feedbackOnAbs: on, feedbackOffAbs: off });
      }
      done();
    },
  };
}
