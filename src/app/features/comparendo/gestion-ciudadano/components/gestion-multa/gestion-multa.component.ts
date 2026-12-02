import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CrearObjecionService } from 'src/app/core/services/crear-objecion.service';
import { CrearReciboPagoService } from 'src/app/core/services/crear-recibo.service';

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
  imports: [CommonModule],
  templateUrl: './gestion-multa.component.html',
  styleUrls: ['./gestion-multa.component.sass'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GestionMultaComponent {
  private crearReciboService = inject(CrearReciboPagoService);
  private crearObjecionService = inject(CrearObjecionService);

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

  toDate(fecha: string | null): Date | null {
    if (!fecha) return null;
    const normalized = fecha.includes('T')
      ? fecha
      : fecha.includes(' ')
        ? fecha.replace(' ', 'T')
        : fecha + 'T12:00:00';
    const d = new Date(normalized);
    return isNaN(d.getTime()) ? null : d;
  }

  generarRecibo(): void {
    const params = this.parametrosRecibo();
    if (!params) return;

    this.crearReciboService
      .crearReciboPago(params.comparendoId, params.numeroIdentificacion)
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `recibo-pago-${params.comparendoId}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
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

  private manejarErrorReciboPago(err: unknown): void {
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
    this.crearObjecionService.descargarCertificado(objecionId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `certificado-objecion-${objecionId}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        console.error('Error al descargar certificado de objeción', err);
      },
    });
  }
}
