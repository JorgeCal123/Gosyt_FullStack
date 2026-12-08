export interface LoginDTO {
  correo: string;
  password: string;
}

export interface ActivateDTO {
  token_activacion: string;
  nueva_password: string;
  confirmar_password: string;
}

export interface ForgotPasswordDTO {
  correo: string;
}

export interface ChangePasswordDTO {
  password_actual: string;
  nueva_password: string;
  confirmar_password: string;
}

export interface UpdateProfileDTO {
  nombre?: string;
  apellido?: string;
  telefono?: string;
  cedula?: string;
  tipo_documento?: string;
  avatar_url?: string | null;
}
