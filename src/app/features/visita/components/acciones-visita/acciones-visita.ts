import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';

import {
  AccionAdministrativaVisita,
  DatosFirmaVisita,
  EstadoFinalVisita,
} from '../../../../core/interfaces/visita.interface';
import { PermisosService } from '../../../../core/services/permisos.service';
import { Button } from '../../../../shared/components/button/button';
import { Calendario } from '../../../../shared/components/calendario/calendario';
import { Select, SelectOption } from '../../../../shared/components/select/select';
import { MENSAJE_CAMPO_REQUERIDO } from '../../../../shared/components/validacion-campo';
import { calendarioAIso } from '../../../../shared/utils/fecha-calendario';

export const PERMISO_VISITA_GESTIONAR = 'visita_gestionar';
export const PERMISO_VISITA_REVISAR = 'visita_revisar';
export const PERMISO_VISITA_FIRMAR = 'visita_firmar';
export const PERMISO_VISITA_EDITAR_RADICADO = 'visita_editar_radicado';
export const PERMISO_VISITA_ANULAR_ASIGNACION = 'visita_anular_asignacion';
export const PERMISO_VISITA_ANULAR_VISITA = 'visita_anular_visita';
/** El mismo permiso de SAUL. */
export const PERMISO_PASAR_CONTROL_POSTERIOR = 'controlconstrucciones_pasarcontrolposterior';

/** Tipo de visita que se puede pasar a control posterior. */
const TIPO_CONTROL_PREVENTIVO = 'control_preventivo';

/**
 * Estados del proceso en que aplica cada acción administrativa (mismas reglas de saul2):
 * - Anular asignación: solo mientras la visita espera al visitador.
 * - Pasar a control posterior: solo en Pendiente por visita (y si es de control preventivo).
 * - Cambiar radicado y Anular visita: en cualquier estado, menos si ya está emitida o anulada.
 */
export const ESTADOS_ANULAR_ASIGNACION: readonly string[] = [
  'pendientevisita',
  'pendienteprogramar',
];
export const ESTADOS_PASAR_CONTROL_POSTERIOR: readonly string[] = ['pendientevisita'];
export const ESTADOS_SIN_ACCIONES_ADMINISTRATIVAS: readonly string[] = ['emitido', 'anulada'];

/** Permiso de saul3 de cada acción administrativa (el mismo que exige su ruta). */
export const PERMISO_ACCION_ADMINISTRATIVA: Readonly<Record<AccionAdministrativaVisita, string>> = {
  'cambiar-radicado': PERMISO_VISITA_EDITAR_RADICADO,
  'anular-asignacion': PERMISO_VISITA_ANULAR_ASIGNACION,
  'pasar-control-posterior': PERMISO_PASAR_CONTROL_POSTERIOR,
  'anular-visita': PERMISO_VISITA_ANULAR_VISITA,
};

const PERMISOS_ADMINISTRATIVOS = Object.values(PERMISO_ACCION_ADMINISTRATIVA);

/**
 * La acción aplica en el estado del proceso de la visita (misma regla de saul3).
 * La usan la gestión (este recuadro) y la bandeja «Visitas Pendientes».
 */
export function accionAdministrativaAplica(
  accion: AccionAdministrativaVisita,
  codigoEstado: string | null | undefined,
): boolean {
  const codigo = normalizar(codigoEstado);
  if (accion === 'anular-asignacion') {
    return ESTADOS_ANULAR_ASIGNACION.includes(codigo);
  }
  if (accion === 'pasar-control-posterior') {
    return ESTADOS_PASAR_CONTROL_POSTERIOR.includes(codigo);
  }
  return codigo !== '' && !ESTADOS_SIN_ACCIONES_ADMINISTRATIVAS.includes(codigo);
}

/** Con cualquiera de estos permisos se muestra la sección (aunque sea solo un botón administrativo). */
const PERMISOS_VISITA = [
  PERMISO_VISITA_GESTIONAR,
  PERMISO_VISITA_REVISAR,
  PERMISO_VISITA_FIRMAR,
  ...PERMISOS_ADMINISTRATIVOS,
] as const;

export interface EstadoVisitaAccion {
  codigo?: string | null;
  nombre?: string | null;
}

@Component({
  selector: 'app-acciones-visita',
  imports: [Button, Calendario, Select],
  templateUrl: './acciones-visita.html',
  styleUrl: './acciones-visita.css',
})
export class AccionesVisita {
  private readonly permisos = inject(PermisosService);

  readonly estado = input<EstadoVisitaAccion | null>(null);
  /** Código del tipo de visita (`tipoVisita.codigo` del GET /visita/{id}). */
  readonly codigoTipoVisita = input<string | null>(null);
  /** Usuario asignado como visitador de la visita (`idVisitador` del GET /visita/{id}). */
  readonly idVisitador = input<number | null>(null);
  readonly generandoInforme = input(false);
  readonly guardando = input(false);
  readonly modoObservacion = input(false);
  /** Opciones de «Estado final de visita» (solo se usan al firmar). */
  readonly estadosFinales = input<EstadoFinalVisita[]>([]);

  readonly generarPdf = output<void>();
  readonly enviarRevision = output<void>();
  readonly devolver = output<void>();
  readonly pasarFirma = output<void>();
  /** Emite el estado final (obligatorio, como en SAUL) y la fecha de la nueva visita si se pidió. */
  readonly firmar = output<DatosFirmaVisita>();
  readonly cambiarRadicado = output<void>();
  readonly anularAsignacion = output<void>();
  readonly pasarControlPosterior = output<void>();
  readonly anularVisita = output<void>();

  readonly opcionesEstadoFinal = computed<SelectOption[]>(() =>
    this.estadosFinales().map((opcion) => ({ value: String(opcion.id), label: opcion.nombre })),
  );
  /** Estado final elegido; se limpia si cambia el estado de la visita. */
  readonly idEstadoFinal = linkedSignal<EstadoVisitaAccion | null, string>({
    source: this.estado,
    computation: () => '',
  });
  /** Se activa al pulsar «Firmar» sin estado final, para marcar el campo en rojo. */
  readonly validarEstadoFinal = linkedSignal<EstadoVisitaAccion | null, boolean>({
    source: this.estado,
    computation: () => false,
  });
  /** Casilla «¿Requiere una nueva visita?» (SAUL: nuevaVisita.requiereVisita). */
  readonly requiereNuevaVisita = linkedSignal<EstadoVisitaAccion | null, boolean>({
    source: this.estado,
    computation: () => false,
  });
  /** Fecha de la nueva visita tal como la muestra app-calendario (dd/mm/aaaa). */
  readonly fechaNuevaVisita = linkedSignal<EstadoVisitaAccion | null, string>({
    source: this.estado,
    computation: () => '',
  });
  /** Error de la fecha al pulsar «Firmar»; '' = sin error. */
  readonly errorFechaNuevaVisita = linkedSignal<EstadoVisitaAccion | null, string>({
    source: this.estado,
    computation: () => '',
  });
  /** La nueva visita no se puede programar antes de hoy (saul3 lo valida también). */
  readonly fechaMinimaNuevaVisita = fechaIsoLocal(new Date());
  readonly mensajeCampoRequerido = MENSAJE_CAMPO_REQUERIDO;

  readonly tieneAlgunPermiso = computed(() => this.permisos.tieneAlguno(PERMISOS_VISITA));

  readonly tituloSeccion = computed(() => {
    if (
      this.puedeActuar(PERMISO_VISITA_GESTIONAR, ['pendientevisita', 'devuelto']) &&
      this.esUsuarioVisitador()
    ) {
      return 'Gestión de la Visita';
    }
    if (this.puedeActuar(PERMISO_VISITA_REVISAR, ['pendienteverificar'])) {
      return 'Revisión de la Visita';
    }
    if (this.puedeActuar(PERMISO_VISITA_FIRMAR, ['preaprobada'])) {
      return 'Firma de Visita';
    }
    return 'Acciones de la Visita';
  });

  /** Cada botón administrativo: permiso propio + estado del proceso en que aplica. */
  readonly puedeCambiarRadicado = computed(() =>
    this.puedeAccionAdministrativa('cambiar-radicado'),
  );
  readonly puedeAnularAsignacion = computed(() =>
    this.puedeAccionAdministrativa('anular-asignacion'),
  );
  readonly puedePasarControlPosterior = computed(
    () =>
      normalizar(this.codigoTipoVisita()) === TIPO_CONTROL_PREVENTIVO &&
      this.puedeAccionAdministrativa('pasar-control-posterior'),
  );
  readonly puedeAnularVisita = computed(() => this.puedeAccionAdministrativa('anular-visita'));

  /** Hay al menos una acción administrativa para mostrar (recuadro «Acciones de la visita»). */
  readonly tieneAccionesAdministrativas = computed(
    () =>
      this.puedeCambiarRadicado() ||
      this.puedeAnularAsignacion() ||
      this.puedePasarControlPosterior() ||
      this.puedeAnularVisita(),
  );

  cambiarRequiereNuevaVisita(evento: Event): void {
    const marcada = (evento.target as HTMLInputElement).checked;
    this.requiereNuevaVisita.set(marcada);
    if (!marcada) {
      this.fechaNuevaVisita.set('');
      this.errorFechaNuevaVisita.set('');
    }
  }

  cambiarFechaNuevaVisita(texto: string): void {
    this.fechaNuevaVisita.set(texto);
    this.errorFechaNuevaVisita.set('');
  }

  /**
   * «Firmar» solo sale con estado final elegido y, si se marcó la casilla, con una fecha
   * válida de hoy en adelante (SAUL: «La fecha de nueva visita es obligatoria»).
   * Si falta algo, se marcan los campos y no se emite.
   */
  alFirmar(): void {
    const id = Number(this.idEstadoFinal());
    const estadoFinalValido = Number.isInteger(id) && id > 0;
    this.validarEstadoFinal.set(!estadoFinalValido);

    let fechaNuevaVisita: string | null = null;
    if (this.requiereNuevaVisita()) {
      const iso = calendarioAIso(this.fechaNuevaVisita());
      if (!iso) {
        this.errorFechaNuevaVisita.set(
          iso === '' ? 'La fecha de la nueva visita es obligatoria.' : 'La fecha no es válida.',
        );
      } else if (iso < this.fechaMinimaNuevaVisita) {
        this.errorFechaNuevaVisita.set('La fecha no puede ser anterior a hoy.');
      } else {
        fechaNuevaVisita = iso;
      }
    }

    if (!estadoFinalValido || this.errorFechaNuevaVisita() !== '') {
      return;
    }
    this.firmar.emit({ idEstadoFinal: id, fechaNuevaVisita });
  }

  /** El visitador asignado a la visita coincide con el usuario autenticado. */
  esUsuarioVisitador(): boolean {
    const usuarioId = this.permisos.userId();
    const visitadorId = this.idVisitador();
    return usuarioId != null && visitadorId != null && usuarioId === visitadorId;
  }

  /** Permiso y código de estado: el código se compara sin importar mayúsculas ni espacios. */
  puedeActuar(permiso: string, codigosEstado: readonly string[]): boolean {
    if (this.modoObservacion() || !this.permisos.tiene(permiso)) {
      return false;
    }
    const codigo = normalizar(this.estado()?.codigo);
    return codigosEstado.some((permitido) => codigo === normalizar(permitido));
  }

  private puedeAccionAdministrativa(accion: AccionAdministrativaVisita): boolean {
    return (
      !this.modoObservacion() &&
      this.permisos.tiene(PERMISO_ACCION_ADMINISTRATIVA[accion]) &&
      accionAdministrativaAplica(accion, this.estado()?.codigo)
    );
  }
}

function normalizar(codigo: string | null | undefined): string {
  return (codigo ?? '').trim().toLowerCase();
}

/** Fecha local del navegador en formato aaaa-mm-dd (toISOString usaría UTC y en Colombia cambia el día de noche). */
function fechaIsoLocal(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}
