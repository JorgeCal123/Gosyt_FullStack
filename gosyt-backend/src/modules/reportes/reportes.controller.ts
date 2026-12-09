import { Request, Response, NextFunction } from 'express';
import { ReportesService, TipoReporte } from './reportes.service';

const service = new ReportesService();

export class ReportesController {
  // Extrae y normaliza los filtros de búsqueda desde los query params
  private extraerFiltros(req: Request) {
    return {
      tipo: (typeof req.query.tipo === 'string' ? req.query.tipo : 'tareas') as TipoReporte,
      desde: typeof req.query.desde === 'string' ? req.query.desde : undefined,
      hasta: typeof req.query.hasta === 'string' ? req.query.hasta : undefined,
      estado: typeof req.query.estado === 'string' ? req.query.estado : undefined,
      coordinador_id:
        typeof req.query.coordinador_id === 'string' ? req.query.coordinador_id : undefined,
      tecnico_id: typeof req.query.tecnico_id === 'string' ? req.query.tecnico_id : undefined,
    };
  }

  // Consulta los datos de un reporte filtrado por fechas, estado o responsables
  async consultar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.consultar(this.extraerFiltros(req), req.user!));
    } catch (error) {
      next(error);
    }
  }

  // Genera y descarga el reporte consultado en formato Excel (.xlsx)
  async exportarExcel(req: Request, res: Response, next: NextFunction) {
    try {
      const filtros = this.extraerFiltros(req);
      const buffer = await service.exportarExcel(filtros, req.user!);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="reporte_${filtros.tipo}_gosyt.xlsx"`
      );
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}
