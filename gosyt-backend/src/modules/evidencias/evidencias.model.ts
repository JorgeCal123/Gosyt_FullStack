import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';
import { Empresa } from '../empresas/empresa.model';
import { Tarea } from '../tareas/tareas.model';
import { Usuario } from '../usuarios/usuarios.model';

interface EvidenciaAttributes {
  id: string;
  tarea_id: string;
  tecnico_id: string;
  empresa_id: string;
  ruta_archivo: string;
  tipo_archivo: string;
  comentario?: string | null;
}

type EvidenciaCreationAttributes = Optional<EvidenciaAttributes, 'id' | 'comentario'>;

export class Evidencia
  extends Model<EvidenciaAttributes, EvidenciaCreationAttributes>
  implements EvidenciaAttributes
{
  public id!: string;
  public tarea_id!: string;
  public tecnico_id!: string;
  public empresa_id!: string;
  public ruta_archivo!: string;
  public tipo_archivo!: string;
  public comentario!: string | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Evidencia.init(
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
    empresa_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Empresa, key: 'id' },
    },
    ruta_archivo: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    tipo_archivo: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    comentario: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'evidencias',
    timestamps: true,
  }
);

Tarea.hasMany(Evidencia, { foreignKey: 'tarea_id', as: 'evidencias', onDelete: 'CASCADE' });
Evidencia.belongsTo(Tarea, { foreignKey: 'tarea_id', as: 'tarea' });
Evidencia.belongsTo(Usuario, { foreignKey: 'tecnico_id', as: 'tecnico' });
Evidencia.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });
