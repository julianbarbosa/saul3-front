import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { Menu } from './menu';

describe('Menu', () => {
  let component: Menu;
  let fixture: ComponentFixture<Menu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Menu],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Menu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('incluye Líneas de Demarcación con el submenú Radicar Solicitud', () => {
    const modulo = component.menuConfig.modules.find((item) => item.id === 'lineas-demarcacion');

    expect(modulo?.label).toBe('Líneas de Demarcación');
    expect(modulo?.basePath).toBe('/linea-demarcacion');
    expect(modulo?.children.map((hijo) => hijo.label)).toEqual(['Radicar Solicitud']);
    expect(modulo?.children[0].path).toBe('radicar-solicitud');
  });

  it('Radicar Solicitud abre el formulario', () => {
    const modulo = component.menuConfig.modules.find((item) => item.id === 'lineas-demarcacion');
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.navigateTo(modulo!, modulo!.children[0]);

    expect(navegar).toHaveBeenCalledWith('/linea-demarcacion/radicar-solicitud');
  });
});
