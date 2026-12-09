/**
 * PRUEBAS DE USUARIOS, PLANES Y VENCIMIENTO DEL SERVICIO (RF-03, RF-12, RF-13, RF-14, RF-15)
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  api,
  cleanupTestEmpresa,
  createTestEmpresaFixture,
  startTestServer,
  stopTestServer,
} from './helpers.mjs';

let empresaActiva;
let empresaVencida;

before(async () => {
  await startTestServer();
  empresaActiva = await createTestEmpresaFixture({ expired: false });
  empresaVencida = await createTestEmpresaFixture({ expired: true });
});

after(async () => {
  await cleanupTestEmpresa(empresaActiva?.empresa?.id);
  await cleanupTestEmpresa(empresaVencida?.empresa?.id);
  await stopTestServer();
});

test('CP-10 (RF-12): admin_empresa consulta sus cupos disponibles y planes activos', async () => {
  const login = await api('POST', '/auth/login', {
    body: { correo: empresaActiva.admin.correo, password: empresaActiva.password },
  });
  const cupos = await api('GET', '/usuarios/cupos', { token: login.data.token });
  assert.equal(cupos.status, 200);
  assert.ok(cupos.data.plan, 'Debe devolver el plan y cupos de la empresa');

  const planes = await api('GET', '/planes', { token: login.data.token });
  assert.equal(planes.status, 200);
  assert.ok(planes.data.length >= 1);
});

test('CP-11 (RF-03): admin_empresa crea usuario manual y rechaza correo duplicado', async () => {
  const login = await api('POST', '/auth/login', {
    body: { correo: empresaActiva.admin.correo, password: empresaActiva.password },
  });

  const nuevoCorreo = `nuevo.${Date.now()}@test.local`;
  const crear = await api('POST', '/usuarios', {
    token: login.data.token,
    body: {
      nombre: 'Nuevo',
      apellido: 'Tecnico',
      cedula: `${Math.floor(10000000 + Math.random() * 89999999)}`,
      tipo_documento: 'CC',
      correo: nuevoCorreo,
      telefono: '3110009988',
      rol: 'tecnico',
    },
  });
  assert.equal(crear.status, 201);
  assert.equal(crear.data.usuario.estado_credenciales, 'PENDIENTE_CREACION');

  const duplicado = await api('POST', '/usuarios', {
    token: login.data.token,
    body: {
      nombre: 'Duplicado',
      apellido: 'Tecnico',
      cedula: '99887766',
      tipo_documento: 'CC',
      correo: nuevoCorreo,
      telefono: '3110009988',
      rol: 'tecnico',
    },
  });
  assert.equal(duplicado.status, 409);
});

test('CP-12 (RF-14, RF-15): Plan vencido bloquea empleados en login pero deja solo lectura al admin_empresa', async () => {
  const loginTec = await api('POST', '/auth/login', {
    body: { correo: empresaVencida.tecLider.correo, password: empresaVencida.password },
  });
  assert.equal(loginTec.status, 403);

  const loginAdmin = await api('POST', '/auth/login', {
    body: { correo: empresaVencida.admin.correo, password: empresaVencida.password },
  });
  assert.equal(loginAdmin.status, 200);

  // Lectura permitida
  const verTareas = await api('GET', '/tareas', { token: loginAdmin.data.token });
  assert.equal(verTareas.status, 200);

  // Escritura bloqueada
  const crearTarea = await api('POST', '/tareas', {
    token: loginAdmin.data.token,
    body: {
      titulo: 'Tarea bloqueada',
      descripcion: 'No debe crearse',
      cliente: 'Cliente',
      telefono: '3000000000',
      fecha_limite: new Date(Date.now() + 86400000).toISOString(),
    },
  });
  assert.equal(crearTarea.status, 403);
});
