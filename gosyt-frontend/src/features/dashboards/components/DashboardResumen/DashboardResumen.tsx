import React, { useState, useEffect } from 'react';
import styles from './DashboardResumen.module.css';
import { dashboardsService } from '../../services/dashboards.service';
import type { ConteoTareas, DashboardData } from '../../types';
import { getApiErrorMessage } from '../../../../lib/apiClient';
import { Alert } from '../../../../components/Alert/Alert';
import { Card } from '../../../../components/Card/Card';
import { Badge } from '../../../../components/Badge/Badge';

const TareasMetricsGrid: React.FC<{ titulo: string; conteo: ConteoTareas }> = ({
  titulo,
  conteo,
}) => (
  <Card title={titulo}>
    <div className={styles.metricsGrid}>
      <div className={styles.metric}>
        <span className={styles.metricLabel}>Pendientes</span>
        <strong className={styles.metricVal}>{conteo.pendientes}</strong>
      </div>
      <div className={styles.metric}>
        <span className={styles.metricLabel}>En proceso</span>
        <strong className={styles.metricVal}>{conteo.en_proceso}</strong>
      </div>
      <div className={styles.metric}>
        <span className={styles.metricLabel}>Pausadas</span>
        <strong className={styles.metricVal}>{conteo.pausadas}</strong>
      </div>
      <div className={styles.metric}>
        <span className={styles.metricLabel}>Retrasadas</span>
        <strong className={`${styles.metricVal} ${styles.danger}`}>{conteo.retrasadas}</strong>
      </div>
      <div className={styles.metric}>
        <span className={styles.metricLabel}>Completadas</span>
        <strong className={styles.metricVal}>{conteo.completadas}</strong>
      </div>
      <div className={styles.metric}>
        <span className={styles.metricLabel}>Finalizadas</span>
        <strong className={styles.metricVal}>{conteo.finalizadas}</strong>
      </div>
    </div>
  </Card>
);

export const DashboardResumen: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    dashboardsService
      .obtener()
      .then(setData)
      .catch((err) => setErrorMsg(getApiErrorMessage(err, 'Error al cargar dashboard')));
  }, []);

  if (errorMsg) return <Alert variant="error">{errorMsg}</Alert>;
  if (!data) return <p className={styles.loading}>Cargando métricas del dashboard...</p>;

  if (data.rol === 'owner_gosyt') {
    return (
      <div className={styles.container}>
        <div className={styles.metricsGrid}>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Empresas Activas</span>
            <strong className={styles.metricVal}>{data.empresas_activas}</strong>
            <span className={styles.muted}>de {data.total_empresas} registradas</span>
          </div>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Ingresos Generados</span>
            <strong className={styles.metricVal}>
              ${data.ingresos_generados_cop.toLocaleString('es-CO')}
            </strong>
            <span className={styles.muted}>COP aprobados</span>
          </div>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Solicitudes Pendientes</span>
            <strong className={styles.metricVal}>{data.solicitudes_pendientes}</strong>
            <span className={styles.muted}>Rechazadas: {data.solicitudes_rechazadas}</span>
          </div>
        </div>
        <Card title="Distribución de Empresas por Plan">
          <div className={styles.planPills}>
            {Object.entries(data.empresas_por_plan).map(([plan, cant]) => (
              <Badge key={plan} variant="primary" size="md">
                {plan}: {cant}
              </Badge>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (data.rol === 'admin_empresa') {
    return (
      <div className={styles.container}>
        <div className={styles.metricsGrid}>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Plan Actual</span>
            <strong className={styles.metricVal}>{data.empresa.plan}</strong>
            <span className={styles.muted}>
              {data.empresa.dias_restantes !== null
                ? `${data.empresa.dias_restantes} días restantes`
                : 'Sin vencimiento'}
            </span>
          </div>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Coordinadores</span>
            <strong className={styles.metricVal}>
              {data.cupos.usados.coordinador} / {data.cupos.limites.coordinador}
            </strong>
            <span className={styles.muted}>Disponibles: {data.cupos.disponibles.coordinador}</span>
          </div>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Técnicos</span>
            <strong className={styles.metricVal}>
              {data.cupos.usados.tecnico} / {data.cupos.limites.tecnico}
            </strong>
            <span className={styles.muted}>Disponibles: {data.cupos.disponibles.tecnico}</span>
          </div>
        </div>
        <TareasMetricsGrid titulo="Estado General de Tareas de la Empresa" conteo={data.tareas} />
      </div>
    );
  }

  if (data.rol === 'coordinador') {
    return (
      <div className={styles.container}>
        <div className={styles.metricsGrid}>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Insumos Pendientes</span>
            <strong className={styles.metricVal}>{data.solicitudes_insumos_pendientes}</strong>
          </div>
          <div className={styles.kpiCard}>
            <span className={styles.metricLabel}>Evidencias en Empresa</span>
            <strong className={styles.metricVal}>{data.total_evidencias_empresa}</strong>
          </div>
        </div>
        <TareasMetricsGrid titulo="Mis Tareas Creadas (Prioridad)" conteo={data.mis_tareas} />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.metricsGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.metricLabel}>Tareas como Líder</span>
          <strong className={styles.metricVal}>{data.tareas_como_lider}</strong>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.metricLabel}>Evidencias en mis Tareas</span>
          <strong className={styles.metricVal}>{data.evidencias_en_mis_tareas}</strong>
        </div>
      </div>
      <TareasMetricsGrid titulo="Resumen de Mis Tareas Asignadas" conteo={data.mis_tareas} />
    </div>
  );
};
