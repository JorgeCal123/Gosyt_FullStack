/**
 * PRUEBAS DE SIMULACIÓN DE PAGO, REPORTES Y NOTIFICACIONES (RF-14, RF-18, Módulo 13 y 14)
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

let fixture;
let tokenAdmin;

before(async () => {
  await startTestServer();
  fixture = await createTestEmpresaFixture();
  tokenAdmin = (
    await api('POST', '/auth/login', {
      body: { correo: fixture.admin.correo, password: fixture.password },
    })
  ).data.token;
});

after(async () => {
  await cleanupTestEmpresa(fixture?.empresa?.id);
  await stopTestServer();
});

test('CP-17 (Pagos): Simulación de pago fallido mantiene el plan actual sin cambios', async () => {
  const planes = await api('GET', '/planes/publicos');
  assert.equal(planes.status, 200);
  const planPago = planes.data[0];

  const iniciar = await api('POST', '/pagos/iniciar', {
    token: tokenAdmin,
    body: { plan_id: planPago.id },
  });
  assert.equal(iniciar.status, 201);

  const rechazar = await api('POST', `/pagos/${iniciar.data.pago.id}/confirmar`, {
    token: tokenAdmin,
    body: { resultado: 'Rechazado' },
  });
  assert.equal(rechazar.status, 200);
  assert.equal(rechazar.data.pago.estado, 'Rechazado');

  const miEmpresa = await api('GET', '/empresas/mi-empresa', { token: tokenAdmin });
  assert.equal(miEmpresa.data.plan, 'Prueba gratuita');
});

test('CP-18 (Pagos): Simulación de pago exitoso activa el plan seleccionado', async () => {
  const planes = await api('GET', '/planes/publicos');
  const planPago = planes.data[0];

  const iniciar = await api('POST', '/pagos/iniciar', {
    token: tokenAdmin,
    body: { plan_id: planPago.id },
  });
  assert.equal(iniciar.status, 201);

  const aprobar = await api('POST', `/pagos/${iniciar.data.pago.id}/confirmar`, {
    token: tokenAdmin,
    body: { resultado: 'Aprobado' },
  });
  assert.equal(aprobar.status, 200);
  assert.equal(aprobar.data.pago.estado, 'Aprobado');
  assert.equal(aprobar.data.empresa.plan, planPago.nombre);
});

test('CP-19 (RF-18, Reportes): Consulta de notificaciones y reportes de tareas de la empresa', async () => {
  const notifs = await api('GET', '/notificaciones', { token: tokenAdmin });
  assert.equal(notifs.status, 200);
  assert.ok(Array.isArray(notifs.data));

  const rep = await api('GET', '/reportes?tipo=tareas', { token: tokenAdmin });
  assert.equal(rep.status, 200);
});
