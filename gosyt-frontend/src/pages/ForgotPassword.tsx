import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { authService } from '../features/auth/services/auth.service';
import { getApiErrorMessage } from '../lib/apiClient';
import { Card } from '../components/Card/Card';
import { Input } from '../components/Input/Input';
import { Button } from '../components/Button/Button';
import { Alert } from '../components/Alert/Alert';
import logoGeneral from '../assets/logo_general.png';
import styles from './Login.module.css';

export const ForgotPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [step, setStep] = useState<'request' | 'reset'>(() =>
    searchParams.get('token') ? 'reset' : 'request'
  );
  const [correo, setCorreo] = useState('');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const t = searchParams.get('token');
    if (t) {
      setToken(t);
      setStep('reset');
    }
  }, [searchParams]);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await authService.forgotPassword(correo);
      setSuccessMsg(res.message);
      if (res.token_recuperacion) {
        setToken(res.token_recuperacion);
        setStep('reset');
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo procesar la recuperación'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await authService.resetPassword({
        token_activacion: token.trim(),
        nueva_password: nuevaPassword,
        confirmar_password: confirmarPassword,
      });
      setSuccessMsg(res.message);
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al restablecer la contraseña'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.brandContainer}>
        <img
          src={logoGeneral}
          alt="GoSYT"
          style={{ height: 44, width: 'auto', marginBottom: 10, objectFit: 'contain' }}
        />
        <h1 className={styles.mainTitle}>Recuperar Contraseña</h1>
      </div>

      <div style={{ width: '100%', maxWidth: 460 }}>
        <Card
          title={
            step === 'request'
              ? 'Solicitar enlace de recuperación'
              : 'Establecer nueva contraseña'
          }
        >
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

          {step === 'request' ? (
            <form onSubmit={handleRequest} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Input
                label="Correo Electrónico"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={loading}>
                Enviar enlace de recuperación
              </Button>
              <Button type="button" variant="ghost" onClick={() => setStep('reset')}>
                Ya tengo un token de recuperación
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Input
                label="Token de Recuperación"
                value={token}
                onChange={(e) => setToken(e.target.value)}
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
                label="Confirmar Contraseña"
                type="password"
                value={confirmarPassword}
                onChange={(e) => setConfirmarPassword(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" fullWidth loading={loading}>
                Guardar Nueva Contraseña
              </Button>
            </form>
          )}

          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <Link to="/login">Volver al inicio de sesión</Link>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPassword;
