import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  BandejaObjecionesConsulta,
  BandejaObjecionesService,
  CerrarGestionDatos,
  IniciarGestionDatos,
  ObjecionBandeja,
  ObjecionDetalle,
  ObjecionHistorialEstado,
  RegistrarDecisionDatos,
  RegistrarDecisionPayload,
} from '../../../core/services/bandeja-objeciones.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { PageHeader } from '../../../shared/components/header/header';
import {
  AccionTabla,
  AccionTablaEvento,
  ColumnaTabla,
  Table,
} from '../../../shared/components/table/table';

@Component({
  selector: 'app-bandeja-objeciones',
  imports: [DatePipe, PageHeader, ReactiveFormsModule, Table],
  templateUrl: './bandeja-objeciones.html',
  styleUrl: './bandeja-objeciones.css',
})
export class BandejaObjeciones implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly bandejaService = inject(BandejaObjecionesService);
  private readonly permisos = inject(PermisosService);
  private solicitudId = 0;
  private solicitudDetalleId = 0;
  private solicitudGestionId = 0;
  private solicitudAnalisisId = 0;
  private solicitudDecisionId = 0;
  private solicitudCierreId = 0;

  readonly formularioAnalisis = this.formBuilder.nonNullable.group({
    analisis: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(10000)]],
  });
  readonly formularioDecision = this.formBuilder.nonNullable.group({
    decision: ['', [Validators.required, Validators.pattern(/\S/)]],
    imponermedida: ['0', Validators.required],
    conciliacion: [''],
    recursoapelacion: [''],
  });
  readonly formularioCierre = this.formBuilder.nonNullable.group({
    observacion: [
      'Se finaliza la gestión una vez registrada y comunicada la decisión correspondiente.',
      [Validators.required, Validators.pattern(/\S/)],
    ],
  });

  readonly titulo = 'Bandeja de Objeciones';
  readonly descripcion = 'Consulta y filtra las objeciones radicadas a comparendos de la Ley 1801.';
  readonly puedeIniciarGestion = computed(() => this.permisos.tiene('objecion_iniciar_gestion'));
  readonly puedeRegistrarAnalisis = computed(() =>
    this.permisos.tiene('objecion_registrar_analisis'),
  );
  readonly puedeRegistrarDecision = computed(() =>
    this.permisos.tiene('objecion_registrar_decision'),
  );
  readonly puedeCerrarGestion = computed(() => this.permisos.tiene('objecion_cerrar'));
  readonly mostrarBotonIniciarGestion = computed(() => {
    const detalle = this.detalle();
    return detalle !== null && this.puedeIniciarGestion() && this.estaRadicada(detalle);
  });
  readonly mostrarBotonRegistrarAnalisis = computed(() => {
    const detalle = this.detalle();
    return (
      detalle !== null &&
      this.puedeRegistrarAnalisis() &&
      this.estaEnGestion(detalle) &&
      !this.estaDecidida(detalle)
    );
  });
  readonly mostrarBotonRegistrarDecision = computed(() => {
    const detalle = this.detalle();
    return (
      detalle !== null &&
      this.puedeRegistrarDecision() &&
      this.estaPendienteDecision(detalle) &&
      !this.estaDecidida(detalle)
    );
  });
  readonly mostrarBotonCerrarGestion = computed(() => {
    const detalle = this.detalle();
    return (
      detalle !== null &&
      this.puedeCerrarGestion() &&
      this.estaEnEstadoDecidido(detalle) &&
      !this.estaCerrada(detalle)
    );
  });
  readonly acciones = computed<AccionTabla<ObjecionBandeja>[]>(() =>
    this.permisos.tiene('objecion_ver_detalle')
      ? [
          {
            id: 'ver',
            icono: 'eye',
            etiqueta: 'Ver detalle de la objeción',
            variante: 'primario',
            deshabilitado: () => this.cargandoDetalle(),
          },
        ]
      : [],
  );
  readonly columnas: ColumnaTabla[] = [
    {
      label: 'Comparendo',
      campo: 'idcomparendo',
      width: '10%',
      filtroInputmode: 'numeric',
    },
    { label: 'Radicado ORFEO', campo: 'numero_radicado_orfeo', width: '14%' },
    { label: 'Expediente', campo: 'expediente', width: '14%' },
    { label: 'Fecha objeción', campo: 'fechaobjecion', width: '13%', activateFilter: false },
    {
      label: 'Identificación',
      campo: 'identificacioninfractor',
      width: '12%',
      filtroInputmode: 'numeric',
    },
    { label: 'Nombre', campo: 'nombreinfractor', width: '12%', activateFilter: false },
    { label: 'Apellido', campo: 'apellidoinfractor', width: '12%', activateFilter: false },
    { label: 'Estado', campo: 'estado_nombre', width: '13%' },
  ];

  private readonly datosPagina = signal<ObjecionBandeja[]>([]);
  private readonly totalServidor = signal(0);
  private readonly filtrosLocales = signal<Record<string, string>>({});
  readonly filas = computed(() => this.filtrarFilas(this.datosPagina(), this.filtrosLocales()));
  readonly total = computed(() =>
    this.hayFiltrosLocales() ? this.filas().length : this.totalServidor(),
  );
  readonly page = signal(1);
  readonly pageSize = signal(15);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly detalleAbierto = signal(false);
  readonly detalle = signal<ObjecionDetalle | null>(null);
  readonly cargandoDetalle = signal(false);
  readonly errorDetalle = signal('');
  readonly objecionActualId = signal<number | null>(null);
  readonly formularioGestionAbierto = signal(false);
  readonly iniciandoGestion = signal(false);
  readonly gestionIniciada = signal(false);
  readonly datosGestion = signal<IniciarGestionDatos | null>(null);
  readonly errorGestion = signal('');
  readonly mensajeGestion = signal('');
  readonly analisisEnviado = signal(false);
  readonly guardandoAnalisis = signal(false);
  readonly formularioDecisionAbierto = signal(false);
  readonly decisionEnviada = signal(false);
  readonly guardandoDecision = signal(false);
  readonly errorDecision = signal('');
  readonly mensajeDecision = signal('');
  readonly formularioCierreAbierto = signal(false);
  readonly cierreEnviado = signal(false);
  readonly cerrandoGestion = signal(false);
  readonly errorCierre = signal('');
  readonly mensajeCierre = signal('');

  ngOnInit(): void {
    this.cargar();
  }

  onFiltersChange(evento: {
    filter: Record<string, string>;
    page: number;
    pageSize: number;
  }): void {
    const filtrosNuevos = Object.fromEntries(
      Object.entries(evento.filter).filter(([, valor]) => valor.trim() !== ''),
    );
    const filtrosCambiaron = !this.mismosFiltros(this.filtrosLocales(), filtrosNuevos);
    const paginacionCambio = evento.page !== this.page() || evento.pageSize !== this.pageSize();

    this.filtrosLocales.set(filtrosNuevos);
    this.pageSize.set(evento.pageSize);
    if (filtrosCambiaron) {
      this.page.set(1);
      return;
    }

    if (paginacionCambio) {
      this.page.set(evento.page);
      this.cargar();
    }
  }

  textoImponerMedida(valor: ObjecionDetalle['imponermedida']): string {
    const valorNormalizado = typeof valor === 'string' ? valor.trim().toLowerCase() : valor;
    if (
      valorNormalizado === true ||
      valorNormalizado === 1 ||
      valorNormalizado === '1' ||
      valorNormalizado === 'true'
    ) {
      return 'Sí';
    }
    if (
      valorNormalizado === false ||
      valorNormalizado === 0 ||
      valorNormalizado === '0' ||
      valorNormalizado === 'false'
    ) {
      return 'No';
    }
    return 'Sin información';
  }

  formatearFechaRadicacion(fecha: string): string {
    const valor = fecha.trim();
    const coincidencia = valor.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
    return coincidencia ? `${coincidencia[1]} ${coincidencia[2]}` : valor;
  }

  ordenarHistorial(historial: ObjecionHistorialEstado[]): ObjecionHistorialEstado[] {
    return historial
      .map((evento, indice) => ({ evento, indice, fecha: Date.parse(evento.created_at) }))
      .sort((a, b) => {
        const fechaA = Number.isNaN(a.fecha) ? Number.POSITIVE_INFINITY : a.fecha;
        const fechaB = Number.isNaN(b.fecha) ? Number.POSITIVE_INFINITY : b.fecha;
        return fechaA - fechaB || a.indice - b.indice;
      })
      .map(({ evento }) => evento);
  }

  iconoEstadoHistorial(evento: ObjecionHistorialEstado): string {
    const codigo = evento.estado_nuevo?.codigo;
    switch (codigo) {
      case 'objecion_radicada':
        return 'bi-file-earmark-plus';
      case 'objecion_en_gestion':
        return 'bi-gear';
      case 'objecion_pendiente_decision':
        return 'bi-hourglass-split';
      case 'objecion_decidida':
        return 'bi-check-circle';
      case 'objecion_finalizada':
        return 'bi-flag';
      default:
        return 'bi-journal-text';
    }
  }

  onAccion(evento: AccionTablaEvento<ObjecionBandeja>): void {
    if (evento.id === 'ver' && this.permisos.tiene('objecion_ver_detalle')) {
      this.objecionActualId.set(evento.fila.id);
      this.formularioGestionAbierto.set(false);
      this.formularioDecisionAbierto.set(false);
      this.formularioCierreAbierto.set(false);
      this.mensajeGestion.set('');
      this.mensajeDecision.set('');
      this.mensajeCierre.set('');
      this.abrirDetalle(evento.fila.id);
    }
  }

  abrirFormularioCierre(): void {
    const detalle = this.detalle();
    if (
      !this.puedeCerrarGestion() ||
      this.objecionActualId() === null ||
      !detalle ||
      !this.estaEnEstadoDecidido(detalle) ||
      this.estaCerrada(detalle)
    ) {
      return;
    }

    this.formularioCierre.reset({
      observacion:
        'Se finaliza la gestión una vez registrada y comunicada la decisión correspondiente.',
    });
    this.cierreEnviado.set(false);
    this.errorCierre.set('');
    this.mensajeCierre.set('');
    this.formularioGestionAbierto.set(false);
    this.formularioDecisionAbierto.set(false);
    this.formularioCierreAbierto.set(true);
  }

  registrarCierre(): void {
    if (!this.mostrarBotonCerrarGestion()) {
      return;
    }

    this.cierreEnviado.set(true);
    if (this.formularioCierre.invalid) {
      this.formularioCierre.markAllAsTouched();
      return;
    }

    const id = this.objecionActualId();
    if (id === null) {
      return;
    }

    const observacion = this.formularioCierre.controls.observacion.value.trim();
    const solicitudId = ++this.solicitudCierreId;
    this.cerrandoGestion.set(true);
    this.errorCierre.set('');

    this.bandejaService.cerrarGestion(id, observacion).subscribe({
      next: (respuesta) => {
        if (solicitudId !== this.solicitudCierreId) {
          return;
        }
        this.cerrandoGestion.set(false);
        if (!respuesta?.success || !respuesta.data) {
          this.errorCierre.set(respuesta?.msg || 'No fue posible cerrar la gestión.');
          return;
        }

        this.actualizarEstadoCierre(respuesta.data);
        this.mensajeCierre.set(
          respuesta.msg || 'La gestión de la objeción fue cerrada correctamente.',
        );
        this.formularioCierreAbierto.set(false);
        this.refrescarDetalle();
      },
      error: (error: unknown) => {
        if (solicitudId !== this.solicitudCierreId) {
          return;
        }
        this.cerrandoGestion.set(false);
        this.errorCierre.set(
          this.mensajeError(error, 'No fue posible cerrar la gestión. Intente nuevamente.'),
        );
      },
    });
  }

  abrirFormularioDecision(): void {
    const detalle = this.detalle();
    if (
      !this.puedeRegistrarDecision() ||
      this.objecionActualId() === null ||
      !detalle ||
      !this.estaPendienteDecision(detalle) ||
      this.estaDecidida(detalle)
    ) {
      return;
    }

    this.formularioDecision.reset({
      decision: '',
      imponermedida: '0',
      conciliacion: '',
      recursoapelacion: '',
    });
    this.decisionEnviada.set(false);
    this.errorDecision.set('');
    this.mensajeDecision.set('');
    this.formularioGestionAbierto.set(false);
    this.formularioDecisionAbierto.set(true);
  }

  registrarDecision(): void {
    const detalle = this.detalle();
    if (
      !this.puedeRegistrarDecision() ||
      !detalle ||
      !this.estaPendienteDecision(detalle) ||
      this.estaDecidida(detalle)
    ) {
      return;
    }

    this.decisionEnviada.set(true);
    if (this.formularioDecision.invalid) {
      this.formularioDecision.markAllAsTouched();
      return;
    }

    const id = this.objecionActualId();
    if (id === null) {
      return;
    }

    const valores = this.formularioDecision.getRawValue();
    const payload: RegistrarDecisionPayload = {
      decision: valores.decision.trim(),
      imponermedida: Number(valores.imponermedida),
      conciliacion: valores.conciliacion.trim() || null,
      recursoapelacion: valores.recursoapelacion.trim() || null,
    };
    const solicitudId = ++this.solicitudDecisionId;
    this.guardandoDecision.set(true);
    this.errorDecision.set('');

    this.bandejaService.registrarDecision(id, payload).subscribe({
      next: (respuesta) => {
        if (solicitudId !== this.solicitudDecisionId) {
          return;
        }
        this.guardandoDecision.set(false);
        if (!respuesta?.success || !respuesta.data) {
          this.errorDecision.set(respuesta?.msg || 'No fue posible registrar la decisión.');
          return;
        }

        this.actualizarEstadoDecision(respuesta.data, payload);
        this.mensajeDecision.set(
          respuesta.msg || 'La decisión de la objeción fue registrada correctamente.',
        );
        this.formularioDecisionAbierto.set(false);
        this.formularioDecision.reset({
          decision: '',
          imponermedida: '0',
          conciliacion: '',
          recursoapelacion: '',
        });
        this.refrescarDetalle();
      },
      error: (error: unknown) => {
        if (solicitudId !== this.solicitudDecisionId) {
          return;
        }
        this.guardandoDecision.set(false);
        this.errorDecision.set(
          this.mensajeError(error, 'No fue posible registrar la decisión. Intente nuevamente.'),
        );
      },
    });
  }

  abrirFormularioGestion(): void {
    const detalle = this.detalle();
    const id = this.objecionActualId();
    if (!detalle || id === null) {
      return;
    }

    const yaIniciada = this.estaEnGestion(detalle);
    if (this.estaDecidida(detalle) || this.estaCerrada(detalle)) {
      return;
    }
    if (
      yaIniciada
        ? !this.puedeRegistrarAnalisis()
        : !this.puedeIniciarGestion() || !this.estaRadicada(detalle)
    ) {
      return;
    }

    this.formularioAnalisis.reset({ analisis: '' });
    this.analisisEnviado.set(false);
    this.errorGestion.set('');
    this.mensajeGestion.set('');
    this.datosGestion.set(null);
    this.formularioGestionAbierto.set(true);
    this.gestionIniciada.set(yaIniciada);
    if (!yaIniciada) {
      this.iniciarGestion(id);
    }
  }

  volverAlDetalle(): void {
    if (
      this.iniciandoGestion() ||
      this.guardandoAnalisis() ||
      this.guardandoDecision() ||
      this.cerrandoGestion()
    ) {
      return;
    }
    this.solicitudGestionId++;
    this.solicitudDecisionId++;
    this.solicitudCierreId++;
    this.formularioGestionAbierto.set(false);
    this.formularioDecisionAbierto.set(false);
    this.formularioCierreAbierto.set(false);
    this.decisionEnviada.set(false);
    this.cierreEnviado.set(false);
    this.errorGestion.set('');
    this.errorDecision.set('');
    this.errorCierre.set('');
  }

  reintentarInicioGestion(): void {
    const id = this.objecionActualId();
    if (id !== null && this.puedeIniciarGestion()) {
      this.iniciarGestion(id);
    }
  }

  registrarAnalisis(): void {
    const detalle = this.detalle();
    if (
      !this.puedeRegistrarAnalisis() ||
      !this.gestionIniciada() ||
      !detalle ||
      !this.estaEnGestion(detalle) ||
      this.estaDecidida(detalle)
    ) {
      return;
    }

    this.analisisEnviado.set(true);
    if (this.formularioAnalisis.invalid) {
      this.formularioAnalisis.markAllAsTouched();
      return;
    }

    const id = this.objecionActualId();
    if (id === null) {
      return;
    }

    const solicitudId = ++this.solicitudAnalisisId;
    const analisis = this.formularioAnalisis.controls.analisis.value.trim();
    this.guardandoAnalisis.set(true);
    this.errorGestion.set('');

    this.bandejaService.registrarAnalisis(id, analisis).subscribe({
      next: (respuesta) => {
        if (solicitudId !== this.solicitudAnalisisId) {
          return;
        }
        this.guardandoAnalisis.set(false);
        if (!respuesta?.success) {
          this.errorGestion.set(respuesta?.msg || 'No fue posible registrar el análisis.');
          return;
        }
        this.mensajeGestion.set(respuesta.msg || 'El análisis se registró correctamente.');
        this.formularioGestionAbierto.set(false);
        this.formularioAnalisis.reset({ analisis: '' });
        this.refrescarDetalle();
      },
      error: (error: unknown) => {
        if (solicitudId !== this.solicitudAnalisisId) {
          return;
        }
        this.guardandoAnalisis.set(false);
        this.errorGestion.set(
          this.mensajeError(error, 'No fue posible registrar el análisis. Intente nuevamente.'),
        );
      },
    });
  }

  cerrarDetalle(): void {
    if (
      this.iniciandoGestion() ||
      this.guardandoAnalisis() ||
      this.guardandoDecision() ||
      this.cerrandoGestion()
    ) {
      return;
    }
    this.solicitudDetalleId++;
    this.solicitudGestionId++;
    this.solicitudAnalisisId++;
    this.solicitudDecisionId++;
    this.solicitudCierreId++;
    this.detalleAbierto.set(false);
    this.formularioGestionAbierto.set(false);
    this.formularioDecisionAbierto.set(false);
    this.formularioCierreAbierto.set(false);
    this.detalle.set(null);
    this.objecionActualId.set(null);
    this.cargandoDetalle.set(false);
    this.cierreEnviado.set(false);
    this.errorDetalle.set('');
    this.gestionIniciada.set(false);
    this.datosGestion.set(null);
    this.errorGestion.set('');
    this.mensajeGestion.set('');
    this.errorDecision.set('');
    this.mensajeDecision.set('');
    this.errorCierre.set('');
    this.mensajeCierre.set('');
  }

  private abrirDetalle(id: number): void {
    this.detalleAbierto.set(true);
    this.cargarDetalle(id, true);
  }

  private refrescarDetalle(): void {
    const id = this.objecionActualId();
    if (id !== null) {
      this.cargarDetalle(id, false);
    }
  }

  private cargarDetalle(id: number, limpiar: boolean): void {
    const solicitudId = ++this.solicitudDetalleId;
    if (limpiar) {
      this.detalle.set(null);
    }
    this.cargandoDetalle.set(true);
    this.errorDetalle.set('');

    this.bandejaService.obtenerDetalle(id).subscribe({
      next: (respuesta) => {
        if (solicitudId !== this.solicitudDetalleId) {
          return;
        }
        this.cargandoDetalle.set(false);
        if (!respuesta?.success || !respuesta.data) {
          this.errorDetalle.set(
            'El servicio devolvió una respuesta inválida al consultar el detalle.',
          );
          return;
        }
        this.detalle.set(respuesta.data);
        this.gestionIniciada.set(this.estaEnGestion(respuesta.data));
        this.datosPagina.update((filas) =>
          filas.map((fila) =>
            fila.id === id
              ? {
                  ...fila,
                  idestado: respuesta.data.idestado,
                  estado_codigo: respuesta.data.estado?.codigo ?? fila.estado_codigo,
                  estado_nombre: respuesta.data.estado?.nombre ?? fila.estado_nombre,
                  estado_tipo: respuesta.data.estado?.tipo ?? fila.estado_tipo,
                  fecha_inicio_gestion:
                    respuesta.data.fecha_inicio_gestion ?? fila.fecha_inicio_gestion,
                  fecha_cierre_gestion:
                    respuesta.data.fecha_cierre_gestion ?? fila.fecha_cierre_gestion,
                }
              : fila,
          ),
        );
      },
      error: (error: unknown) => {
        if (solicitudId !== this.solicitudDetalleId) {
          return;
        }
        this.cargandoDetalle.set(false);
        this.errorDetalle.set(
          this.mensajeError(error, 'No fue posible consultar el detalle de la objeción.'),
        );
      },
    });
  }

  private iniciarGestion(id: number): void {
    const detalle = this.detalle();
    if (!this.puedeIniciarGestion() || !detalle || !this.estaRadicada(detalle)) {
      return;
    }

    const solicitudId = ++this.solicitudGestionId;
    this.iniciandoGestion.set(true);
    this.errorGestion.set('');

    this.bandejaService.iniciarGestion(id).subscribe({
      next: (respuesta) => {
        if (solicitudId !== this.solicitudGestionId) {
          return;
        }
        this.iniciandoGestion.set(false);
        if (!respuesta?.success || !respuesta.data) {
          this.errorGestion.set(respuesta?.msg || 'No fue posible iniciar la gestión.');
          return;
        }

        this.gestionIniciada.set(true);
        this.datosGestion.set(respuesta.data);
        this.actualizarEstadoGestion(respuesta.data);
        this.refrescarDetalle();
      },
      error: (error: unknown) => {
        if (solicitudId !== this.solicitudGestionId) {
          return;
        }
        this.iniciandoGestion.set(false);
        this.errorGestion.set(
          this.mensajeError(error, 'No fue posible iniciar la gestión. Intente nuevamente.'),
        );
      },
    });
  }

  private actualizarEstadoGestion(datos: IniciarGestionDatos): void {
    const detalle = this.detalle();
    if (detalle) {
      this.detalle.set({
        ...detalle,
        fecha_inicio_gestion: datos.fecha_inicio_gestion,
        estado: {
          codigo: datos.estado,
          nombre: datos.estado_nombre,
          descripcion: detalle.estado?.descripcion ?? null,
          tipo: detalle.estado?.tipo ?? null,
        },
      });
    }
    this.datosPagina.update((filas) =>
      filas.map((fila) =>
        fila.id === datos.idObjecion
          ? {
              ...fila,
              estado_codigo: datos.estado,
              estado_nombre: datos.estado_nombre,
              fecha_inicio_gestion: datos.fecha_inicio_gestion,
            }
          : fila,
      ),
    );
  }

  private estaEnGestion(detalle: ObjecionDetalle): boolean {
    const nombreEstado = detalle.estado?.nombre.trim().toLocaleLowerCase('es');
    return detalle.estado?.codigo === 'objecion_en_gestion' || nombreEstado === 'en gestión';
  }

  private estaPendienteDecision(detalle: ObjecionDetalle): boolean {
    const nombreEstado = detalle.estado?.nombre.trim().toLocaleLowerCase('es');
    return (
      detalle.estado?.codigo === 'objecion_pendiente_decision' ||
      nombreEstado === 'pendiente de decisión' ||
      nombreEstado === 'pendiente de decision' ||
      nombreEstado === 'objeción pendiente de decisión' ||
      nombreEstado === 'objecion pendiente de decision'
    );
  }

  private estaRadicada(detalle: ObjecionDetalle): boolean {
    const nombreEstado = detalle.estado?.nombre.trim().toLocaleLowerCase('es');
    return (
      detalle.estado?.codigo === 'objecion_radicada' ||
      nombreEstado === 'radicada' ||
      nombreEstado === 'objeción radicada'
    );
  }

  private estaDecidida(detalle: ObjecionDetalle): boolean {
    const nombreEstado = detalle.estado?.nombre.trim().toLocaleLowerCase('es');
    return (
      Boolean(detalle.decision?.trim()) ||
      nombreEstado === 'decidida' ||
      nombreEstado === 'objeción decidida' ||
      detalle.estado?.codigo === 'objecion_decidida'
    );
  }

  private estaEnEstadoDecidido(detalle: ObjecionDetalle): boolean {
    const nombreEstado = detalle.estado?.nombre.trim().toLocaleLowerCase('es');
    return (
      detalle.estado?.codigo === 'objecion_decidida' ||
      nombreEstado === 'decidida' ||
      nombreEstado === 'objeción decidida' ||
      nombreEstado === 'objecion decidida'
    );
  }

  private estaCerrada(detalle: ObjecionDetalle): boolean {
    const nombreEstado = detalle.estado?.nombre.trim().toLocaleLowerCase('es');
    return (
      Boolean(detalle.fecha_cierre_gestion?.trim()) ||
      nombreEstado === 'objeción finalizada' ||
      nombreEstado === 'objecion finalizada' ||
      nombreEstado === 'finalizada' ||
      detalle.estado?.codigo === 'objecion_finalizada'
    );
  }

  private actualizarEstadoDecision(
    datos: RegistrarDecisionDatos,
    payload: RegistrarDecisionPayload,
  ): void {
    const detalle = this.detalle();
    if (detalle) {
      this.detalle.set({
        ...detalle,
        idestado: datos.idestado,
        decision: datos.decision,
        imponermedida: payload.imponermedida,
        conciliacion: payload.conciliacion,
        recursoapelacion: payload.recursoapelacion,
        estado: {
          codigo: 'objecion_decidida',
          nombre: datos.estado,
          descripcion: detalle.estado?.descripcion ?? null,
          tipo: detalle.estado?.tipo ?? null,
        },
      });
    }
    this.datosPagina.update((filas) =>
      filas.map((fila) =>
        fila.id === datos.id
          ? {
              ...fila,
              idestado: datos.idestado,
              estado_nombre: datos.estado,
            }
          : fila,
      ),
    );
  }

  private actualizarEstadoCierre(datos: CerrarGestionDatos): void {
    const detalle = this.detalle();
    if (detalle) {
      this.detalle.set({
        ...detalle,
        idestado: datos.idestado,
        fecha_cierre_gestion: datos.fecha_cierre_gestion,
        estado: {
          codigo: 'objecion_finalizada',
          nombre: datos.estado,
          descripcion: detalle.estado?.descripcion ?? null,
          tipo: detalle.estado?.tipo ?? null,
        },
      });
    }
    this.datosPagina.update((filas) =>
      filas.map((fila) =>
        fila.id === datos.id
          ? {
              ...fila,
              idestado: datos.idestado,
              estado_nombre: datos.estado,
              fecha_cierre_gestion: datos.fecha_cierre_gestion,
            }
          : fila,
      ),
    );
  }

  private cargar(): void {
    const solicitudId = ++this.solicitudId;
    const consulta: BandejaObjecionesConsulta = {
      currentPage: this.page(),
      numPerPage: this.pageSize(),
    };

    this.cargando.set(true);
    this.error.set('');

    this.bandejaService.listar(consulta).subscribe({
      next: (respuesta) => {
        if (solicitudId !== this.solicitudId) {
          return;
        }
        this.cargando.set(false);

        if (!respuesta?.success || !Array.isArray(respuesta.data)) {
          this.datosPagina.set([]);
          this.totalServidor.set(0);
          this.error.set(
            'El servicio devolvió una respuesta inválida al consultar las objeciones.',
          );
          return;
        }

        this.datosPagina.set(respuesta.data);
        this.totalServidor.set(respuesta.totalItems);
        this.page.set(respuesta.currentPage);
        this.pageSize.set(respuesta.numPerPage);
      },
      error: (error: unknown) => {
        if (solicitudId !== this.solicitudId) {
          return;
        }
        this.cargando.set(false);
        this.datosPagina.set([]);
        this.totalServidor.set(0);
        this.error.set(this.mensajeError(error));
      },
    });
  }

  private filtrarFilas(
    filas: ObjecionBandeja[],
    filtros: Record<string, string>,
  ): ObjecionBandeja[] {
    const filtrosActivos = Object.entries(filtros).filter(([, valor]) => valor.trim() !== '');
    if (filtrosActivos.length === 0) {
      return filas;
    }

    return filas.filter((fila) =>
      filtrosActivos.every(([campo, valor]) => {
        const valorFila = fila[campo as keyof ObjecionBandeja];
        return String(valorFila ?? '')
          .toLocaleLowerCase('es')
          .includes(valor.trim().toLocaleLowerCase('es'));
      }),
    );
  }

  private hayFiltrosLocales(): boolean {
    return Object.values(this.filtrosLocales()).some((valor) => valor.trim() !== '');
  }

  private mismosFiltros(
    anteriores: Record<string, string>,
    nuevos: Record<string, string>,
  ): boolean {
    const claves = Object.keys(anteriores);
    return (
      claves.length === Object.keys(nuevos).length &&
      claves.every((clave) => anteriores[clave] === nuevos[clave])
    );
  }

  private mensajeError(
    error: unknown,
    predeterminado = 'No fue posible consultar la bandeja de objeciones. Intente nuevamente.',
  ): string {
    if (error instanceof HttpErrorResponse) {
      const cuerpo: unknown = error.error;
      if (typeof cuerpo === 'object' && cuerpo !== null) {
        const datos = cuerpo as { message?: unknown; msg?: unknown };
        if (typeof datos.message === 'string') {
          return datos.message;
        }
        if (typeof datos.msg === 'string') {
          return datos.msg;
        }
      }
      if (error.status === 401 || error.status === 403) {
        return 'Usted no tiene permiso para realizar esta acción.';
      }
    }
    return predeterminado;
  }
}
