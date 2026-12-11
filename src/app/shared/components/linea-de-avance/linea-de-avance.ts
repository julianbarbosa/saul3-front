import { Component, ContentChild, EventEmitter, Input, Output, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

import { Button } from '../button/button';

/** Lo mínimo que la línea de avance necesita de cada paso. El módulo puede agregar más datos. */
export interface PasoLineaAvance {
  id: number | string;
  nombre: string;
}

export type EstadoPaso = 'actual' | 'hecho' | 'pendiente';

/** Contexto del `<ng-template>` del contenido: `let-paso` y `let-indice="indice"`. */
export interface ContextoPasoLineaAvance<T extends PasoLineaAvance = PasoLineaAvance> {
  $implicit: T;
  indice: number;
}

/** Estado de un paso a partir del paso abierto y de los ya completados. */
export function calcularEstadoPaso(
  indice: number,
  pasoActual: number,
  pasosHechos: ReadonlySet<number>,
): EstadoPaso {
  if (indice === pasoActual) {
    return 'actual';
  }
  return pasosHechos.has(indice) ? 'hecho' : 'pendiente';
}

const TEXTO_ESTADO: Record<EstadoPaso, string> = {
  actual: 'paso actual',
  hecho: 'completado',
  pendiente: 'pendiente',
};

/**
 * Pasos numerados verticales (KIT UI SAUL3, pág. 12): solo un paso abierto a la vez.
 *
 * Solo dibuja. Quien lo usa decide qué paso está abierto, cuáles están hechos y si se
 * puede avanzar (validación): escucha `abrir` y `continuar` y actualiza sus entradas.
 *
 * El contenido de cada paso se pasa con un `<ng-template let-paso let-indice="indice">`.
 * Los pasos cerrados se ocultan con `[hidden]` (no se destruyen) para no perder sus valores.
 */
@Component({
  selector: 'app-linea-de-avance',
  imports: [Button, NgTemplateOutlet],
  templateUrl: './linea-de-avance.html',
  styleUrl: './linea-de-avance.css',
})
export class LineaDeAvance {
  @Input({ required: true }) pasos: readonly PasoLineaAvance[] = [];
  /** Índice del paso abierto. */
  @Input() pasoActual = 0;
  /** Índices de los pasos completados. */
  @Input() pasosHechos: ReadonlySet<number> = new Set();
  /** Prefijo de los id del DOM: el paso queda como `{prefijoId}-{paso.id}` (para hacer scroll). */
  @Input() prefijoId = 'linea-avance-paso';
  @Input() textoContinuar = 'Continuar';

  /** El usuario pulsó el encabezado de un paso. */
  @Output() abrir = new EventEmitter<number>();
  /** El usuario pulsó «Continuar» en un paso (no aparece en el último). */
  @Output() continuar = new EventEmitter<number>();

  @ContentChild(TemplateRef) contenido: TemplateRef<ContextoPasoLineaAvance> | null = null;

  estado(indice: number): EstadoPaso {
    return calcularEstadoPaso(indice, this.pasoActual, this.pasosHechos);
  }

  textoEstado(indice: number): string {
    return TEXTO_ESTADO[this.estado(indice)];
  }

  idPaso(paso: PasoLineaAvance): string {
    return `${this.prefijoId}-${paso.id}`;
  }

  idCuerpo(paso: PasoLineaAvance): string {
    return `${this.prefijoId}-cuerpo-${paso.id}`;
  }
}
