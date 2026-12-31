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
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import {
  AccionAdministrativaVisita,
  AccionEstadoVisita,
  DatosFirmaVisita,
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
import { diagnostico } from '../../../core/diagnostico';
import { FormatoTextoService } from '../../../core/services/formato-texto.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { VisitaLimpiaService } from '../../../core/services/visita-limpia.service';
import { aEncabezadoVisita, VisitaService } from '../../../core/services/visita.service';
import { ModalMensajeComponent } from '../../../shared/components/modal-mensaje/modal-mensaje';
import { FormViewerField } from '../../../shared/components/form-viewer/form-viewer-field';
import { FormViewer } from '../../../shared/components/form-viewer/form-viewer';
import { MapComponent } from '../../../shared/components/map/map';
import { LineaDeAvance } from '../../../shared/components/linea-de-avance/linea-de-avance';
import { SharedModule } from '../../../shared/shared-module';
import {
  AccionesVisita,
  PERMISO_VISITA_GESTIONAR,
  PERMISO_VISITA_REVISAR,
} from '../components/acciones-visita/acciones-visita';
import { AdjuntosVisita } from '../components/adjuntos-visita/adjuntos-visita';
import { CampoImagen } from '../components/campo-imagen/campo-imagen';
import { CampoVisita } from '../components/campo-visita/campo-visita';
import { ModalAccionAdministrativa } from '../components/modal-accion-administrativa/modal-accion-administrativa';
import { RespuestaVisita } from '../components/respuesta-visita/respuesta-visita';
import { VisitasDuplicadas } from '../components/visitas-duplicadas/visitas-duplicadas';
import {
  ImagenesVisitaService,
  puedeEliminarImagenesVisita,
} from '../services/imagenes-visita.service';
import { AccionesAdministrativasVisitaService } from '../services/acciones-administrativas-visita.service';
import { CambioEstadoVisitaService } from '../services/cambio-estado-visita.service';
import { PasosVisitaService } from '../services/pasos-visita.service';
import { fechaParaSaul, horaParaSaul } from './fecha-hora-visita';
import { configuracionVisita } from './configuracion-visita';
import {
  bloquesCampos,
  bloquesCategoria,
  claseColumna,
  columnaTitulo,
  encabezadosVisibles,
  esImagen,
  esTablaCompacta,
  etiquetaAccesible,
  etiquetaAdicional,
  etiquetaColumna,
  memorizar,
} from '../utils/distribucion-campos';
import { esCampoCodigoBarrio, esCampoComuna, SeleccionBarrio } from '../utils/barrio-visita';
import { controlCampo, labelCampo, valorCampo } from '../utils/campo-visita';
import {
  areaDesdeDimensiones,
  emparejarDimensionArea,
  PLACEHOLDER_DIMENSIONES,
} from '../utils/dimension-area';
import {
  MENSAJE_REINTENTAR,
  mensajeErrorVisita,
  mensajeErrorVisitaBlob,
} from '../utils/mensaje-error-visita';

/** Centro del mapa cuando la visita no trae coordenadas válidas (Cali, igual que `MapComponent`). */
const UBICACION_POR_DEFECTO: UbicacionVisita = { latitud: 3.4516, longitud: -76.5225 };

/** Id de la visita en gestión: no va en la URL; solo en `history.state` y sesión del tab. */
export const ID_VISITA_GESTION_SESION = 'ssj-visita-gestion-id';

@Component({
  selector: 'app-gestion',
  imports: [
    SharedModule,
    AccionesVisita,
    AdjuntosVisita,
    CampoImagen,
    CampoVisita,
    FormViewer,
    MapComponent,
    ModalAccionAdministrativa,
    ModalMensajeComponent,
    RespuestaVisita,
    LineaDeAvance,
    VisitasDuplicadas,
  ],
  templateUrl: './gestion.html',
  styleUrl: './gestion.css',
  providers: [
    ImagenesVisitaService,
    PasosVisitaService,
    CambioEstadoVisitaService,
    AccionesAdministrativasVisitaService,
  ],
})
export class Gestion implements OnInit, OnDestroy {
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

  private readonly visitaService = inject(VisitaService);
  private readonly visitaLimpiaService = inject(VisitaLimpiaService);
  private readonly formatoTextoService = inject(FormatoTextoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catastroService = inject(CatastroService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly permisos = inject(PermisosService);
  /** Fotos de los campos: pendientes, vistas previas, guardadas, editor y eliminar. */
  readonly imagenes = inject(ImagenesVisitaService);
  /** Pasos, menú de categorías y obligatorios del formulario. */
  readonly navegacion = inject(PasosVisitaService);
  /** Enviar a revisión, Pasar a firma, Devolver y Firmar. */
  readonly cambioEstado = inject(CambioEstadoVisitaService);
  /** Cambiar radicado, Anular asignación y Anular visita (recuadro «Acciones de la visita»). */
  readonly accionesAdministrativas = inject(AccionesAdministrativasVisitaService);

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
  /** Tras anular la asignación o la visita, al cerrar el mensaje de éxito se vuelve a la bandeja. */
  private volverABandejaAlCerrar = false;
  /** true mientras saul3 arma el PDF del informe (evita dobles clics). */
  readonly generandoInforme = signal(false);
  /**
   * Como `esModoObservacion` de SAUL (`accion === 'observar'`): se ve todo, no se guarda nada.
   * Se activa con `/visita/gestionar?accion=observar`.
   */
  modoObservacion = false;
  /** Error de la calculadora por id del campo «Dimensiones». */
  readonly erroresDimension = signal<ReadonlyMap<number, string>>(new Map());
  /** Campo «Dimensiones» (id) → campo «Área» de la misma fila. Se arma una vez por formulario. */
  private readonly areaPorDimension = computed(() => emparejarDimensionArea(this.dataForm()));
  /** Ids de los campos «Área» que se llenan con la calculadora (no se editan a mano). */
  private readonly areasCalculadas = computed(
    () => new Set([...this.areaPorDimension().values()].map((area) => area.id)),
  );

  private readonly versionCampo = new Map<string, number>();
  private readonly contextoPorCampo = new WeakMap<
    VisitaCampo,
    { campo: VisitaCampo; etiqueta: string; ocultarEtiqueta: boolean }
  >();

  constructor() {
    this.navegacion.conectar({
      categorias: this.dataForm,
      muestraAdjuntos: this.muestraAdjuntos,
      muestraObservaciones: computed(() => this.visitaDetalle() !== null),
      soloLectura: (campo) => this.soloLectura(campo),
      tieneValor: (campo) => this.tieneValor(campo),
    });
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
    this.imagenes.liberarTodo();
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
    this.navegacion.reiniciar();
    this.imagenes.liberarTodo();
    this.idVisita = idVisita;
    this.visitaDetalle.set(null);
    this.mensajeError.set('');
    try {
      const formularioRaw = await firstValueFrom(this.visitaService.obtenerFormulario(idVisita));
      const formulario = await this.formatoTextoService.formatearFormulario(
        this.visitaLimpiaService.limpiar(formularioRaw, configuracionVisita),
      );
      this.dataForm.set(formulario);
      diagnostico('log', 'Formulario de visita cargado');
    } catch (error) {
      diagnostico('error', 'No se pudo generar el formulario de la visita', error);
      // Antes, este error cortaba el método y nunca se consultaba el encabezado.
      if (this.idVisita === idVisita) {
        this.dataForm.set([]);
        this.mensajeError.set(
          error instanceof HttpErrorResponse
            ? mensajeErrorVisita(error, 'No se pudo cargar el formulario de la visita.')
            : 'No se pudo cargar el formulario de la visita. Intente recargar la página.',
        );
      }
    }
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
        this.cambioEstado.cargarEstadosFinales(visita, (mensaje) => this.mensajeError.set(mensaje));
      }
    } catch (error) {
      diagnostico('error', 'No se pudo consultar la visita', error);
      // Si ya hay un aviso (por ejemplo, del formulario), no se reemplaza.
      if (this.idVisita === idVisita && !this.mensajeError()) {
        this.mensajeError.set(
          error instanceof HttpErrorResponse
            ? mensajeErrorVisita(error, 'No se pudo consultar la información de la visita.')
            : 'No se pudo consultar la información de la visita. Intente recargar la página.',
        );
      }
    }
  }

  /**
   * Botones de estado (Enviar a revisión, Pasar a firma, Devolver, Firmar): abre el modal
   * de confirmación. El cambio se hace en `confirmarCambioEstado`.
   */
  cambiarEstado(accion: AccionEstadoVisita, firma: DatosFirmaVisita | null = null): void {
    if (this.idVisita === null || this.modoObservacion) {
      return;
    }
    this.cambioEstado.pedir(accion, firma);
  }

  /**
   * Ejecuta el cambio confirmado y, si sale bien, muestra el mensaje de saul3 y vuelve a
   * consultar la visita para pintar el estado nuevo.
   */
  async confirmarCambioEstado(): Promise<void> {
    const pendiente = this.cambioEstado.tomarConfirmado();
    const idVisita = this.idVisita;
    if (pendiente === null || idVisita === null) {
      return;
    }
    this.mensajeError.set('');
    const error = await this.cambioEstado.ejecutar(idVisita, pendiente, async (mensaje) => {
      this.mensajeExito.set(mensaje);
      await this.consultarVisita(idVisita);
    });
    if (error) {
      this.mensajeError.set(error);
    }
  }

  /** «Cambiar radicado»: abre el modal con el radicado actual de la solicitud y el motivo. */
  cambiarRadicado(): void {
    this.pedirAccionAdministrativa('cambiar-radicado');
  }

  anularAsignacion(): void {
    this.pedirAccionAdministrativa('anular-asignacion');
  }

  pasarControlPosterior(): void {
    this.pedirAccionAdministrativa('pasar-control-posterior');
  }

  anularVisita(): void {
    this.pedirAccionAdministrativa('anular-visita');
  }

  /**
   * Ejecuta la acción confirmada en el modal. Si sale bien muestra el mensaje de saul3: tras
   * cambiar el radicado vuelve a consultar la visita; tras anular o pasar a control
   * posterior, al cerrar el mensaje vuelve a la bandeja (este formulario ya no le corresponde).
   */
  async confirmarAccionAdministrativa(): Promise<void> {
    const idVisita = this.idVisita;
    if (idVisita === null) {
      return;
    }
    const resultado = await this.accionesAdministrativas.confirmar(idVisita);
    if (resultado === null) {
      return;
    }
    if (!resultado.exito) {
      this.mensajeError.set(resultado.mensaje);
      return;
    }
    this.volverABandejaAlCerrar = resultado.vuelveABandeja;
    this.mensajeExito.set(resultado.mensaje);
    if (!resultado.vuelveABandeja) {
      await this.consultarVisita(idVisita);
    }
  }

  cerrarMensajeExito(): void {
    this.mensajeExito.set('');
    if (this.volverABandejaAlCerrar) {
      this.volverABandejaAlCerrar = false;
      void this.router.navigate(['/visita/listar-visita']);
    }
  }

  private pedirAccionAdministrativa(accion: AccionAdministrativaVisita): void {
    if (this.idVisita === null || this.modoObservacion) {
      return;
    }
    this.accionesAdministrativas.pedir(accion, this.visitaDetalle()?.solicitud?.radicado ?? null);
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
      diagnostico('error', 'No se pudo generar el PDF de la visita', error);
      this.mensajeError.set(await mensajeErrorVisitaBlob(error, 'No fue posible generar el PDF de la visita.'));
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

  /** Para los obligatorios: una imagen cuenta si tiene archivo; los demás, si tienen texto. */
  private tieneValor(campo: VisitaCampo): boolean {
    if (this.esImagen(campo)) {
      return this.imagenes.tieneImagen(campo);
    }
    const texto = this.valorCampo(campo).trim();
    return texto.length > 0 && texto !== 'null';
  }

  /** Solo lectura del campo (API) o de toda la visita (modo observación). */
  soloLectura(campo: VisitaCampo): boolean {
    return campo.soloLectura || this.modoObservacion;
  }

  /** Guarda el campo; al salir de un input de «Dimensiones» calcula el «Área» de su fila. */
  guardarCampo(campo: VisitaCampo): void {
    this.saveItem(campo);
    if (controlCampo(campo) === 'input' && this.esDimensionCalculable(campo)) {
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

  placeholderCampo(campo: VisitaCampo): string {
    return this.esDimensionCalculable(campo) ? PLACEHOLDER_DIMENSIONES : '';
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

    const resultado = areaDesdeDimensiones(dimension, area);
    this.marcarErrorDimension(dimension.id, resultado.estado === 'error' ? resultado.mensaje : '');
    if (resultado.estado === 'error' || this.valorCampo(area) === resultado.area) {
      return;
    }
    this.actualizarValor(area, resultado.area);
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

  readonly esImagen = esImagen;
  readonly tipoControl = controlCampo;
  readonly labelCampo = labelCampo;
  readonly valorCampo = valorCampo;

  /* ---------- Acomodo de campos y tablas (utils/distribucion-campos) ---------- */

  readonly claseColumna = claseColumna;
  readonly bloquesCategoria = memorizar(bloquesCategoria);
  readonly bloquesCampos = memorizar(bloquesCampos);
  readonly columnaTitulo = memorizar(columnaTitulo);
  readonly encabezadosVisibles = memorizar(encabezadosVisibles);
  readonly esTablaCompacta = esTablaCompacta;
  readonly etiquetaColumna = etiquetaColumna;
  readonly etiquetaAccesible = etiquetaAccesible;

  mostrarTitulo(tabla: VisitaTabla): boolean {
    return this.columnaTitulo(tabla) !== null;
  }

  /** Texto del campo que no está ya en el encabezado ni en el título de la fila. */
  etiquetaAdicional(campo: VisitaCampo, encabezado: string, tituloFila: string): string {
    return etiquetaAdicional(this.labelCampo(campo), encabezado, tituloFila);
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

  /* ---------- Imágenes de los campos (estado en ImagenesVisitaService) ---------- */

  /** Llega desde «Seleccionar» (galería/carpetas) o «Tomar foto» (cámara del celular). */
  async onArchivoSeleccionado(campo: VisitaCampo, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (archivo) {
      await this.procesarArchivo(campo, archivo);
    }
  }

  /** Abre el editor con la foto recién elegida o con la guardada. La original no se modifica. */
  async editarImagen(campo: VisitaCampo): Promise<void> {
    if (this.soloLectura(campo) || this.idVisita === null || this.imagenes.preparandoEdicion()) {
      return;
    }
    const idVisita = this.idVisita;
    try {
      await this.imagenes.abrirEditor(campo);
      if (this.idVisita !== idVisita) {
        this.imagenes.cerrarEditor();
        return;
      }
      this.mensajeError.set('');
    } catch (error) {
      this.mensajeError.set(await mensajeErrorVisitaBlob(error, 'No se pudo cargar la imagen guardada para editarla.'));
    }
  }

  /**
   * La imagen editada entra como una foto nueva del campo: misma validación y mismo guardado.
   * saul3 la registra en visitaxdocumento sin borrar la original; el campo queda con la editada.
   */
  async onImagenEditada(campo: VisitaCampo, archivo: File): Promise<void> {
    this.imagenes.cerrarEditor();
    await this.procesarArchivo(campo, archivo);
  }

  /** Valida la imagen, la deja como pendiente (vista previa) y la guarda en saul3. */
  private async procesarArchivo(campo: VisitaCampo, archivo: File): Promise<void> {
    if (this.soloLectura(campo) || this.idVisita === null) {
      return;
    }
    const idVisita = this.idVisita;
    const resultado = await this.imagenes.prepararSeleccion(campo, archivo);
    if (resultado.estado === 'descartada' || this.idVisita !== idVisita) {
      return;
    }
    if (resultado.estado === 'error') {
      this.mensajeError.set(resultado.mensaje);
      return;
    }
    this.mensajeError.set('');
    // Zoneless: el estado de las fotos no es signal y esto ocurre tras un await.
    this.cdr.markForCheck();
    this.saveItem(campo);
  }

  /**
   * «Eliminar imagen» con las reglas de los botones de estado (AccionesVisita). Solo muestra u
   * oculta el botón; saul3 valida lo mismo en DELETE /visita/{id}/imagen/{codigo}.
   */
  readonly puedeEliminarImagenes = computed(() => {
    const visita = this.visitaDetalle();
    return puedeEliminarImagenesVisita({
      estado: visita?.estado?.codigo,
      idVisitador: visita?.idVisitador,
      idUsuario: this.permisos.userId(),
      puedeGestionar: this.permisos.tiene(PERMISO_VISITA_GESTIONAR),
      puedeRevisar: this.permisos.tiene(PERMISO_VISITA_REVISAR),
    });
  });

  /** Pide confirmación. Mismas reglas que el botón: campo editable, con imagen y con turno. */
  pedirEliminarImagen(campo: VisitaCampo): void {
    if (
      this.soloLectura(campo) ||
      this.imagenes.referenciaGuardada(campo) === null ||
      !this.puedeEliminarImagenes()
    ) {
      return;
    }
    this.imagenes.porEliminar.set(campo);
  }

  mensajeEliminarImagen(): string {
    const campo = this.imagenes.porEliminar();
    if (!campo) {
      return '';
    }
    const aviso = this.navegacion.esRequerido(campo)
      ? ' El campo es obligatorio: deberá cargar otra imagen antes de continuar.'
      : '';
    return `¿Desea eliminar la imagen de «${this.labelCampo(campo)}»?${aviso}`;
  }

  /**
   * Vacía el campo en saul3 (DELETE /visita/{id}/imagen/{codigo}). saul3 valida permiso,
   * estado y visitador, que sea un campo de imagen del formulario y que tenga imagen guardada.
   * El archivo y su registro en visitaxdocumento se conservan, igual que con la imagen editada.
   */
  eliminarImagen(): void {
    const campo = this.imagenes.porEliminar();
    this.imagenes.porEliminar.set(null);
    const idVisita = this.idVisita;
    const nombre = campo ? this.imagenes.referenciaGuardada(campo) : null;
    if (
      !campo ||
      nombre === null ||
      idVisita === null ||
      this.soloLectura(campo) ||
      !this.puedeEliminarImagenes() ||
      this.imagenes.eliminando() !== null
    ) {
      return;
    }

    // Una respuesta de un guardado anterior de este campo ya no debe pisar el resultado.
    const version = (this.versionCampo.get(campo.codigo) ?? 0) + 1;
    this.versionCampo.set(campo.codigo, version);
    this.imagenes.eliminando.set(campo.codigo);
    this.mensajeError.set('');

    this.visitaService.eliminarImagen(idVisita, campo.codigo).subscribe({
      next: (respuesta) => {
        this.imagenes.eliminando.set(null);
        if (this.versionCampo.get(campo.codigo) !== version || this.idVisita !== idVisita) {
          return;
        }
        if (respuesta?.success !== true) {
          this.mensajeError.set(respuesta?.msg || `No se pudo eliminar la imagen. ${MENSAJE_REINTENTAR}`);
          return;
        }
        this.imagenes.confirmarEliminada(campo, nombre);
        // Zoneless: el valor del campo no es signal.
        this.cdr.markForCheck();
      },
      error: (error: unknown) => {
        this.imagenes.eliminando.set(null);
        if (this.versionCampo.get(campo.codigo) !== version) {
          return;
        }
        this.mensajeError.set(mensajeErrorVisita(error, 'No se pudo eliminar la imagen.'));
      },
    });
  }

  /** Guarda el nombre del barrio y llena «Código de barrio» y «Comuna». */
  seleccionarBarrio(campo: VisitaCampo, seleccion: SeleccionBarrio): void {
    if (this.soloLectura(campo)) {
      return;
    }
    this.actualizarValor(campo, seleccion.nombre);
    this.saveItem(campo);
    this.llenarCampo(esCampoCodigoBarrio, seleccion.codigo);
    this.llenarCampo(esCampoComuna, seleccion.comuna);
  }

  private llenarCampo(coincide: (campo: VisitaCampo) => boolean, valor: string): void {
    const campo = this.dataForm()
      .flatMap((categoria) => categoria.campos)
      .find(coincide);
    if (!campo || !valor || this.soloLectura(campo)) {
      return;
    }
    this.actualizarValor(campo, valor);
    this.saveItem(campo);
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
      const paraEnviar = this.imagenes.archivoParaEnviar(campo.codigo);
      if (paraEnviar === null) {
        return;
      }
      if (!(paraEnviar instanceof File)) {
        this.mensajeError.set(paraEnviar.error);
        return;
      }
      archivo = paraEnviar;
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
          this.imagenes.envioFallido(campo.codigo);
          this.mensajeError.set(respuesta?.msg || `${MENSAJE_ERROR_GUARDAR} ${MENSAJE_REINTENTAR}`);
          return;
        }
        if (respuesta.value && respuesta.value !== '') {
          this.actualizarPorAtributo(campo.codigo, respuesta.value);
          if (archivo) {
            this.imagenes.confirmarGuardada(campo.codigo, respuesta.value, archivo);
          }
          // Zoneless: el valor del campo y el Map de pendientes no son signals; sin esto la vista
          // queda con el nombre anterior y Angular lanza NG0100 (ExpressionChangedAfterItHasBeenChecked).
          this.cdr.markForCheck();
        }
      },
      error: (error: unknown) => {
        if (this.versionCampo.get(campo.codigo) !== version) {
          return;
        }
        this.imagenes.envioFallido(campo.codigo);
        // saul3 responde con el motivo en `msg`, o en `errors` si falló la validación de Laravel (ej. más de 5 MB).
        this.mensajeError.set(mensajeErrorVisita(error, MENSAJE_ERROR_GUARDAR));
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

/** Qué no se pudo hacer al guardar un campo; el motivo lo agrega `mensajeErrorVisita`. */
const MENSAJE_ERROR_GUARDAR = 'No fue posible guardar el dato.';
