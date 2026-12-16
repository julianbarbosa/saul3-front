import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import {
  PersonaRegistraduria,
  RegistraduriaService,
} from '../../../core/services/registraduria.service';
import { Button } from '../../../shared/components/button/button';
import { SelectBarrio } from '../../../shared/components/composites/select-barrio/select-barrio';
import { PageHeader } from '../../../shared/components/header/header';
import { InputDireccion } from '../../../shared/components/input-direccion/input-direccion';
import { InputText } from '../../../shared/components/input-text/input-text';
import { Select } from '../../../shared/components/select/select';

type ZonaPredio = 'urbana' | 'rural';
type CampoTexto =
  | 'identificacion'
  | 'tipoDocumento'
  | 'nombre'
  | 'apellido'
  | 'correo'
  | 'telefono'
  | 'direccionSolicitante'
  | 'direccionPredio'
  | 'informacionAdicional'
  | 'localizacion'
  | 'npn'
  | 'numeroPredial'
  | 'matricula'
  | 'barrio';

function correoValido(control: AbstractControl): ValidationErrors | null {
  const valor = String(control.value ?? '').trim();
  if (!valor) {
    return null;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor) ? null : { email: true };
}

function npnValido(control: AbstractControl): ValidationErrors | null {
  const valor = String(control.value ?? '').trim();
  if (!valor) {
    return null;
  }
  return /^\d{30}$/.test(valor) ? null : { npn: true };
}

function matriculaValida(control: AbstractControl): ValidationErrors | null {
  const valor = String(control.value ?? '').trim();
  if (!valor || valor === '370-') {
    return { matricula: true };
  }
  return /^370-\d{5,8}$/.test(valor) ? null : { matricula: true };
}

@Component({
  selector: 'app-radicar-solicitud',
  imports: [ReactiveFormsModule, PageHeader, InputText, InputDireccion, Select, SelectBarrio, Button],
  templateUrl: './radicar-solicitud.html',
  styleUrl: './radicar-solicitud.css',
})
export class RadicarSolicitud {
  private readonly registraduria = inject(RegistraduriaService);
  private consultaIdentificacion = 0;
  private ultimaIdentificacionOk = '';

  readonly titulo = 'Solicitud de Líneas de Demarcación';
  readonly tiposDocumento = [
    { value: '1', label: 'Cédula' },
    { value: '2', label: 'NIT' },
  ];

  readonly formulario = new FormGroup({
    identificacion: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    tipoDocumento: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    nombre: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    apellido: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    correo: new FormControl('', { nonNullable: true, validators: [correoValido] }),
    telefono: new FormControl('', { nonNullable: true }),
    direccionSolicitante: new FormControl('', { nonNullable: true }),
    zona: new FormControl<ZonaPredio>('urbana', { nonNullable: true }),
    direccionPredio: new FormControl('', { nonNullable: true }),
    informacionAdicional: new FormControl('', { nonNullable: true }),
    localizacion: new FormControl('', { nonNullable: true }),
    npn: new FormControl('', { nonNullable: true, validators: [Validators.required, npnValido] }),
    numeroPredial: new FormControl('', { nonNullable: true }),
    matricula: new FormControl('370-', {
      nonNullable: true,
      validators: [Validators.required, matriculaValida],
    }),
    barrio: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  readonly enviado = signal(false);
  readonly consultandoIdentificacion = signal(false);
  readonly errorIdentificacion = signal('');
  readonly avisoIdentificacion = signal('');

  get zonaUrbana(): boolean {
    return this.formulario.controls.zona.value === 'urbana';
  }

  get correoInvalido(): boolean {
    const correo = this.formulario.controls.correo;
    return (this.enviado() || correo.touched) && correo.hasError('email');
  }

  marcarCorreo(): void {
    this.formulario.controls.correo.markAsTouched();
  }

  mensajeIdentificacion(): string {
    return this.errorIdentificacion() || 'La identificación es obligatoria';
  }

  identificacionInvalida(): boolean {
    return this.errorIdentificacion() !== '';
  }

  actualizar(campo: CampoTexto, valor: string): void {
    const normalizado = this.normalizar(campo, valor);
    this.formulario.controls[campo].setValue(normalizado);
    if (campo === 'identificacion') {
      this.errorIdentificacion.set('');
      this.avisoIdentificacion.set('');
    }
    if (campo === 'tipoDocumento' && normalizado === '1') {
      this.consultarIdentificacion();
    }
  }

  /**
   * Consulta la cédula en Registraduría y completa los datos del solicitante
   * que vengan en la respuesta. El NIT no se consulta.
   */
  consultarIdentificacion(): void {
    const tipo = this.formulario.controls.tipoDocumento.value;
    const identificacion = this.formulario.controls.identificacion.value.trim();
    if (tipo === '2' || !identificacion) {
      return;
    }
    if (!/^\d+$/.test(identificacion)) {
      this.errorIdentificacion.set('La identificación debe contener solo números.');
      return;
    }
    if (identificacion === this.ultimaIdentificacionOk) {
      return;
    }

    const consulta = ++this.consultaIdentificacion;
    this.consultandoIdentificacion.set(true);
    this.errorIdentificacion.set('');
    this.avisoIdentificacion.set('');
    this.registraduria.consultarPersona(identificacion).subscribe({
      next: (persona) => {
        if (consulta !== this.consultaIdentificacion) {
          return;
        }
        this.consultandoIdentificacion.set(false);
        if (!persona) {
          this.errorIdentificacion.set('No se encontró la identificación en la Registraduría.');
          return;
        }
        this.aplicarPersona(persona);
        this.ultimaIdentificacionOk = identificacion;
        this.avisoIdentificacion.set('Datos del solicitante tomados de la Registraduría.');
      },
      error: () => {
        if (consulta !== this.consultaIdentificacion) {
          return;
        }
        this.consultandoIdentificacion.set(false);
        this.errorIdentificacion.set(
          'No fue posible consultar la identificación en la Registraduría.',
        );
      },
    });
  }

  private normalizar(campo: CampoTexto, valor: string): string {
    if (campo === 'identificacion') {
      return valor.replace(/\D/g, '');
    }
    if (campo === 'npn') {
      return valor.replace(/\D/g, '').slice(0, 30);
    }
    if (campo === 'numeroPredial') {
      return valor.toUpperCase();
    }
    if (campo === 'matricula') {
      const digitos = valor.replace(/^370-?/, '').replace(/\D/g, '').slice(0, 8);
      return `370-${digitos}`;
    }
    return valor;
  }

  cambiarZona(zona: ZonaPredio): void {
    this.formulario.controls.zona.setValue(zona);
  }

  crear(): void {
    this.enviado.set(true);
    this.formulario.markAllAsTouched();
  }

  cancelar(): void {
    this.formulario.reset({
      identificacion: '',
      tipoDocumento: '',
      nombre: '',
      apellido: '',
      correo: '',
      telefono: '',
      direccionSolicitante: '',
      zona: 'urbana',
      direccionPredio: '',
      informacionAdicional: '',
      localizacion: '',
      npn: '',
      numeroPredial: '',
      matricula: '370-',
      barrio: '',
    });
    this.enviado.set(false);
    this.consultandoIdentificacion.set(false);
    this.errorIdentificacion.set('');
    this.avisoIdentificacion.set('');
    this.ultimaIdentificacionOk = '';
    this.consultaIdentificacion += 1;
  }

  private aplicarPersona(persona: PersonaRegistraduria): void {
    const nombre = unir(persona.primerNombre, persona.segundoNombre);
    const apellido = unir(persona.primerApellido, persona.particula, persona.segundoApellido);
    if (nombre) {
      this.formulario.controls.nombre.setValue(nombre);
    }
    if (apellido) {
      this.formulario.controls.apellido.setValue(apellido);
    }
    if (persona.correo) {
      this.formulario.controls.correo.setValue(persona.correo);
    }
    if (persona.telefono) {
      this.formulario.controls.telefono.setValue(persona.telefono);
    }
    if (persona.direccion) {
      this.formulario.controls.direccionSolicitante.setValue(persona.direccion);
    }
    if (!this.formulario.controls.tipoDocumento.value) {
      this.formulario.controls.tipoDocumento.setValue('1');
    }
  }
}

function unir(...partes: string[]): string {
  return partes.map((parte) => parte.trim()).filter(Boolean).join(' ');
}
