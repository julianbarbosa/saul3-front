import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, Observable, shareReplay, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  CatalogosDireccion,
  ComponentesDireccion,
  DireccionNormalizada,
  InterpretacionDireccion,
} from '../interfaces/nomenclatura.interface';

interface RespuestaNomenclatura<T> {
  success: boolean;
  msg: string;
  data: T;
}

/** Plugin de dirección: reglas de la nomenclatura del DAPM en el backend (módulo Nomenclatura de saul3). */
@Injectable({ providedIn: 'root' })
export class NomenclaturaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.SAUL3_API_URL}/nomenclatura`;
  private catalogos$: Observable<CatalogosDireccion> | null = null;

  /** Catálogos del formulario. Se piden una sola vez por sesión; si fallan, se vuelven a pedir. */
  listarCatalogos(): Observable<CatalogosDireccion> {
    this.catalogos$ ??= this.http
      .get<RespuestaNomenclatura<CatalogosDireccion>>(`${this.base}/catalogos-direccion`)
      .pipe(
        map((respuesta) => respuesta.data),
        catchError((error: unknown) => {
          this.catalogos$ = null;
          return throwError(() => error);
        }),
        shareReplay(1),
      );
    return this.catalogos$;
  }

  /** Arma la dirección con las reglas del DAPM y la busca en la tabla nomenclatura. */
  normalizar(componentes: ComponentesDireccion): Observable<DireccionNormalizada> {
    return this.http
      .post<RespuestaNomenclatura<DireccionNormalizada>>(
        `${this.base}/direcciones/normalizacion`,
        componentes,
      )
      .pipe(map((respuesta) => respuesta.data));
  }

  /** Separa en componentes una dirección escrita como texto (reglas determinísticas, sin IA). */
  interpretar(texto: string): Observable<InterpretacionDireccion> {
    return this.http
      .post<RespuestaNomenclatura<InterpretacionDireccion>>(
        `${this.base}/direcciones/interpretacion`,
        { texto },
      )
      .pipe(map((respuesta) => respuesta.data));
  }
}
