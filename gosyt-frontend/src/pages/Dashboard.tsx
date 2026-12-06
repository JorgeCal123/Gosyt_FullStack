import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../features/auth/context/AuthContext';
import { Layout, type LayoutNavItem } from '../components/Layout/Layout';
import { SolicitudesList } from '../features/solicitudes/components/SolicitudesList/SolicitudesList';
import { EmpresasResumenList } from '../features/empresas/components/EmpresasResumenList/EmpresasResumenList';
import { MiEmpresaView } from '../features/empresas/components/MiEmpresaView/MiEmpresaView';
import { UserProfileCard } from '../features/usuarios/components/UserProfileCard/UserProfileCard';
import { UsuariosManagement } from '../features/usuarios/components/UsuariosManagement/UsuariosManagement';
import { TareasPanel } from '../features/tareas/components/TareasPanel/TareasPanel';
import { NotificacionesPanel } from '../features/notificaciones/components/NotificacionesPanel/NotificacionesPanel';
import { PlanesManager } from '../features/planes/components/PlanesManager/PlanesManager';
import { DashboardResumen } from '../features/dashboards/components/DashboardResumen/DashboardResumen';
import { ReportesPanel } from '../features/reportes/components/ReportesPanel/ReportesPanel';
import { notificacionesService } from '../features/notificaciones/services/notificaciones.service';
import { Alert } from '../components/Alert/Alert';
import {
  BuildingIcon,
  UserIcon,
  UsersIcon,
  CheckCircleIcon,
  ShieldIcon,
  ClockIcon,
  KeyIcon,
} from '../components/Icons';
import styles from './Dashboard.module.css';

export const Dashboard: React.FC = () => {
  const { user, logout, refreshProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    notificacionesService
      .listar(true)
      .then((list) => setUnreadCount(list.length))
      .catch(() => setUnreadCount(0));
  }, [user, activeTab]);

  const navItems: LayoutNavItem[] = useMemo(() => {
    if (!user) return [];
    const items: LayoutNavItem[] = [
      { id: 'dashboard', label: 'Dashboard', icon: <ShieldIcon size={18} /> },
    ];

    if (user.rol === 'owner_gosyt') {
      items.push(
        { id: 'solicitudes', label: 'Solicitudes', icon: <CheckCircleIcon size={18} /> },
        { id: 'empresas', label: 'Empresas Clientes', icon: <BuildingIcon size={18} /> },
        { id: 'planes', label: 'Planes e Ingresos', icon: <KeyIcon size={18} /> }
      );
    }

    if (user.rol === 'admin_empresa') {
      items.push(
        { id: 'usuarios', label: 'Usuarios y Cupos', icon: <UsersIcon size={18} /> },
        { id: 'mi-empresa', label: 'Mi Empresa', icon: <BuildingIcon size={18} /> },
        { id: 'planes', label: 'Planes y Pagos', icon: <KeyIcon size={18} /> }
      );
    }

    if (user.rol === 'admin_empresa' || user.rol === 'coordinador' || user.rol === 'tecnico') {
      items.push({
        id: 'tareas',
        label: user.rol === 'tecnico' ? 'Mis Tareas' : 'Tareas',
        icon: <ClockIcon size={18} />,
      });
    }

    items.push(
      { id: 'reportes', label: 'Reportes', icon: <CheckCircleIcon size={18} /> },
      { id: 'notificaciones', label: 'Notificaciones', icon: <ShieldIcon size={18} /> },
      { id: 'perfil', label: 'Configuración / Perfil', icon: <UserIcon size={18} /> }
    );

    return items;
  }, [user]);

  if (!user) return null;

  return (
    <Layout
      user={user}
      navItems={navItems}
      activeNavId={activeTab}
      onSelectNav={setActiveTab}
      unreadNotificationsCount={unreadCount}
      onOpenNotifications={() => setActiveTab('notificaciones')}
      onLogout={logout}
    >
      <div className={styles.dashboardContainer}>
        <div className={styles.welcomeBanner}>
          <div className={styles.welcomeText}>
            <h1 className={styles.welcomeTitle}>
              Bienvenido, {user.nombre} {user.apellido}
            </h1>
            <p className={styles.welcomeSubtitle}>
              {user.rol === 'owner_gosyt' &&
                'Panel del Superadministrador de GoSYT. Gestión de solicitudes, empresas, planes e ingresos.'}
              {user.rol === 'admin_empresa' &&
                'Panel del Administrador de Empresa. Gestiona empleados, suscripciones Mercado Pago, tareas y reportes.'}
              {user.rol === 'coordinador' &&
                'Panel del Coordinador de Operaciones. Tu acceso requiere plan activo en tu empresa.'}
              {user.rol === 'tecnico' &&
                'Panel del Técnico de Campo. Tu acceso requiere plan activo en tu empresa.'}
            </p>
          </div>
        </div>

        {(user.rol === 'coordinador' || user.rol === 'tecnico') && (
          <Alert variant="info" title="Suscripción Empresarial Activa" className={styles.roleAlert}>
            <div className={styles.roleAlertContent}>
              <ShieldIcon size={18} />
              <span>
                Has iniciado sesión exitosamente porque el plan de tu empresa se encuentra vigente y
                activo.
              </span>
            </div>
          </Alert>
        )}

        <div className={styles.tabContent}>
          {activeTab === 'dashboard' && <DashboardResumen />}
          {user.rol === 'owner_gosyt' && activeTab === 'solicitudes' && <SolicitudesList />}
          {user.rol === 'owner_gosyt' && activeTab === 'empresas' && <EmpresasResumenList />}
          {(user.rol === 'owner_gosyt' || user.rol === 'admin_empresa') &&
            activeTab === 'planes' && (
              <PlanesManager user={user} onPlanActualizado={() => refreshProfile()} />
            )}

          {user.rol === 'admin_empresa' && activeTab === 'usuarios' && <UsuariosManagement />}
          {user.rol === 'admin_empresa' && activeTab === 'mi-empresa' && <MiEmpresaView />}

          {(user.rol === 'admin_empresa' ||
            user.rol === 'coordinador' ||
            user.rol === 'tecnico') &&
            activeTab === 'tareas' && <TareasPanel user={user} />}

          {activeTab === 'reportes' && <ReportesPanel rol={user.rol} />}
          {activeTab === 'notificaciones' && <NotificacionesPanel />}
          {activeTab === 'perfil' && <UserProfileCard usuario={user} />}
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
