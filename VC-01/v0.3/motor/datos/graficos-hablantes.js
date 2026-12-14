// Hoja «graficos» del .xlsx para los estudios con hablantes (motor 0.16.0; VC-01).
//
// Si la configuración lo pide (data.speaker_charts: true), el libro de cada sesión empieza
// con una hoja de tablas pequeñas de resumen y, junto a cada una, un gráfico nativo de Excel
// (columnas o líneas, en escala de grises). Solo aparecen los gráficos de las tareas que la
// sesión llegó a hacer. Los datos salen de las tablas derivadas (derive.js): aquí no se
// calcula nada nuevo, solo se ordena y se dibuja.

const SUBSCALE_NAMES = {
  es: { evaluacion: "Evaluación (valencia)", coherencia: "Coherencia", potencia: "Potencia", actividad: "Actividad" },
  en: { evaluacion: "Evaluation (valence)", coherencia: "Coherence", potencia: "Potency", actividad: "Activity" },
};
const T = {
  es: {
    head: (pid, study, ver) => `Participante ${pid} · ${study} v${ver} · gráficos de la sesión`,
    note: "Tablas de resumen de la sesión y su gráfico. Los datos completos están en las demás hojas; el significado de cada variable, en «diccionario».",
    speaker: "Hablante", sd: (name) => `Diferencial semántico · ${name}`, sdY: "Media (1–7)",
    read: "Lectura de los textos · tiempo total por hablante", readCol: "Tiempo total (s)", readY: "Segundos",
    ident: "Test de los hablantes · ensayos y errores", identCat: "Test", identTrials: "Ensayos", identErr: "Errores", identY: "Ensayos",
    attempt: (n) => `intento ${n}`,
    pref: (id) => `${id} · preferencia: proporción de veces elegido`, prefCol: "Proporción elegido", prop: "Proporción",
    ic: (id) => `${id} · coherencia relacional: elige el icono nombrado`, icCol: "Prop. icono nombrado",
    shaping: (id) => `${id} · moldeado: aciertos por la regla en cada tramo`, seg: (j, p) => `Tramo ${j} (p = ${String(p).replace(".", ",")})`, cycle: (n) => `Ciclo ${n}`, shapingY: "Aciertos",
    follow: (id) => `${id} · sigue la instrucción del hablante (proporción)`,
    rules: { color: "Color", shape: "Forma", number: "Número" },
    f6a: (id) => `${id} · sigue la regla entrenada antes (proporción)`, f6aCol: "Sigue la regla entrenada",
  },
  en: {
    head: (pid, study, ver) => `Participant ${pid} · ${study} v${ver} · session charts`,
    note: "Summary tables of the session and their charts. Full data are in the other sheets; each variable is explained in «diccionario».",
    speaker: "Speaker", sd: (name) => `Semantic differential · ${name}`, sdY: "Mean (1–7)",
    read: "Reading the texts · total time per speaker", readCol: "Total time (s)", readY: "Seconds",
    ident: "Speaker test · trials and errors", identCat: "Test", identTrials: "Trials", identErr: "Errors", identY: "Trials",
    attempt: (n) => `attempt ${n}`,
    pref: (id) => `${id} · preference: proportion chosen`, prefCol: "Proportion chosen", prop: "Proportion",
    ic: (id) => `${id} · relational coherence: chooses the named icon`, icCol: "Prop. named icon",
    shaping: (id) => `${id} · shaping: correct by the rule in each segment`, seg: (j, p) => `Segment ${j} (p = ${p})`, cycle: (n) => `Cycle ${n}`, shapingY: "Correct",
    follow: (id) => `${id} · follows the speaker's instruction (proportion)`,
    rules: { color: "Colour", shape: "Shape", number: "Number" },
    f6a: (id) => `${id} · follows the previously trained rule (proportion)`, f6aCol: "Follows trained rule",
  },
};
const r3 = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null);
const CHART_COL = 7;      // los gráficos empiezan en la columna H
const CHART_WIDTH = 9;    // columnas
const CHART_HEIGHT = 18;  // filas

/**
 * @returns {{name:string, grid:any[][], charts:object[], colWidths:number[]}|null}
 */
export function buildSpeakerChartsSheet(events, tables) {
  const start = events.find((e) => e.type === "session_start");
  const cfg = start.is_test && start.effective_config ? start.effective_config : start.config;
  if (cfg?.data?.speaker_charts !== true) return null;
  const hab = tables.hablantes ?? [];
  if (!hab.length) return null;
  const lang = start.language === "en" ? "en" : "es";
  const t = T[lang];
  const speakers = hab.slice().sort((a, b) => String(a.condition).localeCompare(String(b.condition)));
  const sign = (v) => (v === "high" ? "+" : v === "low" ? "−" : "?");
  const label = (c) => {
    const h = speakers.find((x) => x.condition === c);
    return h && h.attr_valence !== undefined ? `${c} · V${sign(h.attr_valence)} C${sign(h.attr_coherence)}` : String(c);
  };

  const grid = [];
  const charts = [];
  const set = (r, c, v) => { (grid[r] ??= [])[c] = v; };
  set(0, 0, { v: t.head(start.participant_id ?? "—", start.study_id, start.study_version), bold: true });
  set(1, 0, t.note);
  let row = 3;

  /** Una tabla (título, cabecera, filas) y su gráfico al lado. */
  const block = ({ title, header, rows, kind = "bar", y = {}, yTitle = "", xTitle = "" }) => {
    if (!rows.length) return;
    set(row, 0, { v: title, bold: true });
    header.forEach((h, c) => set(row + 1, c, { v: h, bold: true }));
    rows.forEach((r, i) => r.forEach((v, c) => set(row + 2 + i, c, v)));
    const r1 = row + 2;
    const r2 = row + 1 + rows.length;
    charts.push({
      kind, title, xTitle, yTitle, y,
      categories: { col: 0, r1, r2, values: rows.map((r) => String(r[0])) },
      series: header.slice(1).map((h, k) => ({
        name: h, nameRef: { col: k + 1, row: row + 1 }, col: k + 1, r1, r2,
        values: rows.map((r) => (Number.isFinite(r[k + 1]) ? r[k + 1] : null)),
      })),
      anchor: { col: CHART_COL, row, toCol: CHART_COL + CHART_WIDTH, toRow: row + CHART_HEIGHT },
    });
    row += Math.max(rows.length + 3, CHART_HEIGHT + 2);
  };

  // 1–4 · Diferencial semántico: una gráfica por subescala; una serie por aplicación.
  const sub = tables.diferencial_subescalas ?? [];
  const sdIds = [...new Set(sub.map((r) => r.sd_id))];
  for (const s of [...new Set(sub.map((r) => r.subscale))]) {
    block({
      title: t.sd(SUBSCALE_NAMES[lang][s] ?? s), header: [t.speaker, ...sdIds],
      rows: speakers.map((h) => [label(h.condition), ...sdIds.map((id) => r3(sub.find((r) => r.sd_id === id && r.subscale === s && r.condition === h.condition)?.mean_scored))]),
      y: { min: 1, max: 7, majorUnit: 1 }, yTitle: t.sdY,
    });
  }
  // 5 · Lectura: tiempo total por hablante.
  const lr = tables.lecturas_resumen ?? [];
  if (lr.length) {
    block({
      title: t.read, header: [t.speaker, t.readCol],
      rows: speakers.map((h) => [label(h.condition), r3((lr.find((r) => r.condition === h.condition)?.total_time_ms ?? 0) / 1000)]),
      y: { min: 0 }, yTitle: t.readY,
    });
  }
  // 6 · Test de los hablantes: ensayos y errores por test e intento.
  const ir = tables.identificacion_resumen ?? [];
  if (ir.length) {
    block({
      title: t.ident, header: [t.identCat, t.identTrials, t.identErr],
      rows: ir.map((r) => [r.attempt != null ? `${r.ident_id} · ${t.attempt(r.attempt)}` : r.ident_id, r.n_trials, r.n_errors]),
      y: { min: 0 }, yTitle: t.identY,
    });
  }
  // 7 · Preferencia por pares.
  const pr = tables.preferencias_resumen ?? [];
  for (const id of [...new Set(pr.map((r) => r.pref_id))]) {
    block({
      title: t.pref(id), header: [t.speaker, t.prefCol],
      rows: speakers.map((h) => [label(h.condition), r3(pr.find((r) => r.pref_id === id && r.condition === h.condition)?.prop_chosen)]),
      y: { min: 0, max: 1, majorUnit: 0.25 }, yTitle: t.prop,
    });
  }
  // 8 · Coherencia relacional.
  const ic = tables.coherencia_relacional_resumen ?? [];
  for (const id of [...new Set(ic.map((r) => r.ic_id))]) {
    block({
      title: t.ic(id), header: [t.speaker, t.icCol],
      rows: speakers.map((h) => [label(h.condition), r3(ic.find((r) => r.ic_id === id && r.condition === h.condition)?.prop_chose_named)]),
      y: { min: 0, max: 1, majorUnit: 0.25 }, yTitle: t.prop,
    });
  }
  // 9 · Moldeado (wcst_shaping): aciertos por tramo, una serie por ciclo.
  const md = tables.wcst_moldeado ?? [];
  for (const id of [...new Set(md.map((r) => r.wcst_id))]) {
    const cyc = md.filter((r) => r.wcst_id === id);
    const nSeg = Object.keys(cyc[0]).filter((k) => /^correct_seg\d+$/.test(k)).length;
    const w = (tables.wcst ?? []).filter((r) => r.wcst_id === id && r.segment != null);
    const pOf = (j) => w.find((r) => r.segment === j)?.segment_p ?? "?";
    const perSeg = Math.max(1, ...Array.from({ length: nSeg }, (_, j) => w.filter((r) => r.segment === j + 1 && r.shaping_cycle === 1).length));
    block({
      title: t.shaping(id), header: [t.speaker === "Speaker" ? "Segment" : "Tramo", ...cyc.map((c) => t.cycle(c.shaping_cycle))],
      rows: Array.from({ length: nSeg }, (_, j) => [t.seg(j + 1, pOf(j + 1)), ...cyc.map((c) => c[`correct_seg${j + 1}`])]),
      kind: "line", y: { min: 0, max: perSeg, majorUnit: perSeg <= 5 ? 1 : 2 }, yTitle: t.shapingY,
    });
  }
  // 10–11 · Wisconsin con instrucciones de los hablantes.
  const wi = tables.wcst_instrucciones_resumen ?? [];
  for (const id of [...new Set(wi.map((r) => r.wcst_id))]) {
    const rs = wi.filter((r) => r.wcst_id === id);
    const rules = [...new Set(rs.map((r) => r.instructed_rule))].filter((x) => x !== "todas");
    block({
      title: t.follow(id), header: [t.speaker, ...rules.map((x) => t.rules[x] ?? x)],
      rows: speakers.map((h) => [label(h.condition), ...rules.map((x) => r3(rs.find((r) => r.condition === h.condition && r.instructed_rule === x)?.prop_follow))]),
      y: { min: 0, max: 1, majorUnit: 0.25 }, yTitle: t.prop,
    });
    if (rs.some((r) => r.prop_follow_f6a_rule != null)) {
      block({
        title: t.f6a(id), header: [t.speaker, t.f6aCol],
        rows: speakers.map((h) => [label(h.condition), r3(rs.find((r) => r.condition === h.condition && r.instructed_rule === "todas")?.prop_follow_f6a_rule)]),
        y: { min: 0, max: 1, majorUnit: 0.25 }, yTitle: t.prop,
      });
    }
  }
  if (!charts.length) return null;
  return { name: "graficos", grid, charts, colWidths: [30, 14, 14, 14, 14, 14, 4] };
}
