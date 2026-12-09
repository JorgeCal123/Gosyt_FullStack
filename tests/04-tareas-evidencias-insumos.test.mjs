/**
 * PRUEBAS DE TAREAS, 
 * ASIGNACIONES, 
 * EVIDENCIAS, 
 * INSUMOS Y COMENTARIOS (RF-05 a RF-11)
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
let tokenCoord;
let tokenLider;
let tokenApoyo;
let tareaId;

before(async () => {
  await startTestServer();
  fixture = await createTestEmpresaFixture();
  tokenCoord = (
    await api('POST', '/auth/login', {
      body: { correo: fixture.coord.correo, password: fixture.password },
    })
  ).data.token;
  tokenLider = (
    await api('POST', '/auth/login', {
      body: { correo: fixture.tecLider.correo, password: fixture.password },
    })
  ).data.token;
  tokenApoyo = (
    await api('POST', '/auth/login', {
      body: { correo: fixture.tecApoyo.correo, password: fixture.password },
    })
  ).data.token;
});

after(async () => {
  await cleanupTestEmpresa(fixture?.empresa?.id);
  await stopTestServer();
});

test('CP-13 (RF-05, RF-06): Coordinador crea tarea y asigna equipo con Técnico Líder', async () => {

  const crear = await api('POST', '/tareas', {
    token: tokenCoord,
    body: {
      titulo: 'Instalación eléctrica de prueba',
      descripcion: 'Revisión completa de tablero',
      cliente: 'Cliente Prueba S.A.',
      telefono: '3005556677',
      prioridad: 'Alta',
      fecha_limite: new Date(Date.now() - 3600000).toISOString(), // vencida para probar bandera retrasada
    },
  });
  assert.equal(crear.status, 201);
  assert.equal(crear.data.estado, 'Pendiente');
  assert.equal(crear.data.retrasada, true, 'Debe marcarse como retrasada si venció fecha_limite');
  tareaId = crear.data.id;

  const asignar = await api('PUT', `/tareas/${tareaId}/asignaciones`, {
    token: tokenCoord,
    body: {
      asignaciones: [
        { tecnico_id: fixture.tecLider.id, es_lider: true },
        { tecnico_id: fixture.tecApoyo.id, es_lider: false },
      ],
    },
  });
  assert.equal(asignar.status, 200);
  assert.equal(asignar.data.asignaciones.length, 2);
});


test('CP-14 (RF-09): Solo el Técnico Líder puede registrar evidencias en la tarea', async () => {
  const apoyoIntenta = await api('POST', `/evidencias/tarea/${tareaId}`, {
    token: tokenApoyo,
    body: { descripcion: 'Intento de técnico de apoyo' },
  });
  assert.equal(apoyoIntenta.status, 403);

  const liderCrea = await api('POST', `/evidencias/tarea/${tareaId}`, {
    token: tokenLider,
    body: { descripcion: 'Evidencia inicial del líder' },
  });
  assert.equal(liderCrea.status, 201);
});

test('CP-15 (RF-10, RF-11): Flujo de solicitud de insumos (Pendiente -> Aceptado -> Enviado -> Entregado)', async () => {
  const crearSol = await api('POST', `/insumos/tarea/${tareaId}`, {
    token: tokenLider,
    body: {
      justificacion: 'Cableado requerido en sitio',
      items: [{ nombre_material: 'Cable UTP', cantidad_solicitada: 20, unidad_medida: 'metros' }],
    },
  });
  assert.equal(crearSol.status, 201);
  const solId = crearSol.data.id;

  const aceptar = await api('PATCH', `/insumos/${solId}/revisar`, {
    token: tokenCoord,
    body: { accion: 'Aprobar' },
  });
  assert.equal(aceptar.status, 200);
  assert.equal(aceptar.data.estado, 'Aceptado');

  const enviar = await api('PATCH', `/insumos/${solId}/estado`, {
    token: tokenCoord,
    body: { estado: 'Enviado' },
  });
  assert.equal(enviar.status, 200);
  assert.equal(enviar.data.estado, 'Enviado');

  const entregar = await api('PATCH', `/insumos/${solId}/estado`, {
    token: tokenCoord,
    body: { estado: 'Entregado' },
  });
  assert.equal(entregar.status, 200);
  assert.equal(entregar.data.estado, 'Entregado');
});

test('CP-16 (RF-08): Ciclo de vida de tarea (En proceso -> Pausada -> Reanudada -> Completada -> Finalizada)', async () => {
  const pausar = await api('PATCH', `/tareas/${tareaId}/pausar`, {
    token: tokenLider,
    body: { motivo: 'Falta material', duracion_pausa: '1 hora', pausa_indefinida: true },
  });
  assert.equal(pausar.status, 200);
  assert.equal(pausar.data.estado, 'Pausada');


  const reanudar = await api('PATCH', `/tareas/${tareaId}/reanudar`, { token: tokenLider });
  assert.equal(reanudar.status, 200);
  assert.equal(reanudar.data.estado, 'En proceso');

  const completar = await api('PATCH', `/tareas/${tareaId}/completar`, { token: tokenLider });
  assert.equal(completar.status, 200);
  assert.equal(completar.data.estado, 'Completada');


  const finalizar = await api('PATCH', `/tareas/${tareaId}/finalizar`, { token: tokenCoord });
  assert.equal(finalizar.status, 200);
  assert.equal(finalizar.data.estado, 'Finalizada');
  assert.equal(finalizar.data.retrasada, false, 'Una tarea Finalizada nunca figura como retrasada');
});
