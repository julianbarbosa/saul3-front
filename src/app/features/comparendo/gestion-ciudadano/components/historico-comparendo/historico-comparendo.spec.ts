import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoricoComparendo } from './historico-comparendo';

describe('HistoricoComparendo', () => {
  let component: HistoricoComparendo;
  let fixture: ComponentFixture<HistoricoComparendo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HistoricoComparendo],
    }).compileComponents();

    fixture = TestBed.createComponent(HistoricoComparendo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
