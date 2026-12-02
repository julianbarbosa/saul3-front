import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { CrearObjecionService } from 'src/app/core/services/crear-objecion.service';
import { CrearReciboPagoService } from 'src/app/core/services/crear-recibo.service';
import { descargarBlob } from 'src/app/core/utils/descarga-archivo.util';
import { AFechaPipe } from 'src/app/shared/pipes/a-fecha.pipe';

export interface InformacionPagoMulta {
  valorBase: number;
  porcentajeDescuentoProntoPago: number;
  valorDescuentoProntoPago: number;
  valorAPagarConDescuento: number;
  valorAPagarSinDescuento: number;
  fechaLimiteDescuento: string;
  moneda: string;
}

@Component({
  selector: 'app-gestion-multa',
  imports: [DatePipe, AFechaPipe],
  templateUrl: './gestion-multa.component.html',
  styleUrls: ['./gestion-multa.component.sass'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GestionMultaComponent {
  private crearReciboService = inject(CrearReciboPagoService);
  private crearObjecionService = inject(CrearObjecionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly comparendoId = input.required<number>();
  readonly numeroIdentificacion = input('');
  readonly estadoComparendo = input('');
  readonly fechaPago = input<string | null>(null);
  readonly fechaProntoPago = input('');
  readonly valorBase = input(0);
  readonly porcentajeDescuentoProntoPago = input(50);

  readonly mostrarPago = input(true);
  readonly mostrarObjecion = input(false);
  readonly expediente = input('');
  readonly objecionId = input<number | null>(null);
  readonly fechaObjecion = input<string | null>(null);
  readonly puedeObjetar = input(false);
  readonly objecionValidacionMsg = input('');

  readonly solicitarObjecion = output<void>();

  get mostrarSeccionObjecion(): boolean {
    return !!(this.objecionId() || this.puedeObjetar() || this.objecionValidacionMsg());
  }

  get infoPago(): InformacionPagoMulta {
    const base = this.valorBase() > 0 ? this.valorBase() : 0;
    const pct = this.porcentajeDescuentoProntoPago();
    const descuento = Math.round(base * (pct / 100));
    return {
      valorBase: base,
      porcentajeDescuentoProntoPago: pct,
      valorDescuentoProntoPago: descuento,
      valorAPagarConDescuento: Math.max(0, base - descuento),
      valorAPagarSinDescuento: base,
      fechaLimiteDescuento: this.fechaProntoPago(),
      moneda: 'COP',
    };
  }

  get tieneFechaPago(): boolean {
    return !!this.fechaPago();
  }

  get puedePagar(): boolean {
    return (this.estadoComparendo() || '').toLowerCase() !== 'pagado';
  }

  get aplicaDescuentoProntoPago(): boolean {
    if (!this.infoPago.fechaLimiteDescuento) return false;
    const limite = new Date(this.infoPago.fechaLimiteDescuento + 'T23:59:59');
    return this.puedePagar && new Date() <= limite;
  }

  get valorMostrar(): number {
    return this.aplicaDescuentoProntoPago
      ? this.infoPago.valorAPagarConDescuento
      : this.infoPago.valorAPagarSinDescuento;
  }

  generarRecibo(): void {
    const params = this.parametrosRecibo();
    if (!params) return;

    this.crearReciboService
      .crearReciboPago(params.comparendoId, params.numeroIdentificacion)
      .subscribe({
        next: (blob) => {
          if (this.destroyRef.destroyed) return;
          descargarBlob(blob, `recibo-pago-${params.comparendoId}.pdf`);
        },
        error: (err: unknown) => this.manejarErrorReciboPago(err),
      });
  }

  verRecibo(): void {
    const params = this.parametrosRecibo();
    if (!params) return;

    this.crearReciboService
      .crearReciboPago(params.comparendoId, params.numeroIdentificacion)
      .subscribe({
        next: (blob) => {
          if (this.destroyRef.destroyed) return;
          const pdfBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const url = URL.createObjectURL(pdfBlob);
          window.open(url, '_blank', 'noopener,noreferrer');
          setTimeout(() => URL.revokeObjectURL(url), 60_000);
        },
        error: (err: unknown) => this.manejarErrorReciboPago(err),
      });
  }

  private parametrosRecibo(): {
    comparendoId: number;
    numeroIdentificacion: string;
  } | null {
    const comparendoId = this.comparendoId();
    if (!comparendoId) return null;
    const numeroIdentificacion = this.numeroIdentificacion()?.trim();
    if (!numeroIdentificacion) {
      alert('No se encontró el número de identificación para generar el recibo.');
      return null;
    }
    return { comparendoId: comparendoId, numeroIdentificacion };
  }

  /**
   * La generación del recibo tiene efectos en el servidor (crea la autodeclaración), por eso la
   * petición no se cancela al salir de la pantalla: solo se ignora su resultado.
   */
  private manejarErrorReciboPago(err: unknown): void {
    if (this.destroyRef.destroyed) return;
    const httpErr = err as { status?: number; error?: Blob };
    if (httpErr?.error instanceof Blob) {
      httpErr.error.text().then((msg) => {
        alert(`No se pudo generar el recibo de pago (${httpErr.status}): ${msg}`);
      });
      return;
    }
    const status = httpErr?.status;
    const mensaje =
      status === 404
        ? 'El recibo de pago no fue encontrado.'
        : `Ocurrió un error al generar el recibo de pago (código ${status ?? 'desconocido'}).`;
    alert(mensaje);
  }

  descargarCertificadoObjecion(): void {
    const objecionId = this.objecionId();
    if (!objecionId) return;
    this.crearObjecionService
      .descargarCertificado(objecionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => descargarBlob(blob, `certificado-objecion-${objecionId}.pdf`),
        error: (err) => {
          console.error('Error al descargar certificado de objeción', err);
        },
      });
  }
}
