// Hablantes (motor 0.9.0): contrabalanceo entre participantes y asignación de cada
// condición a una cara, a un hueco de pantalla y a un lugar en el orden de lectura.
//
// La asignación se calcula UNA SOLA VEZ al iniciar la sesión (session.start) y todas las
// fases la reutilizan: ninguna fase recalcula posiciones. Así cada hablante aparece siempre
// en el mismo hueco de la pantalla durante toda la sesión.
//
// Esquema «mols4»: tres cuadrados latinos 4 × 4 mutuamente ortogonales (MOLS, del inglés
// mutually orthogonal Latin squares). Fila = participante dentro de un bloque de 4;
// columna = condición (en el orden en que se escriben en speakers.conditions).
//   L1(fila, condición) = cara · L2 = hueco de pantalla · L3 = lugar en el orden de lectura.
// Cada cuadrado es latino: en cada bloque, cada condición tiene una vez cada cara, cada
// hueco y cada lugar del orden. Al ser ortogonales dos a dos, ningún par cara–hueco (ni
// cara–orden, ni hueco–orden) se repite dentro del bloque: los efectos de cara, de hueco y
// de orden no se confunden entre sí.
//
// Construcción: sobre el cuerpo finito de 4 elementos {0, 1, a, a+1} (codificados 0, 1, 2,
// 3; suma = XOR bit a bit; a² = a + 1), L_k(r, c) = r + k·c para k = 1, 2, 3. Es la
// construcción clásica de n − 1 cuadrados ortogonales para n potencia de un primo. Las
// pruebas (pruebas/hablantes.test.mjs) comprueban las propiedades casilla a casilla.

// Producto en el cuerpo de 4 elementos (tabla escrita a mano):
//   2·2 = a·a = a+1 = 3 ; 2·3 = a(a+1) = a²+a = 1 ; 3·3 = (a+1)² = a²+1 = a = 2
const GF4_MUL = [
  [0, 0, 0, 0],
  [0, 1, 2, 3],
  [0, 2, 3, 1],
  [0, 3, 1, 2],
];

export const COUNTERBALANCING_METHODS = ["mols4"];
export const SLOT_COUNT = 4;

/** Los tres cuadrados: squares[k-1][fila][condición], valores 0–3. */
export function buildMols4() {
  return [1, 2, 3].map((k) =>
    Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => r ^ GF4_MUL[k][c])));
}

/**
 * Número de participante a partir de su código (p. ej. «P06» → 6) con la expresión
 * regular de speakers.counterbalancing.number_pattern (un grupo de captura con las cifras).
 * Devuelve null si el código no la cumple o el número no es ≥ 1.
 */
export function participantNumber(pid, numberPattern) {
  const m = new RegExp(numberPattern).exec(String(pid ?? ""));
  if (!m || m[1] === undefined) return null;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/**
 * Bloque y fila de los cuadrados para el participante número n (desde 1).
 * Participantes 1–4: bloque 1; 5–8: bloque 2; etc. Dentro del bloque, el participante
 * k-ésimo toma la fila block_row_orders[bloque − 1][k − 1]. Si hay más bloques que órdenes
 * escritas, se vuelve a empezar por la primera (y se indica en «cycle»).
 * @returns {{participant_number:number, block:number, position_in_block:number, row:number, row_order:number[], cycle:number}}
 */
export function counterbalanceCell(n, blockRowOrders) {
  const block = Math.floor((n - 1) / 4) + 1;
  const positionInBlock = ((n - 1) % 4) + 1;
  const order = blockRowOrders[(block - 1) % blockRowOrders.length];
  return {
    participant_number: n,
    block,
    position_in_block: positionInBlock,
    row: order[positionInBlock - 1],
    row_order: order.slice(),
    cycle: Math.floor((block - 1) / blockRowOrders.length) + 1,
  };
}

/**
 * Asignación completa de un participante.
 * @param {object} speakers  apartado speakers de la configuración
 * @param {string} participantId
 * @returns {{participant_number:number, block:number, position_in_block:number, row:number, row_order:number[], cycle:number,
 *            conditions: {condition:string, column:number, face_id:string, face_src:string, slot:number, reading_order:number}[]}}
 */
export function assignSpeakers(speakers, participantId) {
  const cb = speakers.counterbalancing;
  if (cb.method !== "mols4") throw new Error(`Contrabalanceo desconocido «${cb.method}»`);
  const n = participantNumber(participantId, cb.number_pattern);
  if (n === null) throw new Error(`El código «${participantId}» no permite calcular el número de participante (patrón ${cb.number_pattern}).`);
  const cell = counterbalanceCell(n, cb.block_row_orders);
  const [L1, L2, L3] = buildMols4();
  const r = cell.row - 1;
  const conditions = Object.keys(speakers.conditions).map((condition, c) => {
    const face = speakers.faces[L1[r][c]];
    return {
      condition,
      column: c + 1,
      face_id: face.id,
      face_src: face.src,
      slot: L2[r][c] + 1,          // 1–4, de izquierda a derecha
      reading_order: L3[r][c] + 1, // 1–4: lugar en la primera vuelta de lectura
    };
  });
  return { ...cell, conditions };
}

/** Condición que ocupa cada hueco: bySlot[0] = condición del hueco 1 (izquierda). */
export function conditionsBySlot(assignment) {
  const out = Array(SLOT_COUNT).fill(null);
  for (const a of assignment.conditions) out[a.slot - 1] = a.condition;
  return out;
}

/** Validación del apartado speakers (errores en lenguaje llano). */
export function validateSpeakers(sp, err) {
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  if (!isObj(sp)) { err("speakers debe ser un objeto."); return; }
  const conds = isObj(sp.conditions) ? Object.keys(sp.conditions) : [];
  if (conds.length !== SLOT_COUNT) err(`speakers.conditions debe definir exactamente ${SLOT_COUNT} condiciones (hay ${conds.length}).`);
  for (const id of conds) if (!/^[A-Za-z0-9_]+$/.test(id)) err(`speakers.conditions: identificador no válido «${id}».`);
  if (!Array.isArray(sp.faces) || sp.faces.length !== SLOT_COUNT) err(`speakers.faces debe listar exactamente ${SLOT_COUNT} caras.`);
  else {
    const ids = new Set();
    sp.faces.forEach((f, i) => {
      if (!/^[A-Za-z0-9_]+$/.test(f?.id ?? "")) err(`speakers.faces[${i}]: id no válido.`);
      if (ids.has(f?.id)) err(`speakers.faces[${i}]: id repetido «${f.id}».`);
      ids.add(f?.id);
      if (typeof f?.src !== "string" || !/\.(svg|png|jpe?g|webp)$/i.test(f.src)) err(`speakers.faces[${i}]: src debe ser una imagen (.svg, .png, .jpg, .jpeg o .webp).`);
    });
  }
  const cb = sp.counterbalancing;
  if (!isObj(cb)) { err("Falta speakers.counterbalancing."); return; }
  if (!COUNTERBALANCING_METHODS.includes(cb.method)) err(`speakers.counterbalancing.method debe ser uno de ${COUNTERBALANCING_METHODS.join(", ")}.`);
  if (cb.source !== "participant_number") err('speakers.counterbalancing.source solo admite "participant_number" en esta versión.');
  let re = null;
  try { re = new RegExp(cb.number_pattern); } catch { err("speakers.counterbalancing.number_pattern no es una expresión regular válida."); }
  if (re && !/\((?!\?)/.test(cb.number_pattern)) err("speakers.counterbalancing.number_pattern necesita un grupo de captura con las cifras del número, p. ej. ^P(\\d{2})$.");
  const orders = cb.block_row_orders;
  if (!Array.isArray(orders) || orders.length === 0) err("speakers.counterbalancing.block_row_orders debe listar al menos un orden de filas.");
  else orders.forEach((o, i) => {
    const ok = Array.isArray(o) && o.length === 4 && o.every(Number.isInteger) && [...o].sort((a, b) => a - b).join(",") === "1,2,3,4";
    if (!ok) err(`speakers.counterbalancing.block_row_orders[${i}] debe ser una ordenación de 1, 2, 3 y 4.`);
  });
}
