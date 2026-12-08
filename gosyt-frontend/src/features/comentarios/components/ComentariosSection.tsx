import React, { useState, useEffect, useCallback } from 'react';
import styles from './ComentariosSection.module.css';
import { comentariosService } from '../services/comentarios.service';
import type { Comentario } from '../types';
import type { EstadoTarea } from '../../tareas/types';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';

interface Props {
  tareaId: string;
  tareaEstado: EstadoTarea;
  userId: string;
}

export const ComentariosSection: React.FC<Props> = ({ tareaId, tareaEstado, userId }) => {
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [texto, setTexto] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [replyTo, setReplyTo] = useState<Comentario | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setComentarios(await comentariosService.listar(tareaId));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar comentarios'));
    }
  }, [tareaId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      await comentariosService.crear(tareaId, {
        entidad_tipo: 'Tarea',
        entidad_id: tareaId,
        comentario: texto,
        comentario_padre_id: replyTo?.id ?? null,
        imagen_adjunta: imagenUrl.trim() || null,
      });
      setTexto('');
      setImagenUrl('');
      setReplyTo(null);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo publicar el comentario'));
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async (id: string) => {
    setErrorMsg(null);
    try {
      await comentariosService.eliminar(id);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo eliminar el comentario'));
    }
  };

  return (
    <div className={styles.box}>
      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      {tareaEstado === 'Finalizada' ? (
        <Alert variant="info">
          Esta tarea está Finalizada. Los comentarios están en modo solo lectura.
        </Alert>
      ) : (
        <form onSubmit={handleEnviar} className={styles.form}>
          {replyTo && (
            <div className={styles.replyBanner}>
              <span>
                Respondiendo a <strong>{replyTo.autor?.nombre}</strong>
              </span>
              <button type="button" onClick={() => setReplyTo(null)} className={styles.cancelReply}>
                Cancelar
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-main)' }}>
              Comentario *
            </label>
            <textarea
              rows={3}
              placeholder="Escribe un comentario en el hilo..."
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              required
              style={{
                width: '100%',
                minHeight: 90,
                maxHeight: 190,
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
          <Input
            label="Imagen adjunta (URL opcional)"
            placeholder="https://.../foto.png"
            value={imagenUrl}
            onChange={(e) => setImagenUrl(e.target.value)}
          />
          <Button type="submit" variant="primary" size="sm" loading={loading}>
            Publicar
          </Button>
        </form>
      )}

      <div className={styles.list}>
        {comentarios.length === 0 ? (
          <p className={styles.empty}>No hay comentarios en este hilo.</p>
        ) : (
          comentarios.map((c) => (
            <div
              key={c.id}
              className={`${styles.item} ${c.comentario_padre_id ? styles.nested : ''}`}
            >
              <div className={styles.top}>
                <div>
                  <strong>
                    {c.autor?.nombre} {c.autor?.apellido}
                  </strong>{' '}
                  <Badge variant="neutral" size="sm">
                    {c.autor?.rol}
                  </Badge>
                </div>
                <span className={styles.meta}>{new Date(c.createdAt).toLocaleString()}</span>
              </div>
              <p className={c.eliminado ? styles.deletedText : styles.text}>{c.comentario}</p>
              {c.imagen_adjunta && (
                <a href={c.imagen_adjunta} target="_blank" rel="noreferrer" className={styles.imgLink}>
                  Ver imagen adjunta
                </a>
              )}
              {tareaEstado !== 'Finalizada' && !c.eliminado && (
                <div className={styles.actions}>
                  <Button variant="ghost" size="sm" onClick={() => setReplyTo(c)}>
                    Responder
                  </Button>
                  {c.usuario_id === userId && (
                    <Button variant="ghost" size="sm" onClick={() => handleEliminar(c.id)}>
                      Eliminar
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
