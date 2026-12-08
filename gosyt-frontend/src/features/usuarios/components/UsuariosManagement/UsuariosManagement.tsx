import React, { useState, useEffect, useCallback } from 'react';
import styles from './UsuariosManagement.module.css';
import { usuariosService } from '../../services/usuarios.service';
import { UserAvatarPreview } from '../UserAvatarPreview/UserAvatarPreview';
import type {
  BorradorImportacion,
  CreateUsuarioDTO,
  FilaImportacionInput,
  FilaValidadaDTO,
  ResumenCuposEmpresa,
  RolEmpleado,
  Usuario,
} from '../../types';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Card } from '../../../../components/Card/Card';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Input/Input';
import { Badge } from '../../../../components/Badge/Badge';
import { Alert } from '../../../../components/Alert/Alert';
import { Table, type Column } from '../../../../components/Table/Table';
import { KeyIcon, RefreshIcon, UsersIcon, XIcon } from '../../../../components/Icons';

type SubTab = 'lista' | 'manual' | 'masivo' | 'borradores';

interface FilaEditable extends FilaValidadaDTO {
  seleccionado: boolean;
}

interface UsuariosManagementProps {
  readOnly?: boolean;
}

export const UsuariosManagement: React.FC<UsuariosManagementProps> = ({ readOnly = false }) => {
  const [subTab, setSubTab] = useState<SubTab>('lista');
  const [cupos, setCupos] = useState<ResumenCuposEmpresa | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [borradores, setBorradores] = useState<BorradorImportacion[]>([]);
  const [filtroRol, setFiltroRol] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [selectedInactivos, setSelectedInactivos] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [devTokens, setDevTokens] = useState<Array<{ correo: string; token_activacion: string }>>([]);

  // Registro manual (7 campos)
  const [manualForm, setManualForm] = useState<CreateUsuarioDTO>({
    nombre: '',
    apellido: '',
    tipo_documento: 'CC',
    cedula: '',
    correo: '',
    telefono: '',
    rol: 'tecnico',
  });

  // Carga masiva Excel
  const [loteId, setLoteId] = useState<string | undefined>(undefined);
  const [filasExcel, setFilasExcel] = useState<FilaEditable[]>([]);
  const [archivoNombre, setArchivoNombre] = useState<string>('');

  const cargarTodo = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [cuposData, usuariosData, borradoresData] = await Promise.all([
        usuariosService.obtenerCupos(),
        usuariosService.listar({
          ...(filtroRol ? { rol: filtroRol } : {}),
          ...(filtroEstado ? { estado: filtroEstado } : {}),
        }),
        usuariosService.listarBorradores(),
      ]);
      setCupos(cuposData);
      setUsuarios(usuariosData);
      setBorradores(borradoresData);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al cargar la gestión de usuarios'));
    } finally {
      setLoading(false);
    }
  }, [filtroRol, filtroEstado]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  // ---- Proceso 1: Registro Manual ----
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevTokens([]);
    setLoading(true);
    try {
      const res = await usuariosService.crearManual(manualForm);
      setSuccessMsg(res.message);
      if (res.token_activacion) {
        setDevTokens([{ correo: manualForm.correo, token_activacion: res.token_activacion }]);
      }
      setManualForm({
        nombre: '',
        apellido: '',
        tipo_documento: 'CC',
        cedula: '',
        correo: '',
        telefono: '',
        rol: 'tecnico',
      });
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo registrar el usuario'));
    } finally {
      setLoading(false);
    }
  };

  // ---- Ciclo de vida ----
  const handleReenviar = async (usuario: Usuario) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevTokens([]);
    try {
      const res = await usuariosService.reenviarActivacion(usuario.id);
      setSuccessMsg(`${res.message} (${usuario.correo})`);
      if (res.token_activacion) {
        setDevTokens([{ correo: usuario.correo, token_activacion: res.token_activacion }]);
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al reenviar el enlace'));
    }
  };

  const handleCambiarEstado = async (usuario: Usuario) => {
    const nuevoEstado = usuario.estado_habilitacion === 'Activo' ? 'Inactivo' : 'Activo';
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevTokens([]);
    try {
      const res = await usuariosService.cambiarEstado(usuario.id, nuevoEstado);
      setSuccessMsg(res.message);
      if (res.token_activacion) {
        setDevTokens([{ correo: usuario.correo, token_activacion: res.token_activacion }]);
      }
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo cambiar el estado'));
    }
  };

  const handleCambiarRol = async (usuario: Usuario, nuevoRol: RolEmpleado) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await usuariosService.cambiarRol(usuario.id, nuevoRol);
      setSuccessMsg(`Rol de ${usuario.nombre} actualizado a ${nuevoRol}.`);
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo cambiar el rol'));
    }
  };

  const handleHabilitarMasivo = async () => {
    if (selectedInactivos.length === 0) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevTokens([]);
    try {
      const res = await usuariosService.habilitarMasivo(selectedInactivos);
      setSuccessMsg(res.message);
      if (res.tokens_activacion?.length) {
        setDevTokens(res.tokens_activacion);
      }
      setSelectedInactivos([]);
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error en la habilitación masiva'));
    }
  };

  // ---- Proceso 2: Excel ----
  const handleDescargarPlantilla = async () => {
    setErrorMsg(null);
    try {
      const blob = await usuariosService.descargarPlantilla();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantilla_usuarios_gosyt.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al descargar plantilla'));
    }
  };

  const handleSubirExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      setArchivoNombre(file.name);
      const res = await usuariosService.validarExcel(file);
      setLoteId(res.lote_id);
      setCupos(res.cupos);
      setFilasExcel(
        res.filas.map((f) => ({
          ...f,
          seleccionado: f.seleccionado_sugerido,
        }))
      );
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al validar el archivo Excel'));
    } finally {
      setLoading(false);
    }
  };

  const handleEditarCeldaExcel = (index: number, field: keyof FilaEditable, value: string | boolean) => {
    setFilasExcel((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRevalidarExcel = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const payload: FilaImportacionInput[] = filasExcel.map((f) => ({
        fila_origen: f.fila_origen,
        nombres: f.nombres,
        apellidos: f.apellidos,
        tipo_documento: f.tipo_documento,
        documento: f.documento,
        correo: f.correo,
        telefono: f.telefono,
        rol: f.rol,
      }));
      const res = await usuariosService.revalidarFilas(payload);
      setCupos(res.cupos);
      setFilasExcel(
        res.filas.map((f, idx) => ({
          ...f,
          seleccionado:
            f.errores.length === 0 ? filasExcel[idx]?.seleccionado ?? f.seleccionado_sugerido : false,
        }))
      );
      setSuccessMsg('Filas revalidadas correctamente.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al revalidar las filas'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmarLote = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevTokens([]);
    setLoading(true);
    try {
      const res = await usuariosService.confirmarLote(filasExcel, loteId);
      setSuccessMsg(
        `Lote confirmado: ${res.habilitados_pendientes} habilitados, ${res.guardados_inactivos} guardados como inactivos, ${res.borradores_con_error} enviados a borradores.`
      );
      if (res.tokens_activacion?.length) {
        setDevTokens(res.tokens_activacion);
      }
      setFilasExcel([]);
      setArchivoNombre('');
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al confirmar la importación'));
    } finally {
      setLoading(false);
    }
  };

  // ---- Borradores ----
  const handleEditarBorrador = async (b: BorradorImportacion) => {
    setErrorMsg(null);
    try {
      const res = await usuariosService.editarBorrador(b.id, {
        nombres: b.nombres,
        apellidos: b.apellidos,
        tipo_documento: b.tipo_documento,
        documento: b.documento,
        correo: b.correo,
        telefono: b.telefono,
        rol: b.rol,
      });
      setBorradores((prev) => prev.map((x) => (x.id === b.id ? res.borrador : x)));
      setSuccessMsg(
        res.listo_para_promover
          ? 'Borrador corregido y listo para promover.'
          : 'Borrador actualizado, aún presenta errores.'
      );
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo actualizar el borrador'));
    }
  };

  const handlePromoverBorrador = async (borradorId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevTokens([]);
    try {
      const res = await usuariosService.promoverBorrador(borradorId);
      setSuccessMsg(`Borrador promovido (${res.estado_asignado}).`);
      if (res.token_activacion) {
        setDevTokens([{ correo: res.usuario.correo, token_activacion: res.token_activacion }]);
      }
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo promover el borrador'));
    }
  };

  const handleEliminarBorrador = async (borradorId: string) => {
    try {
      await usuariosService.eliminarBorrador(borradorId);
      await cargarTodo();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo eliminar el borrador'));
    }
  };

  // Contadores en tiempo real de selección Excel
  const selCoord = filasExcel.filter((f) => f.seleccionado && f.rol === 'coordinador').length;
  const selTec = filasExcel.filter((f) => f.seleccionado && f.rol === 'tecnico').length;

  const columns: Column<Usuario>[] = [
    {
      header: 'Sel.',
      width: '40px',
      accessor: (u) =>
        u.estado_habilitacion === 'Inactivo' && u.rol !== 'admin_empresa' ? (
          <input
            type="checkbox"
            checked={selectedInactivos.includes(u.id)}
            onChange={(e) => {
              setSelectedInactivos((prev) =>
                e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
              );
            }}
          />
        ) : null,
    },
    {
      header: 'Empleado',
      accessor: (u) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <UserAvatarPreview usuario={u} />
          <div className={styles.cellCol}>
            <strong>
              {u.nombre} {u.apellido}
            </strong>
            <span className={styles.muted}>
              {u.tipo_documento ? `${u.tipo_documento} ` : ''}
              {u.cedula || 'Sin documento'}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'Contacto',
      accessor: (u) => (
        <div className={styles.cellCol}>
          <span>{u.correo}</span>
          <span className={styles.muted}>{u.telefono}</span>
        </div>
      ),
    },
    {
      header: 'Rol',
      accessor: (u) =>
        u.rol === 'admin_empresa' ? (
          <Badge variant="primary">admin_empresa</Badge>
        ) : (
          <select
            className={styles.inlineSelect}
            value={u.rol}
            onChange={(e) => handleCambiarRol(u, e.target.value as RolEmpleado)}
          >
            <option value="coordinador">coordinador</option>
            <option value="tecnico">tecnico</option>
          </select>
        ),
    },
    {
      header: 'Estado',
      accessor: (u) => (
        <div className={styles.badgesCol}>
          <Badge variant={u.estado_habilitacion === 'Activo' ? 'success' : 'danger'}>
            {u.estado_habilitacion}
          </Badge>
          <Badge variant={u.estado_credenciales === 'CONTRASEÑA_CREADA' ? 'info' : 'warning'} size="sm">
            {u.estado_credenciales === 'PENDIENTE_CREACION' ? 'Pendiente activación' : 'Verificado'}
          </Badge>
        </div>
      ),
    },
    {
      header: 'Acciones',
      accessor: (u) =>
        readOnly ? (
          <span className={styles.muted}>Solo lectura</span>
        ) : u.rol === 'admin_empresa' ? (
          <span className={styles.muted}>Administrador único</span>
        ) : (
          <div className={styles.rowActions}>
            {u.estado_habilitacion === 'Activo' &&
              u.estado_credenciales === 'PENDIENTE_CREACION' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleReenviar(u)}
                  leftIcon={<KeyIcon size={14} />}
                >
                  Reenviar
                </Button>
              )}
            <Button
              variant={u.estado_habilitacion === 'Activo' ? 'danger' : 'primary'}
              size="sm"
              onClick={() => handleCambiarEstado(u)}
            >
              {u.estado_habilitacion === 'Activo' ? 'Inactivar' : 'Activar'}
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div className={styles.container}>
      {/* Banner de Cupos del Plan */}
      {cupos && (
        <div className={styles.cuposBar}>
          <div className={styles.cupoInfo}>
            <UsersIcon size={20} />
            <div>
              <span className={styles.cupoPlan}>Plan activo: {cupos.plan}</span>
              <p className={styles.cupoHint}>
                Consumen cupo los empleados Activos y Pendientes de activación. Los Inactivos y
                borradores no consumen cupo.
              </p>
            </div>
          </div>
          <div className={styles.cuposPills}>
            <Badge variant={cupos.disponibles.coordinador > 0 ? 'primary' : 'warning'}>
              Coordinadores: {cupos.usados.coordinador} / {cupos.limites.coordinador} (disp:{' '}
              {cupos.disponibles.coordinador})
            </Badge>
            <Badge variant={cupos.disponibles.tecnico > 0 ? 'success' : 'warning'}>
              Técnicos: {cupos.usados.tecnico} / {cupos.limites.tecnico} (disp:{' '}
              {cupos.disponibles.tecnico})
            </Badge>
          </div>
        </div>
      )}

      {/* Sub-navegación del módulo Usuarios */}
      <div className={styles.subTabs}>
        <button
          type="button"
          className={`${styles.subTab} ${subTab === 'lista' ? styles.activeSubTab : ''}`}
          onClick={() => setSubTab('lista')}
        >
          Empleados ({usuarios.length})
        </button>
        {!readOnly && (
          <>
            <button
              type="button"
              className={`${styles.subTab} ${subTab === 'manual' ? styles.activeSubTab : ''}`}
              onClick={() => setSubTab('manual')}
            >
              Registrar Usuario (Manual)
            </button>
            <button
              type="button"
              className={`${styles.subTab} ${subTab === 'masivo' ? styles.activeSubTab : ''}`}
              onClick={() => setSubTab('masivo')}
            >
              Carga Masiva (Excel)
            </button>
          </>
        )}
        <button
          type="button"
          className={`${styles.subTab} ${subTab === 'borradores' ? styles.activeSubTab : ''}`}
          onClick={() => setSubTab('borradores')}
        >
          Borradores de Importación ({borradores.length})
        </button>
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
      {devTokens.length > 0 && (
        <Alert variant="info" title="Enlace de Activación Enviado">
          <div className={styles.tokenList}>
            {devTokens.map((t, i) => (
              <div key={i} className={styles.tokenRow}>
                <span>
                  <strong>{t.correo}:</strong> <code>{t.token_activacion}</code>
                </span>
              </div>
            ))}
          </div>
        </Alert>
      )}

      {/* SUBTAB 1: LISTA */}
      {subTab === 'lista' && (
        <div className={styles.section}>
          <div className={styles.toolbar}>
            <div className={styles.filters}>
              <select
                className={styles.select}
                value={filtroRol}
                onChange={(e) => setFiltroRol(e.target.value)}
              >
                <option value="">Todos los roles</option>
                <option value="coordinador">Coordinadores</option>
                <option value="tecnico">Técnicos</option>
              </select>
              <select
                className={styles.select}
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="Activo">Activos (incluye Pendientes)</option>
                <option value="Inactivo">Inactivos (fuera de cupo)</option>
              </select>
            </div>
            <div className={styles.toolbarRight}>
              {selectedInactivos.length > 0 && (
                <Button variant="primary" size="sm" onClick={handleHabilitarMasivo}>
                  Habilitar seleccionados ({selectedInactivos.length})
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={cargarTodo}
                loading={loading}
                leftIcon={<RefreshIcon size={16} />}
              >
                Actualizar
              </Button>
            </div>
          </div>

          <Table
            columns={columns}
            data={usuarios}
            keyExtractor={(u) => u.id}
            loading={loading}
            emptyMessage="No hay empleados registrados con estos filtros."
          />
        </div>
      )}

      {/* SUBTAB 2: REGISTRO MANUAL */}
      {subTab === 'manual' && (
        <Card
          title="Registrar Empleado (Coordinador o Técnico)"
          subtitle="La empresa se asigna automáticamente desde tu sesión. El empleado definirá su propia contraseña mediante enlace de activación."
        >
          <form onSubmit={handleManualSubmit} className={styles.manualForm}>
            <div className={styles.grid2}>
              <Input
                label="Nombres"
                value={manualForm.nombre}
                onChange={(e) => setManualForm({ ...manualForm, nombre: e.target.value })}
                required
              />
              <Input
                label="Apellidos"
                value={manualForm.apellido}
                onChange={(e) => setManualForm({ ...manualForm, apellido: e.target.value })}
                required
              />
              <div className={styles.fieldGroup}>
                <label className={styles.label}>Tipo de documento *</label>
                <select
                  className={styles.select}
                  value={manualForm.tipo_documento}
                  onChange={(e) => setManualForm({ ...manualForm, tipo_documento: e.target.value })}
                >
                  <option value="CC">Cédula de Ciudadanía (CC)</option>
                  <option value="CE">Cédula de Extranjería (CE)</option>
                  <option value="PPT">Permiso por Protección Temporal (PPT)</option>
                  <option value="PAS">Pasaporte</option>
                </select>
              </div>
              <Input
                label="Número de documento"
                value={manualForm.cedula}
                onChange={(e) => setManualForm({ ...manualForm, cedula: e.target.value })}
                required
              />
              <Input
                label="Correo electrónico"
                type="email"
                value={manualForm.correo}
                onChange={(e) => setManualForm({ ...manualForm, correo: e.target.value })}
                required
              />
              <Input
                label="Teléfono"
                value={manualForm.telefono}
                onChange={(e) => setManualForm({ ...manualForm, telefono: e.target.value })}
                required
              />
              <div className={styles.fieldGroup}>
                <label className={styles.label}>Rol *</label>
                <select
                  className={styles.select}
                  value={manualForm.rol}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, rol: e.target.value as RolEmpleado })
                  }
                >
                  <option value="coordinador">Coordinador</option>
                  <option value="tecnico">Técnico</option>
                </select>
              </div>
            </div>

            <div className={styles.formActions}>
              <Button type="submit" variant="primary" loading={loading}>
                Registrar Empleado y Enviar Activación
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* SUBTAB 3: CARGA MASIVA EXCEL */}
      {subTab === 'masivo' && (
        <Card
          title="Carga Masiva mediante Excel (.xlsx)"
          subtitle="Etapa 1: Descarga la plantilla → Etapa 2: Sube el archivo → Etapa 3: Revisa/edita en línea → Etapa 4: Confirma el lote."
        >
          <div className={styles.excelControls}>
            <Button variant="outline" onClick={handleDescargarPlantilla}>
              1. Descargar Plantilla (.xlsx)
            </Button>
            <label className={styles.uploadBtn}>
              <span>2. {archivoNombre ? `Archivo: ${archivoNombre}` : 'Seleccionar Archivo .xlsx'}</span>
              <input type="file" accept=".xlsx" onChange={handleSubirExcel} hidden />
            </label>
          </div>

          {filasExcel.length > 0 && (
            <div className={styles.excelReview}>
              <div className={styles.reviewHeader}>
                <div className={styles.reviewStats}>
                  <Badge variant="primary">
                    Seleccionados Coordinadores: {selCoord} (Disp: {cupos?.disponibles.coordinador ?? 0})
                  </Badge>
                  <Badge variant="success">
                    Seleccionados Técnicos: {selTec} (Disp: {cupos?.disponibles.tecnico ?? 0})
                  </Badge>
                </div>
                <div className={styles.reviewActions}>
                  <Button variant="secondary" size="sm" onClick={handleRevalidarExcel} loading={loading}>
                    Revalidar Tabla
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleConfirmarLote} loading={loading}>
                    Confirmar Importación
                  </Button>
                </div>
              </div>

              <div className={styles.excelTableWrap}>
                <table className={styles.excelTable}>
                  <thead>
                    <tr>
                      <th>Sel.</th>
                      <th>Nombres</th>
                      <th>Apellidos</th>
                      <th>Tipo Doc</th>
                      <th>Documento</th>
                      <th>Correo</th>
                      <th>Teléfono</th>
                      <th>Rol</th>
                      <th>Estado / Errores</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filasExcel.map((fila, idx) => (
                      <tr key={idx}>
                        <td>
                          <input
                            type="checkbox"
                            disabled={fila.errores.length > 0}
                            checked={fila.seleccionado}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'seleccionado', e.target.checked)}
                          />
                        </td>
                        <td>
                          <input
                            className={styles.cellInput}
                            value={fila.nombres}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'nombres', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className={styles.cellInput}
                            value={fila.apellidos}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'apellidos', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className={styles.cellInputSm}
                            value={fila.tipo_documento}
                            onChange={(e) =>
                              handleEditarCeldaExcel(idx, 'tipo_documento', e.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            className={styles.cellInput}
                            value={fila.documento}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'documento', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className={styles.cellInput}
                            value={fila.correo}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'correo', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className={styles.cellInput}
                            value={fila.telefono}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'telefono', e.target.value)}
                          />
                        </td>
                        <td>
                          <select
                            className={styles.cellInput}
                            value={fila.rol}
                            onChange={(e) => handleEditarCeldaExcel(idx, 'rol', e.target.value)}
                          >
                            <option value="coordinador">coordinador</option>
                            <option value="tecnico">tecnico</option>
                          </select>
                        </td>
                        <td>
                          {fila.errores.length > 0 ? (
                            <Badge variant="danger" size="sm">
                              {fila.errores.join(' • ')}
                            </Badge>
                          ) : fila.seleccionado ? (
                            <Badge variant="success" size="sm">
                              Seleccionado (ocupará cupo)
                            </Badge>
                          ) : (
                            <Badge variant="warning" size="sm">
                              Sin seleccionar (quedará Inactivo)
                            </Badge>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={styles.removeBtn}
                            onClick={() =>
                              setFilasExcel((prev) => prev.filter((_, i) => i !== idx))
                            }
                            title="Descartar fila"
                          >
                            <XIcon size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* SUBTAB 4: BORRADORES */}
      {subTab === 'borradores' && (
        <Card
          title="Borradores de Importación"
          subtitle="Registros con errores guardados temporalmente. Edítalos, guarda los cambios y promuévelos a la tabla definitiva de usuarios."
        >
          {borradores.length === 0 ? (
            <p className={styles.muted}>No tienes borradores pendientes de corrección.</p>
          ) : (
            <div className={styles.excelTableWrap}>
              <table className={styles.excelTable}>
                <thead>
                  <tr>
                    <th>Nombres</th>
                    <th>Apellidos</th>
                    <th>Doc</th>
                    <th>Correo</th>
                    <th>Teléfono</th>
                    <th>Rol</th>
                    <th>Errores</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {borradores.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <input
                          className={styles.cellInput}
                          value={b.nombres}
                          onChange={(e) =>
                            setBorradores((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, nombres: e.target.value } : x))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          className={styles.cellInput}
                          value={b.apellidos}
                          onChange={(e) =>
                            setBorradores((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, apellidos: e.target.value } : x))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          className={styles.cellInput}
                          value={b.documento}
                          onChange={(e) =>
                            setBorradores((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, documento: e.target.value } : x))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          className={styles.cellInput}
                          value={b.correo}
                          onChange={(e) =>
                            setBorradores((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, correo: e.target.value } : x))
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          className={styles.cellInput}
                          value={b.telefono}
                          onChange={(e) =>
                            setBorradores((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, telefono: e.target.value } : x))
                            )
                          }
                        />
                      </td>
                      <td>
                        <select
                          className={styles.cellInput}
                          value={b.rol}
                          onChange={(e) =>
                            setBorradores((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, rol: e.target.value } : x))
                            )
                          }
                        >
                          <option value="coordinador">coordinador</option>
                          <option value="tecnico">tecnico</option>
                        </select>
                      </td>
                      <td>
                        {b.errores.length > 0 ? (
                          <Badge variant="danger" size="sm">
                            {b.errores.join(' • ')}
                          </Badge>
                        ) : (
                          <Badge variant="success" size="sm">
                            Sin errores
                          </Badge>
                        )}
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <Button variant="secondary" size="sm" onClick={() => handleEditarBorrador(b)}>
                            Guardar
                          </Button>
                          <Button variant="primary" size="sm" onClick={() => handlePromoverBorrador(b.id)}>
                            Promover
                          </Button>
                          <Button variant="danger" size="sm" onClick={() => handleEliminarBorrador(b.id)}>
                            Eliminar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
