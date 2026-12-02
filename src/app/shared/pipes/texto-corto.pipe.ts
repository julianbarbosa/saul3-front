import { Pipe, PipeTransform } from '@angular/core';

import { excedeLimiteTexto, recortarTexto } from '../utils/texto';

/** Recorta un texto largo a `limite` caracteres y le agrega «…» si lo recortó. */
@Pipe({ name: 'textoCorto' })
export class TextoCortoPipe implements PipeTransform {
  transform(texto: string | null | undefined, limite: number): string {
    const recortado = recortarTexto(texto, limite);
    return excedeLimiteTexto(texto, limite) ? `${recortado}…` : recortado;
  }
}
