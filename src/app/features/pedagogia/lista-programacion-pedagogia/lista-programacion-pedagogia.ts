import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { diagnostico } from '../../../core/diagnostico';
import { Button } from '../../../shared/components/button/button';
import { Etiqueta } from '../../../shared/components/etiqueta/etiqueta';
import { PageHeader } from '../../../shared/components/header/header';
import { InputText } from '../../../shared/components/input-text/input-text';
import { ModalMensajeComponent } from '../../../shared/components/modal-mensaje/modal-mensaje';
import { Select } from '../../../shared/components/select/select';
import { ColumnaTabla, Table } from '../../../shared/components/table/table';
import { Textarea } from '../../../shared/components/textarea/textarea';
import { ResponseI } from '../../../core/interfaces/response.interface';
import {
  CapacitadorPedagogia,
  CatalogoPedagogia,
  ComparendoDisponible,
  CrearProgramacionPedagogiaPayload,
  FechaPedagogia,
  FiltrosComparendosDisponibles,
  PedagogiaService,
} from '../../../core/services/pedagogia.service';

type Registro = Record<string, unknown>;
type FilaProgramacion = Registro & { registroOriginal?: Registro };

@Component({
  selector: 'app-lista-programacion-pedagogia',
  imports: [
    Button,
    Etiqueta,
    InputText,
    ModalMensajeComponent,
    PageHeader,
    ReactiveFormsModule,
    RouterLink,
    Select,
    Table,
    Textarea,
  ],
  templateUrl: './lista-programacion-pedagogia.html',
})
export class ListaProgramacionPedagogia implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly pedagogiaService = inject(PedagogiaService);
  private edicionCargaId = 0;

  readonly titulo = this.route.snapshot.title ?? 'Calendario de Programaciones';

  readonly formularioEdicion = this.formBuilder.group({
    duracion: this.formBuilder.nonNullable.control('', Validators.required),
    fecha: this.formBuilder.nonNullable.control('', Validators.required),
    hora: this.formBuilder.nonNullable.control('', Validators.required),
    pedagogiaId: this.formBuilder.nonNullable.control('', Validators.required),
    cupo: this.formBuilder.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.max(50),
      Validators.pattern(/^\d+$/),
    ]),
    capacitadorId: this.formBuilder.nonNullable.control('', Validators.required),
    modalidad: this.formBuilder.nonNullable.control('', Validators.required),
    lugar: this.formBuilder.nonNullable.control('', Validators.required),
    observaciones: this.formBuilder.nonNullable.control(''),
  });
  readonly formularioBusquedaComparendos = this.formBuilder.nonNullable.group({
    fecha: '',
    identificacion: '',
    comparendo: '',
  });

  private readonly celdaAcciones =
    viewChild<TemplateRef<{ $implicit: FilaProgramacion }>>('celdaAcciones');
  private readonly celdaAccionAgregarComparendo = viewChild<
    TemplateRef<{ $implicit: ComparendoDisponible }>
  >('celdaAccionAgregarComparendo');

  readonly columnas = computed<ColumnaTabla[]>(() => [
    { label: 'Acciones', campo: null, width: '15%', template: this.celdaAcciones() },
    { label: 'Fecha', campo: 'fecha', width: '8%', activateFilter: false },
    { label: 'Hora', campo: 'hora', width: '7%', activateFilter: false },
    { label: 'Cupo', campo: 'cupo', width: '7%', activateFilter: false },
    { label: 'Cupo usado', campo: 'cupoUsado', width: '9%', activateFilter: false },
    { label: 'Pedagogía', campo: 'nombre', width: '24%', activateFilter: false },
    { label: 'Lugar', campo: 'lugar', width: '11%', activateFilter: false },
    { label: 'Creado', campo: 'createdAt', width: '11%', activateFilter: false },
    { label: 'Usuario', campo: 'usuario', width: '8%', activateFilter: false },
  ]);

  readonly filas = signal<FilaProgramacion[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly modalEdicionAbierto = signal(false);
  readonly modalAgregarAsistenteAbierto = signal(false);
  readonly cargandoEdicion = signal(false);
  readonly cargandoComparendosDisponibles = signal(false);
  readonly guardandoEdicion = signal(false);
  readonly agregandoAsistenteId = signal<number | null>(null);
  readonly errorEdicion = signal('');
  readonly errorComparendosDisponibles = signal('');
  readonly errorAgregarAsistente = signal('');
  readonly formularioEdicionEnviado = signal(false);
  readonly resultadoEdicion = signal<{ tipo: 'exito' | 'error'; mensaje: string } | null>(null);
  readonly resultadoAgregarAsistente = signal<{ tipo: 'exito' | 'error'; mensaje: string } | null>(
    null,
  );
  readonly comparendosDisponibles = signal<ComparendoDisponible[]>([]);
  readonly programacionAgregarAsistente = signal<number | null>(null);
  readonly totalComparendosDisponibles = signal(0);
  readonly capacitadores = signal<CapacitadorPedagogia[]>([]);
  readonly pedagogias = signal<CatalogoPedagogia[]>([]);
  readonly fechas = signal<FechaPedagogia[]>([]);
  readonly horasDisponibles = signal<string[]>([]);
  readonly opcionesCapacitador = computed(() =>
    this.capacitadores().map((item) => ({ value: String(item.id), label: item.nombre })),
  );
  readonly opcionesPedagogia = computed(() =>
    this.pedagogias().map((item) => ({ value: String(item.id), label: item.nombre })),
  );
  readonly opcionesFecha = computed(() =>
    this.fechas().map((item) => ({ value: item.fecha, label: item.fecha })),
  );
  readonly opcionesDuracion = ['20', '40', '60', '80', '100'];
  readonly modalidades = [
    { value: 'presencial', label: 'Presencial' },
    { value: 'virtual', label: 'Virtual' },
  ];

  readonly columnasComparendosDisponibles = computed<ColumnaTabla[]>(() => [
    {
      label: 'Acciones',
      campo: null,
      width: '8%',
      template: this.celdaAccionAgregarComparendo(),
    },
    { label: 'Id', campo: 'idComparendo', width: '6%', activateFilter: false },
    { label: 'Expediente', campo: 'numeroExpediente', width: '12%', activateFilter: false },
    { label: 'Comparendo', campo: 'numeroComparendo', width: '12%', activateFilter: false },
    { label: 'Identificación', campo: 'identificacion', width: '12%', activateFilter: false },
    { label: 'Infractor', campo: 'nombreInfractor', width: '18%', activateFilter: false },
    { label: 'Fecha', campo: 'fechaComparendo', width: '15%', activateFilter: false },
    {
      label: 'Comportamiento contrario',
      campo: 'comportamientoContrario',
      width: '17%',
      activateFilter: false,
    },
  ]);

  page = 1;
  pageSize = 10;
  paginaComparendosDisponibles = 1;
  perPageComparendosDisponibles = 15;
  private busquedaComparendosId = 0;

  ngOnInit(): void {
    this.cargarListado();
  }

  filasPagina(): FilaProgramacion[] {
    const inicio = (this.page - 1) * this.pageSize;
    const filasOrdenadas = [...this.filas()].sort((a, b) => {
      const idA = Number(a['id']);
      const idB = Number(b['id']);
      if (!Number.isFinite(idA)) return Number.isFinite(idB) ? 1 : 0;
      if (!Number.isFinite(idB)) return -1;
      return idB - idA;
    });
    return filasOrdenadas.slice(inicio, inicio + this.pageSize);
  }

  onPaginacion(evento: { page: number; pageSize: number }): void {
    this.page = evento.page;
    this.pageSize = evento.pageSize;
  }

  onCambioPagina(pagina: number): void {
    this.page = pagina;
  }

  onCambioTamanoPagina(tamano: number): void {
    this.pageSize = tamano;
    this.page = 1;
  }

  abrirModalAgregarAsistente(fila: FilaProgramacion): void {
    const registro = fila.registroOriginal ?? fila;
    const idProgramacion = this.idNumerico(
      this.obtener(registro, 'id', 'idProgramacionPedagogia', 'idprogramacionpedagogia'),
    );
    this.modalAgregarAsistenteAbierto.set(true);
    this.programacionAgregarAsistente.set(idProgramacion);
    this.formularioBusquedaComparendos.reset();
    this.paginaComparendosDisponibles = 1;
    this.perPageComparendosDisponibles = 15;
    this.comparendosDisponibles.set([]);
    this.totalComparendosDisponibles.set(0);
    this.errorComparendosDisponibles.set('');
    this.errorAgregarAsistente.set('');

    if (idProgramacion === null) {
      this.errorComparendosDisponibles.set(
        'No se encontró el ID de la programación para buscar comparendos.',
      );
      return;
    }

    this.buscarComparendosDisponibles();
  }

  cerrarModalAgregarAsistente(): void {
    if (this.agregandoAsistenteId() !== null) {
      return;
    }
    this.busquedaComparendosId++;
    this.modalAgregarAsistenteAbierto.set(false);
    this.programacionAgregarAsistente.set(null);
    this.cargandoComparendosDisponibles.set(false);
    this.errorComparendosDisponibles.set('');
    this.errorAgregarAsistente.set('');
    this.comparendosDisponibles.set([]);
    this.totalComparendosDisponibles.set(0);
  }

  actualizarFechaBusquedaComparendo(valor: string): void {
    this.formularioBusquedaComparendos.controls.fecha.setValue(valor);
  }

  actualizarIdentificacionBusquedaComparendo(valor: string): void {
    this.formularioBusquedaComparendos.controls.identificacion.setValue(valor);
  }

  actualizarNumeroBusquedaComparendo(valor: string): void {
    this.formularioBusquedaComparendos.controls.comparendo.setValue(valor);
  }

  limpiarBusquedaComparendos(): void {
    this.formularioBusquedaComparendos.reset();
    this.buscarComparendosDisponibles(1);
  }

  buscarComparendosDisponibles(pagina = 1, perPage = this.perPageComparendosDisponibles): void {
    const idProgramacion = this.programacionAgregarAsistente();
    if (idProgramacion === null) {
      this.errorComparendosDisponibles.set(
        'No se encontró el ID de la programación para buscar comparendos.',
      );
      return;
    }

    const valores = this.formularioBusquedaComparendos.getRawValue();
    const filtros: FiltrosComparendosDisponibles = { page: pagina, per_page: perPage };
    for (const campo of ['fecha', 'identificacion', 'comparendo'] as const) {
      const valor = valores[campo].trim();
      if (valor) {
        filtros[campo] = valor;
      }
    }

    const busquedaId = ++this.busquedaComparendosId;
    this.cargandoComparendosDisponibles.set(true);
    this.errorComparendosDisponibles.set('');
    this.errorAgregarAsistente.set('');
    this.paginaComparendosDisponibles = pagina;
    this.perPageComparendosDisponibles = perPage;

    this.pedagogiaService.listarComparendosDisponibles(idProgramacion, filtros).subscribe({
      next: (respuesta) => {
        if (busquedaId !== this.busquedaComparendosId || !this.modalAgregarAsistenteAbierto()) {
          return;
        }
        this.cargandoComparendosDisponibles.set(false);
        const resultado = this.extraerComparendosDisponibles(respuesta);
        if (resultado.error) {
          this.errorComparendosDisponibles.set(resultado.error);
          this.comparendosDisponibles.set([]);
          this.totalComparendosDisponibles.set(0);
          return;
        }
        this.comparendosDisponibles.set(resultado.comparendos);
        this.totalComparendosDisponibles.set(resultado.total);
        this.paginaComparendosDisponibles = resultado.pagina;
        this.perPageComparendosDisponibles = resultado.perPage;
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al buscar comparendos disponibles', error);
        if (busquedaId !== this.busquedaComparendosId || !this.modalAgregarAsistenteAbierto()) {
          return;
        }
        this.cargandoComparendosDisponibles.set(false);
        this.comparendosDisponibles.set([]);
        this.totalComparendosDisponibles.set(0);
        this.errorComparendosDisponibles.set(
          this.mensajeErrorComparendos(error, 'No fue posible consultar los comparendos.'),
        );
      },
    });
  }

  cambiarPaginaComparendosDisponibles(pagina: number): void {
    this.buscarComparendosDisponibles(pagina);
  }

  cambiarTamanoPaginaComparendosDisponibles(perPage: number): void {
    this.buscarComparendosDisponibles(1, perPage);
  }

  agregarAsistente(comparendo: ComparendoDisponible): void {
    const idProgramacion = this.programacionAgregarAsistente();
    if (idProgramacion === null || this.agregandoAsistenteId() !== null) {
      return;
    }

    this.errorAgregarAsistente.set('');
    this.agregandoAsistenteId.set(comparendo.idComparendo);
    this.pedagogiaService
      .inscribirPedagogia(
        comparendo.identificacion,
        comparendo.idComparendo,
        idProgramacion,
        comparendo.contacto ?? undefined,
      )
      .subscribe({
        next: (respuesta) => {
          this.agregandoAsistenteId.set(null);
          if (respuesta.success === false) {
            this.errorAgregarAsistente.set(
              respuesta.msg ?? respuesta.message ?? 'No se pudo agregar el asistente.',
            );
            return;
          }
          this.cerrarModalAgregarAsistente();
          this.resultadoAgregarAsistente.set({
            tipo: 'exito',
            mensaje: respuesta.msg ?? respuesta.message ?? 'Asistente agregado correctamente.',
          });
          this.cargarListado();
        },
        error: (error: unknown) => {
          diagnostico('error', 'Error al agregar asistente a la programación', error);
          this.agregandoAsistenteId.set(null);
          this.errorAgregarAsistente.set(
            this.mensajeErrorComparendos(error, 'No fue posible agregar el asistente.'),
          );
        },
      });
  }

  cerrarResultadoAgregarAsistente(): void {
    this.resultadoAgregarAsistente.set(null);
  }

  abrirEdicion(fila: FilaProgramacion): void {
    if (this.guardandoEdicion()) {
      return;
    }

    const registroFila = fila.registroOriginal ?? fila;
    const idProgramacion = this.idNumerico(
      this.obtener(registroFila, 'id', 'idProgramacionPedagogia', 'idprogramacionpedagogia'),
    );
    if (idProgramacion === null) {
      this.modalEdicionAbierto.set(true);
      this.cargandoEdicion.set(false);
      this.errorEdicion.set('No se encontró el ID de la programación para consultar su detalle.');
      return;
    }

    const cargaId = ++this.edicionCargaId;
    this.filaSeleccionada.set(fila);
    this.modalEdicionAbierto.set(true);
    this.cargandoEdicion.set(true);
    this.errorEdicion.set('');
    this.formularioEdicionEnviado.set(false);
    this.formularioEdicion.reset();
    this.horasDisponibles.set([]);
    this.capacitadores.set([]);
    this.pedagogias.set([]);
    this.fechas.set([]);
    forkJoin({
      catalogos: this.pedagogiaService.datosInicialesProgramacionPedagogia(),
      detalle: this.pedagogiaService.obtenerDetalleProgramacionPedagogia(idProgramacion),
    }).subscribe({
      next: ({ catalogos: respuestaCatalogos, detalle: respuestaDetalle }) => {
        if (cargaId !== this.edicionCargaId || !this.modalEdicionAbierto()) {
          return;
        }
        this.cargandoEdicion.set(false);
        if (respuestaCatalogos.success === false) {
          this.errorEdicion.set(
            respuestaCatalogos.msg ??
              respuestaCatalogos.message ??
              'No fue posible cargar las opciones del formulario.',
          );
          return;
        }

        const catalogos = this.extraerDatosIniciales(respuestaCatalogos.data);
        if (catalogos.error) {
          this.errorEdicion.set(catalogos.error);
          return;
        }
        const detalle = this.extraerDetalleEdicion(respuestaDetalle);
        if (detalle.error || !detalle.registro) {
          this.errorEdicion.set(
            detalle.error ?? 'No fue posible cargar el detalle de la programación.',
          );
          return;
        }

        this.capacitadores.set(catalogos.capacitadores);
        this.pedagogias.set(catalogos.pedagogias);
        this.fechas.set(catalogos.fechas);

        const errorPrecarga = this.precargarEdicion(fila, detalle.registro);
        if (errorPrecarga) {
          this.errorEdicion.set(errorPrecarga);
        }
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al cargar datos para editar programación de pedagogía', error);
        if (cargaId !== this.edicionCargaId || !this.modalEdicionAbierto()) {
          return;
        }
        this.cargandoEdicion.set(false);
        const httpError = error instanceof HttpErrorResponse ? error : null;
        const cuerpo = this.aRegistro(httpError?.error);
        this.errorEdicion.set(
          this.textoError(cuerpo?.['message']) ??
            this.textoError(cuerpo?.['msg']) ??
            'No fue posible cargar los datos para editar la programación.',
        );
      },
    });
  }

  cerrarEdicion(): void {
    if (this.guardandoEdicion()) {
      return;
    }
    this.edicionCargaId++;
    this.modalEdicionAbierto.set(false);
    this.cargandoEdicion.set(false);
    this.formularioEdicion.reset();
    this.horasDisponibles.set([]);
    this.errorEdicion.set('');
    this.formularioEdicionEnviado.set(false);
    this.filaSeleccionada.set(null);
  }

  actualizarDuracionEdicion(valor: string): void {
    this.formularioEdicion.controls.duracion.setValue(valor);
    this.actualizarHorariosEdicion(true);
  }

  actualizarFechaEdicion(valor: string): void {
    this.formularioEdicion.controls.fecha.setValue(valor);
    this.actualizarHorariosEdicion(true);
  }

  actualizarHoraEdicion(valor: string): void {
    this.formularioEdicion.controls.hora.setValue(valor);
  }

  actualizarPedagogiaEdicion(valor: string): void {
    this.formularioEdicion.controls.pedagogiaId.setValue(valor);
  }

  actualizarCupoEdicion(valor: string): void {
    const cupo = valor.trim() === '' ? null : Number(valor);
    this.formularioEdicion.controls.cupo.setValue(
      cupo !== null && Number.isFinite(cupo) ? cupo : null,
    );
  }

  actualizarCapacitadorEdicion(valor: string): void {
    this.formularioEdicion.controls.capacitadorId.setValue(valor);
    this.actualizarLugarDesdeCapacitador();
  }

  actualizarModalidadEdicion(valor: string): void {
    this.formularioEdicion.controls.modalidad.setValue(valor);
    this.actualizarLugarDesdeCapacitador();
  }

  actualizarLugarEdicion(valor: string): void {
    this.formularioEdicion.controls.lugar.setValue(valor);
  }

  actualizarObservacionesEdicion(valor: string): void {
    this.formularioEdicion.controls.observaciones.setValue(valor);
  }

  guardarEdicion(): void {
    if (this.guardandoEdicion()) {
      return;
    }

    this.formularioEdicionEnviado.set(true);
    this.errorEdicion.set('');
    if (this.formularioEdicion.invalid) {
      this.formularioEdicion.markAllAsTouched();
      return;
    }

    const raw = this.filaSeleccionada()?.registroOriginal;
    const idProgramacion = this.idNumerico(
      this.obtener(raw, 'id', 'idProgramacionPedagogia', 'idprogramacionpedagogia'),
    );
    const valores = this.formularioEdicion.getRawValue();
    const duracion = Number(valores.duracion);
    const cupo = valores.cupo;
    const pedagogia = this.pedagogias().find((item) => String(item.id) === valores.pedagogiaId);
    const responsable = this.capacitadores().find(
      (item) => String(item.id) === valores.capacitadorId,
    );
    const fechaInicialISO = this.fechaHoraISO(valores.fecha, valores.hora);
    const modalidad =
      valores.modalidad === 'presencial'
        ? 'Presencial'
        : valores.modalidad === 'virtual'
          ? 'Virtual'
          : null;

    if (
      idProgramacion === null ||
      !pedagogia ||
      !responsable ||
      cupo === null ||
      !this.opcionesDuracion.includes(String(duracion)) ||
      !fechaInicialISO ||
      !modalidad
    ) {
      this.errorEdicion.set('Revise los datos requeridos antes de guardar los cambios.');
      return;
    }

    const payload: CrearProgramacionPedagogiaPayload = {
      cupo,
      pedagogia: { id: pedagogia.id },
      responsable: { id: responsable.id },
      duracion,
      fechaCita: { fecha: valores.fecha },
      fechaInicialISO,
      modalidad,
      lugar: valores.lugar.trim(),
      observaciones: valores.observaciones.trim(),
    };

    this.guardandoEdicion.set(true);
    this.pedagogiaService.actualizarProgramacionPedagogia(idProgramacion, payload).subscribe({
      next: (respuesta) => {
        this.guardandoEdicion.set(false);
        if (respuesta.success === false) {
          this.errorEdicion.set(
            respuesta.msg ?? respuesta.message ?? 'No se pudo actualizar la programación.',
          );
          return;
        }
        this.modalEdicionAbierto.set(false);
        this.filaSeleccionada.set(null);
        this.formularioEdicion.reset();
        this.horasDisponibles.set([]);
        this.resultadoEdicion.set({
          tipo: 'exito',
          mensaje: respuesta.msg ?? respuesta.message ?? 'Programación actualizada correctamente.',
        });
        this.cargarListado();
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al actualizar programación de pedagogía', error);
        this.guardandoEdicion.set(false);
        const httpError = error instanceof HttpErrorResponse ? error : null;
        const cuerpo = this.aRegistro(httpError?.error);
        this.errorEdicion.set(
          this.textoError(cuerpo?.['message']) ??
            this.textoError(cuerpo?.['msg']) ??
            'No fue posible actualizar la programación. Intente nuevamente.',
        );
      },
    });
  }

  cerrarResultadoEdicion(): void {
    this.resultadoEdicion.set(null);
  }

  private extraerComparendosDisponibles(respuesta: ResponseI): {
    comparendos: ComparendoDisponible[];
    total: number;
    pagina: number;
    perPage: number;
    error: string | null;
  } {
    if (respuesta.success === false) {
      return {
        comparendos: [],
        total: 0,
        pagina: 1,
        perPage: this.perPageComparendosDisponibles,
        error: respuesta.msg ?? respuesta.message ?? 'No fue posible consultar los comparendos.',
      };
    }

    if (!Array.isArray(respuesta.data)) {
      return {
        comparendos: [],
        total: 0,
        pagina: 1,
        perPage: this.perPageComparendosDisponibles,
        error: 'El servicio devolvió un listado de comparendos inesperado.',
      };
    }

    const pagination = this.aRegistro(this.aRegistro(respuesta)?.['pagination']);
    const total = this.enteroNoNegativo(pagination?.['totalItems']);
    const pagina = this.idNumerico(pagination?.['currentPage']);
    const perPage = this.idNumerico(pagination?.['perPage']);
    if (pagination && (total === null || pagina === null || perPage === null)) {
      return {
        comparendos: [],
        total: 0,
        pagina: 1,
        perPage: this.perPageComparendosDisponibles,
        error: 'El servicio devolvió información de paginación inválida.',
      };
    }

    const comparendos: ComparendoDisponible[] = [];
    for (const item of respuesta.data) {
      const registro = this.aRegistro(item);
      const idComparendo = this.idNumerico(registro?.['idComparendo']);
      const numeroExpediente = this.textoError(registro?.['numeroExpediente']);
      const numeroComparendo = this.textoError(registro?.['numeroComparendo']);
      const identificacion = this.textoError(registro?.['identificacion']);
      const nombreInfractorRaw = registro?.['nombreInfractor'];
      const nombreInfractor =
        typeof nombreInfractorRaw === 'string' && nombreInfractorRaw.trim()
          ? nombreInfractorRaw.trim()
          : 'Sin nombre registrado';
      const contacto = registro?.['contacto'];
      const fechaComparendo = this.textoError(registro?.['fechaComparendo']);
      const comportamientoContrario = this.textoError(registro?.['comportamientoContrario']);
      if (
        idComparendo === null ||
        !numeroExpediente ||
        !numeroComparendo ||
        !identificacion ||
        (nombreInfractorRaw !== null && typeof nombreInfractorRaw !== 'string') ||
        (contacto !== null && typeof contacto !== 'string') ||
        !fechaComparendo ||
        !comportamientoContrario
      ) {
        return {
          comparendos: [],
          total: 0,
          pagina: 1,
          perPage: this.perPageComparendosDisponibles,
          error: 'El servicio devolvió un comparendo disponible inválido.',
        };
      }
      comparendos.push({
        idComparendo,
        numeroExpediente,
        numeroComparendo,
        identificacion,
        nombreInfractor,
        contacto,
        fechaComparendo,
        comportamientoContrario,
      });
    }
    return {
      comparendos,
      total: total ?? comparendos.length,
      pagina: pagina ?? this.paginaComparendosDisponibles,
      perPage: perPage ?? this.perPageComparendosDisponibles,
      error: null,
    };
  }

  private mensajeErrorComparendos(error: unknown, predeterminado: string): string {
    const httpError = error instanceof HttpErrorResponse ? error : null;
    const cuerpo = this.aRegistro(httpError?.error);
    return (
      this.textoError(cuerpo?.['message']) ??
      this.textoError(cuerpo?.['msg']) ??
      (httpError?.status === 401 || httpError?.status === 403
        ? 'No tiene permiso para realizar esta acción.'
        : predeterminado)
    );
  }

  private filaSeleccionada = signal<FilaProgramacion | null>(null);

  private precargarEdicion(fila: FilaProgramacion, registro: Registro): string | null {
    this.filaSeleccionada.set(fila);
    const pedagogia = this.aRegistro(registro['pedagogia']);
    const responsable = this.aRegistro(registro['responsable']);
    const capacitador = this.aRegistro(registro['capacitador']);
    const fechaCita = this.aRegistro(registro['fechaCita']) ?? this.aRegistro(registro['fecha']);
    const horaCita = this.aRegistro(registro['horaCita']) ?? this.aRegistro(registro['hora']);
    const pedagogiaId = this.idNumerico(
      pedagogia?.['id'] ??
        this.obtener(registro, 'idpedagogia', 'idPedagogia', 'pedagogiaId', 'pedagogia_id'),
    );
    const capacitadorId = this.idNumerico(
      responsable?.['id'] ??
        capacitador?.['id'] ??
        this.obtener(
          registro,
          'idresponsable',
          'idResponsable',
          'responsableId',
          'responsable_id',
          'capacitadorId',
          'idCapacitador',
        ),
    );
    const fecha = this.fechaValor(
      fechaCita?.['fecha'] ??
        this.obtener(registro, 'fecha', 'fechaProgramacion', 'fechaInicialISO', 'fechaInicial') ??
        registro['fechaCita'],
    );
    const hora = this.horaValor(
      horaCita?.['hora'] ?? this.obtener(registro, 'hora', 'fechaInicialISO', 'fechaInicial'),
    );
    const duracion = this.idNumerico(this.obtener(registro, 'duracion'));
    const cupo = this.enteroNoNegativo(
      this.obtener(registro, 'cupo', 'cupos_totales', 'cuposTotales'),
    );
    const modalidad = this.modalidadValor(this.obtener(registro, 'modalidad'));
    const idProgramacion = this.idNumerico(
      this.obtener(registro, 'id', 'idProgramacionPedagogia', 'idprogramacionpedagogia'),
    );

    if (
      idProgramacion === null ||
      pedagogiaId === null ||
      capacitadorId === null ||
      !fecha ||
      !hora ||
      duracion === null ||
      cupo === null ||
      !modalidad
    ) {
      return 'El detalle no devolvió todos los datos necesarios para editar esta programación.';
    }

    if (!this.opcionesDuracion.includes(String(duracion))) {
      return 'La duración registrada no está disponible en las opciones de edición.';
    }
    if (!this.pedagogias().some((item) => item.id === pedagogiaId)) {
      return 'La pedagogía de esta programación ya no está disponible.';
    }
    if (!this.capacitadores().some((item) => item.id === capacitadorId)) {
      return 'El capacitador de esta programación ya no está disponible.';
    }
    if (!Object.prototype.hasOwnProperty.call(registro, 'observaciones')) {
      return 'El detalle no devolvió las observaciones actuales de esta programación.';
    }

    if (!this.fechas().some((item) => item.fecha === fecha)) {
      this.fechas.update((items) =>
        [...items, { fecha }].sort((a, b) => a.fecha.localeCompare(b.fecha)),
      );
    }

    this.formularioEdicion.reset({
      duracion: String(duracion),
      fecha,
      hora: '',
      pedagogiaId: String(pedagogiaId),
      cupo,
      capacitadorId: String(capacitadorId),
      modalidad,
      lugar: this.textoError(registro['lugar']) ?? this.textoError(registro['salonVirtual']) ?? '',
      observaciones: this.textoError(registro['observaciones']) ?? '',
    });
    this.actualizarHorariosEdicion(false);
    if (!this.horasDisponibles().includes(hora)) {
      this.horasDisponibles.update((horas) => [...horas, hora].sort());
    }
    this.formularioEdicion.controls.hora.setValue(hora);
    return null;
  }

  private actualizarHorariosEdicion(reiniciarHora: boolean): void {
    const duracion = Number(this.formularioEdicion.controls.duracion.value);
    if (!this.opcionesDuracion.includes(String(duracion))) {
      this.horasDisponibles.set([]);
      return;
    }
    const ultimaHoraInicio = 20 * 60 - duracion;
    const horas: string[] = [];
    for (let minuto = 8 * 60; minuto <= ultimaHoraInicio; minuto += 10) {
      horas.push(
        `${Math.floor(minuto / 60)
          .toString()
          .padStart(2, '0')}:${(minuto % 60).toString().padStart(2, '0')}`,
      );
    }
    this.horasDisponibles.set(horas);
    if (reiniciarHora) {
      this.formularioEdicion.controls.hora.setValue('');
    }
  }

  private actualizarLugarDesdeCapacitador(): void {
    if (this.formularioEdicion.controls.modalidad.value !== 'presencial') {
      this.formularioEdicion.controls.lugar.setValue('');
      return;
    }
    const capacitador = this.capacitadores().find(
      (item) => String(item.id) === this.formularioEdicion.controls.capacitadorId.value,
    );
    this.formularioEdicion.controls.lugar.setValue(capacitador?.direccion ?? '');
  }

  private extraerDatosIniciales(data: unknown): {
    capacitadores: CapacitadorPedagogia[];
    pedagogias: CatalogoPedagogia[];
    fechas: FechaPedagogia[];
    error: string | null;
  } {
    const registro = this.aRegistro(data);
    const capacitadores = this.extraerCatalogo<CapacitadorPedagogia>(
      registro?.['capacitadores'],
      (item) => {
        const id = this.idNumerico(item['id']);
        const nombre = this.textoError(item['nombre']);
        return id !== null && nombre
          ? { id, nombre, direccion: this.textoError(item['direccion']) ?? undefined }
          : null;
      },
    );
    const pedagogias = this.extraerCatalogo<CatalogoPedagogia>(registro?.['pedagogias'], (item) => {
      const id = this.idNumerico(item['id']);
      const nombre = this.textoError(item['nombre']);
      return id !== null && nombre
        ? {
            id,
            nombre,
            tipo: this.textoError(item['tipo']) ?? '',
            descripcion: this.textoError(item['descripcion']) ?? '',
          }
        : null;
    });
    const fechas = this.extraerCatalogo<FechaPedagogia>(registro?.['fechas'], (item) => {
      const fecha = this.textoError(item['fecha']);
      return fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? { fecha } : null;
    });

    if (!registro || !capacitadores || !pedagogias || !fechas) {
      return {
        capacitadores: [],
        pedagogias: [],
        fechas: [],
        error: 'El servicio devolvió datos iniciales de programación inválidos.',
      };
    }
    return { capacitadores, pedagogias, fechas, error: null };
  }

  private extraerDetalleEdicion(respuesta: ResponseI): {
    registro: Registro | null;
    error: string | null;
  } {
    if (respuesta.success === false) {
      return {
        registro: null,
        error:
          respuesta.msg ??
          respuesta.message ??
          'No fue posible cargar el detalle de la programación.',
      };
    }

    let data: unknown = respuesta.data;
    for (let nivel = 0; nivel < 2; nivel++) {
      const registro = this.aRegistro(data);
      if (!registro) {
        return {
          registro: null,
          error: 'El servicio devolvió un detalle de programación inválido.',
        };
      }

      const envuelto =
        this.aRegistro(registro['data']) ??
        this.aRegistro(registro['programacionPedagogia']) ??
        this.aRegistro(registro['programacion_pedagogia']);
      if (!envuelto) {
        return { registro, error: null };
      }
      data = envuelto;
    }

    return {
      registro: null,
      error: 'El servicio devolvió una estructura de detalle inesperada.',
    };
  }

  private extraerCatalogo<T>(value: unknown, convertir: (item: Registro) => T | null): T[] | null {
    if (!Array.isArray(value)) {
      return null;
    }
    const resultado: T[] = [];
    for (const item of value) {
      const registro = this.aRegistro(item);
      const convertido = registro ? convertir(registro) : null;
      if (!convertido) {
        return null;
      }
      resultado.push(convertido);
    }
    return resultado;
  }

  private cargarListado(): void {
    this.cargando.set(true);
    this.error.set('');

    this.pedagogiaService.listarProgramacionesPedagogia().subscribe({
      next: (respuesta) => {
        this.cargando.set(false);
        const resultado = this.extraerFilas(respuesta);
        if (resultado.error) {
          this.error.set(resultado.error);
          this.filas.set([]);
          return;
        }

        this.filas.set(resultado.filas);
        this.page = 1;
      },
      error: (err: unknown) => {
        diagnostico('error', 'Error al listar programaciones de pedagogía', err);
        this.cargando.set(false);
        this.filas.set([]);
        const httpError = err instanceof HttpErrorResponse ? err : null;
        const cuerpo = httpError?.error as { message?: string; msg?: string } | null;
        this.error.set(
          cuerpo?.message ??
            cuerpo?.msg ??
            (httpError?.status === 401
              ? 'No tiene permiso para consultar las programaciones de pedagogía.'
              : 'No fue posible cargar las programaciones de pedagogía.'),
        );
      },
    });
  }

  private extraerFilas(respuesta: ResponseI): { filas: FilaProgramacion[]; error: string | null } {
    if (respuesta.success === false) {
      return {
        filas: [],
        error: respuesta.msg ?? respuesta.message ?? 'No fue posible cargar las programaciones.',
      };
    }

    let data: unknown = respuesta.data;
    if (data && typeof data === 'object' && !Array.isArray(data) && 'data' in data) {
      data = (data as { data: unknown }).data;
    }

    if (!Array.isArray(data)) {
      return { filas: [], error: 'El servicio devolvió un formato de listado inesperado.' };
    }

    const filas: FilaProgramacion[] = [];
    for (const item of data) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { filas: [], error: 'El servicio devolvió un registro de pedagogía inválido.' };
      }

      const registro = item as Record<string, unknown>;
      const obtener = (...nombres: string[]): unknown =>
        nombres
          .map((nombre) => registro[nombre])
          .find((valor) => valor !== undefined && valor !== null);
      const mostrar = (valor: unknown): string =>
        valor === undefined || valor === null || valor === '' ? '—' : String(valor);

      filas.push({
        id: mostrar(obtener('id', 'idProgramacionPedagogia', 'idprogramacionpedagogia')),
        fecha: mostrar(obtener('fecha')),
        hora: mostrar(obtener('hora')),
        cupo: mostrar(obtener('cupo')),
        cupoUsado: mostrar(obtener('cupoUsado')),
        nombre: mostrar(obtener('nombre')),
        lugar: mostrar(obtener('lugar')),
        createdAt: mostrar(obtener('createdAt')),
        usuario: mostrar(obtener('usuario')),
        registroOriginal: registro,
      });
    }

    return { filas, error: null };
  }

  private obtener(registro: Registro | null | undefined, ...nombres: string[]): unknown {
    if (!registro) {
      return undefined;
    }
    return nombres
      .map((nombre) => registro[nombre])
      .find((valor) => valor !== undefined && valor !== null);
  }

  private fechaValor(value: unknown): string | null {
    if (typeof value !== 'string') {
      return null;
    }
    const match = value.match(/^\d{4}-\d{2}-\d{2}/);
    return match?.[0] ?? null;
  }

  private horaValor(value: unknown): string | null {
    if (typeof value !== 'string') {
      return null;
    }
    const match = value.match(/(?:T|\s)?(\d{2}:\d{2})(?::\d{2})?/);
    return match?.[1] ?? null;
  }

  private modalidadValor(value: unknown): string | null {
    if (typeof value !== 'string') {
      return null;
    }
    const modalidad = value.trim().toLowerCase();
    return modalidad === 'presencial' || modalidad === 'virtual' ? modalidad : null;
  }

  private fechaHoraISO(fecha: string, hora: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) {
      return null;
    }
    const [anio, mes, dia] = fecha.split('-').map(Number);
    const [horas, minutos] = hora.split(':').map(Number);
    if (
      anio === undefined ||
      mes === undefined ||
      dia === undefined ||
      horas === undefined ||
      minutos === undefined
    ) {
      return null;
    }
    const calendario = new Date(0);
    calendario.setUTCFullYear(anio, mes - 1, dia);
    calendario.setUTCHours(0, 0, 0, 0);
    if (
      calendario.getUTCFullYear() !== anio ||
      calendario.getUTCMonth() !== mes - 1 ||
      calendario.getUTCDate() !== dia ||
      horas > 23 ||
      minutos > 59
    ) {
      return null;
    }
    return `${fecha}T${hora}:00-05:00`;
  }

  private idNumerico(value: unknown): number | null {
    const id = typeof value === 'number' ? value : Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  private enteroNoNegativo(value: unknown): number | null {
    const numero = typeof value === 'number' ? value : Number(value);
    return Number.isSafeInteger(numero) && numero >= 0 ? numero : null;
  }

  private aRegistro(value: unknown): Registro | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Registro) : null;
  }

  private textoError(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value : null;
  }
}
