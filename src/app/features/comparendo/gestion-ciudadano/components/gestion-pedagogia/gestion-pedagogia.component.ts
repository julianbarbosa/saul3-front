import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import {
  PedagogiaInscripcion,
  PedagogiaService,
  ProgramacionDetalle,
} from 'src/app/core/services/pedagogia.service';
import { ListaPedagogiaComponent } from '../../lista-pedagogia/lista-pedagogia.component';

@Component({
  selector: 'app-gestion-pedagogia',
  imports: [CommonModule, ListaPedagogiaComponent],
  templateUrl: './gestion-pedagogia.component.html',
  styleUrls: ['./gestion-pedagogia.component.sass'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GestionPedagogiaComponent {
  readonly descripcionMedidaPedagogica =
    'Medida correctiva de carácter pedagógico y restaurativo, mediante el cual el presunto infractor participa en un programa comunitario o en una actividad pedagógica, con el fin de reflexionar sobre las consecuencias de su conducta y reforzar el respeto por las normas de convivencia.';
  private pedagogiaService = inject(PedagogiaService);
  private busquedaState = inject(BusquedaStateService);

  readonly conmutablePorPedagogia = input(false);
  readonly mostrarPedagogia = input(false);
  /** Número para API de pedagogía (preferir numeroFormato). */
  readonly expediente = input('');
  /** Etiqueta visible: mismo valor que detalle (`comparendo.expediente`). */
  readonly numeroExpediente = input('');
  readonly comparendoId = input<number | null>(null);
  readonly identificacion = input<string | null>(null);
  readonly pedagogiaId = input<number | null>(null);
  readonly pedagogiaEstado = input<number | null>(null);
  readonly puedeInscribirsePedagogia = input(false);
  readonly nombrePedagogia = input('');
  readonly descripcionPedagogia = input('');
  readonly pedagogia = input<PedagogiaInscripcion | null>(null);

  readonly inscripcionCompletada = output<void>();

  readonly mostrarModalListaPedagogia = signal(false);

  get programacion(): ProgramacionDetalle | null {
    return this.pedagogia()?.programacion_pedagogia ?? null;
  }

  get mostrarSeccionPedagogia(): boolean {
    return !!(this.pedagogiaId() || this.puedeInscribirsePedagogia());
  }

  get etiquetaPedagogiaEstado(): string {
    switch (this.pedagogiaEstado()) {
      case 1:
        return 'Inscrito';
      case 3:
        return 'Asistió';
      case 4:
        return 'No asistió';
      default:
        return 'Pendiente';
    }
  }

  get clasePedagogiaEstado(): string {
    switch (this.pedagogiaEstado()) {
      case 1:
        return 'bg-warning';
      case 3:
        return 'bg-success';
      case 4:
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  }

  fechaPrograma(fecha: string | null | undefined): Date | null {
    if (!fecha) return null;
    const dia = fecha.slice(0, 10);
    const d = new Date(dia + 'T12:00:00');
    return isNaN(d.getTime()) ? null : d;
  }

  horaPrograma(hora: string | null | undefined): string {
    return hora ? hora.slice(0, 5) : '';
  }

  etiquetaModalidad(modalidad: string | null | undefined): string {
    if (!modalidad) return '';
    return modalidad.charAt(0).toUpperCase() + modalidad.slice(1);
  }

  inscribirsePedagogia(): void {
    const expediente = this.expediente();
    if (!expediente) {
      return;
    }
    this.busquedaState.expediente = expediente;
    const comparendoId = this.comparendoId();
    if (comparendoId != null) {
      this.busquedaState.comparendoId = comparendoId;
    }
    const identificacion = this.identificacion();
    if (identificacion) {
      this.busquedaState.identificacion = identificacion;
    }
    this.mostrarModalListaPedagogia.set(true);
  }

  cerrarModalListaPedagogia(): void {
    this.mostrarModalListaPedagogia.set(false);
  }

  onInscripcionCompletada(): void {
    this.inscripcionCompletada.emit();
  }

  descargarCertificadoPedagogia(): void {
    const pedagogiaId = this.pedagogiaId();
    if (!pedagogiaId) return;
    this.pedagogiaService.certificadoInscripcionPedagogia(pedagogiaId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `certificado-pedagogia-${this.pedagogiaId()}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        console.error('Error al descargar certificado', err);
      },
    });
  }

  descargarCertificadoAsistencia(): void {
    const pedagogiaId = this.pedagogiaId();
    if (!pedagogiaId) return;
    this.pedagogiaService.certificadoAsistenciaPedagogia(pedagogiaId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `certificado-asistencia-${this.pedagogiaId()}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        console.error('Error al descargar certificado de asistencia', err);
      },
    });
  }
}
