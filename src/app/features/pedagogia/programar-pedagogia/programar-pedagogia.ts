import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { diagnostico } from '../../../core/diagnostico';
import { ResponseI } from '../../../core/interfaces/response.interface';
import {
  CapacitadorPedagogia,
  CatalogoPedagogia,
  CrearProgramacionPedagogiaPayload,
  FechaPedagogia,
  PedagogiaService,
} from '../../../core/services/pedagogia.service';
import { Button } from '../../../shared/components/button/button';
import { Etiqueta } from '../../../shared/components/etiqueta/etiqueta';
import { PageHeader } from '../../../shared/components/header/header';
import { InputText } from '../../../shared/components/input-text/input-text';
import { ModalMensajeComponent } from '../../../shared/components/modal-mensaje/modal-mensaje';
import { Select } from '../../../shared/components/select/select';
import { Textarea } from '../../../shared/components/textarea/textarea';

type Registro = Record<string, unknown>;

@Component({
  selector: 'app-programar-pedagogia',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    Etiqueta,
    InputText,
    ModalMensajeComponent,
    PageHeader,
    Select,
    Textarea,
  ],
  templateUrl: './programar-pedagogia.html',
})
export class ProgramarPedagogia implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly pedagogiaService = inject(PedagogiaService);

  readonly formulario = this.formBuilder.group({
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

  readonly duraciones = [20, 40, 60, 80, 100];
  readonly opcionesDuracion = this.duraciones.map(String);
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
  readonly modalidades = [
    { value: 'presencial', label: 'Presencial' },
    { value: 'virtual', label: 'Virtual' },
  ];
  readonly cargandoInicial = signal(false);
  readonly guardando = signal(false);
  readonly formularioEnviado = signal(false);
  readonly errorInicial = signal('');
  readonly resultado = signal<{ tipo: 'exito' | 'error'; mensaje: string } | null>(null);

  ngOnInit(): void {
    this.cargarDatosIniciales();
  }

  consultarHorarios(): void {
    const duracion = Number(this.formulario.controls.duracion.value);
    const fecha = this.formulario.controls.fecha.value;
    this.formulario.controls.hora.setValue('');
    this.horasDisponibles.set([]);

    if (!fecha || !this.duraciones.includes(duracion)) {
      return;
    }

    const ultimaHoraInicio = 20 * 60 - duracion;
    const horas: string[] = [];
    for (let minuto = 8 * 60; minuto <= ultimaHoraInicio; minuto += 10) {
      const horasDelDia = Math.floor(minuto / 60)
        .toString()
        .padStart(2, '0');
      const minutos = (minuto % 60).toString().padStart(2, '0');
      horas.push(`${horasDelDia}:${minutos}`);
    }
    this.horasDisponibles.set(horas);
  }

  actualizarDuracion(valor: string): void {
    this.formulario.controls.duracion.setValue(valor);
    this.consultarHorarios();
  }

  actualizarFecha(valor: string): void {
    this.formulario.controls.fecha.setValue(valor);
    this.consultarHorarios();
  }

  actualizarHora(valor: string): void {
    this.formulario.controls.hora.setValue(valor);
  }

  actualizarPedagogia(valor: string): void {
    this.formulario.controls.pedagogiaId.setValue(valor);
  }

  actualizarCupo(valor: string): void {
    const cupo = valor.trim() === '' ? null : Number(valor);
    this.formulario.controls.cupo.setValue(cupo !== null && Number.isFinite(cupo) ? cupo : null);
  }

  actualizarCapacitador(valor: string): void {
    this.formulario.controls.capacitadorId.setValue(valor);
    this.actualizarLugar();
  }

  actualizarModalidad(valor: string): void {
    this.formulario.controls.modalidad.setValue(valor);
    this.actualizarLugar();
  }

  actualizarLugarTexto(valor: string): void {
    this.formulario.controls.lugar.setValue(valor);
  }

  actualizarObservaciones(valor: string): void {
    this.formulario.controls.observaciones.setValue(valor);
  }

  actualizarLugar(): void {
    const modalidad = this.formulario.controls.modalidad.value;
    if (modalidad !== 'presencial') {
      this.formulario.controls.lugar.setValue('');
      return;
    }

    const capacitador = this.capacitadores().find(
      (item) => String(item.id) === this.formulario.controls.capacitadorId.value,
    );
    this.formulario.controls.lugar.setValue(capacitador?.direccion ?? '');
  }

  cerrarResultado(): void {
    this.resultado.set(null);
  }

  guardar(): void {
    if (this.guardando()) {
      return;
    }

    this.formularioEnviado.set(true);
    this.resultado.set(null);
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const valores = this.formulario.getRawValue();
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
      !pedagogia ||
      !responsable ||
      cupo === null ||
      !this.duraciones.includes(duracion) ||
      !fechaInicialISO ||
      !modalidad
    ) {
      this.resultado.set({
        tipo: 'error',
        mensaje: 'Revise los datos de pedagogía, capacitador, fecha, hora y cupo.',
      });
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

    this.guardando.set(true);
    this.pedagogiaService.guardarProgramacionPedagogia(payload).subscribe({
      next: (respuesta) => {
        this.guardando.set(false);
        if (respuesta.success === false) {
          this.resultado.set({
            tipo: 'error',
            mensaje: respuesta.msg ?? respuesta.message ?? 'No se pudo crear la programación.',
          });
          return;
        }
        this.resultado.set({
          tipo: 'exito',
          mensaje: respuesta.msg ?? respuesta.message ?? 'Programación creada correctamente.',
        });
        this.formulario.reset();
        this.horasDisponibles.set([]);
        this.formularioEnviado.set(false);
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al crear programación de pedagogía', error);
        this.guardando.set(false);
        const httpError = error instanceof HttpErrorResponse ? error : null;
        const cuerpo = this.aRegistro(httpError?.error);
        this.resultado.set({
          tipo: 'error',
          mensaje:
            this.textoError(cuerpo?.['message']) ??
            this.textoError(cuerpo?.['msg']) ??
            'No fue posible crear la programación. Intente nuevamente.',
        });
      },
    });
  }

  private cargarDatosIniciales(): void {
    this.cargandoInicial.set(true);
    this.errorInicial.set('');
    this.pedagogiaService.datosInicialesProgramacionPedagogia().subscribe({
      next: (respuesta) => {
        this.cargandoInicial.set(false);
        if (respuesta.success === false) {
          this.errorInicial.set(
            respuesta.msg ?? respuesta.message ?? 'No fue posible cargar el formulario.',
          );
          return;
        }
        const resultado = this.extraerDatosIniciales(respuesta.data);
        if (resultado.error) {
          this.errorInicial.set(resultado.error);
          return;
        }
        this.capacitadores.set(resultado.capacitadores);
        this.pedagogias.set(resultado.pedagogias);
        this.fechas.set(resultado.fechas);
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al cargar los datos de programación de pedagogía', error);
        this.cargandoInicial.set(false);
        const httpError = error instanceof HttpErrorResponse ? error : null;
        const cuerpo = this.aRegistro(httpError?.error);
        this.errorInicial.set(
          this.textoError(cuerpo?.['message']) ??
            this.textoError(cuerpo?.['msg']) ??
            (httpError?.status === 401
              ? 'No tiene permiso para programar pedagogías.'
              : 'No fue posible cargar los datos para programar la pedagogía.'),
        );
      },
    });
  }

  private extraerDatosIniciales(data: unknown): {
    capacitadores: CapacitadorPedagogia[];
    pedagogias: CatalogoPedagogia[];
    fechas: FechaPedagogia[];
    error: string | null;
  } {
    const registro = this.aRegistro(data);
    if (!registro) {
      return this.datosInicialesInvalidos('El servicio devolvió datos iniciales inesperados.');
    }

    const capacitadores = this.extraerCapacitadores(registro['capacitadores']);
    const pedagogias = this.extraerPedagogias(registro['pedagogias']);
    const fechas = this.extraerFechas(registro['fechas']);
    if (!capacitadores || !pedagogias || !fechas) {
      return this.datosInicialesInvalidos(
        'El servicio devolvió catálogos de programación inválidos.',
      );
    }
    return { capacitadores, pedagogias, fechas, error: null };
  }

  private extraerCapacitadores(value: unknown): CapacitadorPedagogia[] | null {
    if (!Array.isArray(value)) {
      return null;
    }
    const resultado: CapacitadorPedagogia[] = [];
    for (const item of value) {
      const registro = this.aRegistro(item);
      const id = this.idNumerico(registro?.['id']);
      const nombre = this.textoError(registro?.['nombre']);
      if (id === null || nombre === null) {
        return null;
      }
      const direccion = this.textoError(registro?.['direccion']);
      resultado.push({ id, nombre, ...(direccion ? { direccion } : {}) });
    }
    return resultado;
  }

  private extraerPedagogias(value: unknown): CatalogoPedagogia[] | null {
    if (!Array.isArray(value)) {
      return null;
    }
    const resultado: CatalogoPedagogia[] = [];
    for (const item of value) {
      const registro = this.aRegistro(item);
      const id = this.idNumerico(registro?.['id']);
      const nombre = this.textoError(registro?.['nombre']);
      if (id === null || nombre === null) {
        return null;
      }
      resultado.push({
        id,
        nombre,
        tipo: this.textoError(registro?.['tipo']) ?? '',
        descripcion: this.textoError(registro?.['descripcion']) ?? '',
      });
    }
    return resultado;
  }

  private extraerFechas(value: unknown): FechaPedagogia[] | null {
    if (!Array.isArray(value)) {
      return null;
    }
    const resultado: FechaPedagogia[] = [];
    for (const item of value) {
      const registro = this.aRegistro(item);
      const fecha = this.textoError(registro?.['fecha']);
      if (fecha === null || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return null;
      }
      resultado.push({ fecha });
    }
    return resultado;
  }

  private fechaHoraISO(fecha: string, hora: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) {
      return null;
    }

    const fechaPartes = fecha.split('-').map(Number);
    const horaPartes = hora.split(':').map(Number);
    const [anio, mes, dia] = fechaPartes;
    const [horas, minutos] = horaPartes;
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
      horas < 0 ||
      horas > 23 ||
      minutos < 0 ||
      minutos > 59
    ) {
      return null;
    }
    return `${fecha}T${hora}:00-05:00`;
  }

  private datosInicialesInvalidos(error: string): {
    capacitadores: CapacitadorPedagogia[];
    pedagogias: CatalogoPedagogia[];
    fechas: FechaPedagogia[];
    error: string;
  } {
    return { capacitadores: [], pedagogias: [], fechas: [], error };
  }

  private idNumerico(value: unknown): number | null {
    const id = typeof value === 'number' ? value : Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  private aRegistro(value: unknown): Registro | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Registro) : null;
  }

  private textoError(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value : null;
  }
}
