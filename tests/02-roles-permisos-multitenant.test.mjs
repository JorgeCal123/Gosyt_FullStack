/**
 * PRUEBAS DE ROLES, PERMISOS Y AISLAMIENTO MULTI-EMPRESA (RF-02, RF-16, Alcance 5.7 y 6)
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

let empresaA;
let empresaB;

before(async () => {
  await startTestServer();
  empresaA = await createTestEmpresaFixture();
  empresaB = await createTestEmpresaFixture();
});

after(async () => {
  await cleanupTestEmpresa(empresaA?.empresa?.id);
  await cleanupTestEmpresa(empresaB?.empresa?.id);
  await stopTestServer();
});

test('CP-07 (RF-16): owner_gosyt consulta empresas clientes y tiene restringidas tareas operativas', async () => {

  const loginOwner = await api('POST', '/auth/login', {
    body: { correo: 'owner@gosyt.com', password: '1234' },
  });
  assert.equal(loginOwner.status, 200);

  const empresas = await api('GET', '/empresas', { token: loginOwner.data.token });
  assert.equal(empresas.status, 200);
  assert.ok(Array.isArray(empresas.data));

  const tareasOwner = await api('GET', '/tareas', { token: loginOwner.data.token });
  assert.equal(tareasOwner.status, 403);
});

test('CP-08 (RF-02): Técnico no puede acceder al directorio de usuarios ni a planes (403)', async () => {
  const loginTec = await api('POST', '/auth/login', {
    body: { correo: empresaA.tecLider.correo, password: empresaA.password },
  });
  assert.equal(loginTec.status, 200);

  const usuarios = await api('GET', '/usuarios', { token: loginTec.data.token });
  assert.equal(usuarios.status, 403);

  const planes = await api('GET', '/planes', { token: loginTec.data.token });
  assert.equal(planes.status, 403);
});

test('CP-09 (RF-03): Coordinador consulta técnicos activos de su empresa con cédula', async () => {

  const loginCoord = await api('POST', '/auth/login', {
    body: { correo: empresaA.coord.correo, password: empresaA.password },
  });
  assert.equal(loginCoord.status, 200);

  const equipo = await api('GET', '/usuarios?estado=Activo', { token: loginCoord.data.token });
  assert.equal(equipo.status, 200);
  const lider = equipo.data.find((u) => u.correo === empresaA.tecLider.correo);
  assert.ok(lider, 'Debe incluir al técnico de su propia empresa');
  assert.equal(lider.cedula, empresaA.tecLider.cedula);

  const ajeno = equipo.data.find((u) => u.correo === empresaB.tecLider.correo);
  assert.equal(ajeno, undefined, 'No debe ver usuarios de otra empresa');
});
