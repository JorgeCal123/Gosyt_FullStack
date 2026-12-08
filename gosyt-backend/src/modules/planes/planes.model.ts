import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';

interface PlanAttributes {
  id: string;
  nombre: string;
  duracion_meses: number;
  max_administradores: number;
  max_coordinadores: number;
  max_tecnicos: number;
  precio_cop: number;
  descripcion?: string | null;
  estado: 'Activo' | 'Inactivo';
}

type PlanCreationAttributes = Optional<PlanAttributes, 'id' | 'descripcion' | 'estado'>;

export class Plan extends Model<PlanAttributes, PlanCreationAttributes> implements PlanAttributes {
  public id!: string;
  public nombre!: string;
  public duracion_meses!: number;
  public max_administradores!: number;
  public max_coordinadores!: number;
  public max_tecnicos!: number;
  public precio_cop!: number;
  public descripcion!: string | null;
  public estado!: 'Activo' | 'Inactivo';

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Plan.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    nombre: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    duracion_meses: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    max_administradores: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    max_coordinadores: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    max_tecnicos: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3,
    },
    precio_cop: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    descripcion: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    estado: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Activo',
      validate: { isIn: [['Activo', 'Inactivo']] },
    },
  },
  {
    sequelize,
    tableName: 'planes',
    timestamps: true,
  }
);

export const PLANES_DEFAULT: PlanCreationAttributes[] = [
  {
    nombre: 'Prueba gratuita',
    duracion_meses: 1,
    max_administradores: 1,
    max_coordinadores: 1,
    max_tecnicos: 3,
    precio_cop: 0,
    descripcion: 'Ideal para microempresas y validación sin riesgo durante 1 mes.',
    estado: 'Activo',
  },
  {
    nombre: 'Mensual',
    duracion_meses: 1,
    max_administradores: 1,
    max_coordinadores: 2,
    max_tecnicos: 6,
    precio_cop: 149900,
    descripcion: 'Para empresas pequeñas con flujo operativo constante.',
    estado: 'Activo',
  },
  {
    nombre: 'Semestral',
    duracion_meses: 6,
    max_administradores: 1,
    max_coordinadores: 4,
    max_tecnicos: 12,
    precio_cop: 749900,
    descripcion: 'Para pymes en crecimiento con ahorro semestral.',
    estado: 'Activo',
  },
  {
    nombre: 'Anual empresarial',
    duracion_meses: 12,
    max_administradores: 1,
    max_coordinadores: 10,
    max_tecnicos: 35,
    precio_cop: 1399900,
    descripcion: 'Capacidad empresarial para operaciones de alto volumen.',
    estado: 'Activo',
  },
];

export async function asegurarPlanesPorDefecto(): Promise<void> {
  const count = await Plan.count();
  if (count === 0) {
    await Plan.bulkCreate(PLANES_DEFAULT);
  }
}
