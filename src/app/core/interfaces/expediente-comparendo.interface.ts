/** Fila del reporte (columnas en el orden definido por saul3). */
export type RegistroExpedienteElectronicoGenerado = Record<string, string | number | null>;

export interface ExpedientesElectronicosGeneradosData {
  fechaInicial: string;
  fechaFinal: string;
  estadoCodigo?: string | null;
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  registros: RegistroExpedienteElectronicoGenerado[];
}

export interface ExpedientesElectronicosGeneradosRespuesta {
  success: boolean;
  msg: string;
  data?: ExpedientesElectronicosGeneradosData;
}