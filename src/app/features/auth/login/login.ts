import { afterNextRender, ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Footer } from '../../../core/footer/footer';
import { Header } from '../../../core/header/header';
import { AuthService } from '../../../core/services/auth.service';
import { Button } from '../../../shared/components/button/button';

@Component({
  selector: 'app-login',
  imports: [Header, Footer, Button, ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  private formBuilder = inject(FormBuilder);

  readonly cargando = signal(false);
  readonly error = signal('');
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
      if (this.auth.isAuthenticated()) {
        void this.router.navigate(['/main']);
      }
    });
  }

  campoInvalido(campo: 'usuario' | 'contrasena'): boolean {
    const control = this.loginForm.get(campo);
    return !!control && control.invalid && (control.dirty || control.touched);
  }

  mensajeErrorUsuario(): string {
    const control = this.loginForm.get('usuario');
    if (!control || !this.campoInvalido('usuario')) {
      return '';
    }
    if (control.hasError('required')) {
      return 'El correo electrónico es obligatorio.';
    }
    if (control.hasError('email')) {
      return 'Ingrese un correo electrónico válido.';
    }
    return '';
  }

  iniciarSesion(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { usuario, contrasena } = this.loginForm.getRawValue();
    const correo = (usuario ?? '').trim().toLowerCase();
    this.cargando.set(true);
    this.error.set('');
    this.mensajeAviso.set('');

    this.auth.login(correo, contrasena!).subscribe({
      next: (result) => {
        this.aplicarResultadoLogin(result.success, result.message);
      },
      error: () => {
        this.aplicarResultadoLogin(
          false,
          'No fue posible iniciar sesión. Intente nuevamente.',
        );
      },
    });
  }

  /** Aplaza la UI al siguiente macrotick (evita NG0100 con el doble chequeo de desarrollo). */
  private aplicarResultadoLogin(success: boolean, message?: string): void {
    setTimeout(() => {
      this.cargando.set(false);
      if (success) {
        void this.router.navigate(['/main']);
        return;
      }
      this.error.set(message ?? 'Usuario o contraseña incorrectos.');
    }, 0);
  }
}