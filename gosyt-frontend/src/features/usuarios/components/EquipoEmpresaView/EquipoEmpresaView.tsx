import React, { useEffect, useMemo, useState } from 'react';
import { Alert } from '../../../../components/Alert/Alert';
import { Badge } from '../../../../components/Badge/Badge';
import { Card } from '../../../../components/Card/Card';
import { Input } from '../../../../components/Input/Input';
import { Table, type Column } from '../../../../components/Table/Table';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { usuariosService } from '../../services/usuarios.service';
import type { Usuario } from '../../types';
import { UserAvatarPreview } from '../UserAvatarPreview/UserAvatarPreview';

export const EquipoEmpresaView: React.FC = () => {
  const [empleados, setEmpleados] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [rolFiltro, setRolFiltro] = useState<'todos' | 'tecnico' | 'coordinador'>('todos');

  useEffect(() => {
    const cargar = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await usuariosService.listar({ estado: 'Activo' });
        setEmpleados(data);
      } catch (err) {
        setErrorMsg(getApiErrorMessage(err, 'No se pudo cargar el equipo activo de la empresa'));
      } finally {
        setLoading(false);
      }
    };
    void cargar();
  }, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return empleados.filter((u) => {
      if (rolFiltro !== 'todos' && u.rol !== rolFiltro) return false;
      if (!q) return true;
      return (
        `${u.nombre} ${u.apellido}`.toLowerCase().includes(q) ||
        u.correo.toLowerCase().includes(q) ||
        (u.cedula || '').toLowerCase().includes(q)
      );
    });
  }, [empleados, busqueda, rolFiltro]);

  const columns: Column<Usuario>[] = [
    {
      header: 'Nombre',
      accessor: (u) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <UserAvatarPreview usuario={u} />
          <span style={{ fontWeight: 600 }}>
            {u.nombre} {u.apellido}
          </span>
        </div>
      ),
    },
    {
      header: 'Rol',
      accessor: (u) => (
        <Badge variant={u.rol === 'tecnico' ? 'success' : 'info'} size="sm">
          {u.rol === 'tecnico' ? 'Técnico' : u.rol === 'coordinador' ? 'Coordinador' : u.rol}
        </Badge>
      ),
    },
    {
      header: 'Correo',
      accessor: (u) => u.correo,
    },
    {
      header: 'Teléfono',
      accessor: (u) => u.telefono || '—',
    },
    {
      header: 'Documento',
      accessor: (u) => (u.cedula ? `${u.tipo_documento || 'CC'} ${u.cedula}` : '—'),
    },
    {
      header: 'Estado',
      accessor: (u) => (
        <Badge variant="success" size="sm">
          {u.estado_habilitacion}
        </Badge>
      ),
    },
  ];

  return (
    <Card title="Empleados y Técnicos Activos">
      {errorMsg && (
        <div style={{ marginBottom: 16 }}>
          <Alert variant="error" onClose={() => setErrorMsg(null)}>
            {errorMsg}
          </Alert>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          marginBottom: 16,
        }}
      >
        <div style={{ flex: '1 1 260px' }}>
          <Input
            label="Buscar"
            placeholder="Nombre, correo o documento..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Filtrar por rol</label>
          <select
            value={rolFiltro}
            onChange={(e) =>
              setRolFiltro(e.target.value as 'todos' | 'tecnico' | 'coordinador')
            }
            style={{
              height: 40,
              padding: '0 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text-main)',
            }}
          >
            <option value="todos">Todos los activos</option>
            <option value="tecnico">Solo Técnicos</option>
            <option value="coordinador">Solo Coordinadores</option>
          </select>
        </div>
      </div>

      <Table
        columns={columns}
        data={filtrados}
        keyExtractor={(u) => u.id}
        loading={loading}
        emptyMessage="No hay empleados activos que coincidan con la búsqueda."
      />
    </Card>
  );
};
