import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';
import { Empresa } from '../empresas/empresa.model';
import { Usuario } from '../usuarios/usuarios.model';

export const ESTADOS_TAREA = [
  'Pendiente',
  'En proceso',
  'Pausada',
  'Completada',
  'Finalizada',
] as const;

export type EstadoTarea = (typeof ESTADOS_TAREA)[number];

export const PRIORIDADES_TAREA = ['Baja', 'Media', 'Alta', 'Urgente'] as const;
export type PrioridadTarea = (typeof PRIORIDADES_TAREA)[number];

interface TareaAttributes {
  id: string;
  titulo: string;
  descripcion: string;
  cliente: string;
  telefono: string;
  prioridad: PrioridadTarea;
  fecha_limite: Date;
  ubicacion?: string | null;
  estado: EstadoTarea;
  motivo_pausa?: string | null;
  duracion_pausa?: string | null;
  pausa_indefinida: boolean;
  fecha_reanudacion_estimada?: Date | null;
  coordinador_id: string;
  empresa_id: string;
}

type TareaCreationAttributes = Optional<
  TareaAttributes,
  | 'id'
  | 'prioridad'
  | 'ubicacion'
  | 'estado'
  | 'motivo_pausa'
  | 'duracion_pausa'
  | 'pausa_indefinida'
  | 'fecha_reanudacion_estimada'
>;

export class Tarea
  extends Model<TareaAttributes, TareaCreationAttributes>
  implements TareaAttributes
{
  public id!: string;
  public titulo!: string;
  public descripcion!: string;
  public cliente!: string;
  public telefono!: string;
  public prioridad!: PrioridadTarea;
  public fecha_limite!: Date;
  public ubicacion!: string | null;
  public estado!: EstadoTarea;
  public motivo_pausa!: string | null;
  public duracion_pausa!: string | null;
  public pausa_indefinida!: boolean;
  public fecha_reanudacion_estimada!: Date | null;
  public coordinador_id!: string;
  public empresa_id!: string;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Tarea.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    titulo: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    descripcion: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: 'Sin descripción',
    },
    cliente: {
      type: DataTypes.STRING(150),
      allowNull: false,
      defaultValue: 'Cliente general',
    },
    telefono: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: '0000000000',
    },
    prioridad: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Baja',
      validate: { isIn: [[...PRIORIDADES_TAREA]] },
    },
    fecha_limite: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    ubicacion: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    estado: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Pendiente',
      validate: { isIn: [[...ESTADOS_TAREA]] },
    },
    motivo_pausa: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    duracion_pausa: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    pausa_indefinida: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    fecha_reanudacion_estimada: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    coordinador_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Usuario, key: 'id' },
    },
    empresa_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Empresa, key: 'id' },
    },
  },
  {
    sequelize,
    tableName: 'tareas',
    timestamps: true,
  }
);

interface AsignacionTareaAttributes {
  id: string;
  tarea_id: string;
  tecnico_id: string;
  es_lider: boolean;
}

type AsignacionTareaCreationAttributes = Optional<AsignacionTareaAttributes, 'id' | 'es_lider'>;

export class AsignacionTarea
  extends Model<AsignacionTareaAttributes, AsignacionTareaCreationAttributes>
  implements AsignacionTareaAttributes
{
  public id!: string;
  public tarea_id!: string;
  public tecnico_id!: string;
  public es_lider!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

AsignacionTarea.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    tarea_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Tarea, key: 'id' },
    },
    tecnico_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Usuario, key: 'id' },
    },
    es_lider: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: 'asignaciones_tarea',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['tarea_id', 'tecnico_id'],
      },
    ],
  }
);

Tarea.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });
Tarea.belongsTo(Usuario, { foreignKey: 'coordinador_id', as: 'coordinador' });

Tarea.hasMany(AsignacionTarea, { foreignKey: 'tarea_id', as: 'asignaciones', onDelete: 'CASCADE' });
AsignacionTarea.belongsTo(Tarea, { foreignKey: 'tarea_id', as: 'tarea' });
AsignacionTarea.belongsTo(Usuario, { foreignKey: 'tecnico_id', as: 'tecnico' });
Usuario.hasMany(AsignacionTarea, { foreignKey: 'tecnico_id', as: 'asignaciones' });
