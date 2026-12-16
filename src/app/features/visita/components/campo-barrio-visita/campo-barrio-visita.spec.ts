import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SeleccionBarrio } from '../../utils/barrio-visita';
import { CampoBarrioVisita } from './campo-barrio-visita';

describe('CampoBarrioVisita', () => {
  let fixture: ComponentFixture<CampoBarrioVisita>;
  let component: CampoBarrioVisita;
  let emitidas: SeleccionBarrio[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CampoBarrioVisita] }).compileComponents();
    fixture = TestBed.createComponent(CampoBarrioVisita);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'campo-40');
    fixture.componentRef.setInput('label', 'Barrio');
    fixture.componentRef.setInput('barrios', [
      { idbarrio: 1, nombre: 'San Fernando', codigo: '1904' },
    ]);
    emitidas = [];
    component.seleccion.subscribe((seleccion) => emitidas.push(seleccion));
  });

  it('muestra los barrios y conserva el valor guardado que no está en catastro', () => {
    fixture.componentRef.setInput('value', 'Barrio viejo');
    fixture.detectChanges();

    expect(component.opciones()).toEqual(['Barrio viejo', 'San Fernando']);
    expect(fixture.nativeElement.querySelector('#campo-40')).not.toBeNull();
  });

  it('al elegir emite el nombre con su código y comuna', () => {
    fixture.detectChanges();

    component.elegir('San Fernando');

    expect(emitidas).toEqual([{ nombre: 'San Fernando', codigo: '1904', comuna: '19' }]);
  });

  it('en solo lectura no emite nada', () => {
    fixture.componentRef.setInput('readOnly', true);
    fixture.detectChanges();

    component.elegir('San Fernando');

    expect(emitidas).toEqual([]);
  });
});
