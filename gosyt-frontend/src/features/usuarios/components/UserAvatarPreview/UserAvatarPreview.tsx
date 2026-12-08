import React, { useState } from 'react';
import { Modal } from '../../../../components/Modal/Modal';
import type { Usuario } from '../../types';

interface UserAvatarPreviewProps {
  usuario: Pick<Usuario, 'nombre' | 'apellido' | 'avatar_url'>;
  size?: number;
}

export const UserAvatarPreview: React.FC<UserAvatarPreviewProps> = ({ usuario, size = 36 }) => {
  const [open, setOpen] = useState(false);
  const fullName = `${usuario.nombre} ${usuario.apellido}`.trim();
  const initial = usuario.nombre?.charAt(0).toUpperCase() || '?';

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (usuario.avatar_url) setOpen(true);
        }}
        title={usuario.avatar_url ? `Ver foto de ${fullName}` : fullName}
        style={{
          width: size,
          height: size,
          minWidth: size,
          borderRadius: '9999px',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          background: 'var(--color-primary-50)',
          color: 'var(--color-primary-700)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: Math.round(size * 0.4),
          padding: 0,
          cursor: usuario.avatar_url ? 'pointer' : 'default',
        }}
      >
        {usuario.avatar_url ? (
          <img
            src={usuario.avatar_url}
            alt={fullName}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          initial
        )}
      </button>

      {usuario.avatar_url && (
        <Modal
          isOpen={open}
          onClose={() => setOpen(false)}
          title={`Foto de perfil — ${fullName}`}
          maxWidth="sm"
        >
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
            <img
              src={usuario.avatar_url}
              alt={fullName}
              style={{
                maxWidth: '100%',
                maxHeight: '65vh',
                borderRadius: 'var(--radius-lg)',
                objectFit: 'contain',
              }}
            />
          </div>
        </Modal>
      )}
    </>
  );
};
