import {
  Component,
  Input,
  OnChanges,
  SecurityContext,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { FechaLegacy } from '../../../../../core/interfaces/control-sanciones-expediente.interface';
import {
  ComparendoService,
  MovimientoHistoricoComparendo,
} from '../../../../../core/services/comparendo.service';
import { fechaDesdeLegacy } from '../../../../control-sanciones/utils/fecha-saul2.util';

interface MovimientoHistoricoVista {
  id: number;
  fechaTexto: string;
  usuario: string;
  comentarioHtml: SafeHtml;
}

@Component({
  selector: 'app-historico-comparendo',
  imports: [],
  templateUrl: './historico-comparendo.html',
  styleUrl: './historico-comparendo.css',
})
export class HistoricoComparendo implements OnChanges {
  @Input({ required: true }) comparendoId!: number;

  private readonly comparendoService = inject(ComparendoService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly cargando = signal(false);
  readonly error = signal(false);
  readonly movimientos = signal<MovimientoHistoricoVista[]>([]);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['comparendoId'] && this.comparendoId > 0) {
      this.cargar();
    }
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.movimientos.set([]);

    this.comparendoService.getHistoricoComparendo(this.comparendoId).subscribe({
      next: (respuesta) => {
        if (respuesta?.success === false) {
          this.error.set(true);
          this.cargando.set(false);
          return;
        }

        const lista = Array.isArray(respuesta?.data)
          ? (respuesta.data as MovimientoHistoricoComparendo[])
          : [];
        this.movimientos.set(lista.map((item) => this.mapearMovimiento(item)));
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  private mapearMovimiento(item: MovimientoHistoricoComparendo): MovimientoHistoricoVista {
    const fecha = this.formatearFecha(item.createdAt);
    const usuario =
      `${item.sfGuardUser?.firstName ?? ''} ${item.sfGuardUser?.lastName ?? ''}`.trim() ||
      'Usuario del sistema';
    const comentario = item.comentario?.trim() ?? '';
    const htmlSeguro =
      this.sanitizer.sanitize(SecurityContext.HTML, comentario) ?? 'Sin comentario';

    return {
      id: item.id,
      fechaTexto: fecha,
      usuario,
      comentarioHtml: this.sanitizer.bypassSecurityTrustHtml(htmlSeguro),
    };
  }

  private formatearFecha(valor: FechaLegacy | undefined | null): string {
    const fecha = fechaDesdeLegacy(valor);
    if (!fecha) {
      return '—';
    }
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    const h = String(fecha.getHours()).padStart(2, '0');
    const min = String(fecha.getMinutes()).padStart(2, '0');
    const s = String(fecha.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${h}:${min}:${s}`;
  }
}