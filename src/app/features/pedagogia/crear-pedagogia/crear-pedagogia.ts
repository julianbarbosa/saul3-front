import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, TemplateRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { diagnostico } from '../../../core/diagnostico';
import { ResponseI } from '../../../core/interfaces/response.interface';
import {
  ComportamientoContrario,
  CrearPedagogiaPayload,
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
  selector: 'app-crear-pedagogia',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Button,
    Etiqueta,
    InputText,
    ModalMensajeComponent,
    PageHeader,
    Select,
    Table,
    Textarea,
  ],
  templateUrl: './crear-pedagogia.html',
})
export class CrearPedagogia implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly pedagogiaService = inject(PedagogiaService);

  readonly formulario = this.formBuilder.nonNullable.group({
    nombre: ['', Validators.required],
    descripcion: ['', Validators.required],
    tipo: ['', Validators.required],
  });
  readonly tipos = ['Pedagogía', 'Actividad Comunitaria'];
  readonly comportamientos = signal<ComportamientoContrario[]>([]);
  private readonly filtrosActivos = signal({ descripcion: '' });
  private readonly opcionesComportamiento = signal<OpcionFiltro[]>([]);
  readonly comportamientosFiltrados = computed(() => {
    const descripcion = this.filtrosActivos().descripcion.trim();
    return this.comportamientos().filter(
      (comportamiento) => !descripcion || comportamiento.descripcion === descripcion,
    );
  });
  readonly columnas = computed<ColumnaTabla[]>(() => [
    { label: 'Seleccionar', campo: null, width: '8%', template: this.celdaSeleccion() },
    {
      label: 'Comportamiento contrario',
      campo: 'descripcion',
      width: '92%',
      tipoFiltro: 'seleccion',
      options: this.opcionesComportamiento(),
    },
  ]);
  readonly seleccionados = signal<Set<number>>(new Set());
  readonly totalSeleccionados = computed(() => this.seleccionados().size);
  readonly cargandoComportamientos = signal(false);
  readonly guardando = signal(false);
  readonly formularioEnviado = signal(false);
  readonly errorComportamientos = signal('');
  readonly resultado = signal<{ tipo: 'exito' | 'error'; mensaje: string } | null>(null);

  private readonly celdaSeleccion =
    viewChild<TemplateRef<{ $implicit: ComportamientoContrario }>>('celdaSeleccion');

  page = 1;
  pageSize = 10;

  ngOnInit(): void {
    this.cargarComportamientos();
  }

  filasPagina(): ComportamientoContrario[] {
    const inicio = (this.page - 1) * this.pageSize;
    return this.comportamientosFiltrados().slice(inicio, inicio + this.pageSize);
  }

  totalFiltrado(): number {
    return this.comportamientosFiltrados().length;
  }

  actualizarNombre(valor: string): void {
    this.formulario.controls.nombre.setValue(valor);
  }

  actualizarDescripcion(valor: string): void {
    this.formulario.controls.descripcion.setValue(valor);
  }

  actualizarTipo(valor: string): void {
    this.formulario.controls.tipo.setValue(valor);
  }

  cerrarResultado(): void {
    this.resultado.set(null);
  }

  onPaginacion(evento: { filter: Record<string, string>; page: number; pageSize: number }): void {
    this.filtrosActivos.set({
      descripcion: evento.filter['descripcion'] ?? '',
    });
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

  estaSeleccionado(id: number): boolean {
    return this.seleccionados().has(id);
  }

  cambiarSeleccion(comportamiento: ComportamientoContrario, evento: Event): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    this.seleccionados.update((seleccionados) => {
      const actualizados = new Set(seleccionados);
      if (marcado) {
        actualizados.add(comportamiento.id);
      } else {
        actualizados.delete(comportamiento.id);
      }
      return actualizados;
    });
  }

  guardar(): void {
    this.formularioEnviado.set(true);
    this.resultado.set(null);
    if (this.formulario.invalid || this.guardando()) {
      this.formulario.markAllAsTouched();
      return;
    }

    const valores = this.formulario.getRawValue();
    const payload: CrearPedagogiaPayload = {
      tipo: valores.tipo,
      nombre: valores.nombre.trim(),
      descripcion: valores.descripcion.trim(),
      comportamientosIds: [...this.seleccionados()],
    };

    this.guardando.set(true);
    this.pedagogiaService.crearPedagogia(payload).subscribe({
      next: (respuesta) => {
        this.guardando.set(false);
        if (respuesta.success === false) {
          this.resultado.set({
            tipo: 'error',
            mensaje: respuesta.msg ?? respuesta.message ?? 'No se pudo crear la pedagogía.',
          });
          return;
        }

        this.resultado.set({
          tipo: 'exito',
          mensaje: respuesta.msg ?? respuesta.message ?? 'Pedagogía creada correctamente.',
        });
        this.formulario.reset();
        this.formularioEnviado.set(false);
        this.seleccionados.set(new Set());
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al crear pedagogía', error);
        this.guardando.set(false);
        const httpError = error instanceof HttpErrorResponse ? error : null;
        const cuerpo = this.aRegistro(httpError?.error);
        this.resultado.set({
          tipo: 'error',
          mensaje:
            this.textoError(cuerpo?.['message']) ??
            this.textoError(cuerpo?.['msg']) ??
            'No fue posible crear la pedagogía. Intente nuevamente.',
        });
      },
    });
  }

  private cargarComportamientos(): void {
    this.cargandoComportamientos.set(true);
    this.errorComportamientos.set('');

    this.pedagogiaService.listarComportamientosContrarios().subscribe({
      next: (respuesta) => {
        this.cargandoComportamientos.set(false);
        const resultado = this.extraerComportamientos(respuesta);
        if (resultado.error) {
          this.errorComportamientos.set(resultado.error);
          this.comportamientos.set([]);
          return;
        }
        this.comportamientos.set(resultado.comportamientos);
        this.sincronizarOpcionesFiltro(resultado.comportamientos);
      },
      error: (error: unknown) => {
        diagnostico('error', 'Error al consultar comportamientos contrarios', error);
        this.cargandoComportamientos.set(false);
        this.comportamientos.set([]);
        const httpError = error instanceof HttpErrorResponse ? error : null;
        const cuerpo = this.aRegistro(httpError?.error);
        this.errorComportamientos.set(
          this.textoError(cuerpo?.['message']) ??
            this.textoError(cuerpo?.['msg']) ??
            (httpError?.status === 401
              ? 'No tiene permiso para consultar los comportamientos contrarios.'
              : 'No fue posible cargar los comportamientos contrarios.'),
        );
      },
    });
  }

  private extraerComportamientos(respuesta: unknown): {
    comportamientos: ComportamientoContrario[];
    error: string | null;
  } {
    const registro = this.aRegistro(respuesta);
    if (registro?.['success'] === false) {
      return {
        comportamientos: [],
        error:
          this.textoError(registro['msg']) ??
          this.textoError(registro['message']) ??
          'No fue posible cargar los comportamientos contrarios.',
      };
    }

    const data = Array.isArray(respuesta)
      ? respuesta
      : registro && Array.isArray(registro['data'])
        ? registro['data']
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
      const descripcion = fila?.['descripcion'];
      if (typeof id !== 'number' || !Number.isSafeInteger(id) || typeof descripcion !== 'string') {
        return {
          comportamientos: [],
          error: 'El servicio devolvió un comportamiento contrario inválido.',
        };
      }
      comportamientos.push({ id, descripcion });
    }

    return { comportamientos, error: null };
  }

  private sincronizarOpcionesFiltro(comportamientos: ComportamientoContrario[]): void {
    const descripciones = [
      ...new Set(
        comportamientos
          .map((comportamiento) => comportamiento.descripcion)
          .filter((descripcion) => descripcion.trim() !== ''),
      ),
    ].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

    this.opcionesComportamiento.set(
      descripciones.map((descripcion) => ({ label: descripcion, value: descripcion })),
    );
  }

  private aRegistro(valor: unknown): Registro | null {
    return valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Registro) : null;
  }

  private textoError(valor: unknown): string | null {
    return typeof valor === 'string' && valor.trim() ? valor : null;
  }
}
