import path from 'path';
import express from 'express';
import empresasRoutes from './modules/empresas/empresa.routes';
import solicitudesRoutes from './modules/solicitudes/solicitudes.routes';
import usuariosRoutes from './modules/usuarios/usuarios.routes';
import authRoutes from './modules/auth/auth.routes';
import tareasRoutes from './modules/tareas/tareas.routes';
import evidenciasRoutes from './modules/evidencias/evidencias.routes';
import insumosRoutes from './modules/insumos/insumos.routes';
import comentariosRoutes from './modules/comentarios/comentarios.routes';
import notificacionesRoutes from './modules/notificaciones/notificaciones.routes';
import planesRoutes from './modules/planes/planes.routes';
import pagosRoutes from './modules/pagos/pagos.routes';
import dashboardsRoutes from './modules/dashboards/dashboards.routes';
import reportesRoutes from './modules/reportes/reportes.routes';
import { errorHandler } from './core/errors/errorHandler';

const app = express();

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization'
  );
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json());
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/empresas', empresasRoutes);
app.use('/api/solicitudes', solicitudesRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/tareas', tareasRoutes);
app.use('/api/evidencias', evidenciasRoutes);
app.use('/api/insumos', insumosRoutes);
app.use('/api/comentarios', comentariosRoutes);
app.use('/api/notificaciones', notificacionesRoutes);
app.use('/api/planes', planesRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/dashboards', dashboardsRoutes);
app.use('/api/reportes', reportesRoutes);

// Alias v1
app.use('/api/v1/usuarios', usuariosRoutes);
app.use('/api/v1/tareas', tareasRoutes);
app.use('/api/v1/evidencias', evidenciasRoutes);
app.use('/api/v1/insumos', insumosRoutes);
app.use('/api/v1/comentarios', comentariosRoutes);
app.use('/api/v1/notificaciones', notificacionesRoutes);
app.use('/api/v1/planes', planesRoutes);
app.use('/api/v1/pagos', pagosRoutes);
app.use('/api/v1/dashboards', dashboardsRoutes);
app.use('/api/v1/reportes', reportesRoutes);

app.use(errorHandler);

export default app;
