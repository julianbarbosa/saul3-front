import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import {
  AccionEstadoVisita,
  DatosFirmaVisita,
  EstadoFinalVisita,
  VisitaDetalle,
} from '../../../core/interfaces/visita.interface';
import { diagnostico } from '../../../core/diagnostico';
import { PermisosService } from '../../../core/services/permisos.service';
import { VisitaService } from '../../../core/services/visita.service';
import { ModalMensajeVariante } from '../../../shared/components/modal-mensaje/modal-mensaje';
import { isoACalendario } from '../../../shared/utils/fecha-calendario';
import { PERMISO_VISITA_FIRMAR } from '../components/acciones-visita/acciones-visita';

/**
 * Confirmación antes de cada botón de estado (SAUL: «¿Confirma que finalizó el proceso?»),
 * con el modal de mensajes de saul3 (app-modal-mensaje).
 */
export interface ConfirmacionCambioEstado {
  titulo: string;
  mensaje: string;
  /** Texto del botón que ejecuta la acción. */
  boton: string;
  variante: ModalMensajeVariante;
}

/** Cambio de estado que espera la confirmación del usuario. */
export interface CambioEstadoPendiente {
  accion: AccionEstadoVisita;
  firma: DatosFirmaVisita | null;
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

/**
 * Cambio de estado de la visita: Enviar a revisión, Pasar a firma, Devolver y Firmar.
 *
 * Cada botón abre primero el modal de confirmación (`pedir`); al confirmar, `ejecutar` llama a
 * saul3, que valida el estado, el usuario, el permiso y el barrio/comuna. Aquí solo se muestra
 * el resultado. También guarda el «Comentario interno», que viaja con el cambio, y la lista
 * «Estado final de visita» que pide Firmar.
 *
 * Se provee en el componente Gestion (`providers`): cada pantalla tiene su propio estado.
 */
@Injectable()
export class CambioEstadoVisitaService {
  private readonly visitaService = inject(VisitaService);
  private readonly permisos = inject(PermisosService);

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
    const fecha =
      pendiente.accion === 'firmar' ? (pendiente.firma?.fechaNuevaVisita ?? null) : null;
    return fecha
      ? {
          ...base,
          mensaje: `${base.mensaje} Se creará una nueva visita para el ${isoACalendario(fecha)}.`,
        }
      : base;
  });
  /** Opciones de «Estado final de visita»; solo se consultan si el usuario puede firmar. */
  readonly estadosFinales = signal<EstadoFinalVisita[]>([]);

  /** Abre el modal de confirmación, salvo que ya haya un cambio en curso. */
  pedir(accion: AccionEstadoVisita, firma: DatosFirmaVisita | null): void {
    if (this.cambiandoEstado()) {
      return;
    }
    this.cambioEstadoPorConfirmar.set({ accion, firma });
  }

  cancelar(): void {
    this.cambioEstadoPorConfirmar.set(null);
  }

  /** Cierra el modal y devuelve el cambio confirmado; `null` si no hay o si ya hay uno en curso. */
  tomarConfirmado(): CambioEstadoPendiente | null {
    const pendiente = this.cambioEstadoPorConfirmar();
    this.cambioEstadoPorConfirmar.set(null);
    return this.cambiandoEstado() ? null : pendiente;
  }

  /**
   * Cambia el estado en saul3. Si sale bien, limpia el comentario y llama `alTerminar` con el
   * mensaje de saul3 (la gestión lo muestra y vuelve a consultar la visita) antes de soltar los
   * botones. Devuelve el mensaje de error, o `null` si salió bien.
   */
  async ejecutar(
    idVisita: number,
    { accion, firma }: CambioEstadoPendiente,
    alTerminar: (mensaje: string) => Promise<void>,
  ): Promise<string | null> {
    this.cambiandoEstado.set(true);
    try {
      const respuesta = await firstValueFrom(
        this.visitaService.cambiarEstado(idVisita, accion, this.comentarioInterno().trim(), firma),
      );
      if (!respuesta?.success) {
        return (
          respuesta?.msg || respuesta?.message || 'No fue posible cambiar el estado de la visita.'
        );
      }
      this.comentarioInterno.set('');
      await alTerminar(
        respuesta.msg || respuesta.message || 'El estado de la visita se actualizó.',
      );
      return null;
    } catch (error) {
      diagnostico('error', 'No se pudo cambiar el estado de la visita', error);
      return mensajeErrorCambioEstado(error);
    } finally {
      this.cambiandoEstado.set(false);
    }
  }

  /** La lista de estados finales solo hace falta cuando el usuario puede firmar esta visita. */
  cargarEstadosFinales(visita: VisitaDetalle, alFallar: (mensaje: string) => void): void {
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
        diagnostico('error', 'No se pudo consultar el estado final de visita', error);
        alFallar('No se pudo cargar la lista «Estado final de visita». Recargue la página.');
      },
    });
  }
}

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
