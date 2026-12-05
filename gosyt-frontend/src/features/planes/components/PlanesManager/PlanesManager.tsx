import React, { useState, useEffect, useCallback } from 'react';
import styles from './PlanesManager.module.css';
import { planesService } from '../../services/planes.service';
import { pagosService } from '../../../pagos/services/pagos.service';
import type { ImpactoDowngrade, Plan } from '../../types';
import type { Pago } from '../../../pagos/types';
import type { Usuario } from '../../../usuarios/types';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Card } from '../../../../components/Card/Card';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Input/Input';
import { Badge } from '../../../../components/Badge/Badge';
import { Alert } from '../../../../components/Alert/Alert';
import { Modal } from '../../../../components/Modal/Modal';
import { Table, type Column } from '../../../../components/Table/Table';
import { RefreshIcon } from '../../../../components/Icons';

interface Props {
  user: Usuario;
  onPlanActualizado?: () => void;
}

export const PlanesManager: React.FC<Props> = ({ user, onPlanActualizado }) => {
  const esOwner = user.rol === 'owner_gosyt';
  const esAdmin = user.rol === 'admin_empresa';

  const [planes, setPlanes] = useState<Plan[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Owner: edición / creación de plan
  const [editPlan, setEditPlan] = useState<Plan | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newPlan, setNewPlan] = useState({
    nombre: '',
    duracion_meses: 1,
    max_administradores: 1,
    max_coordinadores: 2,
    max_tecnicos: 6,
    precio_cop: 149900,
    descripcion: '',
    estado: 'Activo' as 'Activo' | 'Inactivo',
  });

  // Admin: Downgrade + Checkout Mercado Pago
  const [downgradeData, setDowngradeData] = useState<ImpactoDowngrade | null>(null);
  const [keepIds, setKeepIds] = useState<string[]>([]);
  const [pagoPendiente, setPagoPendiente] = useState<{ pago: Pago; plan: Plan; sandboxReal?: boolean } | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [listaPlanes, listaPagos] = await Promise.all([
        planesService.listar(),
        pagosService.listar(),
      ]);
      setPlanes(listaPlanes);
      setPagos(listaPagos);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar planes y pagos'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleGuardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPlan) return;
    setErrorMsg(null);
    try {
      await planesService.actualizar(editPlan.id, {
        nombre: editPlan.nombre,
        duracion_meses: Number(editPlan.duracion_meses),
        max_coordinadores: Number(editPlan.max_coordinadores),
        max_tecnicos: Number(editPlan.max_tecnicos),
        precio_cop: Number(editPlan.precio_cop),
        descripcion: editPlan.descripcion,
        estado: editPlan.estado,
      });
      setEditPlan(null);
      setSuccessMsg('Plan actualizado correctamente.');
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al actualizar el plan'));
    }
  };

  const handleCrearPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await planesService.crear(newPlan);
      setCreateOpen(false);
      setSuccessMsg('Plan creado correctamente.');
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al crear el plan'));
    }
  };

  const iniciarPago = async (planId: string, seleccionados?: string[]) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await pagosService.iniciarSuscripcion(planId, seleccionados);
      if (res.requiere_seleccion_downgrade && res.impacto) {
        setDowngradeData(res.impacto);
        const preCoord = res.impacto.coordinadores_activos
          .slice(0, res.impacto.plan.max_coordinadores)
          .map((u) => u.id);
        const preTec = res.impacto.tecnicos_activos
          .slice(0, res.impacto.plan.max_tecnicos)
          .map((u) => u.id);
        setKeepIds([...preCoord, ...preTec]);
        return;
      }

      setDowngradeData(null);

      if (res.activado_inmediatamente) {
        setSuccessMsg('Plan activado correctamente.');
        onPlanActualizado?.();
        await cargar();
        return;
      }

      if (res.pago && res.plan) {
        setPagoPendiente({ pago: res.pago, plan: res.plan, sandboxReal: res.sandbox_real });
        await cargar();
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo iniciar la suscripción'));
    }
  };

  const confirmarPagoSandbox = async (resultado: 'Aprobado' | 'Rechazado') => {
    if (!pagoPendiente) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await pagosService.confirmar(pagoPendiente.pago.id, resultado);
      setPagoPendiente(null);
      if (resultado === 'Aprobado') {
        setSuccessMsg('Pago aprobado por Mercado Pago Sandbox. ¡Plan activado!');
        onPlanActualizado?.();
      } else {
        setErrorMsg('Pago rechazado. Tu plan actual se mantiene sin cambios.');
      }
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al confirmar el pago'));
    }
  };

  const pagoColumns: Column<Pago>[] = [
    {
      header: 'Referencia',
      accessor: (p) => <code className={styles.code}>{p.referencia_externa}</code>,
    },
    ...(esOwner
      ? [
          {
            header: 'Empresa',
            accessor: (p: Pago) => <span>{p.empresa?.nombre ?? 'N/A'}</span>,
          },
        ]
      : []),
    {
      header: 'Plan',
      accessor: (p) => <span>{p.plan?.nombre ?? 'N/A'}</span>,
    },
    {
      header: 'Valor',
      accessor: (p) => <strong>${p.valor_cop.toLocaleString('es-CO')} COP</strong>,
    },
    {
      header: 'Estado',
      accessor: (p) => (
        <Badge
          variant={
            p.estado === 'Aprobado' ? 'success' : p.estado === 'Rechazado' ? 'danger' : 'warning'
          }
        >
          {p.estado}
        </Badge>
      ),
    },
    {
      header: 'Fecha',
      accessor: (p) => (
        <span className={styles.muted}>
          {new Date(p.fecha_confirmacion || p.createdAt).toLocaleString()}
        </span>
      ),
    },
  ];

  const totalIngresos = pagos
    .filter((p) => p.estado === 'Aprobado')
    .reduce((acc, p) => acc + Number(p.valor_cop), 0);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            {esOwner ? 'Administración de Planes e Ingresos' : 'Planes de Suscripción y Pagos'}
          </h2>
          <p className={styles.subtitle}>
            {esOwner
              ? 'Configura los planes oficiales de GoSYT y consulta los ingresos de Mercado Pago.'
              : 'Elige un plan, gestiona cambios (upgrade/downgrade) y paga con Mercado Pago Sandbox.'}
          </p>
        </div>

        <div className={styles.headerActions}>
          {esOwner && (
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              + Nuevo Plan
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={cargar}
            loading={loading}
            leftIcon={<RefreshIcon size={16} />}
          >
            Actualizar
          </Button>
        </div>
      </div>

      {esOwner && (
        <div className={styles.revenueBanner}>
          <span>Ingresos Totales Confirmados (Mercado Pago):</span>
          <strong>${totalIngresos.toLocaleString('es-CO')} COP</strong>
        </div>
      )}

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

      {/* Tarjetas de Planes */}
      <div className={styles.plansGrid}>
        {planes.map((plan) => {
          const esPlanActual = esAdmin && user.empresa?.plan === plan.nombre;
          return (
            <Card key={plan.id} className={styles.planCard}>
              <div className={styles.planTop}>
                <h3 className={styles.planName}>{plan.nombre}</h3>
                <Badge variant={plan.estado === 'Activo' ? 'success' : 'danger'} size="sm">
                  {plan.estado}
                </Badge>
              </div>
              <div className={styles.planPrice}>
                ${plan.precio_cop.toLocaleString('es-CO')} <small>COP / {plan.duracion_meses} mes(es)</small>
              </div>
              <p className={styles.planDesc}>{plan.descripcion}</p>
              <ul className={styles.planLimits}>
                <li>• Administradores: {plan.max_administradores}</li>
                <li>• Coordinadores: hasta {plan.max_coordinadores}</li>
                <li>• Técnicos: hasta {plan.max_tecnicos}</li>
              </ul>

              <div className={styles.planFooter}>
                {esOwner && (
                  <Button variant="outline" size="sm" fullWidth onClick={() => setEditPlan(plan)}>
                    Editar Plan
                  </Button>
                )}
                {esAdmin && (
                  <Button
                    variant={esPlanActual ? 'secondary' : 'primary'}
                    size="sm"
                    fullWidth
                    onClick={() => iniciarPago(plan.id)}
                  >
                    {esPlanActual
                      ? 'Renovar Plan Actual'
                      : 'Suscribirse / Pagar con Mercado Pago'}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Historial de Pagos */}
      <Card title="Historial de Transacciones (Mercado Pago)">
        <Table
          columns={pagoColumns}
          data={pagos}
          keyExtractor={(p) => p.id}
          loading={loading}
          emptyMessage="No hay transacciones registradas aún."
        />
      </Card>

      {/* MODAL EDITAR PLAN (OWNER) */}
      <Modal
        isOpen={!!editPlan}
        onClose={() => setEditPlan(null)}
        title={`Editar Plan: ${editPlan?.nombre ?? ''}`}
      >
        {editPlan && (
          <form onSubmit={handleGuardarEdicion} className={styles.modalForm}>
            <Input
              label="Nombre"
              value={editPlan.nombre}
              onChange={(e) => setEditPlan({ ...editPlan, nombre: e.target.value })}
              required
            />
            <div className={styles.grid2}>
              <Input
                label="Precio (COP)"
                type="number"
                value={editPlan.precio_cop}
                onChange={(e) => setEditPlan({ ...editPlan, precio_cop: Number(e.target.value) })}
                required
              />
              <Input
                label="Duración (meses)"
                type="number"
                value={editPlan.duracion_meses}
                onChange={(e) =>
                  setEditPlan({ ...editPlan, duracion_meses: Number(e.target.value) })
                }
                required
              />
              <Input
                label="Máx. Coordinadores"
                type="number"
                value={editPlan.max_coordinadores}
                onChange={(e) =>
                  setEditPlan({ ...editPlan, max_coordinadores: Number(e.target.value) })
                }
                required
              />
              <Input
                label="Máx. Técnicos"
                type="number"
                value={editPlan.max_tecnicos}
                onChange={(e) => setEditPlan({ ...editPlan, max_tecnicos: Number(e.target.value) })}
                required
              />
            </div>
            <Input
              label="Descripción"
              value={editPlan.descripcion ?? ''}
              onChange={(e) => setEditPlan({ ...editPlan, descripcion: e.target.value })}
            />
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Estado</label>
              <select
                className={styles.select}
                value={editPlan.estado}
                onChange={(e) =>
                  setEditPlan({ ...editPlan, estado: e.target.value as 'Activo' | 'Inactivo' })
                }
              >
                <option value="Activo">Activo</option>
                <option value="Inactivo">Inactivo</option>
              </select>
            </div>
            <div className={styles.modalActions}>
              <Button type="button" variant="secondary" onClick={() => setEditPlan(null)}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Guardar Cambios
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL CREAR PLAN (OWNER) */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Nuevo Plan">
        <form onSubmit={handleCrearPlan} className={styles.modalForm}>
          <Input
            label="Nombre"
            value={newPlan.nombre}
            onChange={(e) => setNewPlan({ ...newPlan, nombre: e.target.value })}
            required
          />
          <div className={styles.grid2}>
            <Input
              label="Precio (COP)"
              type="number"
              value={newPlan.precio_cop}
              onChange={(e) => setNewPlan({ ...newPlan, precio_cop: Number(e.target.value) })}
              required
            />
            <Input
              label="Duración (meses)"
              type="number"
              value={newPlan.duracion_meses}
              onChange={(e) => setNewPlan({ ...newPlan, duracion_meses: Number(e.target.value) })}
              required
            />
            <Input
              label="Máx. Coordinadores"
              type="number"
              value={newPlan.max_coordinadores}
              onChange={(e) =>
                setNewPlan({ ...newPlan, max_coordinadores: Number(e.target.value) })
              }
              required
            />
            <Input
              label="Máx. Técnicos"
              type="number"
              value={newPlan.max_tecnicos}
              onChange={(e) => setNewPlan({ ...newPlan, max_tecnicos: Number(e.target.value) })}
              required
            />
          </div>
          <Input
            label="Descripción"
            value={newPlan.descripcion}
            onChange={(e) => setNewPlan({ ...newPlan, descripcion: e.target.value })}
          />
          <div className={styles.modalActions}>
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Crear Plan
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL SELECCIÓN DOWNGRADE (ADMIN) */}
      <Modal
        isOpen={!!downgradeData}
        onClose={() => setDowngradeData(null)}
        title="Ajuste de Cupos por Cambio a Plan Inferior (Downgrade)"
        maxWidth="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDowngradeData(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={() => downgradeData && iniciarPago(downgradeData.plan.id, keepIds)}
            >
              Continuar al Pago con Selección
            </Button>
          </>
        }
      >
        {downgradeData && (
          <div className={styles.downgradeBox}>
            <Alert variant="warning">
              El plan <strong>{downgradeData.plan.nombre}</strong> permite hasta{' '}
              <strong>{downgradeData.plan.max_coordinadores} coordinador(es)</strong> y{' '}
              <strong>{downgradeData.plan.max_tecnicos} técnico(s)</strong>. Selecciona los
              usuarios que permanecerán activos; los demás pasarán a <strong>Inactivo</strong> sin
              perder su historial.
            </Alert>

            <h4>
              Coordinadores activos ({downgradeData.coordinadores_activos.length} — Máximo:{' '}
              {downgradeData.plan.max_coordinadores})
            </h4>
            {downgradeData.coordinadores_activos.map((u) => (
              <label key={u.id} className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={keepIds.includes(u.id)}
                  onChange={(e) =>
                    setKeepIds((prev) =>
                      e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                    )
                  }
                />
                <span>
                  {u.nombre} {u.apellido} ({u.correo})
                </span>
              </label>
            ))}

            <h4>
              Técnicos activos ({downgradeData.tecnicos_activos.length} — Máximo:{' '}
              {downgradeData.plan.max_tecnicos})
            </h4>
            {downgradeData.tecnicos_activos.map((u) => (
              <label key={u.id} className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={keepIds.includes(u.id)}
                  onChange={(e) =>
                    setKeepIds((prev) =>
                      e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                    )
                  }
                />
                <span>
                  {u.nombre} {u.apellido} ({u.correo})
                </span>
              </label>
            ))}
          </div>
        )}
      </Modal>

      {/* MODAL CHECKOUT MERCADO PAGO SANDBOX */}
      <Modal
        isOpen={!!pagoPendiente}
        onClose={() => setPagoPendiente(null)}
        title="Checkout Mercado Pago (Modo Desarrollador / Sandbox)"
        maxWidth="md"
      >
        {pagoPendiente && (
          <div className={styles.mpBox}>
            <Alert variant="info">
              Preferencia creada en Mercado Pago Sandbox:
              <br />
              <strong>Referencia:</strong> {pagoPendiente.pago.referencia_externa}
              <br />
              <strong>Plan:</strong> {pagoPendiente.plan.nombre} — $
              {pagoPendiente.plan.precio_cop.toLocaleString('es-CO')} COP
            </Alert>

            {pagoPendiente.pago.init_point && pagoPendiente.sandboxReal && (
              <a
                href={pagoPendiente.pago.init_point}
                target="_blank"
                rel="noreferrer"
                className={styles.mpLink}
              >
                Abrir pasarela oficial de Mercado Pago Sandbox →
              </a>
            )}

            <p className={styles.muted}>
              Simulación de respuesta del webhook / retorno de Mercado Pago:
            </p>
            <div className={styles.mpActions}>
              <Button variant="primary" onClick={() => confirmarPagoSandbox('Aprobado')}>
                Simular Pago Aprobado
              </Button>
              <Button variant="danger" onClick={() => confirmarPagoSandbox('Rechazado')}>
                Simular Pago Rechazado
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
