import React, { useState, useEffect, useCallback } from 'react';
import styles from './EvidenciasSection.module.css';
import { evidenciasService } from '../services/evidencias.service';
import type { Evidencia } from '../types';
import type { EstadoTarea } from '../../tareas/types';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';

interface Props {
  tareaId: string;
  tareaEstado: EstadoTarea;
  esTecnicoAsignado: boolean;
  userId: string;
  onEstadoActualizado: () => void;
}

export const EvidenciasSection: React.FC<Props> = ({
  tareaId,
  tareaEstado,
  esTecnicoAsignado,
  userId,
  onEstadoActualizado,
}) => {
  const [evidencias, setEvidencias] = useState<Evidencia[]>([]);
  const [ruta, setRuta] = useState('');
  const [tipo, setTipo] = useState('imagen');
  const [comentario, setComentario] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setEvidencias(await evidenciasService.listarPorTarea(tareaId));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar evidencias'));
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
      const res = await evidenciasService.crear(tareaId, {
        ruta_archivo: ruta,
        tipo_archivo: tipo,
        comentario,
      });
      setRuta('');
      setComentario('');
      setSuccessMsg(`Evidencia registrada. Estado actual de la tarea: ${res.tarea_estado}`);
      await cargar();
      onEstadoActualizado();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al registrar evidencia'));
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async (id: string) => {
    setErrorMsg(null);
    try {
      await evidenciasService.eliminar(id);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al eliminar evidencia'));
    }
  };

  return (
    <div className={styles.box}>
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}
      {successMsg && <Alert variant="success">{successMsg}</Alert>}

      {esTecnicoAsignado && tareaEstado !== 'Finalizada' && (
        <form onSubmit={handleCrear} className={styles.form}>
          <div className={styles.row}>
            <Input
              label="Ruta o URL de Archivo"
              placeholder="https://.../foto-evidencia.jpg"
              value={ruta}
              onChange={(e) => setRuta(e.target.value)}
              required
            />
            <Input
              label="Tipo"
              placeholder="imagen / pdf"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              required
            />
          </div>
          <Input
            label="Comentario (opcional)"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
          />
          <Button type="submit" variant="primary" size="sm" loading={loading}>
            Registrar Evidencia {tareaEstado === 'Pendiente' ? '(Inicia tarea automáticamente)' : ''}
          </Button>
        </form>
      )}

      <div className={styles.list}>
        {evidencias.length === 0 ? (
          <p className={styles.empty}>No hay evidencias registradas aún.</p>
        ) : (
          evidencias.map((ev) => (
            <div key={ev.id} className={styles.item}>
              <div>
                <div className={styles.top}>
                  <Badge variant="info" size="sm">{ev.tipo_archivo}</Badge>
                  <strong>{ev.ruta_archivo}</strong>
                </div>
                {ev.comentario && <p className={styles.comment}>{ev.comentario}</p>}
                <span className={styles.meta}>
                  Por {ev.tecnico?.nombre} {ev.tecnico?.apellido} •{' '}
                  {new Date(ev.createdAt).toLocaleString()}
                </span>
              </div>
              {tareaEstado !== 'Finalizada' && (ev.tecnico_id === userId || !esTecnicoAsignado) && (
                <Button variant="danger" size="sm" onClick={() => handleEliminar(ev.id)}>
                  Eliminar
                </Button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
