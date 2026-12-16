import { Component, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

import { Button } from '../../../shared/components/button/button';
import { SelectBarrio } from '../../../shared/components/composites/select-barrio/select-barrio';
import { PageHeader } from '../../../shared/components/header/header';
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
  imports: [ReactiveFormsModule, PageHeader, InputText, Select, SelectBarrio, Button],
  templateUrl: './radicar-solicitud.html',
  styleUrl: './radicar-solicitud.css',
})
export class RadicarSolicitud {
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

  actualizar(campo: CampoTexto, valor: string): void {
    this.formulario.controls[campo].setValue(this.normalizar(campo, valor));
  }

  private normalizar(campo: CampoTexto, valor: string): string {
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
  }
}
