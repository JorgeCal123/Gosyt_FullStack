import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';
import { Empresa } from '../empresas/empresa.model';
import { Tarea } from '../tareas/tareas.model';
import { Usuario } from '../usuarios/usuarios.model';

export const ENTIDADES_COMENTARIO = ['Tarea', 'Evidencia', 'Insumo'] as const;
export type EntidadComentario = (typeof ENTIDADES_COMENTARIO)[number];

interface ComentarioAttributes {
  id: string;
  empresa_id: string;
  tarea_id: string;
  usuario_id: string;
  entidad_tipo: EntidadComentario;
  entidad_id: string;
  comentario_padre_id?: string | null;
  comentario: string;
  imagen_adjunta?: string | null;
  eliminado: boolean;
}

type ComentarioCreationAttributes = Optional<
  ComentarioAttributes,
  'id' | 'comentario_padre_id' | 'imagen_adjunta' | 'eliminado'
>;

export class Comentario
  extends Model<ComentarioAttributes, ComentarioCreationAttributes>
  implements ComentarioAttributes
{
  public id!: string;
  public empresa_id!: string;
  public tarea_id!: string;
  public usuario_id!: string;
  public entidad_tipo!: EntidadComentario;
  public entidad_id!: string;
  public comentario_padre_id!: string | null;
  public comentario!: string;
  public imagen_adjunta!: string | null;
  public eliminado!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Comentario.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    empresa_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Empresa, key: 'id' },
    },
    tarea_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Tarea, key: 'id' },
    },
    usuario_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Usuario, key: 'id' },
    },
    entidad_tipo: {
      type: DataTypes.STRING(20),
      allowNull: false,
      validate: { isIn: [[...ENTIDADES_COMENTARIO]] },
    },
    entidad_id: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    comentario_padre_id: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    comentario: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    imagen_adjunta: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    eliminado: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: 'comentarios',
    timestamps: true,
  }
);

Comentario.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });
Comentario.belongsTo(Tarea, { foreignKey: 'tarea_id', as: 'tarea' });
Comentario.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'autor' });
Comentario.hasMany(Comentario, { foreignKey: 'comentario_padre_id', as: 'respuestas' });
Comentario.belongsTo(Comentario, { foreignKey: 'comentario_padre_id', as: 'padre' });
