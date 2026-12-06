import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import logoGeneral from '../assets/logo_general.png';
import { Alert } from '../components/Alert/Alert';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { CheckIcon, CopyIcon, KeyIcon } from '../components/Icons';
import { Input } from '../components/Input/Input';
import { pagosService } from '../features/pagos/services/pagos.service';
import type { ConfirmarCompraPublicaResponse, Pago } from '../features/pagos/types';
import { planesService } from '../features/planes/services/planes.service';
import type { Plan } from '../features/planes/types';
import { getApiErrorMessage } from '../lib/apiClient';
import styles from './ComprarPlan.module.css';

const formatCOP = (valor: number) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(valor);

export const ComprarPlan: React.FC = () => {
  const navigate = useNavigate();

  const [planes, setPlanes] = useState<Plan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [loadingPlanes, setLoadingPlanes] = useState(true);

  const [nombreEmpresa, setNombreEmpresa] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pagoPendiente, setPagoPendiente] = useState<{
    pago: Pago;
    plan: Plan;
    sandboxReal: boolean;
  } | null>(null);

  const [confirmando, setConfirmando] = useState(false);
  const [resultadoCompra, setResultadoCompra] = useState<ConfirmarCompraPublicaResponse | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const cargarPlanes = async () => {
      setLoadingPlanes(true);
      setErrorMsg(null);
      try {
        const data = await planesService.listarPublicos();
        setPlanes(data);
        if (data.length > 0) {
          setSelectedPlanId(data[0].id);
        }
      } catch (err) {
        setErrorMsg(getApiErrorMessage(err, 'No se pudieron cargar los planes disponibles'));
      } finally {
        setLoadingPlanes(false);
      }
    };
    void cargarPlanes();
  }, []);

  const selectedPlan = planes.find((p) => p.id === selectedPlanId) ?? null;

  const handleIniciarCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedPlanId) {
      setErrorMsg('Selecciona un plan antes de continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await pagosService.iniciarCompraPublica({
        plan_id: selectedPlanId,
        nombre_empresa: nombreEmpresa.trim(),
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        correo: correo.trim(),
        telefono: telefono.trim(),
      });
      setPagoPendiente({
        pago: res.pago,
        plan: res.plan,
        sandboxReal: res.sandbox_real,
      });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo iniciar el proceso de pago'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmarPago = async (resultado: 'Aprobado' | 'Rechazado') => {
    if (!pagoPendiente) return;
    setErrorMsg(null);
    setConfirmando(true);
    try {
      const res = await pagosService.confirmarCompraPublica(pagoPendiente.pago.id, resultado);
      if (resultado === 'Rechazado') {
        setPagoPendiente(null);
        setErrorMsg(
          'El pago fue rechazado. No se creó la empresa ni se realizó cobro. Puedes intentarlo nuevamente.'
        );
        return;
      }
      setPagoPendiente(null);
      setResultadoCompra(res);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo confirmar el pago'));
    } finally {
      setConfirmando(false);
    }
  };

  const handleCopyToken = () => {
    if (!resultadoCompra?.token_activacion) return;
    navigator.clipboard.writeText(resultadoCompra.token_activacion);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleIrAActivar = () => {
    const params = new URLSearchParams();
    if (resultadoCompra?.token_activacion) params.set('token', resultadoCompra.token_activacion);
    if (resultadoCompra?.admin?.correo) params.set('correo', resultadoCompra.admin.correo);
    navigate(`/activar-cuenta?${params.toString()}`);
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <img src={logoGeneral} alt="GoSYT" className={styles.logo} />
          <h1 className={styles.title}>Compra tu Plan GoSYT</h1>
          <p className={styles.subtitle}>
            Elige el plan que mejor se adapte a tu equipo, realiza el pago en línea y recibe de
            inmediato tu token de activación en el correo registrado sin esperar aprobación manual.
          </p>
          <Link to="/login" className={styles.backLink}>
            ← Volver al inicio de sesión
          </Link>
        </header>

        {errorMsg && (
          <div style={{ marginBottom: 20 }}>
            <Alert variant="error" title="Atención">
              {errorMsg}
            </Alert>
          </div>
        )}

        {resultadoCompra && resultadoCompra.empresa ? (
          <section className={styles.panel}>
            <div className={styles.successBox}>
              <Alert variant="success" title="¡Compra confirmada y empresa activada!">
                Tu empresa <strong>{resultadoCompra.empresa.nombre}</strong> quedó registrada con el
                plan <strong>{resultadoCompra.empresa.plan}</strong>.
              </Alert>

              <p className={styles.muted}>
                {resultadoCompra.correo_enviado ? (
                  <>
                    Enviamos el token de activación y el enlace directo al correo{' '}
                    <strong>{resultadoCompra.admin?.correo}</strong> para que crees tu contraseña y
                    empieces a usar GoSYT.
                  </>
                ) : (
                  <>
                    Tu cuenta de administrador para{' '}
                    <strong>{resultadoCompra.admin?.correo}</strong> está lista en estado{' '}
                    <strong>PENDIENTE_CREACION</strong>. Revisa tu bandeja de correo o usa el token
                    generado abajo para crear tu contraseña.
                  </>
                )}
              </p>

              {resultadoCompra.token_activacion && (
                <div>
                  <p className={styles.muted} style={{ marginBottom: 8 }}>
                    <strong>Token de activación (entorno de desarrollo):</strong>
                  </p>
                  <div className={styles.tokenBox}>
                    <code className={styles.tokenCode}>{resultadoCompra.token_activacion}</code>
                    <Button
                      type="button"
                      variant={copied ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={handleCopyToken}
                      leftIcon={copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                    >
                      {copied ? '¡Copiado!' : 'Copiar'}
                    </Button>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
                <Button
                  type="button"
                  variant="primary"
                  onClick={handleIrAActivar}
                  leftIcon={<KeyIcon size={16} />}
                >
                  Ir a Activar Cuenta y Crear Contraseña
                </Button>
                <Button type="button" variant="secondary" onClick={() => navigate('/login')}>
                  Ir al Login
                </Button>
              </div>
            </div>
          </section>
        ) : pagoPendiente ? (
          <section className={styles.panel}>
            <div className={styles.checkoutBox}>
              <h2 className={styles.panelTitle}>Confirmar Pago — Mercado Pago</h2>
              <Alert variant="info" title="Orden lista para pagar">
                Completa el pago de tu suscripción para activar automáticamente la empresa y recibir
                el token de activación en <strong>{correo}</strong>.
              </Alert>

              <div>
                <div className={styles.summaryRow}>
                  <span>Empresa</span>
                  <strong>{nombreEmpresa}</strong>
                </div>
                <div className={styles.summaryRow}>
                  <span>Administrador</span>
                  <strong>
                    {nombre} {apellido} ({correo})
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span>Plan seleccionado</span>
                  <strong>
                    {pagoPendiente.plan.nombre} ({pagoPendiente.plan.duracion_meses}{' '}
                    {pagoPendiente.plan.duracion_meses === 1 ? 'mes' : 'meses'})
                  </strong>
                </div>
                <div className={styles.summaryRow}>
                  <span>Referencia</span>
                  <code>{pagoPendiente.pago.referencia_externa}</code>
                </div>
                <div className={styles.summaryRow}>
                  <span>Total a pagar</span>
                  <strong>{formatCOP(pagoPendiente.plan.precio_cop)}</strong>
                </div>
              </div>

              {pagoPendiente.pago.init_point && (
                <p className={styles.muted}>
                  {pagoPendiente.sandboxReal
                    ? 'Checkout real de Mercado Pago generado: '
                    : 'Modo Sandbox Developer activo: '}
                  <a href={pagoPendiente.pago.init_point} target="_blank" rel="noreferrer">
                    Abrir enlace de checkout Mercado Pago
                  </a>
                </p>
              )}

              <div className={styles.mpActions}>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={confirmando}
                  onClick={() => handleConfirmarPago('Aprobado')}
                >
                  Pagar y Activar Plan ({formatCOP(pagoPendiente.plan.precio_cop)})
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  disabled={confirmando}
                  onClick={() => handleConfirmarPago('Rechazado')}
                >
                  Simular Pago Rechazado / Cancelar
                </Button>
              </div>
            </div>
          </section>
        ) : (
          <div className={styles.layoutGrid}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>1. Selecciona un Plan</h2>
              {loadingPlanes ? (
                <p className={styles.muted}>Cargando planes disponibles...</p>
              ) : planes.length === 0 ? (
                <p className={styles.muted}>No hay planes activos disponibles en este momento.</p>
              ) : (
                <div className={styles.plansGrid}>
                  {planes.map((plan) => {
                    const isSelected = plan.id === selectedPlanId;
                    return (
                      <div
                        key={plan.id}
                        className={`${styles.planCard} ${
                          isSelected ? styles.planCardSelected : ''
                        }`}
                        onClick={() => setSelectedPlanId(plan.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPlanId(plan.id);
                          }
                        }}
                      >
                        <div>
                          <div className={styles.planHeader}>
                            <h3 className={styles.planName}>{plan.nombre}</h3>
                            {isSelected && (
                              <Badge variant="info" size="sm">
                                Seleccionado
                              </Badge>
                            )}
                          </div>
                          <div className={styles.planPrice}>{formatCOP(plan.precio_cop)}</div>
                          <div className={styles.planDuration}>
                            Vigencia: {plan.duracion_meses}{' '}
                            {plan.duracion_meses === 1 ? 'mes' : 'meses'}
                          </div>
                          {plan.descripcion && <p className={styles.planDesc}>{plan.descripcion}</p>}
                          <ul className={styles.planSpecs}>
                            <li>Hasta {plan.max_administradores} administrador(es)</li>
                            <li>Hasta {plan.max_coordinadores} coordinador(es)</li>
                            <li>Hasta {plan.max_tecnicos} técnico(s)</li>
                          </ul>
                        </div>

                        <Button
                          type="button"
                          variant={isSelected ? 'primary' : 'outline'}
                          size="sm"
                          fullWidth
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPlanId(plan.id);
                          }}
                        >
                          {isSelected ? 'Plan Seleccionado' : 'Elegir Plan'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>2. Datos de tu Empresa y Administrador</h2>
              <form className={styles.form} onSubmit={handleIniciarCompra}>
                {selectedPlan && (
                  <div className={styles.selectedSummary}>
                    <span>
                      Plan: <strong>{selectedPlan.nombre}</strong>
                    </span>
                    <strong>{formatCOP(selectedPlan.precio_cop)}</strong>
                  </div>
                )}

                <Input
                  label="Nombre de la empresa"
                  placeholder="Ej. Servicios Técnicos del Norte"
                  value={nombreEmpresa}
                  onChange={(e) => setNombreEmpresa(e.target.value)}
                  required
                />

                <div className={styles.twoCols}>
                  <Input
                    label="Nombre del administrador"
                    placeholder="Ej. Laura"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    required
                  />
                  <Input
                    label="Apellido"
                    placeholder="Ej. Gómez"
                    value={apellido}
                    onChange={(e) => setApellido(e.target.value)}
                    required
                  />
                </div>

                <Input
                  label="Correo electrónico (recibirás aquí el token)"
                  type="email"
                  placeholder="admin@tuempresa.com"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  required
                />

                <Input
                  label="Teléfono de contacto"
                  type="tel"
                  placeholder="3001234567"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  required
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  disabled={!selectedPlan || loadingPlanes}
                >
                  Continuar al Pago
                </Button>
              </form>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export default ComprarPlan;
