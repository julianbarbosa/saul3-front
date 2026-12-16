import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import {
  COMPONENTES_DIRECCION_VACIOS,
  DireccionNormalizada,
  DireccionSeleccionada,
} from '../../../core/interfaces/nomenclatura.interface';
import { NomenclaturaService } from '../../../core/services/nomenclatura.service';
import { InputDireccion } from './input-direccion';

const normalizada: DireccionNormalizada = {
  direccion: 'CL 47A OESTE 5C BIS 4',
  direccionVisual: 'Calle 47A Oeste # 5C BIS - 04',
  informacionAdicional: 'AP 301',
  componentes: {
    ...COMPONENTES_DIRECCION_VACIOS,
    via: 'CL',
    numeroVia: '47',
    letraVia: 'A',
    sectorVia: 'OESTE',
    numeroCruce: '5',
    letraCruce: 'C',
    bisCruce: true,
    placa: '4',
    informacionAdicional: 'AP 301',
  },
  estaRegistrada: false,
  coincidencias: [],
};

const nomenclaturaApi = {
  normalizar: vi.fn(),
  interpretar: vi.fn(),
  listarCatalogos: vi.fn(),
};

describe('InputDireccion', () => {
  let fixture: ComponentFixture<InputDireccion>;
  let component: InputDireccion;

  beforeEach(async () => {
    nomenclaturaApi.normalizar.mockReset().mockReturnValue(of(normalizada));
    nomenclaturaApi.interpretar.mockReset();
    nomenclaturaApi.listarCatalogos.mockReset().mockReturnValue(
      of({
        tipoVia: [{ estandar: 'CL', texto: 'Calle' }],
        letraVia: [],
        bisVia: [],
        sectorVia: [],
        tipoViaCruce: [],
        letraCruce: [],
        bisCruce: [],
        sectorCruce: [],
        complemento: [{ estandar: 'AP', texto: 'Apartamento' }],
      }),
    );

    await TestBed.configureTestingModule({
      imports: [InputDireccion],
      providers: [{ provide: NomenclaturaService, useValue: nomenclaturaApi }],
    }).compileComponents();

    fixture = TestBed.createComponent(InputDireccion);
    component = fixture.componentInstance;
    component.label = 'Dirección';
    component.id = 'campo-dir';
    fixture.detectChanges();
  });

  it('muestra el valor guardado en un campo de solo lectura', () => {
    fixture.componentRef.setInput('value', 'CL 5 38 20');
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#campo-dir') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('CL 5 38 20');
  });

  it('con editable permite escribir la dirección y la emite', () => {
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#campo-dir') as HTMLInputElement;
    expect(input.readOnly).toBe(false);

    const emitidos: string[] = [];
    component.valueChange.subscribe((valor) => emitidos.push(valor));
    input.value = 'Calle 10 20 30';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.value).toBe('Calle 10 20 30');
    expect(emitidos).toEqual(['Calle 10 20 30']);
    expect(component.abierto()).toBe(false);
  });

  it('en solo lectura no abre la ventana', () => {
    fixture.componentRef.setInput('readOnly', true);
    component.abrir();

    expect(component.abierto()).toBe(false);
    expect(nomenclaturaApi.listarCatalogos).not.toHaveBeenCalled();
  });

  it('al abrir carga los catálogos y muestra la dirección actual para editarla, sin interpretarla', () => {
    fixture.componentRef.setInput('value', 'CL 47A OESTE 5C BIS 4');

    component.abrir();
    fixture.detectChanges();

    expect(nomenclaturaApi.listarCatalogos).toHaveBeenCalledTimes(1);
    expect(nomenclaturaApi.interpretar).not.toHaveBeenCalled();
    expect(component.paso()).toBe('inicio');
    const texto = fixture.nativeElement.querySelector('#campo-dir-texto') as HTMLInputElement;
    expect(texto.value).toBe('CL 47A OESTE 5C BIS 4');
  });

  it('muestra las diferencias de la verificación con IA sin cambiar lo que leyeron las reglas', () => {
    nomenclaturaApi.interpretar.mockReturnValue(
      of({
        componentes: normalizada.componentes,
        completa: true,
        dudas: [],
        normalizada,
        verificacionIa: {
          estado: 'diferente',
          mensaje: 'La IA leyó la dirección diferente. Revise estos componentes antes de validar.',
          diferencias: [{ campo: 'letra del cruce', reglas: 'C', ia: '' }],
          dudas: [],
          segundos: 18.4,
        },
      }),
    );
    component.abrir();
    component.textoLibre.set('cll 47a oeste # 5c bis-4');

    component.interpretar();
    fixture.detectChanges();

    const aviso: HTMLElement = fixture.nativeElement.querySelector('.alert-warning');
    expect(aviso.textContent).toContain('Verificación con IA');
    expect(aviso.textContent).toContain('letra del cruce: reglas «C», IA «vacío»');
    expect(component.componentes().letraCruce).toBe(normalizada.componentes.letraCruce);
  });

  it('no muestra la verificación con IA cuando está inactiva', () => {
    nomenclaturaApi.interpretar.mockReturnValue(
      of({
        componentes: normalizada.componentes,
        completa: true,
        dudas: [],
        normalizada,
        verificacionIa: {
          estado: 'inactiva',
          mensaje: '',
          diferencias: [],
          dudas: [],
          segundos: null,
        },
      }),
    );
    component.abrir();
    component.textoLibre.set('cll 47a oeste # 5c bis-4');

    component.interpretar();
    fixture.detectChanges();

    expect(component.verificacionIa()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Verificación con IA');
  });

  it('agrega el complemento con su abreviatura a la información adicional', () => {
    component.abrir();
    component.complementoTipo.set('AP');
    component.complementoValor.set('301');

    component.agregarComplemento();

    expect(component.componentes().informacionAdicional).toBe('AP 301');
  });

  it('valida, permite usar la dirección como nueva y emite dirección + información adicional', () => {
    const valores: string[] = [];
    const selecciones: DireccionSeleccionada[] = [];
    component.valueChange.subscribe((valor) => valores.push(valor));
    component.seleccion.subscribe((seleccion) => selecciones.push(seleccion));
    component.abrir();

    component.validarDireccion();
    expect(component.puedeUsar()).toBe(true);
    component.usar();

    expect(valores).toEqual(['CL 47A OESTE 5C BIS 4 AP 301']);
    expect(selecciones[0].idNomenclatura).toBeNull();
    expect(selecciones[0].direccionVisual).toBe('Calle 47A Oeste # 5C BIS - 04');
    expect(component.abierto()).toBe(false);
  });

  it('si la dirección está registrada, elige la coincidencia y entrega su NPN', () => {
    nomenclaturaApi.normalizar.mockReturnValue(
      of({
        ...normalizada,
        estaRegistrada: true,
        coincidencias: [
          {
            idNomenclatura: 77,
            direccion: 'CL 47A OESTE 5C BIS 4',
            direccionVisual: 'Calle 47A Oeste # 5C BIS - 04',
            informacionAdicional: 'AP 301',
            idPredio: 10,
            npn: '760010100',
            estado: 'Certificada',
          },
        ],
      }),
    );
    const selecciones: DireccionSeleccionada[] = [];
    component.seleccion.subscribe((seleccion) => selecciones.push(seleccion));
    component.abrir();

    component.validarDireccion();
    component.usar();

    expect(selecciones[0].idNomenclatura).toBe(77);
    expect(selecciones[0].npn).toBe('760010100');
  });

  it('si se cambia un componente después de validar, obliga a validar de nuevo', () => {
    component.abrir();
    component.validarDireccion();
    expect(component.puedeUsar()).toBe(true);

    component.cambiarTexto('placa', { target: { value: '8' } } as unknown as Event);

    expect(component.puedeUsar()).toBe(false);
  });

  describe('ventana inicial: dirección o NPN', () => {
    const direccionPredio = (idNomenclatura: number, placa: string) => ({
      idNomenclatura,
      direccion: `CL 47A OESTE 5C BIS ${placa}`,
      direccionVisual: `Calle 47A Oeste # 5C BIS - ${placa}`,
      informacionAdicional: '',
      idPredio: 10,
      npn: '760010100140200040006000000006',
      estado: 'Certificada',
      componentes: { ...normalizada.componentes, placa, informacionAdicional: '' },
      completa: true,
    });
    const respuestaNpn = (direccionesPredio: unknown[], dudas: string[] = []) =>
      of({
        tipo: 'npn',
        npn: '760010100140200040006000000006',
        direccionesPredio,
        componentes: { ...COMPONENTES_DIRECCION_VACIOS },
        completa: false,
        dudas,
        normalizada: null,
      });

    it('abre en la ventana pequeña y pasa al formulario al ingresar manualmente', () => {
      component.abrir();
      fixture.detectChanges();
      const raiz: HTMLElement = fixture.nativeElement;
      expect(component.paso()).toBe('inicio');
      expect(raiz.querySelector('.modal-lg')).toBeNull();
      expect(raiz.textContent).toContain('Ingrese la dirección o el NPN del predio');

      component.ingresarManual();
      fixture.detectChanges();

      expect(component.paso()).toBe('formulario');
      expect(raiz.querySelector('.modal-lg')).not.toBeNull();
    });

    it('con un NPN de una sola dirección, llena el formulario, valida y deja marcado ese registro', () => {
      nomenclaturaApi.interpretar.mockReturnValue(respuestaNpn([direccionPredio(77, '4')]));
      nomenclaturaApi.normalizar.mockReturnValue(
        of({
          ...normalizada,
          estaRegistrada: true,
          coincidencias: [
            { ...direccionPredio(76, '4'), informacionAdicional: null },
            { ...direccionPredio(77, '4'), informacionAdicional: null },
          ],
        }),
      );
      component.abrir();
      component.textoLibre.set('76001 0100 1402 0004 0006 000000006');

      component.interpretar();

      expect(component.paso()).toBe('resultado');
      expect(component.componentes().placa).toBe('4');
      expect(nomenclaturaApi.normalizar).toHaveBeenCalledTimes(1);
      expect(component.opcionElegida()).toBe('77');
    });

    it('con un NPN de varias direcciones, muestra la lista para elegir', () => {
      nomenclaturaApi.interpretar.mockReturnValue(
        respuestaNpn([direccionPredio(77, '4'), direccionPredio(78, '8')]),
      );
      component.abrir();
      component.textoLibre.set('760010100140200040006000000006');

      component.interpretar();
      fixture.detectChanges();

      expect(component.paso()).toBe('inicio');
      const opciones = fixture.nativeElement.querySelectorAll('.list-group-item');
      expect(opciones).toHaveLength(2);

      (opciones[1] as HTMLButtonElement).click();

      expect(component.paso()).toBe('resultado');
      expect(component.componentes().placa).toBe('8');
    });

    it('si el NPN no existe, se queda en la ventana inicial con el motivo', () => {
      nomenclaturaApi.interpretar.mockReturnValue(
        respuestaNpn([], ['No se encontró un predio con el NPN 760010100140200040006000000006.']),
      );
      component.abrir();
      component.textoLibre.set('760010100140200040006000000006');

      component.interpretar();
      fixture.detectChanges();

      expect(component.paso()).toBe('inicio');
      expect(fixture.nativeElement.textContent).toContain('No se encontró un predio con el NPN');
      expect(nomenclaturaApi.normalizar).not.toHaveBeenCalled();
    });

    it('si la dirección es válida, solo muestra el resultado para agregarla', () => {
      nomenclaturaApi.interpretar.mockReturnValue(
        of({
          tipo: 'direccion',
          npn: null,
          direccionesPredio: [],
          componentes: normalizada.componentes,
          completa: true,
          dudas: [],
          normalizada,
        }),
      );
      component.abrir();
      component.textoLibre.set('cll 47a oeste # 5c bis-4 apto 301');

      component.interpretar();
      fixture.detectChanges();

      const raiz: HTMLElement = fixture.nativeElement;
      expect(component.paso()).toBe('resultado');
      expect(raiz.querySelector('fieldset')).toBeNull();
      expect(raiz.querySelector('.modal-lg')).toBeNull();
      expect(raiz.textContent).toContain('Calle 47A Oeste # 5C BIS - 04');
      expect(raiz.textContent).toContain('Agregar dirección');
      expect(component.puedeUsar()).toBe(true);

      component.corregir();
      fixture.detectChanges();

      expect(raiz.querySelector('fieldset')).not.toBeNull();
    });

    it('si la dirección está incompleta, muestra todos los componentes', () => {
      nomenclaturaApi.interpretar.mockReturnValue(
        of({
          tipo: 'direccion',
          npn: null,
          direccionesPredio: [],
          componentes: { ...normalizada.componentes, placa: '' },
          completa: false,
          dudas: ['Falta la placa.'],
          normalizada: null,
        }),
      );
      component.abrir();
      component.textoLibre.set('calle 47a oeste # 5c bis');

      component.interpretar();
      fixture.detectChanges();

      expect(component.paso()).toBe('formulario');
      expect(fixture.nativeElement.querySelector('fieldset')).not.toBeNull();
      expect(fixture.nativeElement.textContent).toContain('Falta la placa.');
    });

    it('si no entiende la dirección, se queda en la ventana inicial con el motivo', () => {
      nomenclaturaApi.interpretar.mockReturnValue(
        of({
          tipo: 'direccion',
          npn: null,
          direccionesPredio: [],
          componentes: { ...COMPONENTES_DIRECCION_VACIOS },
          completa: false,
          dudas: ['No se reconoce el tipo de vía «frente».'],
          normalizada: null,
        }),
      );
      component.abrir();
      component.textoLibre.set('frente al colegio');

      component.interpretar();

      expect(component.paso()).toBe('inicio');
      expect(component.dudas()).toEqual(['No se reconoce el tipo de vía «frente».']);
    });
  });

  it('muestra los mensajes de validación del backend (422)', () => {
    nomenclaturaApi.normalizar.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { message: 'Datos no válidos', errors: { placa: ['La placa es obligatoria.'] } },
          }),
      ),
    );
    component.abrir();

    component.validarDireccion();

    expect(component.errores()).toEqual(['La placa es obligatoria.']);
    expect(component.puedeUsar()).toBe(false);
  });
});
