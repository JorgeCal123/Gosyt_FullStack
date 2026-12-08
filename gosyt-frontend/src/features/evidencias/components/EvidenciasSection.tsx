import React, { useState, useEffect, useCallback } from 'react';
import styles from './EvidenciasSection.module.css';
import { evidenciasService } from '../services/evidencias.service';
import type { Evidencia } from '../types';
import type { EstadoTarea } from '../../tareas/types';
import { getApiErrorMessage } from '../../../lib/apiClient';
import { Button } from '../../../components/Button/Button';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Modal } from '../../../components/Modal/Modal';

interface Props {
  tareaId: string;
  tareaEstado: EstadoTarea;
  esTecnicoLider: boolean;
  esGestor: boolean;
  onEstadoActualizado: () => void;
}

export const EvidenciasSection: React.FC<Props> = ({
  tareaId,
  tareaEstado,
  esTecnicoLider,
  esGestor,
  onEstadoActualizado,
}) => {
  const [evidencias, setEvidencias] = useState<Evidencia[]>([]);
  const [descripcion, setDescripcion] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [previewImg, setPreviewImg] = useState<{ url: string; title: string } | null>(null);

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
      const res = await evidenciasService.crear(tareaId, { descripcion, files });
      setDescripcion('');
      setFiles([]);
      const msgRechazados =
        res.archivos_rechazados && res.archivos_rechazados.length > 0
          ? ` (Archivos rechazados: ${res.archivos_rechazados.map((a) => `${a.nombre}: ${a.motivo}`).join(', ')})`
          : '';
      setSuccessMsg(
        `Evidencia registrada. Estado actual de la tarea: ${res.tarea_estado}${msgRechazados}`
      );
      await cargar();
      onEstadoActualizado();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al registrar evidencia'));
    } finally {
      setLoading(false);
    }
  };

  const handleGuardarEdicion = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await evidenciasService.actualizar(id, { descripcion: editDesc });
      setEditingId(null);
      setSuccessMsg('Evidencia actualizada.');
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al editar evidencia'));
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

      {!esTecnicoLider && !esGestor && (
        <Alert variant="info">
          Solo el Técnico Líder puede crear o editar evidencias. Puedes consultarlas y comentar.
        </Alert>
      )}

      {esTecnicoLider && tareaEstado !== 'Finalizada' && (
        <form onSubmit={handleCrear} className={styles.form}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className={styles.fileLabel}>
              Descripción / Reporte de avance (opcional si adjuntas archivos)
            </label>
            <textarea
              rows={4}
              placeholder="Describe avances, problemas, incidentes o novedades..."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              style={{
                width: '100%',
                minHeight: 100,
                maxHeight: 220,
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
          <div className={styles.fileInputWrap}>
            <label className={styles.fileLabel}>
              Adjuntar archivos (hasta 20 fotos, o video, PDF, Word)
            </label>
            <input
              type="file"
              multiple
              accept="image/*,video/*,.pdf,.doc,.docx"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length > 0 && (
              <>
                <span className={styles.meta}>{files.length} archivo(s) seleccionado(s)</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
                  {files.map((f, idx) => {
                    if (!f.type.startsWith('image/')) return null;
                    const localUrl = URL.createObjectURL(f);
                    return (
                      <button
                        key={`${f.name}-${idx}`}
                        type="button"
                        onClick={() => setPreviewImg({ url: localUrl, title: f.name })}
                        style={{
                          padding: 0,
                          border: '1px solid var(--color-border)',
                          borderRadius: 8,
                          overflow: 'hidden',
                          cursor: 'pointer',
                          background: 'var(--color-surface)',
                        }}
                        title={`Ampliar ${f.name}`}
                      >
                        <img
                          src={localUrl}
                          alt={f.name}
                          style={{ width: 96, height: 96, objectFit: 'cover', display: 'block' }}
                        />
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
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
              <div className={styles.itemContent}>
                <div className={styles.top}>
                  <Badge variant="info" size="sm">
                    {ev.archivos?.length ?? 0} archivo(s)
                  </Badge>
                  <span className={styles.meta}>
                    Por {ev.tecnico?.nombre} {ev.tecnico?.apellido} •{' '}
                    {new Date(ev.createdAt).toLocaleString()}
                  </span>
                </div>

                {editingId === ev.id ? (
                  <div className={styles.editRow}>
                    <input
                      className={styles.editInput}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                    />
                    <Button size="sm" variant="primary" onClick={() => handleGuardarEdicion(ev.id)}>
                      Guardar
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  (ev.descripcion || ev.comentario) && (
                    <p className={styles.comment}>{ev.descripcion || ev.comentario}</p>
                  )
                )}

                {ev.archivos && ev.archivos.length > 0 && (
                  <div className={styles.filesGrid}>
                    {ev.archivos.map((a) => {
                      const esImagen = a.tipo_mime?.startsWith('image/');
                      if (esImagen) {
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() =>
                              setPreviewImg({ url: a.ruta_url, title: a.nombre_original })
                            }
                            className={styles.fileChip}
                            style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start' }}
                            title={`Ver ${a.nombre_original} en grande`}
                          >
                            <img
                              src={a.ruta_url}
                              alt={a.nombre_original}
                              style={{
                                width: 110,
                                height: 110,
                                objectFit: 'cover',
                                borderRadius: 6,
                              }}
                            />
                            <span style={{ fontSize: '0.75rem' }}>{a.nombre_original}</span>
                          </button>
                        );
                      }
                      return (
                        <a
                          key={a.id}
                          href={a.ruta_url}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.fileChip}
                        >
                          <span>{a.nombre_original}</span>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>

              {tareaEstado !== 'Finalizada' && (
                <div className={styles.actions}>
                  {esTecnicoLider && editingId !== ev.id && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingId(ev.id);
                        setEditDesc(ev.descripcion || ev.comentario || '');
                      }}
                    >
                      Editar
                    </Button>
                  )}
                  {(esTecnicoLider || esGestor) && (
                    <Button variant="danger" size="sm" onClick={() => handleEliminar(ev.id)}>
                      Eliminar
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={!!previewImg}
        onClose={() => setPreviewImg(null)}
        title={previewImg?.title || 'Vista previa de evidencia'}
        maxWidth="lg"
      >
        {previewImg && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
            <img
              src={previewImg.url}
              alt={previewImg.title}
              style={{
                maxWidth: '100%',
                maxHeight: '72vh',
                borderRadius: 'var(--radius-lg)',
                objectFit: 'contain',
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
