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
  descripcion?: string | null;
  ruta_archivo?: string | null;
  tipo_archivo?: string | null;
  comentario?: string | null;
}

type EvidenciaCreationAttributes = Optional<
  EvidenciaAttributes,
  'id' | 'descripcion' | 'ruta_archivo' | 'tipo_archivo' | 'comentario'
>;

export class Evidencia
  extends Model<EvidenciaAttributes, EvidenciaCreationAttributes>
  implements EvidenciaAttributes
{
  public id!: string;
  public tarea_id!: string;
  public tecnico_id!: string;
  public empresa_id!: string;
  public descripcion!: string | null;
  public ruta_archivo!: string | null;
  public tipo_archivo!: string | null;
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
    descripcion: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    ruta_archivo: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    tipo_archivo: {
      type: DataTypes.STRING(50),
      allowNull: true,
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

interface ArchivoAttributes {
  id: string;
  evidencia_id: string;
  nombre_original: string;
  nombre_interno: string;
  tipo_mime: string;
  extension: string;
  tamano: number;
  ruta_url: string;
  estado: 'Activo' | 'Rechazado';
}

type ArchivoCreationAttributes = Optional<ArchivoAttributes, 'id' | 'estado'>;

export class Archivo
  extends Model<ArchivoAttributes, ArchivoCreationAttributes>
  implements ArchivoAttributes
{
  public id!: string;
  public evidencia_id!: string;
  public nombre_original!: string;
  public nombre_interno!: string;
  public tipo_mime!: string;
  public extension!: string;
  public tamano!: number;
  public ruta_url!: string;
  public estado!: 'Activo' | 'Rechazado';

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Archivo.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    evidencia_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Evidencia, key: 'id' },
    },
    nombre_original: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    nombre_interno: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    tipo_mime: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    extension: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    tamano: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    ruta_url: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    estado: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Activo',
      validate: { isIn: [['Activo', 'Rechazado']] },
    },
  },
  {
    sequelize,
    tableName: 'archivos',
    timestamps: true,
  }
);

Tarea.hasMany(Evidencia, { foreignKey: 'tarea_id', as: 'evidencias', onDelete: 'CASCADE' });
Evidencia.belongsTo(Tarea, { foreignKey: 'tarea_id', as: 'tarea' });
Evidencia.belongsTo(Usuario, { foreignKey: 'tecnico_id', as: 'tecnico' });
Evidencia.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });

Evidencia.hasMany(Archivo, { foreignKey: 'evidencia_id', as: 'archivos', onDelete: 'CASCADE' });
Archivo.belongsTo(Evidencia, { foreignKey: 'evidencia_id', as: 'evidencia' });
