export interface Plan {
  id: string;
  nombre: string;
  duracion_meses: number;
  max_administradores: number;
  max_coordinadores: number;
  max_tecnicos: number;
  precio_cop: number;
  descripcion: string | null;
  estado: 'Activo' | 'Inactivo';
}

export interface ImpactoDowngrade {
  plan: Plan;
  requiere_seleccion_downgrade: boolean;
  exceso_coordinadores: number;
  exceso_tecnicos: number;
  coordinadores_activos: Array<{
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
    rol: string;
  }>;
  tecnicos_activos: Array<{
    id: string;
    nombre: string;
    apellido: string;
    correo: string;
    rol: string;
  }>;
}
