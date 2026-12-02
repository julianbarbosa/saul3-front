import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  OnInit,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ResponseI } from 'src/app/core/interfaces/response.interface';
import { PedagogiaService, ProgramacionPedagogia } from 'src/app/core/services/pedagogia.service';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { descargarBlob } from 'src/app/core/utils/descarga-archivo.util';
import { excedeLimiteTexto } from 'src/app/shared/utils/texto';
import { TextoCortoPipe } from 'src/app/shared/pipes/texto-corto.pipe';
import {
  marcarAccesoPublicoCodigoPolicia,
  rutasCodigoPolicia,
  RutasCodigoPoliciaCtx,
} from 'src/app/core/helpers/codigo-policia-route.helper';

/** Presentación de los cupos de un curso: clase del distintivo, icono y texto. */
interface CuposBadge {
  clase: string;
  icono: string;
  texto: string;
}

/** Curso con los datos derivados que necesita la plantilla, calculados una sola vez. */
interface CursoVista extends ProgramacionPedagogia {
  cuposBadge: CuposBadge;
}

@Component({
  selector: 'app-lista-pedagogia',
  imports: [DatePipe, FormsModule, TextoCortoPipe],
  templateUrl: './lista-pedagogia.html',
  styleUrls: ['./lista-pedagogia.component.sass'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaPedagogiaComponent implements OnInit {
  /** Cuando true, cerrar/volver emite eventos en lugar de navegar por rutas. */
  readonly enModal = input(false);
  /** Número de comparendo (formato RNMC); en modal tiene prioridad sobre BusquedaStateService. */
  readonly numeroComparendo = input<string | null>(null);
  readonly identificacionEntrada = input<string | null>(null);
  readonly comparendoIdEntrada = input<number | null>(null);
  readonly cerrarModal = output<void>();
  readonly inscripcionCompletada = output<void>();

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private pedagogiaService = inject(PedagogiaService);
  private busquedaState = inject(BusquedaStateService);
  private readonly destroyRef = inject(DestroyRef);

  // Estado leído por el template: signals para evitar NG0100 y repintar con OnPush
  comparendoIdParam = signal<string | null>(null);
  readonly comparendoIdNum = signal<number | null>(null);
  readonly identificacionParam = signal<string | null>(null);
  readonly yaInscrito = signal(false);
  cargando = signal(true);
  errorAlCargar = signal(false);
  errorMensajeCarga = signal('');
  readonly errorInscripcion = signal(false);
  readonly errorMensajeInscripcion = signal('');

  cursos = signal<ProgramacionPedagogia[]>([]);
  readonly cursosVista = computed<CursoVista[]>(() =>
    this.cursos().map((curso) => ({
      ...curso,
      cuposBadge: this.calcularCuposBadge(curso.cupos_disponibles, curso.cupos_totales),
    })),
  );
  readonly expandidosCursos = signal<ReadonlySet<number>>(new Set());
  readonly LIMITE_DESC = 90;

  necesitaExpansion(texto: string | undefined): boolean {
    return excedeLimiteTexto(texto, this.LIMITE_DESC);
  }

  toggleExpandidoCurso(id: number): void {
    this.expandidosCursos.update((actuales) => {
      const siguientes = new Set(actuales);
      if (!siguientes.delete(id)) {
        siguientes.add(id);
      }
      return siguientes;
    });
  }

  readonly confirmandoInscripcion = signal(false);
  readonly inscripcionExitosa = signal(false);
  readonly cursoSeleccionado = signal<ProgramacionPedagogia | null>(null);
  readonly pedagogiaId = signal('');
  readonly fechaInscripcion = signal(new Date());
  readonly contacto = signal('');
  readonly contactoInvalido = signal(false);
  readonly errorMensaje = signal('');

  private ctxNavegacion(): RutasCodigoPoliciaCtx {
    return { route: this.route, busquedaState: this.busquedaState };
  }

  private consultaIniciada = false;
  /** Valores de las entradas con los que se hizo la última consulta; permite detectar cambios posteriores. */
  private claveEntradas = '';

  /** Reemplaza al antiguo `ngOnChanges`: vuelve a consultar solo si cambian las entradas tras la carga inicial. */
  private readonly reconsultarAlCambiarEntradas = effect(() => {
    const clave = this.claveEntradasActual();
    untracked(() => {
      if (this.consultaIniciada && clave !== this.claveEntradas) {
        this.inicializarConsulta();
      }
    });
  });

  private claveEntradasActual(): string {
    return JSON.stringify([
      this.numeroComparendo(),
      this.identificacionEntrada(),
      this.comparendoIdEntrada(),
    ]);
  }

  ngOnInit(): void {
    marcarAccesoPublicoCodigoPolicia(this.router, this.route, this.busquedaState);
    this.inicializarConsulta();
    this.consultaIniciada = true;
  }

  private inicializarConsulta(): void {
    this.claveEntradas = this.claveEntradasActual();
    const numero = this.numeroComparendo()?.trim() || this.busquedaState.expediente?.trim() || null;
    const identificacion =
      this.identificacionEntrada()?.trim() || this.busquedaState.identificacion?.trim() || null;
    const comparendoId = this.comparendoIdEntrada() ?? this.busquedaState.comparendoId;

    this.comparendoIdParam.set(numero);
    this.comparendoIdNum.set(comparendoId);
    this.identificacionParam.set(identificacion);

    if (numero) {
      this.busquedaState.expediente = numero;
    }
    if (identificacion) {
      this.busquedaState.identificacion = identificacion;
    }
    if (comparendoId != null) {
      this.busquedaState.comparendoId = comparendoId;
    }

    if (numero && identificacion) {
      this.cargarPedagogias(numero, identificacion);
      return;
    }

    this.cursos.set([]);
    this.errorAlCargar.set(true);
    this.errorMensajeCarga.set(
      `Faltan datos para consultar (${!numero ? 'número de comparendo' : 'identificación'}).`,
    );
    this.cargando.set(false);
  }

  cargarPedagogias(numeroComparendo: string, identificacion: string): void {
    this.cargando.set(true);
    this.errorAlCargar.set(false);
    this.errorMensajeCarga.set('');
    this.cursos.set([]);

    this.pedagogiaService
      .getProgramacionPedagogia(numeroComparendo, identificacion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resp) => {
          const cursos = this.extraerCursos(resp);
          this.cursos.set(cursos);

          if (cursos.length === 0 && !this.errorAlCargar()) {
            this.errorMensajeCarga.set(
              'No hay actividades pedagógicas disponibles para este comparendo en este momento.',
            );
          }
          this.cargando.set(false);
        },
        error: (err) => {
          this.errorAlCargar.set(true);
          this.errorMensajeCarga.set(
            err?.error?.msg ||
              err?.error?.message ||
              'No fue posible cargar las actividades pedagógicas.',
          );
          this.cargando.set(false);
          console.error('Error al cargar pedagogías', err);
        },
      });
  }

  private extraerCursos(resp: ResponseI): ProgramacionPedagogia[] {
    if (resp?.success === false) {
      this.errorAlCargar.set(true);
      this.errorMensajeCarga.set(
        resp.msg || resp.message || 'No se encontraron programaciones para este comparendo.',
      );
      return [];
    }

    const raw = resp?.data as unknown;

    if (Array.isArray(raw)) {
      return raw as ProgramacionPedagogia[];
    }

    if (raw && typeof raw === 'object') {
      const nested = (raw as { data?: unknown }).data;
      if (Array.isArray(nested)) {
        return nested as ProgramacionPedagogia[];
      }

      // Collection/objeto indexado numéricamente
      const values = Object.values(raw);
      if (values.length > 0 && values.every((v) => v && typeof v === 'object')) {
        return values as ProgramacionPedagogia[];
      }
    }

    this.errorAlCargar.set(true);
    this.errorMensajeCarga.set(
      resp?.msg || resp?.message || 'La respuesta de programaciones no tiene el formato esperado.',
    );
    return [];
  }

  inscribirCurso(curso: ProgramacionPedagogia): void {
    this.cursoSeleccionado.set(curso);
    this.contacto.set('');
    this.errorInscripcion.set(false);
    this.confirmandoInscripcion.set(true);
  }

  soloNumeros(event: KeyboardEvent): boolean {
    return /\d/.test(event.key);
  }

  onContactoChange(value: string): void {
    this.contacto.set(value.replace(/\D/g, '').slice(0, 10));
    this.contactoInvalido.set(false);
    this.errorMensaje.set('');
  }

  private validarContacto(): boolean {
    const v = this.contacto().trim();
    if (!v) {
      this.errorMensaje.set('El número de celular es obligatorio.');
      this.contactoInvalido.set(true);
      return false;
    }
    if (!/^3\d{9}$/.test(v)) {
      this.errorMensaje.set('Ingresa 10 dígitos comenzando con 3 (ej. 3001234567).');
      this.contactoInvalido.set(true);
      return false;
    }
    this.contactoInvalido.set(false);
    this.errorMensaje.set('');
    return true;
  }

  enviarFormulario(): void {
    this.confirmarInscripcion();
  }

  confirmarInscripcion(): void {
    if (!this.validarContacto()) return;

    this.contactoInvalido.set(false);

    const identificacion = this.identificacionParam();
    const comparendoId = this.comparendoIdNum();
    const curso = this.cursoSeleccionado();
    if (!identificacion || !comparendoId || !curso) {
      this.errorInscripcion.set(true);
      this.errorMensajeInscripcion.set('No se pudo identificar el comparendo.');
      return;
    }

    this.errorInscripcion.set(false);

    this.pedagogiaService
      .inscribirPedagogia(
        identificacion,
        comparendoId,
        curso.idProgramacionPedagogia,
        this.contacto().trim() || undefined,
      )
      .subscribe({
        next: (resp) => {
          const r = resp as any;
          if (r?.success === false) {
            const msg: string = r?.msg || '';
            if (msg.toLowerCase().includes('activa')) {
              this.yaInscrito.set(true);
              this.confirmandoInscripcion.set(false);
            } else {
              this.errorInscripcion.set(true);
              this.errorMensajeInscripcion.set(msg || 'No se pudo completar la inscripción.');
            }
            return;
          }
          this.pedagogiaId.set((r?.id ?? r?.data?.id)?.toString() || '');
          this.fechaInscripcion.set(new Date());
          this.confirmandoInscripcion.set(false);
          this.inscripcionExitosa.set(true);
          this.inscripcionCompletada.emit();
        },
        error: (err) => {
          const msg: string = err?.error?.msg || err?.error?.message || '';
          if (msg.toLowerCase().includes('ya tiene una pedagogía activa')) {
            this.yaInscrito.set(true);
            this.confirmandoInscripcion.set(false);
          } else {
            this.errorInscripcion.set(true);
            this.errorMensajeInscripcion.set(msg || `Error ${err?.status ?? ''}`);
          }
          console.error('Error al inscribir:', err);
        },
      });
  }

  cancelarConfirmacion(): void {
    this.confirmandoInscripcion.set(false);
    this.cursoSeleccionado.set(null);
    this.errorInscripcion.set(false);
    this.errorMensajeInscripcion.set('');
    this.contactoInvalido.set(false);
    this.errorMensaje.set('');
    this.contacto.set('');
  }

  private calcularCuposBadge(
    disponibles: number | undefined,
    totales: number | undefined,
  ): CuposBadge {
    const d = disponibles ?? 0;
    const t = totales ?? 0;
    if (d === 0)
      return { clase: 'cupos-badge--rojo', icono: 'bi-x-circle-fill', texto: 'Sin cupos' };
    const pct = t > 0 ? d / t : 1;
    if (pct <= 0.25) {
      return {
        clase: 'cupos-badge--naranja',
        icono: 'bi-exclamation-triangle-fill',
        texto: `${d} cupo${d !== 1 ? 's' : ''}`,
      };
    }
    return { clase: 'cupos-badge--verde', icono: 'bi-check-circle-fill', texto: `${d} cupos` };
  }

  volver(): void {
    if (this.enModal()) {
      this.cerrarModal.emit();
      return;
    }
    this.location.back();
  }

  irADetalle(): void {
    if (this.enModal()) {
      this.cerrarModal.emit();
      return;
    }
    this.router.navigate(
      rutasCodigoPolicia(this.router, 'detalle-comparendo', this.ctxNavegacion()),
    );
  }

  imprimirComprobante(): void {
    const id = Number(this.pedagogiaId());
    if (!id) {
      console.error('No se encontró el ID de inscripción para generar el certificado');
      return;
    }
    this.pedagogiaService
      .certificadoInscripcionPedagogia(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => descargarBlob(blob, `certificado-pedagogia-${id}.pdf`),
        error: (err) => {
          console.error('Error al descargar certificado', err);
        },
      });
  }

  finalizarYDescargar(): void {
    const id = Number(this.pedagogiaId());
    const salir = (): void => {
      if (this.enModal()) {
        this.cerrarModal.emit();
        return;
      }
      this.router.navigate(
        rutasCodigoPolicia(this.router, 'lista-comparendos', this.ctxNavegacion()),
      );
    };

    if (!id) {
      salir();
      return;
    }
    this.pedagogiaService
      .certificadoInscripcionPedagogia(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          descargarBlob(blob, `certificado-pedagogia-${id}.pdf`);
          salir();
        },
        error: (err) => {
          console.error('Error al descargar certificado', err);
          salir();
        },
      });
  }

  descargarCertificadoAsistencia(id: number): void {
    this.pedagogiaService
      .certificadoAsistenciaPedagogia(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => descargarBlob(blob, `certificado-asistencia-${id}.pdf`),
        error: (err) => {
          console.error('Error al descargar certificado de asistencia', err);
        },
      });
  }
}
