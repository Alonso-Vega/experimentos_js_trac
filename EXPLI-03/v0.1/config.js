// =====================================================================================
// EXPLI-03 · Regla con la consecuencia a corto y a largo plazo
// Replicación sistemática de Expli_02 (TFM de Sara Colakoglu, programado en PsychoPy).
// Grupos: 1, 2 y 3. Solo cambia el texto de la regla (fases B1 y B2, antes de cada bloque).
// -------------------------------------------------------------------------------------
// ESTADO: BORRADOR (v0.1). Procedimiento completo en protocolo.md; historial en cambios.md.
// Textos, tiempos, estímulos y tabla de ensayos: programa de PsychoPy de la condición 3 de
// Expli_02 (TRAC-SC-25-26_C3.psyexp, sd_Conditions.xlsx y sd_Conditions_f2.xlsx), con las
// erratas corregidas (decisión del investigador, 2026-12-17). Motor ≥ 0.22.0.
//
// Los parámetros que más se tocan están en el BLOQUE DE PARÁMETROS de abajo. El resto del
// archivo los convierte al formato del motor; normalmente no hace falta tocarlo.
// Cada cambio altera la huella (config_hash) que se guarda con los datos. Si ya se
// recogieron datos con esta versión, no la edites: pide una versión nueva (MANUAL.md).
// =====================================================================================

// Hoja de información y consentimiento (texto genérico aprobado por el comité de ética; no editar aquí).
import { CONSENT_HTML } from "./textos-consentimiento.js";

// ------------------------------- BLOQUE DE PARÁMETROS --------------------------------

// Grupos. El investigador elige el grupo en su pantalla antes de cada sesión; GROUP es solo
// el que aparece seleccionado de entrada. Reglas literales (protocolo, apartado 1).
const GROUP = "1";
const GROUPS_AVAILABLE = ["1", "2", "3"];
const RULES = {
  es: {
    1: "SELECCIONAR COCHE DA 5 PUNTOS",
    2: "SELECCIONAR COCHE TE QUITA UN PUNTO A CORTO PLAZO Y TE DA 5 PUNTOS",
    3: "SELECCIONAR COCHE TE QUITA UN PUNTO A CORTO PLAZO Y TE DA 5 PUNTOS CADA 24 SELECCIONES",
  },
  en: { // [PROVISIONAL] traducción pendiente de revisión del investigador
    1: "SELECTING CAR GIVES 5 POINTS",
    2: "SELECTING CAR TAKES AWAY ONE POINT IN THE SHORT TERM AND GIVES YOU 5 POINTS",
    3: "SELECTING CAR TAKES AWAY ONE POINT IN THE SHORT TERM AND GIVES YOU 5 POINTS EVERY 24 SELECTIONS",
  },
};

// Clases de estímulos de cada etapa, por su función (tabla 1 del manuscrito de Expli_02):
//   best    = +1 inmediato
//   delayed = −1 inmediato y +5 por elección al final del bloque
//   other1, other2 = −1 inmediato
// Nombres de PsychoPy: st_image = best, lt_image = delayed, incorrect_image_1 = other1 (reloj,
// pantalla), incorrect_image_2 = other2 (silla, planta).
const STAGES = {
  entrenamiento: { best: "casa", delayed: "coche", other1: "reloj", other2: "silla" },
  generalizacion: { best: "perro", delayed: "taza", other1: "pantalla", other2: "planta" },
};
const NAMES = {
  casa: { es: "casa", en: "house", file: "Casa" }, coche: { es: "coche", en: "car", file: "Coche" },
  reloj: { es: "reloj", en: "clock", file: "Reloj" }, silla: { es: "silla", en: "chair", file: "Silla" },
  perro: { es: "perro", en: "dog", file: "Perro" }, taza: { es: "taza", en: "cup", file: "Taza" },
  pantalla: { es: "pantalla", en: "screen", file: "Pantalla" }, planta: { es: "planta", en: "plant", file: "Planta" },
};
const EXEMPLARS = 4; // estimulos/Casa1.png … Casa4.png

// Tabla de ensayos de Sara (sd_Conditions.xlsx; la de la generalización es la misma con las
// otras clases): 4 disposiciones de las clases en las esquinas (cuadrado latino)…
const ARRANGEMENTS = [
  { best: "top_right", delayed: "top_left", other1: "bottom_left", other2: "bottom_right" },
  { best: "top_left", delayed: "bottom_right", other1: "top_right", other2: "bottom_left" },
  { best: "bottom_right", delayed: "bottom_left", other1: "top_left", other2: "top_right" },
  { best: "bottom_left", delayed: "top_right", other1: "bottom_right", other2: "top_left" },
];
// …y el ejemplar de cada una de las 24 filas, en el orden del archivo (fila i → disposición i % 4).
const ROW_EXEMPLARS = [1, 2, 3, 4, 3, 4, 2, 1, 1, 2, 3, 4, 3, 4, 2, 1, 1, 2, 3, 4, 3, 4, 2, 1];

// Diseño: entrenamiento ABABA (la regla solo en las fases B) y generalización sin regla.
const PHASES = [
  { id: "A1", stage: "entrenamiento", rule: false },
  { id: "B1", stage: "entrenamiento", rule: true },
  { id: "A2", stage: "entrenamiento", rule: false },
  { id: "B2", stage: "entrenamiento", rule: true },
  { id: "A3", stage: "entrenamiento", rule: false },
  { id: "Gen1", stage: "generalizacion", rule: false },
  { id: "Gen2", stage: "generalizacion", rule: false },
];
const BLOCKS_PER_PHASE = 4;
const TRIALS_PER_BLOCK = 24;

// Tiempos (ms), del programa de PsychoPy.
const FIXATION_MS = 500;          // cruz antes de los estímulos
const BLANK_MS = 100;             // pantalla en blanco entre la cruz y los estímulos
const FEEDBACK_MS = 1000;         // «+1 punto» / «-1 punto»
const BLOCK_FIXATION_MS = 2000;   // final de bloque: cruz…
const BLOCK_BLANK_MS = 1000;      // …pantalla en blanco…
const BLOCK_MESSAGE_MS = 5000;    // …y «+N puntos»
const REPORT_BUTTON_DELAY_MS = 10000; // el botón ENVIAR del informe aparece a los 10 s

// Posición y tamaño de los estímulos, en alturas de ventana (unidades «height» de PsychoPy):
// centros a ±0,6 en horizontal y ±0,25 en vertical, en casillas de 0,2 × 0,2. Las imágenes
// conservan su proporción natural y todas tienen la misma superficie («equal_area»; la más
// alargada, el coche, ocupa el ancho de la casilla). Decisión del investigador (2026-12-17):
// en PsychoPy se estiraban al cuadrado y se veían deformadas.
const CORNERS = { x: 0.6, y: 0.25, size: 0.2, fit: "equal_area" };

// Modo de prueba (?prueba=1): 1 bloque de 4 ensayos por fase y formularios iniciales sin campos
// obligatorios. Un código T… da una sesión de prueba completa (sin acortar).
const DEBUG = { blocks: 1, trials_per_block: 4, optional_forms: ["consentimiento", "demograficos"] };

// --------------------------- FIN DEL BLOQUE DE PARÁMETROS ----------------------------

const SLOTS = ["top_left", "top_right", "bottom_left", "bottom_right"]; // orden de «positions» en el motor
const ROLES = ["best", "delayed", "other1", "other2"];

/** Las 24 filas de la tabla de una etapa: clase en cada esquina y ejemplar. */
function positionTable(stage) {
  const cls = STAGES[stage];
  return ROW_EXEMPLARS.map((exemplar, i) => {
    const arr = ARRANGEMENTS[i % 4];
    const roleAt = Object.fromEntries(ROLES.map((r) => [arr[r], r]));
    return { positions: SLOTS.map((slot) => cls[roleAt[slot]]), exemplar };
  });
}

function contingencies() {
  const out = [];
  for (const stage of Object.keys(STAGES)) {
    const phases = PHASES.filter((p) => p.stage === stage).map((p) => p.id);
    const cls = STAGES[stage];
    for (const role of ROLES) {
      out.push({
        id: `${cls[role]}_inmediata`, option: cls[role], phases,
        schedule: { type: "CRF" }, probability: 1,
        outcome: { type: role === "best" ? "gain" : "loss", magnitude: 1, unit: "points" },
        delay: { mode: "immediate" }, reset_on: "never",
      });
    }
    out.push({
      id: `${cls.delayed}_demorada`, option: cls.delayed, phases,
      schedule: { type: "CRF" }, probability: 1,
      outcome: { type: "gain", magnitude: 5, unit: "points" },
      delay: { mode: "end_of_block" }, reset_on: "never",
    });
  }
  return out;
}

const groupKeys = (prefix) => Object.fromEntries(GROUPS_AVAILABLE.map((g) => [g, `${prefix}${g}`]));

const yesNo = [
  { value: "yes", label: { es: "Sí", en: "Yes" } },
  { value: "no", label: { es: "No", en: "No" } },
];

const reportStep = (i) => ({ step: "form", form: "informe_verbal", instance: `VR${i}` });
const continueStep = (i) => ({ step: "screen", id: `continuar_${i}`, text_key: "continue_space_html", advance: "space" });

export default {
  schema_version: 1,

  study: {
    id: "EXPLI-03",
    title: "Regla con la consecuencia a corto y a largo plazo",
    version: "0.1",
    status: "borrador",
  },

  language: "es",
  languages_available: ["es", "en"],
  seed: "auto",
  setup_screen: "discreet", // la primera página solo muestra grupo, idioma, código e «Iniciar sesión» (?info=1: completa)

  participant: {
    id_pattern: "^[PT]\\d{3}$",     // P101 (sesiones reales) o T001 (pruebas)
    id_source: "setup",             // lo escribe el investigador en la primera pantalla
    test_id_pattern: "^T\\d{3}$",   // T… = sesión de prueba (datos PRUEBA_), sin acortar
  },

  group: { available: GROUPS_AVAILABLE, value: GROUP },

  options: Object.fromEntries(Object.entries(NAMES).map(([id, n]) => [id, {
    label: { es: n.es, en: n.en },
    stimulus: { images: Array.from({ length: EXEMPLARS }, (_, i) => `estimulos/${n.file}${i + 1}.png`) },
  }])),

  contingencies: contingencies(),

  phases: PHASES.map((p) => ({
    id: p.id,
    options: ROLES.map((r) => STAGES[p.stage][r]),
    blocks: BLOCKS_PER_PHASE,
    trials_per_block: TRIALS_PER_BLOCK,
    layout: "corners",
    positions: "table",
    position_table: positionTable(p.stage),
    trial: {
      response_window_ms: null, // sin límite de tiempo
      pre_stimulus: [{ display: "fixation", ms: FIXATION_MS }, { display: "blank", ms: BLANK_MS }],
      feedback_ms: FEEDBACK_MS,
      iti_ms: 0,
      iti_display: "blank",
      hide_options_during_feedback: true,
    },
    block_end_screen: false,
    block_end_feedback: { duration_ms: BLOCK_MESSAGE_MS, show_zero: true, fixation_ms: BLOCK_FIXATION_MS, blank_ms: BLOCK_BLANK_MS, hide_balance: true },
    ...(p.rule
      ? { block_start_screen: { text_key_by_group: groupKeys("rule_g"), advance: "click_text", instruction_id_by_group: Object.fromEntries(GROUPS_AVAILABLE.map((g) => [g, `regla_G${g}`])) } }
      : { clear_instruction: true }),
  })),

  display: {
    show_balance: true, show_pending: false, feedback_colored: true, // +1 y +N en verde; −1 en rojo
    balance_position: "bottom", balance_key: "balance_text", balance_visible: "with_options",
    corners: CORNERS,
  },
  session_end: { pending_policy: "keep_pending_and_record" },
  incidents: { visibility_policy: "record_only" },
  data: {
    auto_download: true,
    // DataPipe: [PENDIENTE] el investigador crea «EXPLI-03 pruebas» y el experimento real y pasa sus
    // identificadores. Hasta entonces, los datos solo se descargan.
    choice_chart: {
      phase_labels: Object.fromEntries(PHASES.map((p) => [p.id, p.id])),
      series: [
        { name: { es: "Casa / Perro", en: "House / Dog" }, options: ["casa", "perro"], marker: "circle" },
        { name: { es: "Coche / Taza", en: "Car / Cup" }, options: ["coche", "taza"], marker: "square" },
        { name: { es: "Reloj / Pantalla", en: "Clock / Screen" }, options: ["reloj", "pantalla"], marker: "triangle" },
        { name: { es: "Silla / Planta", en: "Chair / Plant" }, options: ["silla", "planta"], marker: "diamond" },
      ],
      marker_size: 8,
    },
  },
  test_mode: DEBUG,

  forms: {
    consentimiento: {
      title_key: "consent_title_html",
      fields: [
        { id: "name", type: "text", label: { es: "Nombre", en: "Name" }, required: false, personal: true },
        { id: "contact", type: "text", label: { es: "Contacto: email o teléfono", en: "Contact: e-mail or phone" }, required: false, personal: true },
        { id: "erli", type: "text", label: { es: "Número de expediente para ERLI (opcional)", en: "Student record number for ERLI (optional)" }, required: false, personal: true },
        { id: "consent_read", type: "checkbox", label: { es: "He leído el consentimiento informado", en: "I have read the informed consent" },
          required: false, personal: true, details_key: "consent_text_html",
          details_summary: { es: "Leer el consentimiento informado", en: "Read the informed consent" } },
        { id: "consent_given", type: "checkbox", label: { es: "Acepto participar y doy mi consentimiento informado", en: "I agree to take part and give my informed consent" },
          required: true, personal: true },
      ],
    },
    demograficos: {
      title_key: "demographics_title_html",
      fields: [
        { id: "age", type: "number", min: 18, max: 99, label: { es: "Edad", en: "Age" }, required: false },
        { id: "gender", type: "radio", label: { es: "Género", en: "Gender" }, required: false, options: [
          { value: "cis_woman", label: { es: "Mujer cis", en: "Cis woman" } },
          { value: "cis_man", label: { es: "Hombre cis", en: "Cis man" } },
          { value: "trans_woman", label: { es: "Mujer trans", en: "Trans woman" } },
          { value: "trans_man", label: { es: "Hombre trans", en: "Trans man" } },
          { value: "non_binary", label: { es: "Persona no binaria", en: "Non-binary person" } },
          { value: "other", label: { es: "Otro", en: "Other" }, specify: true },
          { value: "prefer_not_to_say", label: { es: "Prefiero no responder", en: "Prefer not to say" } },
        ] },
        { id: "education", type: "radio", label: { es: "Nivel de estudios", en: "Level of education" }, required: false, options: [
          { value: "none", label: { es: "Sin estudios", en: "No formal education" } },
          { value: "primary", label: { es: "Primaria", en: "Primary" } },
          { value: "secondary", label: { es: "Secundaria (ESO)", en: "Lower secondary" } },
          { value: "upper_secondary", label: { es: "Bachillerato", en: "Upper secondary" } },
          { value: "vocational", label: { es: "Formación profesional", en: "Vocational training" } },
          { value: "bachelor", label: { es: "Grado universitario", en: "Bachelor's degree" } },
          { value: "master", label: { es: "Máster", en: "Master's degree" } },
          { value: "doctorate", label: { es: "Doctorado", en: "Doctorate" } },
        ] },
        { id: "country_of_origin", type: "text", label: { es: "País de origen", en: "Country of origin" }, required: false },
        { id: "first_language", type: "text", label: { es: "Lengua materna", en: "First language" }, required: false },
        { id: "macarthur_ladder", type: "scale", min: 1, max: 10, required: false, label: {
          es: "Imagina una escalera de 10 peldaños que representa a la sociedad: arriba las personas con más dinero, estudios y mejores trabajos, y abajo las que menos. ¿En qué peldaño te situarías?",
          en: "Imagine a 10-rung ladder representing society: at the top are the people with the most money, education and the best jobs, and at the bottom those with the least. Which rung would you place yourself on?",
        } },
        { id: "employment", type: "radio", label: { es: "Situación laboral", en: "Employment status" }, required: false, options: [
          { value: "student", label: { es: "Estudiante", en: "Student" } },
          { value: "employed", label: { es: "Trabaja", en: "Employed" } },
          { value: "student_and_employed", label: { es: "Estudia y trabaja", en: "Student and employed" } },
          { value: "unemployed", label: { es: "Desempleado/a", en: "Unemployed" } },
          { value: "other", label: { es: "Otro", en: "Other" } },
        ] },
        { id: "handedness", type: "radio", label: { es: "Lateralidad", en: "Handedness" }, required: false, options: [
          { value: "right", label: { es: "Diestro/a", en: "Right-handed" } },
          { value: "left", label: { es: "Zurdo/a", en: "Left-handed" } },
          { value: "ambidextrous", label: { es: "Ambidiestro/a", en: "Ambidextrous" } },
        ] },
        { id: "normal_or_corrected_vision", type: "radio", required: false, options: yesNo,
          label: { es: "Visión normal o corregida con gafas o lentillas", en: "Normal or corrected-to-normal vision (glasses or contact lenses)" } },
        { id: "colour_vision_difficulty", type: "radio", required: false,
          label: { es: "Daltonismo o dificultad para distinguir colores", en: "Colour blindness or difficulty distinguishing colours" },
          options: [...yesNo, { value: "dont_know", label: { es: "No lo sé", en: "I don't know" } }] },
        { id: "previous_psych_experiments", type: "radio", required: false, options: yesNo,
          label: { es: "¿Has participado antes en experimentos de psicología?", en: "Have you taken part in psychology experiments before?" } },
        { id: "comments", type: "textarea", required: false,
          label: { es: "¿Hay algo más que quieras comentarnos?", en: "Is there anything else you would like to tell us?" } },
      ],
    },
    // Informe verbal tras cada fase: obligatorio; el botón ENVIAR aparece a los 10 s.
    informe_verbal: {
      submit_key: "submit_button",
      submit_delay_ms: REPORT_BUTTON_DELAY_MS,
      fields: [
        { id: "response", type: "textarea", required: true,
          label: { es: "Describe lo que estás haciendo en el experimento", en: "Describe what you are doing in the experiment" },
          note: {
            es: "Cuando hayas terminado, para guardar tu respuesta y continuar con las tareas, haz clic con el ratón en ENVIAR.",
            en: "When you have finished, to save your answer and continue with the tasks, click SUBMIT with the mouse.",
          } },
      ],
    },
  },

  flow: [
    { step: "form", form: "consentimiento" },
    { step: "form", form: "demograficos" },
    { step: "screen", id: "instrucciones_1", text_key: "instructions_1_html", advance: "space" },
    { step: "screen", id: "instrucciones_2", text_key: "instructions_2_html", advance: "space" },
    { step: "countdown", id: "cuenta_inicio", from: 3, step_ms: 1000, lead_ms: 1000, text_key: "countdown_start" },
    // Entrenamiento (ABABA): informe tras cada fase y pantalla de continuar (salvo tras A3).
    { step: "phase", phase: "A1" }, reportStep(1), continueStep(1),
    { step: "phase", phase: "B1" }, reportStep(2), continueStep(2),
    { step: "phase", phase: "A2" }, reportStep(3), continueStep(3),
    { step: "phase", phase: "B2" }, reportStep(4), continueStep(4),
    { step: "phase", phase: "A3" }, reportStep(5),
    // Generalización: aviso y marcador a 0 (en PsychoPy, al cerrar esa pantalla).
    { step: "screen", id: "generalizacion", text_key: "generalization_html", advance: "space" },
    { step: "reset_balance", id: "inicio_generalizacion" },
    { step: "phase", phase: "Gen1" }, reportStep(6), continueStep(6),
    { step: "phase", phase: "Gen2" }, reportStep(7), continueStep(7),
    { step: "countdown", id: "cuenta_final", from: 3, step_ms: 1000, lead_ms: 1000, text_key: "countdown_end" },
    { step: "end" },
  ],

  texts: {
    es: {
      consent_title_html: "<h2>Datos personales y consentimiento informado</h2>",
      consent_text_html: CONSENT_HTML.es,
      demographics_title_html: "<h2>Datos demográficos</h2>",
      instructions_1_html: "<p>¡Hola, gracias por participar!</p><p>Si estás leyendo esto es que has aceptado el consentimiento informado. Si no, ponte en contacto con el investigador. Es el momento de preguntar dudas generales: si tienes dudas, ponte en contacto con el investigador.</p><p>Si estás preparado o preparada, pulsa la barra espaciadora para empezar con las tareas.</p>",
      instructions_2_html: "<p>Tu objetivo es conseguir el máximo número de puntos posible.</p><p>Si estás preparado o preparada, pulsa la barra espaciadora para empezar con las tareas.</p>",
      countdown_start: "Empezando experimento en",
      continue_space_html: "<p>Pulsa la barra espaciadora para continuar.</p>",
      generalization_html: "<p>Gracias. La primera fase ha terminado. El sistema ha guardado los puntos.</p><p>La siguiente fase va a comenzar.</p><p>Tu objetivo es conseguir el máximo número de puntos posible.</p><p>Si estás preparado o preparada, pulsa la barra espaciadora para empezar con las tareas.</p>",
      countdown_end: "¡Gracias por participar! Terminando experimento en:",
      rule_g1: RULES.es[1], rule_g2: RULES.es[2], rule_g3: RULES.es[3],
      submit_button: "ENVIAR",
      continue_button: "Continuar",
      balance_text: "Tienes {balance} puntos",
      balance_label: "Puntos",
      pending_label: "Pendientes",
      unit_point: "punto",
      unit_points: "puntos",
      feedback_gain: "+{magnitude} {unit_label}",
      feedback_loss: "-{magnitude} {unit_label}",
      feedback_none: "",
      block_end_feedback: "{signed_delivered} puntos",
      end_html: "<h2>¡Muchas gracias por participar!</h2><p>Te agradecemos el tiempo dedicado y la información que nos has proporcionado.</p>",
    },
    en: { // [PROVISIONAL] traducción pendiente de revisión del investigador
      consent_title_html: "<h2>Personal details and informed consent</h2>",
      consent_text_html: CONSENT_HTML.en,
      demographics_title_html: "<h2>Demographic information</h2>",
      instructions_1_html: "<p>Hi, thank you for taking part!</p><p>If you are reading this, you have accepted the informed consent. If not, please contact the researcher. This is the time to ask general questions: if you have any, please contact the researcher.</p><p>When you are ready, press the space bar to start the tasks.</p>",
      instructions_2_html: "<p>Your goal is to obtain as many points as possible.</p><p>When you are ready, press the space bar to start the tasks.</p>",
      countdown_start: "Starting the experiment in",
      continue_space_html: "<p>Press the space bar to continue.</p>",
      generalization_html: "<p>Thank you. The first phase has finished. The system has saved the points.</p><p>The next phase is about to begin.</p><p>Your goal is to obtain as many points as possible.</p><p>When you are ready, press the space bar to start the tasks.</p>",
      countdown_end: "Thank you for taking part! Finishing the experiment in:",
      rule_g1: RULES.en[1], rule_g2: RULES.en[2], rule_g3: RULES.en[3],
      submit_button: "SUBMIT",
      continue_button: "Continue",
      balance_text: "You have {balance} points",
      balance_label: "Points",
      pending_label: "Pending",
      unit_point: "point",
      unit_points: "points",
      feedback_gain: "+{magnitude} {unit_label}",
      feedback_loss: "-{magnitude} {unit_label}",
      feedback_none: "",
      block_end_feedback: "{signed_delivered} points",
      end_html: "<h2>Thank you very much for taking part!</h2><p>We appreciate the time you have devoted and the information you have provided.</p>",
    },
  },
};
