// Valoración hedónica con barra (motor 0.19.0; EQ-01). Sin navegador.
//
// Una pantalla por estímulo, en orden aleatorio en cada aplicación (flujo propio derivado de la
// semilla). Barra de min a max en pasos de «step» (EQ-01: −10 a +10, de 1 en 1). El tirador no
// existe hasta el primer clic o toque en la barra: aparece donde se pulsa y después se puede
// arrastrar o volver a pulsar. «Continuar» solo cuenta cuando ya hay un valor.
//
// Eventos: hedonic_start, hedonic_onset (aparece el estímulo), hedonic_set (cada valor fijado:
// el primer clic y cada ajuste posterior que cambia el valor; al soltar un arrastre),
// hedonic_response (Continuar) y hedonic_end.

const round3 = (x) => Math.round(x * 1000) / 1000;
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * Valor de la barra para una posición relativa (0 = extremo izquierdo, 1 = derecho), ajustado
 * al paso más próximo y dentro de [min, max].
 */
export function snapValue(frac, { min, max, step }) {
  const f = Math.min(1, Math.max(0, Number(frac)));
  const k = Math.round((f * (max - min)) / step);
  const v = min + k * step;
  return Math.min(max, Math.max(min, Math.round(v * 1e9) / 1e9));
}

/** Posición relativa (0–1) de un valor en la barra. */
export const valueToFrac = (v, { min, max }) => (v - min) / (max - min);

/**
 * Una aplicación de la valoración.
 * @param {object} session
 * @param {{ratingId: string, hr: object, ctx?: object, run?: number}} p  hr = hedonic_rating de la
 *   configuración; run = vez que se ejecuta este paso (si está en un bucle sin only_iteration)
 */
export function createHedonicApplication(session, { ratingId, hr, ctx = {}, run = 1 }) {
  const rng = session.deriveRng(run > 1 ? `hedonic:${ratingId}:${run}` : `hedonic:${ratingId}`);
  const order = hr.order === "random" ? rng.shuffle(hr.stimuli) : hr.stimuli.slice();
  session.log.append("hedonic_start", { rating_id: ratingId, run, order, min: hr.min, max: hr.max, step: hr.step, ...ctx });

  return {
    order,
    /** Pantalla k (desde 1). */
    screen(k) {
      const stimulus = order[k - 1];
      let onsetAbs = null;
      let firstAbs = null;
      let value = null;
      let nAdjust = 0;
      let firstModality = null;
      let submitted = false;
      return {
        stimulus,
        position: k,
        get value() { return value; },
        onset(tAbs) {
          onsetAbs = tAbs;
          session.log.appendAt("hedonic_onset", tAbs, { rating_id: ratingId, run, position: k, stimulus });
        },
        /**
         * Fija un valor (primer clic, otro clic o al soltar un arrastre). Devuelve true si
         * cambió algo. method: "click" o "drag".
         */
        set({ value: v, tAbs, modality = null, method = "click" }) {
          if (submitted) return false;
          if (!Number.isFinite(v) || v < hr.min || v > hr.max) return false;
          if (value === null) {
            firstAbs = tAbs;
            firstModality = modality;
          } else if (v === value) return false;
          else nAdjust += 1;
          session.log.appendAt("hedonic_set", tAbs, { rating_id: ratingId, run, position: k, stimulus, value: v, previous: value, method, modality });
          value = v;
          return true;
        },
        canSubmit() { return value !== null && !submitted; },
        submit(tAbs) {
          if (value === null || submitted) {
            session.log.appendAt("input_ignored", tAbs, { reason: value === null ? "hedonic_no_value" : "hedonic_already_submitted", rating_id: ratingId, run, position: k });
            return false;
          }
          submitted = true;
          session.log.appendAt("hedonic_response", tAbs, {
            rating_id: ratingId, run, position: k, stimulus, value, n_adjustments: nAdjust, first_modality: firstModality,
            first_set_latency_ms: onsetAbs == null ? null : round3(firstAbs - onsetAbs),
            latency_ms: onsetAbs == null ? null : round3(tAbs - onsetAbs),
          });
          return true;
        },
      };
    },
    end() { session.log.append("hedonic_end", { rating_id: ratingId }); },
  };
}

/** Valida hedonic_rating. stimulusIds: estímulos que existen (filas × clases de matching_to_sample). */
export function validateHedonic(h, err, { stimulusIds = null } = {}) {
  if (!isObj(h)) { err("hedonic_rating debe ser un objeto."); return; }
  const num = (x) => typeof x === "number" && Number.isFinite(x);
  if (!num(h.min) || !num(h.max) || h.max <= h.min) err("hedonic_rating: min y max deben ser números con min < max (p. ej. -10 y 10).");
  if (!num(h.step) || h.step <= 0) err("hedonic_rating.step debe ser un número > 0 (p. ej. 1).");
  else if (num(h.min) && num(h.max) && Math.abs(((h.max - h.min) / h.step) - Math.round((h.max - h.min) / h.step)) > 1e-9) err("hedonic_rating: (max − min) debe ser múltiplo de step.");
  if (!Array.isArray(h.stimuli) || h.stimuli.length === 0 || new Set(h.stimuli).size !== h.stimuli.length) err("hedonic_rating.stimuli debe listar los estímulos que se valoran, sin repetir (p. ej. [\"A1\", \"A2\", …]).");
  else if (stimulusIds) for (const s of h.stimuli) if (!stimulusIds.includes(s)) err(`hedonic_rating.stimuli: «${s}» no es un estímulo de matching_to_sample (filas × clases).`);
  if (!["random", "fixed"].includes(h.order)) err('hedonic_rating.order debe ser "random" (nuevo orden en cada aplicación) o "fixed" (el de la lista).');
  if (h.ticks !== undefined && (!Array.isArray(h.ticks) || h.ticks.some((t) => !num(t) || t < h.min || t > h.max))) err("hedonic_rating.ticks debe listar valores de la barra donde dibujar una marca (entre min y max).");
  if (h.show_value !== undefined && typeof h.show_value !== "boolean") err("hedonic_rating.show_value debe ser true (se ve el número elegido) o false.");
  if (!isObj(h.label_keys) || !["min", "mid", "max"].every((k) => typeof h.label_keys[k] === "string")) err("hedonic_rating.label_keys debe dar las claves de texto de los rótulos min, mid y max (p. ej. «Negativo», «Neutro», «Positivo»).");
}
