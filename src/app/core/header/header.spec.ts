import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AuthService } from '../services/auth.service';
import { Header } from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let nombre: string | null = 'Ana Ruiz';

  beforeEach(async () => {
    nombre = 'Ana Ruiz';
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        {
          provide: AuthService,
          useValue: {
            obtenerUsuario: () => (nombre ? { nombre } : null),
            cerrarSesion: () => undefined,
          },
        },
      ],
    }).compileComponents();
  });

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('should create', async () => {
    await crear();
    expect(component).toBeTruthy();
  });

  it('muestra el nombre del usuario junto al icono', async () => {
    await crear();

    const usuario = fixture.nativeElement.querySelector('.header-usuario') as HTMLElement;
    expect(usuario.querySelector('.bi-person')).not.toBeNull();
    expect(usuario.textContent).toContain('Ana Ruiz');
  });

  it('no muestra el nombre si no hay sesión', async () => {
    nombre = null;
    await crear();

    expect(fixture.nativeElement.querySelector('.header-usuario')).toBeNull();
  });
});
