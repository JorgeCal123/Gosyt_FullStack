import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../../config/database';
import { Empresa } from '../empresas/empresa.model';
import { Plan } from '../planes/planes.model';
import { Usuario } from '../usuarios/usuarios.model';

export const ESTADOS_PAGO = ['Pendiente', 'Aprobado', 'Rechazado'] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

export interface DatosCompraPublica {
  nombre_empresa: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
}

interface PagoAttributes {
  id: string;
  empresa_id: string | null;
  plan_id: string;
  usuario_id: string | null;
  valor_cop: number;
  estado: EstadoPago;
  referencia_externa: string;
  preferencia_mp_id?: string | null;
  init_point?: string | null;
  medio_pago: string;
  usuarios_mantener_ids?: string[] | null;
  datos_registro?: DatosCompraPublica | null;
  fecha_confirmacion?: Date | null;
}

type PagoCreationAttributes = Optional<
  PagoAttributes,
  | 'id'
  | 'empresa_id'
  | 'usuario_id'
  | 'estado'
  | 'preferencia_mp_id'
  | 'init_point'
  | 'medio_pago'
  | 'usuarios_mantener_ids'
  | 'datos_registro'
  | 'fecha_confirmacion'
>;

export class Pago extends Model<PagoAttributes, PagoCreationAttributes> implements PagoAttributes {
  public id!: string;
  public empresa_id!: string | null;
  public plan_id!: string;
  public usuario_id!: string | null;
  public valor_cop!: number;
  public estado!: EstadoPago;
  public referencia_externa!: string;
  public preferencia_mp_id!: string | null;
  public init_point!: string | null;
  public medio_pago!: string;
  public usuarios_mantener_ids!: string[] | null;
  public datos_registro!: DatosCompraPublica | null;
  public fecha_confirmacion!: Date | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Pago.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    empresa_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: Empresa, key: 'id' },
    },
    plan_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: Plan, key: 'id' },
    },
    usuario_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: { model: Usuario, key: 'id' },
    },
    valor_cop: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    estado: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Pendiente',
      validate: { isIn: [[...ESTADOS_PAGO]] },
    },
    referencia_externa: {
      type: DataTypes.STRING(120),
      allowNull: false,
      unique: true,
    },
    preferencia_mp_id: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    init_point: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    medio_pago: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'Mercado Pago',
    },
    usuarios_mantener_ids: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    datos_registro: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    fecha_confirmacion: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'pagos',
    timestamps: true,
  }
);

Pago.belongsTo(Empresa, { foreignKey: 'empresa_id', as: 'empresa' });
Pago.belongsTo(Plan, { foreignKey: 'plan_id', as: 'plan' });
Pago.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
