/** Opción de un catálogo de nomenclatura (tablas pnitem / pncampoxitem). */
export interface OpcionCatalogo {
  estandar: string;
  texto: string;
}

/** Catálogos del plugin de dirección: GET /nomenclatura/catalogos-direccion. */
export interface CatalogosDireccion {
  tipoVia: OpcionCatalogo[];
  letraVia: OpcionCatalogo[];
  bisVia: OpcionCatalogo[];
  sectorVia: OpcionCatalogo[];
  tipoViaCruce: OpcionCatalogo[];
  letraCruce: OpcionCatalogo[];
  bisCruce: OpcionCatalogo[];
  sectorCruce: OpcionCatalogo[];
  complemento: OpcionCatalogo[];
}

/**
 * Componentes de una dirección de Cali (norma DAPM):
 * VIA NUMERO[LETRA] [BIS] [SECTOR] # [TIPO_VIA_CRUCE] NUMERO[LETRA] [BIS] [SECTOR] - PLACA
 */
export interface ComponentesDireccion {
  via: string;
  numeroVia: string;
  letraVia: string;
  bisVia: boolean;
  sectorVia: string;
  tipoViaCruce: string;
  numeroCruce: string;
  letraCruce: string;
  bisCruce: boolean;
  sectorCruce: string;
  placa: string;
  informacionAdicional: string;
}

/** Registro igual en la tabla nomenclatura. */
export interface CoincidenciaNomenclatura {
  idNomenclatura: number;
  direccion: string;
  direccionVisual: string | null;
  informacionAdicional: string | null;
  idPredio: number | null;
  npn: string | null;
  estado: string | null;
}

/** Dirección registrada de un predio, encontrada por su NPN (ya separada en componentes). */
export interface DireccionPredio extends CoincidenciaNomenclatura {
  componentes: ComponentesDireccion;
  completa: boolean;
}

/** POST /nomenclatura/direcciones/normalizacion. */
export interface DireccionNormalizada {
  /** Formato para guardar y buscar: `CL 47A OESTE 5C BIS 4`. */
  direccion: string;
  /** Formato para mostrar: `Calle 47A Oeste # 5C BIS - 04`. */
  direccionVisual: string;
  informacionAdicional: string;
  componentes: ComponentesDireccion;
  estaRegistrada: boolean;
  coincidencias: CoincidenciaNomenclatura[];
}

/** POST /nomenclatura/direcciones/interpretacion. */
/** Resultado de comparar la lectura de la IA con la de las reglas (VerificacionIaDireccionServicio). */
export type EstadoVerificacionIa =
  'inactiva' | 'no_disponible' | 'descartada' | 'coincide' | 'diferente';

export interface DiferenciaVerificacionIa {
  campo: string;
  reglas: string;
  ia: string;
}

export interface VerificacionIaDireccion {
  estado: EstadoVerificacionIa;
  mensaje: string;
  diferencias: DiferenciaVerificacionIa[];
  dudas: string[];
  segundos: number | null;
}

export interface InterpretacionDireccion {
  /** `npn` cuando el texto era un número predial: llegan las direcciones del predio. */
  tipo: 'direccion' | 'npn';
  npn: string | null;
  direccionesPredio: DireccionPredio[];
  componentes: ComponentesDireccion;
  completa: boolean;
  dudas: string[];
  normalizada: DireccionNormalizada | null;
  /** La IA solo verifica: nunca cambia los componentes interpretados por las reglas. */
  verificacionIa?: VerificacionIaDireccion;
}

/** Lo que entrega el plugin al formulario (mismos datos que devolvía el plugin del DAPM en SAUL). */
export interface DireccionSeleccionada {
  /** Valor que se guarda en el campo: dirección + información adicional, como en SAUL. */
  valor: string;
  direccion: string;
  direccionVisual: string;
  informacionAdicional: string;
  idNomenclatura: number | null;
  idPredio: number | null;
  npn: string | null;
}

export const COMPONENTES_DIRECCION_VACIOS: Readonly<ComponentesDireccion> = {
  via: '',
  numeroVia: '',
  letraVia: '',
  bisVia: false,
  sectorVia: '',
  tipoViaCruce: '',
  numeroCruce: '',
  letraCruce: '',
  bisCruce: false,
  sectorCruce: '',
  placa: '',
  informacionAdicional: '',
};
