import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Consulta } from './consulta';

describe('Consulta', () => {
  let component: Consulta;
  let fixture: ComponentFixture<Consulta>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Consulta],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Consulta);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});