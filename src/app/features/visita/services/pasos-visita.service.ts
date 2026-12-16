import { computed, Injectable, Signal, signal } from '@angular/core';

import { VisitaCampo, VisitaCategoria } from '../../../core/interfaces/visita.interface';
import {
  calcularEstadoPaso,
  EstadoPaso,
  PasoLineaAvance,
} from '../../../shared/components/linea-de-avance/linea-de-avance';

/** Qué pinta cada paso de la línea de avance. */
export type TipoPaso = 'mapa' | 'categoria' | 'adjuntos' | 'observaciones';

/**
 * Paso de la línea de avance (KIT UI SAUL3, pág. 12): el Mapa, cada categoría y al final
 * Archivos Adjuntos y Observaciones.
 */
export interface PasoFormulario extends PasoLineaAvance {
  id: number;
  tipo: TipoPaso;
  categoria: VisitaCategoria | null;
}

/** Lo que la gestión le entrega al servicio: el formulario y cómo saber si un campo falta. */
export interface FuentePasosVisita {
  categorias: Signal<VisitaCategoria[]>;
  /** «Archivos Adjuntos»: SAUL la oculta en las visitas anexo de LIOEP. */
  muestraAdjuntos: Signal<boolean>;
  /** «Observaciones»: aparece cuando ya se consultó el detalle de la visita. */
  muestraObservaciones: Signal<boolean>;
  soloLectura: (campo: VisitaCampo) => boolean;
  tieneValor: (campo: VisitaCampo) => boolean;
}

const SIN_FUENTE: FuentePasosVisita = {
  categorias: signal([]),
  muestraAdjuntos: signal(false),
  muestraObservaciones: signal(false),
  soloLectura: () => false,
  tieneValor: () => false,
};

/**
 * Navegación del formulario de visita (línea de avance) y validación de obligatorios.
 */
@Injectable()
export class PasosVisitaService {
  /** Id reservado para la categoría fija «Mapa» (no viene del API). */
  readonly categoriaMapaId = 0;
  readonly categoriaMapaNombre = 'Mapa';
  /** Ids reservados de los pasos fijos del final (negativos: no chocan con las categorías). */
  readonly pasoAdjuntosId = -1;
  readonly pasoObservacionesId = -2;

  private readonly fuente = signal<FuentePasosVisita>(SIN_FUENTE);

  /**
   * Campos obligatorios: los que el API marca con `requerido`
   * (columna `itemvisita.requerido` = 1 en la base de datos).
   */
  readonly camposRequeridos = computed<ReadonlySet<VisitaCampo>>(
    () =>
      new Set(
        this.categorias()
          .flatMap((categoria) => categoria.campos)
          .filter((campo) => campo.requerido === true),
      ),
  );

  /** Categoría a la que pertenece cada campo (para validar por paso). */
  private readonly categoriaPorCampo = computed<ReadonlyMap<VisitaCampo, number>>(
    () =>
      new Map(
        this.categorias().flatMap((categoria) =>
          categoria.campos.map((campo) => [campo, categoria.id]),
        ),
      ),
  );

  /** Categorías en las que ya se pidió validar: sus obligatorios vacíos se muestran en rojo. */
  readonly categoriasValidadas = signal<ReadonlySet<number>>(new Set());

  /**
   * Pasos de la línea de avance: el Mapa, las categorías en su orden y al final
   * Archivos Adjuntos (no aplica a las visitas anexo de LIOEP) y Observaciones.
   */
  readonly pasos = computed<PasoFormulario[]>(() => {
    const pasos: PasoFormulario[] = [
      { id: this.categoriaMapaId, nombre: this.categoriaMapaNombre, tipo: 'mapa', categoria: null },
      ...this.categorias().map((categoria) => ({
        id: categoria.id,
        nombre: categoria.nombre,
        tipo: 'categoria' as const,
        categoria,
      })),
    ];
    if (this.fuente().muestraAdjuntos()) {
      pasos.push({
        id: this.pasoAdjuntosId,
        nombre: 'Archivos Adjuntos',
        tipo: 'adjuntos',
        categoria: null,
      });
    }
    if (this.fuente().muestraObservaciones()) {
      pasos.push({
        id: this.pasoObservacionesId,
        nombre: 'Observaciones',
        tipo: 'observaciones',
        categoria: null,
      });
    }
    return pasos;
  });
  /** Paso abierto (índice en `pasos`). Solo uno a la vez, como en el KIT. */
  readonly pasoActual = signal(0);
  /**
   * Pasos que el usuario ya dejó con «Continuar». SAUL no guarda este estado: se pierde al recargar.
   * Los valores sí quedan guardados, porque cada campo se guarda al salir de él.
   */
  readonly pasosHechos = signal<ReadonlySet<number>>(new Set());

  conectar(fuente: FuentePasosVisita): void {
    this.fuente.set(fuente);
  }

  private categorias(): VisitaCategoria[] {
    return this.fuente().categorias();
  }

  /** Otra visita: se empieza desde el primer paso, sin pasos hechos ni categorías validadas. */
  reiniciar(): void {
    this.pasoActual.set(0);
    this.pasosHechos.set(new Set());
    this.categoriasValidadas.set(new Set());
  }

  /* ---------- Línea de avance ---------- */

  estadoPaso(indice: number): EstadoPaso {
    return calcularEstadoPaso(indice, this.pasoActual(), this.pasosHechos());
  }

  /** Categoría del paso que pinta la línea de avance; `null` en los pasos que no son categoría. */
  categoriaDePaso(paso: PasoLineaAvance): VisitaCategoria | null {
    return this.pasos().find((item) => item.id === paso.id)?.categoria ?? null;
  }

  /** Qué pinta el paso: el mapa, una categoría, los adjuntos o las observaciones. */
  tipoDePaso(paso: PasoLineaAvance): TipoPaso {
    return this.pasos().find((item) => item.id === paso.id)?.tipo ?? 'categoria';
  }

  /** Abre un paso (cualquiera, en cualquier orden) y lo lleva a la vista. */
  abrirPaso(indice: number): void {
    if (indice < 0 || indice >= this.pasos().length) {
      return;
    }
    this.pasoActual.set(indice);
    this.llevarPasoALaVista(indice);
  }

  /**
   * «Continuar»: si el paso tiene obligatorios vacíos, los marca en rojo, enfoca el primero
   * y no avanza. Si está completo, lo marca como hecho y abre el siguiente.
   */
  continuarPaso(indice: number): void {
    const categoria = this.pasos()[indice]?.categoria;
    if (categoria && !this.validarCategoria(categoria)) {
      return;
    }
    this.pasosHechos.update((hechos) => new Set(hechos).add(indice));
    this.abrirPaso(indice + 1);
  }

  private llevarPasoALaVista(indice: number): void {
    const paso = this.pasos()[indice];
    // Después de dibujar: el paso anterior se cerró y cambió la altura de la página.
    setTimeout(() => {
      document
        .getElementById(this.idSeccionCategoria(paso.id))
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ---------- Obligatorios ---------- */

  esRequerido(campo: VisitaCampo): boolean {
    return this.camposRequeridos().has(campo);
  }

  /** Mostrar el estado de validación aunque el usuario no haya pasado por el campo. */
  validarCampo(campo: VisitaCampo): boolean {
    const idCategoria = this.categoriaPorCampo().get(campo);
    return idCategoria !== undefined && this.categoriasValidadas().has(idCategoria);
  }

  /** Obligatorios editables y sin valor de una categoría, en orden de aparición. */
  obligatoriosPendientes(categoria: VisitaCategoria): VisitaCampo[] {
    const { soloLectura, tieneValor } = this.fuente();
    return categoria.campos.filter(
      (campo) => this.esRequerido(campo) && !soloLectura(campo) && !tieneValor(campo),
    );
  }

  /** Valida una categoría: muestra sus errores y enfoca el primer pendiente. `true` si está completa. */
  validarCategoria(categoria: VisitaCategoria): boolean {
    this.categoriasValidadas.update((ids) => new Set(ids).add(categoria.id));
    const primero = this.obligatoriosPendientes(categoria)[0];
    if (primero) {
      this.enfocarCampo(primero);
    }
    return !primero;
  }

  /**
   * Valida todo el formulario (para cerrar o enviar la visita). Abre la categoría del
   * primer obligatorio pendiente y lo enfoca. `true` solo si no falta ninguno.
   */
  validarFormulario(): boolean {
    const categorias = this.categorias();
    this.categoriasValidadas.set(new Set(categorias.map((categoria) => categoria.id)));
    const conPendientes = categorias.find(
      (categoria) => this.obligatoriosPendientes(categoria).length > 0,
    );
    if (!conPendientes) {
      return true;
    }
    this.pasoActual.set(this.pasos().findIndex((paso) => paso.id === conPendientes.id));
    this.enfocarCampo(this.obligatoriosPendientes(conPendientes)[0]);
    return false;
  }

  /** Después de dibujar: el paso o la categoría pudo haberse abierto en este mismo clic. */
  private enfocarCampo(campo: VisitaCampo): void {
    setTimeout(() => {
      const control = document.getElementById(`campo-${campo.id}`);
      control?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      control?.focus({ preventScroll: true });
    });
  }

  idSeccionCategoria(id: number): string {
    return `gestion-categoria-${id}`;
  }
}
