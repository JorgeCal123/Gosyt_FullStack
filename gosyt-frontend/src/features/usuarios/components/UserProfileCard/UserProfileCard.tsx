import React, { useState } from 'react';
import styles from './UserProfileCard.module.css';
import type { Usuario } from '../../types';
import { authService } from '../../../auth/services/auth.service';
import { useAuth } from '../../../auth/context/AuthContext';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Badge } from '../../../../components/Badge/Badge';
import { Card } from '../../../../components/Card/Card';
import { Input } from '../../../../components/Input/Input';
import { Button } from '../../../../components/Button/Button';
import { Alert } from '../../../../components/Alert/Alert';
import { UserIcon, BuildingIcon, ShieldIcon, CheckCircleIcon } from '../../../../components/Icons';

interface UserProfileCardProps {
  usuario: Usuario;
}

export const UserProfileCard: React.FC<UserProfileCardProps> = ({ usuario }) => {
  const { refreshProfile } = useAuth();

  const [nombre, setNombre] = useState(usuario.nombre);
  const [apellido, setApellido] = useState(usuario.apellido);
  const [telefono, setTelefono] = useState(usuario.telefono || '');
  const [tipoDocumento, setTipoDocumento] = useState(usuario.tipo_documento || 'CC');
  const [cedula, setCedula] = useState(usuario.cedula || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [passwordActual, setPasswordActual] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getRoleLabel = (rol: string) => {
    switch (rol) {
      case 'owner_gosyt':
        return 'Owner GoSYT (Superadministrador)';
      case 'admin_empresa':
        return 'Administrador de Empresa';
      case 'coordinador':
        return 'Coordinador de Operaciones';
      case 'tecnico':
        return 'Técnico de Campo';
      default:
        return rol;
    }
  };

  const getRoleVariant = (rol: string) => {
    switch (rol) {
      case 'owner_gosyt':
        return 'danger';
      case 'admin_empresa':
        return 'primary';
      case 'coordinador':
        return 'info';
      case 'tecnico':
        return 'success';
      default:
        return 'neutral';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await authService.updateProfile({
        nombre,
        apellido,
        telefono,
        tipo_documento: tipoDocumento,
        cedula,
      });
      await refreshProfile();
      setSuccessMsg('Información de perfil actualizada correctamente.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo actualizar el perfil'));
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadingAvatar(true);
    try {
      await authService.uploadAvatar(file);
      await refreshProfile();
      setSuccessMsg('Foto de perfil actualizada correctamente.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo subir la foto de perfil'));
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadingAvatar(true);
    try {
      await authService.updateProfile({ avatar_url: null });
      await refreshProfile();
      setSuccessMsg('Foto de perfil eliminada.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo eliminar la foto de perfil'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await authService.changePassword({
        password_actual: passwordActual,
        nueva_password: nuevaPassword,
        confirmar_password: confirmarPassword,
      });
      setPasswordActual('');
      setNuevaPassword('');
      setConfirmarPassword('');
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cambiar la contraseña'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {errorMsg && (
        <Alert variant="error" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      )}
      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      <Card className={styles.card}>
        <div className={styles.header}>
          <div className={styles.avatar}>
            {usuario.avatar_url ? (
              <img
                src={usuario.avatar_url}
                alt={usuario.nombre}
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '9999px' }}
              />
            ) : usuario.nombre ? (
              usuario.nombre.charAt(0).toUpperCase()
            ) : (
              <UserIcon size={32} />
            )}
          </div>
          <div className={styles.headerMeta}>
            <div className={styles.nameRow}>
              <h2 className={styles.name}>
                {usuario.nombre} {usuario.apellido}
              </h2>
              <Badge variant={getRoleVariant(usuario.rol)} size="md">
                {getRoleLabel(usuario.rol)}
              </Badge>
            </div>
            <span className={styles.email}>{usuario.correo}</span>
          </div>
        </div>

        <div className={styles.detailsGrid}>
          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Estado de Habilitación</span>
            <div>
              <Badge variant={usuario.estado_habilitacion === 'Activo' ? 'success' : 'danger'}>
                {usuario.estado_habilitacion}
              </Badge>
            </div>
          </div>

          <div className={styles.detailItem}>
            <span className={styles.detailLabel}>Estado de Credenciales</span>
            <div>
              <Badge
                variant={
                  usuario.estado_credenciales === 'CONTRASEÑA_CREADA' ? 'success' : 'warning'
                }
              >
                {usuario.estado_credenciales}
              </Badge>
            </div>
          </div>

          {usuario.empresa && (
            <div className={`${styles.detailItem} ${styles.fullRow}`}>
              <span className={styles.detailLabel}>Empresa Asociada</span>
              <div className={styles.empresaValue}>
                <BuildingIcon size={16} />
                <span>{usuario.empresa.nombre}</span>
                <Badge variant="primary" size="sm">
                  {usuario.empresa.plan || 'Prueba gratuita'} • {usuario.empresa.estado}
                </Badge>
              </div>
            </div>
          )}
        </div>

        <div className={styles.footerInfo}>
          <CheckCircleIcon size={16} className={styles.checkIcon} />
          <span>Sesión validada y autenticada mediante JWT de GoSYT</span>
        </div>
      </Card>

      <Card title="Configuración de Cuenta y Foto de Perfil">
        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className={styles.detailsGrid}>
            <Input label="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
            <Input label="Apellido" value={apellido} onChange={(e) => setApellido(e.target.value)} required />
            <Input label="Teléfono" value={telefono} onChange={(e) => setTelefono(e.target.value)} required />
            <Input
              label="Tipo de Documento"
              value={tipoDocumento}
              onChange={(e) => setTipoDocumento(e.target.value)}
            />
            <Input label="Número de Documento" value={cedula} onChange={(e) => setCedula(e.target.value)} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-main)' }}>
                Foto de Perfil
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '8px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border-strong)',
                    background: 'var(--color-surface-subtle)',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    cursor: uploadingAvatar ? 'wait' : 'pointer',
                  }}
                >
                  {uploadingAvatar ? 'Subiendo...' : 'Seleccionar imagen'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    disabled={uploadingAvatar}
                    style={{ display: 'none' }}
                  />
                </label>
                {usuario.avatar_url && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingAvatar}
                    onClick={handleRemoveAvatar}
                  >
                    Quitar foto
                  </Button>
                )}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" loading={loading}>
              Guardar Información de Perfil
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Cambiar Contraseña">
        <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className={styles.detailsGrid}>
            <Input
              label="Contraseña Actual"
              type="password"
              value={passwordActual}
              onChange={(e) => setPasswordActual(e.target.value)}
              required
            />
            <Input
              label="Nueva Contraseña (mín. 8 caracteres)"
              type="password"
              value={nuevaPassword}
              onChange={(e) => setNuevaPassword(e.target.value)}
              required
            />
            <Input
              label="Confirmar Nueva Contraseña"
              type="password"
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="secondary" loading={loading} leftIcon={<ShieldIcon size={16} />}>
              Actualizar Contraseña
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
