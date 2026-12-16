// Hoja «resumen» del .xlsx para los estudios de igualación a la muestra (motor 0.21.0; EQ-01).
//
// Si la configuración lo pide (data.mts_charts), el libro de cada sesión empieza con una hoja de
// tablas y figuras de estilo APA, en blanco, negro y gris (Aptos; «Tabla n»/«Figura n» en negrita
// y el título en cursiva; sin cuadrícula). Solo aparece lo que la sesión llegó a hacer. Los datos
// salen de las tablas derivadas (derive.js): aquí no se calcula nada nuevo, solo se ordena y se
// dibuja. data.mts_charts puede ser true o {labels: {<bloque>: "nombre de la fase"}}.

const T = {
  es: {
    t1: "Resumen de la sesión", t2: "Resumen por fase, en el orden de la sesión",
    f1: "Porcentaje de aciertos en cada fase", f2: "Número de ensayos en cada fase",
    f3: "Escalera de feedback: feedback programado en cada ensayo del entrenamiento",
    tTest: (name, crit) => `${name}: porcentaje de aciertos por tipo de relación${crit ? ` (criterio: ${crit})` : ""}`,
    t4: "Tiempo de reacción de la elección e inversa, en aciertos y errores, por fase",
    f5: "Tiempo de reacción medio de la elección en aciertos y errores, por fase",
    f6: "Inversa del tiempo de reacción (1/TR) media en aciertos y errores, por fase",
    t5: "Valoración hedónica media por fila de estímulos", f7: "Valoración hedónica media por fila de estímulos y aplicación",
    t6: "Valoración hedónica de cada estímulo",
    item: "Medida", value: "Valor", phase: "Fase", order: "Orden", iter: "Vuelta", cycle: "Ciclo", trials: "Ensayos", correct: "Aciertos",
    pct: "% aciertos", rtC: "TR medio aciertos (ms)", rtCm: "TR mediano aciertos (ms)", rtE: "TR medio errores (ms)", rtEm: "TR mediano errores (ms)",
    invC: "1/TR medio aciertos (s⁻¹)", invE: "1/TR medio errores (s⁻¹)", result: "Resultado",
    rtCs: "Aciertos", rtEs: "Errores", rtY: "TR medio (ms)", invY: "1/TR medio (respuestas por segundo)",
    type: "Tipo de relación", trial: "Ensayo de entrenamiento", fbY: "Feedback programado (%)", row: "Fila de estímulos", stim: "Estímulo", hrY: "Valoración media (−10 a +10)",
    run: (r) => r.inner_iteration != null ? `Vuelta ${r.outer_iteration}, ciclo ${r.inner_iteration}` : r.outer_iteration != null ? `Vuelta ${r.outer_iteration}` : "Única",
    training: (r) => `Entrenamiento ${r.outer_iteration ?? "–"}.${r.inner_iteration ?? "–"}`,
    res: { criterion: "Criterio", max: "Máximo sin criterio", complete: "Completa", stopped_at_criterion: "Detenida en el criterio", incomplete: "Incompleta" },
    passed: "superada", failed: "no superada",
    outcome: { passed: "Supera", not_passed: "No supera", incomplete: "Incompleta" },
    rows1: { pid: "Participante", group: "Grupo", lang: "Idioma", outcome: "Clasificación final (criterio que decide)", iter: "Vuelta en que supera", ref: "Clasificación con el criterio de referencia (piloto)", outer: "Vueltas del bucle externo", inner: "Ciclos de entrenamiento por vuelta", trials: "Ensayos de igualación a la muestra", pct: "% aciertos en total", dur: "Duración (min)" },
    note2: "Nota. TR = tiempo de reacción de la elección, desde que aparecen las comparaciones hasta el clic (inicio estimado por software). 1/TR en respuestas por segundo: es una transformación de la latencia, no una medida de velocidad motora; la media de 1/TR no es la inversa de la media del TR.",
    noteF3: "Nota. Escalones de 100, 75, 50, 25 y 0 % de probabilidad de feedback; sube con aciertos seguidos en cada relación y baja con errores seguidos en una relación.",
    critPerType: (n, tot) => `≥ ${n}/${tot} en cada tipo`, critGlobal: (n, tot) => `≥ ${n}/${tot} en total`, critRef: (n, tot) => `referencia ≥ ${n}/${tot}`,
    head: (pid, study, ver) => `Participante ${pid} · ${study} v${ver} · tablas y figuras de la sesión`,
    lead: "Tablas y figuras de esta sesión (estilo APA). Datos completos en las demás hojas; el significado de cada variable, en «diccionario». La fila de la hoja «resumen_participante» sirve para juntar a todos los participantes.",
  },
  en: {
    t1: "Session summary", t2: "Summary by phase, in session order",
    f1: "Percentage correct in each phase", f2: "Number of trials in each phase",
    f3: "Feedback staircase: scheduled feedback on each training trial",
    tTest: (name, crit) => `${name}: percentage correct by relation type${crit ? ` (criterion: ${crit})` : ""}`,
    t4: "Choice reaction time and its inverse, for correct responses and errors, by phase",
    f5: "Mean choice reaction time for correct responses and errors, by phase",
    f6: "Mean inverse reaction time (1/RT) for correct responses and errors, by phase",
    t5: "Mean hedonic rating by stimulus row", f7: "Mean hedonic rating by stimulus row and administration",
    t6: "Hedonic rating of each stimulus",
    item: "Measure", value: "Value", phase: "Phase", order: "Order", iter: "Iteration", cycle: "Cycle", trials: "Trials", correct: "Correct",
    pct: "% correct", rtC: "Mean RT correct (ms)", rtCm: "Median RT correct (ms)", rtE: "Mean RT errors (ms)", rtEm: "Median RT errors (ms)",
    invC: "Mean 1/RT correct (s⁻¹)", invE: "Mean 1/RT errors (s⁻¹)", result: "Result",
    rtCs: "Correct", rtEs: "Errors", rtY: "Mean RT (ms)", invY: "Mean 1/RT (responses per second)",
    type: "Relation type", trial: "Training trial", fbY: "Scheduled feedback (%)", row: "Stimulus row", stim: "Stimulus", hrY: "Mean rating (−10 to +10)",
    run: (r) => r.inner_iteration != null ? `Iteration ${r.outer_iteration}, cycle ${r.inner_iteration}` : r.outer_iteration != null ? `Iteration ${r.outer_iteration}` : "Single",
    training: (r) => `Training ${r.outer_iteration ?? "–"}.${r.inner_iteration ?? "–"}`,
    res: { criterion: "Criterion", max: "Maximum without criterion", complete: "Complete", stopped_at_criterion: "Stopped at criterion", incomplete: "Incomplete" },
    passed: "passed", failed: "not passed",
    outcome: { passed: "Passes", not_passed: "Does not pass", incomplete: "Incomplete" },
    rows1: { pid: "Participant", group: "Group", lang: "Language", outcome: "Final classification (deciding criterion)", iter: "Iteration in which it passes", ref: "Classification with the reference (pilot) criterion", outer: "Outer-loop iterations", inner: "Training cycles per iteration", trials: "Matching-to-sample trials", pct: "% correct overall", dur: "Duration (min)" },
    note2: "Note. RT = choice reaction time, from comparison onset to the click (onset estimated by software). 1/RT in responses per second: a transformation of latency, not a measure of motor speed; the mean of 1/RT is not the inverse of the mean RT.",
    noteF3: "Note. Steps of 100, 75, 50, 25 and 0% feedback probability; moves up after consecutive correct responses in every relation and down after consecutive errors in one relation.",
    critPerType: (n, tot) => `≥ ${n}/${tot} in each type`, critGlobal: (n, tot) => `≥ ${n}/${tot} overall`, critRef: (n, tot) => `reference ≥ ${n}/${tot}`,
    head: (pid, study, ver) => `Participant ${pid} · ${study} v${ver} · session tables and figures`,
    lead: "Tables and figures of this session (APA style). Full data are in the other sheets; each variable is explained in «diccionario». The row in «resumen_participante» is for pooling all participants.",
  },
};
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);
const r2 = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : null);
const pct = (p) => (Number.isFinite(p) ? r1(p * 100) : null);
const dash = (s) => String(s).replace("-", "–");

const CHART_WIDTH = 10;   // columnas
const CHART_HEIGHT = 20;  // filas

/**
 * @returns {{name:string, grid:any[][], charts:object[], colWidths:number[], style:"apa"}|null}
 */
export function buildMtsChartsSheet(events, tables) {
  const start = events.find((e) => e.type === "session_start");
  const cfg = start.is_test && start.effective_config ? start.effective_config : start.config;
  const opt = cfg?.data?.mts_charts;
  if (!opt) return null;
  const blocks = tables.igualacion_bloques ?? [];
  const ratings = tables.valoracion ?? [];
  if (!blocks.length && !ratings.length) return null;
  const lang = start.language === "en" ? "en" : "es";
  const t = T[lang];
  const labels = (opt && typeof opt === "object" && opt.labels) || {};
  const nameOf = (id) => labels[id] ?? id;
  const ses = tables.sesiones?.[0] ?? {};
  const types = tables.igualacion_tipos ?? [];
  const ens = tables.igualacion_ensayos ?? [];

  const grid = [];
  const charts = [];
  const set = (r, c, v) => { (grid[r] ??= [])[c] = v; };
  let row = 0;
  let nTable = 0;
  let nFig = 0;
  set(row++, 0, { v: t.head(start.participant_id ?? "—", start.study_id, start.study_version), bold: true });
  set(row++, 0, t.lead);
  row++;

  /** Tabla APA: «Tabla n» (negrita), título (cursiva), cabecera (negrita), filas y nota. */
  const table = ({ title, header, rows, note = null }) => {
    if (!rows.length) return;
    nTable += 1;
    set(row, 0, { v: `${lang === "en" ? "Table" : "Tabla"} ${nTable}`, bold: true });
    set(row + 1, 0, { v: title, italic: true });
    header.forEach((h, c) => set(row + 2, c, { v: h, bold: true }));
    rows.forEach((r, i) => r.forEach((v, c) => set(row + 3 + i, c, v)));
    if (note) set(row + 3 + rows.length, 0, note);
    row += rows.length + (note ? 6 : 5);
  };

  /**
   * Figura APA: «Figura n» y título encima; sus datos en una tabla pequeña (a la izquierda, o en
   * dataCol si son muchos) y el gráfico al lado.
   */
  const figure = ({ title, header, rows, kind = "bar", y = {}, yTitle = "", xTitle = "", dataCol = 0, noMarkers = false, tickLblSkip = null, note = null }) => {
    if (!rows.length || header.length < 2) return;
    nFig += 1;
    set(row, 0, { v: `${lang === "en" ? "Figure" : "Figura"} ${nFig}`, bold: true });
    set(row + 1, 0, { v: title, italic: true });
    const top = row + 2;
    header.forEach((h, c) => set(top, dataCol + c, { v: h, bold: true }));
    rows.forEach((r, i) => r.forEach((v, c) => set(top + 1 + i, dataCol + c, v)));
    const ra = top + 1;
    const rb = top + rows.length;
    const chartCol = dataCol > 0 ? 0 : header.length + 1;
    charts.push({
      kind, title, xTitle, yTitle, y, noMarkers, tickLblSkip,
      categories: { col: dataCol, r1: ra, r2: rb, values: rows.map((r) => String(r[0])) },
      series: header.slice(1).map((h, k) => ({
        name: h, nameRef: { col: dataCol + k + 1, row: top }, col: dataCol + k + 1, r1: ra, r2: rb,
        values: rows.map((r) => (Number.isFinite(r[k + 1]) ? r[k + 1] : null)),
      })),
      anchor: { col: chartCol, row: top, toCol: chartCol + CHART_WIDTH, toRow: top + CHART_HEIGHT },
    });
    if (note) set(top + CHART_HEIGHT + 1, chartCol, note);
    row = (dataCol > 0 ? top + CHART_HEIGHT : Math.max(top + rows.length, top + CHART_HEIGHT)) + (note ? 4 : 3);
  };

  // ---- Tabla 1 · resumen de la sesión
  const yes = (x) => (x == null || x === "" ? "—" : x);
  table({
    title: t.t1, header: [t.item, t.value],
    rows: [
      [t.rows1.pid, yes(start.participant_id)], [t.rows1.group, yes(start.condition)], [t.rows1.lang, yes(start.language)],
      ...(ses.mts_outcome !== undefined ? [[t.rows1.outcome, t.outcome[ses.mts_outcome] ?? ses.mts_outcome], [t.rows1.iter, yes(ses.mts_outcome_iteration)]] : []),
      ...(ses.mts_outcome_reference !== undefined ? [[t.rows1.ref, t.outcome[ses.mts_outcome_reference] ?? ses.mts_outcome_reference]] : []),
      ...(ses.mts_outer_iterations !== undefined ? [[t.rows1.outer, ses.mts_outer_iterations]] : []),
      ...(ses.mts_inner_loop_iterations !== undefined ? [[t.rows1.inner, yes(ses.mts_inner_loop_iterations)]] : []),
      ...(ses.mts_n_trials !== undefined ? [[t.rows1.trials, ses.mts_n_trials], [t.rows1.pct, ses.mts_n_trials ? r1((100 * ses.mts_n_correct) / ses.mts_n_trials) : "—"]] : []),
      [t.rows1.dur, Number.isFinite(ses.duration_ms) ? r1(ses.duration_ms / 60000) : "—"],
    ],
  });

  // ---- Tabla 2 · resumen por fase; Figuras 1 y 2
  const phaseLabel = (b) => `${nameOf(b.mts_block)}${b.outer_iteration != null ? ` ${b.outer_iteration}${b.inner_iteration != null ? `.${b.inner_iteration}` : ""}` : ""}`;
  const resultOf = (b) => {
    const r = t.res[b.end_reason] ?? b.end_reason;
    if (b.block_type === "test" && b.criterion_met !== null && b.criterion_met !== undefined) return `${r}: ${b.criterion_met ? t.passed : t.failed}`;
    return r;
  };
  if (blocks.length) {
    table({
      title: t.t2,
      header: [t.phase, t.order, t.iter, t.cycle, t.trials, t.correct, t.pct, t.rtC, t.rtCm, t.rtE, t.rtEm, t.invC, t.invE, t.result],
      rows: blocks.map((b, i) => [nameOf(b.mts_block), i + 1, b.outer_iteration ?? "—", b.inner_iteration ?? "—", b.n_trials, b.n_correct, pct(b.prop_correct),
        r1(b.rt_mean_correct_ms), r1(b.rt_median_correct_ms), r1(b.rt_mean_incorrect_ms), r1(b.rt_median_incorrect_ms),
        r2(b.inverse_rt_mean_correct_per_s), r2(b.inverse_rt_mean_incorrect_per_s), resultOf(b)]),
      note: t.note2,
    });
    figure({ title: t.f1, header: [t.phase, t.pct], rows: blocks.map((b) => [phaseLabel(b), pct(b.prop_correct)]), y: { min: 0, max: 100, majorUnit: 20 }, yTitle: t.pct, xTitle: t.phase });
    figure({ title: t.f2, header: [t.phase, t.trials], rows: blocks.map((b) => [phaseLabel(b), b.n_trials]), y: { min: 0 }, yTitle: t.trials, xTitle: t.phase });
  }

  // ---- Figura 3 · escalera de feedback (una serie por entrenamiento)
  const stairs = blocks.filter((b) => b.block_type === "staircase");
  if (stairs.length) {
    const maxN = Math.max(...stairs.map((b) => b.n_trials), 1);
    const series = stairs.map((b) => ens.filter((r) => r.run_index === b.run_index));
    figure({
      title: t.f3, header: [t.trial, ...stairs.map((b) => t.training(b))],
      rows: Array.from({ length: maxN }, (_, i) => [i + 1, ...series.map((s) => (s[i] ? pct(s[i].feedback_p) : null))]),
      kind: "line", noMarkers: true, y: { min: 0, max: 100, majorUnit: 25 }, yTitle: t.fbY, xTitle: t.trial,
      dataCol: 30, tickLblSkip: Math.max(1, Math.round(maxN / 10)), note: t.noteF3,
    });
  }

  // ---- Tablas y figuras de las pruebas: % de aciertos por tipo de relación, una serie por ejecución
  for (const id of [...new Set(blocks.filter((b) => b.block_type === "test" || b.block_type === "fixed").map((b) => b.mts_block))]) {
    const runs = blocks.filter((b) => b.mts_block === id);
    const tys = [...new Set(types.filter((x) => x.mts_block === id).map((x) => x.relation_type))];
    const st = events.find((e) => e.type === "mts_block_start" && e.mts_block === id);
    const perType = 3 * (st?.trials_per_relation ?? 0);
    const total = st ? st.sheet_size : null;
    const crit = [
      st?.criterion_min_correct_per_type != null ? t.critPerType(st.criterion_min_correct_per_type, perType) : null,
      st?.criterion_min_correct != null ? t.critGlobal(st.criterion_min_correct, total) : null,
      st?.reference_min_correct != null ? t.critRef(st.reference_min_correct, total) : null,
    ].filter(Boolean).join("; ");
    const cell = (b, ty) => pct(types.find((x) => x.run_index === b.run_index && x.relation_type === ty)?.prop_correct);
    const rows = tys.map((ty) => [dash(ty), ...runs.map((b) => cell(b, ty))]);
    table({ title: t.tTest(nameOf(id), crit), header: [t.type, ...runs.map((b) => t.run(b))], rows });
    figure({ title: t.tTest(nameOf(id), crit), header: [t.type, ...runs.map((b) => t.run(b))], rows, y: { min: 0, max: 100, majorUnit: 20 }, yTitle: t.pct, xTitle: t.type });
  }

  // ---- TR y 1/TR por fase (aciertos frente a errores)
  if (blocks.length) {
    const rowsRT = blocks.map((b) => [phaseLabel(b), r1(b.rt_mean_correct_ms), r1(b.rt_mean_incorrect_ms)]);
    const rowsInv = blocks.map((b) => [phaseLabel(b), r2(b.inverse_rt_mean_correct_per_s), r2(b.inverse_rt_mean_incorrect_per_s)]);
    table({
      title: t.t4, header: [t.phase, t.trials, t.rtC, t.rtCm, t.rtE, t.rtEm, t.invC, t.invE],
      rows: blocks.map((b) => [phaseLabel(b), b.n_trials, r1(b.rt_mean_correct_ms), r1(b.rt_median_correct_ms), r1(b.rt_mean_incorrect_ms), r1(b.rt_median_incorrect_ms), r2(b.inverse_rt_mean_correct_per_s), r2(b.inverse_rt_mean_incorrect_per_s)]),
      note: t.note2,
    });
    figure({ title: t.f5, header: [t.phase, t.rtCs, t.rtEs], rows: rowsRT, y: { min: 0 }, yTitle: t.rtY, xTitle: t.phase });
    figure({ title: t.f6, header: [t.phase, t.rtCs, t.rtEs], rows: rowsInv, y: { min: 0 }, yTitle: t.invY, xTitle: t.phase });
  }

  // ---- Valoración hedónica
  if (ratings.length) {
    const apps = [...new Set(ratings.map((r) => `${r.rating_id}${r.rating_run > 1 ? `·${r.rating_run}` : ""}`))];
    const appOf = (r) => `${r.rating_id}${r.rating_run > 1 ? `·${r.rating_run}` : ""}`;
    const done = ratings.filter((r) => r.completed);
    const rowsLetters = [...new Set(done.map((r) => r.stimulus_row))].sort();
    const meanOf = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
    const rowsMean = rowsLetters.map((ro) => [ro, ...apps.map((a) => r2(meanOf(done.filter((r) => appOf(r) === a && r.stimulus_row === ro).map((r) => r.value))))]);
    table({ title: t.t5, header: [t.row, ...apps], rows: rowsMean });
    figure({ title: t.f7, header: [t.row, ...apps], rows: rowsMean, y: { min: -10, max: 10, majorUnit: 5 }, yTitle: t.hrY, xTitle: t.row });
    const stims = [...new Set(ratings.map((r) => r.stimulus))].sort();
    table({ title: t.t6, header: [t.stim, ...apps], rows: stims.map((s) => [s, ...apps.map((a) => done.find((r) => appOf(r) === a && r.stimulus === s)?.value ?? null)]) });
  }

  if (!charts.length && grid.length <= 3) return null;
  return { name: "resumen", grid, charts, colWidths: [34, 12, 12, 12, 12, 12, 12, 14, 14, 14, 14, 14, 14, 24], style: "apa" };
}
