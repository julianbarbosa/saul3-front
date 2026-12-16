import { VisitaCampo, VisitaCategoria } from '../../../core/interfaces/visita.interface';
import { areaDesdeDimensiones, emparejarDimensionArea } from './dimension-area';

function campo(
  id: number,
  codigo: string,
  valor: string | null = '',
  tipo = 'texto-min',
): VisitaCampo {
  return {
    id,
    codigo,
    nombre: codigo,
    tipo,
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
  };
}

function categoriaConTabla(
  encabezados: string[],
  filas: (VisitaCampo | null)[][],
): VisitaCategoria {
  return {
    id: 5,
    nombre: 'Datos Presuntas Infracciones',
    posicion: 1,
    descripcion: null,
    creadoEn: null,
    actualizadoEn: null,
    campos: filas.flat().filter((c): c is VisitaCampo => c !== null),
    tabla: {
      encabezados,
      tituloIndependiente: true,
      filas: filas.map((celdas, i) => ({ titulo: `Infracción ${i + 1}`, celdas })),
    },
  } as VisitaCategoria;
}

describe('dimension-area: emparejar «Dimensiones» con «Área»', () => {
  it('une en cada fila la columna «Dimensiones» con la de «Área (m2)» por su encabezado', () => {
    const dimension1 = campo(1, 'x1');
    const area1 = campo(2, 'x2');
    const dimension2 = campo(3, 'x3');
    const area2 = campo(4, 'x4');
    const categoria = categoriaConTabla(
      ['Ítem', 'Dimensiones', 'Área (m2)'],
      [
        [dimension1, area1],
        [dimension2, area2],
      ],
    );

    const pares = emparejarDimensionArea([categoria]);

    expect([...pares.entries()].map(([id, area]) => [id, area.id])).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('también reconoce las columnas por el código del campo y busca las tablas de los bloques', () => {
    const dimension = campo(7, 'infraccion1_dimensiones');
    const area = campo(8, 'infraccion1_areas');
    const tabla = categoriaConTabla(['Ítem', 'Medidas', 'Resultado'], [[dimension, area]]).tabla;
    const categoria = {
      ...categoriaConTabla([], []),
      tabla: null,
      bloques: [{ tabla, campos: [] }],
    };

    expect(emparejarDimensionArea([categoria]).get(7)?.id).toBe(8);
  });

  it('no empareja una fila sin «Área» ni celdas vacías', () => {
    const categoria = categoriaConTabla(
      ['Ítem', 'Dimensiones', 'Observación'],
      [
        [campo(1, 'a'), campo(2, 'b')],
        [null, null],
      ],
    );

    expect(emparejarDimensionArea([categoria]).size).toBe(0);
  });
});

describe('dimension-area: área de la fila', () => {
  it('calcula el área en el formato del campo «Área»', () => {
    const dimension = campo(1, 'd', '(11,00 x 59,70) - 2');

    expect(areaDesdeDimensiones(dimension, campo(2, 'a'))).toEqual({
      estado: 'ok',
      area: '654,70',
    });
    expect(areaDesdeDimensiones(dimension, campo(2, 'a', '', 'decimal'))).toEqual({
      estado: 'ok',
      area: '654.70',
    });
  });

  it('dimensiones vacías dejan el área vacía y un texto inválido devuelve el error', () => {
    expect(areaDesdeDimensiones(campo(1, 'd', ''), campo(2, 'a'))).toEqual({
      estado: 'ok',
      area: '',
    });
    expect(areaDesdeDimensiones(campo(1, 'd', 'diez por veinte'), campo(2, 'a')).estado).toBe(
      'error',
    );
  });
});
