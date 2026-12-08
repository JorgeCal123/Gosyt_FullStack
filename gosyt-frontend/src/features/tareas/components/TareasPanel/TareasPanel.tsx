import React, { useState, useEffect, useCallback } from 'react';
import styles from './TareasPanel.module.css';
import { tareasService } from '../../services/tareas.service';
import { usuariosService } from '../../../usuarios/services/usuarios.service';
import type { CreateTareaDTO, EstadoTarea, PrioridadTarea, Tarea } from '../../types';
import type { Usuario } from '../../../usuarios/types';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Table, type Column } from '../../../../components/Table/Table';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Input/Input';
import { Badge } from '../../../../components/Badge/Badge';
import { Alert } from '../../../../components/Alert/Alert';
import { Modal } from '../../../../components/Modal/Modal';
import { EvidenciasSection } from '../../../evidencias/components/EvidenciasSection';
import { InsumosSection } from '../../../insumos/components/InsumosSection';
import { ComentariosSection } from '../../../comentarios/components/ComentariosSection';
import { EyeIcon, RefreshIcon } from '../../../../components/Icons';

interface TareasPanelProps {
  user: Usuario;
  readOnly?: boolean;
}

export const TareasPanel: React.FC<TareasPanelProps> = ({ user, readOnly = false }) => {
  const esGestor = user.rol === 'admin_empresa' || user.rol === 'coordinador';

  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [tecnicos, setTecnicos] = useState<Usuario[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [soloRetrasadas, setSoloRetrasadas] = useState(false);
  const [soloLider, setSoloLider] = useState(false);
  const [busquedaTitulo, setBusquedaTitulo] = useState('');
  const [filtroLiderId, setFiltroLiderId] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal crear tarea (prioridad Baja por defecto, cliente/teléfono/descripción/fecha_limite obligatorios)
  const [createOpen, setCreateOpen] = useState(false);
  const [nuevaTarea, setNuevaTarea] = useState<CreateTareaDTO>({
    titulo: '',
    descripcion: '',
    cliente: '',
    telefono: '',
    prioridad: 'Baja',
    fecha_limite: '',
    ubicacion: '',
  });

  // Modal asignar técnicos
  const [assignTarea, setAssignTarea] = useState<Tarea | null>(null);
  const [selectedTecnicos, setSelectedTecnicos] = useState<string[]>([]);
  const [liderId, setLiderId] = useState<string>('');

  // Modal detalle operativo
  const [detalleTarea, setDetalleTarea] = useState<Tarea | null>(null);
  const [detalleTab, setDetalleTab] = useState<'evidencias' | 'insumos' | 'comentarios'>('evidencias');
  const [motivoPausa, setMotivoPausa] = useState('');
  const [duracionPausa, setDuracionPausa] = useState('');
  const [pausaIndefinida, setPausaIndefinida] = useState(false);
  const [fechaReanudacion, setFechaReanudacion] = useState('');
  const [motivoDevolucion, setMotivoDevolucion] = useState('');

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const lista = await tareasService.listar({
        ...(filtroEstado ? { estado: filtroEstado } : {}),
        ...(soloRetrasadas ? { retrasada: true } : {}),
      });
      setTareas(lista);

      if (esGestor) {
        const tecs = await usuariosService.listar({ rol: 'tecnico', estado: 'Activo' });
        setTecnicos(tecs);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar las tareas'));
    } finally {
      setLoading(false);
    }
  }, [filtroEstado, soloRetrasadas, esGestor]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const refrescarDetalle = async (id: string) => {
    try {
      const actualizada = await tareasService.obtenerPorId(id);
      setDetalleTarea(actualizada);
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al refrescar tarea'));
    }
  };

  const handleCrearTarea = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await tareasService.crear(nuevaTarea);
      setCreateOpen(false);
      setNuevaTarea({
        titulo: '',
        descripcion: '',
        cliente: '',
        telefono: '',
        prioridad: 'Baja',
        fecha_limite: '',
        ubicacion: '',
      });
      setSuccessMsg('Tarea creada en estado Pendiente.');
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al crear tarea'));
    }
  };

  const abrirModalAsignar = (tarea: Tarea) => {
    const asignados = (tarea.asignaciones ?? []).map((a) => a.tecnico_id);
    const lider = (tarea.asignaciones ?? []).find((a) => a.es_lider)?.tecnico_id ?? '';
    setSelectedTecnicos(asignados);
    setLiderId(lider);
    setAssignTarea(tarea);
  };

  const handleGuardarAsignaciones = async () => {
    if (!assignTarea) return;
    setErrorMsg(null);
    try {
      await tareasService.asignarTecnicos(assignTarea.id, {
        asignaciones: selectedTecnicos.map((id) => ({
          tecnico_id: id,
          es_lider: id === liderId,
        })),
      });
      setAssignTarea(null);
      setSuccessMsg('Asignaciones actualizadas.');
      await cargar();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al asignar técnicos'));
    }
  };

  const handleTransicion = async (
    tareaId: string,
    accion: 'pausar' | 'reanudar' | 'completar' | 'devolver' | 'finalizar'
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (accion === 'pausar') {
        await tareasService.pausar(tareaId, {
          motivo: motivoPausa,
          duracion_pausa: duracionPausa,
          pausa_indefinida: pausaIndefinida,
          fecha_reanudacion_estimada: pausaIndefinida ? undefined : fechaReanudacion,
        });
        setMotivoPausa('');
        setDuracionPausa('');
        setPausaIndefinida(false);
        setFechaReanudacion('');
      } else if (accion === 'reanudar') {
        await tareasService.reanudar(tareaId);
      } else if (accion === 'completar') {
        await tareasService.completar(tareaId);
      } else if (accion === 'devolver') {
        await tareasService.devolver(tareaId, motivoDevolucion);
        setMotivoDevolucion('');
      } else {
        await tareasService.finalizar(tareaId);
      }
      setSuccessMsg(`Acción "${accion}" aplicada correctamente.`);
      await refrescarDetalle(tareaId);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, `Error al ${accion} la tarea`));
    }
  };

  const getEstadoVariant = (estado: EstadoTarea) => {
    switch (estado) {
      case 'Pendiente':
        return 'warning';
      case 'En proceso':
        return 'info';
      case 'Pausada':
        return 'neutral';
      case 'Completada':
        return 'primary';
      case 'Finalizada':
        return 'success';
      default:
        return 'neutral';
    }
  };

  const esLiderEnDetalle = Boolean(
    detalleTarea?.asignaciones?.some((a) => a.tecnico_id === user.id && a.es_lider)
  );

  const columns: Column<Tarea>[] = [
    {
      header: 'Tarea / Cliente',
      accessor: (t) => (
        <div className={styles.colCell}>
          <strong>{t.titulo}</strong>
          <span className={styles.muted}>
            {t.cliente} • {t.telefono}
          </span>
        </div>
      ),
    },
    {
      header: 'Prioridad',
      accessor: (t) => (
        <Badge variant={t.prioridad === 'Urgente' || t.prioridad === 'Alta' ? 'danger' : 'neutral'}>
          {t.prioridad}
        </Badge>
      ),
    },
    {
      header: 'Estado',
      accessor: (t) => (
        <div className={styles.badgesRow}>
          <Badge variant={getEstadoVariant(t.estado)}>{t.estado}</Badge>
          {t.retrasada && <Badge variant="danger">Retrasada</Badge>}
        </div>
      ),
    },
    {
      header: 'Fecha Límite',
      accessor: (t) => (
        <span className={styles.muted}>
          {t.fecha_limite ? new Date(t.fecha_limite).toLocaleDateString() : 'Sin fecha'}
        </span>
      ),
    },
    {
      header: 'Equipo',
      accessor: (t) => (
        <span className={styles.muted}>
          {(t.asignaciones?.length ?? 0) > 0
            ? `${t.asignaciones?.length} técnico(s)`
            : 'Sin asignar'}
        </span>
      ),
    },
    {
      header: 'Acciones',
      accessor: (t) => (
        <div className={styles.rowActions}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDetalleTarea(t)}
            leftIcon={<EyeIcon size={14} />}
          >
            Abrir
          </Button>
          {esGestor && !readOnly && t.estado !== 'Finalizada' && (
            <Button variant="secondary" size="sm" onClick={() => abrirModalAsignar(t)}>
              Asignar
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            {esGestor ? 'Gestión Operativa de Tareas' : 'Mis Tareas Asignadas'}
          </h2>
          <p className={styles.subtitle}>
            Ciclo de vida: Pendiente → En proceso → Pausada → Completada → Finalizada.
          </p>
        </div>

        <div className={styles.headerActions}>
          {esGestor && !readOnly && (
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              + Nueva Tarea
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

      <div className={styles.filterBar}>
        {esGestor && (
          <input
            type="text"
            className={styles.select}
            placeholder="Buscar por nombre de tarea..."
            value={busquedaTitulo}
            onChange={(e) => setBusquedaTitulo(e.target.value)}
            style={{ minWidth: 220 }}
          />
        )}

        <select
          className={styles.select}
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
        >
          <option value="">Todos los estados</option>
          <option value="Pendiente">Pendiente</option>
          <option value="En proceso">En proceso</option>
          <option value="Pausada">Pausada</option>
          <option value="Completada">Completada</option>
          <option value="Finalizada">Finalizada</option>
        </select>

        {esGestor && (
          <select
            className={styles.select}
            value={filtroLiderId}
            onChange={(e) => setFiltroLiderId(e.target.value)}
          >
            <option value="">Todos los técnicos líderes</option>
            {tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre} {t.apellido}
              </option>
            ))}
          </select>
        )}

        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={soloRetrasadas}
            onChange={(e) => setSoloRetrasadas(e.target.checked)}
          />
          <span>Solo tareas retrasadas</span>
        </label>

        {user.rol === 'tecnico' && (
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={soloLider}
              onChange={(e) => setSoloLider(e.target.checked)}
            />
            <span>Solo donde soy Técnico Líder</span>
          </label>
        )}
      </div>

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

      <Table
        columns={columns}
        data={tareas.filter((t) => {
          if (
            esGestor &&
            busquedaTitulo.trim() &&
            !t.titulo.toLowerCase().includes(busquedaTitulo.trim().toLowerCase())
          ) {
            return false;
          }
          if (
            esGestor &&
            filtroLiderId &&
            !t.asignaciones?.some((a) => a.tecnico_id === filtroLiderId && a.es_lider)
          ) {
            return false;
          }
          if (
            soloLider &&
            user.rol === 'tecnico' &&
            !t.asignaciones?.some((a) => a.tecnico_id === user.id && a.es_lider)
          ) {
            return false;
          }
          return true;
        })}
        keyExtractor={(t) => t.id}
        loading={loading}
        emptyMessage="No hay tareas registradas con los filtros seleccionados."
      />

      {/* MODAL CREAR TAREA */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Crear Nueva Tarea"
        maxWidth="md"
      >
        <form onSubmit={handleCrearTarea} className={styles.modalForm}>
          <Input
            label="Nombre / Título"
            value={nuevaTarea.titulo}
            onChange={(e) => setNuevaTarea({ ...nuevaTarea, titulo: e.target.value })}
            required
          />
          <div className={styles.fieldGroup}>
            <label className={styles.label}>Descripción *</label>
            <textarea
              rows={5}
              placeholder="Describe detalladamente el trabajo o tarea a realizar..."
              value={nuevaTarea.descripcion}
              onChange={(e) => setNuevaTarea({ ...nuevaTarea, descripcion: e.target.value })}
              required
              style={{
                width: '100%',
                minHeight: 120,
                maxHeight: 240,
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
          <div className={styles.grid2}>
            <Input
              label="Cliente relacionado"
              value={nuevaTarea.cliente}
              onChange={(e) => setNuevaTarea({ ...nuevaTarea, cliente: e.target.value })}
              required
            />
            <Input
              label="Teléfono de contacto"
              value={nuevaTarea.telefono}
              onChange={(e) => setNuevaTarea({ ...nuevaTarea, telefono: e.target.value })}
              required
            />
          </div>
          <div className={styles.grid2}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Prioridad (Baja por defecto)</label>
              <select
                className={styles.select}
                value={nuevaTarea.prioridad}
                onChange={(e) =>
                  setNuevaTarea({ ...nuevaTarea, prioridad: e.target.value as PrioridadTarea })
                }
              >
                <option value="Baja">Baja</option>
                <option value="Media">Media</option>
                <option value="Alta">Alta</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>
            <Input
              label="Fecha límite"
              type="datetime-local"
              value={nuevaTarea.fecha_limite}
              onChange={(e) => setNuevaTarea({ ...nuevaTarea, fecha_limite: e.target.value })}
              required
            />
          </div>
          <Input
            label="Dirección / Ubicación"
            value={nuevaTarea.ubicacion}
            onChange={(e) => setNuevaTarea({ ...nuevaTarea, ubicacion: e.target.value })}
          />
          <div className={styles.modalActions}>
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Crear Tarea
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL ASIGNAR TÉCNICOS */}
      <Modal
        isOpen={!!assignTarea}
        onClose={() => setAssignTarea(null)}
        title={`Asignar Equipo: ${assignTarea?.titulo ?? ''}`}
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignTarea(null)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleGuardarAsignaciones}>
              Guardar Asignaciones
            </Button>
          </>
        }
      >
        {tecnicos.length === 0 ? (
          <p className={styles.muted}>No hay técnicos activos registrados en tu empresa.</p>
        ) : (
          <div className={styles.assignList}>
            {tecnicos.map((tec) => {
              const checked = selectedTecnicos.includes(tec.id);
              return (
                <div key={tec.id} className={styles.assignRow}>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedTecnicos((prev) => [...prev, tec.id]);
                          if (!liderId) setLiderId(tec.id);
                        } else {
                          setSelectedTecnicos((prev) => prev.filter((id) => id !== tec.id));
                          if (liderId === tec.id) setLiderId('');
                        }
                      }}
                    />
                    <span>
                      {tec.nombre} {tec.apellido} ({tec.correo})
                    </span>
                  </label>
                  {checked && (
                    <label className={styles.checkboxLabel}>
                      <input
                        type="radio"
                        name="tecnico_lider"
                        checked={liderId === tec.id}
                        onChange={() => setLiderId(tec.id)}
                      />
                      <span>Líder</span>
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* MODAL DETALLE OPERATIVO */}
      <Modal
        isOpen={!!detalleTarea}
        onClose={() => setDetalleTarea(null)}
        title={detalleTarea?.titulo ?? 'Detalle de Tarea'}
        maxWidth="xl"
      >
        {detalleTarea && (
          <div className={styles.detailContent}>
            <div className={styles.detailHeader}>
              <div className={styles.badgesRow}>
                <Badge variant={getEstadoVariant(detalleTarea.estado)}>
                  Estado: {detalleTarea.estado}
                </Badge>
                {detalleTarea.retrasada && <Badge variant="danger">Retrasada</Badge>}
                {esLiderEnDetalle && <Badge variant="primary">Eres Técnico Líder</Badge>}
              </div>
              <p
                style={{
                  fontSize: '0.95rem',
                  color: 'var(--color-text-main)',
                  margin: '8px 0 4px',
                  lineHeight: 1.5,
                }}
              >
                <strong>Cliente:</strong> {detalleTarea.cliente} ({detalleTarea.telefono}) •{' '}
                <strong>Dirección:</strong> {detalleTarea.ubicacion || 'N/A'}
              </p>
              <p
                style={{
                  fontSize: '0.98rem',
                  color: 'var(--color-text-main)',
                  margin: '6px 0 0',
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {detalleTarea.descripcion}
              </p>
              {detalleTarea.motivo_pausa && (
                <Alert variant="warning">
                  <strong>Pausada ({detalleTarea.duracion_pausa || 'N/A'}):</strong>{' '}
                  {detalleTarea.motivo_pausa} •{' '}
                  {detalleTarea.pausa_indefinida
                    ? 'Pausa indefinida'
                    : `Reanudación estimada: ${
                        detalleTarea.fecha_reanudacion_estimada
                          ? new Date(detalleTarea.fecha_reanudacion_estimada).toLocaleString()
                          : 'N/A'
                      }`}
                </Alert>
              )}
            </div>

            {/* Controles de transición de ciclo de vida */}
            {!readOnly && (
              <div className={styles.stateControls}>
              {esLiderEnDetalle && detalleTarea.estado === 'En proceso' && (
                <div className={styles.pauseBox}>
                  <input
                    className={styles.pauseInput}
                    placeholder="Motivo obligatorio..."
                    value={motivoPausa}
                    onChange={(e) => setMotivoPausa(e.target.value)}
                  />
                  <input
                    className={styles.pauseInput}
                    placeholder="Duración (ej. 2 horas, 1 día)..."
                    value={duracionPausa}
                    onChange={(e) => setDuracionPausa(e.target.value)}
                  />
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={pausaIndefinida}
                      onChange={(e) => setPausaIndefinida(e.target.checked)}
                    />
                    <span>Indefinida</span>
                  </label>
                  {!pausaIndefinida && (
                    <input
                      type="datetime-local"
                      className={styles.select}
                      value={fechaReanudacion}
                      onChange={(e) => setFechaReanudacion(e.target.value)}
                    />
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleTransicion(detalleTarea.id, 'pausar')}
                  >
                    Pausar
                  </Button>
                </div>
              )}

              {(esLiderEnDetalle || esGestor) && detalleTarea.estado === 'Pausada' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleTransicion(detalleTarea.id, 'reanudar')}
                >
                  Reanudar Tarea
                </Button>
              )}

              {esLiderEnDetalle &&
                (detalleTarea.estado === 'En proceso' || detalleTarea.estado === 'Pausada') && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleTransicion(detalleTarea.id, 'completar')}
                  >
                    Marcar Completada
                  </Button>
                )}

              {esGestor && detalleTarea.estado === 'Completada' && (
                <div className={styles.pauseBox}>
                  <input
                    className={styles.pauseInput}
                    placeholder="Observación si falta algo (opcional)..."
                    value={motivoDevolucion}
                    onChange={(e) => setMotivoDevolucion(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleTransicion(detalleTarea.id, 'devolver')}
                  >
                    Devolver a En proceso
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleTransicion(detalleTarea.id, 'finalizar')}
                  >
                    Finalizar Definitivamente
                  </Button>
                </div>
              )}
              </div>
            )}

            <div className={styles.detailTabs}>
              <button
                type="button"
                className={`${styles.detailTab} ${detalleTab === 'evidencias' ? styles.activeDetailTab : ''}`}
                onClick={() => setDetalleTab('evidencias')}
              >
                Evidencias
              </button>
              <button
                type="button"
                className={`${styles.detailTab} ${detalleTab === 'insumos' ? styles.activeDetailTab : ''}`}
                onClick={() => setDetalleTab('insumos')}
              >
                Insumos
              </button>
              <button
                type="button"
                className={`${styles.detailTab} ${detalleTab === 'comentarios' ? styles.activeDetailTab : ''}`}
                onClick={() => setDetalleTab('comentarios')}
              >
                Comentarios
              </button>
            </div>

            {detalleTab === 'evidencias' && (
              <EvidenciasSection
                tareaId={detalleTarea.id}
                tareaEstado={detalleTarea.estado}
                esTecnicoLider={esLiderEnDetalle}
                esGestor={esGestor}
                onEstadoActualizado={() => refrescarDetalle(detalleTarea.id)}
              />
            )}

            {detalleTab === 'insumos' && (
              <InsumosSection
                tareaId={detalleTarea.id}
                tareaEstado={detalleTarea.estado}
                esTecnicoLider={esLiderEnDetalle}
                esGestor={esGestor}
              />
            )}

            {detalleTab === 'comentarios' && (
              <ComentariosSection
                tareaId={detalleTarea.id}
                tareaEstado={detalleTarea.estado}
                userId={user.id}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
