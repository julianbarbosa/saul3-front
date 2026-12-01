import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';

import { LoginResult, MotivoFalloLogin } from '../../../core/interfaces/auth.interface';
import { AuthService } from '../../../core/services/auth.service';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let component: Login;
  let router: Router;

  const authFalso = {
    // El header del login lee `sesionActiva` para decidir si muestra «Cerrar sesión».
    sesionActiva: () => false,
    cerrarSesion$: vi.fn(),
    consumirMensajeCierreSesion: vi.fn<() => string | null>(),
    login: vi.fn<(usuario: string, contrasena: string) => unknown>(),
  };

  async function crear(retorno: string | null = null): Promise<void> {
    TestBed.overrideProvider(ActivatedRoute, {
      useValue: {
        snapshot: { queryParamMap: convertToParamMap(retorno ? { returnUrl: retorno } : {}) },
      },
    });
    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await fixture.whenStable();
  }

  const el = (selector: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(selector);
  const alerta = (): HTMLElement | null => el('.login-card__alert[role="alert"]');
  const campoContrasena = (): HTMLInputElement =>
    el('app-input-text[id="login-contrasena"] input') as HTMLInputElement;

  async function enviar(usuario: string, contrasena: string): Promise<void> {
    component.loginForm.setValue({ usuario, contrasena });
    component.iniciarSesion();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    authFalso.consumirMensajeCierreSesion.mockReset().mockReturnValue(null);
    authFalso.login.mockReset();

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), { provide: AuthService, useValue: authFalso }],
    }).compileComponents();
  });

  it('should create', async () => {
    await crear();
    expect(component).toBeTruthy();
  });

  it('no envía si el formulario es inválido', async () => {
    await crear();

    component.iniciarSesion();
    await fixture.whenStable();

    expect(authFalso.login).not.toHaveBeenCalled();
    expect(component.cargando()).toBe(false);
  });

  it('rechaza un usuario que no es un correo válido', async () => {
    await crear();

    component.loginForm.setValue({ usuario: 'jperez', contrasena: 'clave' });
    component.iniciarSesion();

    expect(authFalso.login).not.toHaveBeenCalled();
    expect(component.mensajeErrorUsuarioInput()).toContain('correo electrónico válido');
  });

  it('envía el correo normalizado y navega al inicio', async () => {
    authFalso.login.mockReturnValue(of<LoginResult>({ success: true }));
    await crear();

    await enviar('JPerez@Cali.gov.co', 'clave');

    expect(authFalso.login).toHaveBeenCalledWith('jperez@cali.gov.co', 'clave');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/main');
  });

  it('vuelve a la ruta interna indicada en returnUrl', async () => {
    authFalso.login.mockReturnValue(of<LoginResult>({ success: true }));
    await crear('/control-sanciones');

    await enviar('jperez@cali.gov.co', 'clave');

    expect(router.navigateByUrl).toHaveBeenCalledWith('/control-sanciones');
  });

  it.each(['//sitio-malicioso.com', 'https://sitio-malicioso.com', 'main'])(
    'ignora el returnUrl no interno %s',
    async (retorno) => {
      authFalso.login.mockReturnValue(of<LoginResult>({ success: true }));
      await crear(retorno);

      await enviar('jperez@cali.gov.co', 'clave');

      expect(router.navigateByUrl).toHaveBeenCalledWith('/main');
    },
  );

  describe('fallos de autenticación', () => {
    const fallo = (motivo: MotivoFalloLogin, message: string): LoginResult => ({
      success: false,
      motivo,
      message,
    });

    it('credenciales: muestra el mensaje, vacía la contraseña y la enfoca', async () => {
      authFalso.login.mockReturnValue(
        of(fallo('credenciales', 'Usuario o contraseña incorrectos.')),
      );
      await crear();

      await enviar('jperez@cali.gov.co', 'mala');

      expect(alerta()?.textContent).toContain('Usuario o contraseña incorrectos.');
      expect(campoContrasena().value).toBe('');
      expect(component.valorUsuario()).toBe('jperez@cali.gov.co');
      expect(document.activeElement).toBe(campoContrasena());
      expect(component.cargando()).toBe(false);
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('sin conexión: conserva lo digitado y enfoca la alerta', async () => {
      authFalso.login.mockReturnValue(
        of(fallo('sin-conexion', 'No fue posible conectar con el servidor.')),
      );
      await crear();

      await enviar('jperez@cali.gov.co', 'clave');

      expect(alerta()?.textContent).toContain('No fue posible conectar');
      expect(component.valorContrasena()).toBe('clave');
      expect(document.activeElement).toBe(alerta());
    });

    it('sin motivo informado se trata como credenciales', async () => {
      authFalso.login.mockReturnValue(of<LoginResult>({ success: false, message: '' }));
      await crear();

      await enviar('jperez@cali.gov.co', 'clave');

      expect(alerta()?.textContent).toContain('Usuario o contraseña incorrectos.');
      expect(component.valorContrasena()).toBe('');
    });

    it('al editar un campo se descarta la alerta', async () => {
      authFalso.login.mockReturnValue(
        of(fallo('credenciales', 'Usuario o contraseña incorrectos.')),
      );
      await crear();
      await enviar('jperez@cali.gov.co', 'mala');

      component.onContrasenaChange('otra');
      await fixture.whenStable();

      expect(component.fallo()).toBeNull();
      expect(alerta()).toBeNull();
    });

    it('un blur sin cambios de valor no descarta la alerta', async () => {
      authFalso.login.mockReturnValue(
        of(fallo('sin-conexion', 'No fue posible conectar con el servidor.')),
      );
      await crear();
      await enviar('jperez@cali.gov.co', 'clave');

      component.onUsuarioChange('jperez@cali.gov.co');
      component.onContrasenaChange('clave');
      await fixture.whenStable();

      expect(component.fallo()).not.toBeNull();
      expect(alerta()).not.toBeNull();
    });
  });

  it('muestra un mensaje si el login termina con un error que no es HTTP', async () => {
    authFalso.login.mockReturnValue(throwError(() => new Error('fallo al guardar la sesión')));
    await crear();

    await enviar('jperez@cali.gov.co', 'clave');

    expect(alerta()?.textContent).toContain('No fue posible iniciar sesión');
    expect(component.cargando()).toBe(false);
  });

  it('bloquea el reenvío mientras hay una petición en curso', async () => {
    const respuesta = new Subject<LoginResult>();
    authFalso.login.mockReturnValue(respuesta);
    await crear();
    await enviar('jperez@cali.gov.co', 'clave');

    expect(component.cargando()).toBe(true);
    component.iniciarSesion();

    expect(authFalso.login).toHaveBeenCalledTimes(1);

    respuesta.next({ success: true });
    respuesta.complete();
    expect(component.cargando()).toBe(false);
  });

  it('muestra el aviso de cierre de sesión pendiente', async () => {
    authFalso.consumirMensajeCierreSesion.mockReturnValue('Su sesión se cerró por inactividad.');

    await crear();

    expect(el('[role="status"]')?.textContent).toContain('Su sesión se cerró por inactividad.');
  });
});
