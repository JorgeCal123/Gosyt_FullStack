import { Request, Response, NextFunction } from 'express';
import { ReportesService, TipoReporte } from './reportes.service';

const service = new ReportesService();

export class ReportesController {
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

  async consultar(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await service.consultar(this.extraerFiltros(req), req.user!));
    } catch (error) {
      next(error);
    }
  }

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
