# Registro de cambios del motor común

Cada versión del motor indica qué se añadió, qué estudio lo pidió y si afecta a estudios anteriores. Un estudio congelado lleva su propia copia del motor, así que estos cambios nunca alteran un estudio publicado.

## 0.22.1 · 2026-12-17

**Motivo:** EXPLI-03. El investigador pide que las imágenes se vean con su proporción natural y todas más o menos igual de grandes, en lugar de estiradas como en PsychoPy.

- **`display.corners.fit: "equal_area"`:** cada imagen conserva su proporción y todas tienen la misma superficie.
  - El lado del cuadrado equivalente se calcula una vez con las dimensiones reales de todas las imágenes del estudio, para que la más alargada quepa justo en la casilla (su lado largo = `size`).
  - El tamaño es el mismo en todas las fases. La zona en la que se puede hacer clic sigue siendo la casilla entera.
- **Pruebas:** `motor022.test.mjs` valida el valor nuevo.

**Estudios anteriores:** nada cambia (la opción solo actúa si se pide). Comprobado con el script de comparación con el 0.21.0 (ver `base/ESTADO.md`).

## 0.22.0 · 2026-12-17

**Motivo:** EXPLI-03, una replicación sistemática de Expli_02 (el TFM de Sara Colakoglu, programado en PsychoPy). La tarea de Sara debe reproducirse tal cual con el motor del laboratorio. Plan aprobado (modo Plan).

Todo lo nuevo es **opcional**: solo actúa si la configuración lo pide.

- **4 alternativas en las esquinas** (`phase.layout: "corners"` y `display.corners: {x, y, size}`):
  - las medidas van en alturas de ventana desde el centro, como las unidades `height` de PsychoPy;
  - en una ventana estrecha, la distancia horizontal se limita para que la imagen quepa entera;
  - `display.corners.fit`: `"contain"` (por defecto) conserva la proporción de la imagen; `"stretch"` la estira hasta el cuadrado, como PsychoPy con un `size` cuadrado (las imágenes de Expli_02 no son cuadradas);
  - el orden de `positions` es arriba izquierda, arriba derecha, abajo izquierda y abajo derecha;
  - `response.position_label` vale `top_left`, `top_right`, `bottom_left` o `bottom_right`.
- **Imágenes con ejemplares:**
  - `options[o].stimulus.images` da una imagen por ejemplar;
  - el ensayo muestra el ejemplar de su fila de la tabla;
  - se precargan todas antes de empezar; si una falla, no se puede iniciar la sesión.
- **Tabla de ensayos** (`positions: "table"` con `position_table: [{positions, exemplar}]`):
  - se baraja en cada bloque con el flujo aleatorio de posiciones (semilla registrada);
  - `trials_per_block` debe ser múltiplo de las filas;
  - en el modo prueba se toman las primeras *n* filas barajadas.
- **Pasos antes de los estímulos** (`trial.pre_stimulus: [{display: "fixation" | "blank", ms}]`). Sirve para el ensayo de PsychoPy: cruz de 500 ms, blanco de 100 ms y estímulos. Registra `pre_stimulus_onset`.
- **Marcador:**
  - `display.balance_position: "bottom"`;
  - `display.balance_key`, un texto con `{balance}`, p. ej. «Tienes {balance} puntos»;
  - `display.balance_visible: "with_options"`: el marcador solo se ve con las alternativas.
- **Final de bloque:** en `block_end_feedback`, `fixation_ms`, `blank_ms` y `hide_balance` (cruz, blanco y mensaje sin marcador). Registra `block_feedback_fixation_onset` y `block_feedback_blank_onset`.
- **Pantalla antes de cada bloque** (`phase.block_start_screen`):
  - `text_key` o `text_key_by_group`, un texto por grupo;
  - `advance: "click_text"` (clic sobre el texto), `"button"` o `"space"`;
  - `instruction_id` o `instruction_id_by_group`, que pasa a ser la instrucción vigente.
  
  Además, `phase.clear_instruction: true` deja sin instrucción vigente las respuestas de una fase (evento `instruction_cleared`).
- **Formularios:**
  - `form.submit_delay_ms`: el botón aparece pasado ese tiempo;
  - `field.note`: frase debajo del campo.
- **Cuenta atrás:** `countdown.lead_ms`, tiempo con solo el texto antes del primer número.
- **Códigos de prueba** (`participant.test_id_pattern`, que exige `id_source: "setup"`):
  - con un código que lo cumple, la sesión es de prueba (archivos `PRUEBA_`, experimento de pruebas de DataPipe y aviso «MODO PRUEBA») pero **no se acorta**;
  - se registra `test_session_by_code`;
  - en `runner.js`, «sesión de prueba» y «sesión acortada» (`?prueba=1`) son ahora dos cosas distintas.
- **Datos:**
  - `trial_start` lleva `layout` y `exemplar`, y `response` lleva `exemplar` y `stimulus_file`, solo en las fases que los usan;
  - la tabla `ensayos` gana `option_top_left`… `option_bottom_right`, `exemplar` y `response_stimulus_file`, solo en los estudios con esquinas o ejemplares;
  - entradas nuevas en el diccionario.
- **Gráfico del Excel:** `data.choice_chart.series` agrupa alternativas en una línea (p. ej., «Casa / Perro»), con su nombre y su marcador.
- **Estilos:** solo clases nuevas (`lab-choice-corners`, `lab-option-img`, `lab-header-bottom`, `lab-block-start`, `lab-click-text`, `lab-field-note`).
- **Pruebas:** `motor022.test.mjs` (6), con la configuración `pruebas/configuraciones/esquinas.config.js`.

**Estudios anteriores:** sin estas opciones, nada cambia. Lo comprobado:
- 154 pruebas de `base` superadas (148 + 6).
- Script de comparación con la copia del 0.21.0, con la fecha fijada y la versión del motor neutralizada. Con las configuraciones de prueba (PIL-01, RG-01, forzados, hablantes, EQ) y las reales de RG-01, VC-01 y EQ-01, coinciden:
  - la validación y la huella;
  - en los estudios con fases de elección, los eventos, el `.zip` y el `.xlsx` de una sesión simulada, real y en modo prueba, **byte a byte**.

## 0.21.0 · 2026-12-16

**Motivo:** EQ-01 v0.3. El investigador pide tres cosas:
- que la equivalencia se supere con el 90 % en cada tipo de relación;
- un Excel por participante con tablas y figuras APA de cada fase, incluidos el TR y su inversa en aciertos y errores;
- una fila resumen por participante para hacer las gráficas de grupo.

Plan aprobado (modo Plan).

- **Criterio por tipo de relación en las pruebas:**
  - `criterion.min_correct_per_type` exige un mínimo de aciertos en cada tipo (EQ-01: 11/12 en cada uno de los 8 tipos de la equivalencia). Se puede combinar con `min_correct`; entonces deben cumplirse los dos.
  - `criterion.reference_min_correct` es un criterio global que solo se registra (EQ-01: 87/96, el del piloto).
  - `mts_block_end` lleva `type_counts`, `min_type_correct`, `met_per_type`, `met_global` y `met_reference`.
  - En el modo prueba, el mínimo por tipo se reescala, redondeando hacia arriba, a los ensayos de cada tipo que salieron. El de referencia, al tope.
- **Tablas:**
  - tabla nueva `igualacion_tipos`: aciertos, mínimo exigido, si lo cumple, y TR y 1/TR en aciertos y errores, por tipo y ejecución;
  - columnas de criterio en `igualacion_bloques`;
  - `mts_outcome_reference` y `mts_outcome_reference_iteration` en `sesiones`.
- **Fila resumen del participante** (`resumen_participante`, hoja y `_resumen_participante.csv`; `datos/resumen-participante.js`):
  - una fila con columnas fijas, calculadas a partir de la configuración: las ejecuciones máximas de cada bloque salen de los bucles del flujo;
  - incluye resultado, ensayos, criterio y % por tipo de cada ejecución, escalera, TR y 1/TR por fase, y las valoraciones;
  - las columnas son las mismas en todas las sesiones, así que los archivos se apilan.
- **Hoja «resumen» con tablas y figuras APA** (`data.mts_charts`, con nombres de fase opcionales en `labels`; `datos/graficos-igualacion.js`). Es la primera hoja del libro:
  - **tablas:** resumen de la sesión, resumen por fase, % por tipo de cada prueba, TR y 1/TR, y valoración;
  - **figuras:** % de aciertos y ensayos por fase, escalera de feedback, pruebas por tipo, TR y 1/TR (aciertos frente a errores) y valoración por fila.
- **Estilo APA en `xlsx.js`** (`style: "apa"`):
  - sin título dentro del gráfico; «Figura n» y el título, en las celdas de encima;
  - sin cuadrícula; tipografía Aptos; grises;
  - celdas en Aptos, con negrita y cursiva.

  Opciones nuevas de los gráficos: `tickLblSkip`, `noMarkers` y `yFormat`. En APA, las líneas llevan cada una su trazo (continuo, discontinuo, punteado…), y las figuras de una sola serie no tienen leyenda.
- **Comprobado en Microsoft Excel:** el libro de una sesión de EQ-01 (recorrido en Chrome sin ventana) se abre con la hoja «resumen» la primera. Sus 10 figuras se exportaron como imagen y se revisaron.
- **Pruebas:** `motor021.test.mjs` (5).

**Estudios anteriores:** sin estas opciones, nada cambia.
- 148 pruebas de `base` superadas.
- El `.xlsx` de una sesión real de PIL-01 es idéntico byte a byte con el 0.20.0 y con el 0.21.0.
- Huellas de RG-01 y VC-01 iguales; sus carpetas, idénticas por SHA-256.

## 0.20.0 · 2026-12-15

**Motivo:** EQ-01 v0.2. El investigador, tras probar la v0.1, quiere bajar el feedback poco a poco y sin anunciar fases, en lugar de los bloques de 100 %, 50 % y 0 % separados por «continuar». Plan aprobado (modo Plan).

- **Bloque con escalera de feedback** (`criterion: {staircase: {advance_run, back_errors}}`, `feedback_steps` y `max_trials`; `block_type = "staircase"`):
  - un único bloque recorre los escalones de `feedback_steps` (EQ-01: 1; 0,75; 0,5; 0,25; 0) sin anunciarlos;
  - **sube** cuando cada relación (A1–B, A2–B, A3–B) lleva `advance_run` aciertos seguidos en sus propios ensayos;
  - **baja** con `back_errors` errores seguidos en una misma relación (en el primer escalón no se baja);
  - **las rachas vuelven a 0** en cada cambio de escalón;
  - **termina** al cumplir el criterio de avance en el último escalón (`criterion`, `criterion_met` TRUE) o al llegar a `max_trials` (`max`, FALSE);
  - el feedback se decide al azar en cada ensayo con la probabilidad del escalón;
  - la hoja de ensayos se genera de nuevo cada vez que se agota, así que las posiciones siguen equilibradas.
- **Registro:** `feedback_step` en `mts_trial_start`; evento `mts_step_change` (escalón de origen y de destino, `direction` `advance` o `back`, relación del retroceso, ensayo); resumen en `mts_block_end`.
- **Tablas:**
  - `feedback_step` en `igualacion_ensayos`;
  - `final_step`, `max_step_reached`, `n_step_advances` y `n_step_backs` en `igualacion_bloques`;
  - tabla nueva **`igualacion_escalones`**: una fila por visita a un escalón, con ensayos, aciertos, feedback programado, TR de aciertos y errores, y cómo salió (`advance`, `back`, `criterion` o `max`, con la relación del retroceso).
- **Modo prueba:** `test_mode.mts_staircase_run` reduce las dos rachas; `mts_max_trials` no se aplica a la escalera.
- **Validación** en lenguaje llano: `feedback_steps` (al menos 2, entre 0 y 1); rachas enteras ≥ 1; `max_trials` obligatorio; no se combina con `feedback_p`, `repetitions` ni otros criterios.
- **Pruebas:** `escalera.test.mjs` (6). Las reglas se recalculan a mano desde los eventos y se comparan, ensayo a ensayo, con los cambios del motor. Cubren:
  - el caso de todo correcto;
  - el retroceso y la imposibilidad de bajar del escalón 1;
  - el tope de 504;
  - un retroceso a mitad y la recuperación;
  - el feedback reproducible;
  - el flujo de EQ-01 v0.2, con B–A como barrera y el 2.º entrenamiento empezando en el 100 %;
  - la validación y el modo prueba.

**Estudios anteriores:** sin `criterion.staircase`, nada cambia.
- 143 pruebas de `base` superadas: las 137 anteriores y 6 nuevas.
- Huellas de RG-01 (`62c1482b44a6…`) y VC-01 (`3cb5ea4095cc…`) iguales; sus carpetas, idénticas por SHA-256.
- Las columnas nuevas de `igualacion_bloques` quedan vacías en los bloques sin escalera.

## 0.19.0 · 2026-12-14

**Motivo:** EQ-01 (clases de equivalencia generalizadas y tipo de estímulo), para el pilotaje de Amanda. Plan aprobado por el investigador (modo Plan).

**Igualación a la muestra simultánea**

- **Qué es y dónde está:** apartado `matching_to_sample` y pasos `mts_block` y `mts_loop`. El núcleo está en `nucleo/igualacion.js` y la presentación en `presentacion/igualacion.js`.
- **El ensayo:**
  - la muestra en el centro; al pulsarla, 3 comparaciones en 3 de las 4 esquinas;
  - tamaños y posiciones en alturas de ventana (`stimulus_size`, `sample_position`, `corner_positions`);
  - cada imagen conserva su proporción;
  - fondo blanco.
- **Las hojas de ensayos** se generan a partir de reglas por bloque:
  - `relations`, `trials_per_relation`, `repetitions` y `feedback_p`;
  - `positions`: `all_placements` (las 24 colocaciones) o `balanced_correct` (la correcta, lo mismo en cada esquina);
  - cada repetición de la hoja se baraja de nuevo, a partir de la semilla.
- **Criterios** (`criterion`):
  - `{consecutive: n}`: n aciertos seguidos, con el contador desde 0 en cada bloque, o el máximo de hoja × repeticiones;
  - `{min_correct: n}`: prueba que se pasa completa y se evalúa al final; con `stop_at_criterion: true` se detiene al alcanzarlo, como el piloto;
  - sin `criterion`: el bloque se pasa entero.
- **Feedback** al azar en cada ensayo, con probabilidad `feedback_p`. El texto se elige al azar entre los de `feedback_keys`. Sin feedback, la misma pantalla en blanco.
- **Bucles anidados** (`mts_loop`, 2 niveles como máximo):
  - `until`: el bloque que, al superarse, termina el bucle;
  - `max_iterations`: al agotarlas, la sesión sigue;
  - `only_iteration` en un paso: solo se hace en esa vuelta.
- **Una sola respuesta por ensayo:** todo clic que no cuenta se registra como `input_ignored`, con su motivo. El doble clic no puede crear ensayos nulos.
- **Clasificación final calculada por el programa** (`matching_to_sample.outcome`): columnas `mts_outcome`, `mts_outcome_iteration`, `mts_outer_iterations` y `mts_inner_loop_iterations` en `sesiones`.
- **Tablas nuevas:** `igualacion_ensayos`, `igualacion_bloques` e `igualacion_relaciones`, con el diccionario en español y en inglés.
- **Tiempo de reacción** (petición del investigador; variable dependiente de EQ-01):
  - **En cada ensayo:** `choice_latency_ms`, desde que aparecen las comparaciones hasta el clic, y su inversa `choice_inverse_rt_per_s` (1/TR, por segundo).
  - **En bloques y relaciones,** por separado para aciertos y errores: `rt_mean_*_ms`, `rt_median_*_ms` e `inverse_rt_mean_*_per_s`.
  - **Una advertencia, recogida en el diccionario:** la inversa no es una medida de velocidad motora.
- **Registro compacto:** 4 eventos por ensayo, unos 1,4 KB.
  - **Medido** en las pruebas: el peor caso de EQ-01 (5.136 ensayos) ocupa 7,05 MB.
  - **Consecuencia:** el guardado en el navegador (~5 MB) cubre unos 3.500 ensayos; por encima, la pantalla final avisa del error de guardado, pero el envío y la descarga funcionan desde la memoria.
- **Imágenes precargadas** de todos los sets, uno por grupo (`stimulus_sets`). El grupo elegido decide el set, y un fallo de carga impide iniciar la sesión.

**Valoración hedónica**

- **Qué es y dónde está:** apartado `hedonic_rating` y paso `hedonic_rating`. El núcleo está en `nucleo/valoracion.js` y la presentación en `presentacion/valoracion.js`.
- **La barra:** de `min` a `max` en pasos de `step`, con marcas en `ticks`, rótulos `label_keys` y el número elegido si `show_value` está activado.
- **El tirador:** no aparece hasta el primer clic o toque; después se arrastra o se vuelve a pulsar.
- **«Continuar»:** se activa tras el primer clic.
- **El orden:** aleatorio en cada aplicación.
- **Tabla `valoracion`:** valor, latencia del primer clic y de «Continuar», y ajustes.

**Otros cambios**

- **Pantallas con barra espaciadora:** `screen` admite `advance: "space"`; sin botón, con `method: "key:space"`, y la repetición automática de una tecla mantenida no cuenta.
- **Modo prueba:**
  - `test_mode.mts_consecutive`: aciertos seguidos del criterio;
  - `test_mode.mts_max_trials`: máximo por bloque; las pruebas reescalan su mínimo hacia arriba, por ejemplo 22/24 → 11/12.
- **Pruebas:** `igualacion.test.mjs` (18, una de ellas de tiempos de reacción) y `valoracion.test.mjs` (5), con la configuración `pruebas/configuraciones/eq.config.js` y SVG sintéticos.
- **Presentación comprobada** en el recorrido de EQ-01 en Chrome sin ventana (ver su `ESTADO.md`).

**Estudios anteriores:** nada cambia sin estos apartados.
- 137 pruebas de `base` superadas: las 114 anteriores y 23 nuevas.
- La huella de RG-01 es la misma con el 0.18.0 y con el 0.19.0 (`62c1482b44a6…`), y también la de VC-01 (`3cb5ea4095cc…`). Las dos configuraciones siguen siendo válidas.
- Las carpetas de VC-01 y RG-01 no se tocaron: 828 y 326 archivos, idénticos por SHA-256 antes y después.

## 0.18.0 · 2026-12-14

**Motivo:** VC-01 v1.0. El investigador pide que en la primera página no se vea ningún dato del experimento.

- **`setup_screen: "discreet"`:** la primera página solo muestra el idioma, el código y «Iniciar sesión».
  - Mantiene los avisos imprescindibles: los errores que impiden empezar, las sesiones anteriores sin descargar o sin enviar, y «MODO PRUEBA» en el modo prueba.
  - Oculta el identificador y la versión del estudio, el motor, la huella, el destino de los datos, el navegador, el contrabalanceo y los enlaces.
  - Un código no válido da «Código no válido.», sin explicar el patrón.
  - **La pantalla completa del investigador** se ve añadiendo `?info=1` al enlace (también con `?prueba=1&info=1`).
  - Sin la clave (o con `"full"`), como antes.
- **Pruebas:** `motor018.test.mjs` (validación). La presentación se comprueba en el recorrido de VC-01.

**Estudios anteriores:** sin `setup_screen`, nada cambia.

## 0.17.0 · 2026-12-14

**Motivo:** VC-01 v0.5, a petición del investigador tras revisar la v0.4:
- en F6a, sin una pausa entre ensayos, un ensayo sin feedback parecía que «no había pasado nada»;
- en F4 y F5, cada ensayo debe empezar con el ratón en el centro.

- **`wcst_shaping.iti_ms`** (opcional):
  - tras el feedback, o tras el mismo tiempo sin feedback, desaparecen todas las cartas durante `iti_ms` y después llega la carta nueva;
  - mientras, las cartas no se pueden pulsar;
  - eventos `wcst_iti_onset` y `wcst_iti_offset`;
  - sin el campo, como antes.
- **`iti_display: "click"`** en `paired_preference` e `icon_choice`:
  - el navegador no puede mover el puntero, así que cada ensayo empieza con una cruz «+» en el centro de la ventana, en la que hay que hacer clic (`startCross` en `presentacion/hablantes.js`);
  - sustituye a la pausa con fijación (`iti_ms` no se usa);
  - la latencia de la elección se sigue midiendo desde que aparecen las opciones;
  - eventos `start_cross_onset` y `start_cross_click` (latencia y modalidad); un segundo clic no cuenta.
- **Validación** de los dos campos. **Pruebas:** `motor017.test.mjs` (2). La presentación se comprueba en el recorrido de VC-01.

**Estudios anteriores:** sin estos valores, nada cambia.

## 0.16.1 · 2026-12-14

**Motivo:** VC-01 v0.4. Las historias de F2 pasan a 129–147 palabras.

- **Estilo:** el bocadillo de lectura (`.lab-reading-bubble`) pasa de 44rem a 62rem de ancho como máximo. Con 44rem, la historia más larga llegaba a 23 px del borde inferior en una ventana de 1366 × 768, y en un portátil real (con la barra del navegador) habría que desplazar la página. Los bocadillos de F5 y F6b no cambian.
- **Sin cambios de lógica ni de datos.**

**Estudios anteriores:** solo VC-01 usa la lectura de textos. La huella de RG-01 no cambia.

## 0.16.0 · 2026-12-09

**Motivo:** VC-01 v0.2, a petición del investigador:
- análisis visuales de los datos importantes en el Excel;
- que los datos lleguen bien a Drive y se puedan abrir allí directamente.

- **Hoja «graficos»** (`datos/graficos-hablantes.js`):
  - se activa con `data.speaker_charts: true`;
  - es la primera hoja del libro, con tablas pequeñas de resumen y, al lado de cada una, un gráfico nativo de Excel en escala de grises;
  - gráficos: diferencial (uno por subescala; series F1, F3, F7), tiempo de lectura, test de los hablantes (ensayos y errores por test e intento), preferencia, coherencia relacional, moldeado (aciertos por tramo y ciclo, en líneas), seguimiento de la instrucción por hablante y regla, y seguimiento de la regla entrenada;
  - solo aparecen los de las tareas hechas.
- **`datos/xlsx.js`:**
  - gráficos de categorías (`categoryChartXML`: columnas agrupadas o líneas con marcadores);
  - hojas de cuadrícula (`grid`) con varios gráficos anclados;
  - sin estas hojas, el libro es el mismo byte a byte (numeración de gráficos compatible).
- **DataPipe:** `data.datapipe.send_xlsx: true` envía también el `.xlsx` suelto, en base64, para abrirlo en Drive sin descomprimir el `.zip`. `buildExportPackage` devuelve además `xlsx`.
- **Pruebas:**
  - `graficos-hablantes.test.mjs` (5):
    - los valores de cada gráfico, iguales a los de las tablas y a las celdas de la hoja;
    - 6 gráficos en una sesión terminada por criterio;
    - estructura del libro y XML bien formado;
    - `send_xlsx`;
    - validación.
  - `datapipe.test.mjs`, actualizado (`sendXlsx` en el destino).
  - **Comprobación externa:** dos libros generados con datos reales de recorridos se abrieron con Microsoft Excel (automatizado, sin ventana): 11 y 6 gráficos reconocidos, con sus series; se exportaron como imágenes y se revisaron.

**Estudios anteriores:** sin `speaker_charts` ni `send_xlsx`, nada cambia (pruebas de `grafico.test.mjs` y huella de RG-01 superadas).

## 0.15.0 · 2026-12-09

**Motivo:** VC-01 v0.2, a petición de los coautores:
- en el diferencial, el evaluado en el centro, para evitar sesgos de posición;
- si no se supera el test de los hablantes tras leer las historias, releer y repetir hasta 4 intentos y, si no, terminar la sesión;
- repeticiones del test que no paran la sesión, pero excluyen del análisis.

- **Diferencial:** `semantic_differential.speaker_position` (`slot` por defecto o `center`).
  - Con `center` se dibuja un solo hueco centrado (`renderCenterSpeaker` en `presentacion/hablantes.js`), del mismo tamaño que los de la fila.
  - `sd_screen_onset` lleva `speaker_position: "center"`.
- **Paso `criterion_loop`** (`createCriterionLoop` en `nucleo/identificacion.js`; `criterionLoopStep` en `presentacion/runner.js`):
  - intento 1 con `steps` e intentos siguientes con `retry_steps`;
  - al final de cada intento se lee del registro si el test `check` alcanzó el criterio;
  - si se agotan los intentos con `on_fail: "end_session"`, `session.finish("criterion_not_met")`; los pasos que quedan se saltan y se llega a la pantalla final (guardado, DataPipe y descarga como siempre);
  - eventos `criterion_loop_attempt_start` y `criterion_loop_end`;
  - la sesión expone `attemptInfo` ({loop_id, attempt}), que llevan los eventos de lectura y de identificación del intento. Cada intento del test sortea sus bloques con su propio flujo aleatorio.
- **`speaker_identification`:** `exclude_if_not_met` (`ident_end.excluded`).
- **Datos:**
  - `attempt` en `lecturas`, `identificacion` e `identificacion_resumen` (una fila por intento);
  - `excluded_by_ident_criterion` en `identificacion_resumen`;
  - en `sesiones`, `excluded_by_criterion`, solo si el estudio tiene criterios de exclusión;
  - `end_reason` admite `criterion_not_met`.
- **Validación:** `criterion_loop` (pasos admitidos, `check`, `max_attempts`, `on_fail`); ids repetidos solo en `retry_steps`; `speaker_position`.
- **Pruebas:** `bucle.test.mjs` (7):
  - falla 2 y pasa en el 3.er intento;
  - falla 4 → `criterion_not_met`;
  - pasa a la 1.ª;
  - exclusión sin parar;
  - sin bucle, los eventos no cambian;
  - diferencial centrado;
  - validación.

**Estudios anteriores:** sin estos campos y pasos, los eventos no cambian (comprobado en las pruebas). Las tablas `identificacion` e `identificacion_resumen` (solo VC-01) ganan las columnas `attempt` y `excluded_by_ident_criterion`, vacías. La huella de RG-01 es la misma.

## 0.14.0 · 2026-11-30

**Motivo:** VC-01, a petición del investigador tras probar el 0.13.0:
- caras más grandes;
- F6a rediseñado como moldeado de una regla fija (forma) con feedback decreciente y criterio de paso;
- F6b con las tres reglas dos veces por hablante y sin hablantes durante los ensayos.

- **Caras más grandes:** alto de los huecos `clamp(115px, 23vh, 250px)` (antes `clamp(90px, 17vh, 190px)`). El diferencial y las cartas son algo más compactos, para que todo siga cabiendo en 1366 × 768.
- **Paso `wcst_shaping`** (`createWcstShapingPhase`, `shapingSchedule` y `roundHalfUp` en `nucleo/wcst.js`; `wcstShapingStep` en `presentacion/wcst.js`):
  - regla fija `rule`, sin cambios de regla;
  - tramos no anunciados (`segments: [{trials, p}]`). En cada tramo llevan feedback exactamente round(trials · p) ensayos (redondeo hacia arriba en el ,5), en posiciones barajadas por ciclo y tramo;
  - con feedback, «Correcto/Incorrecto» según la regla; sin feedback, la misma pantalla sin texto durante el mismo tiempo (`wcst_blank_onset`/`wcst_blank_offset`);
  - criterio (`criterion: {segment, min_prop}`): si no se alcanza, se repite el ciclo hasta `max_cycles`; si tampoco, `excluded` = TRUE (se sigue, pero se excluye del análisis);
  - el 2.º ciclo empieza otra vez en la carta 1;
  - en el modo prueba, `test_mode.wcst_shaping_trials_per_segment`.
- **`wcst_instructed`:**
  - `rules` (lista de reglas) con `rounds` múltiplo de su número: cada hablante da cada regla rounds / reglas veces, en orden aleatorio;
  - `rule_screen_others` (`grey`/`hidden`) y `speakers_during_trials` (`active`/`hidden`);
  - columna `follows_f6a_rule`.
  - Sin estos campos, el comportamiento es el del 0.13.0 (comprobado: con 3 rondas y 3 reglas salen los mismos ciclos).
- **Datos:**
  - tabla nueva `wcst_moldeado` (por ciclo: aciertos y feedback por tramo, criterio);
  - `wcst`: `shaping_cycle`, `segment`, `segment_p`, `feedback_scheduled` y `follows_f6a_rule`;
  - `wcst_resumen`: `mode`, `n_cycles`, `criterion_met` y `excluded_by_wcst_criterion`;
  - `wcst_instrucciones_resumen`: `n_follow_f6a_rule` y `prop_follow_f6a_rule`.
- **Pruebas:** `wcst.test.mjs` (+5): feedback exacto por tramo, criterio en el ciclo 1, repetición y paso en el ciclo 2, exclusión tras 2 ciclos con F6b igualmente, modo prueba y validación.

**Estudios anteriores:** sin estos pasos y campos, nada cambia, salvo el tamaño de las caras, que solo usa VC-01. La huella de RG-01 y las tablas de PIL-01 son las mismas.

## 0.13.0 · 2026-11-27

**Motivo:** VC-01, antes del piloto, a petición del investigador:
- quitar las cartas ambiguas del Wisconsin;
- reforzar la asociación cara–texto, por miedo a que sea débil para producir efectos en las tareas siguientes.

- **Cartas no ambiguas** (`nucleo/wcst.js`):
  - `isAmbiguousCard` (coincide con alguna carta clave en 2 o más dimensiones) y `unambiguousDeck` (las 24 restantes, el mazo del WCST modificado de Nelson);
  - nuevo `wcst.deck.exclude_ambiguous`: con `shuffled`, vueltas de 24; con `sequence`, la validación rechaza cualquier carta ambigua.
- **Lectura mínima en la vuelta guiada:** nuevo `guided_min_ms` en `speaker_reading`.
  - «Cerrar» está desactivado hasta pasado ese tiempo desde que el bocadillo es visible.
  - Un cierre antes de tiempo se registra como `input_ignored` con `reading_too_early`.
  - Evento `reading_close_enabled`.
- **Paso `speaker_identification`** (entrenamiento a criterio; `nucleo/identificacion.js` y `presentacion/identificacion.js`):
  - descripción breve de un hablante (`speakers.conditions.<H>.short_description`) y elección entre los 4, en sus huecos;
  - «Correcto/Incorrecto» durante `feedback_ms`;
  - bloques de 4 (cada descripción una vez, en orden aleatorio);
  - termina con `criterion_blocks` bloques seguidos sin error o con `max_blocks` bloques.
  - Tablas `identificacion` e `identificacion_resumen`, en el diccionario. Eventos: ver `GLOSARIO.md`.
- **Pruebas:** `identificacion.test.mjs` (4) nueva; `wcst.test.mjs` (+1) y `lectura.test.mjs` (+1).

**Estudios anteriores:** sin estos campos ni pasos, nada cambia. La huella de RG-01 y las tablas de PIL-01 son las mismas.

## 0.12.0 · 2026-11-27

**Motivo:** VC-01, parte (d) de 4: F6, el Wisconsin (WCST). F6a es la versión estándar con retroalimentación; en F6b cada hablante da una regla y no hay retroalimentación.

- **Apartado `wcst`** (`nucleo/wcst.js`):
  - `key_cards`: 4 cartas clave {n, color, shape}, distintas en cada dimensión;
  - `deck.order`: `"sequence"` (lista fija en `deck.sequence`, p. ej. la publicada) o `"shuffled"` (las 64 cartas barajadas en cada vuelta, reproducible).
  - Hay un solo mazo por sesión: la carta k es la misma en F6a y F6b.
- **Paso `wcst_feedback` (F6a):**
  - claves: `rule_sequence`, `category_criterion`, `max_categories`, `max_cards`, `feedback_ms`, `correct_key` e `incorrect_key`;
  - la regla cambia sin aviso tras el criterio de aciertos seguidos (una categoría);
  - se registran todas las coincidencias, si es correcto, la categoría, los aciertos seguidos y el error perseverativo (definición simple: error que coincide con la regla de la categoría anterior).
- **Paso `wcst_instructed` (F6b):**
  - claves: `trials_per_cycle`, `rounds`, `inter_trial_ms`, `rule_keys` y `after` (id del F6a anterior);
  - ciclos por rondas: en cada ronda, cada hablante una vez, y cada hablante con las 3 reglas en orden aleatorio;
  - la regla aparece en un bocadillo del hablante con «Continuar» y se mide el tiempo de lectura;
  - ensayos sin retroalimentación, con `follows_instruction`, `ambiguous` (coincide en más de una dimensión) e `instructed_equals_last_f6a_rule`;
  - entre cartas, la carta de respuesta desaparece durante `inter_trial_ms`.
- **Pantalla** (`presentacion/wcst.js`):
  - cartas dibujadas en SVG (`cardSVG`);
  - fila de hablantes arriba, las 4 cartas clave (se responde con un clic) y la carta de respuesta debajo;
  - «Correcto/Incorrecto» en verde o rojo en F6a.
- **Modo prueba:** `test_mode.wcst_max_cards` y `test_mode.wcst_trials_per_cycle`.
- **Datos:** tablas `wcst` (por ensayo, F6a y F6b), `wcst_resumen` (F6a) y `wcst_instrucciones_resumen` (F6b, por condición × regla y en total, también solo con los ensayos no ambiguos), en el diccionario. Con un `wcst_feedback` sin hablantes, las tablas también se generan. Eventos: ver `GLOSARIO.md`.
- **Pruebas:** `pruebas/wcst.test.mjs` (6), con secuencias de respuestas calculadas a mano carta a carta (cambio de regla, contador que vuelve a 0, 6 categorías, final por cartas, 4 errores perseverativos, ambigüedad, rondas).

**Estudios anteriores:** sin `wcst`, nada cambia. La huella de RG-01 y las tablas de PIL-01 son las mismas.

## 0.11.0 · 2026-11-27

**Motivo:** VC-01, parte (c) de 4: F5, coherencia relacional. Un hablante dice «Selecciona [nombre]» y se elige entre dos iconos, el nombrado y otro.

- **Apartado `icon_choice`** (`nucleo/iconos.js`):
  - iconos con `id`, `src` y nombre es/en (con artículo: «la vela»);
  - `exclusive_groups`: grupos de iconos parecidos que nunca van juntos en un ensayo.
- **Paso `icon_choice`:**
  - claves: `phrase_key` (frase con `{name}`), `trials_per_speaker`, `side_balance` (`per_speaker`: mitad izquierda y mitad derecha con cada hablante; o `random`), `other_speakers` (`grey`/`hidden`), `iti_ms` e `iti_display`;
  - construcción de los ensayos:
    - las apariciones se reparten entre los iconos lo más igual posible (⌊n/k⌋, y +1 a los iconos sorteados);
    - se forman pares sin el mismo icono ni dos parecidos (con reparación por intercambio);
    - se sortea cuál es el nombrado en cada par;
    - los ensayos de todos los hablantes se mezclan.
  - todo con flujos aleatorios propios derivados de la semilla.
  - La validación comprueba de antemano que hay forma de formar los pares.
- **Pantalla** (`presentacion/iconos.js`):
  - el hablante activo y los demás en gris, con el bocadillo (el mismo de F2, ahora `.lab-bubble-down` y `placeBubble` en `presentacion/hablantes.js`) y los dos iconos, que aparecen a la vez;
  - tras elegir, la fijación;
  - los iconos se precargan antes de empezar.
- **Modo prueba:** `test_mode.icon_trials_per_speaker`.
- **Datos:** tablas `coherencia_relacional` (por ensayo; `chose_named`) y `coherencia_relacional_resumen` (proporción de elección del nombrado y latencias por condición), en el diccionario. Eventos: ver `GLOSARIO.md`.
- **Pruebas:** `pruebas/iconos.test.mjs` (5). La configuración de prueba incluye 6 iconos SVG y F5.

**Estudios anteriores:** sin `icon_choice`, nada cambia. La huella de RG-01 y las tablas de PIL-01 siguen siendo idénticas.

## 0.10.0 · 2026-11-26

**Motivo:** VC-01, parte (b) de 4: F2 (lectura de los textos de los hablantes) y F4 (preferencia por pares). Además, tras probar F1, el investigador pidió que en el diferencial no se vean los demás hablantes, para evitar comparaciones.

- **Diferencial:** nuevo campo obligatorio `semantic_differential.other_speakers`:
  - `"hidden"`: los demás huecos quedan vacíos, aunque siguen ocupando su sitio;
  - `"grey"`: se ven en gris, como en el 0.9.0.

  `sdSlotStates` en `nucleo/diferencial.js`.
- **Textos de los hablantes:** `speakers.conditions.<H>.text = { es, en }`. Son obligatorios si el flujo tiene `speaker_reading`.
- **Paso `speaker_reading`** (`nucleo/lectura.js`, `presentacion/lectura.js`):
  - primera vuelta guiada en el orden de lectura contrabalanceado: solo se puede abrir el hablante que toca, y los demás están en gris;
  - después, relectura libre de cualquiera, sin límite de tiempo;
  - el texto sale en un bocadillo bajo el hablante, con la flecha hacia su hueco y el botón «Cerrar»;
  - «Continuar» solo con los 4 leídos;
  - se registra cada apertura y su duración, desde que aparece el bocadillo hasta «Cerrar».
- **Paso `paired_preference`** (`nucleo/preferencia.js`, `presentacion/preferencia.js`):
  - todos los pares de condiciones × `repetitions`, en orden aleatorio reproducible;
  - los 2 del par son elegibles en sus huecos y los otros en gris;
  - la elección no se señala; después hay una pausa de `iti_ms` con punto de fijación (`iti_display: "fixation"`) o en blanco;
  - `test_mode.paired_repetitions` acorta la fase en el modo prueba.
- **Datos:**
  - tablas nuevas `lecturas`, `lecturas_resumen`, `preferencias` y `preferencias_resumen` (con la proporción de elección y el puesto en la ordenación, con empates al puesto medio), todas en el diccionario;
  - eventos nuevos: ver `GLOSARIO.md`.
- **Pruebas:** `lectura.test.mjs` (4) y `preferencia.test.mjs` (4) nuevas; `diferencial.test.mjs` (+1). La configuración de prueba `hablantes.config.js` incluye textos, F2 y F4.

**Estudios anteriores:** sin estos apartados, nada cambia. La huella de RG-01 es la misma (`62c1482b44a6…`), y las tablas y el diccionario de una sesión de PIL-01 son idénticos a los del 0.8.0. **VC-01 con el 0.9.0:** con el 0.10.0, su configuración necesita `other_speakers`.

## 0.9.0 · 2026-11-26

**Motivo:** VC-01 (valencia × coherencia del hablante). Parte (a) de 4: contrabalanceo de hablantes, fila fija de hablantes y diferencial semántico. Las partes (b) lectura de textos y preferencia por pares, (c) coherencia relacional y (d) Wisconsin vendrán en versiones siguientes.

- **Estudios sin fases de elección.** Si el flujo (`flow`) no tiene pasos `phase`, `options`, `phases`, `contingencies`, `display` y `session_end` son opcionales, y solo se piden los textos `continue_button` y `end_html`. Con pasos `phase`, todo se valida exactamente igual que antes (`usesChoicePhases` en `nucleo/config.js`).
- **Hablantes** (`speakers`, nuevo apartado; `nucleo/hablantes.js`):
  - 4 condiciones (`conditions`, con atributos libres como `valence` o `coherence`) y 4 caras (`faces`);
  - contrabalanceo `mols4`: tres cuadrados latinos 4 × 4 ortogonales (cara, hueco y orden de lectura), con una fila por participante según su número (`number_pattern`, p. ej. `^P(\d{2})$`) y el orden de filas de cada bloque de 4 (`block_row_orders`);
  - la asignación se calcula **una sola vez** en `session.start()`, queda en el evento `speakers_assigned` y es inmutable (`session.speakers`). Ninguna fase la recalcula;
  - pantalla del investigador: muestra el número, el bloque y la fila mientras se escribe el código, y no deja empezar si el código no da un número;
  - las caras se precargan antes de empezar; si una no carga, la sesión no puede iniciarse.
- **Fila de hablantes** (`presentacion/hablantes.js`): 4 huecos fijos arriba, en todas las pantallas de tarea, con los estados `empty`, `inactive` (gris y bloqueado; el clic se registra como `input_ignored`), `active` y `selectable` (para las fases siguientes).
- **Diferencial semántico** (`semantic_differential`, nuevo apartado y paso del flujo; `nucleo/diferencial.js` y `presentacion/diferencial.js`):
  - ítems bipolares con su subescala y `reverse`; `points` impar (7);
  - una pantalla por hablante, con el evaluado activo y los demás en gris, y los ítems con círculos sin números;
  - «Continuar» se activa con todos los ítems respondidos; antes se puede corregir;
  - orden de los hablantes aleatorio, con un flujo propio derivado de la semilla y del id de la aplicación, o de izquierda a derecha (`speaker_order`).
- **Datos:** tablas `hablantes`, `diferencial` (aplicación × hablante × ítem: valor bruto, valor recodificado, clics, correcciones, latencias y modalidad) y `diferencial_subescalas` (medias recodificadas). Solo aparecen si el estudio tiene hablantes. La tabla `sesiones` añade `participant_number`, `cb_block` y `cb_row`. Todas las columnas nuevas están en el diccionario (es/en). Eventos nuevos: ver `GLOSARIO.md`.
- **Pruebas:** `pruebas/hablantes.test.mjs` (8) y `pruebas/diferencial.test.mjs` (5), con la configuración de prueba `pruebas/configuraciones/hablantes.config.js` (caras SVG de prueba en `configuraciones/estimulos/`).

**Estudios anteriores:** sin `speakers` ni `semantic_differential`, nada cambia. Su configuración se valida igual, su huella (`config_hash`) es la misma (comprobado con la configuración real de RG-01: `62c1482b44a6…` con el motor 0.8.0 y con el 0.9.0) y su paquete de datos tiene las mismas hojas y columnas.

## 0.8.0 · 2026-11-23

**Motivo:** petición del investigador para la v1.0 de RG-01: en la primera pantalla no debe verse nada del diseño ni del objetivo del experimento (por enlace, la abre el propio participante); y marcadores más grandes en el gráfico del Excel.

- **Pantalla de entrada (pantalla del investigador):** el encabezado muestra solo el identificador del estudio (`study.id`), sin `study.title`. La fila «Ensayos (fase: bloques × ensayos)» solo aparece en el modo prueba. El título sigue en la configuración y en los datos.
- **Gráfico del Excel:** nuevo parámetro opcional `data.choice_chart.marker_size` (entero de 2 a 72, en puntos). Sin él, 7, como en la 0.7.0.
- **Pruebas:** `pruebas/grafico.test.mjs` (+1 prueba y comprobaciones de validación de `marker_size`).

**Estudios anteriores:** sin `marker_size`, el `.xlsx` es idéntico al de la 0.7.0. La pantalla de entrada de cualquier estudio con este motor deja de mostrar el título y el diseño (solo con el motor 0.8.0; las copias anteriores no cambian).

## 0.7.0 · 2026-11-19

**Motivo:** petición del investigador para RG-01: en el Excel de resultados de cada participante, una hoja que muestre visualmente las elecciones de cada bloque, con una estética seria y académica como la de su figura de referencia.

- **Gráfico de elecciones por bloque** (`data.choice_chart`). El `.xlsx` del paquete gana una hoja **`grafico`** (la primera, la que se ve al abrir el libro) con dos cosas:
  - **Una tabla:** una fila por bloque de elección libre, con su número global, el nombre de la fase y las elecciones de cada alternativa.
  - **Un gráfico de Excel de verdad (editable):**
    - X = bloques; Y = frecuencia de elección (de 0 a los ensayos por bloque);
    - una línea por alternativa, con un marcador de la forma indicada (`markers`, p. ej. círculo, triángulo, cuadrado);
    - líneas verticales discontinuas entre fases y el nombre de cada fase encima (`phase_labels`);
    - título = código del participante;
    - sin cuadrícula, en negro y grises.

  Los bloques de ensayos forzados no aparecen.
- `datos/xlsx.js`: escritura de gráficos de dispersión en DrawingML (dibujo, gráfico, relaciones y tipos de contenido), sin dependencias. Las series apuntan a las celdas de la hoja y llevan los valores en caché. `datos/paquete.js`: `buildChoiceChartSheet`.
- **Pruebas:** `pruebas/grafico.test.mjs` (4 pruebas):
  - las partes del archivo y sus relaciones;
  - XML bien formado;
  - valores del gráfico iguales a las tablas;
  - separadores, rótulos y leyenda;
  - sin `choice_chart`, el `.xlsx` no cambia.
- **No comprobado aquí:** la apertura en Microsoft Excel (no está en este ordenador de trabajo); la comprueba el investigador.

**Estudios anteriores:** sin `data.choice_chart`, el `.xlsx` es idéntico al de la 0.6.0.

## 0.6.0 · 2026-11-16

**Motivo:** etapa 3. El investigador pasará RG-01 por enlace, con los participantes acompañados, y guardará los datos en Google Drive con DataPipe. DataPipe ya no admite experimentos nuevos en OSF.

- **Envío a DataPipe** (`data.datapipe`, `datos/envio-datapipe.js`):
  - **Qué se envía:** al terminar la sesión, los mismos archivos que se descargan (paquete `.zip`, archivos propios del estudio, datos personales) más el registro bruto en texto (`_bruto.json`), que llega aunque falle el `.zip`. Los `.csv` y el `.json` van como texto (`POST /api/data/`), con el BOM de los CSV; el `.zip`, en base64 (`POST /api/base64/`, solo si `send_zip: true`; exige «Accept base64 file uploads» en DataPipe).
  - **Nombres:** todos llevan el identificador de la sesión, porque DataPipe rechaza nombres repetidos.
  - **Respuestas:** 201 (guardado), 202 (en cola) y `FILE_EXISTS` (ya estaba) cuentan como enviados. Cualquier otra respuesta es un error, que se muestra.
  - **Sin bibliotecas nuevas:** son peticiones web normales a la API documentada (pipe.jspsych.org/docs/api, consultada el 2026-11-16).
- **Destino:** experimento de **PRUEBAS** (`experiment_id_test`) para el modo prueba y para cualquier versión no congelada; experimento **REAL** (`experiment_id_real`) solo para sesiones reales de una versión congelada. Una versión congelada sin `experiment_id_real` no puede iniciarse.
- **Pantalla del investigador:** fila «Datos al terminar» (destino y descarga).
- **Pantalla final:** estado del envío archivo por archivo y botón «Reintentar el envío» si falla. Los datos siguen guardados en el navegador y la descarga funciona como antes.
- **Sesiones pendientes:** al abrir el estudio, las sesiones cerradas sin enviar se envían solas, igual que las no descargadas se descargan solas. «Recuperar datos» tiene la columna «Enviada» y el botón «Enviar a DataPipe», que usa la configuración guardada con la sesión.
- `datos/paquete.js`: `buildRawJSON` (el mismo registro bruto que va en el `.zip`). `datos/almacen-local.js`: `findPendingSessions` y `markSent`.
- **Pruebas:** `pruebas/datapipe.test.mjs` (6 pruebas, con DataPipe simulado).

**Estudios anteriores:** sin `data.datapipe` no se envía nada y todo funciona como en la 0.5.0.

## 0.5.0 · 2026-11-16

**Motivo:** peticiones del investigador para la primera versión definitiva de RG-01 (idioma elegido por el investigador; la regla se pasa con un botón) y el arreglo pendiente del guardado en el navegador.

- **Idioma elegido por el investigador** (`languages_available`, p. ej. `["es", "en"]`): la pantalla del investigador muestra «Idioma del participante» junto al grupo. `language` es el idioma seleccionado de entrada. El idioma elegido se registra en `session_start.language`. La huella (`config_hash`) no cambia con el idioma: es la de `config.js` tal como está escrito. La página se marca con ese idioma (`<html lang>`). Sin `languages_available`, todo funciona como antes.
- **Pantalla del personaje con botón** (paso `speech`, `advance: "button"`, botón con `button_key` o `continue_button`): se avanza con un botón, como en las demás pantallas, y no con la barra espaciadora. El tiempo de lectura se registra igual (`screen_continue`, `method = button`). La barra espaciadora (`advance_key: " "`) sigue disponible.
- **Guardado en el navegador (pendiente del 2026-11-16, punto 1 de `base/ESTADO.md`):**
  - al abrir un estudio, las sesiones interrumpidas que se descargan solas son solo las del **mismo estudio y la misma versión**. Antes se filtraba solo por estudio;
  - «Recuperar datos» muestra el motor con que se hizo cada sesión y marca con ⚠ las de otro motor: su registro bruto se descarga intacto, pero las tablas se recalculan con el motor de la página.
  - Las claves del almacenamiento no cambian, así que las sesiones guardadas con motores anteriores siguen apareciendo.
- **Pruebas:** `pruebas/motor050.test.mjs` (4 pruebas).

**Estudios anteriores:** sin cambios de comportamiento si no usan `languages_available` ni `advance: "button"`. Lo único que cambia es el filtro por versión de la descarga automática de sesiones interrumpidas: ya no recoge sesiones de otras versiones del mismo estudio.

## 0.4.0 · 2026-11-16

**Motivo:** Grupo 2 de RG-01 («Exposición forzada»), pedido por el investigador: ensayos forzados con las demás figuras bloqueadas, que se pueden repetir a elección del participante, con el marcador a 0 al empezar cada repetición y antes del experimento.

Añadido (todo opcional; un estudio que no lo use funciona igual que con la 0.3.0):

- **Ensayos forzados** (`phases[].forced`): lista por bloque y por ensayo con la única alternativa disponible. Las demás se ven atenuadas (opacidad 0,25) y bloqueadas. Un clic sobre ellas se registra como `input_ignored` con `reason = option_locked` y el ensayo sigue abierto. Las contingencias, el feedback, la fijación y el «+X» funcionan igual. En modo prueba, una fase forzada no se acorta (solo se aplican las reducciones de tiempos).
- **Tramo repetible** (paso `repeat` del flujo, con `steps`, `repeat_button_key` y `continue_button_key`): ejecuta sus pasos y termina con dos botones, sin más texto. «Repetir» vuelve a ejecutar exactamente lo mismo (misma secuencia, mismas posiciones); «continuar» sigue el flujo. Sin límite de repeticiones. Eventos `repetition_start`, `repeat_choice` y `repeat_end`; los eventos de dentro llevan `repeat_id` y `repetition`. El tramo lo gestiona el motor, no jsPsych: para jsPsych es un único paso, y `presentacion/plugin.js` no cambia. Dentro se admiten `form`, `countdown`, `screen`, `phase` y `reset_balance`.
- **Puesta a 0 del saldo** (paso `reset_balance`): el saldo disponible pasa a 0. Se registra `balance_reset` con el saldo anterior. Las pendientes no se tocan.
- **Numeración:** las fases forzadas no consumen la numeración del diseño. Los ensayos y bloques libres conservan sus números (p. ej., 1–180) aunque haya una fase forzada antes. Los forzados, y cualquier ensayo o bloque ejecutado más de una vez, reciben números únicos a continuación del último libre. `session.beginTrial` devuelve el ensayo con su número definitivo.
- **Datos:** columnas nuevas, con su entrada en el diccionario:
  - en `ensayos`: `block_index_global`, `trial_kind`, `forced_option` y `repetition`;
  - en `bloques`: `block_kind` y `repetition`;
  - en `formularios`: `repetition`;
  - en `sesiones`: `n_forced_trials_planned` y `n_balance_resets`.
  `n_trials_planned` cuenta solo los ensayos libres. Las tablas emparejan ensayos y bloques por `block_index_global`; con datos anteriores, que no lo llevan en los ensayos, se empareja por fase y bloque, como antes.
- **Pruebas:** `pruebas/forzados.test.mjs` (9 pruebas, con saldos calculados a mano: «+0», «+0», «+30», «+20» y marcador −6, 0, 24, 40) y la configuración `pruebas/configuraciones/forzados.config.js`.

**Estudios anteriores:** PIL-01 (motor 0.2.3, en la organización anterior) y RG-01 (motor 0.3.0) no se ven afectados hasta que se actualice su motor. Con esta versión, un estudio sin ensayos forzados ni tramos repetibles produce los mismos ensayos, consecuencias y saldos. Las tablas ganan columnas, pero las existentes no cambian.

## 0.3.0 · 2026-11-16

**Motivo:** reorganización pedida por el investigador (`PLAN-REORGANIZACION.md`, paso 1): cada experimento es una carpeta independiente con su propia copia del motor, y este motor de `base` es el de referencia. **Solo cambios de organización: ningún cambio de procedimiento, de contingencias ni de datos registrados.**

- **Pantalla del investigador** (`presentacion/runner.js`): desaparece el enlace «Inicio del laboratorio». «Recuperar datos» abre `motor/recuperar.html` del propio experimento. El parámetro `labRoot` de `runStudy` pasa a llamarse `experimentRoot` y vale `"./"` por defecto, porque `index.html` está en la carpeta del experimento, junto a `motor/`. El aviso de «falta jsPsych» indica que hay que volver a copiar el motor desde `base`.
- **`recuperar.html`:** el enlace de vuelta («Volver al experimento») lleva a `../`.
- **Servidores** (`herramientas/servidor.ps1`, `servidor.pl`): el puerto es obligatorio (lo pasa el lanzador de cada experimento; ya no hay puerto por defecto 8765). Sirven la carpeta del experimento y el navegador se abre directamente en él. Se identifican con `X-Lab-Server: laboratorio:<carpeta>`: si el puerto ya lo usa ese mismo experimento, solo se abre el navegador; si lo usa otro, se avisa y no se abre nada.
- **`herramientas/empaquetar.mjs`** (sustituye a `empaquetar.py`; solo necesita Node.js): empaqueta una carpeta de experimento independiente, sin `datos/`, `pruebas/`, `publicado/` ni `paquetes/` del primer nivel, archivos ocultos, `CLAUDE*.md` ni `package.json`. Conserva el permiso de ejecución de los lanzadores de Mac.
- **Pruebas:** las del motor usan copias de prueba de las configuraciones de PIL-01 y RG-01 (`pruebas/configuraciones/`) y ya no dependen de ninguna carpeta de experimento. La prueba que abre el paquete con Python se marca como **omitida** (con un mensaje) si no hay Python con `openpyxl`, en lugar de fallar.
- *Añadido el mismo día, antes de copiar la 0.3.0 a ningún experimento: `empaquetar.mjs` y la prueba omitida. Con ellos se copió a RG-01.*

**Datos:** los archivos y columnas no cambian. Solo cambia `engine_version` (0.3.0) en los datos nuevos.
**Estudios anteriores:** los estudios de `experimentos/` siguen usando el motor 0.2.3 de la raíz hasta que se pasen a carpetas independientes (pasos 2 y 3 del plan). Un `index.html` antiguo (rutas `../../motor/`) no funciona con esta versión sin adaptar sus rutas.

## 0.2.3 · 2026-11-15

**Motivo:** error de la 0.2.2 detectado por el investigador al probar RG-01 v0.3. En la pantalla de la regla no se veía la foto y la barra espaciadora no funcionaba.

- **Causa:** la imagen se precargaba en `runStudy`, pero la pantalla se dibuja en `startSession`, que no la recibía. Al llegar a la pantalla saltaba un error (`preloadedImages is not defined`) antes de que empezara a escucharse la barra espaciadora.
- **Arreglo:** `startSession` recibe las imágenes precargadas, igual que ya recibía los SVG (`presentacion/runner.js`).
- **Datos:** una sesión hecha con la 0.2.2 que llegara a la pantalla de la regla quedó detenida allí. Sus datos, si se guardaron, llevan `engine_version = 0.2.2` y son solo de prueba.
- **Estudios anteriores:** sin efecto en los estudios con SVG.

## 0.2.2 · 2026-11-15 (con un error: usar 0.2.3)

**Motivo:** petición del investigador para RG-01: una foto en la pantalla de la regla, en lugar del monigote SVG.

- **Personaje como imagen:** el paso `speech` del flujo acepta en `character` una imagen `.png`, `.jpg`, `.jpeg` o `.webp`, además de un `.svg`. Se muestra con el mismo ancho que el SVG (14rem) y conserva su proporción.
- **Precarga:** la imagen se descarga y se descodifica antes de poder iniciar la sesión, y se inserta ese mismo elemento, así que aparece entera desde el primer fotograma. Si no carga, la pantalla del investigador muestra «No se pudo cargar el estímulo…» y la sesión no puede iniciarse (igual que con el SVG).
- **Validación:** `character` debe terminar en una de esas extensiones.
- Archivos: `presentacion/runner.js`, `presentacion/estilos.css`, `nucleo/config.js`.

**Estudios anteriores:** PIL-01 no usa este paso. RG-01 v0.1 y v0.2 usan un SVG, que funciona igual que antes. Sin comprobar todavía en navegador ni con las pruebas automáticas (falta Node.js en el ordenador del investigador).

## 0.2.1 · 2026-11-15

**Motivo:** petición del investigador: «que se descarguen los datos aunque se termine antes».

- **Sesiones interrumpidas:** al abrir un estudio, el motor busca en ese navegador las sesiones de ese estudio que nunca se descargaron. Las que tienen cierre registrado (p. ej., se cerró la pestaña: `abandoned`) se descargan solas, con los mismos archivos que una sesión terminada y el sufijo `_INTERRUMPIDA`. Las que no tienen cierre (podrían seguir abiertas en otra pestaña) muestran un botón. Cada sesión se descarga una sola vez.
- **Copia de emergencia (Ctrl + Mayús + E):** descarga ahora los mismos archivos que el final (paquete, archivos propios del estudio y datos personales), con el sufijo `_EMERGENCIA`.
- **Recuperar datos:** descarga también los archivos propios del estudio y los datos personales de cada sesión.
- **Pantallas con botón o tecla:** responden desde el mismo momento en que aparecen. Antes empezaban a escuchar un fotograma después (≈16 ms), y una pulsación automática muy rápida podía perderse.
- `motor/datos/descargas.js`: un único lugar que decide qué archivos se descargan.
- `herramientas/empaquetar.py`: crea un `.zip` autónomo de un estudio para probarlo en otro ordenador.

**Limitación del navegador:** al cerrar la pestaña no se puede iniciar una descarga. Los datos se guardan en el navegador durante toda la sesión y se descargan la próxima vez que se abre el estudio en ese mismo navegador. Para sesiones remotas está previsto el envío al receptor de datos (etapa 3).

**Estudios anteriores:** PIL-01 y RG-01 sin cambios en su configuración; sus recorridos automáticos se repitieron y los superaron.

## 0.2.0 · 2026-11-15

**Motivo:** el estudio RG-01 (elección entre tres estímulos, Grupo 1).

Añadido (todo opcional en la configuración; un estudio que no lo use funciona igual que con 0.1.0):

- **Contingencias por fase** (`contingencies[].phases`): una contingencia solo actúa en las fases indicadas.
- **Estímulos dibujados en SVG** (`options[].stimulus.svg`) en lugar de botones con texto.
- **Tres o más alternativas** con posiciones left/center/right y el método `all_permutations_balanced` (cada permutación aparece el mismo número de veces en cada bloque).
- **Punto de fijación** como intervalo entre ensayos (`trial.iti_display: "fixation"`).
- **«+X» de final de bloque** con duración fija y sin botón (`block_end_feedback`), con opción de omitirlo si X = 0.
- **Flujo configurable** (`flow`) con pasos de formulario, cuenta atrás, pantalla de texto, pantalla con personaje que habla (avance con la barra espaciadora), fases y final. Cada paso puede limitarse a unos **grupos** (`group`, `flow[].groups`).
- **Formularios** (`forms`): texto, número, opción única con «Otro (especificar)», casilla con texto desplegable, texto largo y escalera de 1 a 10. El botón solo se activa con los campos obligatorios completos.
- **Código del participante escrito en un formulario** (`participant.id_source: "form"`).
- **Datos personales separados** (campos `personal: true`): nunca entran en el registro ni en el paquete; tienen su propio guardado en el navegador y su propio CSV.
- **Instrucción vigente:** cada respuesta registra la última instrucción presentada.
- **Archivos propios de un estudio** (`exportar.js`), descargados al final y también desde «Recuperar datos».
- **Descarga automática** al terminar (`data.auto_download`).
- **Tablas nuevas** en el paquete: `pantallas` (tiempos de lectura) y `formularios` (una fila por respuesta).
- **Marcador:** los negativos se muestran con el signo menos tipográfico (−3).
- **Nombres del `.zip`:** usan la hora local en lugar de UTC.

**Estudios anteriores:** PIL-01 sigue funcionando sin cambios en su configuración. Su recorrido automático se repitió con el motor 0.2.0 y lo superó.

## 0.1.0 · 2026-11-15

Primera versión: núcleo (programas CRF, EXT, FR, VR, FI y VI; contingencias; cola de consecuencias; diseño; sesión; registro), datos (tablas, CSV, XLSX, ZIP, guardado local, recuperación) y presentación (ensayo de elección con dos alternativas). Estudio de referencia: PIL-01.
