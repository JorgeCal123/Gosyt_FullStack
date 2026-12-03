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
import { errorHandler } from './core/errors/errorHandler';

const app = express();

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/empresas', empresasRoutes);
app.use('/api/solicitudes', solicitudesRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/tareas', tareasRoutes);
app.use('/api/evidencias', evidenciasRoutes);
app.use('/api/insumos', insumosRoutes);
app.use('/api/comentarios', comentariosRoutes);
app.use('/api/notificaciones', notificacionesRoutes);

// Alias v1 compatible con la especificación de endpoints (/api/v1/...)
app.use('/api/v1/usuarios', usuariosRoutes);
app.use('/api/v1/tareas', tareasRoutes);
app.use('/api/v1/evidencias', evidenciasRoutes);
app.use('/api/v1/insumos', insumosRoutes);
app.use('/api/v1/comentarios', comentariosRoutes);
app.use('/api/v1/notificaciones', notificacionesRoutes);

app.use(errorHandler);

export default app;
