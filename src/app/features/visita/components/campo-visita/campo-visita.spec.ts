import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { VisitaCampo } from '../../../../core/interfaces/visita.interface';
import { CampoVisita } from './campo-visita';

function campo(tipo: string, valor: string | null = '', codigo = 'v_campo'): VisitaCampo {
  return {
    id: 7,
    codigo,
    nombre: 'Campo',
    tipo,
    label: null,
    dominio: null,
    opciones: null,
    descripcion: null,
    soloLectura: false,
    valor,
  };
}

describe('CampoVisita', () => {
  let fixture: ComponentFixture<CampoVisita>;
  let component: CampoVisita;
  let avisos: string[];

  const pintar = (datos: VisitaCampo, entradas: Record<string, unknown> = {}): HTMLElement => {
    fixture.componentRef.setInput('campo', datos);
    fixture.componentRef.setInput('etiqueta', 'Campo');
    for (const [nombre, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nombre, valor);
    }
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CampoVisita],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(CampoVisita);
    component = fixture.componentInstance;
    avisos = [];
    component.valorChange.subscribe((valor) => avisos.push(`valor:${valor}`));
    component.guardar.subscribe(() => avisos.push('guardar'));
  });

  it('pinta el control de cada tipo con el id que usa la gestión para enfocar', () => {
    expect(pintar(campo('texto-largo')).querySelector('app-textarea')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#campo-7')).not.toBeNull();
  });

  it('el texto guarda al salir y la hora al cambiar', () => {
    pintar(campo('texto-min'));
    component.cambiarInput('Ana');
    expect(avisos).toEqual([]);
    component.salirInput();
    expect(avisos).toEqual(['guardar']);

    avisos = [];
    fixture.componentRef.setInput('campo', campo('hora'));
    component.cambiarInput('14:30');
    component.salirInput();
    expect(avisos).toEqual(['valor:14:30', 'guardar']);
  });

  it('la fecha se guarda solo completa y la dirección al elegirla', () => {
    pintar(campo('fecha'));
    component.cambiarFecha('20/10/20');
    expect(avisos).toEqual([]);
    component.cambiarFecha('20/10/2026');
    expect(avisos).toEqual(['valor:2026-10-20', 'guardar']);

    avisos = [];
    fixture.componentRef.setInput('campo', campo('direccion'));
    component.cambiarDireccion('CL 5 38 20');
    expect(avisos).toEqual(['valor:CL 5 38 20', 'guardar']);
  });

  it('en solo lectura no avisa cambios de fecha ni de dirección', () => {
    pintar(campo('direccion'), { soloLectura: true });
    component.cambiarDireccion('CL 5 38 20');
    fixture.componentRef.setInput('campo', campo('fecha'));
    component.cambiarFecha('20/10/2026');

    expect(avisos).toEqual([]);
  });

  it('muestra «Ver duplicados» con el total y lo avisa al hacer clic', () => {
    let vistos = 0;
    component.verDuplicados.subscribe(() => vistos++);
    const raiz = pintar(campo('direccion'), { totalDuplicados: 2 });

    const boton = [...raiz.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Ver duplicados (2)'),
    ) as HTMLButtonElement;
    boton.click();

    expect(vistos).toBe(1);
  });

  it('el área calculada queda en solo lectura y muestra el error de la calculadora', () => {
    const raiz = pintar(campo('texto-min'), { calculado: true, error: 'Revise las dimensiones' });

    expect((raiz.querySelector('#campo-7') as HTMLInputElement).readOnly).toBe(true);
    expect(component.mensajeError()).toBe('Revise las dimensiones');
  });
});
