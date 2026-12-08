import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';
import { Empresa } from '../empresas/empresa.model';
import { Tarea } from '../tareas/tareas.model';
import { Usuario } from '../usuarios/usuarios.model';

export const ESTADOS_INSUMO = [
  'Pendiente',
  'Aceptado',
  'Enviado',
  'Entregado',
  'Rechazado',
] as const;

export type EstadoInsumo = (typeof ESTADOS_INSUMO)[number];

interface SolicitudInsumoAttributes {
  id: string;
  tarea_id: string;
  tecnico_lider_id: string;
  empresa_id: string;
  justificacion: string;
  estado: EstadoInsumo;
  motivo_rechazo?: string | null;
}

type SolicitudInsumoCreationAttributes = Optional<
  SolicitudInsumoAttributes,
  'id' | 'estado' | 'motivo_rechazo'
>;

export class SolicitudInsumo
  extends Model<SolicitudInsumoAttributes, SolicitudInsumoCreationAttributes>
  implements SolicitudInsumoAttributes
{
  public id!: string;
  public tarea_id!: string;
  public tecnico_lider_id!: string;
  public empresa_id!: string;
  public justificacion!: string;
  public estado!: EstadoInsumo;
  public motivo_rechazo!: string | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

SolicitudInsumo.init(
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
    tecnico_lider_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Usuario, key: 'id' },
    },
    empresa_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Empresa, key: 'id' },
    },
    justificacion: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    estado: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Pendiente',
      validate: { isIn: [[...ESTADOS_INSUMO]] },
    },
    motivo_rechazo: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'solicitudes_insumo',
    timestamps: true,
  }
);

interface InsumoItemAttributes {
  id: string;
  solicitud_id: string;
  nombre_material: string;
  cantidad_solicitada: number;
  cantidad_aprobada?: number | null;
  unidad_medida: string;
}

type InsumoItemCreationAttributes = Optional<InsumoItemAttributes, 'id' | 'cantidad_aprobada'>;

export class InsumoItem
  extends Model<InsumoItemAttributes, InsumoItemCreationAttributes>
  implements InsumoItemAttributes
{
  public id!: string;
  public solicitud_id!: string;
  public nombre_material!: string;
  public cantidad_solicitada!: number;
  public cantidad_aprobada!: number | null;
  public unidad_medida!: string;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

InsumoItem.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    solicitud_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: SolicitudInsumo, key: 'id' },
    },
    nombre_material: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    cantidad_solicitada: {
      type: DataTypes.FLOAT,
      allowNull: false,
    },
    cantidad_aprobada: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
    unidad_medida: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'insumo_items',
    timestamps: true,
  }
);

Tarea.hasMany(SolicitudInsumo, { foreignKey: 'tarea_id', as: 'solicitudes_insumo', onDelete: 'CASCADE' });
SolicitudInsumo.belongsTo(Tarea, { foreignKey: 'tarea_id', as: 'tarea' });
SolicitudInsumo.belongsTo(Usuario, { foreignKey: 'tecnico_lider_id', as: 'tecnico_lider' });
SolicitudInsumo.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });

SolicitudInsumo.hasMany(InsumoItem, { foreignKey: 'solicitud_id', as: 'items', onDelete: 'CASCADE' });
InsumoItem.belongsTo(SolicitudInsumo, { foreignKey: 'solicitud_id', as: 'solicitud' });
