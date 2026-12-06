import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/context/AuthContext';
import { Layout, type LayoutNavItem } from '../components/Layout/Layout';
import { EmpresasResumenList } from '../features/empresas/components/EmpresasResumenList/EmpresasResumenList';
import { MiEmpresaView } from '../features/empresas/components/MiEmpresaView/MiEmpresaView';
import { BuildingIcon, ClockIcon } from '../components/Icons';

export const Empresas: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems: LayoutNavItem[] = [
    { id: 'empresas', label: 'Empresas', icon: <BuildingIcon size={18} /> },
    { id: 'dashboard', label: 'Volver al Panel', icon: <ClockIcon size={18} /> },
  ];

  return (
    <Layout
      user={user}
      navItems={navItems}
      activeNavId="empresas"
      onSelectNav={(id) => {
        if (id === 'dashboard') navigate('/dashboard');
      }}
      onLogout={logout}
    >
      {user?.rol === 'owner_gosyt' ? <EmpresasResumenList /> : <MiEmpresaView />}
    </Layout>
  );
};

export default Empresas;
