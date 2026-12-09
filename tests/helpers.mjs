import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dotenv = require('../gosyt-backend/node_modules/dotenv');
dotenv.config({ path: path.resolve(__dirname, '../gosyt-backend/.env'), quiet: true });

const app = require('../gosyt-backend/dist/app').default;
const { sequelize } = require('../gosyt-backend/dist/config/database');
const { Empresa } = require('../gosyt-backend/dist/modules/empresas/empresa.model');
const { Usuario } = require('../gosyt-backend/dist/modules/usuarios/usuarios.model');
const { Tarea, AsignacionTarea } = require('../gosyt-backend/dist/modules/tareas/tareas.model');
const { Evidencia, Archivo } = require('../gosyt-backend/dist/modules/evidencias/evidencias.model');
const { SolicitudInsumo, InsumoItem } = require('../gosyt-backend/dist/modules/insumos/insumos.model');
const { Comentario } = require('../gosyt-backend/dist/modules/comentarios/comentarios.model');
const { Notificacion } = require('../gosyt-backend/dist/modules/notificaciones/notificaciones.model');
const { Pago } = require('../gosyt-backend/dist/modules/pagos/pagos.model');
const { hashPassword } = require('../gosyt-backend/dist/core/utils/hash');

let server;
let baseUrl = '';

export async function startTestServer() {
  if (server) return baseUrl;
  await sequelize.authenticate();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
  return baseUrl;
}

export async function stopTestServer() {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
    server = null;
  }
  await sequelize.close();
}

export async function api(method, path, { body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

export async function createTestEmpresaFixture({ expired = false } = {}) {
  const uid = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const passHash = await hashPassword('ClavePrueba123*');

  const empresa = await Empresa.create({
    nombre: `Empresa Test ${uid}`,
    correo_contacto: `admin.${uid}@test.local`,
    telefono: '3001112233',
    estado: 'Activa',
    isActive: true,
    plan: 'Prueba gratuita',
    trialExpiresAt: new Date(
      Date.now() + (expired ? -5 : 25) * 24 * 60 * 60 * 1000
    ),
  });

  const admin = await Usuario.create({
    nombre: 'Admin',
    apellido: 'Prueba',
    correo: `admin.${uid}@test.local`,
    telefono: '3001112233',
    password_hash: passHash,
    rol: 'admin_empresa',
    estado_habilitacion: 'Activo',
    estado_credenciales: 'CONTRASEÑA_CREADA',
    empresa_id: empresa.id,
  });

  const coord = await Usuario.create({
    nombre: 'Coord',
    apellido: 'Prueba',
    correo: `coord.${uid}@test.local`,
    telefono: '3002223344',
    cedula: '10101010',
    tipo_documento: 'CC',
    password_hash: passHash,
    rol: 'coordinador',
    estado_habilitacion: 'Activo',
    estado_credenciales: 'CONTRASEÑA_CREADA',
    empresa_id: empresa.id,
  });

  const tecLider = await Usuario.create({
    nombre: 'Tecnico',
    apellido: 'Lider',
    correo: `lider.${uid}@test.local`,
    telefono: '3003334455',
    cedula: '20202020',
    tipo_documento: 'CC',
    password_hash: passHash,
    rol: 'tecnico',
    estado_habilitacion: 'Activo',
    estado_credenciales: 'CONTRASEÑA_CREADA',
    empresa_id: empresa.id,
  });

  const tecApoyo = await Usuario.create({
    nombre: 'Tecnico',
    apellido: 'Apoyo',
    correo: `apoyo.${uid}@test.local`,
    telefono: '3004445566',
    cedula: '30303030',
    tipo_documento: 'CC',
    password_hash: passHash,
    rol: 'tecnico',
    estado_habilitacion: 'Activo',
    estado_credenciales: 'CONTRASEÑA_CREADA',
    empresa_id: empresa.id,
  });

  return {
    empresa,
    password: 'ClavePrueba123*',
    admin,
    coord,
    tecLider,
    tecApoyo,
  };
}

export async function cleanupTestEmpresa(empresaId) {
  if (!empresaId) return;
  const tareas = await Tarea.findAll({ where: { empresa_id: empresaId }, attributes: ['id'], raw: true });
  const tareaIds = tareas.map((t) => t.id);

  await Notificacion.destroy({ where: { empresa_id: empresaId } });
  await Comentario.destroy({ where: { empresa_id: empresaId } });
  await Pago.destroy({ where: { empresa_id: empresaId } });

  if (tareaIds.length > 0) {
    const sols = await SolicitudInsumo.findAll({ where: { tarea_id: tareaIds }, attributes: ['id'], raw: true });
    const solIds = sols.map((s) => s.id);
    if (solIds.length > 0) {
      await InsumoItem.destroy({ where: { solicitud_id: solIds } });
    }
    await SolicitudInsumo.destroy({ where: { tarea_id: tareaIds } });

    const evs = await Evidencia.findAll({ where: { tarea_id: tareaIds }, attributes: ['id'], raw: true });
    const evIds = evs.map((e) => e.id);
    if (evIds.length > 0) {
      await Archivo.destroy({ where: { evidencia_id: evIds } });
    }
    await Evidencia.destroy({ where: { tarea_id: tareaIds } });
    await AsignacionTarea.destroy({ where: { tarea_id: tareaIds } });
    await Tarea.destroy({ where: { id: tareaIds } });
  }

  await Usuario.destroy({ where: { empresa_id: empresaId } });
  await Empresa.destroy({ where: { id: empresaId } });
}
