# Historias de Usuario — Módulo de Pedagogía

**Alcance:** cuatro HU independientes: crear pedagogía, programar jornada, consultar programaciones y registrar/imprimir asistencia. Administración de tipos, calendario, agregar asistentes manualmente y editar programación quedan pendientes de definición.

## Ficha consolidada

| Dato | Definición |
|---|---|
| Sigla / modo | CP / Completo |
| Feature | Catálogo de Pedagogías, programación de jornadas, consulta y asistencia. |
| Flujo | Menú Pedagogía → crear o programar → consultar listado → abrir asistentes → marcar, confirmar e imprimir. |
| Rutas | Crear `/gestion-acceso-justicia/pedagogia/crear`; programar `/gestion-acceso-justicia/pedagogia/programar`; listar `/gestion-acceso-justicia/pedagogia/listar`; asistencia `/gestion-acceso-justicia/comparendo/pedagogia/{id}/asistencia`. |
| Precondición común | Sesión autenticada y autorización por operación; permiso visible en menú: `pedagogia_programar`. Para asistencia, programación existente y acceso autorizado al ID. |
| Integraciones | `GET /api/controlpolicivo/comportamientocontrario`; `POST /api/controlpolicivo/pedagogia`; `GET /api/pedagogia/inicial`; `GET /api/controlpolicivo/programacionpedagogia`; `POST /api/controlpolicivo/programacionpedagogia` [SUPUESTO]; `GET /api/controlpolicivo/registrarasistenciapedagogia/{id}`; `POST /api/controlpolicivo/asistentesprogramacionpedagogia`; `GET /api/programacion-pedagogia/{id}/imprimir-asistencia`. |
| Material | HTML/controlador AngularJS y payloads JSON compartidos; capturas de las tablas; implementación existente del módulo. Versión Angular destino: confirmar con Dev. |

### Supuestos y datos por confirmar

- [SUPUESTO] `GET /api/pedagogia/inicial` solo carga capacitadores, pedagogías y fechas. Las horas se generan cada 10 minutos desde 08:00 hasta el último inicio que permite terminar a las 20:00; el código original tiene desactivada la consulta de eventos.
- [SUPUESTO] La creación de programación usa `POST /api/controlpolicivo/programacionpedagogia`, inferido de `ProgramacionPedagogia.save` y del endpoint de listado; confirmar método, URL y payload con backend.
- [SUPUESTO] Tipos de creación: “Pedagogía” y “Actividad Comunitaria” según el HTML original. El ejemplo de payload contiene “Comparendo”; confirmar catálogo válido.
- Longitudes, límites de rendimiento, clasificación oficial, retención y estado de asistencia ya registrada en una carga inicial no están especificados.
- DoD general: objetivo de cobertura unitaria 80% [SUPUESTO; confirmar con el equipo].

---

### HU-01 · Crear una pedagogía y asociarle comportamientos contrarios

0. **Aplicabilidad normativa**

- IA: No; el formulario y filtro son determinísticos.
- Privacidad/publicación: clasificación por confirmar; considerar Ley 1581/2012, Decreto 1377/2013, ISO/IEC 27701 y Ley 1712/2014 según datos/uso.
- Acceso y entradas: Sí; autorización, validación y salida segura (OWASP ASVS V1-V4, V6-V8, V12-V13; capítulos [VERIFICAR]).
- Siempre: errores y auditoría seguros (ASVS V16, ISO/IEC 27002, NIST SSDF).

1. **Title**: `CP : Crear una pedagogía y asociarle comportamientos contrarios`

2. **Descripción**: Como funcionario autorizado para gestionar Pedagogía, Quiero crear una pedagogía y asociarle comportamientos contrarios, Para disponer de información reutilizable al programar jornadas.

3. **Prioridad**: Must — el catálogo es requisito para programar.

4. **Labels**: `Pedagogia`, `Catalogo`, `ComportamientoContrario`, `SAUL3`.

5. **Reglas de negocio**

| ID | Regla | Fuente |
|---|---|---|
| RN-01 | Nombre, descripción y tipo son obligatorios; no enviar formulario inválido. | HTML original |
| RN-02 | Tipos “Pedagogía” y “Actividad Comunitaria”. | HTML original; [SUPUESTO] confirmar con API. |
| RN-03 | Filtrar comportamientos por coincidencia parcial, sin distinguir mayúsculas ni tildes. | Requisito PO |
| RN-04 | Crear con `tipo`, `nombre`, `descripcion`, `comportamientosIds` (IDs numéricos). Selección opcional [SUPUESTO]. | Payload PO / HTML original |

6. **Campos y datos**

| Campo | Tipo | Obligatorio | Validación / clasificación |
|---|---|---|---|
| `nombre` | Texto, longitud por definir | Sí | No vacío; clasificación del catálogo por confirmar; no personal por sí solo. |
| `descripcion` | Texto multilínea, longitud por definir | Sí | No vacío; escapar al mostrar, nunca interpretar como HTML. |
| `tipo` | Enum | Sí | Valores acordados con backend; dato de catálogo. |
| `comportamientosIds` | Arreglo de enteros | No [SUPUESTO] | IDs existentes; no dato personal por sí solo. |

7. **Capacidades esenciales**

| Capacidad mínima | Justificación |
|---|---|
| Cargar comportamientos desde `GET /api/controlpolicivo/comportamientocontrario`. | Presentar opciones vigentes. |
| Buscar y seleccionar comportamientos. | Facilitar selección de listas extensas. |
| Validar y enviar payload; mostrar resultado de API. | Evitar registros incompletos y errores silenciosos. |

8. **Diagrama de flujo**

```mermaid
flowchart TD
  A[Entrar a Crear Pedagogía] --> B{Sesión y permiso}
  B -- No --> X[Denegar y auditar]
  B -- Sí --> C[GET comportamientos]
  C --> D{Respuesta válida}
  D -- No --> E[Mostrar error]
  D -- Sí --> F[Filtrar y seleccionar]
  F --> G[Completar formulario]
  G --> H{Formulario válido}
  H -- No --> I[Indicar errores; no enviar]
  H -- Sí --> J[POST de creación]
  J --> K{API acepta}
  K -- No --> L[Informar error]
  K -- Sí --> M[Informar éxito]
```

9. **Criterios de aceptación**

```gherkin
Feature: Crear una pedagogía
  Background:
    Given la ruta es "/gestion-acceso-justicia/pedagogia/crear"
    And el menú es "Medida Correctiva Pedagogía > Crear Pedagogía"
    And la política de autorización evalúa el permiso "pedagogia_programar"

  @CA-01 @HappyPath
  Scenario: Crear con datos válidos
    Given la persona autenticada tiene el permiso y completó los campos requeridos
    When confirma "Crear Pedagogía"
    Then se envía POST "/api/controlpolicivo/pedagogia" con tipo, nombre, descripción e IDs seleccionados
    And se presenta el mensaje de éxito recibido de la API

  @CA-02 @HappyPath
  Scenario: Filtrar opciones
    Given la lista contiene "Acuerdo de Pago" y "Art. 88 Servicio de baño"
    When busca "baño"
    Then aparece "Art. 88 Servicio de baño" y no aparece "Acuerdo de Pago"

  @CA-03 @Negativo
  Scenario: Faltan campos requeridos
    Given nombre, descripción o tipo está vacío
    When intenta guardar
    Then se identifica el campo inválido y no se envía POST

  @CA-04 @Error
  Scenario: Falla el servicio
    Given la consulta o creación responde error o timeout
    When se ejecuta la operación
    Then se informa el error y no se presenta la operación como exitosa

  @CA-05 @Seguridad
  Scenario: Acceso sin permiso
    Given la sesión está autenticada pero no tiene "pedagogia_programar"
    When abre la ruta o llama la API directamente
    Then el servidor deniega el acceso y no crea datos

  @CA-06 @Seguridad
  Scenario: Alterar IDs asociados
    Given el POST contiene un ID de comportamiento inexistente o no autorizado
    When el backend valida la solicitud
    Then rechaza la asociación y no crea un registro inválido
```

10. **Requisitos de seguridad y privacidad**

| ID | Requisito | Control | CA |
|---|---|---|---|
| RS-01 | Exigir autorización en servidor, no solo ocultar menú. | ASVS V6/V8 [VERIFICAR] | CA-05 |
| RS-02 | Validar tipo, texto e IDs asociados; escapar salida. | ASVS V1/V2/V3 [VERIFICAR] | CA-03, CA-06 |
| RS-03 | No registrar contenido sensible; auditar actor, operación y resultado. | ASVS V16; ISO/IEC 27002 | CA-01, CA-05 |
| RS-04 | No exponer tokens, stack traces ni éxito falso. | ASVS V16; NIST SSDF | CA-04 |

11. **Requisitos no funcionales**

| ID | Requisito | Métrica |
|---|---|---|
| RNF-01 | Mostrar carga y error del catálogo. | Verificable para éxito/error/timeout; latencia objetivo por definir. |

12. **Definition of Done**

**a) DoD general**
- [ ] Revisión, tests (80% [SUPUESTO]) y CA aprobados por QA.
- [ ] SAST/SCA sin críticos/altos ni secretos; RS verificados; sin defectos bloqueantes.
- [ ] Auditoría, docs, demo y aceptación PO completos.

**b) DoD específico**
- [ ] Payload contrastado con backend; búsqueda prueba coincidencia parcial y tildes.
- [ ] Pruebas cubren validación, error de carga y error de creación.

13. **Notas para QA**

- CA-01/02 funcional: tipo válido, IDs ficticios 459/199, filtro parcial y tildes.
- CA-03/04 negativa/error: campos vacíos, 401/500 y timeout; CA-05/06: sesión expirada, permiso e ID manipulado.

14. **Preguntas para refinamiento y supuestos**

| # | Pregunta o supuesto | Dirigida a |
|---|---|---|
| 1 | ¿El tipo incluye “Comparendo” o solo los dos valores del HTML original? ¿Se requiere algún comportamiento? | PO / Dev |
| 2 | Definir máximos de nombre/descripción y clasificación del catálogo. | PO / CISO |
| 3 | ¿`pedagogia_programar` aplica a crear y listar? | PO / CISO |

---

### HU-02 · Programar una jornada pedagógica

0. **Aplicabilidad normativa**

- IA: No; selección y generación de horarios son determinísticas.
- Privacidad/publicación: Sí para capacitador/usuario; Ley 1581/2012, Decreto 1377/2013, ISO/IEC 27701, ASVS V14. Clasificación pública: verificar Ley 1712/2014.
- Acceso y entradas: Sí; autorización, validación y salida segura (ASVS V1-V4, V6-V8, V12-V13; [VERIFICAR]).
- Siempre: errores/auditoría seguros (ASVS V16, ISO/IEC 27002, NIST SSDF).

1. **Title**: `CP : Programar una jornada pedagógica`

2. **Descripción**: Como funcionario autorizado, Quiero crear una jornada con fecha, hora, duración, cupo, pedagogía, capacitador y modalidad, Para ofrecer una actividad en una franja seleccionada.

3. **Prioridad**: Must — habilita la oferta de jornadas.

4. **Labels**: `Pedagogia`, `Programacion`, `Capacitador`, `SAUL3`.

5. **Reglas de negocio**

| ID | Regla | Fuente |
|---|---|---|
| RN-01 | Cargar capacitadores, pedagogías y fechas de `GET /api/pedagogia/inicial`. | JSON PO |
| RN-02 | Duraciones: 20/40/60/80/100 minutos. | HTML original |
| RN-03 | Slots cada 10 minutos desde 08:00 hasta 20:00 menos duración; la consulta de eventos está comentada. | Controlador original |
| RN-04 | Fecha, hora, pedagogía, cupo, capacitador, modalidad y lugar requeridos; observaciones opcionales. | HTML original |
| RN-05 | Cupo máximo 100; mínimo 0 e integer [SUPUESTO]. | HTML original / confirmar |
| RN-06 | Enviar objeto de programación con `fechaInicialISO` y `fechaFinalISO`. [SUPUESTO] POST `/api/controlpolicivo/programacionpedagogia`. | `ProgramacionPedagogia.save` + GET existente |

6. **Campos y datos**

| Campo | Tipo | Obligatorio | Validación / clasificación |
|---|---|---|---|
| Duración | Entero/minutos | Sí | Enumeración 20, 40, 60, 80, 100. |
| Fecha/hora | Fecha y hora | Sí | Fecha del catálogo; hora generada en slots. |
| Pedagogía | Objeto/ID | Sí | ID existente del catálogo. |
| Cupo | Entero [SUPUESTO] | Sí | 0–100 [SUPUESTO]. |
| Capacitador/responsable | Objeto/ID/nombre | Sí | ID del catálogo; nombre es dato personal. |
| Modalidad | Enum | Sí | `presencial` o `virtual`. |
| Lugar | Texto/URL | Sí | No vacío; máximo y formato URL por definir. |
| Observaciones | Texto | No | Máximo por definir; puede incluir datos personales. |
| Inicio/fin ISO | Fecha-hora | Sí | Calcular según fecha, hora y duración; zona horaria por acordar. |

7. **Capacidades esenciales**

| Capacidad mínima | Justificación |
|---|---|
| Cargar catálogos/fechas y mostrar errores. | Evitar datos no vigentes. |
| Generar horarios según duración/fecha. | Reproducir la lógica original. |
| Validar, calcular ISO y guardar. | Crear una jornada consistente. |

8. **Diagrama de flujo**

```mermaid
flowchart TD
  A[Entrar a Programar] --> B{Autorizado}
  B -- No --> X[Denegar]
  B -- Sí --> C[GET pedagogia/inicial]
  C --> D{Datos válidos}
  D -- No --> E[Mostrar error]
  D -- Sí --> F[Duración y fecha]
  F --> G[Generar slots]
  G --> H[Completar formulario]
  H --> I{Válido}
  I -- No --> J[Indicar errores]
  I -- Sí --> K[Calcular ISO y POST]
  K --> L{API acepta}
  L -- No --> M[Mostrar error]
  L -- Sí --> N[Mostrar éxito]
```

9. **Criterios de aceptación**

```gherkin
Feature: Programar una jornada
  Background:
    Given la ruta es "/gestion-acceso-justicia/pedagogia/programar"
    And el menú es "Medida Correctiva Pedagogía > Programar Pedagogía"
    And se evalúa el permiso "pedagogia_programar"

  @CA-01 @HappyPath
  Scenario: Cargar catálogos
    Given la persona autenticada tiene permiso
    When abre el formulario
    Then se consulta GET "/api/pedagogia/inicial"
    And se cargan capacitadores, pedagogías y fechas recibidos

  @CA-02 @HappyPath
  Scenario: Generar slots
    Given seleccionó fecha disponible y duración de 60 minutos
    When se recalculan horarios
    Then aparecen horas en intervalos de 10 minutos desde 08:00
    And la última permite finalizar a más tardar a las 20:00

  @CA-03 @HappyPath
  Scenario: Guardar jornada válida
    Given todos los campos requeridos tienen valores válidos
    When selecciona "Crear Programación de Pedagogía"
    Then se envía POST "/api/controlpolicivo/programacionpedagogia" [SUPUESTO]
    And el body incluye fechaCita, horaCita, pedagogía, cupo, responsable, modalidad, lugar, observaciones y fechas ISO
    And se informa el resultado devuelto por la API

  @CA-04 @Negativo
  Scenario Outline: Rechazar duración o cupo inválido
    Given la duración es "<duracion>" y el cupo es "<cupo>"
    When intenta guardar
    Then se muestra validación y no se envía POST
    Examples:
      | duracion | cupo |
      | 30       | 20   |
      | 60       | 101  |
      | 60       | -1   |

  @CA-05 @Error
  Scenario: API inicial o de guardado falla
    Given el servicio devuelve error o timeout
    When consulta o guarda
    Then se informa el error y no se anuncia creación exitosa

  @CA-06 @Seguridad
  Scenario: Usuario sin permiso
    Given la sesión carece de "pedagogia_programar"
    When abre la ruta o POST directamente
    Then el servidor deniega la solicitud y no crea programación

  @CA-07 @Seguridad
  Scenario: Manipular IDs/cupo
    Given el POST contiene ID inexistente o cupo sobre 100
    When el servidor valida la solicitud
    Then rechaza el payload y no persiste datos inválidos
```

10. **Requisitos de seguridad y privacidad**

| ID | Requisito | Control | CA |
|---|---|---|---|
| RS-01 | Autorizar ruta y endpoint en servidor. | ASVS V6/V8 [VERIFICAR] | CA-06 |
| RS-02 | Validar IDs, cupo, fecha, duración y modalidad también en backend. | ASVS V1/V2 [VERIFICAR] | CA-04, CA-07 |
| RS-03 | Proteger datos del capacitador y limitar su uso al proceso. | Ley 1581/2012, ISO/IEC 27701, ASVS V14 | CA-01, CA-06 |
| RS-04 | Manejar errores sin filtrar stack traces; auditar creación. | ASVS V16; ISO/IEC 27002 | CA-03, CA-05 |

11. **Requisitos no funcionales**

| ID | Requisito | Métrica |
|---|---|---|
| RNF-01 | Evitar doble envío mientras la creación está en curso. | Botón deshabilitado hasta respuesta; latencia objetivo por definir. |

12. **Definition of Done**

**a) DoD general**
- [ ] Revisión, tests (80% [SUPUESTO]) y CA aprobados por QA.
- [ ] SAST/SCA sin críticos/altos ni secretos; RS verificados; sin defectos bloqueantes.
- [ ] Auditoría, docs, demo y aceptación PO completos.

**b) DoD específico**
- [ ] Endpoint/payload real confirmado; slots y fechas ISO probados en zona horaria acordada.
- [ ] Probadas modalidades presencial/virtual y errores de API.

13. **Notas para QA**

- CA-01/02: catálogos, cinco duraciones y límites 08:00/20:00; CA-03/04: payload/ISO y valores inválidos.
- CA-05/06/07: GET/POST 401/422/500/timeout, permiso y alteración de IDs/cupo.

14. **Preguntas para refinamiento y supuestos**

| # | Pregunta o supuesto | Dirigida a |
|---|---|---|
| 1 | Confirmar método, URL y payload de `ProgramacionPedagogia.save`. | Dev |
| 2 | ¿Se bloquean horarios por eventos existentes? El controlador compartido deja esa consulta desactivada. | PO / Dev |
| 3 | Definir zona horaria, cupo mínimo, si acepta 0/decimales y máximo de textos. | PO / Dev |
| 4 | ¿Capacitadores incluyen dirección? Definir métricas de rendimiento. | PO / Dev |

---

### HU-03 · Consultar las programaciones pedagógicas

0. **Aplicabilidad normativa**

- IA: No; listado y paginación sin decisión automática.
- Privacidad/publicación: posible nombre de usuario; Ley 1581/2012, Decreto 1377/2013, ISO/IEC 27701, ASVS V14; clasificar conforme Ley 1712/2014.
- Acceso y API: Sí; autorización por recurso, validar ID y salida segura (ASVS V1-V4, V6-V8, V12-V13; [VERIFICAR]).
- Siempre: errores/auditoría seguros (ASVS V16, ISO/IEC 27002, NIST SSDF).

1. **Title**: `CP : Consultar las programaciones pedagógicas`

2. **Descripción**: Como funcionario autorizado, Quiero consultar el listado de programaciones, Para identificar jornadas y abrir el registro de asistencia de una programación.

3. **Prioridad**: Must — punto de acceso a jornadas y asistentes.

4. **Labels**: `Pedagogia`, `Listado`, `Programacion`, `SAUL3`.

5. **Reglas de negocio**

| ID | Regla | Fuente |
|---|---|---|
| RN-01 | Consultar `GET /api/controlpolicivo/programacionpedagogia`. | Endpoint PO |
| RN-02 | Mostrar Acciones, ID, fecha, hora, cupo, cupo usado, pedagogía, lugar, creado y usuario. | JSON de ejemplo |
| RN-03 | Paginación local: 10 inicial; opciones 10/20/50. | Interfaz actual |
| RN-04 | Registrar asistencia abre nueva pestaña con el ID de la fila. Agregar asistente/Editar son visuales y fuera de alcance. | Acuerdo previo |

6. **Campos y datos**

| Campo | Tipo | Obligatorio | Validación / clasificación |
|---|---|---|---|
| ID | Entero | Sí | Identificador de programación; no autoriza por sí solo acceso. |
| Fecha, hora, cupo, cupo usado | Fecha/hora/enteros | Según API | Mostrar valores recibidos. |
| Pedagogía, lugar | Texto | Según API | Escapar contenido; clasificación de lugar por definir. |
| Creado | Fecha/hora | Según API | Mostrar valor recibido. |
| Usuario | Texto | Según API | Dato personal; no mostrar ID interno. |

7. **Capacidades esenciales**

| Capacidad mínima | Justificación |
|---|---|
| Consultar con estados carga, vacío y error distintos. | Evitar confundir falla con ausencia de registros. |
| Presentar campos y paginar. | Revisar jornadas. |
| Abrir asistencia con el ID de fila en pestaña nueva. | Conservar contexto. |

8. **Diagrama de flujo**

```mermaid
flowchart TD
  A[Entrar a Listar Pedagogía] --> B{Autorizado}
  B -- No --> X[Denegar]
  B -- Sí --> C[GET programacionpedagogia]
  C --> D{Respuesta válida}
  D -- No --> E[Mostrar error]
  D -- Sí --> F{Hay filas}
  F -- No --> G[Mostrar vacío]
  F -- Sí --> H[Tabla paginada]
  H --> I[Registrar asistencia]
  I --> J[Abrir ruta con ID]
```

9. **Criterios de aceptación**

```gherkin
Feature: Consultar programaciones
  Background:
    Given la ruta es "/gestion-acceso-justicia/pedagogia/listar"
    And el menú es "Medida Correctiva Pedagogía > Listar Pedagogía"
    And el permiso administrativo se evalúa en cada solicitud

  @CA-01 @HappyPath
  Scenario: Mostrar listado
    Given la persona autenticada tiene permiso y la API devuelve programación 4388
    When abre el listado
    Then se muestran los campos disponibles del JSON y sus valores
    And el texto de API no se interpreta como HTML

  @CA-02 @HappyPath
  Scenario: Paginación
    Given la API devuelve más filas que el tamaño de página
    When avanza una página
    Then se presentan las siguientes filas sin duplicarlas

  @CA-03 @HappyPath
  Scenario: Abrir asistencia
    Given existe una fila con ID 4388
    When selecciona "Registrar asistencia"
    Then abre nueva pestaña en "/gestion-acceso-justicia/comparendo/pedagogia/4388/asistencia"

  @CA-04 @Error
  Scenario: Falla la consulta
    Given la API responde 500 o timeout
    When abre el listado
    Then se muestra error distinto del estado vacío

  @CA-05 @Seguridad
  Scenario: Sin permiso
    Given la persona no tiene "pedagogia_programar"
    When consulta ruta o endpoint directamente
    Then la solicitud es rechazada y no se entregan datos

  @CA-06 @Seguridad
  Scenario: Alterar ID de asistencia
    Given modifica el ID de la URL a una programación ajena
    When solicita sus asistentes
    Then el servidor valida acceso al objeto y no entrega datos ajenos
```

10. **Requisitos de seguridad y privacidad**

| ID | Requisito | Control | CA |
|---|---|---|---|
| RS-01 | Autorizar listado y cada recurso en backend; prevenir IDOR. | ASVS V8 [VERIFICAR] | CA-05, CA-06 |
| RS-02 | Minimizar datos personales y escapar datos de API. | Ley 1581/2012, ISO/IEC 27701, ASVS V3/V14 | CA-01 |
| RS-03 | No filtrar datos personales innecesarios en logs; auditar acceso y error. | ASVS V16; ISO/IEC 27002 | CA-04, CA-05 |

11. **Requisitos no funcionales**

| ID | Requisito | Métrica |
|---|---|---|
| RNF-01 | Paginación usable y error recuperable. | Tamaños configurados verificables; volumen/latencia por definir. |

12. **Definition of Done**

**a) DoD general**
- [ ] Revisión, tests (80% [SUPUESTO]) y CA aprobados por QA.
- [ ] SAST/SCA sin críticos/altos ni secretos; RS verificados; sin defectos bloqueantes.
- [ ] Auditoría, docs, demo y aceptación PO completos.

**b) DoD específico**
- [ ] Verificados campos de respuesta, lista vacía, errores y paginación.
- [ ] Enlace usa ID de fila correcto y abre pestaña nueva.

13. **Notas para QA**

- CA-01/02/03: filas ficticias, texto especial, >10 filas y enlace correcto; CA-04: errores HTTP, timeout, respuesta inválida y lista vacía.
- CA-05/06: probar permiso y IDs propio, ajeno e inexistente.

14. **Preguntas para refinamiento y supuestos**

| # | Pregunta o supuesto | Dirigida a |
|---|---|---|
| 1 | ¿Qué permisos separan listar, programar y asistencia? | PO / CISO |
| 2 | Clasificación de lugar y nombre de usuario; filtros adicionales requeridos. | PO / CISO |
| 3 | Definir volumen máximo y tiempos de respuesta. | PO / Dev |
| 4 | ¿Qué comportamiento tendrán Agregar asistente y Editar programación? | PO |

---

### HU-04 · Registrar y consultar la asistencia a una pedagogía

0. **Aplicabilidad normativa**

- IA: No; marcación manual, sin decisión automatizada.
- Privacidad/financiero: Sí, identificación, contacto, comparendo y asistencia (Ley 1581/2012, Decreto 1377/2013, ISO/IEC 27701, ASVS V14); Ley 1266/2008 solo si se confirma dato crediticio.
- PDF/archivo: Sí; proteger entrega (Ley 1712/2014, ASVS V5/V8); confirmar clasificación y reglas AGN si integra expediente.
- Acceso/API: Sí; autorización por objeto, validación y antifraude (ASVS V2/V6-V8/V12-V13; [VERIFICAR]). Siempre errores/auditoría seguros (V16, ISO/IEC 27002, NIST SSDF).

1. **Title**: `CP : Registrar y consultar la asistencia a una pedagogía`

2. **Descripción**: Como funcionario autorizado, Quiero consultar asistentes, marcar asistencia y obtener el reporte, Para dejar constancia de la asistencia a una jornada.

3. **Prioridad**: Must — registra el resultado operativo de la jornada.

4. **Labels**: `Pedagogia`, `Asistencia`, `DatosPersonales`, `ReportePDF`, `SAUL3`.

5. **Reglas de negocio**

| ID | Regla | Fuente |
|---|---|---|
| RN-01 | GET asistentes: `/api/controlpolicivo/registrarasistenciapedagogia/{id}`. | Endpoint PO |
| RN-02 | Mostrar ficha y columnas Asistió, N.º Expediente/Comparendo, Identificación, Nombre Infractor, Contacto, Fecha Comparendo, Comportamiento Contrario y Fecha de Inscripción. | Requisitos PO |
| RN-03 | Buscar por identificación/nombre; conservar checks entre filtros/páginas; contador es checks marcados/total. | Requisitos PO |
| RN-04 | Confirmar antes de POST; enviar `{programacionPedagogia:{id}, data:[{idComparendo,check}]}` con todos los asistentes. | Payload PO |
| RN-05 | Tras éxito o respuesta “ya fue registrada”, deshabilitar nuevo registro. | Requisito PO |
| RN-06 | Mostrar número expediente/comparendo si API lo entrega; no usar ID de programación; sin dato mostrar “—”. | Requisito PO |
| RN-07 | Descargar PDF desde `GET /api/programacion-pedagogia/{id}/imprimir-asistencia`. | Endpoint PO |

6. **Campos y datos**

| Campo | Tipo | Obligatorio | Validación / clasificación |
|---|---|---|---|
| ID programación | Entero en ruta | Sí | Acceso al objeto autorizado; no confiar solo en ID. |
| `idComparendo`, `check` | Entero, booleano | Sí en POST | ID válido; check true/false. Datos vinculados a persona. |
| Expediente/comparendo | Texto | No [SUPUESTO] | Aliases de API por confirmar; nunca reemplazar con ID de programación. Dato relacionado con persona. |
| Identificación, nombre, contacto | Texto | Según API | Mostrar solo a roles autorizados; datos personales. |
| Fechas/comportamiento | Fecha/texto | Según API | Escapar texto; asociado a comparendo/persona. |
| PDF | Blob | Al imprimir | Solo respuesta autorizada PDF; contiene datos personales. |

7. **Capacidades esenciales**

| Capacidad mínima | Justificación |
|---|---|
| Cargar ficha/asistentes y buscar/paginar conservando checks. | Identificar correctamente a asistentes. |
| Mostrar contador y confirmar antes del POST. | Reducir errores de marcación. |
| Bloquear duplicados y presentar resultados. | Evitar doble registro. |
| Descargar reporte PDF autorizado. | Facilitar constancia de asistencia. |

8. **Diagrama de flujo**

```mermaid
flowchart TD
  A[Abrir asistencia con ID] --> B{Autorizado al objeto}
  B -- No --> X[Denegar y auditar]
  B -- Sí --> C[GET asistentes]
  C --> D{Respuesta válida}
  D -- No --> E[Mostrar error]
  D -- Sí --> F[Mostrar ficha, tabla y contador]
  F --> G[Marcar checks]
  G --> H{Confirmar}
  H -- Cancelar --> F
  H -- OK --> I[POST asistencia]
  I --> J{Resultado}
  J -- Guardado/ya registrada --> K[Deshabilitar registro]
  J -- Error --> L[Informar; no fingir éxito]
  F --> M[GET PDF]
  M --> N{Respuesta PDF}
  N -- Sí --> O[Descargar]
  N -- No --> P[Informar error]
```

9. **Criterios de aceptación**

```gherkin
Feature: Registrar asistencia a pedagogía
  Background:
    Given la ruta es "/gestion-acceso-justicia/comparendo/pedagogia/{id}/asistencia"
    And se llega desde "Listar Pedagogía > Registrar asistencia"
    And cada API valida autorización sobre la programación solicitada

  @CA-01 @HappyPath
  Scenario: Cargar ficha y asistentes
    Given la persona autenticada tiene permiso y la programación 4388 está autorizada
    When abre asistencia
    Then consulta GET "/api/controlpolicivo/registrarasistenciapedagogia/4388"
    And presenta la ficha y las ocho columnas acordadas
    And no presenta el ID de programación como expediente/comparendo

  @CA-02 @HappyPath
  Scenario: Marcar y buscar
    Given hay dos asistentes sin marcar
    When busca por identificación o nombre y marca uno
    Then se muestran coincidencias parciales
    And el contador indica "Asistencias marcadas: 1 de 2 asistentes"
    And el check persiste al filtrar o paginar

  @CA-03 @HappyPath
  Scenario: Confirmar registro
    Given marcó asistentes y acepta el modal
    When confirma "OK"
    Then envía POST "/api/controlpolicivo/asistentesprogramacionpedagogia"
    And el payload incluye todos los `{idComparendo, check}` y el ID 4388
    And ante éxito deshabilita el botón y muestra el mensaje de API

  @CA-04 @Negativo
  Scenario: Cancelar confirmación
    Given abrió el modal
    When selecciona "Cancelar"
    Then no se envía POST y los checks permanecen

  @CA-05 @Negativo
  Scenario: Asistencia ya registrada
    Given la API responde que ya fue registrada
    When la pantalla procesa la respuesta
    Then deshabilita el botón y muestra el mensaje de registro existente
    And no permite otro envío desde esta pantalla

  @CA-06 @HappyPath
  Scenario: Imprimir asistencia
    Given tiene permiso para el ID 4388
    When selecciona "Imprimir asistencia"
    Then consulta GET "/api/programacion-pedagogia/4388/imprimir-asistencia"
    And descarga el PDF recibido con nombre asociado a la programación

  @CA-07 @Error
  Scenario: API falla
    Given consulta, POST o impresión devuelve error, timeout o sesión expirada
    When ocurre el fallo
    Then se informa el error y no se presenta éxito ni se descarga un PDF inválido

  @CA-08 @Seguridad
  Scenario: Usuario sin permiso
    Given la sesión carece de permiso de asistencia
    When solicita ruta, GET, POST o PDF directamente
    Then el servidor rechaza la operación sin entregar datos personales

  @CA-09 @Seguridad
  Scenario: Manipular ID de programación o comparendo
    Given altera el ID de ruta o el `idComparendo` enviado
    When solicita o registra asistencia
    Then el backend valida pertenencia/autorización y rechaza referencias ajenas
    And no modifica otra programación
```

10. **Requisitos de seguridad y privacidad**

| ID | Requisito | Control | CA |
|---|---|---|---|
| RS-01 | Autorizar cada GET/POST/PDF por rol y objeto; prevenir IDOR. | ASVS V8 [VERIFICAR] | CA-08, CA-09 |
| RS-02 | Minimizar y proteger identificación, nombre, contacto, comparendo y asistencia. | Ley 1581/2012, Decreto 1377/2013, ISO/IEC 27701, ASVS V14 | CA-01, CA-08 |
| RS-03 | Validar IDs/checks en servidor y prevenir registro concurrente duplicado. | ASVS V2/V8 [VERIFICAR] | CA-03, CA-05, CA-09 |
| RS-04 | Autorizar PDF; no registrar datos personales en URL/log ni descargar errores como archivo. | ASVS V5/V8/V16 [VERIFICAR] | CA-06, CA-07, CA-08 |
| RS-05 | Auditar actor, fecha, programación, cambio y resultado con datos mínimos. | ASVS V16; ISO/IEC 27002 | CA-03, CA-05 |

11. **Requisitos no funcionales**

| ID | Requisito | Métrica |
|---|---|---|
| RNF-01 | Indicador de carga y manejo recuperable de fallos. | Latencia y tamaño máximo del PDF por definir. |
| RNF-02 | Denegar solicitudes sin autorización. | 100% de casos negativos rechazados en pruebas. |

12. **Definition of Done**

**a) DoD general**
- [ ] Revisión, tests (80% [SUPUESTO]) y CA aprobados por QA.
- [ ] SAST/SCA sin críticos/altos ni secretos; RS verificados; sin defectos bloqueantes.
- [ ] Auditoría, docs, demo y aceptación PO completos.

**b) DoD específico**
- [ ] Probado payload con checks true/false, contador y confirmación cancelada.
- [ ] “Ya registrada” bloquea reenvíos; backend define indicador al reabrir pantalla.
- [ ] Probados PDF válido, error HTTP y autorización.
- [ ] Clasificación/retención del PDF aprobada.

13. **Notas para QA**

- CA-01/02: asistentes, búsqueda, checks y contador; CA-03/04/05: IDs 619936/619937, confirmar/cancelar, duplicado y reapertura.
- CA-06/07: PDF válido, error JSON, vacío y timeout; CA-08/09: permiso e IDs propio/ajeno/inexistente.

14. **Preguntas para refinamiento y supuestos**

| # | Pregunta o supuesto | Dirigida a |
|---|---|---|
| 1 | ¿Qué campo del GET indica que ya se registró la asistencia, incluso al reabrir la ruta? | Dev / PO |
| 2 | Confirmar nombres/prioridad de campos de expediente/comparendo. | Dev / PO |
| 3 | ¿PDF es reporte operativo o documento de expediente con requisitos AGN? ¿Cuál es su clasificación y retención? | PO / Gestión documental / CISO |
| 4 | ¿El POST es idempotente y qué límites de asistentes, latencia y tamaño PDF se esperan? | Dev / PO |

---

## Tabla resumen

| HU | Title | Prioridad | N.º CA | Labels | Dependencias |
|---|---|---:|---:|---|---|
| HU-01 | CP : Crear una pedagogía y asociarle comportamientos contrarios | Must | 6 | `Pedagogia`, `Catalogo`, `ComportamientoContrario`, `SAUL3` | GET comportamientos; POST creación; tipo y permiso |
| HU-02 | CP : Programar una jornada pedagógica | Must | 7 | `Pedagogia`, `Programacion`, `Capacitador`, `SAUL3` | GET inicial; POST programación [SUPUESTO]; catálogos |
| HU-03 | CP : Consultar las programaciones pedagógicas | Must | 6 | `Pedagogia`, `Listado`, `Programacion`, `SAUL3` | GET listado; permisos; HU-04 |
| HU-04 | CP : Registrar y consultar la asistencia a una pedagogía | Must | 9 | `Pedagogia`, `Asistencia`, `DatosPersonales`, `ReportePDF`, `SAUL3` | GET asistentes; POST asistencia; PDF; autorización e indicador de estado |
