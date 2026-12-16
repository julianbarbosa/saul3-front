import {
  VisitaCampo,
  VisitaCategoria,
  VisitaTabla,
} from '../../../core/interfaces/visita.interface';
import {
  bloquesCampos,
  bloquesCategoria,
  camposFueraDeTabla,
  claseColumna,
  columnaTitulo,
  encabezadosVisibles,
  esTablaCompacta,
  etiquetaAccesible,
  etiquetaAdicional,
  etiquetaColumna,
  memorizar,
} from './distribucion-campos';

function campoImagen(
  id: number,
  codigo: string,
  nombre: string,
  valor: string | null,
): VisitaCampo {
  return {
    id,
    codigo,
    nombre,
    tipo: 'imagen',
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
  };
}

function campoTexto(id: number, codigo: string, nombre: string, valor: string): VisitaCampo {
  return { ...campoImagen(id, codigo, nombre, valor), tipo: 'texto-min' };
}

function tabla(encabezados: string[], titulos: string[], tituloIndependiente = true): VisitaTabla {
  return {
    encabezados,
    tituloIndependiente,
    filas: titulos.map((titulo) => ({ titulo, celdas: [] })),
  } as VisitaTabla;
}

describe('distribucion-campos: registros fotográficos', () => {
  it('agrupa cada imagen con su descripción opcional, sin mirar el código', () => {
    const portada = campoImagen(1, 'foto_portada', 'Portada', null);
    const lateral = campoImagen(2, 'img_lado_a', 'Lateral', 'a.png');
    const notaLateral = campoTexto(3, 'obs_x', 'Nota lateral', 'izquierda');
    const trasera = campoImagen(4, 'zz_9', 'Trasera', null);
    const notaTrasera = campoTexto(5, 'comentario', 'Nota trasera', '');
    const final = campoImagen(6, 'ultima', 'Final', null);
    const suelto = { ...campoTexto(7, 'k', 'Fecha', ''), tipo: 'fecha' };
    const campos = [suelto, portada, lateral, notaLateral, trasera, notaTrasera, final];

    const bloques = bloquesCampos(campos);

    expect(bloques.map((bloque) => bloque.campos.map((campo) => campo.id))).toEqual([[7], []]);
    expect(
      bloques[1].filas.map((fila) => fila.map((celda) => [celda.campo.id, celda.clase])),
    ).toEqual([
      [
        [1, 'col-12 col-md-6 order-md-1'],
        [2, 'col-12 col-md-6 order-md-2'],
        [3, 'col-12 col-md-6 order-md-4 offset-md-6'],
      ],
      [
        [4, 'col-12 col-md-6 order-md-1'],
        [5, 'col-12 col-md-6 order-md-3'],
        [6, 'col-12 col-md-6 order-md-2'],
      ],
    ]);
  });

  it('pone cada descripción bajo su imagen aunque el formulario traiga primero las dos imágenes', () => {
    const imagen1 = campoImagen(1, 'v15_imagen_registro1', 'Imagen registro1', null);
    const imagen2 = campoImagen(2, 'v15_imagen_registro2', 'Imagen registro2', null);
    const descripcion1 = campoTexto(3, 'v15_descripcion_registro1', 'Descripcion registro 1', '');
    const descripcion2 = campoTexto(4, 'v15_descripcion_registro2', 'Descripcion registro 2', '');
    const imagen3 = campoImagen(5, 'v15_imagen_registro3', 'Imagen registro3', null);
    const imagen4 = campoImagen(6, 'v15_imagen_registro4', 'Imagen registro4', null);
    const descripcion3 = campoTexto(7, 'v15_descripcion_registro3', 'Descripcion registro 3', '');
    const descripcion4 = campoTexto(8, 'v15_descripcion_registro4', 'Descripcion registro 4', '');
    const campos = [
      imagen1,
      imagen2,
      descripcion1,
      descripcion2,
      imagen3,
      imagen4,
      descripcion3,
      descripcion4,
    ];

    const bloques = bloquesCampos(campos);

    expect(bloques).toHaveLength(1);
    expect(
      bloques[0].filas.map((fila) => fila.map((celda) => [celda.campo.id, celda.clase])),
    ).toEqual([
      [
        [1, 'col-12 col-md-6 order-md-1'],
        [3, 'col-12 col-md-6 order-md-3'],
        [2, 'col-12 col-md-6 order-md-2'],
        [4, 'col-12 col-md-6 order-md-4'],
      ],
      [
        [5, 'col-12 col-md-6 order-md-1'],
        [7, 'col-12 col-md-6 order-md-3'],
        [6, 'col-12 col-md-6 order-md-2'],
        [8, 'col-12 col-md-6 order-md-4'],
      ],
    ]);
  });

  it('deja un registro impar solo, con salto para que su descripción quede bajo la imagen', () => {
    const [bloque] = bloquesCampos([
      campoImagen(1, 'v13_imagen_registro5', 'FOTO No. 5', null),
      campoTexto(2, 'v13_descripcion_registro5', 'Descripción FOTO No. 5', ''),
    ]);

    expect(bloque.filas).toEqual([
      [
        {
          campo: expect.objectContaining({ id: 1 }),
          clase: 'col-12 col-md-6 order-md-1',
          salto: false,
        },
        {
          campo: expect.objectContaining({ id: 2 }),
          clase: 'col-12 col-md-6 order-md-3',
          salto: true,
        },
      ],
    ]);
  });

  it('un texto largo va a lo ancho y los demás campos en media fila', () => {
    expect(claseColumna({ ...campoTexto(1, 'obs', 'Obs', ''), tipo: 'texto-largo' })).toBe(
      'col-12',
    );
    expect(claseColumna(campoTexto(2, 'a', 'A', ''))).toBe('col-12 col-md-6');
  });
});

describe('distribucion-campos: categorías y tablas', () => {
  it('sin bloques de la API pone primero la tabla y después los campos que no están en ella', () => {
    const enTabla = campoTexto(1, 'a', 'A', '');
    const suelto = campoTexto(2, 'b', 'B', '');
    const categoria = {
      campos: [enTabla, suelto],
      tabla: {
        encabezados: ['A'],
        tituloIndependiente: false,
        filas: [{ titulo: '', celdas: [enTabla] }],
      },
    } as unknown as VisitaCategoria;

    expect(camposFueraDeTabla(categoria)).toEqual([suelto]);
    expect(bloquesCategoria(categoria).map((b) => [b.tabla !== null, b.campos])).toEqual([
      [true, []],
      [false, [suelto]],
    ]);
  });

  it('respeta los bloques que trae la API', () => {
    const bloques = [{ tabla: null, campos: [] }];
    expect(
      bloquesCategoria({ bloques, campos: [], tabla: null } as unknown as VisitaCategoria),
    ).toBe(bloques);
  });

  it('la columna de título solo aparece si la API la reserva y alguna fila la trae', () => {
    expect(columnaTitulo(tabla(['Ítem', 'Valor'], ['Impuesto']))).toBe('titulo');
    expect(columnaTitulo(tabla(['Ítem', 'Valor'], ['', ' ']))).toBeNull();
    expect(columnaTitulo(tabla(['Valor'], ['Impuesto'], false))).toBeNull();
  });

  it('sin columna de título oculta su encabezado y corre las etiquetas de las celdas', () => {
    const sinTitulos = tabla(['Ítem', 'Uno', 'Dos'], ['']);
    expect(encabezadosVisibles(sinTitulos)).toEqual(['Uno', 'Dos']);
    expect(etiquetaColumna(sinTitulos, 0)).toBe('Uno');
    expect(etiquetaColumna(sinTitulos, 5)).toBe('');
  });

  it('una tabla de hasta cuatro columnas visibles es compacta', () => {
    expect(esTablaCompacta(tabla(['Ítem', 'A', 'B', 'C'], ['x']))).toBe(true);
    expect(esTablaCompacta(tabla(['Ítem', 'A', 'B', 'C', 'D'], ['x']))).toBe(false);
  });

  it('las etiquetas no repiten el encabezado ni el título de la fila', () => {
    expect(etiquetaAdicional('Valor', 'valor ', 'Impuesto predial')).toBe('');
    expect(etiquetaAdicional('Valor en pesos', 'Valor', 'Impuesto predial')).toBe('Valor en pesos');
    expect(etiquetaAccesible('Impuesto predial', 'Valor', 'valor')).toBe('Impuesto predial, Valor');
  });
});

describe('memorizar', () => {
  it('calcula una vez por objeto y devuelve el mismo resultado', () => {
    let veces = 0;
    const contar = memorizar((lista: number[]) => {
      veces += 1;
      return lista.map((n) => n * 2);
    });
    const lista = [1, 2];

    expect(contar(lista)).toBe(contar(lista));
    expect(veces).toBe(1);
    expect(contar([1, 2])).toEqual([2, 4]);
    expect(veces).toBe(2);
  });
});
