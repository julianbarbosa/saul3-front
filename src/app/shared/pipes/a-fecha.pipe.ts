import { Pipe, PipeTransform } from '@angular/core';

import { convertirAFecha } from '../utils/fecha';

/** Convierte una fecha del API a `Date`; combinar con `date` para darle formato. */
@Pipe({ name: 'aFecha' })
export class AFechaPipe implements PipeTransform {
  transform(valor: string | null | undefined): Date | null {
    return convertirAFecha(valor);
  }
}
