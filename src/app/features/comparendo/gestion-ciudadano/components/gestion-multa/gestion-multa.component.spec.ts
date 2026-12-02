import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { GestionMultaComponent } from './gestion-multa.component';

describe('GestionMultaComponent', () => {
  let component: GestionMultaComponent;
  let fixture: ComponentFixture<GestionMultaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionMultaComponent, HttpClientTestingModule],
    }).compileComponents();

    fixture = TestBed.createComponent(GestionMultaComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('comparendoId', 1);
    fixture.componentRef.setInput('numeroIdentificacion', '123456789');
    fixture.componentRef.setInput('valorBase', 100000);
    fixture.componentRef.setInput('fechaProntoPago', '2026-12-31');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
