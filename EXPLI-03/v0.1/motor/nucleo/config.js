// Validación de la configuración de un estudio y modo de prueba.
// Una configuración no válida impide iniciar la sesión: los errores se muestran en
// pantalla en lenguaje llano.

import { CONFIG_SCHEMA_VERSION } from "../version.js";
import { SCHEDULE_TYPES } from "./schedules.js";
import { DELAY_MODES } from "./consequences.js";
import { validateSpeakers } from "./hablantes.js";
import { validateSemanticDifferential } from "./diferencial.js";
import { validateIconChoice, allocateIcons, pairIcons, SIDE_BALANCE } from "./iconos.js";
import { createRng } from "./rng.js";
import { validateWcst, DIMS } from "./wcst.js";
import { validateMts, maxTrialsOf, stimulusId } from "./igualacion.js";
import { validateHedonic } from "./valoracion.js";

export const POSITION_METHODS = ["random_per_trial", "balanced_per_block", "all_permutations_balanced", "fixed", "table"];
// Motor 0.22.0: pantalla previa a cada bloque (p. ej., la regla) y modos de avance.
export const BLOCK_START_ADVANCE = ["click_text", "button", "space"];
const IMAGE_FILE = /\.(svg|png|jpe?g|webp)$/i;
export const RESET_POLICIES = ["never", "block", "phase"];
export const FLOW_STEPS = ["form", "countdown", "screen", "speech", "phase", "repeat", "reset_balance", "semantic_differential", "speaker_reading", "paired_preference", "icon_choice", "wcst_feedback", "wcst_instructed", "speaker_identification", "wcst_shaping", "criterion_loop", "mts_block", "mts_loop", "hedonic_rating", "end"];
// Motor 0.19.0: pasos que admite un bucle de igualación a la muestra (mts_loop), que puede
// contener otro bucle (2 niveles como máximo).
export const MTS_LOOP_INNER_STEPS = ["screen", "countdown", "mts_block", "mts_loop", "hedonic_rating"];
// Motor 0.15.0: pasos que admite un bucle de criterio (lectura + test, con sus pantallas).
export const LOOP_INNER_STEPS = ["screen", "speaker_reading", "speaker_identification"];
// Textos que necesita cualquier estudio (motor 0.9.0: los de saldo y feedback solo si hay fases de elección).
export const ALWAYS_TEXTS = ["continue_button", "end_html"];
// Pasos admitidos dentro de un tramo repetible (motor 0.4.0).
export const REPEAT_INNER_STEPS = ["form", "countdown", "screen", "phase", "reset_balance"];
export const FIELD_TYPES = ["text", "number", "radio", "checkbox", "textarea", "scale"];
export const BASE_TEXTS = [
  "continue_button", "balance_label", "pending_label",
  "feedback_gain", "feedback_loss", "feedback_none", "unit_point", "unit_points", "end_html",
];
// Textos que necesita el flujo por defecto (sin «flow»): instrucciones -> fases -> final.
export const DEFAULT_FLOW_TEXTS = ["instructions_html", "start_button"];

const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const isInt = (x, min = -Infinity) => Number.isInteger(x) && x >= min;
const isNum = (x, min = -Infinity) => typeof x === "number" && Number.isFinite(x) && x >= min;
const LANGS = ["es", "en"];
const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));

/**
 * ¿El estudio tiene fases de elección (ensayos con alternativas y contingencias)? Sin «flow»
 * siempre las tiene (flujo por defecto); con «flow», si algún paso (o paso de un tramo
 * repetible) es «phase». Motor 0.9.0: los estudios sin fases de elección (p. ej., solo
 * hablantes y diferencial semántico) no necesitan options, phases ni contingencies.
 */
export function usesChoicePhases(c) {
  if (!Array.isArray(c?.flow)) return true;
  const has = (list) => list.some((s) => s?.step === "phase" || (s?.step === "repeat" && Array.isArray(s.steps) && has(s.steps)));
  return has(c.flow) || c.phases !== undefined;
}

export function validateConfig(c) {
  const errors = [];
  const err = (m) => errors.push(m);
  if (!isObj(c)) return ["La configuración no es un objeto."];
  const choice = usesChoicePhases(c);
  const neededTexts = new Set(choice ? BASE_TEXTS : ALWAYS_TEXTS);

  if (c.schema_version !== CONFIG_SCHEMA_VERSION) err(`schema_version debe ser ${CONFIG_SCHEMA_VERSION} (es ${c.schema_version}).`);
  if (!isObj(c.study)) err("Falta el apartado study.");
  else {
    if (!/^[A-Z]{2,5}-\d{2,3}$/.test(c.study.id ?? "")) err(`study.id «${c.study.id}» debe tener la forma ABC-01.`);
    if (!/^\d+\.\d+$/.test(c.study.version ?? "")) err(`study.version «${c.study.version}» debe tener la forma 1.0.`);
  }
  if (!LANGS.includes(c.language)) err(`language debe ser "es" o "en" (es «${c.language}»).`);
  // Motor 0.5.0: idiomas entre los que elige el investigador (el primero seleccionado es «language»).
  if (c.languages_available !== undefined) {
    const la = c.languages_available;
    if (!Array.isArray(la) || la.length === 0 || la.some((l) => !LANGS.includes(l)) || new Set(la).size !== la.length) err('languages_available debe listar idiomas distintos entre "es" y "en".');
    else if (!la.includes(c.language)) err(`languages_available debe incluir language («${c.language}»).`);
  }
  if (!(c.seed === "auto" || (typeof c.seed === "string" && c.seed.length > 0))) err('seed debe ser "auto" o un texto.');

  if (!isObj(c.participant)) err("Falta el apartado participant.");
  else {
    try { new RegExp(c.participant.id_pattern); } catch { err("participant.id_pattern no es una expresión regular válida."); }
    if (c.participant.id_source !== undefined && !["setup", "form"].includes(c.participant.id_source)) err('participant.id_source debe ser "setup" (lo escribe el investigador) o "form" (lo escribe el participante).');
    // Motor 0.22.0: códigos que marcan la sesión como prueba (sin acortarla).
    if (c.participant.test_id_pattern !== undefined) {
      try { new RegExp(c.participant.test_id_pattern); } catch { err("participant.test_id_pattern no es una expresión regular válida."); }
      if (c.participant.id_source === "form") err('participant.test_id_pattern exige que el código lo escriba el investigador en la primera pantalla (participant.id_source "setup"): hay que saber si es una prueba antes de empezar.');
    }
  }

  if (c.group !== undefined) {
    if (!isObj(c.group) || !Array.isArray(c.group.available) || c.group.available.length === 0) err("group.available debe listar al menos un grupo.");
    else if (!c.group.available.includes(c.group.value)) err(`group.value «${c.group.value}» no está en group.available.`);
  }

  // ---- alternativas ----
  // (Solo si el estudio tiene fases de elección: ver usesChoicePhases.)
  const optionIds = choice && isObj(c.options) ? Object.keys(c.options) : [];
  if (choice && optionIds.length < 2) err("options debe definir al menos dos alternativas.");
  for (const id of optionIds) {
    if (!/^[A-Za-z0-9_]+$/.test(id)) err(`Identificador de alternativa no válido: «${id}».`);
    for (const lang of LANGS) if (typeof c.options[id]?.label?.[lang] !== "string") err(`Falta options.${id}.label.${lang}.`);
    const st = c.options[id]?.stimulus;
    // Motor 0.22.0: o un dibujo SVG (svg) o una lista de imágenes, una por ejemplar (images).
    if (isObj(st) && st.images !== undefined) {
      if (st.svg !== undefined) err(`options.${id}.stimulus: usa svg o images, no los dos.`);
      if (!Array.isArray(st.images) || st.images.length === 0 || st.images.some((f) => typeof f !== "string" || !IMAGE_FILE.test(f))) err(`options.${id}.stimulus.images debe listar archivos de imagen (.png, .jpg, .jpeg, .webp o .svg), uno por ejemplar.`);
    } else if (st !== undefined && !(isObj(st) && typeof st.svg === "string" && /^\s*<svg[\s>]/.test(st.svg))) err(`options.${id}.stimulus.svg debe ser un dibujo SVG que empiece por <svg.`);
  }

  // ---- fases (antes que contingencias, para validar contingency.phases) ----
  const phaseIds = [];
  if (!choice) { /* sin fases de elección (motor 0.9.0) */ }
  else if (!Array.isArray(c.phases) || c.phases.length === 0) err("phases debe ser una lista con al menos una fase.");
  else {
    c.phases.forEach((p, i) => {
      const where = `phases[${i}] (${p?.id ?? "sin id"})`;
      if (!/^[A-Za-z0-9_]+$/.test(p?.id ?? "")) err(`${where}: id no válido.`);
      if (phaseIds.includes(p?.id)) err(`${where}: id repetido.`);
      phaseIds.push(p?.id);
      if (!isInt(p?.blocks, 1)) err(`${where}: blocks debe ser un entero ≥ 1.`);
      if (!isInt(p?.trials_per_block, 1)) err(`${where}: trials_per_block debe ser un entero ≥ 1.`);
      const opts = p?.options ?? optionIds;
      if (!Array.isArray(opts) || opts.length < 2 || opts.some((o) => !optionIds.includes(o))) err(`${where}: options debe listar al menos dos alternativas existentes.`);
      if (!POSITION_METHODS.includes(p?.positions)) err(`${where}: positions debe ser uno de ${POSITION_METHODS.join(", ")}.`);
      if (p?.positions === "balanced_per_block") {
        if (Array.isArray(opts) && opts.length !== 2) err(`${where}: balanced_per_block solo admite dos alternativas.`);
        if (isInt(p?.trials_per_block) && p.trials_per_block % 2 !== 0) err(`${where}: balanced_per_block exige un número par de ensayos por bloque.`);
      }
      if (p?.positions === "all_permutations_balanced" && Array.isArray(opts) && isInt(p?.trials_per_block)) {
        const k = factorial(opts.length);
        if (p.trials_per_block % k !== 0) err(`${where}: all_permutations_balanced exige que los ensayos por bloque sean múltiplo de ${k} (permutaciones de ${opts.length} alternativas).`);
      }
      const t = p?.trial;
      if (!isObj(t)) err(`${where}: falta trial.`);
      else {
        if (!isInt(t.feedback_ms, 0)) err(`${where}: trial.feedback_ms debe ser un entero ≥ 0.`);
        if (!isInt(t.iti_ms, 0)) err(`${where}: trial.iti_ms debe ser un entero ≥ 0.`);
        if (!(t.response_window_ms === null || isInt(t.response_window_ms, 1))) err(`${where}: trial.response_window_ms debe ser null (sin límite) o un entero > 0.`);
        if (typeof t.hide_options_during_feedback !== "boolean") err(`${where}: trial.hide_options_during_feedback debe ser true o false.`);
        if (t.iti_display !== undefined && !["blank", "fixation"].includes(t.iti_display)) err(`${where}: trial.iti_display debe ser "blank" o "fixation".`);
        // Motor 0.22.0: pasos antes de los estímulos (p. ej., fijación 500 ms y blanco 100 ms).
        if (t.pre_stimulus !== undefined && (!Array.isArray(t.pre_stimulus) || t.pre_stimulus.some((x) => !isObj(x) || !["fixation", "blank"].includes(x.display) || !isInt(x.ms, 0)))) err(`${where}: trial.pre_stimulus debe ser una lista de pasos {display: "fixation" o "blank", ms: entero ≥ 0} que van antes de los estímulos.`);
      }
      // Motor 0.22.0: 4 alternativas en las esquinas.
      if (p?.layout !== undefined) {
        if (!["row", "corners"].includes(p.layout)) err(`${where}: layout debe ser "row" (en fila) o "corners" (en las 4 esquinas).`);
        else if (p.layout === "corners") {
          if (Array.isArray(opts) && opts.length !== 4) err(`${where}: con layout "corners" la fase necesita exactamente 4 alternativas.`);
          if (!isObj(c.display?.corners)) err(`${where}: con layout "corners" hace falta display.corners (posición y tamaño).`);
          if (p.forced !== undefined) err(`${where}: layout "corners" no admite ensayos forzados en esta versión.`);
        }
      }
      // Motor 0.22.0: tabla de ensayos ({positions, exemplar}) que se baraja en cada bloque.
      if (p?.positions === "table") {
        const tb = p.position_table;
        if (!Array.isArray(tb) || tb.length === 0) err(`${where}: con positions "table" hace falta position_table (lista de filas {positions, exemplar}).`);
        else {
          tb.forEach((row, r) => {
            const w = `${where}.position_table[${r}]`;
            if (!isObj(row) || !Array.isArray(row.positions) || !Array.isArray(opts) || row.positions.length !== opts.length || [...row.positions].sort().join() !== [...opts].sort().join()) err(`${w}: positions debe ordenar las ${Array.isArray(opts) ? opts.length : "?"} alternativas de la fase, cada una una vez${p.layout === "corners" ? " (orden: arriba izquierda, arriba derecha, abajo izquierda, abajo derecha)" : ""}.`);
            if (row?.exemplar !== undefined) {
              if (!isInt(row.exemplar, 1)) err(`${w}: exemplar debe ser un entero ≥ 1.`);
              else if (Array.isArray(opts)) for (const o of opts) {
                const imgs = c.options?.[o]?.stimulus?.images;
                if (!Array.isArray(imgs) || imgs.length < row.exemplar) err(`${w}: el ejemplar ${row.exemplar} no existe en options.${o}.stimulus.images.`);
              }
            }
          });
          if (isInt(p?.trials_per_block) && p.trials_per_block % tb.length !== 0) err(`${where}: con positions "table", trials_per_block (${p.trials_per_block}) debe ser múltiplo de las filas de position_table (${tb.length}).`);
        }
      } else if (p?.position_table !== undefined) err(`${where}: position_table solo se usa con positions "table".`);
      // Motor 0.22.0: pantalla antes de cada bloque (p. ej., la regla), con texto por grupo.
      if (p?.block_start_screen !== undefined) {
        const bs = p.block_start_screen;
        const groups = c.group?.available ?? [];
        if (!isObj(bs)) err(`${where}: block_start_screen debe ser un objeto.`);
        else {
          if ((bs.text_key === undefined) === (bs.text_key_by_group === undefined)) err(`${where}: block_start_screen necesita text_key (el mismo texto para todos) o text_key_by_group (un texto por grupo), uno de los dos.`);
          if (bs.text_key !== undefined) neededTexts.add(bs.text_key);
          if (bs.text_key_by_group !== undefined) {
            if (!isObj(bs.text_key_by_group) || groups.some((g) => typeof bs.text_key_by_group[g] !== "string") || Object.keys(bs.text_key_by_group).some((g) => !groups.includes(g))) err(`${where}: block_start_screen.text_key_by_group debe dar un texto a cada grupo de group.available (${groups.join(", ")}).`);
            else Object.values(bs.text_key_by_group).forEach((k) => neededTexts.add(k));
          }
          if (!BLOCK_START_ADVANCE.includes(bs.advance)) err(`${where}: block_start_screen.advance debe ser "click_text" (clic sobre el texto), "button" o "space" (barra espaciadora).`);
          if (bs.advance === "button") neededTexts.add(bs.button_key ?? "continue_button");
          if (bs.instruction_id !== undefined && !/^[A-Za-z0-9_]+$/.test(bs.instruction_id)) err(`${where}: block_start_screen.instruction_id no válido.`);
          if (bs.instruction_id_by_group !== undefined && (!isObj(bs.instruction_id_by_group) || Object.entries(bs.instruction_id_by_group).some(([g, v]) => !groups.includes(g) || !/^[A-Za-z0-9_]+$/.test(v ?? "")))) err(`${where}: block_start_screen.instruction_id_by_group debe dar un id (letras, números o _) a grupos de group.available.`);
        }
      }
      if (p?.clear_instruction !== undefined && typeof p.clear_instruction !== "boolean") err(`${where}: clear_instruction debe ser true o false.`);
      if (typeof p?.block_end_screen !== "boolean") err(`${where}: block_end_screen debe ser true o false.`);
      if (p?.block_end_screen) neededTexts.add("block_end_html");
      if (p?.block_end_feedback !== undefined) {
        const f = p.block_end_feedback;
        if (p.block_end_screen) err(`${where}: no se pueden usar a la vez block_end_screen y block_end_feedback.`);
        if (!isObj(f) || !isInt(f.duration_ms, 1) || typeof f.show_zero !== "boolean") err(`${where}: block_end_feedback necesita duration_ms (entero > 0) y show_zero (true o false).`);
        // Motor 0.22.0: cruz y blanco antes del mensaje; marcador oculto durante el final de bloque.
        else {
          for (const k of ["fixation_ms", "blank_ms"]) if (f[k] !== undefined && !isInt(f[k], 0)) err(`${where}: block_end_feedback.${k} debe ser un entero ≥ 0.`);
          if (f.hide_balance !== undefined && typeof f.hide_balance !== "boolean") err(`${where}: block_end_feedback.hide_balance debe ser true o false.`);
        }
        neededTexts.add("block_end_feedback");
      }
      // Ensayos forzados (motor 0.4.0): forced[b][t] = única alternativa disponible en el
      // ensayo t del bloque b. Las demás se presentan bloqueadas.
      if (p?.forced !== undefined) {
        const f = p.forced;
        if (!Array.isArray(f) || (isInt(p?.blocks) && f.length !== p.blocks)) err(`${where}: forced debe ser una lista con una entrada por bloque (${p?.blocks}).`);
        else f.forEach((blk, b) => {
          if (!Array.isArray(blk) || (isInt(p?.trials_per_block) && blk.length !== p.trials_per_block)) err(`${where}: forced[${b}] debe listar una alternativa por ensayo (${p?.trials_per_block}).`);
          else blk.forEach((o, t) => { if (!Array.isArray(opts) || !opts.includes(o)) err(`${where}: forced[${b}][${t}] «${o}» no es una alternativa de esta fase.`); });
        });
      }
    });
  }

  // ---- contingencias ----
  if (!choice) { /* sin fases de elección (motor 0.9.0) */ }
  else if (!Array.isArray(c.contingencies)) err("contingencies debe ser una lista.");
  else {
    const seen = new Set();
    c.contingencies.forEach((k, i) => {
      const where = `contingencies[${i}] (${k?.id ?? "sin id"})`;
      if (!/^[A-Za-z0-9_]+$/.test(k?.id ?? "")) err(`${where}: id no válido.`);
      if (seen.has(k?.id)) err(`${where}: id repetido.`);
      seen.add(k?.id);
      if (!optionIds.includes(k?.option)) err(`${where}: la alternativa «${k?.option}» no existe.`);
      if (k?.phases !== undefined && (!Array.isArray(k.phases) || k.phases.length === 0 || k.phases.some((ph) => !phaseIds.includes(ph)))) err(`${where}: phases debe listar fases existentes.`);
      validateSchedule(k?.schedule, where, err);
      if (!isNum(k?.probability, 0) || k.probability > 1) err(`${where}: probability debe estar entre 0 y 1.`);
      if (!["gain", "loss"].includes(k?.outcome?.type)) err(`${where}: outcome.type debe ser "gain" o "loss".`);
      if (!isNum(k?.outcome?.magnitude, 0)) err(`${where}: outcome.magnitude debe ser un número ≥ 0.`);
      if (k?.outcome?.unit !== "points") err(`${where}: outcome.unit solo admite "points" en esta versión.`);
      if (!DELAY_MODES.includes(k?.delay?.mode)) err(`${where}: delay.mode debe ser uno de ${DELAY_MODES.join(", ")}.`);
      if (k?.delay?.mode === "seconds" && !isNum(k.delay.seconds, 0.001)) err(`${where}: delay.seconds debe ser > 0.`);
      if (!RESET_POLICIES.includes(k?.reset_on)) err(`${where}: reset_on debe ser uno de ${RESET_POLICIES.join(", ")}.`);
    });
  }

  if (!choice && c.display === undefined) { /* sin saldo que mostrar (motor 0.9.0) */ }
  else if (!isObj(c.display) || typeof c.display.show_balance !== "boolean" || typeof c.display.show_pending !== "boolean") {
    err("display debe indicar show_balance y show_pending (true o false).");
  } else {
    if (c.display.feedback_colored !== undefined && typeof c.display.feedback_colored !== "boolean") err("display.feedback_colored debe ser true o false.");
    // Motor 0.22.0: marcador abajo, con su propio texto y visible solo con los estímulos.
    const d = c.display;
    if (d.balance_position !== undefined && !["top", "bottom"].includes(d.balance_position)) err('display.balance_position debe ser "top" (arriba) o "bottom" (abajo).');
    if (d.balance_visible !== undefined && !["always", "with_options"].includes(d.balance_visible)) err('display.balance_visible debe ser "always" o "with_options" (solo mientras se ven las alternativas).');
    if (d.balance_key !== undefined) {
      if (typeof d.balance_key !== "string") err("display.balance_key debe ser el nombre de un texto (con {balance}).");
      else {
        neededTexts.add(d.balance_key);
        for (const lang of LANGS) { const s = c.texts?.[lang]?.[d.balance_key]; if (typeof s === "string" && !s.includes("{balance}")) err(`texts.${lang}.${d.balance_key} debe contener {balance} (donde va el número de puntos).`); }
      }
    }
    if (d.corners !== undefined && (!isObj(d.corners) || !isNum(d.corners.x, 0.001) || !isNum(d.corners.y, 0.001) || !isNum(d.corners.size, 0.001))) err("display.corners debe dar x, y (distancia desde el centro) y size (lado de la imagen), en alturas de ventana y mayores que 0 (p. ej., {x: 0.6, y: 0.25, size: 0.2}).");
    else if (d.corners?.fit !== undefined && !["contain", "stretch", "equal_area"].includes(d.corners.fit)) err('display.corners.fit debe ser "contain" (conserva la proporción; el lado largo ocupa la casilla), "stretch" (la estira hasta el cuadrado, como PsychoPy con size cuadrado) o "equal_area" (conserva la proporción y todas las imágenes tienen la misma superficie).');
  }
  if ((choice || c.session_end !== undefined) && c.session_end?.pending_policy !== "keep_pending_and_record") err('session_end.pending_policy solo admite "keep_pending_and_record" en esta versión.');

  // ---- hablantes y diferencial semántico (motor 0.9.0) ----
  if (c.speakers !== undefined) {
    validateSpeakers(c.speakers, err);
    if (c.participant?.id_source === "form") err("Con speakers, el código del participante lo escribe el investigador (participant.id_source no puede ser \"form\"): el contrabalanceo se calcula antes de empezar.");
  }
  if (c.semantic_differential !== undefined) validateSemanticDifferential(c.semantic_differential, err);
  if (c.icon_choice !== undefined) validateIconChoice(c.icon_choice, err);
  if (c.wcst !== undefined) validateWcst(c.wcst, err);
  // Motor 0.19.0: igualación a la muestra y valoración hedónica.
  let mtsStimulusIds = null;
  if (c.matching_to_sample !== undefined) {
    const before = errors.length;
    validateMts(c.matching_to_sample, err, { groups: c.group?.available ?? [], texts: c.texts ?? {} });
    if (errors.length === before) mtsStimulusIds = c.matching_to_sample.rows.flatMap((r) => c.matching_to_sample.classes.map((k) => stimulusId(r, k)));
  }
  if (c.hedonic_rating !== undefined) {
    if (c.matching_to_sample === undefined) err("hedonic_rating necesita el apartado matching_to_sample (de él salen las imágenes que se valoran).");
    validateHedonic(c.hedonic_rating, err, { stimulusIds: mtsStimulusIds });
    if (c.hedonic_rating?.label_keys) for (const k of ["min", "mid", "max"]) if (c.hedonic_rating.label_keys[k]) neededTexts.add(c.hedonic_rating.label_keys[k]);
  }
  if (c.incidents?.visibility_policy !== "record_only") err('incidents.visibility_policy solo admite "record_only" en esta versión.');
  if (c.data !== undefined && (!isObj(c.data) || typeof c.data.auto_download !== "boolean")) err("data.auto_download debe ser true o false.");
  // Gráfico de elecciones por bloque en el .xlsx (motor 0.7.0).
  if (isObj(c.data) && c.data.choice_chart !== undefined) {
    const cc = c.data.choice_chart;
    const MARKERS = ["circle", "triangle", "square", "diamond", "x", "star", "plus", "dash", "dot"];
    if (!isObj(cc)) err("data.choice_chart debe ser un objeto.");
    else {
      if (cc.phase_labels !== undefined && (!isObj(cc.phase_labels) || Object.entries(cc.phase_labels).some(([k, v]) => !phaseIds.includes(k) || typeof v !== "string"))) err("data.choice_chart.phase_labels debe asignar un texto a fases existentes.");
      if (cc.markers !== undefined && (!isObj(cc.markers) || Object.entries(cc.markers).some(([k, v]) => !optionIds.includes(k) || !MARKERS.includes(v)))) err(`data.choice_chart.markers debe asignar a alternativas existentes una de estas formas: ${MARKERS.join(", ")}.`);
      if (cc.marker_size !== undefined && !(Number.isInteger(cc.marker_size) && cc.marker_size >= 2 && cc.marker_size <= 72)) err("data.choice_chart.marker_size debe ser un número entero entre 2 y 72.");
      for (const k of ["title", "x_title", "y_title"]) if (cc[k] !== undefined && typeof cc[k] !== "string") err(`data.choice_chart.${k} debe ser un texto.`);
      // Motor 0.22.0: series que agrupan alternativas (p. ej., «Casa / Perro»: la misma función en dos etapas).
      if (cc.series !== undefined) {
        const used = new Set();
        if (!Array.isArray(cc.series) || cc.series.length === 0) err("data.choice_chart.series debe ser una lista de series {name: {es, en}, options: [...], marker}.");
        else cc.series.forEach((s, i) => {
          const w = `data.choice_chart.series[${i}]`;
          for (const lang of LANGS) if (typeof s?.name?.[lang] !== "string") err(`${w}: falta name.${lang}.`);
          if (!Array.isArray(s?.options) || s.options.length === 0 || s.options.some((o) => !optionIds.includes(o))) err(`${w}: options debe listar alternativas existentes.`);
          else for (const o of s.options) { if (used.has(o)) err(`${w}: la alternativa «${o}» ya está en otra serie.`); used.add(o); }
          if (s?.marker !== undefined && !MARKERS.includes(s.marker)) err(`${w}: marker debe ser una de estas formas: ${MARKERS.join(", ")}.`);
        });
        if (cc.markers !== undefined) err("data.choice_chart: con series, la forma de cada línea va en series[].marker (no en markers).");
      }
    }
  }
  // Motor 0.18.0: pantalla de inicio discreta (no muestra nada del estudio; la completa, con ?info=1).
  if (c.setup_screen !== undefined && !["full", "discreet"].includes(c.setup_screen)) err('setup_screen debe ser "full" (pantalla del investigador completa) o "discreet" (solo idioma, código e «Iniciar sesión»; la completa, con ?info=1).');
  // Motor 0.16.0: hoja «graficos» para estudios con hablantes.
  if (isObj(c.data) && c.data.speaker_charts !== undefined && typeof c.data.speaker_charts !== "boolean") err("data.speaker_charts debe ser true (hoja «graficos» con los resúmenes de la sesión) o false.");
  // Motor 0.21.0: hoja «resumen» (tablas y figuras APA) para la igualación a la muestra.
  if (isObj(c.data) && c.data.mts_charts !== undefined) {
    const mc = c.data.mts_charts;
    const okLabels = isObj(mc) && (mc.labels === undefined || (isObj(mc.labels) && Object.entries(mc.labels).every(([k, v]) => typeof v === "string" && c.matching_to_sample?.blocks?.[k] !== undefined)));
    if (typeof mc !== "boolean" && !okLabels) err("data.mts_charts debe ser true, false o {labels: {<bloque>: \"nombre de la fase\"}} con bloques de matching_to_sample.");
    if (mc && c.matching_to_sample === undefined) err("data.mts_charts necesita el apartado matching_to_sample.");
  }
  // Envío a DataPipe (motor 0.6.0): experimento de PRUEBAS (borradores y modo prueba) y REAL
  // (solo sesiones reales de una versión congelada).
  if (isObj(c.data) && c.data.datapipe !== undefined) {
    const dp = c.data.datapipe;
    const ID = /^[A-Za-z0-9_-]{4,64}$/;
    if (!isObj(dp)) err("data.datapipe debe ser un objeto.");
    else {
      if (!ID.test(dp.experiment_id_test ?? "")) err("data.datapipe.experiment_id_test debe ser el identificador del experimento de PRUEBAS en DataPipe.");
      if (dp.experiment_id_real !== undefined && !ID.test(dp.experiment_id_real ?? "")) err("data.datapipe.experiment_id_real no es un identificador de DataPipe válido.");
      if (dp.experiment_id_real !== undefined && dp.experiment_id_real === dp.experiment_id_test) err("data.datapipe: los experimentos de pruebas y real deben ser distintos.");
      if (typeof dp.send_zip !== "boolean") err("data.datapipe.send_zip debe ser true (enviar también el .zip; exige «Accept base64 file uploads» en DataPipe) o false.");
      if (dp.send_xlsx !== undefined && typeof dp.send_xlsx !== "boolean") err("data.datapipe.send_xlsx debe ser true (enviar también el libro .xlsx suelto; exige «Accept base64 file uploads» en DataPipe) o false.");
      if (c.study?.status === "congelado" && !dp.experiment_id_real) err("Una versión congelada necesita data.datapipe.experiment_id_real (experimento REAL de DataPipe).");
    }
  }

  // ---- formularios ----
  const formIds = isObj(c.forms) ? Object.keys(c.forms) : [];
  let participantIdFields = 0;
  for (const fid of formIds) {
    const f = c.forms[fid];
    const where = `forms.${fid}`;
    if (!isObj(f) || !Array.isArray(f.fields) || f.fields.length === 0) { err(`${where}: necesita fields.`); continue; }
    if (f.title_key) neededTexts.add(f.title_key);
    neededTexts.add(f.submit_key ?? "continue_button");
    // Motor 0.22.0: el botón de enviar aparece pasado un tiempo.
    if (f.submit_delay_ms !== undefined && !isInt(f.submit_delay_ms, 0)) err(`${where}: submit_delay_ms debe ser un entero ≥ 0 (ms hasta que aparece el botón).`);
    const ids = new Set();
    f.fields.forEach((fd, i) => {
      const w = `${where}.fields[${i}] (${fd?.id ?? "sin id"})`;
      if (!/^[A-Za-z0-9_]+$/.test(fd?.id ?? "")) err(`${w}: id no válido.`);
      if (ids.has(fd?.id)) err(`${w}: id repetido.`);
      ids.add(fd?.id);
      if (!FIELD_TYPES.includes(fd?.type)) err(`${w}: type debe ser uno de ${FIELD_TYPES.join(", ")}.`);
      for (const lang of LANGS) if (typeof fd?.label?.[lang] !== "string") err(`${w}: falta label.${lang}.`);
      if (typeof fd?.required !== "boolean") err(`${w}: required debe ser true o false.`);
      if ((fd?.type === "number" || fd?.type === "scale") && (!isInt(fd.min) || !isInt(fd.max) || fd.max < fd.min)) err(`${w}: necesita min y max enteros.`);
      if (fd?.type === "radio") {
        if (!Array.isArray(fd.options) || fd.options.length < 2) err(`${w}: radio necesita al menos dos options.`);
        else fd.options.forEach((o, j) => {
          if (typeof o?.value !== "string") err(`${w}.options[${j}]: falta value.`);
          for (const lang of LANGS) if (typeof o?.label?.[lang] !== "string") err(`${w}.options[${j}]: falta label.${lang}.`);
        });
      }
      if (fd?.details_key) neededTexts.add(fd.details_key);
      // Motor 0.22.0: frase debajo del campo.
      if (fd?.note !== undefined) for (const lang of LANGS) if (typeof fd.note?.[lang] !== "string") err(`${w}: falta note.${lang} (frase debajo del campo).`);
      if (fd?.participant_id) {
        participantIdFields++;
        if (fd.type !== "text") err(`${w}: el campo del código del participante debe ser de tipo text.`);
        if (fd.personal) err(`${w}: el código del participante no puede ser un dato personal (es seudónimo).`);
      }
    });
  }
  if (c.participant?.id_source === "form" && participantIdFields !== 1) err('Con participant.id_source = "form", exactamente un campo de formulario debe tener participant_id: true.');
  if (c.participant?.id_source !== "form" && participantIdFields > 0) err('Hay un campo participant_id pero participant.id_source no es "form".');

  // ---- flujo ----
  if (c.flow === undefined) {
    DEFAULT_FLOW_TEXTS.forEach((k) => neededTexts.add(k));
  } else if (!Array.isArray(c.flow) || c.flow.length === 0) {
    err("flow debe ser una lista de pasos.");
  } else {
    const groups = c.group?.available ?? [];
    const phaseCount = {};
    const repeatIds = new Set();
    const sdIds = new Set();
    const taskIds = new Set();
    const wcstFeedbackIds = new Set();
    let idFormSeen = false;
    const loopIds = new Set();
    // inLoop (motor 0.15.0): "steps" o "retry" dentro de criterion_loop. En «retry» se repiten
    // a propósito los ids de «steps» (la misma lectura y el mismo test, otro intento).
    const hedonicIds = new Set();
    // mtsDepth (motor 0.19.0): nivel de bucle mts_loop en que está el paso (0 = fuera).
    const checkStep = (s, i, where, inRepeat, inLoop = null, mtsDepth = 0) => {
      if (inRepeat && !REPEAT_INNER_STEPS.includes(s?.step)) { err(`${where}: dentro de repeat solo se admiten ${REPEAT_INNER_STEPS.join(", ")}.`); return; }
      if (inLoop && !LOOP_INNER_STEPS.includes(s?.step)) { err(`${where}: dentro de criterion_loop solo se admiten ${LOOP_INNER_STEPS.join(", ")}.`); return; }
      if (mtsDepth > 0 && !MTS_LOOP_INNER_STEPS.includes(s?.step)) { err(`${where}: dentro de mts_loop solo se admiten ${MTS_LOOP_INNER_STEPS.join(", ")}.`); return; }
      if (s?.only_iteration !== undefined) {
        if (mtsDepth === 0) err(`${where}: only_iteration solo se admite dentro de un mts_loop.`);
        else if (!isInt(s.only_iteration, 1)) err(`${where}: only_iteration debe ser un entero ≥ 1 (la vuelta del bucle en que se hace este paso).`);
      }
      if (s?.step === "mts_loop") {
        if (inRepeat || inLoop) { err(`${where}: mts_loop no puede ir dentro de repeat ni de criterion_loop.`); return; }
        if (mtsDepth >= 2) { err(`${where}: los bucles mts_loop admiten 2 niveles como máximo.`); return; }
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: mts_loop necesita un id (letras, números o _).`);
        else if (loopIds.has(s.id)) err(`${where}: id de bucle repetido «${s.id}».`);
        loopIds.add(s.id);
        if (c.matching_to_sample === undefined) err(`${where}: mts_loop necesita el apartado matching_to_sample.`);
        if (!isInt(s.max_iterations, 1)) err(`${where}: max_iterations debe ser un entero ≥ 1 (vueltas como máximo).`);
        if (!Array.isArray(s.steps) || s.steps.length === 0) { err(`${where}: mts_loop necesita una lista steps con al menos un paso.`); return; }
        s.steps.forEach((x, j) => checkStep(x, j, `${where}.steps[${j}] (${x?.step ?? "?"})`, false, null, mtsDepth + 1));
        if (!s.steps.some((x) => x?.step === "mts_block" && x.block === s.until)) err(`${where}: until («${s.until ?? ""}») debe ser el bloque de un paso mts_block de este bucle: se sale del bucle en la vuelta en que ese bloque se supera.`);
        else if (c.matching_to_sample?.blocks?.[s.until] && !c.matching_to_sample.blocks[s.until].criterion) err(`${where}: until («${s.until}») debe ser un bloque con criterion (si no, nunca se «supera»).`);
        return;
      }
      if (s?.step === "mts_block") {
        if (c.matching_to_sample === undefined) err(`${where}: mts_block necesita el apartado matching_to_sample.`);
        else if (!c.matching_to_sample.blocks?.[s.block]) err(`${where}: el bloque «${s.block}» no está en matching_to_sample.blocks.`);
      }
      if (s?.step === "hedonic_rating") {
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: hedonic_rating necesita un id (letras, números o _), p. ej. "V1".`);
        else if (hedonicIds.has(s.id)) err(`${where}: id de hedonic_rating repetido «${s.id}».`);
        hedonicIds.add(s.id);
        if (c.hedonic_rating === undefined) err(`${where}: falta el apartado hedonic_rating (escala y estímulos).`);
        for (const k of ["prompt_key", "explanation_key"]) { if (!s[k]) err(`${where}: falta ${k}.`); else neededTexts.add(s[k]); }
        neededTexts.add(s.button_key ?? "continue_button");
      }
      if (s?.step === "criterion_loop") {
        if (inRepeat || inLoop) { err(`${where}: criterion_loop no puede ir dentro de otro tramo.`); return; }
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: criterion_loop necesita un id (letras, números o _).`);
        else if (loopIds.has(s.id)) err(`${where}: id de criterion_loop repetido.`);
        loopIds.add(s.id);
        if (!isInt(s.max_attempts, 1)) err(`${where}: max_attempts debe ser un entero ≥ 1 (intentos en total, contando el primero).`);
        if (s.on_fail !== undefined && !["end_session", "continue"].includes(s.on_fail)) err(`${where}: on_fail debe ser "end_session" (termina la sesión si se agotan los intentos) o "continue".`);
        const lists = [["steps", s.steps], ["retry_steps", s.retry_steps]];
        for (const [name, list] of lists) {
          if (!Array.isArray(list) || list.length === 0) { err(`${where}: criterion_loop necesita una lista ${name} con al menos un paso.`); continue; }
          list.forEach((x, j) => checkStep(x, j, `${where}.${name}[${j}] (${x?.step ?? "?"})`, false, name === "steps" ? "steps" : "retry"));
          const ok = list.some((x) => x?.step === "speaker_identification" && x.id === s.check);
          if (!ok) err(`${where}: check («${s.check ?? ""}») debe ser el id de un paso speaker_identification que esté en ${name}.`);
        }
        return;
      }
      if (!FLOW_STEPS.includes(s?.step)) { err(`${where}: step debe ser uno de ${FLOW_STEPS.join(", ")}.`); return; }
      if (s.groups !== undefined && (!Array.isArray(s.groups) || s.groups.some((g) => !groups.includes(g)))) err(`${where}: groups debe listar grupos de group.available.`);
      if (s.step === "repeat") {
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: repeat necesita un id (letras, números o _).`);
        else if (repeatIds.has(s.id)) err(`${where}: id de repeat repetido.`);
        repeatIds.add(s.id);
        if (!s.repeat_button_key || !s.continue_button_key) err(`${where}: repeat necesita repeat_button_key y continue_button_key.`);
        else { neededTexts.add(s.repeat_button_key); neededTexts.add(s.continue_button_key); }
        if (!Array.isArray(s.steps) || s.steps.length === 0) err(`${where}: repeat necesita una lista steps con al menos un paso.`);
        else s.steps.forEach((x, j) => checkStep(x, j, `${where}.steps[${j}] (${x?.step ?? "?"})`, true));
        return;
      }
      if (s.step === "form") {
        if (!formIds.includes(s.form)) err(`${where}: el formulario «${s.form}» no existe.`);
        else if (c.forms[s.form].fields.some((fd) => fd.participant_id)) idFormSeen = true;
      }
      if (s.step === "phase") {
        if (!phaseIds.includes(s.phase)) err(`${where}: la fase «${s.phase}» no existe.`);
        phaseCount[s.phase] = (phaseCount[s.phase] ?? 0) + 1;
        if (c.participant?.id_source === "form" && !idFormSeen) err(`${where}: la fase empieza antes del formulario con el código del participante.`);
      }
      if (s.step === "countdown") {
        if (!isInt(s.from, 1) || !isInt(s.step_ms, 1)) err(`${where}: countdown necesita from y step_ms enteros > 0.`);
        if (s.lead_ms !== undefined && !isInt(s.lead_ms, 0)) err(`${where}: countdown.lead_ms debe ser un entero ≥ 0 (tiempo con solo el texto, antes del primer número).`);
        if (s.text_key) neededTexts.add(s.text_key);
      }
      if (s.step === "screen") {
        if (!s.text_key) err(`${where}: falta text_key.`); else neededTexts.add(s.text_key);
        // Motor 0.19.0: advance "space" = se avanza con la barra espaciadora, sin botón.
        if (s.advance !== undefined && s.advance !== "space") err(`${where}: advance solo admite "space" (barra espaciadora); sin advance, botón.`);
        if (s.advance !== "space") neededTexts.add(s.button_key ?? "continue_button");
      }
      if (s.step === "speech") {
        if (typeof s.character !== "string" || !/\.(svg|png|jpe?g|webp)$/i.test(s.character)) err(`${where}: character debe ser un archivo SVG o una imagen (.svg, .png, .jpg, .jpeg o .webp) del personaje.`);
        if (!s.bubble_key || !s.footer_key) err(`${where}: faltan bubble_key y footer_key.`);
        else { neededTexts.add(s.bubble_key); neededTexts.add(s.footer_key); }
        if (s.advance === "button") neededTexts.add(s.button_key ?? "continue_button");
        else if (s.advance !== undefined) err(`${where}: advance solo admite "button".`);
        else if (s.advance_key !== " ") err(`${where}: indica advance: "button" (botón) o advance_key: " " (barra espaciadora).`);
        if (s.instruction_id !== undefined && !/^[A-Za-z0-9_]+$/.test(s.instruction_id)) err(`${where}: instruction_id no válido.`);
      }
      if (s.step === "semantic_differential") {
        // Motor 0.9.0: una aplicación del diferencial (p. ej., F1, F3, F7), con id único.
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: semantic_differential necesita un id (letras, números o _), p. ej. "F1".`);
        else if (sdIds.has(s.id)) err(`${where}: id de semantic_differential repetido «${s.id}».`);
        sdIds.add(s.id);
        if (c.speakers === undefined) err(`${where}: semantic_differential necesita el apartado speakers.`);
        if (c.semantic_differential === undefined) err(`${where}: falta el apartado semantic_differential (ítems y escala).`);
        if (!s.prompt_key) err(`${where}: falta prompt_key (texto que aparece encima de los ítems).`); else neededTexts.add(s.prompt_key);
        neededTexts.add(s.button_key ?? "continue_button");
      }
      // Motor 0.10.0: lectura de los textos de los hablantes y preferencia por pares.
      if (s.step === "icon_choice") {
        // Motor 0.11.0: coherencia relacional (elección entre dos iconos).
        if (c.icon_choice === undefined) err(`${where}: falta el apartado icon_choice (iconos).`);
        if (!s.phrase_key) err(`${where}: falta phrase_key (frase del hablante, con {name}).`);
        else {
          neededTexts.add(s.phrase_key);
          for (const lang of LANGS) {
            const ph = c.texts?.[lang]?.[s.phrase_key];
            if (typeof ph === "string" && !ph.includes("{name}")) err(`texts.${lang}.${s.phrase_key} debe contener {name} (donde va el nombre del icono).`);
          }
        }
        if (!isInt(s.trials_per_speaker, 1)) err(`${where}: trials_per_speaker debe ser un entero ≥ 1.`);
        if (!SIDE_BALANCE.includes(s.side_balance)) err(`${where}: side_balance debe ser "per_speaker" (mitad izquierda y mitad derecha con cada hablante) o "random".`);
        else if (s.side_balance === "per_speaker" && isInt(s.trials_per_speaker) && s.trials_per_speaker % 2 !== 0) err(`${where}: con side_balance "per_speaker", trials_per_speaker debe ser par.`);
        if (!["grey", "hidden"].includes(s.other_speakers)) err(`${where}: other_speakers debe ser "grey" o "hidden".`);
        if (!isInt(s.iti_ms, 0)) err(`${where}: iti_ms debe ser un entero ≥ 0.`);
        if (!["fixation", "blank", "click"].includes(s.iti_display)) err(`${where}: iti_display debe ser "fixation", "blank" o "click" (cada ensayo empieza con un clic en una cruz central; iti_ms no se usa).`);
        // ¿Hay forma de emparejar los iconos? (Se prueba con una semilla fija.)
        if (Array.isArray(c.icon_choice?.icons) && c.icon_choice.icons.length >= 2 && isInt(s.trials_per_speaker, 1)) {
          try {
            const rng = createRng("comprobacion-icon_choice");
            const ids = c.icon_choice.icons.map((x) => x.id);
            pairIcons(allocateIcons(ids, 2 * 4 * s.trials_per_speaker, rng), c.icon_choice.exclusive_groups, rng);
          } catch (e) { err(`${where}: ${e.message}`); }
        }
      }
      // Motor 0.12.0: Wisconsin con retroalimentación (F6a) y con instrucciones de los hablantes (F6b).
      // Motor 0.14.0: moldeado de una regla con feedback decreciente y criterio de paso.
      if (s.step === "wcst_shaping") {
        if (!DIMS.includes(s.rule)) err(`${where}: rule debe ser una de ${DIMS.join(", ")}.`);
        if (!Array.isArray(s.segments) || s.segments.length === 0) err(`${where}: segments debe listar los tramos ({ trials, p }).`);
        else s.segments.forEach((g, i) => {
          if (!isInt(g?.trials, 1)) err(`${where}: segments[${i}].trials debe ser un entero ≥ 1.`);
          if (!isNum(g?.p, 0) || g.p > 1) err(`${where}: segments[${i}].p debe estar entre 0 y 1 (probabilidad de feedback).`);
        });
        const nSeg = Array.isArray(s.segments) ? s.segments.length : 0;
        if (!isObj(s.criterion) || !isInt(s.criterion.segment, 1) || s.criterion.segment > nSeg) err(`${where}: criterion.segment debe ser el número de un tramo (1–${nSeg}).`);
        if (!isObj(s.criterion) || !isNum(s.criterion.min_prop, 0.000001) || s.criterion.min_prop > 1) err(`${where}: criterion.min_prop debe estar entre 0 y 1 (p. ej. 0.9).`);
        if (!isInt(s.max_cycles, 1)) err(`${where}: max_cycles debe ser un entero ≥ 1.`);
        if (!isInt(s.feedback_ms, 0)) err(`${where}: feedback_ms debe ser un entero ≥ 0.`);
        if (s.iti_ms !== undefined && !isInt(s.iti_ms, 0)) err(`${where}: iti_ms debe ser un entero ≥ 0 (pausa sin cartas entre ensayos, en ms).`);
        for (const k of ["correct_key", "incorrect_key"]) { if (!s[k]) err(`${where}: falta ${k}.`); else neededTexts.add(s[k]); }
        if (s.id) wcstFeedbackIds.add(s.id); // F6b puede referirse a él con «after»
      }
      if (s.step === "wcst_instructed") {
        if (s.rules !== undefined && (!Array.isArray(s.rules) || s.rules.length === 0 || s.rules.some((r) => !DIMS.includes(r)) || new Set(s.rules).size !== s.rules.length)) err(`${where}: rules debe listar reglas distintas entre ${DIMS.join(", ")}.`);
        const nr = Array.isArray(s.rules) ? s.rules.length : DIMS.length;
        if (isInt(s.rounds, 1) && s.rounds % nr !== 0) err(`${where}: rounds (${s.rounds}) debe ser múltiplo del número de reglas (${nr}), para que cada hablante dé cada regla las mismas veces.`);
        if (s.rule_screen_others !== undefined && !["grey", "hidden"].includes(s.rule_screen_others)) err(`${where}: rule_screen_others debe ser "grey" o "hidden".`);
        if (s.speakers_during_trials !== undefined && !["active", "hidden"].includes(s.speakers_during_trials)) err(`${where}: speakers_during_trials debe ser "active" o "hidden".`);
      }
      if (s.step === "wcst_feedback" || s.step === "wcst_instructed" || s.step === "wcst_shaping") {
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: ${s.step} necesita un id (letras, números o _), p. ej. "F6a".`);
        else if (taskIds.has(s.id)) err(`${where}: id repetido «${s.id}».`);
        taskIds.add(s.id);
        if (c.wcst === undefined) err(`${where}: falta el apartado wcst (cartas clave y mazo).`);
      }
      if (s.step === "wcst_feedback") {
        if (!Array.isArray(s.rule_sequence) || s.rule_sequence.length === 0 || s.rule_sequence.some((r) => !DIMS.includes(r))) err(`${where}: rule_sequence debe listar reglas entre ${DIMS.join(", ")}.`);
        for (const k of ["category_criterion", "max_categories", "max_cards"]) if (!isInt(s[k], 1)) err(`${where}: ${k} debe ser un entero ≥ 1.`);
        if (!isInt(s.feedback_ms, 0)) err(`${where}: feedback_ms debe ser un entero ≥ 0.`);
        for (const k of ["correct_key", "incorrect_key"]) { if (!s[k]) err(`${where}: falta ${k}.`); else neededTexts.add(s[k]); }
        if (c.wcst?.deck?.order === "sequence" && Array.isArray(c.wcst.deck.sequence) && isInt(s.max_cards) && c.wcst.deck.sequence.length < s.max_cards) err(`${where}: la secuencia de cartas (${c.wcst.deck.sequence.length}) es más corta que max_cards (${s.max_cards}).`);
        if (s.id) wcstFeedbackIds.add(s.id);
      }
      if (s.step === "wcst_instructed") {
        if (c.speakers === undefined) err(`${where}: wcst_instructed necesita el apartado speakers.`);
        for (const k of ["trials_per_cycle", "rounds"]) if (!isInt(s[k], 1)) err(`${where}: ${k} debe ser un entero ≥ 1.`);
        if (!isInt(s.inter_trial_ms, 0)) err(`${where}: inter_trial_ms debe ser un entero ≥ 0.`);
        if (!isObj(s.rule_keys) || DIMS.some((d) => !s.rule_keys[d])) err(`${where}: rule_keys debe indicar el texto de cada regla (${DIMS.join(", ")}).`);
        else DIMS.forEach((d) => neededTexts.add(s.rule_keys[d]));
        neededTexts.add(s.button_key ?? "continue_button");
        if (s.after !== undefined && !wcstFeedbackIds.has(s.after)) err(`${where}: after debe ser el id de un paso wcst_feedback anterior (p. ej. "F6a").`);
      }
      if (s.step === "speaker_reading" || s.step === "paired_preference" || s.step === "icon_choice") {
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: ${s.step} necesita un id (letras, números o _), p. ej. "F2".`);
        else if (inLoop !== "retry" && taskIds.has(s.id)) err(`${where}: id repetido «${s.id}».`);
        taskIds.add(s.id);
        if (c.speakers === undefined) err(`${where}: ${s.step} necesita el apartado speakers.`);
      }
      if (s.step === "speaker_reading" && s.guided_min_ms !== undefined && !isInt(s.guided_min_ms, 0)) err(`${where}: guided_min_ms debe ser un entero ≥ 0 (tiempo mínimo de lectura en la vuelta guiada, en ms).`);
      // Motor 0.13.0: entrenamiento a criterio cara–descripción.
      if (s.step === "speaker_identification") {
        if (!/^[A-Za-z0-9_]+$/.test(s.id ?? "")) err(`${where}: speaker_identification necesita un id (letras, números o _), p. ej. "F2b".`);
        else if (inLoop !== "retry" && taskIds.has(s.id)) err(`${where}: id repetido «${s.id}».`);
        if (s.exclude_if_not_met !== undefined && typeof s.exclude_if_not_met !== "boolean") err(`${where}: exclude_if_not_met debe ser true o false.`);
        taskIds.add(s.id);
        if (c.speakers === undefined) err(`${where}: speaker_identification necesita el apartado speakers.`);
        else if (isObj(c.speakers.conditions)) {
          for (const [cid, cond] of Object.entries(c.speakers.conditions)) {
            for (const lang of LANGS) if (typeof cond?.short_description?.[lang] !== "string" || !cond.short_description[lang].trim()) err(`speakers.conditions.${cid}.short_description.${lang}: falta la descripción breve (la necesita speaker_identification).`);
          }
        }
        for (const k of ["criterion_blocks", "max_blocks"]) if (!isInt(s[k], 1)) err(`${where}: ${k} debe ser un entero ≥ 1.`);
        if (isInt(s.criterion_blocks) && isInt(s.max_blocks) && s.max_blocks < s.criterion_blocks) err(`${where}: max_blocks no puede ser menor que criterion_blocks.`);
        if (!isInt(s.feedback_ms, 0)) err(`${where}: feedback_ms debe ser un entero ≥ 0.`);
        for (const k of ["prompt_key", "correct_key", "incorrect_key"]) { if (!s[k]) err(`${where}: falta ${k}.`); else neededTexts.add(s[k]); }
      }
      if (s.step === "speaker_reading") {
        for (const k of ["guided_prompt_key", "free_prompt_key", "close_button_key"]) {
          if (!s[k]) err(`${where}: falta ${k}.`); else neededTexts.add(s[k]);
        }
        neededTexts.add(s.button_key ?? "continue_button");
        if (isObj(c.speakers?.conditions)) {
          for (const [cid, cond] of Object.entries(c.speakers.conditions)) {
            for (const lang of LANGS) if (typeof cond?.text?.[lang] !== "string" || !cond.text[lang].trim()) err(`speakers.conditions.${cid}.text.${lang}: falta el texto del hablante (lo necesita ${s.step}).`);
          }
        }
      }
      if (s.step === "paired_preference") {
        if (!s.prompt_key) err(`${where}: falta prompt_key (pregunta de cada ensayo).`); else neededTexts.add(s.prompt_key);
        if (!isInt(s.repetitions, 1)) err(`${where}: repetitions debe ser un entero ≥ 1 (veces que se presenta cada par).`);
        if (!isInt(s.iti_ms, 0)) err(`${where}: iti_ms debe ser un entero ≥ 0 (pausa entre ensayos, en ms).`);
        if (!["fixation", "blank", "click"].includes(s.iti_display)) err(`${where}: iti_display debe ser "fixation" (punto de fijación), "blank" (en blanco) o "click" (cada ensayo empieza con un clic en una cruz central; iti_ms no se usa).`);
      }
      if (s.step === "end" && (inRepeat || i !== c.flow.length - 1)) err(`${where}: end debe ser el último paso.`);
    };
    c.flow.forEach((s, i) => checkStep(s, i, `flow[${i}] (${s?.step ?? "?"})`, false));
    if (c.flow.at(-1)?.step !== "end") err('El último paso de flow debe ser {step: "end"}.');
    for (const ph of phaseIds) if (phaseCount[ph] !== 1) err(`La fase «${ph}» debe aparecer exactamente una vez en flow.`);
  }

  for (const lang of LANGS) {
    const tx = c.texts?.[lang];
    if (!isObj(tx)) { err(`Faltan los textos en «${lang}».`); continue; }
    for (const key of neededTexts) if (typeof tx[key] !== "string") err(`Falta texts.${lang}.${key}.`);
  }

  if (c.test_mode !== undefined) {
    const tm = c.test_mode;
    if (!isObj(tm)) err("test_mode debe ser un objeto.");
    else {
      for (const k of Object.keys(tm)) {
        if (k === "optional_forms") {
          if (!Array.isArray(tm.optional_forms) || tm.optional_forms.some((f) => !formIds.includes(f))) err("test_mode.optional_forms debe listar formularios existentes.");
        } else if (k === "paired_repetitions") {
          if (!isInt(tm.paired_repetitions, 1)) err("test_mode.paired_repetitions debe ser un entero ≥ 1.");
        } else if (k === "wcst_max_cards" || k === "wcst_trials_per_cycle" || k === "wcst_shaping_trials_per_segment") {
          if (!isInt(tm[k], 1)) err(`test_mode.${k} debe ser un entero ≥ 1.`);
        } else if (k === "mts_consecutive" || k === "mts_max_trials" || k === "mts_staircase_run") {
          // Motor 0.19.0: criterio de aciertos seguidos más corto y máximo de ensayos por bloque.
          if (!isInt(tm[k], 1)) err(`test_mode.${k} debe ser un entero ≥ 1.`);
        } else if (k === "icon_trials_per_speaker") {
          if (!isInt(tm.icon_trials_per_speaker, 2) || tm.icon_trials_per_speaker % 2 !== 0) err("test_mode.icon_trials_per_speaker debe ser un entero par ≥ 2.");
        } else if (!["blocks", "trials_per_block", "feedback_ms", "iti_ms"].includes(k)) err(`test_mode.${k} no está admitido.`);
        else if (!isInt(tm[k], k === "blocks" || k === "trials_per_block" ? 1 : 0)) err(`test_mode.${k} debe ser un entero.`);
      }
    }
  }
  return errors;
}

function validateSchedule(s, where, err) {
  if (!isObj(s) || !SCHEDULE_TYPES.includes(s.type)) { err(`${where}: schedule.type debe ser uno de ${SCHEDULE_TYPES.join(", ")}.`); return; }
  if (s.type === "FR" && !isInt(s.n, 1)) err(`${where}: FR necesita n entero ≥ 1.`);
  if (s.type === "FI" && !isNum(s.seconds, 0.001)) err(`${where}: FI necesita seconds > 0.`);
  if (s.type === "VR" || s.type === "VI") {
    const d = s.distribution;
    if (!isObj(d)) { err(`${where}: ${s.type} necesita distribution.`); return; }
    if (d.kind === "uniform_int") {
      if (s.type !== "VR") err(`${where}: uniform_int solo es válido para VR.`);
      if (!isInt(d.min, 1) || !isInt(d.max, 1) || d.max < d.min) err(`${where}: uniform_int necesita 1 ≤ min ≤ max.`);
    } else if (d.kind === "list") {
      if (!Array.isArray(d.values) || d.values.length === 0) err(`${where}: list necesita values.`);
      else if (s.type === "VR" && d.values.some((v) => !isInt(v, 1))) err(`${where}: los valores de VR deben ser enteros ≥ 1.`);
      else if (s.type === "VI" && d.values.some((v) => !isNum(v, 0.001))) err(`${where}: los valores de VI (segundos) deben ser > 0.`);
    } else if (d.kind === "fleshler_hoffman") {
      if (s.type !== "VI") err(`${where}: fleshler_hoffman solo es válido para VI.`);
      if (!isNum(d.mean_s, 0.001) || !isInt(d.n, 1)) err(`${where}: fleshler_hoffman necesita mean_s > 0 y n entero ≥ 1.`);
    } else err(`${where}: distribution.kind desconocido «${d.kind}».`);
  }
}

/** Copia de la configuración con las reducciones del modo de prueba aplicadas. */
export function applyTestMode(config) {
  const c = structuredClone(config);
  const tm = c.test_mode ?? {};
  for (const p of c.phases ?? []) {
    // Una fase con ensayos forzados no se acorta: su secuencia está fijada ensayo a ensayo
    // (motor 0.4.0). Sí se aplican las reducciones de tiempos.
    if (tm.blocks !== undefined && !p.forced) p.blocks = Math.min(p.blocks, tm.blocks);
    if (tm.trials_per_block !== undefined && !p.forced) p.trials_per_block = Math.min(p.trials_per_block, tm.trials_per_block);
    if (tm.feedback_ms !== undefined) p.trial.feedback_ms = tm.feedback_ms;
    if (tm.iti_ms !== undefined) p.trial.iti_ms = tm.iti_ms;
  }
  for (const fid of tm.optional_forms ?? []) {
    for (const fd of c.forms[fid].fields) fd.required = false;
  }
  // Motor 0.19.0: igualación a la muestra más corta. mts_consecutive: aciertos seguidos del
  // criterio de los bloques de entrenamiento; mts_max_trials: máximo de ensayos de cada bloque
  // (también de las pruebas, cuyo mínimo de aciertos se reescala en proporción, redondeando hacia
  // arriba: 22 de 24 con un máximo de 12 → 11 de 12). La hoja sigue equilibrada; con el máximo se
  // usan solo sus primeros ensayos.
  // Motor 0.20.0: mts_staircase_run reduce advance_run y back_errors de la escalera de feedback;
  // mts_max_trials no se aplica a la escalera (la cortaría antes de recorrerla).
  if (c.matching_to_sample?.blocks && (tm.mts_consecutive !== undefined || tm.mts_max_trials !== undefined || tm.mts_staircase_run !== undefined)) {
    for (const b of Object.values(c.matching_to_sample.blocks)) {
      if (b.criterion?.staircase) {
        if (tm.mts_staircase_run !== undefined) {
          b.criterion.staircase.advance_run = Math.min(b.criterion.staircase.advance_run, tm.mts_staircase_run);
          b.criterion.staircase.back_errors = Math.min(b.criterion.staircase.back_errors, tm.mts_staircase_run);
        }
        continue;
      }
      if (tm.mts_consecutive !== undefined && b.criterion?.consecutive != null) b.criterion.consecutive = Math.min(b.criterion.consecutive, tm.mts_consecutive);
      if (tm.mts_max_trials !== undefined) {
        const full = maxTrialsOf(b, c.matching_to_sample);
        const cap = Math.min(full, tm.mts_max_trials);
        if (cap < full) {
          b.max_trials = cap;
          if (b.criterion?.min_correct != null) b.criterion.min_correct = Math.ceil((b.criterion.min_correct * cap) / full);
          // Motor 0.21.0: el criterio de referencia, igual; el mínimo por tipo se reescala en el
          // núcleo con los ensayos de cada tipo que salieron.
          if (b.criterion?.reference_min_correct != null) b.criterion.reference_min_correct = Math.ceil((b.criterion.reference_min_correct * cap) / full);
        }
      }
    }
  }
  // Motor 0.10.0: menos repeticiones de cada par en la preferencia por pares.
  // Motor 0.11.0: menos ensayos por hablante en la coherencia relacional.
  // Motor 0.12.0: Wisconsin más corto (máximo de cartas en F6a, ensayos por ciclo en F6b).
  if ((tm.paired_repetitions !== undefined || tm.icon_trials_per_speaker !== undefined || tm.wcst_max_cards !== undefined || tm.wcst_trials_per_cycle !== undefined || tm.wcst_shaping_trials_per_segment !== undefined) && Array.isArray(c.flow)) {
    const shorten = (list) => list.forEach((s) => {
      if (s.step === "paired_preference" && tm.paired_repetitions !== undefined) s.repetitions = Math.min(s.repetitions, tm.paired_repetitions);
      if (s.step === "icon_choice" && tm.icon_trials_per_speaker !== undefined) s.trials_per_speaker = Math.min(s.trials_per_speaker, tm.icon_trials_per_speaker);
      if (s.step === "wcst_feedback" && tm.wcst_max_cards !== undefined) s.max_cards = Math.min(s.max_cards, tm.wcst_max_cards);
      if (s.step === "wcst_instructed" && tm.wcst_trials_per_cycle !== undefined) s.trials_per_cycle = Math.min(s.trials_per_cycle, tm.wcst_trials_per_cycle);
      if (s.step === "wcst_shaping" && tm.wcst_shaping_trials_per_segment !== undefined) s.segments = s.segments.map((g) => ({ ...g, trials: Math.min(g.trials, tm.wcst_shaping_trials_per_segment) }));
      if (s.step === "repeat" && Array.isArray(s.steps)) shorten(s.steps);
      if (s.step === "criterion_loop") { if (Array.isArray(s.steps)) shorten(s.steps); if (Array.isArray(s.retry_steps)) shorten(s.retry_steps); }
    });
    shorten(c.flow);
  }
  return c;
}

/** Pasos del flujo que corresponden a un grupo (o el flujo por defecto si no hay «flow»). */
export function flowFor(config, group) {
  if (!config.flow) {
    return [
      { step: "screen", id: "instructions", text_key: "instructions_html", button_key: "start_button" },
      ...config.phases.map((p) => ({ step: "phase", phase: p.id })),
      { step: "end" },
    ];
  }
  const forGroup = (list) => list
    .filter((s) => !s.groups || s.groups.includes(group))
    .map((s) => (s.step === "repeat" || s.step === "mts_loop" ? { ...s, steps: forGroup(s.steps) }
      : s.step === "criterion_loop" ? { ...s, steps: forGroup(s.steps), retry_steps: forGroup(s.retry_steps) } : s));
  return forGroup(config.flow);
}
