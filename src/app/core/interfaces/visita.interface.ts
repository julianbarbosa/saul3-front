/** Usuario de SAUL tal como lo serializa la entidad (visitador, supervisor). */
export interface PersonaSaulRaw {
  firstName?: string | null;
  lastName?: string | null;
}

/** Fecha serializada por SAUL (DateTime de PHP): se usa `timestamp` en segundos. */
export interface FechaSaulRaw {
  timestamp: number;
}

/**
 * Respuesta de `GET /visita/{idVisita}` (saul2: VisitaController::listarAction, entidad Visita.php).
 * Son los datos generales de la visita, no los valores de los campos del formulario
 * (esos llegan en `GET /visita/generar/{idVisita}`).
 * Solo se tipan los campos que usa ssjfront; la entidad trae más.
 */
export interface VisitaDetalle {
  idVisita: number;
  idVisitador?: number | null;
  idTipoVisita?: number | null;
  /** 1 = formulario dinámico. */
  esDinamica?: number | null;
  estado?: { nombre?: string | null; codigo?: string | null } | null;
  visitador?: PersonaSaulRaw | null;
  supervisor?: PersonaSaulRaw | null;
  tipoVisita?: { descripcion?: string | null; codigo?: string | null } | null;
  solicitud?: { radicado?: string | null; radicadohijo?: string | null } | null;
  radicadoInspeccion?: string | null;
  /** Coordenadas como texto (columnas `text` en BD). */
  longitud?: string | null;
  latitud?: string | null;
  observaciones?: string | null;
  /** «Respuesta a solicitante» (columna `visita.respuesta`). */
  respuesta?: string | null;
  nombreTitular?: string | null;
  direccionQueja?: string | null;
  fechaProgramacion?: FechaSaulRaw | null;
  fechaVisita?: FechaSaulRaw | null;
}

/** Ubicación de la visita ya validada, en grados decimales (WGS84), lista para el mapa. */
export interface UbicacionVisita {
  latitud: number;
  longitud: number;
}

/** Encabezado «Registro de Visita», igual al de SAUL (registrarVisita.tpl.html). */
export interface VisitaEncabezado {
  consecutivo: number;
  estado: string;
  visitador: string;
  revisor: string;
  tipoVisita: string;
  radicadoSolicitud: string | null;
  radicadoRespuesta: string | null;
  radicadoInspeccion: string | null;
}

/** Respuesta cruda de saul3 `/visita/generar/{id}` (conserva el formato legacy de saul2). */
export interface ItemVisitaCampoRaw {
  idItemVisita: number;
  nombre: string;
  codigo: string;
  descripcion: string | null;
  tipoItem: string;
  parametros: {
    dominio?: string;
    label?: string;
    opciones?: string[];
    /**
     * Opciones de la tabla `dominio` para listas con `dominio` (infracciones urbanísticas…).
     * Se muestra el nombre y se guarda el id, como en SAUL.
     */
    opcionesDominio?: { id: number; nombre: string }[];
    /** Marca opcional de obligatoriedad (true | 1 | '1' | 'true'). Prevalece sobre la lista local. */
    requerido?: boolean | number | string;
  } | null;
  soloLectura: number;
  valor?: string | number | boolean | null;
}

export interface VisitaFormularioCategoriaRaw {
  idCategoriaItem: number;
  nombre: string;
  descripcion: string | null;
  posicion: number;
  createdAt?: { timestamp: number };
  updatedAt?: { timestamp: number };
  arrayDescripcion?: string[];
  arrayItems: {
    item: {
      nombre: string;
      items: ItemVisitaCampoRaw[];
    };
  }[];
}

/** Formulario normalizado para la UI y el guardado. `codigo` y `valor` no se reescriben. */
export interface VisitaCampo {
  id: number;
  codigo: string;
  nombre: string;
  tipo: string;
  label: string | null;
  dominio: string | null;
  opciones: string[] | null;
  /** Lista de `dominio`: valor guardado = id, texto visible = nombre. */
  opcionesDominio?: { value: string; label: string }[] | null;
  descripcion: string | null;
  soloLectura: boolean;
  /** Obligatorio según el API (columna `itemvisita.requerido` = 1). */
  requerido?: boolean;
  valor: string | number | boolean | null;
  /** Clases Bootstrap u otras para el contenedor del campo (ej. col-md-6). */
  clase?: string | null;
}

/** Fila visual. Las celdas apuntan a los mismos objetos de `campos`. */
export interface VisitaFilaTabla {
  titulo: string;
  celdas: (VisitaCampo | null)[];
}

/** Presentación de una categoría con varias columnas. No sustituye a `campos`. */
export interface VisitaTabla {
  encabezados: string[];
  tituloIndependiente: boolean;
  filas: VisitaFilaTabla[];
}

/** Trozo de la categoría en el orden original: una tabla o campos sueltos. */
export interface BloquePresentacion {
  tabla: VisitaTabla | null;
  campos: VisitaCampo[];
}

export interface VisitaCategoria {
  id: number;
  nombre: string;
  posicion: number;
  descripcion: string | null;
  creadoEn: string | null;
  actualizadoEn: string | null;
  campos: VisitaCampo[];
  tabla: VisitaTabla | null;
  /** Orden de tablas y campos sueltos. Si falta, la pantalla deriva un bloque. */
  bloques?: BloquePresentacion[];
}

/**
 * Fila del listado de visitas (`GET /visita` de saul2, VisitaRepository::consultarNoCerrado).
 * Los nombres son los que devuelve el backend; no se renombran.
 */
export interface VisitaListadoFila {
  idvisita: number;
  idsolicitud: number;
  direccion?: string | null;
  radicado?: string | null;
  radicadoInspeccion?: string | null;
  identificacionDocumento?: string | null;
  numIdentificacionRevisor?: string | null;
  nombreTipoSolicitud?: string | null;
  nombreEstado?: string | null;
  codigoEstado?: string | null;
  visitador?: string | null;
  supervisor?: string | null;
  /** Ruta de SAUL para gestionar la visita según su tipo y estado (ej. `/visita/registrar/`). */
  ruta?: string | null;
  fechaVisita?: FechaSaulRaw | string | null;
  fechaRevision?: FechaSaulRaw | string | null;
  /** saul3 devuelve la columna de MySQL tal cual: `fechavisita` y `fecharevision`. */
  fechavisita?: FechaSaulRaw | string | null;
  fecharevision?: FechaSaulRaw | string | null;
  fecha_programacion?: FechaSaulRaw | string | null;
  comuna?: number | string | null;
  /** Días desde la asignación: 1 = más de 20 días (rojo), 2 = más de 15 (amarillo), 0 = a tiempo. */
  rowWarning?: number | string | null;
}

/** Respuesta completa de `GET /visita`. `visitadores` y `estados` alimentan los filtros. */
export interface VisitaListadoRespuesta {
  /** Solo viene cuando falla (ej. sin sesión ni token): `{ success: false, msg }`. */
  success?: boolean;
  msg?: string;
  data: VisitaListadoFila[];
  totalItems: number;
  visitadores?: { visitador: string | null }[];
  estados?: { codigoEstado: string | null }[];
  /** Días del semáforo (tabla `parametro`): rojo si supera `alta`, amarillo si supera `media`. */
  umbralesAlerta?: UmbralesAlertaVisita;
}

/** Días desde la asignación que marcan la fila en rojo (`alta`) o en amarillo (`media`). */
export interface UmbralesAlertaVisita {
  alta: number;
  media: number;
}

/** Lo que pide la pantalla: página, tamaño y filtros por columna (campo → valor). */
export interface VisitaListadoConsulta {
  page: number;
  pageSize: number;
  filtros: Record<string, string>;
  orderBy?: string;
  orderDir?: 'ASC' | 'DESC';
}

/** Respuesta `{ success, message | msg }` de las acciones sobre una visita. */
export interface VisitaAccionRespuesta {
  success: boolean;
  message?: string;
  msg?: string;
}

/** Botones de estado de la gestión: cada uno es una ruta POST `/visita/{idVisita}/{accion}` de saul3. */
export type AccionEstadoVisita = 'enviar-revision' | 'pasar-firma' | 'devolver' | 'firmar';

/**
 * Acciones del recuadro «Acciones de la visita» en saul3:
 * PATCH `/visita/{id}/radicado`, POST `/visita/{id}/anular-asignacion` y POST `/visita/{id}/anular`.
 * Piden el motivo, que queda en el historial de la solicitud.
 * POST `/visita/pasar-control-posterior/{id}` no pide motivo (como en SAUL), pero también queda
 * en el historial.
 */
export type AccionAdministrativaVisita =
  'cambiar-radicado' | 'anular-asignacion' | 'pasar-control-posterior' | 'anular-visita';

/** Respuesta de un cambio de estado: además del mensaje, el estado en que quedó la visita. */
export interface VisitaCambioEstadoRespuesta extends VisitaAccionRespuesta {
  data?: { estado: { codigo: string; nombre: string } };
}

/**
 * Datos que pide «Firmar»: el estado final y, si se marcó «¿Requiere una nueva visita?»,
 * la fecha (aaaa-mm-dd) en que se programa. `null` = no requiere nueva visita.
 */
export interface DatosFirmaVisita {
  idEstadoFinal: number;
  fechaNuevaVisita: string | null;
}

/** Opción de «Estado final de visita» (GET `/visita/estados-finales`, registros de `dominio`). */
export interface EstadoFinalVisita {
  id: number;
  nombre: string;
}

/** GET `/visita/{idVisita}/adjuntos`: un archivo de la sección «Archivos Adjuntos». */
export interface AdjuntoVisita {
  idVisitaXDocumento: number;
  nombreOriginal: string | null;
  /** Nombre físico: se descarga con GET `/visita/documento/{archivo}`. */
  archivo: string;
}

/** POST `/visita/validar-direccion`: visita en proceso con la misma dirección o el mismo NPN. */
export interface VisitaDuplicada {
  idVisita: number;
  idSolicitud: number;
  radicado: string | null;
  tipoVisita: string | null;
  estado: string;
  direccion: string | null;
  npn: string | null;
  coincidePor: 'direccion' | 'npn' | 'direccion_npn';
}

/**
 * Una solicitud del Reporte de solicitudes de visitas (GET `/visita/reporte-solicitudes`).
 * El backend no envía los atributos que están en null; por eso casi todos son opcionales.
 */
export interface ReporteSolicitudVisita {
  idVisita: number;
  idSolicitud: number;
  radicado?: string;
  fechaSolicitud?: string;
  direccion?: string;
  tipoVisita?: { codigo?: string; nombre?: string };
  estado?: { codigo?: string; nombre?: string };
  /** Respuestas de Control Posterior; no viene cuando la visita no las tiene. */
  controlPosterior?: Record<string, unknown>;
}

/** Respuesta del Reporte de solicitudes de visitas: es el mismo contenido que se descarga en JSON. */
export interface ReporteSolicitudesVisitaRespuesta {
  success: boolean;
  msg: string;
  data: {
    fechaInicial: string;
    fechaFinal: string;
    fechaGeneracion: string;
    estado: string;
    total: number;
    solicitudes: ReporteSolicitudVisita[];
  };
}

/**
 * «Ver historial» de la bandeja (saul3: GET /visita/solicitud/{idSolicitud}/historial).
 * Todo llega en texto plano: se muestra como texto, nunca como HTML.
 */
export interface HistorialSolicitudVisita {
  solicitante: {
    tipoIdentificacion: string;
    numeroIdentificacion: string;
    nombre: string;
    direccion: string;
    telefono: string;
    correo: string;
  };
  solicitud: {
    idSolicitud: number;
    tipo: string;
    /** Solo dígitos, o null si no tiene. */
    radicado: string | null;
    estado: string;
    /** `aaaa-mm-dd hh:mm:ss`. */
    fechaCreacion: string | null;
  };
  /** Del más antiguo al más reciente. */
  movimientos: MovimientoHistorialSolicitud[];
}

export interface MovimientoHistorialSolicitud {
  id: number;
  estadoAnterior: string;
  estadoActual: string;
  comentario: string;
  /** Solo dígitos, o null si no tiene. */
  radicado: string | null;
  funcionario: string;
  fecha: string | null;
}

export interface HistorialSolicitudVisitaRespuesta {
  success: boolean;
  msg?: string;
  data?: HistorialSolicitudVisita;
}
