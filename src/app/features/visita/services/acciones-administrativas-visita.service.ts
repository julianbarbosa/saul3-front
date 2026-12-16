import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

import {
  AccionAdministrativaVisita,
  VisitaAccionRespuesta,
} from '../../../core/interfaces/visita.interface';
import { diagnostico } from '../../../core/diagnostico';
import { VisitaService } from '../../../core/services/visita.service';
import { VarianteBoton } from '../../../shared/components/button/button';

/** Mismas reglas de saul3 (CambiarRadicadoVisitaDTO y MotivoAccionVisitaDTO). */
export const RADICADO_MINIMO = 16;
export const RADICADO_MAXIMO = 18;
export const MOTIVO_MINIMO = 10;
export const MOTIVO_MAXIMO = 1000;

/** Textos del modal de cada acción y qué pasa después. */
export interface ConfiguracionAccionAdministrativa {
  titulo: string;
  mensaje: string;
  /** Texto del botón que ejecuta la acción. */
  boton: string;
  /** Mismo color del botón en «Acciones de la visita». */
  variante: VarianteBoton;
  /** Solo «Cambiar radicado» pide el número nuevo. */
  pideRadicado: boolean;
  /** Después de anular, la visita ya no se gestiona aquí: se vuelve a la bandeja. */
  vuelveABandeja: boolean;
}

/** Resultado de `confirmar`: lo muestra la gestión. */
export interface ResultadoAccionAdministrativa {
  exito: boolean;
  mensaje: string;
  vuelveABandeja: boolean;
}

const CONFIGURACION: Readonly<
  Record<AccionAdministrativaVisita, ConfiguracionAccionAdministrativa>
> = {
  'cambiar-radicado': {
    titulo: 'Cambiar radicado',
    mensaje:
      'Escriba el nuevo número de radicado de la solicitud y el motivo del cambio. ' +
      'El radicado es de la solicitud, así que cambia para todas sus visitas.',
    boton: 'Cambiar radicado',
    variante: 'primario',
    pideRadicado: true,
    vuelveABandeja: false,
  },
  'anular-asignacion': {
    titulo: 'Anular asignación',
    mensaje:
      'La visita quedará pendiente por asignar y sin visitador. Escriba el motivo de la anulación.',
    boton: 'Anular asignación',
    variante: 'advertencia',
    pideRadicado: false,
    vuelveABandeja: true,
  },
  'anular-visita': {
    titulo: 'Anular visita',
    mensaje:
      'La visita quedará anulada y no se podrá seguir gestionando. Escriba el motivo de la anulación.',
    boton: 'Anular visita',
    variante: 'peligro',
    pideRadicado: false,
    vuelveABandeja: true,
  },
};

const MENSAJE_ERROR_GENERICO =
  'No fue posible completar la acción sobre la visita. Intente de nuevo.';

/**
 * Acciones administrativas de la visita: Cambiar radicado, Anular asignación y Anular visita.
 *
 * Cada botón abre un modal (`pedir`) que pide el motivo (y el radicado nuevo, si aplica). Al
 * confirmar se valida aquí lo mismo que en saul3 y se llama la ruta; saul3 vuelve a validar el
 * permiso, el estado de la visita y los datos. Aquí solo se muestra el resultado.
 *
 * Se provee en el componente Gestion (`providers`): cada pantalla tiene su propio estado.
 */
@Injectable()
export class AccionesAdministrativasVisitaService {
  private readonly visitaService = inject(VisitaService);

  /** Acción que espera confirmación en el modal; null = modal cerrado. */
  readonly accionPorConfirmar = signal<AccionAdministrativaVisita | null>(null);
  readonly radicado = signal('');
  readonly motivo = signal('');
  /** Se activa al pulsar el botón de la acción, para marcar en rojo lo que falte. */
  readonly validar = signal(false);
  /** true mientras saul3 hace la acción (evita dobles clics). */
  readonly ejecutando = signal(false);

  readonly configuracion = computed<ConfiguracionAccionAdministrativa | null>(() => {
    const accion = this.accionPorConfirmar();
    return accion === null ? null : CONFIGURACION[accion];
  });
  /** Mensaje del campo, o '' si está bien. */
  readonly errorRadicado = computed(() => errorRadicado(this.radicado()));
  readonly errorMotivo = computed(() => errorMotivo(this.motivo()));

  /** Abre el modal. «Cambiar radicado» arranca con el radicado actual de la solicitud. */
  pedir(accion: AccionAdministrativaVisita, radicadoActual: string | null = null): void {
    if (this.ejecutando()) {
      return;
    }
    this.radicado.set(accion === 'cambiar-radicado' ? (radicadoActual ?? '').trim() : '');
    this.motivo.set('');
    this.validar.set(false);
    this.accionPorConfirmar.set(accion);
  }

  cancelar(): void {
    if (!this.ejecutando()) {
      this.accionPorConfirmar.set(null);
    }
  }

  /**
   * Valida y llama a saul3. Devuelve `null` si falta un dato (el modal sigue abierto con los
   * campos en rojo) o si ya hay una acción en curso; si no, cierra el modal y devuelve el resultado.
   */
  async confirmar(idVisita: number): Promise<ResultadoAccionAdministrativa | null> {
    const accion = this.accionPorConfirmar();
    if (accion === null || this.ejecutando()) {
      return null;
    }
    const configuracion = CONFIGURACION[accion];
    this.validar.set(true);
    if (this.errorMotivo() !== '' || (configuracion.pideRadicado && this.errorRadicado() !== '')) {
      return null;
    }

    this.ejecutando.set(true);
    try {
      const respuesta = await firstValueFrom(this.llamar(accion, idVisita));
      if (!respuesta?.success) {
        return this.resultado(
          false,
          respuesta?.msg || respuesta?.message || MENSAJE_ERROR_GENERICO,
        );
      }
      return this.resultado(
        true,
        respuesta.msg || respuesta.message || 'La acción se completó.',
        configuracion.vuelveABandeja,
      );
    } catch (error) {
      diagnostico('error', 'No se pudo hacer la acción administrativa de la visita', error);
      return this.resultado(false, mensajeError(error));
    } finally {
      this.ejecutando.set(false);
    }
  }

  private llamar(
    accion: AccionAdministrativaVisita,
    idVisita: number,
  ): Observable<VisitaAccionRespuesta> {
    const motivo = this.motivo().trim();
    switch (accion) {
      case 'cambiar-radicado':
        return this.visitaService.cambiarRadicado(idVisita, this.radicado().trim(), motivo);
      case 'anular-asignacion':
        return this.visitaService.anularAsignacion(idVisita, motivo);
      case 'anular-visita':
        return this.visitaService.anularVisita(idVisita, motivo);
    }
  }

  /** Cierra el modal: el resultado (éxito o error) lo muestra la gestión. */
  private resultado(
    exito: boolean,
    mensaje: string,
    vuelveABandeja = false,
  ): ResultadoAccionAdministrativa {
    this.accionPorConfirmar.set(null);
    return { exito, mensaje, vuelveABandeja };
  }
}

export function errorRadicado(valor: string): string {
  const radicado = valor.trim();
  if (radicado === '') {
    return 'Debe escribir el número de radicado.';
  }
  const patron = new RegExp(`^\\d{${RADICADO_MINIMO},${RADICADO_MAXIMO}}$`);
  return patron.test(radicado)
    ? ''
    : `El radicado debe tener solo números, de ${RADICADO_MINIMO} a ${RADICADO_MAXIMO} dígitos.`;
}

export function errorMotivo(valor: string): string {
  const motivo = valor.trim();
  if (motivo === '') {
    return 'Debe escribir el motivo.';
  }
  if (motivo.length < MOTIVO_MINIMO) {
    return `El motivo debe tener al menos ${MOTIVO_MINIMO} caracteres.`;
  }
  if (motivo.length > MOTIVO_MAXIMO) {
    return `El motivo no puede superar ${MOTIVO_MAXIMO} caracteres.`;
  }
  return '';
}

/** Mensaje de saul3 (`msg`, o `message` en los errores de validación) o uno genérico. */
function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error as { msg?: string; message?: string } | null;
    if (cuerpo?.msg || cuerpo?.message) {
      return (cuerpo.msg || cuerpo.message) as string;
    }
    if (error.status === 403) {
      return 'No tiene permiso para esta acción.';
    }
  }
  return MENSAJE_ERROR_GENERICO;
}
