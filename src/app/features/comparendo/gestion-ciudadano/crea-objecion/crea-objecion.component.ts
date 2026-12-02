import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CrearObjecionService } from 'src/app/core/services/crear-objecion.service';
import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';
import { descargarBlob } from 'src/app/core/utils/descarga-archivo.util';
import {
  marcarAccesoPublicoCodigoPolicia,
  rutasCodigoPolicia,
  RutasCodigoPoliciaCtx,
} from 'src/app/core/helpers/codigo-policia-route.helper';

@Component({
  selector: 'app-crea-objecion',
  imports: [ReactiveFormsModule],
  templateUrl: './crea-objecion.html',
  styleUrls: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CreaObjecionComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private objecionSvc = inject(CrearObjecionService);
  private busquedaState = inject(BusquedaStateService);
  private readonly destroyRef = inject(DestroyRef);

  idComparendo: number | null = null;
  identificacionParam: string | null = null;
  maxDias: number | null = null;
  fechaHoy: string = new Date().toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  readonly cargando = signal(true);
  readonly puedeObjetar = signal(false);
  readonly mensajeNoPuedeObjetar = signal('');
  readonly errorAlCargar = signal(false);

  readonly objecionExitosa = signal(false);
  readonly idObjecionCreada = signal<number | null>(null);
  readonly errorEnvio = signal(false);
  readonly mensajeErrorEnvio = signal('');

  readonly archivosSeleccionados = signal<File[]>([]);

  form: FormGroup = this.fb.group({
    phoneGov: ['', [Validators.required, Validators.pattern(/^3\d{9}$/)]],
    emailGov: ['', [Validators.required, Validators.email]],
    addressGov: ['', Validators.required],
    argumentsGov: ['', [Validators.required, Validators.minLength(10)]],
    termsGov: [false, Validators.requiredTrue],
  });

  private ctxNavegacion(): RutasCodigoPoliciaCtx {
    return { route: this.route, busquedaState: this.busquedaState };
  }

  ngOnInit(): void {
    marcarAccesoPublicoCodigoPolicia(this.router, this.route, this.busquedaState);
    this.idComparendo = this.busquedaState.comparendoId;
    this.identificacionParam = this.busquedaState.identificacion;

    if (this.idComparendo) {
      this.verificarValidarObjecion();
    } else {
      this.errorAlCargar.set(true);
      this.cargando.set(false);
    }
  }

  private verificarValidarObjecion(): void {
    this.objecionSvc
      .validarObjecion(this.idComparendo!)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resp) => {
          const r = resp as any;
          const puede = r?.success === true || r?.puede === true || r?.data === true;
          this.puedeObjetar.set(puede);
          if (!puede) {
            this.mensajeNoPuedeObjetar.set(
              r?.msg || r?.message || 'No puede realizar una objeción en este momento.',
            );
          }
          this.cargando.set(false);
        },
        error: () => {
          this.errorAlCargar.set(true);
          this.cargando.set(false);
        },
      });
  }

  onFilesChanged(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    const nuevos = Array.from(input.files);
    const actuales = this.archivosSeleccionados();
    if (actuales.length + nuevos.length > 5) {
      alert('Máximo 5 archivos permitidos.');
      input.value = '';
      return;
    }
    const aceptados: File[] = [];
    for (const file of nuevos) {
      if (file.size > 5 * 1024 * 1024) {
        alert(`${file.name} excede 5 MB.`);
        continue;
      }
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        alert(`Formato no soportado: ${file.name}`);
        continue;
      }
      aceptados.push(file);
    }
    this.archivosSeleccionados.set([...actuales, ...aceptados]);
    input.value = '';
  }

  eliminarArchivo(file: File): void {
    this.archivosSeleccionados.update((archivos) => archivos.filter((f) => f !== file));
  }

  submitObjection(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorEnvio.set(false);
    this.objecionSvc
      .guardarObjecion(
        {
          idComparendo: this.idComparendo!,
          argumentos: this.form.value.argumentsGov.trim(),
          telefono: this.form.value.phoneGov,
          email: this.form.value.emailGov.trim(),
          direccionnotifica: this.form.value.addressGov.trim(),
        },
        this.archivosSeleccionados(),
      )
      .subscribe({
        next: (resp) => {
          const r = resp as any;
          if (r?.success === false) {
            this.errorEnvio.set(true);
            this.mensajeErrorEnvio.set(r?.msg || 'No se pudo registrar la objeción.');
            return;
          }
          this.idObjecionCreada.set(r?.idObjecion ?? r?.data?.id ?? r?.id ?? null);
          this.objecionExitosa.set(true);
        },
        error: (err) => {
          this.errorEnvio.set(true);
          this.mensajeErrorEnvio.set(
            err?.error?.msg || err?.error?.message || `Error ${err?.status ?? ''}`,
          );
        },
      });
  }

  descargarCertificado(): void {
    const idObjecion = this.idObjecionCreada();
    if (!idObjecion) return;
    this.objecionSvc
      .descargarCertificado(idObjecion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => descargarBlob(blob, `certificado-objecion-${idObjecion}.pdf`),
        error: (err) => {
          console.error('Error al descargar certificado', err);
        },
      });
  }

  volver(): void {
    this.router.navigate(
      rutasCodigoPolicia(this.router, 'detalle-comparendo', this.ctxNavegacion()),
    );
  }

  finalizarYVolver(): void {
    this.router.navigate(
      rutasCodigoPolicia(this.router, 'lista-comparendos', this.ctxNavegacion()),
    );
  }
}
