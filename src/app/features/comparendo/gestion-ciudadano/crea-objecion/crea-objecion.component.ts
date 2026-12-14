
import {
  ChangeDetectorRef,
  Component,
  OnInit,
  inject,
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { ActivatedRoute, Router } from '@angular/router';

import { finalize, timeout } from 'rxjs';

import { CrearObjecionService } from 'src/app/core/services/crear-objecion.service';

import { BusquedaStateService } from 'src/app/core/services/busqueda-state.service';

import {
  marcarAccesoPublicoCodigoPolicia,
  rutasCodigoPolicia,
  RutasCodigoPoliciaCtx,
} from 'src/app/core/helpers/codigo-policia-route.helper';


@Component({
  selector: 'app-crea-objecion',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
  ],
  templateUrl: './crea-objecion.html',
  styleUrls: [],
})
export class CreaObjecionComponent implements OnInit {

  // =========================================================
  // INYECCIONES
  // =========================================================

  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  private readonly objecionSvc = inject(CrearObjecionService);
  private readonly busquedaState = inject(BusquedaStateService);

  private readonly cdr = inject(ChangeDetectorRef);


  // =========================================================
  // ESTADO
  // =========================================================

  idComparendo: number | null = null;

  identificacionParam: string | null = null;

  maxDias: number | null = null;

  fechaHoy = new Date().toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  cargando = true;
  enviando = false;
  descargando = false;

  puedeObjetar = false;

  mensajeNoPuedeObjetar = '';

  errorAlCargar = false;

  objecionExitosa = false;

  idObjecionCreada: number | null = null;

  expediente: string | null = null;

  numeroRadicado: string | null = null;

  errorEnvio = false;

  mensajeErrorEnvio = '';

  archivosSeleccionados: File[] = [];


  // =========================================================
  // CONFIGURACIÓN DE ARCHIVOS
  // =========================================================

  private readonly MAX_ARCHIVOS = 5;

  private readonly MAX_TAMANO = 5 * 1024 * 1024;

  private readonly FORMATOS_PERMITIDOS = [
    'application/pdf',
    'image/jpeg',
    'image/png',
  ];


  // =========================================================
  // FORMULARIO
  // =========================================================

  form: FormGroup = this.fb.group({

    phoneGov: [
      '',
      [
        Validators.required,
        Validators.pattern(/^3\d{9}$/),
      ],
    ],

    emailGov: [
      '',
      [
        Validators.required,
        Validators.email,
      ],
    ],

    addressGov: [
      '',
      Validators.required,
    ],

    argumentsGov: [
      '',
      [
        Validators.required,
        Validators.minLength(10),
      ],
    ],

    termsGov: [
      false,
      Validators.requiredTrue,
    ],

  });


  // =========================================================
  // NAVEGACIÓN
  // =========================================================

  private ctxNavegacion(): RutasCodigoPoliciaCtx {

    return {
      route: this.route,
      busquedaState: this.busquedaState,
    };

  }


  // =========================================================
  // INICIALIZACIÓN
  // =========================================================

  ngOnInit(): void {

    /*
     * Recuperar primero el comparendo antes de ejecutar
     * cualquier helper que pueda modificar el estado.
     */

    const idEstado = Number(
      this.busquedaState.comparendoId
    );

    const idNavegacion = Number(
      history.state?.idComparendo ??
      history.state?.comparendoId ??
      0
    );

    const idRecuperado =
      Number.isSafeInteger(idEstado) && idEstado > 0
        ? idEstado
        : Number.isSafeInteger(idNavegacion) && idNavegacion > 0
          ? idNavegacion
          : null;


    // Marcar acceso público.
    marcarAccesoPublicoCodigoPolicia(
      this.router,
      this.route,
      this.busquedaState
    );


    // Recuperar el ID internamente.
    this.idComparendo = idRecuperado;

    this.identificacionParam =
      this.busquedaState.identificacion;


    if (!this.idComparendo) {

      console.error(
        'No se encontró el comparendo en el estado de navegación.'
      );

      this.errorAlCargar = true;
      this.cargando = false;

      this.mensajeNoPuedeObjetar =
        'No fue posible identificar el comparendo seleccionado. Regrese a la consulta e intente nuevamente.';

      this.actualizarVista();

      return;
    }


    // Sincronizar estado.
    this.busquedaState.comparendoId = this.idComparendo;


    console.log(
      'Iniciando validación interna del comparendo.'
    );


    this.verificarValidarObjecion();

  }


  // =========================================================
  // ACTUALIZACIÓN DE VISTA
  // =========================================================

  private actualizarVista(): void {

    this.cdr.detectChanges();

  }


  // =========================================================
  // VALIDAR DISPONIBILIDAD DE OBJECIÓN
  // =========================================================

  private verificarValidarObjecion(): void {

    if (!this.idComparendo) {

      this.errorAlCargar = true;
      this.cargando = false;

      this.actualizarVista();

      return;
    }



    this.cargando = true;
    this.errorAlCargar = false;
    this.puedeObjetar = false;

    this.mensajeNoPuedeObjetar = '';


    this.objecionSvc
      .validarObjecion(this.idComparendo)
      .pipe(

        timeout(15000),

        finalize(() => {

          this.cargando = false;

          this.actualizarVista();

        })

      )
      .subscribe({

        next: (resp: any) => {

          console.log(
            'Respuesta de validación:',
            resp
          );
          /*
           * Soportar respuesta directa o encapsulada
           * dentro de data.
           */

          const r =
            resp?.data &&
              typeof resp.data === 'object'
              ? resp.data
              : resp;


          this.expediente = r?.expediente ??
            resp?.expediente ??
            null;


          /*
           * La respuesta actual del backend es:
           *
           * {
           *   success: true,
           *   diasHabiles: 0,
           *   fechaComparendo: "2026-12-13",
           *   maxDiasObjecion: 3
           * }
           */

          this.puedeObjetar =
            resp?.success === true ||
            r?.success === true ||
            resp?.puede === true ||
            r?.puede === true;


          this.maxDias =
            Number(
              resp?.maxDiasObjecion ??
              r?.maxDiasObjecion ??
              resp?.diasHabiles ??
              r?.diasHabiles
            ) || null;


          if (!this.puedeObjetar) {

            this.mensajeNoPuedeObjetar =
              r?.msg ||
              r?.message ||
              resp?.msg ||
              resp?.message ||
              'No puede realizar una objeción en este momento.';

          }


          console.log('Estado de validación:', {
            puedeObjetar: this.puedeObjetar,
            maxDias: this.maxDias,
          });

        },

        error: (err) => {

          console.error(
            'Error validando objeción:',
            err
          );

          this.errorAlCargar = true;
          this.puedeObjetar = false;

          this.mensajeNoPuedeObjetar =
            err?.error?.msg ||
            err?.error?.message ||
            (err?.name === 'TimeoutError'
              ? 'La consulta superó el tiempo máximo de espera. Intente nuevamente.'
              : 'No fue posible verificar la disponibilidad para objetar.');

        },

      });

  }


  // =========================================================
  // ARCHIVOS
  // =========================================================

  openFileDialog(): void {

    const input = document.getElementById(
      'fileInputGov'
    ) as HTMLInputElement | null;

    input?.click();

  }


  onFilesChanged(event: Event): void {

    const input = event.target as HTMLInputElement;

    if (!input.files) return;

    const nuevos = Array.from(input.files);


    for (const file of nuevos) {

      if (
        this.archivosSeleccionados.length >=
        this.MAX_ARCHIVOS
      ) {

        alert(
          `Máximo ${this.MAX_ARCHIVOS} archivos permitidos.`
        );

        break;

      }


      const duplicado =
        this.archivosSeleccionados.some(
          f =>
            f.name === file.name &&
            f.size === file.size &&
            f.lastModified === file.lastModified
        );


      if (duplicado) continue;


      if (file.size > this.MAX_TAMANO) {

        alert(`${file.name} excede 5 MB.`);

        continue;

      }


      if (!this.FORMATOS_PERMITIDOS.includes(file.type)) {

        alert(`Formato no soportado: ${file.name}`);

        continue;

      }


      this.archivosSeleccionados.push(file);

    }


    input.value = '';

  }


  eliminarArchivo(file: File): void {

    this.archivosSeleccionados =
      this.archivosSeleccionados.filter(
        f => f !== file
      );

  }


  // =========================================================
  // RADICAR OBJECIÓN
  // =========================================================

  submitObjection(): void {

    if (
      this.enviando ||
      this.objecionExitosa
    ) {
      return;
    }


    if (
      this.cargando ||
      !this.puedeObjetar ||
      !this.idComparendo
    ) {

      this.errorEnvio = true;

      this.mensajeErrorEnvio =
        'No se ha validado la disponibilidad para radicar la objeción.';

      return;

    }


    if (this.form.invalid) {

      this.form.markAllAsTouched();

      return;

    }


    this.errorEnvio = false;
    this.mensajeErrorEnvio = '';

    this.enviando = true;


    const valores = this.form.getRawValue();


    const datos = {

      idComparendo: this.idComparendo,

      argumentos: valores.argumentsGov.trim(),

      telefono: valores.phoneGov.trim(),

      email: valores.emailGov.trim(),

      direccionnotifica: valores.addressGov.trim(),

    };


    this.objecionSvc
      .guardarObjecion(
        datos,
        this.archivosSeleccionados
      )
      .pipe(

        finalize(() => {

          this.enviando = false;

          this.actualizarVista();

        })

      )
      .subscribe({

        next: (resp: any) => {

          console.log(
            'Respuesta radicación:',
            resp
          );


          if (resp?.success === false) {

            this.errorEnvio = true;

            this.mensajeErrorEnvio =
              resp?.msg ||
              resp?.message ||
              'No se pudo registrar la objeción.';

            return;

          }


          this.idObjecionCreada =
            resp?.idObjecion ??
            resp?.data?.idObjecion ??
            resp?.data?.id ??
            resp?.id ??
            null;

          // Número de radicación generado por Orfeo.
          this.numeroRadicado =
            resp?.numeroRadicado ??
            resp?.data?.numeroRadicado ??
            null;

          this.objecionExitosa = true;

        },

        error: (err) => {

          console.error(
            'Error radicando objeción:',
            err
          );

          this.errorEnvio = true;

          this.mensajeErrorEnvio =
            err?.error?.msg ||
            err?.error?.message ||
            err?.message ||
            `Error ${err?.status ?? ''}`;

        },

      });

  }


  // =========================================================
  // DESCARGAR CERTIFICADO
  // =========================================================

  descargarCertificado(): void {

    if (
      !this.idObjecionCreada ||
      this.descargando
    ) {
      return;
    }


    this.descargando = true;


    this.objecionSvc
      .descargarCertificado(this.idObjecionCreada)
      .pipe(

        finalize(() => {

          this.descargando = false;

          this.actualizarVista();

        })

      )
      .subscribe({

        next: (blob) => {

          const url = URL.createObjectURL(blob);

          const a = document.createElement('a');

          a.href = url;

          a.download =
            `certificado-objecion-${this.idObjecionCreada}.pdf`;


          document.body.appendChild(a);

          a.click();

          a.remove();


          setTimeout(
            () => URL.revokeObjectURL(url),
            1000
          );

        },

        error: (err) => {

          console.error(
            'Error al descargar certificado:',
            err
          );

        },

      });

  }


  // =========================================================
  // NAVEGACIÓN
  // =========================================================

  volver(): void {

    this.router.navigate(
      rutasCodigoPolicia(
        this.router,
        'detalle-comparendo',
        this.ctxNavegacion()
      )
    );

  }


  finalizarYVolver(): void {

    this.router.navigate(
      rutasCodigoPolicia(
        this.router,
        'lista-comparendos',
        this.ctxNavegacion()
      )
    );

  }

}
