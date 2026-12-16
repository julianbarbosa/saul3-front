import { VisitaCampo } from '../../../core/interfaces/visita.interface';
import {
  comunaDeCodigoBarrio,
  esCampoBarrio,
  esCampoCodigoBarrio,
  esCampoComuna,
  opcionesBarrio,
  seleccionDeBarrio,
} from './barrio-visita';

/** Campo como llega de `itemvisita`: label = parametro.label (puede no venir). */
const campoItem = (
  id: number,
  codigo: string,
  nombre: string,
  label: string | null = null,
): VisitaCampo => ({
  id,
  codigo,
  nombre,
  label,
  tipo: 'texto-min',
  dominio: null,
  opciones: null,
  descripcion: null,
  soloLectura: false,
  valor: '',
});

const BARRIOS = [
  { idbarrio: 1, nombre: 'San Fernando', codigo: '1904' },
  { idbarrio: 2, nombre: 'El Peñón', codigo: ' 0306 ' },
  { idbarrio: 3, nombre: 'Sin código', codigo: '' },
];

describe('barrio-visita', () => {
  it('muestra la lista de barrios en todos los formularios (datos reales de itemvisita)', () => {
    const barrios = [
      campoItem(30, 'v5_nombre_barrio', 'Nombre barrio', 'BARRIO O URBANIZACIÓN'),
      campoItem(31, 'v6_nombre_barrio', 'Nombre barrio'),
      campoItem(32, 'v13_nombre_barrio', 'Nombre barrio'),
      campoItem(33, 'v15_nombre_barrio', 'Barrio', 'BARRIO O URBANIZACIÓN'),
    ];
    const otros = [
      campoItem(34, 'v5_codigo_barrio', 'Codigo barrio', 'Código de barrio'),
      campoItem(35, 'v6_codigo_barrio', 'Codigo barrio'),
      campoItem(36, 'tipo_urbanizacion', 'Tipo Urbanización'),
      campoItem(37, 'barrio_sector', 'Barrio o Sector'),
      campoItem(38, 'comuna_corregimiento', 'Comuna o Corregimiento'),
    ];

    for (const campo of barrios) {
      expect(esCampoBarrio(campo), campo.codigo).toBe(true);
    }
    for (const campo of otros) {
      expect(esCampoBarrio(campo), campo.codigo).toBe(false);
    }
  });

  it('reconoce «Codigo barrio» y «Comuna» sin confundirlos con «Comuna o Corregimiento»', () => {
    expect(
      esCampoCodigoBarrio(campoItem(1, 'v5_codigo_barrio', 'Codigo barrio', 'Código de barrio')),
    ).toBe(true);
    expect(esCampoComuna(campoItem(2, 'v6_comuna', 'Comuna'))).toBe(true);
    expect(esCampoComuna(campoItem(3, 'comuna_corregimiento', 'Comuna o Corregimiento'))).toBe(
      false,
    );
  });

  it('conserva como opción un barrio guardado que ya no está en catastro', () => {
    expect(opcionesBarrio(BARRIOS, 'San Fernando')).toEqual([
      'San Fernando',
      'El Peñón',
      'Sin código',
    ]);
    expect(opcionesBarrio(BARRIOS, 'Barrio viejo')[0]).toBe('Barrio viejo');
    expect(opcionesBarrio(BARRIOS, '')).toHaveLength(3);
  });

  it('saca la comuna de los dos primeros dígitos del código', () => {
    expect(comunaDeCodigoBarrio('1904')).toBe('19');
    expect(comunaDeCodigoBarrio('0608')).toBe('6');
    expect(comunaDeCodigoBarrio('9')).toBe('');
    expect(comunaDeCodigoBarrio('AB12')).toBe('');
  });

  it('arma la selección con código y comuna, vacíos si el barrio no está en catastro', () => {
    expect(seleccionDeBarrio(BARRIOS, 'San Fernando')).toEqual({
      nombre: 'San Fernando',
      codigo: '1904',
      comuna: '19',
    });
    expect(seleccionDeBarrio(BARRIOS, 'El Peñón')).toEqual({
      nombre: 'El Peñón',
      codigo: '0306',
      comuna: '3',
    });
    expect(seleccionDeBarrio(BARRIOS, 'Barrio viejo')).toEqual({
      nombre: 'Barrio viejo',
      codigo: '',
      comuna: '',
    });
  });
});
