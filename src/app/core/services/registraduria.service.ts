import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Datos de una persona devueltos por la consulta de Registraduría. */
export interface PersonaRegistraduria {
  nuip: string;
  primerNombre: string;
  segundoNombre: string;
  primerApellido: string;
  particula: string;
  segundoApellido: string;
  correo: string;
  telefono: string;
  direccion: string;
}

/**
 * Consulta de cédula en Registraduría.
 * POST /registraduria/persona/consultar
 */
@Injectable({ providedIn: 'root' })
export class RegistraduriaService {
  private readonly http = inject(HttpClient);

  /** `null` cuando la respuesta no trae una persona. Los errores HTTP se propagan. */
  consultarPersona(identificacion: string): Observable<PersonaRegistraduria | null> {
    return this.http
      .post<unknown>(`${environment.SAUL3_API_URL}/registraduria/persona/consultar`, {
        identificacion,
      })
      .pipe(map((respuesta) => personaDesdeRegistraduria(respuesta)));
  }
}

export function personaDesdeRegistraduria(respuesta: unknown): PersonaRegistraduria | null {
  const cuerpo = comoRegistro(respuesta);
  if (!cuerpo || cuerpo['success'] === false) {
    return null;
  }
  if (cuerpo['result'] != null && cuerpo['result'] !== 'OK') {
    return null;
  }

  const lista = Array.isArray(cuerpo['data']) ? cuerpo['data'] : cuerpo['data'] != null ? [cuerpo['data']] : [];
  const registros = lista.map(comoRegistro).filter((registro): registro is Record<string, unknown> => registro !== null);
  const persona = registros[0] ?? (tieneNombre(cuerpo) ? cuerpo : null);
  if (!persona || !tieneNombre(persona)) {
    return null;
  }

  return {
    nuip: texto(persona, 'nuip'),
    primerNombre: texto(persona, 'primerNombre', 'primer_nombre'),
    segundoNombre: texto(persona, 'segundoNombre', 'segundo_nombre'),
    primerApellido: texto(persona, 'primerApellido', 'primer_apellido'),
    particula: texto(persona, 'particula'),
    segundoApellido: texto(persona, 'segundoApellido', 'segundo_apellido'),
    correo: texto(persona, 'correo', 'email', 'correoElectronico'),
    telefono: texto(persona, 'telefono', 'celular'),
    direccion: texto(persona, 'direccion', 'direccionResidencia'),
  };
}

function tieneNombre(registro: Record<string, unknown>): boolean {
  return (
    texto(registro, 'primerNombre', 'primer_nombre', 'primerApellido', 'primer_apellido').length > 0
  );
}

function texto(registro: Record<string, unknown>, ...claves: string[]): string {
  for (const clave of claves) {
    const valor = registro[clave];
    if (typeof valor === 'string' && valor.trim()) {
      return valor.trim();
    }
    if (typeof valor === 'number') {
      return String(valor);
    }
  }
  return '';
}

function comoRegistro(valor: unknown): Record<string, unknown> | null {
  if (typeof valor === 'string') {
    try {
      return comoRegistro(JSON.parse(valor));
    } catch {
      return null;
    }
  }
  if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
    return valor as Record<string, unknown>;
  }
  return null;
}
