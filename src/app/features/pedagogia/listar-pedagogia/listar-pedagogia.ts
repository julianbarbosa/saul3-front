import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { diagnostico } from '../../../core/diagnostico';
import { ResponseI } from '../../../core/interfaces/response.interface';
import { PermisosService } from '../../../core/services/permisos.service';
import {
  ComportamientoContrario,
  CrearPedagogiaPayload,
  PedagogiaListado,
  PedagogiaService,
} from '../../../core/services/pedagogia.service';
import { Button } from '../../../shared/components/button/button';
import { Etiqueta } from '../../../shared/components/etiqueta/etiqueta';
import { PageHeader } from '../../../shared/components/header/header';
import { InputText } from '../../../shared/components/input-text/input-text';
import { ModalMensajeComponent } from '../../../shared/components/modal-mensaje/modal-mensaje';
import { Select } from '../../../shared/components/select/select';
import { ColumnaTabla, OpcionFiltro, Table } from '../../../shared/components/table/table';
import { Textarea } from '../../../shared/components/textarea/textarea';

type Registro = Record<string, unknown>;

@Component({
  selector: 'app-listar-pedagogia',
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
  templateUrl: './listar-pedagogia.html',
})
export class ListarPedagogia implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly permisos = inject(PermisosService);
  private readonly pedagogiaService = inject(PedagogiaService);
  private cargaEdicionId = 0;

  readonly formularioEdicion = this.formBuilder.nonNullable.group({
    nombre: ['', Validators.required],
    descripcion: ['', Validators.required],
    tipo: ['', Validators.required],
  });
  readonly tipos = ['Pedagogía', 'Actividad Comunitaria'];
  readonly filas = signal<PedagogiaListado[]>([]);
  readonly pedagogiaEnEdicion = signal<PedagogiaListado | null>(null);
  readonly comportamientos = signal<ComportamientoContrario[]>([]);
  readonly seleccionados = signal<Set<number>>(new Set());
  private readonly filtrosActivos = signal({ descripcion: '' });
  readonly opcionesComportamiento = computed<OpcionFiltro[]>(() => {
    const descripciones = [
      ...new Set(
        this.comportamientos()
          .map((item) => item.descripcion)
          .filter((descripcion) => descripcion.trim() !== ''),
      ),
    ].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    return descripciones.map((descripcion) => ({ label: descripcion, value: descripcion }));
  });
  readonly comportamientosFiltrados = computed(() => {
    const descripcion = this.filtrosActivos().descripcion.trim();
    return this.comportamientos().filter(
      (item) => !descripcion || item.descripcion === descripcion,
    );
  });
  readonly columnas = computed<ColumnaTabla[]>(() => [
    ...(this.puedeEditar()
      ? [{ label: 'Acciones', campo: null, width: '8%', template: this.celdaAcciones() }]
      : []),
    { label: 'Tipo', campo: 'tipo', width: '12%', activateFilter: false },
    { label: 'Nombre', campo: 'nombre', width: '23%', activateFilter: false },
    { label: 'Descripción', campo: 'descripcion', width: '30%', activateFilter: false },
    { label: 'Creada', campo: 'created_at', width: '11%', activateFilter: false },
    { label: 'Actualizada', campo: 'updated_at', width: '11%', activateFilter: false },
  ]);
  readonly columnasComportamientos = computed<ColumnaTabla[]>(() => [
    { label: 'Seleccionar', campo: null, width: '12%', template: this.celdaSeleccion() },
    {
      label: 'Comportamiento contrario',
      campo: 'descripcion',
      width: '88%',
      tipoFiltro: 'seleccion',
      options: this.opcionesComportamiento(),
    },
  ]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly modalEdicionAbierto = signal(false);
  readonly cargandoComportamientos = signal(false);
  readonly comportamientosDisponibles = signal(false);
  readonly guardando = signal(false);
  readonly errorEdicion = signal('');
  readonly formularioEnviado = signal(false);
  readonly resultado = signal<{ tipo: 'exito' | 'error'; mensaje: string } | null>(null);
  readonly totalSeleccionados = computed(() => this.seleccionados().size);
  readonly puedeEditar = computed(() => this.permisos.tiene('pedagogia_editar'));

  private readonly celdaAcciones =
    viewChild<TemplateRef<{ $implicit: PedagogiaListado }>>('celdaAcciones');
  private readonly celdaSeleccion =
    viewChild<TemplateRef<{ $implicit: ComportamientoContrario }>>('celdaSeleccion');

  page = 1;
  pageSize = 10;
  pageComportamientos = 1;
  pageSizeComportamientos = 10;

  ngOnInit(): void {
    this.cargarListado();
  }

  filasPagina(): PedagogiaListado[] {
    const inicio = (this.page - 1) * this.pageSize;
    return [...this.filas()]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .slice(inicio, inicio + this.pageSize);
  }

  filasComportamientosPagina(): ComportamientoContrario[] {
    const inicio = (this.pageComportamientos - 1) * this.pageSizeComportamientos;
    return this.comportamientosFiltrados().slice(inicio, inicio + this.pageSizeComportamientos);
  }

  totalComportamientosFiltrados(): number {
    return this.comportamientosFiltrados().length;
  }

  onPaginacion(evento: { page: number; pageSize: number }): void {
    this.page = evento.page;
    this.pageSize = evento.pageSize;
  }

  onPaginacionComportamientos(evento: {
    filter: Record<string, string>;
    page: number;
    pageSize: number;
  }): void {
    this.filtrosActivos.set({ descripcion: evento.filter['descripcion'] ?? '' });
    this.pageComportamientos = evento.page;
    this.pageSizeComportamientos = evento.pageSize;
  }

  onCambioPaginaComportamientos(pagina: number): void {
    this.pageComportamientos = pagina;
  }

  onCambioTamanoPaginaComportamientos(tamano: number): void {
    this.pageComportamientos = 1;
    this.pageSizeComportamientos = tamano;
  }

  abrirEdicion(pedagogia: PedagogiaListado): void {
    if (!this.puedeEditar() || this.guardando()) {
      return;
    }

    const cargaId = ++this.cargaEdicionId;
    this.pedagogiaEnEdicion.set(null);
    this.modalEdicionAbierto.set(true);
    this.cargandoComportamientos.set(true);
    this.comportamientosDisponibles.set(false);
    this.errorEdicion.set('');
    this.formularioEnviado.set(false);
    this.formularioEdicion.reset();

    forkJoin({
      detalle: this.pedagogiaService.obtenerPedagogiaParaEdicion(pedagogia.id),
      comportamientos: this.pedagogiaService.listarComportamientosContrarios(),
    }).subscribe({
      next: ({ detalle, comportamientos }) => {
        if (cargaId !== this.cargaEdicionId || !this.modalEdicionAbierto()) {
          return;
        }
        this.cargandoComportamientos.set(false);
        const resultadoDetalle = this.extraerDetallePedagogia(detalle, pedagogia.id);
        if (resultadoDetalle.error || !resultadoDetalle.pedagogia) {
          this.errorEdicion.set(
            resultadoDetalle.error ?? 'No fue posible consultar el detalle de la pedagogía.',
          );
          return;
        }
        const resultadoComportamientos = this.extraerComportamientos(comportamientos);
        if (resultadoComportamientos.error) {
          this.errorEdicion.set(resultadoComportamientos.error);
          this.comportamientos.set([]);
          return;
        }
        this.pedagogiaEnEdicion.set(resultadoDetalle.pedagogia);
        this.formularioEdicion.reset({
          nombre: resultadoDetalle.pedagogia.nombre,
          descripcion: resultadoDetalle.pedagogia.descripcion,
          tipo: resultadoDetalle.pedagogia.tipo,
        });
        this.seleccionados.set(new Set(resultadoDetalle.pedagogia.comportamientosIds));
        this.comportamientos.set(resultadoComportamientos.comportamientos);
        this.comportamientosDisponibles.set(true);
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al cargar datos para editar pedagogía', error);
        if (cargaId !== this.cargaEdicionId || !this.modalEdicionAbierto()) {
          return;
        }
        this.cargandoComportamientos.set(false);
        this.errorEdicion.set(
          this.mensajeError(error, 'No fue posible cargar los datos para editar la pedagogía.'),
        );
      },
    });
  }

  cerrarEdicion(): void {
    if (this.guardando()) {
      return;
    }
    this.cargaEdicionId++;
    this.modalEdicionAbierto.set(false);
    this.cargandoComportamientos.set(false);
    this.comportamientosDisponibles.set(false);
    this.errorEdicion.set('');
    this.formularioEnviado.set(false);
    this.formularioEdicion.reset();
    this.pedagogiaEnEdicion.set(null);
  }

  actualizarNombreEdicion(valor: string): void {
    this.formularioEdicion.controls.nombre.setValue(valor);
  }

  actualizarDescripcionEdicion(valor: string): void {
    this.formularioEdicion.controls.descripcion.setValue(valor);
  }

  actualizarTipoEdicion(valor: string): void {
    this.formularioEdicion.controls.tipo.setValue(valor);
  }

  estaSeleccionado(id: number): boolean {
    return this.seleccionados().has(id);
  }

  cambiarSeleccion(comportamiento: ComportamientoContrario, evento: Event): void {
    const input = evento.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    this.seleccionados.update((seleccionados) => {
      const actualizados = new Set(seleccionados);
      if (input.checked) {
        actualizados.add(comportamiento.id);
      } else {
        actualizados.delete(comportamiento.id);
      }
      return actualizados;
    });
  }

  guardarEdicion(): void {
    if (!this.puedeEditar() || this.guardando()) {
      return;
    }
    const pedagogia = this.pedagogiaEnEdicion();
    if (!pedagogia) {
      this.errorEdicion.set('No se encontró la pedagogía que se intenta editar.');
      return;
    }
    this.formularioEnviado.set(true);
    this.errorEdicion.set('');
    if (this.formularioEdicion.invalid || !this.comportamientosDisponibles()) {
      this.formularioEdicion.markAllAsTouched();
      if (!this.comportamientosDisponibles() && !this.errorEdicion()) {
        this.errorEdicion.set('Espere a que se carguen los comportamientos antes de guardar.');
      }
      return;
    }

    const valores = this.formularioEdicion.getRawValue();
    const payload: CrearPedagogiaPayload = {
      tipo: valores.tipo,
      nombre: valores.nombre.trim(),
      descripcion: valores.descripcion.trim(),
      comportamientosIds: [...this.seleccionados()],
    };

    this.guardando.set(true);
    this.pedagogiaService.actualizarPedagogia(pedagogia.id, payload).subscribe({
      next: (respuesta) => {
        this.guardando.set(false);
        if (respuesta.success === false) {
          this.errorEdicion.set(
            respuesta.msg ?? respuesta.message ?? 'No se pudo actualizar la pedagogía.',
          );
          return;
        }
        this.modalEdicionAbierto.set(false);
        this.formularioEdicion.reset();
        this.resultado.set({
          tipo: 'exito',
          mensaje: respuesta.msg ?? respuesta.message ?? 'Pedagogía actualizada correctamente.',
        });
        this.cargarListado();
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al actualizar pedagogía', error);
        this.guardando.set(false);
        this.errorEdicion.set(
          this.mensajeError(error, 'No fue posible actualizar la pedagogía. Intente nuevamente.'),
        );
      },
    });
  }

  cerrarResultado(): void {
    this.resultado.set(null);
  }

  private cargarListado(): void {
    this.cargando.set(true);
    this.error.set('');
    this.pedagogiaService.listarPedagogias().subscribe({
      next: (respuesta) => {
        this.cargando.set(false);
        const resultado = this.extraerPedagogias(respuesta);
        if (resultado.error) {
          this.error.set(resultado.error);
          this.filas.set([]);
          return;
        }
        this.filas.set(resultado.pedagogias);
        this.page = 1;
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al listar pedagogías', error);
        this.cargando.set(false);
        this.filas.set([]);
        this.error.set(this.mensajeError(error, 'No fue posible cargar las pedagogías.'));
      },
    });
  }

  private extraerPedagogias(respuesta: ResponseI): {
    pedagogias: PedagogiaListado[];
    error: string | null;
  } {
    const envoltura = this.aRegistro(respuesta);
    if (envoltura?.['success'] === false) {
      return {
        pedagogias: [],
        error:
          this.texto(envoltura['msg']) ??
          this.texto(envoltura['message']) ??
          'No fue posible cargar las pedagogías.',
      };
    }

    let data: unknown = envoltura?.['data'];
    const contenedor = this.aRegistro(data);
    if (Array.isArray(contenedor?.['data'])) {
      data = contenedor['data'];
    }
    if (!Array.isArray(data)) {
      return { pedagogias: [], error: 'El servicio devolvió un listado de pedagogías inesperado.' };
    }

    const pedagogias: PedagogiaListado[] = [];
    for (const item of data) {
      const fila = this.aRegistro(item);
      const id = fila?.['id'];
      const tipo = this.texto(fila?.['tipo']);
      const nombre = this.texto(fila?.['nombre']);
      const descripcion = this.texto(fila?.['descripcion']);
      const createdAt = this.texto(fila?.['created_at']);
      const updatedAtRaw = fila?.['updated_at'];
      const updatedAt =
        typeof updatedAtRaw === 'string' ? updatedAtRaw : updatedAtRaw === null ? null : undefined;
      const comportamientosIds = fila?.['comportamientosIds'];
      if (
        !fila ||
        typeof id !== 'number' ||
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !tipo ||
        !nombre ||
        descripcion === null ||
        createdAt === null ||
        updatedAt === undefined ||
        !Array.isArray(comportamientosIds) ||
        !comportamientosIds.every(
          (valor): valor is number =>
            typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0,
        )
      ) {
        return { pedagogias: [], error: 'El servicio devolvió una pedagogía inválida.' };
      }
      pedagogias.push({
        id,
        tipo,
        nombre,
        descripcion,
        created_at: createdAt,
        updated_at: updatedAt,
        comportamientosIds,
      });
    }
    return { pedagogias, error: null };
  }

  private extraerDetallePedagogia(
    respuesta: ResponseI,
    idSolicitado: number,
  ): { pedagogia: PedagogiaListado | null; error: string | null } {
    const envoltura = this.aRegistro(respuesta);
    if (envoltura?.['success'] === false) {
      return {
        pedagogia: null,
        error:
          this.texto(envoltura['msg']) ??
          this.texto(envoltura['message']) ??
          'No fue posible consultar el detalle de la pedagogía.',
      };
    }

    const detalle = this.aRegistro(envoltura?.['data']);
    const id = detalle?.['id'];
    const tipo = this.texto(detalle?.['tipo']);
    const nombre = this.texto(detalle?.['nombre']);
    const descripcion = this.texto(detalle?.['descripcion']);
    const createdAt = this.texto(detalle?.['created_at']);
    const updatedAtRaw = detalle?.['updated_at'];
    const updatedAt =
      typeof updatedAtRaw === 'string' ? updatedAtRaw : updatedAtRaw === null ? null : undefined;
    const comportamientosIds = detalle?.['comportamientosIds'];
    if (
      !detalle ||
      typeof id !== 'number' ||
      id !== idSolicitado ||
      !tipo ||
      !nombre ||
      descripcion === null ||
      createdAt === null ||
      updatedAt === undefined ||
      !Array.isArray(comportamientosIds) ||
      !comportamientosIds.every(
        (valor): valor is number =>
          typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0,
      )
    ) {
      return {
        pedagogia: null,
        error: 'El servicio devolvió un detalle de pedagogía inválido.',
      };
    }
    return {
      pedagogia: {
        id,
        tipo,
        nombre,
        descripcion,
        created_at: createdAt,
        updated_at: updatedAt,
        comportamientosIds,
      },
      error: null,
    };
  }

  private extraerComportamientos(respuesta: unknown): {
    comportamientos: ComportamientoContrario[];
    error: string | null;
  } {
    const envoltura = this.aRegistro(respuesta);
    if (envoltura?.['success'] === false) {
      return {
        comportamientos: [],
        error:
          this.texto(envoltura['msg']) ??
          this.texto(envoltura['message']) ??
          'No fue posible cargar los comportamientos contrarios.',
      };
    }
    const data = Array.isArray(respuesta)
      ? respuesta
      : Array.isArray(envoltura?.['data'])
        ? envoltura['data']
        : null;
    if (!data) {
      return {
        comportamientos: [],
        error: 'El servicio devolvió un listado de comportamientos inesperado.',
      };
    }

    const comportamientos: ComportamientoContrario[] = [];
    for (const item of data) {
      const fila = this.aRegistro(item);
      const id = fila?.['id'];
      const descripcion = this.texto(fila?.['descripcion']);
      if (typeof id !== 'number' || !Number.isSafeInteger(id) || !descripcion) {
        return {
          comportamientos: [],
          error: 'El servicio devolvió un comportamiento contrario inválido.',
        };
      }
      comportamientos.push({ id, descripcion });
    }
    return { comportamientos, error: null };
  }

  private mensajeError(error: unknown, predeterminado: string): string {
    const httpError = error instanceof HttpErrorResponse ? error : null;
    const cuerpo = this.aRegistro(httpError?.error);
    return (
      this.texto(cuerpo?.['message']) ??
      this.texto(cuerpo?.['msg']) ??
      (httpError?.status === 401 || httpError?.status === 403
        ? 'No tiene permiso para consultar esta información.'
        : predeterminado)
    );
  }

  private aRegistro(valor: unknown): Registro | null {
    return valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Registro) : null;
  }

  private texto(valor: unknown): string | null {
    return typeof valor === 'string' ? valor : null;
  }
}
