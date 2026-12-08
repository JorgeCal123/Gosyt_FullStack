import React, { useState, useEffect, useCallback } from 'react';
import styles from './InsumosSection.module.css';
import { insumosService } from '../services/insumos.service';
import type { EstadoInsumo, InsumoItemInputDTO, SolicitudInsumo } from '../types';
import type { EstadoTarea } from '../../tareas/types';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { Badge } from '../../../components/Badge/Badge';
import { Alert } from '../../../components/Alert/Alert';

interface Props {
  tareaId: string;
  tareaEstado: EstadoTarea;
  esTecnicoLider: boolean;
  esGestor: boolean;
}

export const InsumosSection: React.FC<Props> = ({
  tareaId,
  tareaEstado,
  esTecnicoLider,
  esGestor,
}) => {
  const [solicitudes, setSolicitudes] = useState<SolicitudInsumo[]>([]);
  const [justificacion, setJustificacion] = useState('');
  const [items, setItems] = useState<InsumoItemInputDTO[]>([
    { nombre_material: '', cantidad_solicitada: 1, unidad_medida: 'Unidad' },
  ]);
  const [ajustes, setAjustes] = useState<Record<string, number>>({});
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setSolicitudes(await insumosService.listarPorTarea(tareaId));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar insumos'));
    }
  }, [tareaId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await insumosService.crear(tareaId, { justificacion, items });
      setJustificacion('');
      setItems([{ nombre_material: '', cantidad_solicitada: 1, unidad_medida: 'Unidad' }]);
      setSuccessMsg('Solicitud de insumos creada en estado Pendiente.');
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo crear la solicitud'));
    } finally {
      setLoading(false);
    }
  };

  const handleRevisar = async (
    sol: SolicitudInsumo,
    accion: 'Aprobar' | 'Rechazar' | 'DevolverPendiente'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await insumosService.revisarPorCoordinador(sol.id, {
        accion,
        motivo_rechazo: motivos[sol.id],
        items: sol.items.map((item) => ({
          item_id: item.id,
          cantidad_aprobada:
            ajustes[item.id] !== undefined ? ajustes[item.id] : item.cantidad_solicitada,
        })),
      });
      setSuccessMsg(`Solicitud actualizada (${accion}).`);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al revisar la solicitud'));
    }
  };

  const handleDespacho = async (sol: SolicitudInsumo, nuevoEstado: EstadoInsumo) => {
    setErrorMsg(null);
    try {
      await insumosService.cambiarEstadoDespacho(sol.id, nuevoEstado, motivos[sol.id]);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cambiar estado de despacho'));
    }
  };

  return (
    <div className={styles.box}>
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}
      {successMsg && <Alert variant="success">{successMsg}</Alert>}

      {esTecnicoLider && tareaEstado !== 'Finalizada' && (
        <form onSubmit={handleCrear} className={styles.form}>
          <strong className={styles.formTitle}>Nueva Solicitud de Insumos (Técnico Líder)</strong>
          {items.map((item, idx) => (
            <div key={idx} className={styles.itemGrid}>
              <Input
                label="Material"
                value={item.nombre_material}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, nombre_material: e.target.value } : x))
                  )
                }
                required
              />
              <Input
                label="Cantidad"
                type="number"
                min={1}
                value={item.cantidad_solicitada}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((x, i) =>
                      i === idx ? { ...x, cantidad_solicitada: Number(e.target.value) } : x
                    )
                  )
                }
                required
              />
              <Input
                label="Unidad"
                value={item.unidad_medida}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, unidad_medida: e.target.value } : x))
                  )
                }
                required
              />
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                { nombre_material: '', cantidad_solicitada: 1, unidad_medida: 'Unidad' },
              ])
            }
          >
            + Agregar otro ítem
          </Button>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-main)' }}>
              Justificación de uso *
            </label>
            <textarea
              rows={4}
              placeholder="Explica por qué se requieren estos insumos..."
              value={justificacion}
              onChange={(e) => setJustificacion(e.target.value)}
              required
              style={{
                width: '100%',
                minHeight: 100,
                maxHeight: 200,
                overflowY: 'auto',
                resize: 'vertical',
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text-main)',
                fontFamily: 'inherit',
                fontSize: 'var(--font-size-sm)',
                lineHeight: 1.5,
              }}
            />
          </div>
          <Button type="submit" variant="primary" size="sm" loading={loading}>
            Enviar Solicitud de Insumos
          </Button>
        </form>
      )}

      <div className={styles.list}>
        {solicitudes.length === 0 ? (
          <p className={styles.empty}>No hay solicitudes de insumos en esta tarea.</p>
        ) : (
          solicitudes.map((sol) => (
            <div key={sol.id} className={styles.card}>
              <div className={styles.cardTop}>
                <Badge
                  variant={
                    sol.estado === 'Entregado' || sol.estado === 'Aceptado'
                      ? 'success'
                      : sol.estado === 'Rechazado'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {sol.estado}
                </Badge>
                <span className={styles.meta}>
                  Solicitó: {sol.tecnico_lider?.nombre} {sol.tecnico_lider?.apellido}
                </span>
              </div>
              <p className={styles.just}>{sol.justificacion}</p>
              {sol.motivo_rechazo && (
                <p className={styles.rechazo}>Motivo rechazo: {sol.motivo_rechazo}</p>
              )}

              <div className={styles.itemsTable}>
                {sol.items.map((item) => (
                  <div key={item.id} className={styles.itemRow}>
                    <span>
                      {item.nombre_material} ({item.unidad_medida})
                    </span>
                    <span>Solicitada: {item.cantidad_solicitada}</span>
                    {esGestor && sol.estado === 'Pendiente' ? (
                      <input
                        type="number"
                        min={0}
                        className={styles.numInput}
                        value={ajustes[item.id] ?? item.cantidad_solicitada}
                        onChange={(e) =>
                          setAjustes((prev) => ({
                            ...prev,
                            [item.id]: Number(e.target.value),
                          }))
                        }
                      />
                    ) : (
                      <span>Aprobada: {item.cantidad_aprobada ?? '—'}</span>
                    )}
                  </div>
                ))}
              </div>

              {esGestor && sol.estado === 'Pendiente' && (
                <div className={styles.gestorActions}>
                  <input
                    className={styles.motivoInput}
                    placeholder="Motivo (obligatorio si rechaza o pone en 0)"
                    value={motivos[sol.id] ?? ''}
                    onChange={(e) =>
                      setMotivos((prev) => ({ ...prev, [sol.id]: e.target.value }))
                    }
                  />
                  <Button size="sm" variant="primary" onClick={() => handleRevisar(sol, 'Aprobar')}>
                    Aprobar / Ajustar
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleRevisar(sol, 'Rechazar')}>
                    Rechazar
                  </Button>
                </div>
              )}

              {esGestor && sol.estado !== 'Pendiente' && (
                <div className={styles.gestorActions}>
                  {sol.estado === 'Aceptado' && (
                    <Button size="sm" variant="primary" onClick={() => handleDespacho(sol, 'Enviado')}>
                      Marcar Enviado
                    </Button>
                  )}
                  {sol.estado === 'Enviado' && (
                    <Button size="sm" variant="primary" onClick={() => handleDespacho(sol, 'Entregado')}>
                      Marcar Entregado
                    </Button>
                  )}
                  {sol.estado !== 'Entregado' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleRevisar(sol, 'DevolverPendiente')}
                    >
                      Devolver a Pendiente
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
