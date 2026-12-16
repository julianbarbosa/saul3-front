import { VisitaCampo } from '../../../core/interfaces/visita.interface';
import {
  controlCampo,
  esDireccion,
  fechaParaGuardar,
  labelCampo,
  opcionesSelect,
  tipoInput,
  valorCampo,
  valorFecha,
  valorInput,
} from './campo-visita';

function campoTexto(id: number, codigo: string, nombre: string, valor: string | null): VisitaCampo {
  return {
    id,
    codigo,
    nombre,
    tipo: 'texto-min',
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
  };
}

const conTipo = (tipo: string, valor: string | null = ''): VisitaCampo => ({
  ...campoTexto(1, 'v_campo', 'Campo', valor),
  tipo,
});

describe('campo-visita: control de cada campo', () => {
  it('usa el plugin de dirección en campos de texto cuyo código contiene «direccion»', () => {
    const direccionProyecto = campoTexto(23, 'v15_direccion_proyecto', 'Dirección proyecto', '');
    const direccionConTilde = campoTexto(24, 'v13_dirección_proyecto', 'Dirección', '');
    const observacion = campoTexto(25, 'v15_observacion', 'Observación', '');
    const fechaDireccion = { ...campoTexto(26, 'v15_direccion_fecha', 'Fecha', ''), tipo: 'fecha' };

    const direccionPredio = {
      ...campoTexto(27, 'v1_direccion', 'Dirección del Predio', ''),
      tipo: 'texto-largo',
    };

    expect(esDireccion(direccionPredio)).toBe(true);
    expect(esDireccion(direccionProyecto)).toBe(true);
    expect(esDireccion(direccionConTilde)).toBe(true);
    expect(esDireccion(observacion)).toBe(false);
    expect(esDireccion(fechaDireccion)).toBe(false);
    expect(controlCampo(direccionProyecto)).toBe('direccion');
  });

  it('elige el control por tipo; el barrio y la dirección van primero', () => {
    expect(controlCampo(campoTexto(1, 'v6_nombre_barrio', 'Nombre barrio', ''))).toBe('barrio');
    expect(controlCampo(conTipo('select-one'))).toBe('select');
    expect(controlCampo(conTipo('imagen'))).toBe('imagen');
    expect(controlCampo(conTipo('fecha'))).toBe('fecha');
    expect(controlCampo(conTipo('texto-largo'))).toBe('texto-largo');
    expect(controlCampo(conTipo('hora'))).toBe('input');
    expect(controlCampo(conTipo('numero'))).toBe('input');
  });

  it('usa el input nativo que corresponde al tipo de SAUL', () => {
    expect(tipoInput(conTipo('hora'))).toBe('time');
    expect(tipoInput(conTipo('numero'))).toBe('number');
    expect(tipoInput(conTipo('decimal'))).toBe('number');
    expect(tipoInput(conTipo('texto-min'))).toBe('text');
  });
});

describe('campo-visita: valores', () => {
  it('muestra el label y si no viene el nombre', () => {
    expect(labelCampo({ ...conTipo('texto-min'), label: ' Propietario ' })).toBe('Propietario');
    expect(labelCampo({ ...conTipo('texto-min'), label: '  ' })).toBe('Campo');
  });

  it('convierte el valor guardado al formato de cada control', () => {
    expect(valorCampo(conTipo('numero', null))).toBe('');
    expect(valorCampo({ ...conTipo('numero'), valor: 12 })).toBe('12');
    expect(valorInput(conTipo('hora', '2:30 PM'))).toBe('14:30');
    expect(valorFecha(conTipo('fecha', '2026-10-20'))).toBe('20/10/2026');
  });

  it('guarda la fecha solo cuando está completa y cambió', () => {
    const fecha = conTipo('fecha', '2026-10-20');
    expect(fechaParaGuardar(fecha, '20/10/20')).toBeNull();
    expect(fechaParaGuardar(fecha, '20/10/2026')).toBeNull();
    expect(fechaParaGuardar(fecha, '21/10/2026')).toBe('2026-10-21');
  });

  it('conserva en la lista un valor guardado que no está en el dominio, salvo «0»', () => {
    const dominio = [{ value: '1', label: 'Uno' }];
    const conDominio = (valor: string) => ({
      ...conTipo('select-one', valor),
      opcionesDominio: dominio,
    });

    expect(opcionesSelect(conDominio('7'))).toEqual([{ value: '7', label: '7' }, ...dominio]);
    expect(opcionesSelect(conDominio('0'))).toEqual(dominio);
    expect(opcionesSelect(conDominio('1'))).toEqual(dominio);
    expect(opcionesSelect({ ...conTipo('select-one'), dominio: 'siono' })).toEqual(['Si', 'No']);
    expect(opcionesSelect(conTipo('select-one', 'Otro'))).toEqual(['Otro']);
  });
});
