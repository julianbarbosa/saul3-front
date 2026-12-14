import {
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { normalizarNombreCampo } from '../../../core/constants/visita-campos-obligatorios';
import {
  AccionEstadoVisita,
  BloquePresentacion,
  DatosFirmaVisita,
  EstadoFinalVisita,
  VisitaCampo,
  VisitaCategoria,
  UbicacionVisita,
  VisitaDetalle,
  VisitaDuplicada,
  VisitaEncabezado,
  VisitaTabla,
} from '../../../core/interfaces/visita.interface';
import { DireccionSeleccionada } from '../../../core/interfaces/nomenclatura.interface';
import { Barrio, CatastroService } from '../../../core/services/catastro.service';
import { FormatoTextoService } from '../../../core/services/formato-texto.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { ValidadorImagenService } from '../../../core/services/validador-imagen.service';
import { VisitaLimpiaService } from '../../../core/services/visita-limpia.service';
import { aEncabezadoVisita, VisitaService } from '../../../core/services/visita.service';
import { Button } from '../../../shared/components/button/button';
import { Calendario } from '../../../shared/components/calendario/calendario';
import {
  ModalMensajeComponent,
  ModalMensajeVariante,
} from '../../../shared/components/modal-mensaje/modal-mensaje';
import { FormViewerField } from '../../../shared/components/form-viewer/form-viewer-field';
import { FormViewer } from '../../../shared/components/form-viewer/form-viewer';
import { InputDireccion } from '../../../shared/components/input-direccion/input-direccion';
import {
  InputText,
  MENSAJE_CAMPO_REQUERIDO,
} from '../../../shared/components/input-text/input-text';
import { MapComponent } from '../../../shared/components/map/map';
import { Select, SelectOption } from '../../../shared/components/select/select';
import { Textarea } from '../../../shared/components/textarea/textarea';
import {
  calcularEstadoPaso,
  EstadoPaso,
  PasoLineaAvance,
  LineaDeAvance,
} from '../../../shared/components/linea-de-avance/linea-de-avance';
import { SharedModule } from '../../../shared/shared-module';
import { calendarioAIso, isoACalendario } from '../../../shared/utils/fecha-calendario';
import {
  AccionesVisita,
  PERMISO_VISITA_FIRMAR,
  PERMISO_VISITA_GESTIONAR,
  PERMISO_VISITA_REVISAR,
} from '../components/acciones-visita/acciones-visita';
import { AdjuntosVisita } from '../components/adjuntos-visita/adjuntos-visita';
import { CampoImagen } from '../components/campo-imagen/campo-imagen';
import { RespuestaVisita } from '../components/respuesta-visita/respuesta-visita';
import { VisitasDuplicadas } from '../components/visitas-duplicadas/visitas-duplicadas';
import { calcularArea, formatearArea } from './calculadora-dimensiones';
import { fechaParaInput, fechaParaSaul, horaParaInput, horaParaSaul } from './fecha-hora-visita';
import { configuracionVisita } from './configuracion-visita';

export type ModoVisualizacion = 'normal' | 'acordion' | 'horizontal';

/** Centro del mapa cuando la visita no trae coordenadas válidas (Cali, igual que `MapComponent`). */
const UBICACION_POR_DEFECTO: UbicacionVisita = { latitud: 3.4516, longitud: -76.5225 };

/** Id de la visita en gestión: no va en la URL; solo en `history.state` y sesión del tab. */
export const ID_VISITA_GESTION_SESION = 'ssj-visita-gestion-id';

/**
 * Confirmación antes de cada botón de estado (SAUL: «¿Confirma que finalizó el proceso?»),
 * con el modal de mensajes de saul3 (app-modal-mensaje).
 */
interface ConfirmacionCambioEstado {
  titulo: string;
  mensaje: string;
  /** Texto del botón que ejecuta la acción. */
  boton: string;
  variante: ModalMensajeVariante;
}

const CONFIRMACION_CAMBIO_ESTADO: Readonly<Record<AccionEstadoVisita, ConfirmacionCambioEstado>> = {
  'enviar-revision': {
    titulo: 'Enviar a revisión',
    mensaje: '¿Confirma que desea enviar la visita a revisión?',
    boton: 'Enviar a revisión',
    variante: 'confirmacion',
  },
  'pasar-firma': {
    titulo: 'Pasar a firma',
    mensaje: '¿Confirma que desea pasar la visita a firma?',
    boton: 'Pasar a firma',
    variante: 'confirmacion',
  },
  devolver: {
    titulo: 'Devolver visita',
    mensaje: '¿Confirma que desea devolver la visita al visitador?',
    boton: 'Devolver',
    variante: 'advertencia',
  },
  firmar: {
    titulo: 'Firmar visita',
    mensaje: '¿Confirma que desea firmar la visita? Una vez firmada no se puede modificar.',
    boton: 'Firmar',
    variante: 'advertencia',
  },
};

/** Cambio de estado que espera la confirmación del usuario. */
interface CambioEstadoPendiente {
  accion: AccionEstadoVisita;
  firma: DatosFirmaVisita | null;
}

/**
 * Nombres (normalizados con `normalizarNombreCampo`) de los campos ligados al barrio.
 * Se comparan contra label (parametro.label), nombre y código de `itemvisita`, que cambian
 * por formulario: v5 «Nombre barrio» (label «BARRIO O URBANIZACIÓN»), v6 y v13 «Nombre barrio»,
 * v15 «Barrio» (label «BARRIO O URBANIZACIÓN»); el código es «Codigo barrio» o «Código de barrio».
 * «Barrio o Sector» (barrio_sector) queda fuera: admite sectores que no están en catastro.
 */
const NOMBRES_CAMPO_BARRIO: ReadonlySet<string> = new Set([
  'barrio urbanizacion',
  'nombre barrio',
  'barrio',
]);
const NOMBRES_CAMPO_CODIGO_BARRIO: ReadonlySet<string> = new Set(['codigo barrio']);
const NOMBRES_CAMPO_COMUNA: ReadonlySet<string> = new Set(['comuna']);

/**
 * Columnas de «Datos Presuntas Infracciones» (Control Preventivo). Se reconocen por el código
 * del campo (infraccion1_areas…) o por el encabezado de la columna («Dimensiones», «Área (m2)»),
 * sin tildes ni mayúsculas. Solo se emparejan dentro de la misma fila de la tabla.
 */
const CLAVE_COLUMNA_DIMENSIONES = 'dimension';
const CLAVE_COLUMNA_AREA = 'area';

interface ParRegistro {
  imagen: VisitaCampo;
  descripcion: VisitaCampo | null;
}

interface CeldaRegistro {
  campo: VisitaCampo;
  clase: string;
  salto: boolean;
}

/** Qué pinta cada paso de la línea de avance. */
export type TipoPaso = 'mapa' | 'categoria' | 'adjuntos' | 'observaciones';

/**
 * Paso del modo Normal (KIT UI SAUL3, pág. 12): el Mapa, cada categoría y al final
 * Archivos Adjuntos y Observaciones.
 */
export interface PasoFormulario extends PasoLineaAvance {
  id: number;
  tipo: TipoPaso;
  categoria: VisitaCategoria | null;
}

interface BloqueCampos {
  id: number;
  filas: CeldaRegistro[][];
  campos: VisitaCampo[];
}

@Component({
  selector: 'app-gestion',
  imports: [
    SharedModule,
    AccionesVisita,
    AdjuntosVisita,
    Button,
    Calendario,
    CampoImagen,
    FormViewer,
    InputDireccion,
    InputText,
    MapComponent,
    ModalMensajeComponent,
    RespuestaVisita,
    Select,
    LineaDeAvance,
    Textarea,
    VisitasDuplicadas,
  ],
  templateUrl: './gestion.html',
  styleUrl: './gestion.css',
})
export class Gestion implements OnInit, OnDestroy {
  /** Id reservado para la categoría fija «Mapa» (no viene del API). */
  readonly categoriaMapaId = 0;
  readonly categoriaMapaNombre = 'Mapa';
  /** Ids reservados de los pasos fijos del final (negativos: no chocan con las categorías). */
  readonly pasoAdjuntosId = -1;
  readonly pasoObservacionesId = -2;

  /** Estructura del formulario con sus valores (GET /visita/generar/{id}). */
  readonly dataForm = signal<VisitaCategoria[]>([]);
  /** Datos generales de la visita (GET /visita/{id}). null mientras carga o si falla. */
  readonly visitaDetalle = signal<VisitaDetalle | null>(null);
  /** Visitas en proceso con la misma dirección o NPN, por id de campo (botón «Ver duplicados»). */
  readonly duplicadosPorCampo = signal<ReadonlyMap<number, VisitaDuplicada[]>>(new Map());
  /** Visitas que muestra el aviso de duplicados; null = aviso cerrado. */
  readonly duplicadosAbiertos = signal<VisitaDuplicada[] | null>(null);
  /** «Archivos Adjuntos»: SAUL la oculta en las visitas anexo de LIOEP (`control_lioep_anexo`). */
  readonly muestraAdjuntos = computed(() => {
    const visita = this.visitaDetalle();
    return visita !== null && visita.tipoVisita?.codigo !== 'control_lioep_anexo';
  });
  /** Encabezado «Registro de Visita»: se recalcula solo cuando cambia `visitaDetalle`. */
  readonly encabezado = computed<VisitaEncabezado | null>(() => {
    const visita = this.visitaDetalle();
    return visita ? aEncabezadoVisita(visita) : null;
  });

  readonly encabezadoFields = computed<FormViewerField[]>(() => {
    const v = this.encabezado();
    if (!v) {
      return [];
    }
    const fields: FormViewerField[] = [
      { label: 'Consecutivo', value: v.consecutivo, type: 'text', colMd: 12 },
      { label: 'Estado', value: v.estado, type: 'text', colMd: 12, emptyText: 'Sin estado' },
      { label: 'Visitador', value: v.visitador, type: 'text', colMd: 12, emptyText: 'Sin asignar' },
      { label: 'Revisor', value: v.revisor, type: 'text', colMd: 12, emptyText: 'Sin asignar' },
      { label: 'Tipo de Visita', value: v.tipoVisita, type: 'text', colMd: 12, emptyText: 'Sin tipo' },
    ];
    if (v.radicadoSolicitud) {
      fields.push({
        label: 'Radicado Solicitud',
        value: v.radicadoSolicitud,
        type: 'text',
        colMd: 12,
      });
    }
    if (v.radicadoRespuesta) {
      fields.push({
        label: 'Radicado Respuesta',
        value: v.radicadoRespuesta,
        type: 'text',
        colMd: 12,
      });
    }
    if (v.radicadoInspeccion) {
      fields.push({
        label: 'Radicado Remisión a Inspección',
        value: v.radicadoInspeccion,
        type: 'text',
        colMd: 12,
      });
    }
    return fields;
  });
  /** Ubicación real de la visita (null si no trae coordenadas válidas). La limpia VisitaLimpiaService. */
  readonly ubicacion = computed<UbicacionVisita | null>(() =>
    this.visitaLimpiaService.ubicacion(this.visitaDetalle()),
  );
  /** Lo que se pinta en el mapa: la ubicación de la visita o, si no hay, Cali. */
  readonly centroMapa = computed<UbicacionVisita>(() => this.ubicacion() ?? UBICACION_POR_DEFECTO);

  /**
   * Campos obligatorios: los que el API marca con `requerido`
   * (columna `itemvisita.requerido` = 1 en la base de datos).
   */
  readonly camposRequeridos = computed<ReadonlySet<VisitaCampo>>(
    () =>
      new Set(
        this.dataForm()
          .flatMap((categoria) => categoria.campos)
          .filter((campo) => campo.requerido === true),
      ),
  );

  /** Categoría a la que pertenece cada campo (para validar por paso). */
  private readonly categoriaPorCampo = computed<ReadonlyMap<VisitaCampo, number>>(
    () =>
      new Map(
        this.dataForm().flatMap((categoria) =>
          categoria.campos.map((campo) => [campo, categoria.id]),
        ),
      ),
  );

  /** Categorías en las que ya se pidió validar: sus obligatorios vacíos se muestran en rojo. */
  readonly categoriasValidadas = signal<ReadonlySet<number>>(new Set());

  /**
   * Pasos del modo Normal: el Mapa, las categorías en su orden y al final
   * Archivos Adjuntos (no aplica a las visitas anexo de LIOEP) y Observaciones.
   */
  readonly pasos = computed<PasoFormulario[]>(() => {
    const pasos: PasoFormulario[] = [
      { id: this.categoriaMapaId, nombre: this.categoriaMapaNombre, tipo: 'mapa', categoria: null },
      ...this.dataForm().map((categoria) => ({
        id: categoria.id,
        nombre: categoria.nombre,
        tipo: 'categoria' as const,
        categoria,
      })),
    ];
    if (this.muestraAdjuntos()) {
      pasos.push({
        id: this.pasoAdjuntosId,
        nombre: 'Archivos Adjuntos',
        tipo: 'adjuntos',
        categoria: null,
      });
    }
    if (this.visitaDetalle() !== null) {
      pasos.push({
        id: this.pasoObservacionesId,
        nombre: 'Observaciones',
        tipo: 'observaciones',
        categoria: null,
      });
    }
    return pasos;
  });
  /** Paso abierto (índice en `pasos`). Solo uno a la vez, como en el KIT. */
  readonly pasoActual = signal(0);
  /**
   * Pasos que el usuario ya dejó con «Continuar». SAUL no guarda este estado: se pierde al recargar.
   * Los valores sí quedan guardados, porque cada campo se guarda al salir de él.
   */
  readonly pasosHechos = signal<ReadonlySet<number>>(new Set());

  visualizacion: ModoVisualizacion = 'normal';
  readonly visualizaciones = ['Normal', 'Acordion', 'Horizontal'];
  categoriaHorizontalIndice = 0;
  categoriaActivaId: number | null = null;

  private readonly etiquetaPorModo: Record<ModoVisualizacion, string> = {
    normal: 'Normal',
    acordion: 'Acordion',
    horizontal: 'Horizontal',
  };

  private readonly modoPorEtiqueta: Record<string, ModoVisualizacion> = {
    Normal: 'normal',
    Acordion: 'acordion',
    Horizontal: 'horizontal',
  };

  private readonly visitaService = inject(VisitaService);
  private readonly visitaLimpiaService = inject(VisitaLimpiaService);
  private readonly formatoTextoService = inject(FormatoTextoService);
  private readonly route = inject(ActivatedRoute);
  private readonly catastroService = inject(CatastroService);
  private readonly validadorImagen = inject(ValidadorImagenService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly permisos = inject(PermisosService);

  /** Barrios de catastro para el campo «Barrio o Urbanización». */
  readonly barrios = signal<Barrio[]>([]);

  idVisita: number | null = null;
  /**
   * Error de la gestión (cargar, guardar campos e imágenes, generar PDF): se muestra en app-modal-mensaje.
   * Signal: así Angular (zoneless) redibuja el aviso aunque se asigne desde una respuesta HTTP.
   */
  readonly mensajeError = signal('');
  /** Resultado exitoso de «Generar PDF»: se muestra en app-modal-mensaje. */
  readonly mensajeExito = signal('');
  /** true mientras saul3 arma el PDF del informe (evita dobles clics). */
  readonly generandoInforme = signal(false);
  /**
   * Como `esModoObservacion` de SAUL (`accion === 'observar'`): se ve todo, no se guarda nada.
   * Se activa con `/visita/gestionar?accion=observar`.
   */
  modoObservacion = false;
  /**
   * «Comentarios internos del proceso». En SAUL viajan con el cambio de estado
   * (Devolver / Pasar a firma / Firmar) y quedan en el historial; no se guardan solos.
   */
  readonly comentarioInterno = signal('');
  /** true mientras saul3 cambia el estado (bloquea los botones para evitar dobles clics). */
  readonly cambiandoEstado = signal(false);
  /** Botón de estado pulsado que espera «Confirmar» en el modal; null = modal cerrado. */
  readonly cambioEstadoPorConfirmar = signal<CambioEstadoPendiente | null>(null);
  /** Textos del modal de confirmación del cambio de estado pendiente. */
  readonly confirmacionCambioEstado = computed<ConfirmacionCambioEstado | null>(() => {
    const pendiente = this.cambioEstadoPorConfirmar();
    if (pendiente === null) {
      return null;
    }
    const base = CONFIRMACION_CAMBIO_ESTADO[pendiente.accion];
    const fecha = pendiente.accion === 'firmar' ? (pendiente.firma?.fechaNuevaVisita ?? null) : null;
    return fecha
      ? { ...base, mensaje: `${base.mensaje} Se creará una nueva visita para el ${isoACalendario(fecha)}.` }
      : base;
  });
  /** Opciones de «Estado final de visita»; solo se consultan si el usuario puede firmar. */
  readonly estadosFinales = signal<EstadoFinalVisita[]>([]);

  /** Error de la calculadora por id del campo «Dimensiones». */
  readonly erroresDimension = signal<ReadonlyMap<number, string>>(new Map());
  /** Campo «Dimensiones» (id) → campo «Área» de la misma fila. Se arma una vez por formulario. */
  private readonly areaPorDimension = computed(() => this.emparejarDimensionArea(this.dataForm()));
  /** Ids de los campos «Área» que se llenan con la calculadora (no se editan a mano). */
  private readonly areasCalculadas = computed(
    () => new Set([...this.areaPorDimension().values()].map((area) => area.id)),
  );

  private readonly versionCampo = new Map<string, number>();
  private readonly archivosPendientes = new Map<string, { file: File; vistaPrevia: string }>();
  private readonly archivoEnviado = new Map<string, File>();
  /** Última selección por campo: si llega otra mientras se valida, la anterior se descarta. */
  private readonly seleccionEnCurso = new Map<string, number>();
  private readonly bloquesPorCampos = new WeakMap<VisitaCampo[], BloqueCampos[]>();
  private readonly sueltosPorCategoria = new WeakMap<VisitaCategoria, VisitaCampo[]>();
  private readonly bloquesPorCategoria = new WeakMap<VisitaCategoria, BloquePresentacion[]>();
  private readonly encabezadosPorTabla = new WeakMap<VisitaTabla, string[]>();
  private readonly columnaTituloPorTabla = new WeakMap<VisitaTabla, 'titulo' | null>();
  private readonly contextoPorCampo = new WeakMap<
    VisitaCampo,
    { campo: VisitaCampo; etiqueta: string; ocultarEtiqueta: boolean }
  >();
  private readonly imagenesNoDisponibles = new Set<string>();
    /** Imágenes guardadas descargadas con token (nombre → URL blob:). */
  private readonly imagenesGuardadas = signal(new Map<string, string | null>());
  private readonly descargandoImagenes = new Set<string>();
  private readonly extensionesImagen = ['png', 'jpeg', 'jpg'];

  get visualizacionSeleccionada(): string {
    return this.etiquetaPorModo[this.visualizacion];
  }

  get esCategoriaMapaHorizontal(): boolean {
    return this.categoriaHorizontalIndice === 0;
  }

  get categoriaHorizontalActual(): VisitaCategoria | null {
    if (this.esCategoriaMapaHorizontal) {
      return null;
    }
    const categorias = this.dataForm();
    const indiceDatos = this.categoriaHorizontalIndice - 1;
    if (indiceDatos < 0 || indiceDatos >= categorias.length) {
      return null;
    }
    return categorias[indiceDatos];
  }

  get totalCategoriasHorizontal(): number {
    return this.dataForm().length + 1;
  }

  get indiceCategoriaHorizontalVisible(): number {
    return this.totalCategoriasHorizontal === 0 ? 0 : this.categoriaHorizontalIndice + 1;
  }

  get puedeIrCategoriaAnterior(): boolean {
    return this.categoriaHorizontalIndice > 0;
  }

  get puedeIrCategoriaSiguiente(): boolean {
    return this.categoriaHorizontalIndice < this.totalCategoriasHorizontal - 1;
  }

  ngOnInit(): void {
    this.catastroService.getBarrios().subscribe((lista) => this.barrios.set(lista));
    this.modoObservacion = this.route.snapshot?.queryParamMap?.get('accion') === 'observar';
    const id = this.resolverIdVisita();
    if (!Number.isFinite(id) || id <= 0) {
      this.idVisita = null;
      this.dataForm.set([]);
      return;
    }
    void this.cargarFormulario(id);
  }

  ngOnDestroy(): void {
    sessionStorage.removeItem(ID_VISITA_GESTION_SESION);
    this.cerrarEditor();
    this.liberarSelecciones();
    this.liberarImagenesGuardadas();
  }

  /** Id recibido al navegar (state) o al recargar (sessionStorage del mismo tab). */
  private resolverIdVisita(): number {
    const desdeEstado = Number((history.state as { idVisita?: unknown })?.idVisita);
    if (Number.isFinite(desdeEstado) && desdeEstado > 0) {
      sessionStorage.setItem(ID_VISITA_GESTION_SESION, String(desdeEstado));
      return desdeEstado;
    }
    const desdeSesion = Number(sessionStorage.getItem(ID_VISITA_GESTION_SESION));
    return Number.isFinite(desdeSesion) && desdeSesion > 0 ? desdeSesion : Number.NaN;
  }

  private async cargarFormulario(idVisita: number): Promise<void> {
    // Otra visita: se empieza desde el primer paso.
    this.pasoActual.set(0);
    this.pasosHechos.set(new Set());
    this.categoriasValidadas.set(new Set());
    this.cerrarEditor();
    this.liberarSelecciones();
    this.liberarImagenesGuardadas();
    this.imagenesNoDisponibles.clear();
    this.idVisita = idVisita;
    this.visitaDetalle.set(null);
    this.mensajeError.set('');
    try {
      const formularioRaw = await firstValueFrom(this.visitaService.obtenerFormulario(idVisita));
      const formulario = await this.formatoTextoService.formatearFormulario(
        this.visitaLimpiaService.limpiar(formularioRaw, configuracionVisita),
      );
      console.log(formulario);
      this.dataForm.set(formulario);
    } catch (error) {
      // Antes, este error cortaba el método y nunca se consultaba el encabezado.
      console.error('No se pudo generar el formulario de la visita', error);
      if (this.idVisita === idVisita) {
        this.dataForm.set([]);
        this.mensajeError.set(
          'No se pudo cargar el formulario de la visita. Intente recargar la página.',
        );
      }
    }
    this.categoriaHorizontalIndice = 0;
    this.categoriaActivaId = this.categoriaMapaId;
    // Después de generar (haya salido bien o no), se consultan los datos de la visita.
    await this.consultarVisita(idVisita);
  }

  /**
   * Consulta el detalle de la visita (GET /visita/{id}). Si falla, el formulario
   * sigue visible y se avisa con `mensajeError`.
   */
  async consultarVisita(idVisita: number): Promise<void> {
    try {
      const visita = await firstValueFrom(this.visitaService.findById(idVisita));
      // Si mientras tanto se abrió otra visita, esta respuesta ya no aplica.
      if (this.idVisita === idVisita) {
        this.visitaDetalle.set(visita);
        this.cargarEstadosFinales(visita);
      }
    } catch (error) {
      console.error('No se pudo consultar la visita', error);
      // Si ya hay un aviso (por ejemplo, del formulario), no se reemplaza.
      if (this.idVisita === idVisita && !this.mensajeError()) {
        this.mensajeError.set(
          'No se pudo consultar la información de la visita. Intente recargar la página.',
        );
      }
    }
  }

  /**
   * Botones de estado (Enviar a revisión, Pasar a firma, Devolver, Firmar): abre el modal
   * de confirmación. El cambio se hace en `confirmarCambioEstado`.
   */
  cambiarEstado(accion: AccionEstadoVisita, firma: DatosFirmaVisita | null = null): void {
    if (this.idVisita === null || this.modoObservacion || this.cambiandoEstado()) {
      return;
    }
    this.cambioEstadoPorConfirmar.set({ accion, firma });
  }

  cancelarCambioEstado(): void {
    this.cambioEstadoPorConfirmar.set(null);
  }

  /**
   * Ejecuta el cambio confirmado. saul3 valida el estado, el usuario, el permiso y el
   * barrio/comuna; aquí solo se muestra el resultado. Al terminar se vuelve a consultar
   * la visita para pintar el estado nuevo.
   */
  async confirmarCambioEstado(): Promise<void> {
    const pendiente = this.cambioEstadoPorConfirmar();
    const idVisita = this.idVisita;
    this.cambioEstadoPorConfirmar.set(null);
    if (pendiente === null || idVisita === null || this.cambiandoEstado()) {
      return;
    }
    const { accion, firma } = pendiente;

    this.cambiandoEstado.set(true);
    this.mensajeError.set('');
    try {
      const respuesta = await firstValueFrom(
        this.visitaService.cambiarEstado(idVisita, accion, this.comentarioInterno().trim(), firma),
      );
      if (!respuesta?.success) {
        this.mensajeError.set(
          respuesta?.msg || respuesta?.message || 'No fue posible cambiar el estado de la visita.',
        );
        return;
      }
      this.comentarioInterno.set('');
      this.mensajeExito.set(respuesta.msg || respuesta.message || 'El estado de la visita se actualizó.');
      await this.consultarVisita(idVisita);
    } catch (error) {
      console.error('No se pudo cambiar el estado de la visita', error);
      this.mensajeError.set(mensajeErrorCambioEstado(error));
    } finally {
      this.cambiandoEstado.set(false);
    }
  }

  /** La lista de estados finales solo hace falta cuando el usuario puede firmar esta visita. */
  private cargarEstadosFinales(visita: VisitaDetalle): void {
    const codigo = (visita.estado?.codigo ?? '').trim().toLowerCase();
    if (
      codigo !== 'preaprobada' ||
      !this.permisos.tiene(PERMISO_VISITA_FIRMAR) ||
      this.estadosFinales().length > 0
    ) {
      return;
    }
    this.visitaService.listarEstadosFinales().subscribe({
      next: (opciones) => this.estadosFinales.set(opciones),
      error: (error: unknown) => {
        console.error('No se pudo consultar el estado final de visita', error);
        this.mensajeError.set('No se pudo cargar la lista «Estado final de visita». Recargue la página.');
      },
    });
  }

  /** Cambiar el número de radicado de la visita. Pendiente por implementar. */
  cambiarRadicado(): void {
    alert('Pendiente por implementar');
  }

  anularAsignacion(): void {
    alert('Pendiente por implementar');
  }

  anularVisita(): void {
    alert('Pendiente por implementar');
  }

  /**
   * Genera el PDF del formulario en saul3 (GET /visita/informe/{id}) y lo abre en otra pestaña.
   * La pestaña se abre antes de la petición para que el navegador no la bloquee como ventana emergente.
   */
  async generarInforme(): Promise<void> {
    const idVisita = this.idVisita;
    if (idVisita === null || this.generandoInforme()) {
      return;
    }

    this.generandoInforme.set(true);
    this.mensajeError.set('');
    const pestana = window.open('', '_blank');

    try {
      const pdf = await firstValueFrom(this.visitaService.generarInforme(idVisita));
      if (pdf.type !== 'application/pdf') {
        throw new Error('La respuesta no es un PDF.');
      }
      const url = URL.createObjectURL(pdf);
      if (pestana) {
        pestana.opener = null;
        pestana.location.href = url;
      } else {
        this.descargarArchivo(url, `informe-visita-${idVisita}.pdf`);
      }
      // Se libera cuando el visor ya tuvo tiempo de cargarlo.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      this.mensajeExito.set('El PDF de la visita se generó correctamente.');
    } catch (error) {
      pestana?.close();
      console.error('No se pudo generar el PDF de la visita', error);
      this.mensajeError.set(await mensajeErrorInforme(error));
    } finally {
      this.generandoInforme.set(false);
    }
  }

  private descargarArchivo(url: string, nombre: string): void {
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.rel = 'noopener';
    enlace.click();
  }

  onVisualizacionChange(etiqueta: string): void {
    this.visualizacion = this.modoPorEtiqueta[etiqueta] ?? 'normal';
    if (this.visualizacion === 'horizontal') {
      this.categoriaHorizontalIndice = 0;
    }
    this.categoriaActivaId = this.categoriaMapaId;
  }

  estadoPaso(indice: number): EstadoPaso {
    return calcularEstadoPaso(indice, this.pasoActual(), this.pasosHechos());
  }

  /** Categoría del paso que pinta la línea de avance; `null` en los pasos que no son categoría. */
  categoriaDePaso(paso: PasoLineaAvance): VisitaCategoria | null {
    return this.pasos().find((item) => item.id === paso.id)?.categoria ?? null;
  }

  /** Qué pinta el paso: el mapa, una categoría, los adjuntos o las observaciones. */
  tipoDePaso(paso: PasoLineaAvance): TipoPaso {
    return this.pasos().find((item) => item.id === paso.id)?.tipo ?? 'categoria';
  }

  /** Abre un paso (cualquiera, en cualquier orden) y lo lleva a la vista. */
  abrirPaso(indice: number): void {
    if (indice < 0 || indice >= this.pasos().length) {
      return;
    }
    this.pasoActual.set(indice);
    this.categoriaActivaId = this.pasos()[indice].id;
    this.llevarPasoALaVista(indice);
  }

  /**
   * «Continuar»: si el paso tiene obligatorios vacíos, los marca en rojo, enfoca el primero
   * y no avanza. Si está completo, lo marca como hecho y abre el siguiente.
   */
  continuarPaso(indice: number): void {
    const categoria = this.pasos()[indice]?.categoria;
    if (categoria && !this.validarCategoria(categoria)) {
      return;
    }
    this.pasosHechos.update((hechos) => new Set(hechos).add(indice));
    this.abrirPaso(indice + 1);
  }

  private llevarPasoALaVista(indice: number): void {
    const paso = this.pasos()[indice];
    // Después de dibujar: el paso anterior se cerró y cambió la altura de la página.
    setTimeout(() => {
      document
        .getElementById(this.idSeccionCategoria(paso.id))
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  esRequerido(campo: VisitaCampo): boolean {
    return this.camposRequeridos().has(campo);
  }

  /** Mostrar el estado de validación aunque el usuario no haya pasado por el campo. */
  validarCampo(campo: VisitaCampo): boolean {
    const idCategoria = this.categoriaPorCampo().get(campo);
    return idCategoria !== undefined && this.categoriasValidadas().has(idCategoria);
  }

  /** Obligatorios editables y sin valor de una categoría, en orden de aparición. */
  obligatoriosPendientes(categoria: VisitaCategoria): VisitaCampo[] {
    return categoria.campos.filter(
      (campo) => this.esRequerido(campo) && !this.soloLectura(campo) && !this.tieneValor(campo),
    );
  }

  /** Valida una categoría: muestra sus errores y enfoca el primer pendiente. `true` si está completa. */
  validarCategoria(categoria: VisitaCategoria): boolean {
    this.categoriasValidadas.update((ids) => new Set(ids).add(categoria.id));
    const primero = this.obligatoriosPendientes(categoria)[0];
    if (primero) {
      this.enfocarCampo(primero);
    }
    return !primero;
  }

  /**
   * Valida todo el formulario (para cerrar o enviar la visita). Abre la categoría del
   * primer obligatorio pendiente y lo enfoca. `true` solo si no falta ninguno.
   */
  validarFormulario(): boolean {
    const categorias = this.dataForm();
    this.categoriasValidadas.set(new Set(categorias.map((categoria) => categoria.id)));
    const conPendientes = categorias.find(
      (categoria) => this.obligatoriosPendientes(categoria).length > 0,
    );
    if (!conPendientes) {
      return true;
    }
    if (this.visualizacion === 'normal') {
      const indice = this.pasos().findIndex((paso) => paso.id === conPendientes.id);
      this.pasoActual.set(indice);
      this.categoriaActivaId = conPendientes.id;
    } else {
      this.irACategoria(conPendientes.id);
    }
    this.enfocarCampo(this.obligatoriosPendientes(conPendientes)[0]);
    return false;
  }

  private tieneValor(campo: VisitaCampo): boolean {
    if (this.esImagen(campo)) {
      return (
        this.archivoPendiente(campo.codigo) !== null || this.referenciaGuardada(campo) !== null
      );
    }
    const texto = this.valorCampo(campo).trim();
    return texto.length > 0 && texto !== 'null';
  }

  /** Después de dibujar: el paso o la categoría pudo haberse abierto en este mismo clic. */
  private enfocarCampo(campo: VisitaCampo): void {
    setTimeout(() => {
      const control = document.getElementById(`campo-${campo.id}`);
      control?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      control?.focus({ preventScroll: true });
    });
  }

  private nombresNormalizados(campo: VisitaCampo): string[] {
    return [campo.label, campo.nombre, campo.codigo]
      .map(normalizarNombreCampo)
      .filter((n) => n.length > 0);
  }

  esCategoriaMapa(id: number): boolean {
    return id === this.categoriaMapaId;
  }

  idSeccionCategoria(id: number): string {
    return `gestion-categoria-${id}`;
  }

  irACategoria(id: number): void {
    this.categoriaActivaId = id;

    if (this.visualizacion === 'horizontal') {
      if (this.esCategoriaMapa(id)) {
        this.categoriaHorizontalIndice = 0;
      } else {
        const indice = this.dataForm().findIndex((categoria) => categoria.id === id);
        if (indice >= 0) {
          this.categoriaHorizontalIndice = indice + 1;
        }
      }
      return;
    }

    const seccion = document.getElementById(this.idSeccionCategoria(id));
    if (seccion instanceof HTMLDetailsElement) {
      seccion.open = true;
    }

    seccion?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  irCategoriaAnterior(): void {
    if (this.puedeIrCategoriaAnterior) {
      this.categoriaHorizontalIndice -= 1;
      this.actualizarCategoriaActivaHorizontal();
    }
  }

  irCategoriaSiguiente(): void {
    if (this.puedeIrCategoriaSiguiente) {
      this.categoriaHorizontalIndice += 1;
      this.actualizarCategoriaActivaHorizontal();
    }
  }

  private actualizarCategoriaActivaHorizontal(): void {
    if (this.esCategoriaMapaHorizontal) {
      this.categoriaActivaId = this.categoriaMapaId;
      return;
    }
    this.categoriaActivaId = this.categoriaHorizontalActual?.id ?? null;
  }

  esSelect(campo: VisitaCampo): boolean {
    return campo.tipo === 'select-one';
  }

  esInput(campo: VisitaCampo): boolean {
    return (
      !this.esSelect(campo) &&
      !this.esFecha(campo) &&
      !this.esImagen(campo) &&
      !this.esTextoLargo(campo) &&
      !this.esDireccion(campo)
    );
  }

  /**
   * Campos que usan el plugin de nomenclatura: tipo `direccion` (como en SAUL, registrarVisita) o
   * campos de texto corto o largo cuyo código contiene «direccion» (v5/v6/v13/v15_direccion_proyecto,
   * «Dirección del Predio» de Control Preventivo es texto-largo…). Es la misma regla con que el
   * backend los copia a visita.direccion_queja (AlmacenarVisitaService).
   */
  esDireccion(campo: VisitaCampo): boolean {
    if (campo.tipo === 'direccion') {
      return true;
    }
    const esTexto =
      !this.esSelect(campo) &&
      !this.esImagen(campo) &&
      !this.esFecha(campo) &&
      this.tipoInput(campo) === 'text';
    return esTexto && this.sinTildes(campo.codigo ?? '').includes('direccion');
  }

  /** Guarda la dirección elegida en el plugin (dirección + información adicional, como en SAUL). */
  seleccionarDireccion(campo: VisitaCampo, valor: string): void {
    if (this.soloLectura(campo)) {
      return;
    }
    this.actualizarValor(campo, valor);
    this.saveItem(campo);
  }

  /**
   * Después de elegir la dirección, busca visitas en proceso con esa dirección o ese NPN
   * (saul2: /visita/validar-direccion). Solo avisa: el usuario continúa con «Continuar».
   */
  validarDuplicados(campo: VisitaCampo, seleccion: DireccionSeleccionada): void {
    if (this.soloLectura(campo)) {
      return;
    }
    this.visitaService
      .buscarVisitasDuplicadas(seleccion.valor, seleccion.npn, this.idVisita)
      .subscribe({
        next: (visitas) => {
          this.duplicadosPorCampo.update((mapa) => new Map(mapa).set(campo.id, visitas));
          if (visitas.length > 0) {
            this.duplicadosAbiertos.set(visitas);
          }
        },
        // Es un aviso: si la consulta falla, la dirección ya quedó guardada y se informa sin bloquear.
        error: () =>
          this.mensajeError.set(
            'No fue posible revisar si hay otras visitas con esta dirección. La dirección sí se guardó.',
          ),
      });
  }

  duplicadosDe(campo: VisitaCampo): VisitaDuplicada[] {
    return this.duplicadosPorCampo().get(campo.id) ?? [];
  }

  verDuplicados(campo: VisitaCampo): void {
    this.duplicadosAbiertos.set(this.duplicadosDe(campo));
  }

  cerrarDuplicados(): void {
    this.duplicadosAbiertos.set(null);
  }

  /** Solo lectura del campo (API) o de toda la visita (modo observación). */
  soloLectura(campo: VisitaCampo): boolean {
    return campo.soloLectura || this.modoObservacion;
  }

  /** Input nativo según el tipo de SAUL: `hora` → time, `numero`/`decimal` → number. `fecha` usa app-calendario. */
  tipoInput(campo: VisitaCampo): 'text' | 'time' | 'number' {
    switch (campo.tipo) {
      case 'hora':
        return 'time';
      case 'numero':
      case 'decimal':
        return 'number';
      default:
        return 'text';
    }
  }

  /** Valor en el formato que entiende el input nativo de hora ("14:30"). */
  valorInput(campo: VisitaCampo): string {
    if (campo.tipo === 'hora') {
      return horaParaInput(campo.valor);
    }
    return this.valorCampo(campo);
  }

  /** `hora` guarda al cambiar (ng-change en SAUL); los demás inputs guardan al perder el foco. */
  alCambiarInput(campo: VisitaCampo, valor: string): void {
    if (campo.tipo !== 'hora') {
      return;
    }
    this.actualizarValor(campo, valor);
    this.saveItem(campo);
  }

  alSalirInput(campo: VisitaCampo): void {
    if (campo.tipo === 'hora') {
      return;
    }
    this.saveItem(campo);
    if (this.esDimensionCalculable(campo)) {
      this.calcularAreaDesde(campo);
    }
  }

  /** Campo «Dimensiones» que tiene un «Área» en su misma fila. */
  esDimensionCalculable(campo: VisitaCampo): boolean {
    return this.areaPorDimension().has(campo.id);
  }

  /** Campo «Área» que se llena con la calculadora. */
  esAreaCalculada(campo: VisitaCampo): boolean {
    return this.areasCalculadas().has(campo.id);
  }

  errorDimension(campo: VisitaCampo): string {
    return this.erroresDimension().get(campo.id) ?? '';
  }

  /** Mensaje bajo el input: el de la calculadora o el de campo requerido. */
  mensajeCampo(campo: VisitaCampo): string {
    return this.errorDimension(campo) || MENSAJE_CAMPO_REQUERIDO;
  }

  placeholderCampo(campo: VisitaCampo): string {
    return this.esDimensionCalculable(campo) ? 'Ej: (11,00 x 59,70) - 2' : '';
  }

  /**
   * Calcula el área a partir del texto de «Dimensiones» y la guarda en el «Área» de la fila.
   * Si las dimensiones tienen un error, se avisa en el campo y el área queda como estaba.
   */
  private calcularAreaDesde(dimension: VisitaCampo): void {
    const area = this.areaPorDimension().get(dimension.id);
    if (!area || this.soloLectura(area)) {
      return;
    }

    const resultado = calcularArea(this.valorCampo(dimension));
    if (resultado.estado === 'error') {
      this.marcarErrorDimension(dimension.id, resultado.mensaje);
      return;
    }
    this.marcarErrorDimension(dimension.id, '');

    const nuevaArea =
      resultado.estado === 'vacio'
        ? ''
        : formatearArea(resultado.area, this.tipoInput(area) === 'number');
    if (this.valorCampo(area) === nuevaArea) {
      return;
    }
    this.actualizarValor(area, nuevaArea);
    this.saveItem(area);
  }

  private marcarErrorDimension(idCampo: number, mensaje: string): void {
    if ((this.erroresDimension().get(idCampo) ?? '') === mensaje) {
      return;
    }
    this.erroresDimension.update((errores) => {
      const copia = new Map(errores);
      if (mensaje) {
        copia.set(idCampo, mensaje);
      } else {
        copia.delete(idCampo);
      }
      return copia;
    });
  }

  /** Recorre las tablas del formulario y une, fila por fila, «Dimensiones» con «Área». */
  private emparejarDimensionArea(categorias: VisitaCategoria[]): Map<number, VisitaCampo> {
    const pares = new Map<number, VisitaCampo>();
    for (const categoria of categorias) {
      const tablas = new Set<VisitaTabla>();
      if (categoria.tabla) {
        tablas.add(categoria.tabla);
      }
      for (const bloque of categoria.bloques ?? []) {
        if (bloque.tabla) {
          tablas.add(bloque.tabla);
        }
      }

      for (const tabla of tablas) {
        for (const fila of tabla.filas) {
          const indiceDimension = fila.celdas.findIndex(
            (celda, i) =>
              celda !== null && this.esColumna(celda, tabla, i, CLAVE_COLUMNA_DIMENSIONES),
          );
          if (indiceDimension === -1) {
            continue;
          }
          const area = fila.celdas.find(
            (celda, i) =>
              celda !== null &&
              i !== indiceDimension &&
              this.esColumna(celda, tabla, i, CLAVE_COLUMNA_AREA),
          );
          const dimension = fila.celdas[indiceDimension];
          if (dimension && area) {
            pares.set(dimension.id, area);
          }
        }
      }
    }
    return pares;
  }

  private esColumna(campo: VisitaCampo, tabla: VisitaTabla, indice: number, clave: string): boolean {
    return [campo.codigo ?? '', this.etiquetaColumna(tabla, indice)].some((texto) =>
      this.sinTildes(texto).replace(/[_\s]+/g, ' ').includes(clave),
    );
  }

  esImagen(campo: VisitaCampo): boolean {
    return campo.tipo === 'imagen';
  }

  esTextoLargo(campo: VisitaCampo): boolean {
    return campo.tipo === 'texto-largo';
  }

  esFecha(campo: VisitaCampo): boolean {
    return campo.tipo === 'fecha';
  }

  /** Valor guardado (ISO o «10/20/2026» de SAUL) → «20/10/2026» para app-calendario. */
  valorFecha(campo: VisitaCampo): string {
    return isoACalendario(fechaParaInput(campo.valor));
  }

  /**
   * app-calendario avisa en cada cambio. Se guarda solo cuando hay una fecha completa
   * o cuando se borra; mientras se escribe no se envía nada.
   */
  seleccionarFecha(campo: VisitaCampo, texto: string): void {
    const iso = calendarioAIso(texto);
    if (iso === null || iso === fechaParaInput(campo.valor)) {
      return;
    }
    this.actualizarValor(campo, iso);
    this.saveItem(campo);
  }

  /** Ancho en la grilla, decidido solo por el tipo de campo. */
  claseColumna(campo: VisitaCampo): string {
    return this.esTextoLargo(campo) ? 'col-12' : 'col-12 col-md-6';
  }

  /** Orden de tablas y campos. Si la categoría no trae bloques, se arma uno estable. */
  bloquesCategoria(categoria: VisitaCategoria): BloquePresentacion[] {
    if (categoria.bloques?.length) {
      return categoria.bloques;
    }
    const guardados = this.bloquesPorCategoria.get(categoria);
    if (guardados) {
      return guardados;
    }
    const bloques: BloquePresentacion[] = categoria.tabla
      ? [
          { tabla: categoria.tabla, campos: [] },
          { tabla: null, campos: this.camposFueraDeTabla(categoria) },
        ]
      : [{ tabla: null, campos: categoria.campos }];
    this.bloquesPorCategoria.set(categoria, bloques);
    return bloques;
  }

  /** Campos que no están en la tabla. La celda de la tabla es el mismo objeto, así que no se pinta dos veces. */
  camposFueraDeTabla(categoria: VisitaCategoria): VisitaCampo[] {
    const guardados = this.sueltosPorCategoria.get(categoria);
    if (guardados) {
      return guardados;
    }
    const enTabla = new Set<VisitaCampo>();
    for (const fila of categoria.tabla?.filas ?? []) {
      for (const celda of fila.celdas) {
        if (celda) {
          enTabla.add(celda);
        }
      }
    }
    const sueltos = categoria.campos.filter((campo) => !enTabla.has(campo));
    this.sueltosPorCategoria.set(categoria, sueltos);
    return sueltos;
  }

  bloquesCampos(campos: VisitaCampo[]): BloqueCampos[] {
    const guardados = this.bloquesPorCampos.get(campos);
    if (guardados) {
      return guardados;
    }
    const bloques: BloqueCampos[] = [];
    let pares: ParRegistro[] = [];
    const cerrarPares = (): void => {
      if (pares.length === 0) {
        return;
      }
      const filas: CeldaRegistro[][] = [];
      for (let indice = 0; indice < pares.length; indice += 2) {
        filas.push(this.celdasRegistro(pares[indice], pares[indice + 1]));
      }
      bloques.push({ id: filas[0][0].campo.id, filas, campos: [] });
      pares = [];
    };

    const descripciones = this.descripcionesDeImagenes(campos);
    const usadas = new Set(descripciones.values());
    for (const campo of campos) {
      if (usadas.has(campo)) {
        continue;
      }
      if (this.esImagen(campo)) {
        pares.push({ imagen: campo, descripcion: descripciones.get(campo) ?? null });
        continue;
      }
      cerrarPares();
      bloques.push({ id: campo.id, filas: [], campos: [campo] });
    }
    cerrarPares();
    this.bloquesPorCampos.set(campos, bloques);
    return bloques;
  }

  /**
   * Descripción de cada imagen. Primero por número de registro en el código
   * (`v13_imagen_registro3` con `v13_descripcion_registro3`), porque algunos tipos de visita
   * traen las posiciones como imagen 1, imagen 2, descripción 1, descripción 2.
   * Si el código no trae número, se usa el campo de texto que sigue a la imagen.
   */
  private descripcionesDeImagenes(campos: VisitaCampo[]): Map<VisitaCampo, VisitaCampo> {
    const resultado = new Map<VisitaCampo, VisitaCampo>();
    const porNumero = new Map<string, VisitaCampo>();
    for (const campo of campos) {
      const numero = this.numeroRegistro(campo);
      const esDescripcion = this.normalizarTexto(campo.codigo ?? '').includes('descrip');
      if (numero && esDescripcion && !this.esImagen(campo)) {
        porNumero.set(numero, campo);
      }
    }
    const usadas = new Set<VisitaCampo>();
    for (const campo of campos) {
      const numero = this.esImagen(campo) ? this.numeroRegistro(campo) : null;
      const descripcion = numero ? porNumero.get(numero) : undefined;
      if (descripcion && !usadas.has(descripcion)) {
        resultado.set(campo, descripcion);
        usadas.add(descripcion);
      }
    }
    const reservadas = new Set(porNumero.values());
    campos.forEach((campo, indice) => {
      const siguiente = campos[indice + 1];
      if (
        this.esImagen(campo) &&
        !resultado.has(campo) &&
        siguiente &&
        !this.esImagen(siguiente) &&
        !usadas.has(siguiente) &&
        !reservadas.has(siguiente)
      ) {
        resultado.set(campo, siguiente);
        usadas.add(siguiente);
      }
    });
    return resultado;
  }

  /** Número final del código del campo (`..._registro3` → `3`), o null si no lo tiene. */
  private numeroRegistro(campo: VisitaCampo): string | null {
    const coincidencia = /(\d+)$/.exec(this.normalizarTexto(campo.codigo ?? ''));
    return coincidencia ? String(Number(coincidencia[1])) : null;
  }

  contextoCampo(campo: VisitaCampo, etiqueta: string, ocultarEtiqueta = false) {
    const existente = this.contextoPorCampo.get(campo);
    if (existente) {
      existente.etiqueta = etiqueta;
      existente.ocultarEtiqueta = ocultarEtiqueta;
      return existente;
    }
    const contexto = { campo, etiqueta, ocultarEtiqueta };
    this.contextoPorCampo.set(campo, contexto);
    return contexto;
  }

  /**
   * Imágenes en order-md-1/2 y descripciones en order-md-3/4. El orden del DOM
   * (imagen A, descripción A, imagen B, descripción B) es el de móvil.
   * Un registro solo conserva order-md-1/3; `salto` (order-md-2) baja su descripción bajo la imagen.
   * Si A no tiene descripción, la de B se corre con offset-md-6 para quedar bajo su imagen.
   */
  private celdasRegistro(izquierda: ParRegistro, derecha?: ParRegistro): CeldaRegistro[] {
    const clase = 'col-12 col-md-6';
    const celdas: CeldaRegistro[] = [
      { campo: izquierda.imagen, clase: `${clase} order-md-1`, salto: false },
    ];
    if (izquierda.descripcion) {
      celdas.push({ campo: izquierda.descripcion, clase: `${clase} order-md-3`, salto: !derecha });
    }
    if (!derecha) {
      return celdas;
    }
    celdas.push({ campo: derecha.imagen, clase: `${clase} order-md-2`, salto: false });
    if (derecha.descripcion) {
      const desplazamiento = izquierda.descripcion ? '' : ' offset-md-6';
      celdas.push({
        campo: derecha.descripcion,
        clase: `${clase} order-md-4${desplazamiento}`,
        salto: false,
      });
    }
    return celdas;
  }

  /**
   * `titulo`: la API reserva una columna para el título de la fila y alguna fila lo trae.
   * Si la API no reserva esa columna, no se agrega ninguna (tampoco una de numeración "#").
   */
  columnaTitulo(tabla: VisitaTabla): 'titulo' | null {
    const guardada = this.columnaTituloPorTabla.get(tabla);
    if (guardada !== undefined) {
      return guardada;
    }
    const columna =
      tabla.tituloIndependiente &&
      tabla.filas.some((fila) => this.normalizarTexto(fila.titulo).length > 0)
        ? 'titulo'
        : null;
    this.columnaTituloPorTabla.set(tabla, columna);
    return columna;
  }

  mostrarTitulo(tabla: VisitaTabla): boolean {
    return this.columnaTitulo(tabla) !== null;
  }

  encabezadosVisibles(tabla: VisitaTabla): string[] {
    const guardados = this.encabezadosPorTabla.get(tabla);
    if (guardados) {
      return guardados;
    }
    let encabezados = tabla.encabezados;
    if (tabla.tituloIndependiente && !this.mostrarTitulo(tabla)) {
      encabezados = tabla.encabezados.slice(1);
    }
    this.encabezadosPorTabla.set(tabla, encabezados);
    return encabezados;
  }

  esTablaCompacta(tabla: VisitaTabla): boolean {
    return this.encabezadosVisibles(tabla).length <= 4;
  }

  nombreArchivo(campo: VisitaCampo): string {
    return (
      this.archivoPendiente(campo.codigo)?.name ||
      this.referenciaGuardada(campo) ||
      'Ningún archivo seleccionado'
    );
  }

  archivoPendiente(codigo: string): File | null {
    return this.archivosPendientes.get(codigo)?.file ?? null;
  }

  vistaPrevia(codigo: string): string | null {
    return this.archivosPendientes.get(codigo)?.vistaPrevia ?? null;
  }

  referenciaGuardada(campo: VisitaCampo): string | null {
    if (typeof campo.valor !== 'string') {
      return null;
    }
    const nombre = campo.valor.trim();
    return nombre && nombre !== 'null' ? nombre : null;
  }

  urlImagenGuardada(campo: VisitaCampo): string | null {
    const nombre = this.referenciaGuardada(campo);
    if (!nombre) {
      return null;
    }
    const descargadas = this.imagenesGuardadas();
    if (descargadas.has(nombre)) {
      return descargadas.get(nombre) ?? null;
    }
    this.descargarImagenGuardada(campo.codigo, nombre);
    return null;
  }

  private descargarImagenGuardada(codigo: string, nombre: string): void {
    if (this.descargandoImagenes.has(nombre)) {
      return;
    }
    const descarga = this.visitaService.descargarDocumento(nombre);
    if (!descarga) {
      return;
    }
    this.descargandoImagenes.add(nombre);
    // Fuera del pintado actual para no escribir el signal en medio de él (NG0100).
    queueMicrotask(() => descarga.subscribe({
      next: (blob) => {
        if (!this.descargandoImagenes.delete(nombre)) {
          return;
        }
        const url = URL.createObjectURL(blob);
        this.imagenesGuardadas.update((mapa) => new Map(mapa).set(nombre, url));
      },
      error: () => {
        if (!this.descargandoImagenes.delete(nombre)) {
          return;
        }
        this.marcarImagenNoDisponible(codigo);
        const ruta = this.visitaService.urlDocumento(nombre);
        this.imagenesGuardadas.update((mapa) => new Map(mapa).set(nombre, ruta));
      },
    }));
  }

  private liberarImagenesGuardadas(): void {
    for (const url of this.imagenesGuardadas().values()) {
      if (url) {
        URL.revokeObjectURL(url);
      }
    }
    this.imagenesGuardadas.set(new Map());
    this.descargandoImagenes.clear();
  }

  imagenNoDisponible(codigo: string): boolean {
    return this.imagenesNoDisponibles.has(codigo);
  }

  marcarImagenNoDisponible(codigo: string): void {
    this.imagenesNoDisponibles.add(codigo);
  }

  /** Llega desde «Seleccionar» (galería/carpetas) o «Tomar foto» (cámara del celular). */
  async onArchivoSeleccionado(campo: VisitaCampo, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (archivo) {
      await this.procesarArchivo(campo, archivo);
    }
  }

  /* ---------- Edición de imágenes (editor-imagen-visita) ---------- */

  /** Código del campo que se está editando y la imagen cargada en el editor. */
  readonly edicion = signal<{ codigo: string; imagen: Blob } | null>(null);
  /** Código del campo cuya imagen guardada se está descargando para editar. */
  readonly preparandoEdicion = signal<string | null>(null);

  imagenEdicion(codigo: string): Blob | null {
    const edicion = this.edicion();
    return edicion?.codigo === codigo ? edicion.imagen : null;
  }

  /**
   * Abre el editor con la imagen del campo: la recién seleccionada o, si no hay,
   * la guardada (se descarga como Blob). La original nunca se modifica.
   */
  async editarImagen(campo: VisitaCampo): Promise<void> {
    if (this.soloLectura(campo) || this.idVisita === null || this.preparandoEdicion() !== null) {
      return;
    }

    const pendiente = this.archivoPendiente(campo.codigo);
    if (pendiente) {
      this.edicion.set({ codigo: campo.codigo, imagen: pendiente });
      return;
    }

    const descarga = this.visitaService.descargarDocumento(this.referenciaGuardada(campo) ?? '');
    if (!descarga) {
      return;
    }
    const idVisita = this.idVisita;
    this.preparandoEdicion.set(campo.codigo);
    try {
      const imagen = await firstValueFrom(descarga);
      if (this.idVisita === idVisita) {
        this.mensajeError.set('');
        this.edicion.set({ codigo: campo.codigo, imagen });
      }
    } catch {
      this.mensajeError.set('No se pudo cargar la imagen guardada para editarla.');
    } finally {
      this.preparandoEdicion.set(null);
    }
  }

  /**
   * La imagen editada entra como una foto nueva del campo: misma validación y mismo guardado.
   * saul3 la registra en visitaxdocumento sin borrar la original; el campo queda con la editada.
   */
  async onImagenEditada(campo: VisitaCampo, archivo: File): Promise<void> {
    this.cerrarEditor();
    await this.procesarArchivo(campo, archivo);
  }

  cerrarEditor(): void {
    this.edicion.set(null);
  }

  /* ---------- Eliminar la imagen guardada de un campo ---------- */

  /** Campo cuya imagen se pidió eliminar; mientras no sea null se muestra la confirmación. */
  readonly imagenPorEliminar = signal<VisitaCampo | null>(null);
  /** Código del campo cuya imagen se está eliminando en saul3. */
  readonly eliminandoImagen = signal<string | null>(null);

  /**
   * Reglas de los botones de estado (AccionesVisita) para «Eliminar imagen»:
   * - Pendiente por visita o Devuelto: permiso visita_gestionar y ser el visitador asignado.
   * - Pendiente por verificar: permiso visita_revisar.
   * - Otro estado (en firma, emitida…): nadie.
   * Solo muestra u oculta el botón; saul3 valida lo mismo en DELETE /visita/{id}/imagen/{codigo}.
   */
  readonly puedeEliminarImagenes = computed(() => {
    const visita = this.visitaDetalle();
    const estado = (visita?.estado?.codigo ?? '').trim().toLowerCase();
    if (estado === 'pendientevisita' || estado === 'devuelto') {
      const usuario = this.permisos.userId();
      return (
        this.permisos.tiene(PERMISO_VISITA_GESTIONAR) &&
        usuario != null &&
        usuario === (visita?.idVisitador ?? null)
      );
    }
    if (estado === 'pendienteverificar') {
      return this.permisos.tiene(PERMISO_VISITA_REVISAR);
    }
    return false;
  });

  /** Pide confirmación. Mismas reglas que el botón: campo editable, con imagen y con turno. */
  pedirEliminarImagen(campo: VisitaCampo): void {
    if (
      this.soloLectura(campo) ||
      this.referenciaGuardada(campo) === null ||
      !this.puedeEliminarImagenes()
    ) {
      return;
    }
    this.imagenPorEliminar.set(campo);
  }

  mensajeEliminarImagen(): string {
    const campo = this.imagenPorEliminar();
    if (!campo) {
      return '';
    }
    const aviso = this.esRequerido(campo)
      ? ' El campo es obligatorio: deberá cargar otra imagen antes de continuar.'
      : '';
    return `¿Desea eliminar la imagen de «${this.labelCampo(campo)}»?${aviso}`;
  }

  cancelarEliminarImagen(): void {
    this.imagenPorEliminar.set(null);
  }

  /**
   * Vacía el campo en saul3 (DELETE /visita/{id}/imagen/{codigo}). saul3 valida permiso,
   * estado y visitador, que sea un campo de imagen del formulario y que tenga imagen guardada.
   * El archivo y su registro en visitaxdocumento se conservan, igual que con la imagen editada.
   */
  eliminarImagen(): void {
    const campo = this.imagenPorEliminar();
    this.imagenPorEliminar.set(null);
    const idVisita = this.idVisita;
    if (
      !campo ||
      idVisita === null ||
      this.soloLectura(campo) ||
      !this.puedeEliminarImagenes() ||
      this.eliminandoImagen() !== null
    ) {
      return;
    }
    const nombre = this.referenciaGuardada(campo);
    if (nombre === null) {
      return;
    }

    // Una respuesta de un guardado anterior de este campo ya no debe pisar el resultado.
    const version = (this.versionCampo.get(campo.codigo) ?? 0) + 1;
    this.versionCampo.set(campo.codigo, version);
    this.eliminandoImagen.set(campo.codigo);
    this.mensajeError.set('');

    this.visitaService.eliminarImagen(idVisita, campo.codigo).subscribe({
      next: (respuesta) => {
        this.eliminandoImagen.set(null);
        if (this.versionCampo.get(campo.codigo) !== version || this.idVisita !== idVisita) {
          return;
        }
        if (respuesta?.success !== true) {
          this.mensajeError.set(respuesta?.msg || 'No se pudo eliminar la imagen.');
          return;
        }
        campo.valor = null;
        this.liberarSeleccion(campo.codigo);
        this.imagenesNoDisponibles.delete(campo.codigo);
        this.olvidarImagenGuardada(nombre);
        // Zoneless: el valor del campo no es signal.
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        this.eliminandoImagen.set(null);
        if (this.versionCampo.get(campo.codigo) !== version) {
          return;
        }
        const cuerpo = (error as { error?: { msg?: string; message?: string } })?.error;
        this.mensajeError.set(cuerpo?.msg || cuerpo?.message || 'No se pudo eliminar la imagen.');
      },
    });
  }

  /** Libera la URL blob: de una imagen guardada que ya no se muestra. */
  private olvidarImagenGuardada(nombre: string): void {
    const url = this.imagenesGuardadas().get(nombre);
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
    this.imagenesGuardadas.update((mapa) => {
      const copia = new Map(mapa);
      copia.delete(nombre);
      return copia;
    });
  }

  /** Valida la imagen, la deja como pendiente (vista previa) y la guarda en saul3. */
  private async procesarArchivo(campo: VisitaCampo, archivo: File): Promise<void> {
    if (this.soloLectura(campo) || this.idVisita === null) {
      return;
    }

    const idVisita = this.idVisita;
    const seleccion = (this.seleccionEnCurso.get(campo.codigo) ?? 0) + 1;
    this.seleccionEnCurso.set(campo.codigo, seleccion);

    const error = await this.validadorImagen.validar(archivo);
    if (this.seleccionEnCurso.get(campo.codigo) !== seleccion || this.idVisita !== idVisita) {
      return;
    }
    if (error) {
      this.mensajeError.set(error);
      return;
    }

    this.liberarSeleccion(campo.codigo);
    const vistaPrevia = URL.createObjectURL(archivo);
    this.archivosPendientes.set(campo.codigo, { file: archivo, vistaPrevia });
    this.mensajeError.set('');
    // Zoneless: el Map no es signal y esto ocurre tras un await; se pide redibujar.
    this.cdr.markForCheck();
    this.saveItem(campo);
  }

  limpiarSeleccion(campo: VisitaCampo): void {
    this.liberarSeleccion(campo.codigo);
  }

  /**
   * Tras guardar una imagen (nueva o editada), la vista previa que ya está en pantalla pasa a ser
   * la imagen guardada con el nombre que devolvió saul3. Así se ve de una vez, sin esperar a
   * descargarla de nuevo desde SAUL 2. La URL blob: se libera con liberarImagenesGuardadas.
   */
  private usarSeleccionComoGuardada(codigo: string, nombre: string, archivo: File): void {
    const pendiente = this.archivosPendientes.get(codigo);
    if (pendiente?.file === archivo) {
      this.archivosPendientes.delete(codigo);
      this.archivoEnviado.delete(codigo);
      this.descargandoImagenes.delete(nombre);
      this.imagenesGuardadas.update((mapa) => new Map(mapa).set(nombre, pendiente.vistaPrevia));
      return;
    }
    this.liberarSeleccion(codigo);
  }

  private liberarSeleccion(codigo: string): void {
    const pendiente = this.archivosPendientes.get(codigo);
    if (pendiente) {
      URL.revokeObjectURL(pendiente.vistaPrevia);
      this.archivosPendientes.delete(codigo);
    }
    this.archivoEnviado.delete(codigo);
  }

  private liberarSelecciones(): void {
    for (const codigo of this.archivosPendientes.keys()) {
      this.liberarSeleccion(codigo);
    }
  }

  labelCampo(campo: VisitaCampo): string {
    return (campo.label?.trim() || campo.nombre).trim();
  }

  valorCampo(campo: VisitaCampo): string {
    if (campo.valor === null || campo.valor === undefined) {
      return '';
    }
    return String(campo.valor);
  }

  opcionesSelect(campo: VisitaCampo): SelectOption[] {
    if (campo.opcionesDominio && campo.opcionesDominio.length > 0) {
      // Como SAUL: se ve el nombre del dominio y se guarda su id. Un valor guardado que no está en
      // la lista (dato viejo o de prueba) se conserva para no perderlo al editar; «0» es «sin dato».
      const valor = this.valorCampo(campo);
      const existe = campo.opcionesDominio.some((opcion) => opcion.value === valor);
      return valor && valor !== '0' && !existe
        ? [{ value: valor, label: valor }, ...campo.opcionesDominio]
        : campo.opcionesDominio;
    }
    if (campo.opciones && campo.opciones.length > 0) {
      return campo.opciones;
    }
    if (campo.dominio === 'siono') {
      return ['Si', 'No'];
    }
    const valor = this.valorCampo(campo);
    return valor ? [valor] : [];
  }

  etiquetaColumna(tabla: VisitaTabla, indiceCelda: number): string {
    const desplazamiento = tabla.tituloIndependiente ? 1 : 0;
    return tabla.encabezados[indiceCelda + desplazamiento] ?? '';
  }

  /** Texto del campo que no está ya en el encabezado ni en el título de la fila. */
  etiquetaAdicional(campo: VisitaCampo, encabezado: string, tituloFila: string): string {
    const propia = this.labelCampo(campo);
    if (this.mismoTexto(propia, encabezado) || this.mismoTexto(propia, tituloFila)) {
      return '';
    }
    return propia;
  }

  etiquetaAccesible(tituloFila: string, encabezado: string, adicional: string): string {
    const partes = [tituloFila, encabezado, adicional];
    const unicas: string[] = [];
    for (const parte of partes) {
      const texto = parte.trim();
      if (texto && !unicas.some((existente) => this.mismoTexto(existente, texto))) {
        unicas.push(texto);
      }
    }
    return unicas.join(', ');
  }

  private mismoTexto(a: string, b: string): boolean {
    return this.normalizarTexto(a) === this.normalizarTexto(b);
  }

  private normalizarTexto(texto: string): string {
    return texto.trim().toLocaleLowerCase('es').replace(/\s+/g, ' ');
  }

  /** El campo de barrio (preventivo o posterior) se muestra como lista de barrios de catastro. */
  esCampoBarrio(campo: VisitaCampo): boolean {
    return this.coincideNombre(campo, NOMBRES_CAMPO_BARRIO);
  }

  /** Nombres de barrio. Si el valor guardado no está en la lista, se conserva como opción. */
  opcionesBarrio(campo: VisitaCampo): string[] {
    const nombres = this.barrios().map((b) => b.nombre);
    const valor = this.valorCampo(campo);
    return valor && !nombres.includes(valor) ? [valor, ...nombres] : nombres;
  }

  /** Guarda el nombre del barrio y llena «Código de barrio» y «Comuna». */
  seleccionarBarrio(campo: VisitaCampo, nombre: string): void {
    if (this.soloLectura(campo)) {
      return;
    }
    this.actualizarValor(campo, nombre);
    this.saveItem(campo);

    const barrio = this.barrios().find((b) => b.nombre === nombre);
    if (!barrio) {
      return;
    }
    const codigo = String(barrio.codigo ?? '').trim();
    // En Cali el código de barrio es CCBB: los dos primeros dígitos son la comuna (0608 → 6).
    const comuna = codigo.length >= 2 ? String(Number(codigo.slice(0, 2))) : '';

    this.llenarCampo(NOMBRES_CAMPO_CODIGO_BARRIO, codigo);
    if (comuna && comuna !== 'NaN') {
      this.llenarCampo(NOMBRES_CAMPO_COMUNA, comuna);
    }
  }

  private coincideNombre(campo: VisitaCampo, nombres: ReadonlySet<string>): boolean {
    return this.nombresNormalizados(campo).some((nombre) => nombres.has(nombre));
  }

  private llenarCampo(nombres: ReadonlySet<string>, valor: string): void {
    const campo = this.dataForm()
      .flatMap((categoria) => categoria.campos)
      .find((c) => this.coincideNombre(c, nombres));
    if (!campo || !valor || this.soloLectura(campo)) {
      return;
    }
    this.actualizarValor(campo, valor);
    this.saveItem(campo);
  }

  private sinTildes(texto: string): string {
    return this.normalizarTexto(texto)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  actualizarValor(campo: VisitaCampo, texto: string): void {
    if (this.soloLectura(campo)) {
      return;
    }
    campo.valor = this.valorDesdeTexto(campo.valor, texto);
  }

  saveItem(campo: VisitaCampo | undefined): void {
    // Igual que SAUL: en modo observación no se guarda nada (bloquearModoObservacion).
    if (campo === undefined || this.soloLectura(campo) || this.idVisita === null) {
      return;
    }

    const idVisita = this.idVisita;
    let valorEnviado = campo.valor;
    let archivo: File | null = null;

    if (campo.tipo === 'hora') {
      valorEnviado = horaParaSaul(campo.valor);
    } else if (campo.tipo === 'fecha') {
      valorEnviado = fechaParaSaul(campo.valor);
    } else if (campo.tipo === 'imagen') {
      archivo = this.archivoPendiente(campo.codigo);
      if (!archivo) {
        return;
      }
      const partes = archivo.name.split('.');
      const extension = partes.length > 1 ? (partes.pop()?.toLowerCase() ?? '') : '';
      if (this.extensionesImagen.indexOf(extension) === -1) {
        this.mensajeError.set('Solo se permiten archivos con extensión PNG, JPEG o JPG.');
        return;
      }
      if (this.archivoEnviado.get(campo.codigo) === archivo) {
        return;
      }
      this.archivoEnviado.set(campo.codigo, archivo);
    }

    const version = (this.versionCampo.get(campo.codigo) ?? 0) + 1;
    this.versionCampo.set(campo.codigo, version);
    this.mensajeError.set('');

    const peticion = archivo
      ? this.visitaService.guardarImagen(idVisita, campo, archivo)
      : this.visitaService.guardarCampo(idVisita, campo, valorEnviado);

    peticion.subscribe({
      next: (respuesta) => {
        if (this.versionCampo.get(campo.codigo) !== version) {
          return;
        }
        if (!respuesta?.success || respuesta.success !== true) {
          this.archivoEnviado.delete(campo.codigo);
          this.mensajeError.set(
            'Ha ocurrido un error en response informe al desarrollador. Gracias. ' +
              (respuesta?.msg ?? ''),
          );
          return;
        }
        if (respuesta.value && respuesta.value !== '') {
          this.actualizarPorAtributo(campo.codigo, respuesta.value);
          if (archivo) {
            this.imagenesNoDisponibles.delete(campo.codigo);
            this.usarSeleccionComoGuardada(campo.codigo, respuesta.value, archivo);
          }
          // Zoneless: el valor del campo y el Map de pendientes no son signals; sin esto la vista
          // queda con el nombre anterior y Angular lanza NG0100 (ExpressionChangedAfterItHasBeenChecked).
          this.cdr.markForCheck();
        }
      },
      error: () => {
        if (this.versionCampo.get(campo.codigo) !== version) {
          return;
        }
        this.archivoEnviado.delete(campo.codigo);
        this.mensajeError.set('2Ha ocurrido un error informe al desarrollador. Gracias.');
      },
    });
  }

  private actualizarPorAtributo(codigo: string, nuevoValor: string): void {
    const campo = this.visitaLimpiaService.indexarPorCodigo(this.dataForm())[codigo];
    if (campo) {
      campo.valor = nuevoValor;
    }
  }

  private valorDesdeTexto(
    anterior: string | number | boolean | null,
    texto: string,
  ): string | number | boolean | null {
    if (texto === '' && (anterior === null || anterior === undefined)) {
      return null;
    }
    if (typeof anterior === 'number' && String(anterior) === texto) {
      return anterior;
    }
    return texto;
  }
}

/** Mensaje de saul3 (`{ msg }`) que llega dentro del Blob de error, o uno genérico. */
/** Mensaje de saul3 (`msg`, o `message` en los errores de validación) o uno genérico. */
function mensajeErrorCambioEstado(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { msg?: string; message?: string } | null;
    if (cuerpo?.msg || cuerpo?.message) {
      return (cuerpo.msg || cuerpo.message) as string;
    }
    if (error.status === 403) {
      return 'No tiene permiso para esta acción.';
    }
  }
  return 'No fue posible cambiar el estado de la visita. Intente de nuevo.';
}

async function mensajeErrorInforme(error: unknown): Promise<string> {
  const generico = 'No fue posible generar el PDF de la visita. Intente nuevamente.';
  const cuerpo = (error as { error?: unknown })?.error;
  if (!(cuerpo instanceof Blob)) {
    return generico;
  }
  try {
    const json = JSON.parse(await cuerpo.text()) as { msg?: unknown; message?: unknown };
    const mensaje = json.msg ?? json.message;
    return typeof mensaje === 'string' && mensaje.trim() !== '' ? mensaje : generico;
  } catch {
    return generico;
  }
}
