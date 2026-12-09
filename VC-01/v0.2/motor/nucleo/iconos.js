// Coherencia relacional (motor 0.11.0; F5 de VC-01). Sin navegador.
//
// En cada ensayo, un hablante «dice» «Selecciona [nombre]» y aparecen dos iconos: el
// nombrado y otro. Se elige uno, sin retroalimentación.
//
// Construcción de los ensayos (todo con flujos aleatorios propios, derivados de la semilla
// y del id del paso: reproducible y sin alterar otras aleatorizaciones):
//   1. Reparto de apariciones: n = 2 × ensayos. Cada icono, ⌊n/k⌋ veces; los n mod k
//      restantes, +1 a iconos sorteados (p. ej., 80 entre 38: 34 × 2 y 4 × 3).
//   2. Pares: las apariciones barajadas, de dos en dos. Nunca el mismo icono dos veces ni
//      dos iconos del mismo grupo de parecidos (exclusive_groups); se arregla intercambiando.
//   3. En cada par se sortea cuál es el nombrado.
//   4. Lado del nombrado: con side_balance "per_speaker", mitad izquierda y mitad derecha
//      con cada hablante, barajado; con "random", al azar en cada ensayo.
//   5. Los ensayos de todos los hablantes, mezclados.

const round3 = (x) => Math.round(x * 1000) / 1000;
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const LANGS = ["es", "en"];

export const SIDE_BALANCE = ["per_speaker", "random"];

/** Apariciones de cada icono, lo más iguales posible. Devuelve la lista de ids (con repeticiones). */
export function allocateIcons(iconIds, nAppearances, rng) {
  const k = iconIds.length;
  const base = Math.floor(nAppearances / k);
  const extra = nAppearances % k;
  const plus = new Set(rng.shuffle(iconIds).slice(0, extra));
  const out = [];
  for (const id of iconIds) for (let i = 0; i < base + (plus.has(id) ? 1 : 0); i++) out.push(id);
  return out;
}

/** Grupo de parecidos de cada icono (id → nº de grupo). */
const groupIndex = (groups) => {
  const g = new Map();
  (groups ?? []).forEach((grp, i) => grp.forEach((id) => g.set(id, i)));
  return g;
};

/** ¿Pueden ir juntos dos iconos en un ensayo? */
export function compatible(a, b, groups) {
  if (a === b) return false;
  const g = groupIndex(groups);
  return !(g.has(a) && g.has(b) && g.get(a) === g.get(b));
}

/**
 * Empareja las apariciones de dos en dos respetando las restricciones.
 * @returns {[string, string][]}
 */
export function pairIcons(multiset, groups, rng, { maxRestarts = 50 } = {}) {
  if (multiset.length % 2 !== 0) throw new Error("Número impar de apariciones de iconos.");
  const ok = (a, b) => compatible(a, b, groups);
  for (let attempt = 0; attempt < maxRestarts; attempt++) {
    const s = rng.shuffle(multiset);
    const pairs = [];
    for (let i = 0; i < s.length; i += 2) pairs.push([s[i], s[i + 1]]);
    // Reparación: para cada par incompatible, busca otro par con el que intercambiar el
    // segundo icono de modo que los dos queden compatibles.
    let fixed = true;
    for (let i = 0; i < pairs.length; i++) {
      if (ok(pairs[i][0], pairs[i][1])) continue;
      let done = false;
      for (const j of rng.shuffle([...pairs.keys()])) {
        if (j === i) continue;
        for (const q of [0, 1]) {
          const a = [pairs[i][0], pairs[j][q]];
          const b = q === 0 ? [pairs[i][1], pairs[j][1]] : [pairs[j][0], pairs[i][1]];
          if (ok(a[0], a[1]) && ok(b[0], b[1])) { pairs[i] = a; pairs[j] = b; done = true; break; }
        }
        if (done) break;
      }
      if (!done) { fixed = false; break; }
    }
    if (fixed && pairs.every(([a, b]) => ok(a, b))) return pairs;
  }
  throw new Error("No se encontró una forma de emparejar los iconos que cumpla las restricciones (iconos repetidos o grupos de parecidos). Revisa icon_choice.");
}

/**
 * Ensayos de un paso icon_choice para esta sesión.
 * @param {object} session
 * @param {{icId:string, trialsPerSpeaker:number, sideBalance:string}} step
 * @param {object} iconChoice  apartado icon_choice de la configuración
 */
export function buildIconTrials(session, { icId, trialsPerSpeaker, sideBalance }, iconChoice) {
  const root = session.deriveRng(`icon_choice:${icId}`);
  const ids = iconChoice.icons.map((x) => x.id);
  const conds = session.speakers.conditions.slice().sort((a, b) => a.slot - b.slot);
  const nTrials = conds.length * trialsPerSpeaker;
  const pairs = pairIcons(allocateIcons(ids, nTrials * 2, root.derive("reparto")), iconChoice.exclusive_groups, root.derive("pares"));
  const namedRng = root.derive("nombrado");
  const sideRng = root.derive("lado");
  const trials = [];
  let p = 0;
  for (const a of conds) {
    let sides;
    if (sideBalance === "per_speaker") {
      const half = trialsPerSpeaker / 2;
      sides = sideRng.shuffle([...Array(half).fill("left"), ...Array(half).fill("right")]);
    } else {
      sides = Array.from({ length: trialsPerSpeaker }, () => (sideRng.chance(0.5) ? "left" : "right"));
    }
    for (let i = 0; i < trialsPerSpeaker; i++) {
      const [x, y] = pairs[p++];
      const namedFirst = namedRng.chance(0.5);
      const named = namedFirst ? x : y;
      const other = namedFirst ? y : x;
      const side = sides[i];
      trials.push({
        condition: a.condition, face_id: a.face_id, slot: a.slot,
        named, other, named_side: side,
        left_icon: side === "left" ? named : other,
        right_icon: side === "left" ? other : named,
      });
    }
  }
  const order = root.derive("orden").shuffle(trials);
  const perSpeaker = {};
  return order.map((t, i) => {
    perSpeaker[t.condition] = (perSpeaker[t.condition] ?? 0) + 1;
    return { trial_index: i + 1, speaker_trial_index: perSpeaker[t.condition], ...t };
  });
}

/**
 * Fase de coherencia relacional. Registra: ic_start, ic_trial_start, ic_onset, ic_choice,
 * ic_end; clics no válidos como input_ignored.
 */
export function createIconChoicePhase(session, { icId, trialsPerSpeaker, sideBalance, otherSpeakers, iconChoice }) {
  const trials = buildIconTrials(session, { icId, trialsPerSpeaker, sideBalance }, iconChoice);
  session.log.append("ic_start", { ic_id: icId, trials_per_speaker: trialsPerSpeaker, n_trials: trials.length, side_balance: sideBalance, other_speakers: otherSpeakers });
  return {
    trials,
    trial(k) {
      const t = trials[k - 1];
      let onsetAbs = null;
      let chosen = null;
      session.log.append("ic_trial_start", { ic_id: icId, ...t });
      const ignore = (tAbs, extra) => session.log.appendAt("input_ignored", tAbs, { ic_id: icId, trial_index: t.trial_index, ...extra });
      return {
        ...t,
        slotStates() {
          const st = {};
          for (const a of session.speakers.conditions) st[a.condition] = a.condition === t.condition ? "active" : otherSpeakers === "hidden" ? "empty" : "inactive";
          return st;
        },
        onset(tAbs) {
          onsetAbs = tAbs;
          session.log.appendAt("ic_onset", tAbs, { ic_id: icId, trial_index: t.trial_index });
        },
        /** Clic sobre un hablante (nunca cuenta como respuesta). */
        speakerClick({ condition, tAbs, modality }) {
          ignore(tAbs, { reason: "speaker_not_selectable", clicked_condition: condition, modality });
        },
        /** Clic sobre un icono. Devuelve true si cuenta como elección. */
        choose({ icon, tAbs, modality, pointerdownAbs = null }) {
          if (chosen || (icon !== t.left_icon && icon !== t.right_icon)) {
            ignore(tAbs, { reason: chosen ? "ic_already_chosen" : "icon_not_shown", clicked_icon: icon, modality });
            return false;
          }
          chosen = icon;
          session.log.appendAt("ic_choice", tAbs, {
            ic_id: icId, trial_index: t.trial_index, condition: t.condition,
            chosen_icon: icon, chose_named: icon === t.named, chosen_side: icon === t.left_icon ? "left" : "right",
            modality,
            latency_ms: onsetAbs == null ? null : round3(tAbs - onsetAbs),
            pointerdown_latency_ms: onsetAbs == null || pointerdownAbs == null ? null : round3(pointerdownAbs - onsetAbs),
          });
          return true;
        },
      };
    },
    end() { session.log.append("ic_end", { ic_id: icId }); },
  };
}

/** Validación del apartado icon_choice (errores en lenguaje llano). */
export function validateIconChoice(ic, err) {
  if (!isObj(ic)) { err("icon_choice debe ser un objeto."); return; }
  if (!Array.isArray(ic.icons) || ic.icons.length < 2) { err("icon_choice.icons debe listar al menos 2 iconos."); return; }
  const ids = new Set();
  ic.icons.forEach((x, i) => {
    const w = `icon_choice.icons[${i}] (${x?.id ?? "sin id"})`;
    if (!/^[A-Za-z0-9_]+$/.test(x?.id ?? "")) err(`${w}: id no válido (letras, números o _).`);
    if (ids.has(x?.id)) err(`${w}: id repetido.`);
    ids.add(x?.id);
    if (typeof x?.src !== "string" || !/\.(svg|png|jpe?g|webp)$/i.test(x.src)) err(`${w}: src debe ser una imagen (.svg, .png, .jpg, .jpeg o .webp).`);
    for (const lang of LANGS) if (typeof x?.name?.[lang] !== "string" || !x.name[lang].trim()) err(`${w}: falta name.${lang} (lo que dice el hablante).`);
  });
  if (ic.exclusive_groups !== undefined) {
    if (!Array.isArray(ic.exclusive_groups)) { err("icon_choice.exclusive_groups debe ser una lista de grupos."); return; }
    const seen = new Set();
    ic.exclusive_groups.forEach((g, i) => {
      if (!Array.isArray(g) || g.length < 2) { err(`icon_choice.exclusive_groups[${i}] debe listar al menos 2 iconos.`); return; }
      for (const id of g) {
        if (!ids.has(id)) err(`icon_choice.exclusive_groups[${i}]: el icono «${id}» no existe.`);
        if (seen.has(id)) err(`icon_choice.exclusive_groups: el icono «${id}» está en más de un grupo.`);
        seen.add(id);
      }
    });
  }
}
