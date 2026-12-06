import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';
import { Empresa } from '../empresas/empresa.model';
import { Usuario } from '../usuarios/usuarios.model';

export const TIPOS_NOTIFICACION = [
  'TAREA_ASIGNADA',
  'TAREA_EN_PROCESO',
  'TAREA_PAUSADA',
  'TAREA_REANUDADA',
  'TAREA_COMPLETADA',
  'TAREA_FINALIZADA',
  'TAREA_VENCIDA',
  'INSUMO_SOLICITADO',
  'INSUMO_ACTUALIZADO',
  'COMENTARIO_NUEVO',
  'NUEVA_COMPRA_PLAN',
  'NUEVA_SOLICITUD_PRUEBA',
] as const;

export type TipoNotificacion = (typeof TIPOS_NOTIFICACION)[number];

interface NotificacionAttributes {
  id: string;
  usuario_id: string;
  empresa_id: string;
  tarea_id?: string | null;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  leida: boolean;
  clave_evento?: string | null;
}

type NotificacionCreationAttributes = Optional<
  NotificacionAttributes,
  'id' | 'tarea_id' | 'leida' | 'clave_evento'
>;

export class Notificacion
  extends Model<NotificacionAttributes, NotificacionCreationAttributes>
  implements NotificacionAttributes
{
  public id!: string;
  public usuario_id!: string;
  public empresa_id!: string;
  public tarea_id!: string | null;
  public tipo!: TipoNotificacion;
  public titulo!: string;
  public mensaje!: string;
  public leida!: boolean;
  public clave_evento!: string | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Notificacion.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    usuario_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Usuario, key: 'id' },
    },
    empresa_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Empresa, key: 'id' },
    },
    tarea_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    tipo: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: { isIn: [[...TIPOS_NOTIFICACION]] },
    },
    titulo: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    mensaje: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    leida: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    clave_evento: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'notificaciones',
    timestamps: true,
  }
);

Notificacion.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
Notificacion.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });
