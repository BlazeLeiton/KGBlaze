# KGBlaze — checkpoint integral del sitio · 30-nov-2026

Estado de referencia autorizado por el propietario para consolidar los avances antes de decidir el siguiente frente. **No es un nuevo Stage ni una nueva intervención de software.** Preserva las decisiones y la historia anteriores; prevalece sobre descripciones anteriores del comportamiento de entrada directa al Portafolio.

## Identificación reproducible

- Código congelado: `b1ab6fe46ed59cea081ae8c5df9c9820b96ee465`, rama de resguardo `checkpoint/site-2026-11-30` (exactamente el commit de aplicación, antes de esta documentación).
- Base previa: `9797dd25b33343c59ce27c291937566c4c099d2a` (PR #270 / CP05).
- Delta contrastado con GitHub: 46 commits, 20 archivos de aplicación/pruebas/recursos. No cambios a D1, secretos, cron, configuración, API de escritura, ni formulario de contacto.
- [PR #271](https://github.com/BlazeLeiton/KGBlaze/pull/271) — consolidación mayor; merge `23493174266e7706ee9d020ffca36931218d93f3`.
- [PR #272](https://github.com/BlazeLeiton/KGBlaze/pull/272) — eliminar exclusivamente la referencia externa al Centro Cívico Bailarín Vicente Escudero; merge `c15a3b150a4910e43370e2b3dacd3fc4eb0a7ddd`.
- [PR #273](https://github.com/BlazeLeiton/KGBlaze/pull/273) — entrada directa al visor de Portafolio; merge `b1ab6fe46ed59cea081ae8c5df9c9820b96ee465`.

## Cambios vigentes

### Sitio y navegación
- Home, Terminal, Rebel Mix, Trayectoria y Partnerships reconcilian idioma ES/EN/JA mediante almacenamiento compartido y cookie; al restaurar/volver a una pestaña se lee la preferencia vigente, sin republicar cambios externos ni recargar por defecto.
- Conservación de la identidad híbrida United/Aeroméxico y excepciones aprobadas: no reinterpretar el manual ni cambiar paletas/tipografías de nuevo sin encargo. Ajustes de peso, espaciado y rótulos en tarjetas; no afirmar auditoría lingüística o visual exhaustiva de todo el sitio.
- Títulos homologados `Only one yell`, `Let's be ONE`; AdaShima conserva Lectura dramatizada / Drama reading / 朗読劇; magenta musical original y rosa de lectura CP05.
- Portafolio comparte tarjetas con Partnerships; enlaces unidireccionales hacia hitos concretos de Trayectoria (siete anclas estables), no enlaces inversos. Las fichas conservan URL canónica y noindex.
- La entrada directa a cualquiera de las cinco fichas reutiliza el visor del Portafolio, hidrata el catálogo detrás, permite volver sin recargar, navegar entre proyectos y conservar idioma/historial. Sin JS se conserva la ficha SSR. Sustituye la nota CP03 de rutas directas independientes; comportamiento tomado de Rebel Mix sin modificar este último.

### El libro de la vida y El limbo
- Ambas secciones se titulan Galería / Gallery / ギャラリー. El libro de la vida tiene portada única (misma en carrusel, catálogo y ficha) de El Universal Querétaro, 28-mar-2018.
- Cuadrícula de cuatro: grupo Madrid (superior izquierda), preparación (superior derecha), elenco caracterizado (inferior izquierda), auditorio (inferior derecha). Orden móvil idéntico. Visor circular de cinco incluyendo portada como quinta; fuente únicamente al ampliar las dos imágenes periodísticas, texto ES «Fuente: El Universal Querétaro, 2018» y equivalentes EN/JA con enlace al [reportaje original](https://www.eluniversalqueretaro.mx/vida-q/28-03-2018/el-libro-de-la-vida-se-va-espana/). No repetir portada en la cuadrícula. No mostrar referencia externa al recinto. Mantener certificado raster y condiciones de CP04/05.
- Cinco recursos locales WebP, sin dependencia del CDN periodístico. Blobs verificados:
  - `prensa-portada-20180328.webp` — `3d4df465633344e4e6221b03b02ba99fe1edb2e8`
  - `prensa-elenco-20180328.webp` — `0557a16d621c8f97ab4e08ed9a5e0a66bd298618`
  - `gira-madrid-20180329.webp` — `d1333fbe364efaeb36e894bada0926659bcdfb8a`
  - `gira-preparacion-20180405.webp` — `65c4df85323f8d5de0eef7fa67829444b6b95d74`
  - `gira-bambalinas-20180405.webp` — `a22ca4001ce5c66c7edb377927880b65d0a6f8be`.
- Atribución editorial confirmada; derechos de republicación de la prensa no acreditados. No inventar permiso ni atribución individual de autoría fotográfica.

### Rebel Mix y audiencia
- Correcciones ortográficas autorizadas en letras (conservar métrica, versos, voces y estructura); Miiro con apertura de exclamación, Melodía del Océano ya la tenía, Love-Evidence «no importa qué», Ryuusei preservada sin modificación. Beginners Rock sincroniza puntuación de las divisiones vocales y fuente por colores; hashes históricos de Horizontes se verifican normalizando exclusivamente las correcciones autorizadas. No se alteran catálogo, grabaciones ni portadas.
- Sincronización de audiencia YouTube/Twitch comprobada mediante consulta D1 de solo lectura: ambos `ok`, último intento/éxito 30-nov 09:00:33 UTC (03:00:33 CDMX). Confirmación de Helix y reportes de YouTube, no prueba aislada de recepción EventSub. No renovar credenciales por el antiguo 401 ya superado en esta lectura. Datos históricos con corte noviembre 2026, actualización automatizada separada. No cambiar valores históricos, denominadores, ni fuente oficial.
- Media Kit descargable, formulario/entregabilidad, reconocimiento YouTube Members, promoción en Home y homologación global de previews/títulos quedan fuera de este cierre. Recursos oficiales públicos aunque vacíos. Mantener Partnerships/Portafolio noindex intencional. No tocar ToS/Privacidad.

## Evidencias de QA y publicación

| PR | CI de rama confirmado | Resultado |
| --- | --- | --- |
| 271 | [Continuidad 46496346040](https://github.com/BlazeLeiton/KGBlaze/actions/runs/46496346040), [auditoría musical 46496346464](https://github.com/BlazeLeiton/KGBlaze/actions/runs/46496346464) | 663/663, cero fallos/omitidas; 115/115 arte preservado, 6 catálogos, 690 vistas de detalle y 690 tarjetas; ES/EN/JA, PC/móvil. |
| 272 | [Continuidad 46501478336](https://github.com/BlazeLeiton/KGBlaze/actions/runs/46501478336) | 663/663; cambio de un solo párrafo. |
| 273 | [Continuidad 46502890597](https://github.com/BlazeLeiton/KGBlaze/actions/runs/46502890597) | 664/664, cero fallos/omitidas; prueba Chrome de las cinco rutas directas, catálogo, regreso sin reload, historial, idioma y galería. |

Primera corrida #271 detectó cuatro fallos; corregidos antes de merge (integridad de dos letras, extensión real WebP, selector de anclas). No omitir pruebas. Main y recursos verificados por lectura GitHub. El propietario revisó visualmente la consolidación mayor y aprobó el resto salvo la referencia del recinto; posteriormente reportó el defecto de enlaces directos, corregido en #273. **Publicación exacta del último merge no confirmada independientemente**: estado combinado GitHub sin resultados; navegador vinculado no disponible. No elevar CI de rama a comprobación de Workers Builds ni afirmar aprobación visual explícita de #273. URLs de verificación: [Partnerships](https://kgblaze.dpdns.org/partnerships/), [Portafolio](https://kgblaze.dpdns.org/partnerships/portfolio/), [El libro de la vida](https://kgblaze.dpdns.org/partnerships/portfolio/libro-vida/), [Trayectoria](https://kgblaze.dpdns.org/about/timeline/), [Rebel Mix](https://kgblaze.dpdns.org/music/), [Terminal](https://kgblaze.dpdns.org/departures/), [Home](https://kgblaze.dpdns.org/).

## Estado y siguiente decisión (evaluación; no autorización de implementación)
- Congelar el sitio visualmente aprobado y evitar reabrir auditorías integrales sin motivo. Cerrar comprobación puntual de publicación del #273 cuando exista evidencia; derechos de prensa pendientes. 
- PR #231 (edición de salidas espontáneas) continúa abierto, no fusionado; candidato técnico acotado, revisar contra main y probar con datos aislados y posteriormente una emisión real cuando proceda. Radar de covers y recepción EventSub: validar con actividad real, no rediseñar por anticipado. Otros PR históricos abiertos incluyen alternativas, borradores y diagnósticos no destinados a merge; no fusionar indiscriminadamente.
- Alianzas Estratégicas: usar la base actual de Partnerships/Portafolio para evaluar contactos/propuestas cuando se decida; no reactivar Media Kit ni formulario sin autorización.
- Producción y Operaciones: mantener contenido, Song Covers, agenda, metadata y publicaciones; Musical Script sigue separado/en preparación. Evitar que nuevas iteraciones del sitio sustituyan la producción habitual.
- Pokémon Journeys continúa pausado; no reabrir compra/captura ni desarrollo. Project Identity/Reburst separado; Safety Video pausado. No iniciar siguiente Stage ni renumerar registro histórico.

Regla de cierre confirmada: implementación → pruebas completas → corrección de fallos → merge verificado → comprobación del despliegue (separar de revisión visual del propietario). Si falta evidencia, dejarlo explícito. Este checkpoint documental no cambia software ni solicita desplegar una nueva revisión.

## Aclaración del propietario posterior al checkpoint — 30-nov-2026
El propietario confirma que la publicación del último ajuste ya se había verificado. Se registra **confirmación del propietario de producción**, no una nueva inspección independiente de Cloudflare. Las correcciones visuales ya quedaron contempladas en el paquete #271–273; no reabrir esa revisión. El ecosistema digital conserva trabajo pendiente de incorporación de secciones nuevas (inventario por confirmar: Modelos y formas, Lore y contenido editorial de Home; no volver a clasificar Trayectoria ya integrada como ausente). Producción y Operaciones depende de disponibilidad del creador, no es un bloqueo ni prioridad calendarizada por el asistente. Se puede retomar la propuesta directa para RØDE desde Alianzas Estratégicas utilizando Partnerships/Portafolio como base; Media Kit completo y formulario siguen separados. No enviar propuesta, abrir Stage nuevo ni modificar interfaz por esta aclaración. Esta nota prevalece sobre los estados de despliegue y prioridades anteriores.
