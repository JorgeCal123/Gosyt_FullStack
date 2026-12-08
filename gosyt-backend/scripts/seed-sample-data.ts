import { sequelize } from '../src/config/database';
import { hashPassword } from '../src/core/utils/hash';
import { Empresa, PlanEmpresa } from '../src/modules/empresas/empresa.model';
import { Usuario } from '../src/modules/usuarios/usuarios.model';
import { AsignacionTarea, EstadoTarea, PrioridadTarea, Tarea } from '../src/modules/tareas/tareas.model';
import { Evidencia, Archivo } from '../src/modules/evidencias/evidencias.model';
import { EstadoInsumo, InsumoItem, SolicitudInsumo } from '../src/modules/insumos/insumos.model';
import { Comentario } from '../src/modules/comentarios/comentarios.model';
import { Notificacion } from '../src/modules/notificaciones/notificaciones.model';
import { asegurarPlanesPorDefecto } from '../src/modules/planes/planes.model';

interface UsuarioSeed {
  key: string;
  nombre: string;
  apellido: string;
  correo: string;
  cedula: string;
  rol: 'admin_empresa' | 'coordinador' | 'tecnico';
  telefono: string;
}

interface EmpresaSeed {
  key: string;
  nombre: string;
  correo_contacto: string;
  telefono: string;
  plan: PlanEmpresa;
  usuarios: UsuarioSeed[];
}

const EMPRESAS_DATA: EmpresaSeed[] = [
  {
    key: 'xyz',
    nombre: 'Constructora XYZ',
    correo_contacto: 'contacto@xyz.com',
    telefono: '3101110001',
    plan: 'Anual empresarial',
    usuarios: [
      { key: 'ana', nombre: 'Ana', apellido: 'Torres', correo: 'ana.torres@xyz.com', cedula: '10010001', rol: 'admin_empresa', telefono: '3101110010' },
      { key: 'jorge', nombre: 'Jorge', apellido: 'Ramírez', correo: 'jorge.ramirez@xyz.com', cedula: '10010002', rol: 'coordinador', telefono: '3101110011' },
      { key: 'patricia', nombre: 'Patricia', apellido: 'Gómez', correo: 'patricia.gomez@xyz.com', cedula: '10010003', rol: 'coordinador', telefono: '3101110012' },
      { key: 'pedro', nombre: 'Pedro', apellido: 'García', correo: 'pedro.garcia@xyz.com', cedula: '10010004', rol: 'tecnico', telefono: '3101110013' },
      { key: 'luis', nombre: 'Luis', apellido: 'Martínez', correo: 'luis.martinez@xyz.com', cedula: '10010005', rol: 'tecnico', telefono: '3101110014' },
      { key: 'carmen', nombre: 'Carmen', apellido: 'Ruiz', correo: 'carmen.ruiz@xyz.com', cedula: '10010006', rol: 'tecnico', telefono: '3101110015' },
      { key: 'diego', nombre: 'Diego', apellido: 'Salazar', correo: 'diego.salazar@xyz.com', cedula: '10010007', rol: 'tecnico', telefono: '3101110016' },
      { key: 'monica', nombre: 'Mónica', apellido: 'Pardo', correo: 'monica.pardo@xyz.com', cedula: '10010008', rol: 'tecnico', telefono: '3101110017' },
      { key: 'felipe', nombre: 'Felipe', apellido: 'Castro', correo: 'felipe.castro@xyz.com', cedula: '10010009', rol: 'tecnico', telefono: '3101110018' },
      { key: 'valentina', nombre: 'Valentina', apellido: 'Rojas', correo: 'valentina.rojas@xyz.com', cedula: '10010010', rol: 'tecnico', telefono: '3101110019' },
    ],
  },
  {
    key: 'andes',
    nombre: 'Mantenimiento Industrial Andes',
    correo_contacto: 'contacto@andes.com',
    telefono: '3102220001',
    plan: 'Semestral',
    usuarios: [
      { key: 'roberto', nombre: 'Roberto', apellido: 'Vega', correo: 'roberto.vega@andes.com', cedula: '20020001', rol: 'admin_empresa', telefono: '3102220010' },
      { key: 'claudia', nombre: 'Claudia', apellido: 'Herrera', correo: 'claudia.herrera@andes.com', cedula: '20020002', rol: 'coordinador', telefono: '3102220011' },
      { key: 'andres', nombre: 'Andrés', apellido: 'Morales', correo: 'andres.morales@andes.com', cedula: '20020003', rol: 'coordinador', telefono: '3102220012' },
      { key: 'sandra', nombre: 'Sandra', apellido: 'Quintero', correo: 'sandra.quintero@andes.com', cedula: '20020004', rol: 'tecnico', telefono: '3102220013' },
      { key: 'hernan', nombre: 'Hernán', apellido: 'Vargas', correo: 'hernan.vargas@andes.com', cedula: '20020005', rol: 'tecnico', telefono: '3102220014' },
      { key: 'liliana', nombre: 'Liliana', apellido: 'Cárdenas', correo: 'liliana.cardenas@andes.com', cedula: '20020006', rol: 'tecnico', telefono: '3102220015' },
      { key: 'camilo', nombre: 'Camilo', apellido: 'Restrepo', correo: 'camilo.restrepo@andes.com', cedula: '20020007', rol: 'tecnico', telefono: '3102220016' },
    ],
  },
  {
    key: 'valle',
    nombre: 'Logística Rápida del Valle',
    correo_contacto: 'contacto@valle.com',
    telefono: '3103330001',
    plan: 'Semestral',
    usuarios: [
      { key: 'mauricio', nombre: 'Mauricio', apellido: 'Idárraga', correo: 'mauricio.idarraga@valle.com', cedula: '30030001', rol: 'admin_empresa', telefono: '3103330010' },
      { key: 'lorena', nombre: 'Lorena', apellido: 'Zapata', correo: 'lorena.zapata@valle.com', cedula: '30030002', rol: 'coordinador', telefono: '3103330011' },
      { key: 'esteban', nombre: 'Esteban', apellido: 'Correa', correo: 'esteban.correa@valle.com', cedula: '30030003', rol: 'coordinador', telefono: '3103330012' },
      { key: 'tatiana', nombre: 'Tatiana', apellido: 'Bermúdez', correo: 'tatiana.bermudez@valle.com', cedula: '30030004', rol: 'tecnico', telefono: '3103330013' },
      { key: 'ricardo', nombre: 'Ricardo', apellido: 'Peña', correo: 'ricardo.pena@valle.com', cedula: '30030005', rol: 'tecnico', telefono: '3103330014' },
      { key: 'daniela', nombre: 'Daniela', apellido: 'Suárez', correo: 'daniela.suarez@valle.com', cedula: '30030006', rol: 'tecnico', telefono: '3103330015' },
      { key: 'julian', nombre: 'Julián', apellido: 'Pacheco', correo: 'julian.pacheco@valle.com', cedula: '30030007', rol: 'tecnico', telefono: '3103330016' },
    ],
  },
];

async function seedSampleData() {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  await asegurarPlanesPorDefecto();

  const passwordHash = await hashPassword('1234');
  const trialExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const empresasMap = new Map<string, Empresa>();
  const usuariosMap = new Map<string, Usuario>();

  // 1. Empresas y Usuarios
  for (const empData of EMPRESAS_DATA) {
    const [empresa] = await Empresa.findOrCreate({
      where: { correo_contacto: empData.correo_contacto },
      defaults: {
        nombre: empData.nombre,
        correo_contacto: empData.correo_contacto,
        telefono: empData.telefono,
        estado: 'Activa',
        plan: empData.plan,
        trialExpiresAt,
        isActive: true,
      },
    });
    empresasMap.set(empData.key, empresa);

    for (const uData of empData.usuarios) {
      const [usuario] = await Usuario.findOrCreate({
        where: { correo: uData.correo },
        defaults: {
          nombre: uData.nombre,
          apellido: uData.apellido,
          tipo_documento: 'CC',
          cedula: uData.cedula,
          correo: uData.correo,
          telefono: uData.telefono,
          password_hash: passwordHash,
          rol: uData.rol,
          estado_habilitacion: 'Activo',
          estado_credenciales: 'CONTRASEÑA_CREADA',
          empresa_id: empresa.id,
        },
      });
      usuariosMap.set(uData.key, usuario);
    }
  }

  // 2. Tareas de muestra (idempotentes por título + empresa_id)
  const en5Dias = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  const hace2Dias = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000); // para probar tareas retrasadas

  const tareasSeed: Array<{
    key: string;
    empresaKey: string;
    coordinadorKey: string;
    titulo: string;
    descripcion: string;
    prioridad: PrioridadTarea;
    estado: EstadoTarea;
    fecha_limite: Date;
    ubicacion: string;
    motivo_pausa?: string;
    asignaciones: Array<{ tecnicoKey: string; es_lider: boolean }>;
  }> = [
    {
      key: 't1',
      empresaKey: 'xyz',
      coordinadorKey: 'jorge',
      titulo: 'Reparar techo edificio A',
      descripcion: 'Filtración de agua en el techo del bloque A, requiere impermeabilización.',
      prioridad: 'Alta',
      estado: 'En proceso',
      fecha_limite: en5Dias,
      ubicacion: 'Edificio A - Piso 5',
      asignaciones: [
        { tecnicoKey: 'pedro', es_lider: true },
        { tecnicoKey: 'carmen', es_lider: false },
      ],
    },
    {
      key: 't2',
      empresaKey: 'xyz',
      coordinadorKey: 'jorge',
      titulo: 'Instalación eléctrica torre 2',
      descripcion: 'Cableado e instalación de tableros eléctricos en la torre 2.',
      prioridad: 'Urgente',
      estado: 'Pendiente',
      fecha_limite: hace2Dias, // Pendiente y retrasada
      ubicacion: 'Torre 2 - Subestación',
      asignaciones: [
        { tecnicoKey: 'luis', es_lider: true },
        { tecnicoKey: 'felipe', es_lider: false },
      ],
    },
    {
      key: 't3',
      empresaKey: 'xyz',
      coordinadorKey: 'patricia',
      titulo: 'Mantenimiento de plomería bloque B',
      descripcion: 'Revisión y cambio de tuberías con fugas reportadas.',
      prioridad: 'Media',
      estado: 'Pausada',
      fecha_limite: en5Dias,
      ubicacion: 'Bloque B - Piso 2',
      motivo_pausa: 'Esperando aprobación de tubería PVC de 1/2 pulgada.',
      asignaciones: [
        { tecnicoKey: 'carmen', es_lider: true },
        { tecnicoKey: 'diego', es_lider: false },
        { tecnicoKey: 'valentina', es_lider: false },
      ],
    },
    {
      key: 't4',
      empresaKey: 'xyz',
      coordinadorKey: 'patricia',
      titulo: 'Pintura fachada principal',
      descripcion: 'Pintura exterior completa de la fachada principal del proyecto.',
      prioridad: 'Baja',
      estado: 'Completada',
      fecha_limite: en5Dias,
      ubicacion: 'Fachada principal',
      asignaciones: [{ tecnicoKey: 'monica', es_lider: true }],
    },
    {
      key: 't5',
      empresaKey: 'andes',
      coordinadorKey: 'claudia',
      titulo: 'Revisión motor línea 3',
      descripcion: 'Inspección y mantenimiento preventivo del motor de la línea 3.',
      prioridad: 'Alta',
      estado: 'En proceso',
      fecha_limite: en5Dias,
      ubicacion: 'Planta - Línea 3',
      asignaciones: [
        { tecnicoKey: 'hernan', es_lider: true },
        { tecnicoKey: 'sandra', es_lider: false },
      ],
    },
    {
      key: 't6',
      empresaKey: 'valle',
      coordinadorKey: 'lorena',
      titulo: 'Reparación montacargas 02',
      descripcion: 'El montacargas 02 presenta falla en el sistema de elevación.',
      prioridad: 'Alta',
      estado: 'Finalizada',
      fecha_limite: hace2Dias, // Finalizada nunca se muestra como retrasada
      ubicacion: 'Bodega central - Andén 2',
      asignaciones: [
        { tecnicoKey: 'julian', es_lider: true },
        { tecnicoKey: 'tatiana', es_lider: false },
      ],
    },
  ];

  const tareasMap = new Map<string, Tarea>();

  for (const tSeed of tareasSeed) {
    const empresa = empresasMap.get(tSeed.empresaKey)!;
    const coord = usuariosMap.get(tSeed.coordinadorKey)!;

    const [tarea, creada] = await Tarea.findOrCreate({
      where: { titulo: tSeed.titulo, empresa_id: empresa.id },
      defaults: {
        titulo: tSeed.titulo,
        descripcion: tSeed.descripcion,
        cliente: `${empresa.nombre} - Cliente`,
        telefono: empresa.telefono,
        prioridad: tSeed.prioridad,
        estado: tSeed.estado,
        fecha_limite: tSeed.fecha_limite,
        ubicacion: tSeed.ubicacion,
        motivo_pausa: tSeed.motivo_pausa ?? null,
        coordinador_id: coord.id,
        empresa_id: empresa.id,
      },
    });
    tareasMap.set(tSeed.key, tarea);

    if (creada) {
      for (const asig of tSeed.asignaciones) {
        const tec = usuariosMap.get(asig.tecnicoKey)!;
        await AsignacionTarea.create({
          tarea_id: tarea.id,
          tecnico_id: tec.id,
          es_lider: asig.es_lider,
        });
      }
    }
  }

  // 3. Evidencias, Insumos, Comentarios y Notificaciones de muestra para Constructora XYZ (t1)
  const t1 = tareasMap.get('t1')!;
  const pedro = usuariosMap.get('pedro')!;
  const jorge = usuariosMap.get('jorge')!;
  const carmen = usuariosMap.get('carmen')!;
  const xyz = empresasMap.get('xyz')!;

  const evidenciasCount = await Evidencia.count({ where: { tarea_id: t1.id } });
  if (evidenciasCount === 0) {
    await Evidencia.bulkCreate([
      {
        tarea_id: t1.id,
        tecnico_id: pedro.id,
        empresa_id: xyz.id,
        ruta_archivo: '/evidencias/tarea1_foto_filtracion.jpg',
        tipo_archivo: 'imagen',
        comentario: 'Foto de la zona afectada antes de iniciar la reparación.',
      },
      {
        tarea_id: t1.id,
        tecnico_id: pedro.id,
        empresa_id: xyz.id,
        ruta_archivo: '/evidencias/tarea1_avance_membrana.jpg',
        tipo_archivo: 'imagen',
        comentario: 'Avance de instalación de membrana impermeabilizante.',
      },
    ]);
  }

  const insumosCount = await SolicitudInsumo.count({ where: { tarea_id: t1.id } });
  if (insumosCount === 0) {
    const sol = await SolicitudInsumo.create({
      tarea_id: t1.id,
      tecnico_lider_id: pedro.id,
      empresa_id: xyz.id,
      justificacion: 'Materiales necesarios para impermeabilización del bloque A.',
      estado: 'Pendiente' as EstadoInsumo,
    });
    await InsumoItem.bulkCreate([
      {
        solicitud_id: sol.id,
        nombre_material: 'Membrana impermeabilizante',
        cantidad_solicitada: 10,
        unidad_medida: 'Rollos',
      },
      {
        solicitud_id: sol.id,
        nombre_material: 'Sellador asfáltico',
        cantidad_solicitada: 5,
        unidad_medida: 'Galones',
      },
    ]);
  }

  const comentariosCount = await Comentario.count({ where: { tarea_id: t1.id } });
  if (comentariosCount === 0) {
    const padre = await Comentario.create({
      empresa_id: xyz.id,
      tarea_id: t1.id,
      usuario_id: jorge.id,
      entidad_tipo: 'Tarea',
      entidad_id: t1.id,
      comentario: 'Por favor revisar el perímetro norte antes de aplicar la membrana.',
    });
    await Comentario.create({
      empresa_id: xyz.id,
      tarea_id: t1.id,
      usuario_id: pedro.id,
      entidad_tipo: 'Tarea',
      entidad_id: t1.id,
      comentario_padre_id: padre.id,
      comentario: 'Recibido ingeniero, ya limpiamos esa zona con Carmen.',
    });
    await Comentario.create({
      empresa_id: xyz.id,
      tarea_id: t1.id,
      usuario_id: carmen.id,
      entidad_tipo: 'Tarea',
      entidad_id: t1.id,
      comentario_padre_id: padre.id,
      comentario: 'Confirmado, todo seco y listo para sellado.',
    });
  }

  const notifCount = await Notificacion.count({ where: { empresa_id: xyz.id } });
  if (notifCount === 0) {
    await Notificacion.bulkCreate([
      {
        usuario_id: pedro.id,
        empresa_id: xyz.id,
        tarea_id: t1.id,
        tipo: 'TAREA_ASIGNADA',
        titulo: 'Nueva tarea asignada',
        mensaje: 'Has sido asignado como Técnico Líder en "Reparar techo edificio A".',
      },
      {
        usuario_id: jorge.id,
        empresa_id: xyz.id,
        tarea_id: t1.id,
        tipo: 'INSUMO_SOLICITADO',
        titulo: 'Nueva solicitud de insumos',
        mensaje: 'Pedro García solicitó materiales para "Reparar techo edificio A".',
      },
    ]);
  }

  console.log('✅ Datos de ejemplo cargados correctamente en PostgreSQL.');
  console.log('   Empresas creadas: Constructora XYZ, Mantenimiento Industrial Andes, Logística Rápida del Valle');
  console.log('   Contraseña para todos los usuarios sembrados: 1234');
  console.log('   Ejemplos para probar:');
  console.log('   - Admin XYZ:       ana.torres@xyz.com / 1234');
  console.log('   - Coordinador XYZ: jorge.ramirez@xyz.com / 1234');
  console.log('   - Técnico Líder:   pedro.garcia@xyz.com / 1234');
  process.exit(0);
}

seedSampleData().catch((err) => {
  console.error('Error al cargar datos de ejemplo:', err);
  process.exit(1);
});
