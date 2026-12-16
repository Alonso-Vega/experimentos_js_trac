// =====================================================================================
// EQ-01 · Clases de equivalencia generalizadas y tipo de estímulo
// -------------------------------------------------------------------------------------
// Procedimiento: protocolo.md (v0.5). Referencia de cada campo: MANUAL.md de base, apartado 4.
// Versión 0.3 (borrador, 2026-12-16): la equivalencia se supera con ≥ 11/12 en CADA uno de los 8 tipos
// de relación (se registra también el 87/96 global del piloto); generalización 11/12 por tipo (solo
// registrado); hoja «resumen» con tablas y figuras APA y fila resumen del participante; código CI
// 2024-527 en el consentimiento (investigador).
// Versión 0.2 (borrador, 2026-12-15): entrenamiento A–B con escalera de feedback (100 → 75 → 50 →
// 25 → 0 %, sin anuncios), en lugar de los bloques de 100 %, 50 % y 0 % de la v0.1 (investigador).
// Versión 0.1 (borrador, 2026-12-14): primera versión programada, para el pilotaje de Amanda.
// Lo marcado [PROVISIONAL] o [PENDIENTE] está por confirmar por el investigador.
// =====================================================================================

// Hoja de información y consentimiento (texto aprobado por el comité de ética; no editar aquí).
// [PENDIENTE] confirmar que el documento genérico cubre EQ-01 (protocolo, pregunta 3).
import { CONSENT_HTML } from "./textos-consentimiento.js";

const yesNo = [
  { value: "yes", label: { es: "Sí", en: "Yes" } },
  { value: "no", label: { es: "No", en: "No" } },
];

// Pantalla «continuar» (barra espaciadora), con un id propio para cada sitio del flujo.
const cont = (id) => ({ step: "screen", id, text_key: "continue_html", advance: "space" });

export default {
  schema_version: 1,

  study: {
    id: "EQ-01",
    title: "Clases de equivalencia generalizadas y tipo de estímulo",
    version: "0.4",
    status: "borrador", // no usar con participantes reales hasta congelar
  },

  // Como VC-01 v1.0: la primera página solo muestra grupo, idioma, código e «Iniciar sesión».
  // La pantalla completa del investigador, con ?info=1.
  setup_screen: "discreet",

  language: "es",
  languages_available: ["es", "en"],
  seed: "auto",

  // Código P + 3 cifras (P001–P999) para participantes: se esperan más de 100. [PROVISIONAL]
  // v0.4 (investigador, 2026-12-16): también T + 3 cifras (T001–T999) para las sesiones de prueba
  // del equipo, que así no se confunden con participantes. (El modo prueba sigue siendo ?prueba=1.)
  participant: { id_pattern: "^[PT]\\d{3}$", id_source: "setup" },

  // 3 grupos entre participantes; cada uno con su set de estímulos (protocolo, apartado 1).
  group: { available: ["G1_con_nombre", "G2_sin_nombre", "G3_gabor_frecuencia"], value: "G1_con_nombre" },

  matching_to_sample: {
    stimulus_sets: {
      G1_con_nombre: "estimulos/con_nombre",
      G2_sin_nombre: "estimulos/sin_nombre",
      G3_gabor_frecuencia: "estimulos/gabor_frecuencia",
    },
    rows: ["A", "B", "C", "D"],
    classes: [1, 2, 3],
    file_extension: "png",
    // Lado largo = 0,25 × alto de la ventana; cada figura conserva su proporción (apartado 5).
    stimulus_size: 0.25,
    sample_position: [0, 0],
    corner_positions: { tl: [-0.45, 0.3], tr: [0.45, 0.3], bl: [-0.45, -0.3], br: [0.45, -0.3] },
    feedback_ms: 1000,
    feedback_keys: { correct: ["fb_yes", "fb_correct"], incorrect: ["fb_no", "fb_incorrect"] },
    background: "#ffffff",
    blocks: {
      // Pretest B–A: 24 ensayos sin feedback; sin criterio (no decide nada).
      pretest: { relations: [["B", "A"]], trials_per_relation: 8, repetitions: 1, feedback_p: 0, positions: "balanced_correct" },
      // Entrenamiento A–B con escalera de feedback (investigador, 2026-12-15; protocolo, apartados 2,
      // 8 y 11): un solo bloque, sin anuncios. Feedback del 100, 75, 50, 25 y 0 %, decidido al azar
      // en cada ensayo. Sube de escalón cuando cada relación (A1–B, A2–B, A3–B) lleva 3 aciertos
      // seguidos; baja con 3 errores seguidos en una misma relación (en el 100 % no baja). Rachas a 0
      // en cada cambio. Termina al cumplir el criterio en el 0 % o a los 504 ensayos (la suma de los
      // máximos del piloto, 216 + 216 + 72); en los dos casos se pasa a B–A. Hoja de 72 ensayos (24
      // por relación, las 24 colocaciones), que se genera de nuevo cada vez que se agota.
      AB: {
        relations: [["A", "B"]], trials_per_relation: 24, positions: "all_placements",
        feedback_steps: [1, 0.75, 0.5, 0.25, 0],
        criterion: { staircase: { advance_run: 3, back_errors: 3 } },
        max_trials: 504,
      },
      // Pruebas: 90 % en todas (investigador, 2026-12-14) y siempre completas (investigador,
      // 2026-12-14; con stop_at_criterion: true se detendrían al criterio, como el piloto).
      BA: { relations: [["B", "A"]], trials_per_relation: 8, repetitions: 1, feedback_p: 0, positions: "balanced_correct", criterion: { min_correct: 22 } }, // B–A: un solo tipo de relación; 22/24
      // Generalización: 11/12 en cada tipo (C–B y D–B); solo se registra, se sigue siempre (v0.3).
      GEN: { relations: [["C", "B"], ["D", "B"]], trials_per_relation: 4, repetitions: 1, feedback_p: 0, positions: "balanced_correct", criterion: { min_correct_per_type: 11 } },
      EQ: {
        relations: [["A", "C"], ["A", "D"], ["C", "A"], ["D", "A"], ["C", "D"], ["D", "C"], ["B", "C"], ["B", "D"]],
        trials_per_relation: 4, repetitions: 1, feedback_p: 0, positions: "balanced_correct",
        // v0.3 (investigador, 2026-12-16): se supera con ≥ 11/12 (90 %) en CADA uno de los 8 tipos de
        // relación; el criterio global del piloto (87/96) solo se registra, para comparar.
        criterion: { min_correct_per_type: 11, reference_min_correct: 87 },
      },
    },
    // Clasificación final: supera la equivalencia (EQ) o no la supera tras las vueltas del bucle externo.
    outcome: { test: "EQ", loop: "externo" },
  },

  // Valoración hedónica (el investigador la llama «diferencial semántico»): A, C, D y, como
  // comprobación, B; orden aleatorio en cada aplicación (apartado 5).
  hedonic_rating: {
    min: -10, max: 10, step: 1,
    ticks: [-10, -5, 0, 5, 10], // marcas de la maqueta [PROVISIONAL]
    show_value: true,           // se ve el número elegido, como en la maqueta [PROVISIONAL]
    stimuli: ["A1", "A2", "A3", "C1", "C2", "C3", "D1", "D2", "D3", "B1", "B2", "B3"],
    order: "random",
    label_keys: { min: "hr_negative", mid: "hr_neutral", max: "hr_positive" },
  },

  incidents: { visibility_policy: "record_only" },
  data: {
    auto_download: false,
    // v0.3: el Excel de cada sesión empieza con la hoja «resumen» (tablas y figuras APA de cada fase);
    // además, hoja y _resumen_participante.csv con una fila de columnas fijas, para juntar participantes.
    mts_charts: { labels: { pretest: "Pretest B–A", AB: "Entrenamiento A–B", BA: "Simetría B–A", GEN: "Generalización", EQ: "Equivalencia" } },
    // [PENDIENTE] DataPipe: cuando el investigador cree «EQ-01 pruebas» y «EQ-01 real», añadir aquí
    // datapipe: { experiment_id_test: "…", experiment_id_real: "…", send_zip: true, send_xlsx: true }.
    // Mientras, los datos se guardan en el navegador y se descargan con «Descargar datos».
  },

  // Modo prueba (?prueba=1): escalera con rachas de 1 (sube en cuanto cada relación sale bien una
  // vez; baja con 1 error); pruebas de 12 ensayos como máximo (mínimos reescalados: 22/24 → 11/12;
  // 87/96 → 11/12); formularios sin campos obligatorios.
  test_mode: { mts_staircase_run: 1, mts_max_trials: 12, optional_forms: ["consentimiento", "demograficos"] },

  // Consentimiento y demográficos: los de VC-01 (protocolo, apartado 1), más la pregunta sobre
  // participación previa en un experimento parecido. Los campos personal: true nunca van a los
  // datos de la tarea (archivo _personales.csv aparte).
  forms: {
    consentimiento: {
      title_key: "consent_title_html",
      fields: [
        { id: "name", type: "text", label: { es: "Nombre", en: "Name" }, required: false, personal: true },
        { id: "contact", type: "text", label: { es: "Contacto: email o teléfono", en: "Contact: e-mail or phone" }, required: false, personal: true },
        { id: "consent_read", type: "checkbox", label: { es: "He leído el consentimiento informado", en: "I have read the informed consent" },
          required: false, personal: true, details_key: "consent_text_html",
          details_summary: { es: "Leer el consentimiento informado", en: "Read the informed consent" } },
        { id: "consent_given", type: "checkbox", label: { es: "Acepto participar y doy mi consentimiento informado", en: "I agree to take part and give my informed consent" },
          required: true, personal: true },
      ],
    },
    demograficos: {
      title_key: "demographics_title_html",
      // Todos opcionales. La edad, si se escribe, entre 18 y 99.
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
        // Pregunta añadida en EQ-01 (investigador, 2026-12-14; protocolo, apartado 1).
        { id: "previous_similar_experiment", type: "radio", required: false,
          label: { es: "¿Has participado antes en un experimento parecido a este?", en: "Have you taken part in an experiment similar to this one before?" },
          options: [...yesNo, { value: "not_sure", label: { es: "No lo sé", en: "Not sure" } }] },
        { id: "comments", type: "textarea", required: false,
          label: { es: "¿Hay algo más que quieras comentarnos?", en: "Is there anything else you would like to tell us?" } },
      ],
    },
  },

  // Flujo (protocolo, apartado 2).
  flow: [
    { step: "form", form: "consentimiento" },
    { step: "form", form: "demograficos" },
    { step: "screen", id: "I1", text_key: "i1_html", advance: "space" },
    { step: "screen", id: "I2", text_key: "i2_html", advance: "space" },
    { step: "screen", id: "I3", text_key: "i3_html", advance: "space" },
    { step: "countdown", id: "cuenta_atras_inicio", text_key: "countdown_start", from: 3, step_ms: 1000 },
    // Valoración 1 (antes): la primera tarea, antes del pretest (investigador, 2026-12-14).
    { step: "hedonic_rating", id: "V1", prompt_key: "hr_prompt", explanation_key: "hr_explanation" },
    cont("continuar_pretest"), // [PROVISIONAL] pantalla «continuar» entre la valoración y el pretest
    { step: "mts_block", block: "pretest" },
    // Bucle externo: hasta 3 vueltas; se sale en la vuelta en que se supera la equivalencia.
    { step: "mts_loop", id: "externo", max_iterations: 3, until: "EQ", steps: [
      cont("continuar_vuelta"),
      // Bucle de entrenamiento: hasta 3 ciclos; se sale en el ciclo en que se supera B–A (barrera,
      // investigador 2026-12-15). Cada ciclo empieza la escalera en el 100 %.
      { step: "mts_loop", id: "entrenamiento", max_iterations: 3, until: "BA", steps: [
        cont("continuar_AB"),
        { step: "mts_block", block: "AB" },
        cont("continuar_BA"),
        { step: "mts_block", block: "BA" },
      ] },
      // Valoración 2 (a mitad): solo en la primera vuelta (investigador, 2026-12-14).
      { step: "hedonic_rating", id: "V2", prompt_key: "hr_prompt", explanation_key: "hr_explanation", only_iteration: 1 },
      cont("continuar_GEN"),
      { step: "mts_block", block: "GEN" }, // no es barrera: se sigue siempre
      cont("continuar_EQ"),
      { step: "mts_block", block: "EQ" },
    ] },
    // Valoración 3 (final): la hacen todos, con éxito o sin él.
    { step: "hedonic_rating", id: "V3", prompt_key: "hr_prompt", explanation_key: "hr_explanation" },
    { step: "countdown", id: "cuenta_atras_final", text_key: "countdown_end", from: 3, step_ms: 1000 },
    { step: "end" },
  ],

  // Textos del participante (protocolo, apartado 4). Español: literales del piloto con las erratas
  // corregidas por el investigador. Inglés: traducción del desarrollador [PROVISIONAL: revisar].
  texts: {
    es: {
      continue_button: "Continuar",
      // I1: sin las frases sobre el consentimiento firmado en papel, porque ahora se da en
      // pantalla (investigador, 2026-12-14).
      i1_html:
        "<p>¡Hola, gracias por participar!</p>" +
        "<p>Es el momento de preguntar dudas generales: si tienes alguna, ponte en contacto con el investigador.</p>" +
        "<p>Si estás preparado o preparada, pulsa la barra espaciadora para empezar con las tareas.</p>",
      i2_html:
        "<p>En este experimento participarás en una tarea de aprendizaje. A lo largo de la tarea se te presentarán distintos estímulos en la pantalla y deberás responder seleccionando una de las opciones disponibles.</p>" +
        "<p>El objetivo es aprender a responder de la manera más precisa posible. Al inicio, la tarea puede resultar difícil o poco intuitiva, y es normal cometer errores. Te pedimos que mantengas la atención y te esfuerces en cada ensayo, ya que el rendimiento suele mejorar con la práctica.</p>" +
        "<p>En algunas fases del experimento recibirás feedback que indicará si tu respuesta ha sido correcta o incorrecta. En otras fases no recibirás feedback, pero deberás seguir respondiendo de la mejor manera posible.</p>" +
        "<p>Si lo has entendido, pulsa la barra espaciadora.</p>",
      i3_html:
        "<p>Si en algún momento no estás seguro o segura de cuál es la respuesta correcta, elige la opción que consideres más adecuada y continúa con la tarea.</p>" +
        "<p>Puedes tomarte el tiempo necesario para responder, pero intenta mantener un ritmo constante. La duración total del experimento puede variar en función de tu rendimiento: en general, un mejor rendimiento implica una menor duración.</p>" +
        "<p>Recuerda: en este experimento participarás en una tarea de aprendizaje. A lo largo de la tarea se te presentarán distintos estímulos en la pantalla y deberás responder seleccionando una de las opciones disponibles.</p>" +
        "<p>Si estás preparado o preparada, pulsa la barra espaciadora para empezar con las tareas.</p>",
      continue_html: "<p>Si estás preparado o preparada, pulsa la barra espaciadora para continuar.</p>",
      countdown_start: "El experimento empieza en…",
      countdown_end: "¡Gracias por participar! El experimento termina en…",
      fb_yes: "Sí", fb_correct: "Correcto", fb_no: "No", fb_incorrect: "Incorrecto",
      hr_prompt: "¿Cómo de negativo o positivo te parece este estímulo?", // [PROVISIONAL]
      hr_explanation: "Pulsa en el punto de la barra que mejor refleje tu opinión. El marcador aparecerá donde pulses y después podrás arrastrarlo para ajustarlo.",
      hr_negative: "Negativo", hr_neutral: "Neutro", hr_positive: "Positivo",
      // v0.3: código de la Comisión de Investigación (investigador, 2026-12-16), fuera del texto aprobado.
      consent_title_html: "<h2>Datos personales y consentimiento informado</h2><p>Proyecto autorizado por la Comisión de Investigación de la Universidad Europea (código CI 2024-527).</p>",
      consent_text_html: CONSENT_HTML.es,
      demographics_title_html: "<h2>Datos demográficos</h2>",
      end_html: "<h2>¡Gracias por participar!</h2>",
    },
    en: {
      continue_button: "Continue",
      i1_html:
        "<p>Hello, and thank you for taking part!</p>" +
        "<p>This is the time to ask any general questions: if you have any, please contact the researcher.</p>" +
        "<p>When you are ready, press the space bar to begin the tasks.</p>",
      i2_html:
        "<p>In this experiment you will take part in a learning task. Throughout the task, different stimuli will appear on the screen, and you will respond by selecting one of the available options.</p>" +
        "<p>The aim is to learn to respond as accurately as possible. At first the task may seem difficult or unintuitive, and it is normal to make mistakes. Please stay attentive and do your best on every trial, as performance usually improves with practice.</p>" +
        "<p>In some phases of the experiment you will receive feedback telling you whether your response was correct or incorrect. In other phases you will not receive feedback, but you should keep responding as well as you can.</p>" +
        "<p>If you have understood, press the space bar.</p>",
      i3_html:
        "<p>If at any point you are not sure which response is correct, choose the option you think is most appropriate and continue with the task.</p>" +
        "<p>You may take as long as you need to respond, but try to keep a steady pace. The total duration of the experiment depends on your performance: in general, better performance means a shorter duration.</p>" +
        "<p>Remember: in this experiment you will take part in a learning task. Throughout the task, different stimuli will appear on the screen, and you will respond by selecting one of the available options.</p>" +
        "<p>When you are ready, press the space bar to begin the tasks.</p>",
      continue_html: "<p>When you are ready, press the space bar to continue.</p>",
      countdown_start: "The experiment starts in…",
      countdown_end: "Thank you for taking part! The experiment ends in…",
      fb_yes: "Yes", fb_correct: "Correct", fb_no: "No", fb_incorrect: "Incorrect",
      hr_prompt: "How negative or positive does this stimulus seem to you?",
      hr_explanation: "Click on the point of the bar that best reflects your opinion. The marker will appear where you click, and you can then drag it to adjust it.",
      hr_negative: "Negative", hr_neutral: "Neutral", hr_positive: "Positive",
      consent_title_html: "<h2>Personal details and informed consent</h2><p>Project authorised by the Research Committee of Universidad Europea (code CI 2024-527).</p>",
      consent_text_html: CONSENT_HTML.en,
      demographics_title_html: "<h2>Demographic information</h2>",
      end_html: "<h2>Thank you for taking part!</h2>",
    },
  },
};
