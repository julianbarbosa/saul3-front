import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';

import { ReporteSolicitudesVisitaRespuesta } from '../../../core/interfaces/visita.interface';
import { VisitaService } from '../../../core/services/visita.service';
import { Alerta, AlertaTipo } from '../../../shared/components/alerta/alerta';
import { Button } from '../../../shared/components/button/button';
import { Calendario } from '../../../shared/components/calendario/calendario';
import { PageHeader } from '../../../shared/components/header/header';
import { calendarioAIso } from '../../../shared/utils/fecha-calendario';

type CampoFecha = 'fechaInicial' | 'fechaFinal';

interface MensajeReporte {
  tipo: AlertaTipo;
  texto: string;
}

/** Fechas en formato YYYY-MM-DD: la comparación de textos sirve para saber cuál es mayor. */
function validarRango(grupo: AbstractControl): ValidationErrors | null {
  const fechaInicial = grupo.get('fechaInicial')?.value as string;
  const fechaFinal = grupo.get('fechaFinal')?.value as string;
  return fechaInicial && fechaFinal && fechaInicial > fechaFinal ? { rangoInvalido: true } : null;
}

/**
 * Reporte de solicitudes de visitas: descarga en JSON las solicitudes pendientes por asignar
 * de un rango de fechas. Prueba técnica para la integración con Cartera (solo ambiente de pruebas).
 */
@Component({
  selector: 'app-reporte-solicitudes',
  imports: [ReactiveFormsModule, PageHeader, Calendario, Button, Alerta],
  templateUrl: './reporte-solicitudes.html',
  styleUrl: './reporte-solicitudes.css',
})
export class ReporteSolicitudes {
  private readonly visitaService = inject(VisitaService);

  readonly titulo = 'Reporte de solicitudes de visitas';
  readonly descripcion =
    'Consulta y exportación de solicitudes pendientes por asignar por rango de fechas.';

  readonly formulario = new FormGroup(
    {
      fechaInicial: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      fechaFinal: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: validarRango },
  );

  readonly descargando = signal(false);
  /** Se pone en true al pulsar «Descargar JSON», para mostrar los errores aunque no se haya tocado nada. */
  readonly validar = signal(false);
  readonly mensaje = signal<MensajeReporte | null>(null);
  /** Lo que muestra cada app-calendario («dd/mm/aaaa»), aunque todavía esté incompleto. */
  readonly textoFecha = signal<Record<CampoFecha, string>>({ fechaInicial: '', fechaFinal: '' });

  /** El formulario guarda «aaaa-mm-dd» (lo que recibe saul3); vacío mientras la fecha esté incompleta. */
  actualizarFecha(campo: CampoFecha, texto: string): void {
    this.textoFecha.update((textos) => ({ ...textos, [campo]: texto }));
    this.formulario.controls[campo].setValue(calendarioAIso(texto) ?? '');
    this.formulario.controls[campo].markAsTouched();
  }

  get rangoInvalido(): boolean {
    return this.formulario.hasError('rangoInvalido');
  }

  descargar(): void {
    if (this.descargando()) {
      return;
    }
    this.validar.set(true);
    this.mensaje.set(null);

    if (this.formulario.invalid) {
      this.mensaje.set({
        tipo: 'error',
        texto: this.rangoInvalido
          ? 'La fecha inicial no puede ser mayor que la fecha final.'
          : 'Seleccione la fecha inicial y la fecha final.',
      });
      return;
    }

    const { fechaInicial, fechaFinal } = this.formulario.getRawValue();
    this.descargando.set(true);

    this.visitaService
      .consultarReporteSolicitudes(fechaInicial, fechaFinal)
      .pipe(finalize(() => this.descargando.set(false)))
      .subscribe({
        next: (respuesta) => this.procesarRespuesta(respuesta, fechaInicial, fechaFinal),
        error: (error: HttpErrorResponse) =>
          this.mensaje.set({ tipo: 'error', texto: this.mensajeDeError(error) }),
      });
  }

  private procesarRespuesta(
    respuesta: ReporteSolicitudesVisitaRespuesta,
    fechaInicial: string,
    fechaFinal: string,
  ): void {
    if (!respuesta?.success || !respuesta.data) {
      this.mensaje.set({
        tipo: 'error',
        texto: respuesta?.msg || 'El servidor no devolvió el reporte.',
      });
      return;
    }

    if (respuesta.data.total === 0) {
      this.mensaje.set({
        tipo: 'info',
        texto: 'No se encontraron solicitudes para el periodo seleccionado.',
      });
      return;
    }

    this.descargarArchivo(
      JSON.stringify(respuesta.data, null, 2),
      `reporte_solicitudes_visitas_${fechaInicial}_${fechaFinal}.json`,
    );
    this.validar.set(false);
    this.mensaje.set({
      tipo: 'exito',
      texto: `Se descargó el reporte con ${respuesta.data.total} solicitudes.`,
    });
  }

  private descargarArchivo(contenido: string, nombreArchivo: string): void {
    const archivo = new Blob([contenido], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  /** 422 trae `errors` de Laravel por campo; los demás códigos tienen un mensaje fijo. */
  private mensajeDeError(error: HttpErrorResponse): string {
    if (error.status === 422) {
      const errores = error.error?.errors as Record<string, string[]> | undefined;
      const primero = errores ? Object.values(errores).flat()[0] : null;
      return primero || 'Las fechas no son válidas.';
    }
    if (error.status === 401) {
      return 'Su sesión terminó. Ingrese nuevamente.';
    }
    if (error.status === 403) {
      return 'No tiene permiso para consultar este reporte.';
    }
    if (error.status === 0) {
      return 'No fue posible conectar con el servidor. Verifique su conexión e intente nuevamente.';
    }
    return 'No fue posible generar el reporte. Intente nuevamente.';
  }
}
