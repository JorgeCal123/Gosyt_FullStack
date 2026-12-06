export type TipoReporte = 'tareas' | 'insumos' | 'evidencias' | 'empresas';

export interface ReporteResponse {
  tipo: TipoReporte;
  descripcion: string;
  total: number;
  filas: Array<Record<string, unknown>>;
}
