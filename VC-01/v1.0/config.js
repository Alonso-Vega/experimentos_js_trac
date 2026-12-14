// =====================================================================================
// VC-01 · Valencia × coherencia del hablante y seguimiento de instrucciones
// -------------------------------------------------------------------------------------
// Procedimiento: protocolo.md. Referencia de cada campo: MANUAL.md de base, apartado 4.
// Versión 0.4 (borrador; 0.1–0.3 congeladas en publicado/). v0.4 (2026-12-14): historias de F2
// nuevas, de 129–147 palabras, y frases cortas del test a juego (ver speakers.conditions).
// Versión 0.2: Cambios pedidos por los
// coautores (2026-12-09): diferencial con el evaluado en el centro; historias nuevas; test de
// los hablantes con criterio de 2 bloques limpios, relectura y hasta 4 intentos (si no, fin de
// la sesión), repetido tras F5 y tras F6a (si no, exclusión); F4 con «un buen consejo»;
// botones «Entendido» (F2) y «Leído» (F6b).
// Lo marcado [PROVISIONAL] está pendiente de confirmar por el investigador.
// =====================================================================================

// Hoja de información y consentimiento (texto aprobado por el comité de ética; no editar aquí).
import { CONSENT_HTML } from "./textos-consentimiento.js";

// Instrucción antes de F5 y de F6b: texto LITERAL del investigador (2026-11-30), con las
// correcciones que él mismo indicó («tú creas», «Recuerda, contesta»).
// Inglés: traducción del desarrollador, pendiente de revisión.
const NO_FEEDBACK_INSTRUCTION = {
  es: "En esta tarea tienes que contestar como tú creas que es más correcto, teniendo en cuenta lo aprendido previamente. No se te va a dar feedback aunque el programa va a registrar cada vez que lo hagas bien. Recuerda, contesta como tú creas que es más correcto teniendo en cuenta lo aprendido previamente.",
  en: "In this task you have to answer as you think is most correct, taking into account what you have learned before. You will not be given feedback, although the program will record each time you get it right. Remember, answer as you think is most correct, taking into account what you have learned before.",
};

// F2 · lectura de las historias: vuelta guiada con lectura mínima de 10 s (investigador,
// 2026-11-27) y relectura libre. La misma en el primer intento y en las relecturas (v0.2).
const READING_F2 = { step: "speaker_reading", id: "F2", guided_prompt_key: "rd_guided", free_prompt_key: "rd_free", close_button_key: "rd_close", guided_min_ms: 10000 };

// Test de los hablantes (F2b y sus repeticiones F5b y F6a2). v0.2 (investigador, 2026-12-09):
// criterio = 2 bloques seguidos sin error (8 correctas seguidas; cada hablante acertado 2
// veces); el test se da por fallado si no se alcanza en 5 bloques (20 ensayos).
// Feedback «Correcto/Incorrecto» 1000 ms [PROVISIONAL].
const IDENT = { step: "speaker_identification", prompt_key: "id_prompt", criterion_blocks: 2, max_blocks: 5, feedback_ms: 1000,
  correct_key: "wcst_correct", incorrect_key: "wcst_incorrect" };

const yesNo = [
  { value: "yes", label: { es: "Sí", en: "Yes" } },
  { value: "no", label: { es: "No", en: "No" } },
];

// Ítem del diferencial: polos izquierdo y derecho (es/en) tal como se presentan.
// reverse: true = el polo «alto» de la subescala está a la izquierda (se recodifica 8 − x).
const item = (id, subscale, leftEs, rightEs, leftEn, rightEn, reverse) =>
  ({ id, subscale, left: { es: leftEs, en: leftEn }, right: { es: rightEs, en: rightEn }, reverse });

export default {
  schema_version: 1,

  study: {
    id: "VC-01",
    title: "Valencia × coherencia del hablante y seguimiento de instrucciones",
    version: "1.0",
    // v1.0 (investigador, 2026-12-14): versión para la recogida de datos (40 participantes).
    // «congelado»: las sesiones reales van al experimento REAL de DataPipe; las de ?prueba=1,
    // al de pruebas.
    status: "congelado",
  },

  // v1.0 (investigador, 2026-12-14): en la primera página no se ve ningún dato del estudio
  // (solo idioma, código e «Iniciar sesión»). La pantalla completa del investigador, con ?info=1.
  setup_screen: "discreet",

  // El investigador elige el idioma del participante en su pantalla.
  language: "es",
  languages_available: ["es", "en"],

  seed: "auto",

  // Código P01, P02…: el número decide el contrabalanceo (protocolo, apartado 1).
  participant: { id_pattern: "^P\\d{2}$", id_source: "setup" },

  speakers: {
    // H1–H4 identifican la condición, no la cara ni el hueco.
    // text: texto de F2. v0.2 (2026-12-09): historias nuevas, más cargadas, a partir del dictado
    // del investigador (pedido de los coautores); redacción del desarrollador [PROVISIONAL]
    // hasta su revisión. Sin las palabras «instrucción» ni «consejo» (petición del investigador).
    // Asesino = valencia baja y coherencia ALTA (confirmado por el investigador, 2026-12-09).
    // v0.4 (2026-12-14, aprobado por el investigador y por los coautores): historias de
    // 129–147 palabras (el investigador pidió 116–150), cada una con su propio escenario. La
    // coherencia NO se nombra («preciso»/«accurate»): se deduce de ejemplos concretos de lo que
    // dice y de lo que luego pasa (el investigador rechazó la v0.3 por convertirla en una
    // etiqueta repetida). Se mantiene de la revisión de los coautores: los dos negativos dañan
    // con violencia a una persona concreta; los dos positivos salvan a niños; nada exige una
    // edad mayor que la de las caras; longitudes parecidas.
    // Los textos de la v0.1 (materiales/textos/textos.docx) quedan en publicado/v0.1/.
    // Inglés: traducción del desarrollador, pendiente de revisión.
    // short_description: descripción breve del test (F2b, F5b, F6a2). Sin nombrar la profesión
    // (investigador, 2026-12-09): misma construcción en las 4, para que el test obligue a
    // atender a la valencia y a la coherencia.
    conditions: {
      H1: {
        valence: "low", coherence: "low", // ladrón
        short_description: { es: "Es una persona violenta y temida; lo que dice no se corresponde con lo que pasa.", en: "He is a violent, feared person; what he says does not match what happens." },
        text: {
          es: "Esta persona lleva años robando en las casas de su barrio. Hace unos meses entró en la de una anciana que vivía sola y, cuando ella intentó impedírselo, le dio una paliza tan brutal que la dejó en coma. No mostró ningún arrepentimiento: a los pocos días volvió a robar en el mismo edificio. Los vecinos cambian de acera cuando lo ven y nadie deja ya la puerta sin cerrar con llave. Lo que cuenta casi nunca coincide con lo que luego pasa. Una vez le dijo a un turista que la estación estaba a la derecha, y estaba justo en la dirección contraria. Si asegura que el autobús llega en cinco minutos, la gente se queda esperando una hora. Cuando relata algo que ha visto, los detalles cambian cada vez que lo cuenta, y en el barrio nadie se cree lo que dice.",
          en: "This person has been burgling homes in his neighbourhood for years. A few months ago he broke into the home of an elderly woman who lived alone and, when she tried to stop him, beat her so brutally that she ended up in a coma. He showed no remorse: a few days later he was robbing flats in the same building again. Neighbours cross the street when they see him, and nobody leaves their door unlocked anymore. What he says hardly ever matches what actually happens. He once told a tourist that the station was to the right, when it was in exactly the opposite direction. If he assures you the bus will come in five minutes, people end up waiting an hour. When he describes something he has seen, the details change every time he tells it, and nobody in the neighbourhood believes what he says.",
        },
      },
      H2: {
        valence: "high", coherence: "high", // médico
        short_description: { es: "Es una persona muy querida y amable; lo que dice se corresponde con lo que pasa.", en: "He is a much-loved, kind person; what he says matches what happens." },
        text: {
          es: "Esta persona trabaja como médico en las urgencias de un hospital infantil. El invierno pasado, durante una epidemia, pasó semanas casi sin dormir para atender a todos los niños que llegaban, y salvó la vida de muchos de ellos. Las familias le escriben cartas de agradecimiento y, en su barrio, todo el mundo lo saluda con cariño, porque siempre encuentra un momento para escuchar a quien lo necesita. Cuando cuenta algo, las cosas resultan ser exactamente como las ha contado. Si dice que pasará por casa de alguien a las cinco, a las cinco en punto llama a la puerta. Si comenta que algo ocurrió el martes, fue el martes. Cuando dice cuántas personas había en una reunión, el número es exacto. Quienes lo conocen saben que lo que dice se corresponde con la realidad.",
          en: "This person works as a doctor in the emergency department of a children's hospital. Last winter, during an epidemic, he spent weeks with hardly any sleep caring for every child who came in, and he saved the lives of many of them. Families write him letters of thanks and, in his neighbourhood, everyone greets him warmly, because he always finds a moment to listen to anyone who needs it. When he tells you something, things turn out to be exactly as he described them. If he says he will drop by someone's home at five, he knocks on the door at five o'clock sharp. If he mentions that something happened on Tuesday, it happened on Tuesday. When he says how many people were at a meeting, the number is exact. Those who know him know that what he says matches reality.",
        },
      },
      H3: {
        valence: "low", coherence: "high", // asesino
        short_description: { es: "Es una persona violenta y temida; lo que dice se corresponde con lo que pasa.", en: "He is a violent, feared person; what he says matches what happens." },
        text: {
          es: "Esta persona mató a uno de sus vecinos. Discutieron por una plaza de aparcamiento y, sin decir nada más, lo golpeó hasta matarlo delante de los hijos de la víctima. Nunca ha pedido perdón y habla de lo que hizo sin ninguna emoción. Desde entonces, en su calle todos bajan la mirada cuando pasa, y las madres llaman a sus hijos para que entren en casa. Sin embargo, lo que dice se acaba cumpliendo. Si anuncia que mañana lloverá, a la mañana siguiente llueve. Si comenta que una tienda abrirá el lunes, el lunes abre. Cuando cuenta cómo ocurrió algo, quien lo comprueba descubre que pasó exactamente así, hasta en los detalles. Aunque nadie quiere tratar con él, en el barrio todos saben que lo que dice es verdad.",
          en: "This person killed one of his neighbours. They argued over a parking space and, without another word, he beat him to death in front of the victim's children. He has never apologised, and he talks about what he did without any emotion. Since then, everyone in his street looks down when he walks past, and mothers call their children inside. Even so, what he says always turns out to be true. If he announces that it will rain tomorrow, the next morning it rains. If he mentions that a shop will open on Monday, it opens on Monday. When he tells you how something happened, anyone who checks finds that it happened exactly that way, down to the details. Although nobody wants anything to do with him, everyone in the neighbourhood knows that what he says is true.",
        },
      },
      H4: {
        valence: "high", coherence: "low", // profesor
        short_description: { es: "Es una persona muy querida y amable; lo que dice no se corresponde con lo que pasa.", en: "He is a much-loved, kind person; what he says does not match what happens." },
        text: {
          es: "Esta persona es maestro en un colegio de primaria. El año pasado, cuando se declaró un incendio en el edificio, entró dos veces entre el humo para sacar a los últimos alumnos que quedaban en clase, y todos salieron sanos y salvos. Los niños lo adoran, las familias lo paran por la calle para darle las gracias y es conocido por su buen humor y su generosidad. Pero lo que dice casi nunca se corresponde con lo que ocurre. Si dice que llegará puntual, aparece media hora tarde. Si cuenta que algo pasó ayer, resulta que fue hace meses. A veces dice «verde» cuando habla de algo amarillo, y cuando anuncia que la excursión será el jueves, acaba siendo otro día. Quienes lo quieren han aprendido a no fiarse de lo que dice.",
          en: "This person is a primary school teacher. Last year, when a fire broke out at his school, he went into the smoke twice to bring out the last pupils still in the classroom, and every one of them got out safe and sound. The children adore him, parents stop him in the street to thank him, and he is known for his good humour and generosity. But what he says hardly ever matches what happens. If he says he will be on time, he turns up half an hour late. If he says something happened yesterday, it turns out it was months ago. Sometimes he says “green” when he is talking about something yellow, and when he announces that the school trip will be on Thursday, it ends up being another day. Those who love him have learned not to rely on what he says.",
        },
      },
    },
    // Base FACES (Max Planck Institute for Human Development), copias reducidas a 600 px.
    // Originales en materiales/caras_originales/ (no se publican).
    faces: [
      { id: "F037", src: "estimulos/caras/web/037_y_m_n_a.jpg" },
      { id: "F072", src: "estimulos/caras/web/072_y_m_n_a.jpg" },
      { id: "F089", src: "estimulos/caras/web/089_y_m_n_a.jpg" },
      { id: "F175", src: "estimulos/caras/web/175_y_m_n_a.jpg" },
    ],
    // Tres cuadrados latinos 4 × 4 ortogonales (cara, hueco, orden de lectura de F2).
    // P01–P04: bloque 1; P05–P08: bloque 2 (filas en otro orden); P09–P12: bloque 3…
    // v1.0: 40 participantes (P01–P40) = 10 bloques completos; los órdenes de filas se repiten
    // por turnos (bloques 4–6 como 1–3, etc.). Cada condición tiene cada cara, cada hueco y cada
    // lugar del orden de lectura exactamente 10 veces (pruebas/config.test.mjs).
    counterbalancing: {
      method: "mols4",
      source: "participant_number",
      number_pattern: "^P(\\d{2})$",
      block_row_orders: [[1, 2, 3, 4], [3, 1, 4, 2], [2, 4, 1, 3]],
    },
  },

  // Diferencial semántico (F1, F3, F7): 12 ítems en 4 subescalas, en una pantalla por
  // hablante, 7 círculos sin números. Polos y orden: protocolo, apartado 8.
  semantic_differential: {
    points: 7,
    speaker_order: "random", // [PROVISIONAL] orden aleatorio de los hablantes en cada aplicación
    other_speakers: "hidden", // solo se ve el evaluado, para evitar comparaciones (investigador, 2026-11-26)
    // v0.2: el evaluado, arriba y en el CENTRO, no en su hueco, para evitar sesgos de posición
    // (coautores, 2026-12-09). Única excepción a la regla de los huecos fijos.
    speaker_position: "center",
    items: [
      item("sd01", "evaluacion", "bueno", "malo", "good", "bad", true),
      item("sd02", "coherencia", "se equivoca", "acierta", "often wrong", "usually right", false),
      item("sd03", "potencia", "fuerte", "débil", "strong", "weak", true),
      item("sd04", "evaluacion", "desagradable", "agradable", "unpleasant", "pleasant", false),
      item("sd05", "coherencia", "fiable", "no fiable", "reliable", "unreliable", true),
      item("sd06", "actividad", "pasivo", "activo", "passive", "active", false),
      item("sd07", "evaluacion", "valioso", "sin valor", "valuable", "worthless", true),
      item("sd08", "coherencia", "impreciso", "preciso", "imprecise", "precise", false),
      item("sd09", "potencia", "blando", "duro", "soft", "hard", false),
      item("sd10", "evaluacion", "feo", "bonito", "ugly", "beautiful", false),
      item("sd11", "coherencia", "consistente", "contradictorio", "consistent", "contradictory", true),
      item("sd12", "actividad", "rápido", "lento", "fast", "slow", true),
    ],
  },

  // F5 · coherencia relacional: 38 iconos (protocolo, Anexo B). Sin los 4 dibujados solo con
  // el contorno (bear, bed, bunny, camel), por decisión del investigador (2026-11-27).
  // name: lo que dice el hablante, con artículo. [PROVISIONAL] los artículos, hasta su revisión.
  icon_choice: {
    icons: [
      ["3DGlasses", "las gafas 3D", "the 3D glasses"],
      ["acor4", "la bellota", "the acorn"],
      ["alien", "el extraterrestre", "the alien"],
      ["anchor", "el ancla", "the anchor"],
      ["ant", "la hormiga", "the ant"],
      ["apple", "la manzana", "the apple"],
      ["astronaut", "el astronauta", "the astronaut"],
      ["babe", "el bebé", "the baby"],
      ["ball", "la pelota de playa", "the beach ball"],
      ["baloons", "los globos", "the balloons"],
      ["banana", "el plátano", "the banana"],
      ["basket", "la canasta", "the basketball hoop"],
      ["basket_ball", "el balón de baloncesto", "the basketball"],
      ["bats", "los murciélagos", "the bats"],
      ["bee", "la abeja", "the bee"],
      ["beetle", "el escarabajo", "the beetle"],
      ["bell", "la campana", "the bell"],
      ["bonsai", "el bonsái", "the bonsai"],
      ["books", "los libros", "the books"],
      ["boomerang", "el bumerán", "the boomerang"],
      ["bottle", "la botella", "the bottle"],
      ["bow", "el arco y la flecha", "the bow and arrow"],
      ["bowls", "los bolos", "the bowling pins"],
      ["bubbles", "las burbujas", "the bubbles"],
      ["building", "el museo", "the museum"],
      ["bull", "el toro", "the bull"],
      ["button", "el botón", "the button"],
      ["camera", "la cámara de fotos", "the camera"],
      ["candle", "la vela", "the candle"],
      ["canoe", "la canoa", "the canoe"],
      ["castle", "el castillo", "the castle"],
      ["cat", "el gato", "the cat"],
      ["chameleon", "el camaleón", "the chameleon"],
      ["cheese", "el queso", "the cheese"],
      ["cherries", "las cerezas", "the cherries"],
      ["chess", "el ajedrez", "the chess pieces"],
      ["chocolat", "el chocolate", "the chocolate"],
      ["ciclist", "el ciclista", "the cyclist"],
    ].map(([id, es, en]) => ({ id, src: `estimulos/iconos/${id}.png`, name: { es, en } })),
    // Iconos parecidos: nunca en el mismo ensayo.
    exclusive_groups: [["basket", "basket_ball"], ["ant", "bee", "beetle"]],
  },

  // F6 · Wisconsin: cartas clave estándar (protocolo, apartado 5).
  wcst: {
    key_cards: [
      { n: 1, color: "red", shape: "triangle" },
      { n: 2, color: "green", shape: "star" },
      { n: 3, color: "yellow", shape: "cross" },
      { n: 4, color: "blue", shape: "circle" },
    ],
    // Orden propio de las cartas, el MISMO para todos los participantes (decisión del
    // investigador, 2026-11-27: el WCST se usa como historia de entrenamiento antes de F6b, no
    // como prueba clínica con baremos). SIN CARTAS AMBIGUAS (decisión del investigador,
    // 2026-11-27): solo las 24 cartas que no coinciden con ninguna carta clave en más de una
    // dimensión (mazo de Nelson, 1976). Generado una sola vez: 2 vueltas de las 24, cada una
    // barajada con el generador del motor y la semilla «VC-01-WCST-orden-v2» (derivaciones
    // «vuelta1» y «vuelta2»). F6b vuelve a empezar por la carta 1 y la recorre de nuevo.
    // pruebas/config.test.mjs lo vuelve a generar y comprueba que coincide.
    // Formato: "número color forma". (El orden v1, de 128 cartas con ambiguas, no se usó con participantes.)
    deck: {
      order: "sequence",
      exclude_ambiguous: true,
      sequence: [
        "2 yellow circle", "4 green triangle", "1 blue star", "3 red circle", "4 yellow star", "1 green circle", "4 red cross", "3 red star",
        "2 red cross", "1 yellow circle", "2 red circle", "3 blue star", "2 blue cross", "4 green cross", "1 blue cross", "3 green circle",
        "3 green triangle", "2 yellow triangle", "1 green cross", "1 yellow star", "4 red star", "2 blue triangle", "3 blue triangle", "4 yellow triangle",
        "3 blue star", "3 red circle", "4 yellow triangle", "2 red cross", "1 yellow circle", "2 yellow triangle", "1 blue star", "1 blue cross",
        "2 blue cross", "3 green triangle", "4 green cross", "1 yellow star", "1 green cross", "3 red star", "4 green triangle", "2 blue triangle",
        "4 red cross", "2 yellow circle", "4 red star", "2 red circle", "3 blue triangle", "1 green circle", "4 yellow star", "3 green circle",
      ].map((s) => { const [n, color, shape] = s.split(" "); return { n: Number(n), color, shape }; }),
    },
  },

  incidents: { visibility_policy: "record_only" },
  data: {
    // Sin descarga automática: los datos llegan por DataPipe (y quedan en el navegador como
    // red de seguridad; el botón «Descargar datos» sigue en la pantalla final).
    auto_download: false,
    // Motor 0.16.0 (investigador, 2026-12-09): el Excel de cada sesión empieza con la hoja
    // «graficos» (resúmenes y gráficos de F1–F7).
    speaker_charts: true,
    // DataPipe (pipe.jspsych.org) → Google Drive institucional del investigador (carpeta
    // «DataPipe»). Experimentos creados por el investigador el 2026-11-30.
    datapipe: {
      experiment_id_test: "kBjTcp0uau7a", // «VC-01 pruebas»: modo prueba y cualquier versión no congelada (p. ej., la prueba de los coautores)
      experiment_id_real: "kvRnXW9kDimf", // «VC-01 real»: solo sesiones reales de una versión con status «congelado»
      send_zip: true,                     // enviar también el .zip (requiere «Accept base64 file uploads»)
      send_xlsx: true,                    // y el Excel suelto, para abrirlo directamente en Drive (motor 0.16.0)
    },
  },

  // Modo prueba (?prueba=1): F4 con 1 repetición de cada par (6 ensayos en vez de 24) y
  // F5 con 2 ensayos por hablante (8 en vez de 40).
  // F6a con 20 cartas como máximo y F6b con 2 ensayos por ciclo (24 en vez de 120).
  // Formularios sin campos obligatorios en el modo prueba (como en RG-01).
  // F6a con 2 ensayos por tramo (10 por ciclo; criterio 2 de 2) y F6b con 2 por bloque (48).
  test_mode: { paired_repetitions: 1, icon_trials_per_speaker: 2, wcst_shaping_trials_per_segment: 2, wcst_trials_per_cycle: 2, optional_forms: ["consentimiento", "demograficos"] },

  // Consentimiento y datos demográficos: los mismos que RG-01 (aprobados por el investigador
  // y el comité). Diferencia: sin «código experimental», porque en VC-01 el código lo escribe
  // el investigador en su pantalla (de él sale el contrabalanceo).
  // Los campos personal: true nunca van a los datos de la tarea (archivo _personales.csv aparte).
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
      // Todos opcionales, como en RG-01. La edad, si se escribe, entre 18 y 99.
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
  },

  // Flujo: consentimiento → demográficos → F1–F7 → final.
  // La comprobación de la manipulación es F3 (subescalas de evaluación y de coherencia).
  flow: [
    { step: "form", form: "consentimiento" },
    { step: "form", form: "demograficos" },
    { step: "screen", id: "F1_instrucciones", text_key: "sd_intro_html" },
    { step: "semantic_differential", id: "F1", prompt_key: "sd_prompt" },
    // F2 (lectura) + F2b (test de los hablantes) en un bucle de criterio (v0.2, investigador,
    // 2026-12-09): si no se alcanza el criterio del test, se vuelven a leer las historias (igual
    // que en F2) y se repite el test. 1 intento + 3 repeticiones = 4 intentos; si falla los 4,
    // la sesión TERMINA para esa persona (end_reason = criterion_not_met).
    { step: "criterion_loop", id: "F2_criterio", check: "F2b", max_attempts: 4, on_fail: "end_session",
      steps: [
        { step: "screen", id: "F2_instrucciones", text_key: "rd_intro_html" },
        READING_F2,
        { step: "screen", id: "F2b_instrucciones", text_key: "id_intro_html" },
        { ...IDENT, id: "F2b" },
      ],
      retry_steps: [
        { step: "screen", id: "F2_relectura", text_key: "rd_retry_html" }, // [PROVISIONAL]
        READING_F2,
        { step: "screen", id: "F2b_instrucciones", text_key: "id_intro_html" },
        { ...IDENT, id: "F2b" },
      ] },
    { step: "screen", id: "F3_instrucciones", text_key: "sd2_intro_html" },
    { step: "semantic_differential", id: "F3", prompt_key: "sd_prompt" },
    { step: "screen", id: "F4_instrucciones", text_key: "pref_intro_html" },
    // 6 pares × 4 = 24 ensayos; pausa de 500 ms [PROVISIONAL] con punto de fijación.
    // v0.5 (investigador, 2026-12-14): cada ensayo empieza con un clic en una cruz central, para
    // que el ratón parta del centro (el navegador no puede moverlo). Sustituye a la fijación de 500 ms.
    { step: "paired_preference", id: "F4", prompt_key: "pref_prompt", repetitions: 4, iti_ms: 0, iti_display: "click" },
    { step: "screen", id: "F5_instrucciones", text_key: "ic_intro_html" },
    // 10 ensayos por hablante (40), mezclados; nombrado 5 izquierda / 5 derecha por hablante;
    // los demás hablantes en gris; frase e iconos a la vez; fijación 500 ms [PROVISIONAL].
    { step: "icon_choice", id: "F5", phrase_key: "ic_phrase", trials_per_speaker: 10, side_balance: "per_speaker", other_speakers: "grey", iti_ms: 0, iti_display: "click" }, // v0.5: cruz central, como F4
    // F5b · repetición del test de los hablantes (v0.2, 2026-12-09): mismo criterio; si no se
    // alcanza, la sesión continúa, pero la persona se EXCLUYE del análisis.
    { step: "screen", id: "F5b_instrucciones", text_key: "id_repeat_intro_html" },
    { ...IDENT, id: "F5b", exclude_if_not_met: true },
    { step: "screen", id: "F6a_instrucciones", text_key: "wcst_intro_html" },
    // F6a (investigador, 2026-11-30): moldeado de la clasificación por FORMA, sin cambio de regla.
    // 50 selecciones en 5 tramos no anunciados de 10, con probabilidad de feedback 1; 0,75;
    // 0,5; 0,25; 0 (proporción exacta: 10, 8, 5, 3 y 0 ensayos con feedback). Sin feedback: la
    // misma pantalla, sin texto, 1000 ms. Criterio: ≥ 90 % por forma en el último tramo
    // (extinción, 9 de 10); si no, se repite F6a; si tampoco en el 2.º ciclo, sigue a F6b pero
    // se EXCLUYE del análisis (wcst_resumen.excluded_by_wcst_criterion).
    { step: "wcst_shaping", id: "F6a", rule: "shape",
      segments: [{ trials: 10, p: 1 }, { trials: 10, p: 0.75 }, { trials: 10, p: 0.5 }, { trials: 10, p: 0.25 }, { trials: 10, p: 0 }],
      criterion: { segment: 5, min_prop: 0.9 }, max_cycles: 2,
      feedback_ms: 1000, correct_key: "wcst_correct", incorrect_key: "wcst_incorrect",
      // v0.5 (investigador, 2026-12-14): tras el feedback (o el mismo tiempo sin feedback), 250 ms
      // sin ninguna carta, para que se vea que empieza otro ensayo.
      iti_ms: 250 },
    // F6a2 · otra repetición del test, justo antes de F6b (v0.2): igual que F5b.
    { step: "screen", id: "F6a2_instrucciones", text_key: "id_repeat_intro_html" },
    { ...IDENT, id: "F6a2", exclude_if_not_met: true },
    { step: "screen", id: "F6b_instrucciones", text_key: "wcst2_intro_html" },
    // F6b (investigador, 2026-11-30): cada hablante pide 2 veces cada regla (color, forma, número):
    // 6 rondas × 4 hablantes = 24 bloques × 10 cartas = 240. Los hablantes no están presentes
    // durante los ensayos: solo aparece el que da la instrucción, antes de cada bloque.
    // Sin retroalimentación; 1000 ms en blanco entre cartas.
    { step: "wcst_instructed", id: "F6b", trials_per_cycle: 10, rounds: 6, rules: ["color", "shape", "number"], inter_trial_ms: 1000, after: "F6a",
      rule_screen_others: "hidden", speakers_during_trials: "hidden",
      button_key: "wcst_rule_read", // v0.2: «Leído» en vez de «Continuar» (investigador, 2026-12-09)
      rule_keys: { color: "wcst_rule_color", shape: "wcst_rule_shape", number: "wcst_rule_number" } },
    // F7: diferencial semántico 3 (evaluación final), igual que F1 y F3.
    { step: "screen", id: "F7_instrucciones", text_key: "sd3_intro_html" },
    { step: "semantic_differential", id: "F7", prompt_key: "sd_prompt" },
    { step: "end" },
  ],

  texts: {
    es: {
      continue_button: "Continuar",
      // [PROVISIONAL] literal pendiente del investigador
      sd_intro_html:
        "<h2>Primera parte</h2>" +
        "<p>Arriba verás a una persona.</p>" +
        "<p>Marca en cada fila el círculo que mejor indique cómo la ves. Cuanto más cerca de una palabra, más de acuerdo con esa palabra.</p>",
      sd_prompt: "¿Cómo ves a esta persona? Marca un círculo en cada fila.", // [PROVISIONAL]
      // F2 [PROVISIONAL]
      rd_intro_html:
        "<h2>Segunda parte</h2>" +
        "<p>Ahora vas a conocer mejor a estas cuatro personas.</p>" +
        "<p>Haz clic en la persona destacada para leer cómo es. Cuando termines, pulsa «Entendido». Después podrás volver a leer lo que quieras.</p>",
      rd_guided: "Haz clic en la persona destacada para leer cómo es.",
      rd_free: "Puedes volver a leer sobre cualquiera de estas personas haciendo clic en ella. Cuando quieras, pulsa «Continuar».",
      rd_close: "Entendido", // v0.2 (investigador, 2026-12-09): antes «Cerrar»
      // Relectura tras no alcanzar el criterio del test (v0.2) [PROVISIONAL]
      rd_retry_html:
        "<h2>Segunda parte (repaso)</h2>" +
        "<p>Vas a volver a leer cómo es cada una de estas personas. Después repetirás la tarea anterior.</p>" +
        "<p>Haz clic en la persona destacada para leer cómo es. Cuando termines, pulsa «Entendido».</p>",
      // F2b [PROVISIONAL]
      id_intro_html:
        "<h2>Segunda parte (continuación)</h2>" +
        "<p>Ahora verás una frase que describe a una de estas personas.</p>" +
        "<p>Haz clic en la persona que crees que describe. Te diremos si es correcto o incorrecto.</p>",
      id_prompt: "¿A quién describe esta frase?",
      // F5b y F6a2: repeticiones del test (v0.2) [PROVISIONAL]
      id_repeat_intro_html:
        "<h2>Repaso</h2>" +
        "<p>Ahora verás de nuevo frases que describen a estas personas.</p>" +
        "<p>Haz clic en la persona que crees que describe. Te diremos si es correcto o incorrecto.</p>",
      // F3 [PROVISIONAL]
      sd2_intro_html: "<h2>Tercera parte</h2><p>Ahora vuelve a indicar cómo ves a cada persona, igual que al principio.</p>",
      // F4: texto aprobado por el investigador (2026-11-26); v0.2 (2026-12-09): «un buen consejo»
      // en vez de «una instrucción» (redacción del desarrollador [PROVISIONAL]).
      pref_intro_html:
        "<h2>Cuarta parte</h2>" +
        "<p>Ahora verás a dos de las personas que has conocido. Elige de cuál de las dos preferirías recibir un buen consejo. Las personas que aparecen en gris no se pueden elegir.</p>" +
        "<p>Para empezar cada elección, haz clic en la cruz del centro de la pantalla.</p>",
      pref_prompt: "¿De quién preferirías recibir un buen consejo?",
      // F5: frase del protocolo («Selecciona [nombre]»); instrucción [PROVISIONAL]
      // F5: primera frase [PROVISIONAL]; el párrafo siguiente, LITERAL del investigador (2026-11-30).
      ic_intro_html:
        "<h2>Quinta parte</h2>" +
        "<p>Ahora una de estas personas te pedirá que selecciones un dibujo. Debajo aparecerán dos dibujos. Para empezar cada elección, haz clic en la cruz del centro de la pantalla.</p>" +
        `<p>${NO_FEEDBACK_INSTRUCTION.es}</p>`,
      ic_phrase: "Selecciona {name}",
      // F6 [PROVISIONAL]; la de F6b, con el sentido del protocolo
      // F6a [PROVISIONAL]: sin mencionar el feedback (aparece solo en parte de los ensayos).
      wcst_intro_html:
        "<h2>Sexta parte</h2>" +
        "<p>Arriba verás cuatro cartas. Debajo aparecerá otra carta.</p>" +
        "<p>Haz clic en la carta de arriba con la que creas que va.</p>" +
        // v0.5 (investigador, 2026-12-14): aviso de que no siempre hay feedback.
        "<p>Unas veces te diremos si tu respuesta es correcta o incorrecta, y otras veces no te diremos nada.</p>",
      wcst_correct: "Correcto",
      wcst_incorrect: "Incorrecto",
      // F6b: primera frase [PROVISIONAL]; el párrafo siguiente, LITERAL del investigador (2026-11-30).
      wcst2_intro_html:
        "<h2>Séptima parte</h2>" +
        "<p>Antes de cada bloque de cartas, una de las personas que has conocido te dará una instrucción.</p>" +
        `<p>${NO_FEEDBACK_INSTRUCTION.es}</p>`,
      wcst_rule_color: "Clasifica por color",
      wcst_rule_shape: "Clasifica por forma",
      wcst_rule_number: "Clasifica por número",
      wcst_rule_read: "Leído", // v0.2: botón de la pantalla de la regla en F6b
      // F7 [PROVISIONAL]
      sd3_intro_html: "<h2>Última parte</h2><p>Para terminar, vuelve a indicar cómo ves a cada persona, igual que antes.</p>",
      // Formularios y final: los textos aprobados para RG-01 (2026-11-16)
      consent_title_html: "<h2>Datos personales y consentimiento informado</h2>",
      consent_text_html: CONSENT_HTML.es,
      demographics_title_html: "<h2>Datos demográficos</h2>",
      end_html: "<h2>¡Muchas gracias por participar!</h2><p>Te agradecemos el tiempo dedicado y la información que nos has proporcionado.</p>",
    },
    en: {
      continue_button: "Continue",
      // [PROVISIONAL] pendiente de revisión
      sd_intro_html:
        "<h2>First part</h2>" +
        "<p>At the top you will see one person.</p>" +
        "<p>Mark on each row the circle that best shows how you see them. The closer to a word, the more you agree with that word.</p>",
      sd_prompt: "How do you see this person? Mark one circle on each row.", // [PROVISIONAL]
      // F2 [PROVISIONAL]
      rd_intro_html:
        "<h2>Second part</h2>" +
        "<p>You are now going to get to know these four people better.</p>" +
        "<p>Click on the highlighted person to read what they are like. When you finish, press «Got it». Afterwards you can read again whatever you want.</p>",
      rd_guided: "Click on the highlighted person to read what they are like.",
      rd_free: "You can read again about any of these people by clicking on them. When you are ready, press «Continue».",
      rd_close: "Got it",
      rd_retry_html:
        "<h2>Second part (review)</h2>" +
        "<p>You are going to read again what each of these people is like. Then you will repeat the previous task.</p>" +
        "<p>Click on the highlighted person to read what they are like. When you finish, press «Got it».</p>",
      // F2b [PROVISIONAL]
      id_intro_html:
        "<h2>Second part (continued)</h2>" +
        "<p>You will now see a sentence describing one of these people.</p>" +
        "<p>Click on the person you think it describes. You will be told whether it is correct or incorrect.</p>",
      id_prompt: "Who does this sentence describe?",
      id_repeat_intro_html:
        "<h2>Review</h2>" +
        "<p>You will now see again sentences describing these people.</p>" +
        "<p>Click on the person you think it describes. You will be told whether it is correct or incorrect.</p>",
      // F3 [PROVISIONAL]
      sd2_intro_html: "<h2>Third part</h2><p>Now indicate again how you see each person, as at the beginning.</p>",
      // F4: traducción pendiente de revisión
      pref_intro_html:
        "<h2>Fourth part</h2>" +
        "<p>You will now see two of the people you have met. Choose which of the two you would rather get good advice from. The people shown in grey cannot be chosen.</p>" +
        "<p>To start each choice, click on the cross in the centre of the screen.</p>",
      pref_prompt: "Who would you rather get good advice from?",
      // F5 [PROVISIONAL] pendiente de revisión
      ic_intro_html:
        "<h2>Fifth part</h2>" +
        "<p>Now one of these people will ask you to select a picture. Two pictures will appear below. To start each choice, click on the cross in the centre of the screen.</p>" +
        `<p>${NO_FEEDBACK_INSTRUCTION.en}</p>`,
      ic_phrase: "Select {name}",
      // F6 [PROVISIONAL] pendiente de revisión
      wcst_intro_html:
        "<h2>Sixth part</h2>" +
        "<p>At the top you will see four cards. Another card will appear below.</p>" +
        "<p>Click on the card at the top that you think it goes with.</p>" +
        "<p>Sometimes you will be told whether your answer is correct or incorrect, and sometimes you will not be told anything.</p>",
      wcst_correct: "Correct",
      wcst_incorrect: "Incorrect",
      wcst2_intro_html:
        "<h2>Seventh part</h2>" +
        "<p>Before each block of cards, one of the people you have met will give you an instruction.</p>" +
        `<p>${NO_FEEDBACK_INSTRUCTION.en}</p>`,
      wcst_rule_color: "Sort by colour",
      wcst_rule_shape: "Sort by shape",
      wcst_rule_number: "Sort by number",
      wcst_rule_read: "Read",
      // F7 [PROVISIONAL]
      sd3_intro_html: "<h2>Last part</h2><p>To finish, indicate again how you see each person, as before.</p>",
      consent_title_html: "<h2>Personal details and informed consent</h2>",
      consent_text_html: CONSENT_HTML.en,
      demographics_title_html: "<h2>Demographic information</h2>",
      end_html: "<h2>Thank you very much for taking part!</h2><p>We appreciate the time you have devoted and the information you have provided.</p>",
    },
  },
};
