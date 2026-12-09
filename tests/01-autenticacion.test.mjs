/**
 * PRUEBAS DE AUTENTICACIÓN Y SEGURIDAD (RF-01, RF-02, RF-19, RF-20)
 * Verifica inicio de sesión, validaciones de error y protección de rutas privadas.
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

before(async () => {
  await startTestServer();
  fixture = await createTestEmpresaFixture();
});


after(async () => {
  await cleanupTestEmpresa(fixture?.empresa?.id);
  await stopTestServer();
});


test('CP-01 (RF-01): Inicio de sesión exitoso con credenciales válidas', async () => {

  const res = await api('POST', '/auth/login', {
    body: { correo: fixture.admin.correo, password: fixture.password },
  });
  assert.equal(res.status, 200);
  assert.ok(res.data.token, 'Debe devolver un token JWT');
  assert.equal(res.data.usuario.rol, 'admin_empresa');
});

test('CP-02 (RF-01): Rechaza inicio de sesión con contraseña incorrecta (401)', async () => {

  const res = await api('POST', '/auth/login', {
    body: { correo: fixture.admin.correo, password: 'PasswordIncorrecta999' },
  });
  assert.equal(res.status, 401);
});

test('CP-03 (RF-01): Rechaza inicio de sesión con usuario inexistente (401)', async () => {

  const res = await api('POST', '/auth/login', {
    body: { correo: 'noexiste@gosyt.local', password: 'ClavePrueba123*' },
  });
  assert.equal(res.status, 401);
});

test('CP-04 (RF-01): Rechaza inicio de sesión con campos vacíos (400)', async () => {
  const res = await api('POST', '/auth/login', {
    body: { correo: '', password: '' },
  });
  assert.equal(res.status, 400);
});

test('CP-05 (RF-02): Bloquea rutas privadas sin token JWT (401)', async () => {
  const res = await api('GET', '/auth/me');
  assert.equal(res.status, 401);
});

test('CP-06 (RF-02): Permite consultar perfil propio con token válido (200)', async () => {
  const login = await api('POST', '/auth/login', {
    body: { correo: fixture.admin.correo, password: fixture.password },
  });
  const me = await api('GET', '/auth/me', { token: login.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.correo, fixture.admin.correo);
  assert.equal(me.data.empresa.nombre, fixture.empresa.nombre);
});
