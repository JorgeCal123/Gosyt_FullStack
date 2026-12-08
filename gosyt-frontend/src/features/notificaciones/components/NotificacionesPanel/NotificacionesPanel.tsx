import React, { useState, useEffect, useCallback } from 'react';
import styles from './NotificacionesPanel.module.css';
import { notificacionesService } from '../../services/notificaciones.service';
import type { Notificacion } from '../../types';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Card } from '../../../../components/Card/Card';
import { Button } from '../../../../components/Button/Button';
import { Badge } from '../../../../components/Badge/Badge';
import { Alert } from '../../../../components/Alert/Alert';
import { CheckCircleIcon, RefreshIcon } from '../../../../components/Icons';

interface NotificacionesPanelProps {
  onNavigateFromNotification?: (n: Notificacion) => void;
}

export const NotificacionesPanel: React.FC<NotificacionesPanelProps> = ({
  onNavigateFromNotification,
}) => {
  const [items, setItems] = useState<Notificacion[]>([]);
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      setItems(await notificacionesService.listar(soloNoLeidas));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar notificaciones'));
    } finally {
      setLoading(false);
    }
  }, [soloNoLeidas]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleMarcarLeida = async (id: string) => {
    try {
      await notificacionesService.marcarLeida(id);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo marcar como leída'));
    }
  };

  const handleMarcarTodas = async () => {
    try {
      await notificacionesService.marcarTodasLeidas();
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudieron marcar las notificaciones'));
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Centro de Notificaciones</h2>
          <p className={styles.subtitle}>
            Alertas automáticas de tareas, vencimientos, evidencias e insumos.
          </p>
        </div>
        <div className={styles.actions}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={soloNoLeidas}
              onChange={(e) => setSoloNoLeidas(e.target.checked)}
            />
            <span>Solo no leídas</span>
          </label>
          <Button variant="outline" size="sm" onClick={handleMarcarTodas}>
            Marcar todas leídas
          </Button>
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

      {errorMsg && (
        <Alert variant="error" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      )}

      {items.length === 0 && !loading ? (
        <Card>
          <p className={styles.empty}>No tienes notificaciones para mostrar.</p>
        </Card>
      ) : (
        <div className={styles.list}>
          {items.map((n) => (
            <div
              key={n.id}
              className={`${styles.item} ${n.leida ? styles.read : styles.unread}`}
              style={{ cursor: onNavigateFromNotification ? 'pointer' : 'default' }}
              onClick={async () => {
                if (!n.leida) {
                  await handleMarcarLeida(n.id);
                }
                onNavigateFromNotification?.(n);
              }}
            >
              <div className={styles.itemBody}>
                <div className={styles.itemTop}>
                  <span className={styles.itemTitle}>{n.titulo}</span>
                  <Badge variant={n.tipo === 'TAREA_VENCIDA' ? 'danger' : 'primary'} size="sm">
                    {n.tipo}
                  </Badge>
                  {!n.leida && (
                    <Badge variant="warning" size="sm">
                      Nueva
                    </Badge>
                  )}
                </div>
                <p className={styles.itemMessage}>{n.mensaje}</p>
                <span className={styles.itemDate}>
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
              {!n.leida && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleMarcarLeida(n.id)}
                  leftIcon={<CheckCircleIcon size={16} />}
                >
                  Marcar leída
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
