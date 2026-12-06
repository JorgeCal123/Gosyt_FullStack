import React, { useState, useEffect, useCallback } from 'react';
import styles from './ReportesPanel.module.css';
import { reportesService } from '../../services/reportes.service';
import type { ReporteResponse, TipoReporte } from '../../types';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Card } from '../../../../components/Card/Card';
import { Button } from '../../../../components/Button/Button';
import { Alert } from '../../../../components/Alert/Alert';

interface Props {
  rol: string;
}

export const ReportesPanel: React.FC<Props> = ({ rol }) => {
  const [tipo, setTipo] = useState<TipoReporte>(rol === 'owner_gosyt' ? 'empresas' : 'tareas');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [estado, setEstado] = useState('');
  const [reporte, setReporte] = useState<ReporteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const consultar = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await reportesService.consultar({
        tipo,
        desde: desde || undefined,
        hasta: hasta || undefined,
        estado: estado || undefined,
      });
      setReporte(res);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al consultar el reporte'));
    } finally {
      setLoading(false);
    }
  }, [tipo, desde, hasta, estado]);

  useEffect(() => {
    consultar();
  }, [consultar]);

  const handleExportarExcel = async () => {
    setErrorMsg(null);
    try {
      const blob = await reportesService.exportarExcel({
        tipo,
        desde: desde || undefined,
        hasta: hasta || undefined,
        estado: estado || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte_${tipo}_gosyt.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Error al exportar a Excel'));
    }
  };

  const columnas =
    reporte && reporte.filas.length > 0 ? Object.keys(reporte.filas[0]) : [];

  return (
    <div className={styles.container}>
      <Card title="Reportes y Consultas Operativas">
        <div className={styles.filters}>
          <select
            className={styles.select}
            value={tipo}
            onChange={(e) => {
              setTipo(e.target.value as TipoReporte);
              setEstado('');
            }}
          >
            {rol === 'owner_gosyt' ? (
              <option value="empresas">Empresas Clientes</option>
            ) : (
              <>
                <option value="tareas">Tareas</option>
                <option value="insumos">Solicitudes de Insumos</option>
                <option value="evidencias">Evidencias</option>
              </>
            )}
          </select>

          <input
            type="date"
            className={styles.input}
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
          <input
            type="date"
            className={styles.input}
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
          />
          <input
            type="text"
            className={styles.input}
            placeholder="Filtrar por estado (ej. Pendiente)"
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
          />
          <Button variant="secondary" size="sm" onClick={consultar} loading={loading}>
            Filtrar
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportarExcel}>
            Exportar a Excel (.xlsx)
          </Button>
        </div>

        {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

        {reporte && (
          <div className={styles.resultBox}>
            <p className={styles.desc}>
              <strong>Propósito del reporte:</strong> {reporte.descripcion} ({reporte.total}{' '}
              registros)
            </p>
            {reporte.filas.length === 0 ? (
              <p className={styles.empty}>No hay registros para los filtros seleccionados.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {columnas.map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.filas.map((fila, i) => (
                      <tr key={i}>
                        {columnas.map((col) => (
                          <td key={col}>{String(fila[col] ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
};
