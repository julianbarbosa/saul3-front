import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { HistorialSolicitudVisita } from '../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../core/services/visita.service';
import { Alerta } from '../../../shared/components/alerta/alerta';
import { Button } from '../../../shared/components/button/button';
import { Etiqueta } from '../../../shared/components/etiqueta/etiqueta';
import { PageHeader } from '../../../shared/components/header/header';

/** Id de la solicitud del historial: no va en la URL; solo en `history.state` y sesión del tab. */
export const ID_SOLICITUD_HISTORIAL_SESION = 'ssj-visita-historial-solicitud';

const URL_ORFEO = 'https://www.cali.gov.co/aplicaciones/orweb/orweb/principal.php?id=';

/**
 * «Ver historial» de la bandeja Visitas Pendientes (SAUL: #!/solicitud/verhistorial/{id}).
 * Muestra el solicitante, la solicitud y sus movimientos (cambios de estado, comentarios de la
 * gestión y motivos de las acciones). Todo se pinta como texto: nunca como HTML.
 */
@Component({
  selector: 'app-historial-solicitud',
  imports: [Alerta, Button, Etiqueta, PageHeader],
  templateUrl: './historial.html',
  styleUrl: './historial.css',
})
export class HistorialSolicitud implements OnInit {
  private readonly visitaService = inject(VisitaService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly cargando = signal(false);
  readonly error = signal('');
  readonly historial = signal<HistorialSolicitudVisita | null>(null);

  ngOnInit(): void {
    const idSolicitud = this.idSolicitud();
    if (idSolicitud === null) {
      this.error.set(
        'No se indicó la solicitud. Vuelva a Visitas Pendientes y elija «Ver historial».',
      );
      return;
    }
    this.cargar(idSolicitud);
  }

  volver(): void {
    void this.router.navigate(['/visita/listar-visita']);
  }

  /** Enlace a Orfeo solo si el radicado son dígitos (así lo entrega saul3). */
  urlRadicado(radicado: string | null): string | null {
    return radicado && /^\d+$/.test(radicado) ? `${URL_ORFEO}${radicado}` : null;
  }

  /** Valor para mostrar; un guion si viene vacío. */
  valor(texto: string | null | undefined): string {
    const limpio = (texto ?? '').trim();
    return limpio === '' ? '—' : limpio;
  }

  private cargar(idSolicitud: number): void {
    this.cargando.set(true);
    this.error.set('');
    this.visitaService
      .consultarHistorialSolicitud(idSolicitud)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.cargando.set(false);
          if (respuesta?.success && respuesta.data) {
            this.historial.set(respuesta.data);
          } else {
            this.error.set(respuesta?.msg || 'No fue posible consultar el historial.');
          }
        },
        error: (error: unknown) => {
          this.cargando.set(false);
          this.error.set(mensajeError(error));
        },
      });
  }

  /** Primero `history.state` (al llegar desde la bandeja), luego la sesión (al recargar). */
  private idSolicitud(): number | null {
    const desdeEstado = Number((history.state as { idSolicitud?: unknown } | null)?.idSolicitud);
    if (Number.isInteger(desdeEstado) && desdeEstado > 0) {
      sessionStorage.setItem(ID_SOLICITUD_HISTORIAL_SESION, String(desdeEstado));
      return desdeEstado;
    }
    const desdeSesion = Number(sessionStorage.getItem(ID_SOLICITUD_HISTORIAL_SESION));
    return Number.isInteger(desdeSesion) && desdeSesion > 0 ? desdeSesion : null;
  }
}

function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 403) {
      return 'No tiene permiso para ver el historial de la solicitud.';
    }
    const cuerpo = error.error as { msg?: string; message?: string } | null;
    if (cuerpo?.msg || cuerpo?.message) {
      return (cuerpo.msg || cuerpo.message) as string;
    }
  }
  return 'No fue posible consultar el historial. Intente de nuevo.';
}
