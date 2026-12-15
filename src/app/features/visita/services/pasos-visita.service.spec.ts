import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { VisitaCampo, VisitaCategoria } from '../../../core/interfaces/visita.interface';
import { PasosVisitaService } from './pasos-visita.service';

function campo(id: number, requerido: boolean, valor: string | null = ''): VisitaCampo {
  return {
    id,
    codigo: `c${id}`,
    nombre: `Campo ${id}`,
    tipo: 'texto-min',
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
    requerido,
  };
}

function categoria(id: number, campos: VisitaCampo[]): VisitaCategoria {
  return { id, nombre: `Categoría ${id}`, campos } as VisitaCategoria;
}

describe('PasosVisitaService', () => {
  let servicio: PasosVisitaService;
  const categorias = signal<VisitaCategoria[]>([]);
  const muestraAdjuntos = signal(true);
  const muestraObservaciones = signal(true);
  let soloLectura: Set<VisitaCampo>;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [PasosVisitaService] });
    servicio = TestBed.inject(PasosVisitaService);
    soloLectura = new Set();
    muestraAdjuntos.set(true);
    muestraObservaciones.set(true);
    servicio.conectar({
      categorias,
      muestraAdjuntos,
      muestraObservaciones,
      soloLectura: (c) => soloLectura.has(c),
      tieneValor: (c) => String(c.valor ?? '').trim() !== '',
    });
  });

  afterEach(() => vi.useRealTimers());

  it('arma los pasos: Mapa, categorías y al final Adjuntos y Observaciones', () => {
    categorias.set([categoria(11, []), categoria(12, [])]);
    expect(servicio.pasos().map((paso) => paso.tipo)).toEqual([
      'mapa',
      'categoria',
      'categoria',
      'adjuntos',
      'observaciones',
    ]);

    muestraAdjuntos.set(false);
    muestraObservaciones.set(false);
    expect(servicio.pasos().map((paso) => paso.id)).toEqual([0, 11, 12]);
  });

  it('«Continuar» no avanza si faltan obligatorios editables y avanza cuando están llenos', () => {
    const titular = campo(1, true);
    const bloqueado = campo(2, true);
    soloLectura.add(bloqueado);
    categorias.set([categoria(11, [titular, bloqueado, campo(3, false)])]);

    servicio.continuarPaso(1);
    expect(servicio.pasoActual()).toBe(0);
    expect(servicio.obligatoriosPendientes(categorias()[0])).toEqual([titular]);
    expect(servicio.validarCampo(titular)).toBe(true);

    titular.valor = 'Ana';
    servicio.continuarPaso(1);
    expect(servicio.pasoActual()).toBe(2);
    expect(servicio.estadoPaso(1)).toBe('hecho');
  });

  it('validarFormulario abre la categoría del primer pendiente', () => {
    const pendiente = campo(5, true);
    categorias.set([categoria(11, [campo(4, true, 'ok')]), categoria(12, [pendiente])]);

    expect(servicio.validarFormulario()).toBe(false);
    expect(servicio.pasoActual()).toBe(2);
    expect(servicio.categoriaActivaId).toBe(12);

    pendiente.valor = 'listo';
    expect(servicio.validarFormulario()).toBe(true);
  });

  it('reiniciar vuelve al primer paso sin pasos hechos ni categorías validadas', () => {
    categorias.set([categoria(11, [campo(1, true)])]);
    servicio.continuarPaso(0);
    servicio.validarFormulario();

    servicio.reiniciar();

    expect(servicio.pasoActual()).toBe(0);
    expect(servicio.pasosHechos().size).toBe(0);
    expect(servicio.categoriasValidadas().size).toBe(0);
  });

  it('en modo Horizontal recorre el Mapa y las categorías con Anterior y Siguiente', () => {
    categorias.set([categoria(11, []), categoria(12, [])]);
    servicio.onVisualizacionChange('Horizontal');

    expect(servicio.esCategoriaMapaHorizontal).toBe(true);
    expect(servicio.puedeIrCategoriaAnterior).toBe(false);

    servicio.irCategoriaSiguiente();
    servicio.irCategoriaSiguiente();
    expect(servicio.categoriaHorizontalActual?.id).toBe(12);
    expect(servicio.categoriaActivaId).toBe(12);
    expect(servicio.puedeIrCategoriaSiguiente).toBe(false);
    expect(servicio.indiceCategoriaHorizontalVisible).toBe(3);

    servicio.irACategoria(servicio.categoriaMapaId);
    expect(servicio.esCategoriaMapaHorizontal).toBe(true);
  });
});
