import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  MENSAJE_CREDENCIALES_INVALIDAS,
  MENSAJE_ERROR_INICIO_SESION,
} from '../../../core/constants/mensajes-auth';
import { PARAM_RETORNO } from '../../../core/constants/rutas';
import { Footer } from '../../../core/footer/footer';
import { Header } from '../../../core/header/header';
import { LoginResult, MotivoFalloLogin } from '../../../core/interfaces/auth.interface';
import { AuthService } from '../../../core/services/auth.service';
import { rutaRetornoSegura } from '../../../core/utils/ruta-retorno.util';
import {
  InputText,
  MENSAJE_CAMPO_REQUERIDO,
} from '../../../shared/components/input-text/input-text';

interface FalloLogin {
  motivo: MotivoFalloLogin;
  mensaje: string;
}

@Component({
  selector: 'app-login',
  imports: [Header, Footer, ReactiveFormsModule, InputText],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly alertaError = viewChild<ElementRef<HTMLElement>>('alertaError');

  readonly cargando = signal(false);
  readonly validarCampos = signal(false);
  /** Último fallo de autenticación; se descarta en cuanto el usuario modifica un campo. */
  readonly fallo = signal<FalloLogin | null>(null);
  /** Aviso al volver por cierre de sesión (inactividad / expiración). */
  readonly mensajeAviso = signal('');

  loginForm = this.formBuilder.group({
    usuario: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required]],
  });

  constructor() {
    afterNextRender(() => {
      const aviso = this.auth.consumirMensajeCierreSesion();
      if (aviso) {
        this.mensajeAviso.set(aviso);
      }
    });
  }

  valorUsuario(): string {
    return this.loginForm.get('usuario')?.value ?? '';
  }

  valorContrasena(): string {
    return this.loginForm.get('contrasena')?.value ?? '';
  }

  onUsuarioChange(valor: string): void {
    this.actualizarCampo('usuario', valor);
  }

  onContrasenaChange(valor: string): void {
    this.actualizarCampo('contrasena', valor);
  }

  onUsuarioBlur(): void {
    this.loginForm.controls.usuario.markAsTouched();
  }

  onContrasenaBlur(): void {
    this.loginForm.controls.contrasena.markAsTouched();
  }

  usuarioInvalidoExterno(): boolean {
    const control = this.loginForm.get('usuario');
    if (!control) {
      return false;
    }
    const validar = this.validarCampos() || control.touched;
    return validar && control.invalid && !control.hasError('required');
  }

  mensajeErrorUsuarioInput(): string {
    const control = this.loginForm.get('usuario');
    if (control?.hasError('email')) {
      return 'Ingrese un correo electrónico válido.';
    }
    return MENSAJE_CAMPO_REQUERIDO;
  }

  iniciarSesion(): void {
    if (this.cargando()) {
      return;
    }

    this.validarCampos.set(true);

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { usuario, contrasena } = this.loginForm.getRawValue();
    const correo = (usuario ?? '').trim().toLowerCase();
    this.cargando.set(true);
    this.fallo.set(null);
    this.mensajeAviso.set('');

    this.auth
      .login(correo, contrasena ?? '')
      .pipe(
        finalize(() => this.cargando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (resultado) => {
          if (resultado.success) {
            void this.router.navigateByUrl(
              rutaRetornoSegura(this.ruta.snapshot.queryParamMap.get(PARAM_RETORNO)),
            );
            return;
          }
          this.mostrarFallo(resultado);
        },
        // Error no HTTP (p. ej. fallo al guardar la sesión): sin esto el usuario no vería nada.
        error: () =>
          this.mostrarFallo({
            success: false,
            motivo: 'error-servidor',
            message: MENSAJE_ERROR_INICIO_SESION,
          }),
      });
  }

  /** Aplica el valor emitido por el campo; el fallo previo deja de ser vigente solo si el valor cambió. */
  private actualizarCampo(campo: 'usuario' | 'contrasena', valor: string): void {
    const control = this.loginForm.controls[campo];
    if (control.value !== valor) {
      control.setValue(valor);
      this.fallo.set(null);
    }
    control.markAsDirty();
  }

  /**
   * Credenciales rechazadas: se vacía la contraseña (no reenviar la misma) y el foco va a ella.
   * Otros fallos (bloqueo, red, servidor) conservan lo digitado y llevan el foco a la alerta.
   */
  private mostrarFallo(resultado: LoginResult): void {
    const motivo = resultado.motivo ?? 'credenciales';
    this.fallo.set({ motivo, mensaje: resultado.message || MENSAJE_CREDENCIALES_INVALIDAS });

    if (motivo === 'credenciales') {
      this.loginForm.controls.contrasena.reset('');
      afterNextRender(() => this.enfocarContrasena(), { injector: this.injector });
      return;
    }
    // El foco en la alerta hace que lectores de pantalla y teclado lleguen al mensaje.
    afterNextRender(() => this.alertaError()?.nativeElement.focus(), { injector: this.injector });
  }

  private enfocarContrasena(): void {
    // Selector por atributo: el id del host y el del input son iguales y `#id` devolvería el host.
    this.elemento.nativeElement
      .querySelector<HTMLInputElement>('app-input-text[id="login-contrasena"] input')
      ?.focus();
  }
}
