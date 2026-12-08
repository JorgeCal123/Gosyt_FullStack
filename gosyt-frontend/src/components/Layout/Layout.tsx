import React, { useState } from 'react';
import styles from './Layout.module.css';
import { Badge } from '../Badge/Badge';
import { LogOutIcon, XIcon } from '../Icons';
import logoGeneral from '../../assets/logo_general.png';

export interface LayoutNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

export interface LayoutProps {
  user?: {
    nombre: string;
    apellido: string;
    correo: string;
    rol: string;
    avatar_url?: string | null;
    empresa?: {
      nombre: string;
      estado: string;
      plan?: string;
      logo_url?: string | null;
    } | null;
  } | null;
  navItems?: LayoutNavItem[];
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
  onLogout?: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  user,
  navItems = [],
  activeNavId,
  onSelectNav,
  unreadNotificationsCount = 0,
  onOpenNotifications,
  onLogout,
  children,
}) => {
  const [isSidebarOpen, setSidebarOpen] = useState(false);

  const getRoleBadgeVariant = (rol?: string) => {
    switch (rol) {
      case 'owner_gosyt':
        return 'danger';
      case 'admin_empresa':
        return 'primary';
      case 'coordinador':
        return 'info';
      case 'tecnico':
        return 'success';
      default:
        return 'neutral';
    }
  };

  const getRoleLabel = (rol?: string) => {
    switch (rol) {
      case 'owner_gosyt':
        return 'Owner GoSYT';
      case 'admin_empresa':
        return 'Admin Empresa';
      case 'coordinador':
        return 'Coordinador';
      case 'tecnico':
        return 'Técnico';
      default:
        return rol || 'Usuario';
    }
  };

  const handleNavClick = (id: string) => {
    onSelectNav?.(id);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className={styles.sidebarInner}>
      <div>
        <div className={styles.sidebarBrand}>
          <img src={logoGeneral} alt="GoSYT" className={styles.brandLogoImg} />
        </div>

        <hr className={styles.divider} />

        <div className={styles.companyBox}>
          <span className={styles.companyLabel}>Organización</span>
          {user?.empresa?.logo_url && (
            <img
              src={user.empresa.logo_url}
              alt={user.empresa.nombre}
              style={{
                maxHeight: 44,
                maxWidth: '100%',
                objectFit: 'contain',
                margin: '6px 0 4px',
                borderRadius: 6,
              }}
            />
          )}
          <strong className={styles.companyName}>
            {user?.empresa?.nombre || 'GoSYT Plataforma'}
          </strong>
        </div>

        <hr className={styles.divider} />

        <nav className={styles.sidebarNav} aria-label="Navegación principal">
          <ul className={styles.navList}>
            {navItems.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`${styles.navItem} ${
                    activeNavId === item.id ? styles.navItemActive : ''
                  }`}
                  onClick={() => handleNavClick(item.id)}
                >
                  <span className={styles.navIcon}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className={styles.sidebarBottom}>
        {user?.empresa && (
          <div className={styles.planWidget}>
            <span className={styles.planLabel}>
              {user.empresa.plan || 'Prueba gratuita'}
            </span>
            <Badge
              variant={user.empresa.estado === 'Activa' ? 'success' : 'danger'}
              size="sm"
            >
              {user.empresa.estado}
            </Badge>
          </div>
        )}

        {onLogout && (
          <button type="button" className={styles.sidebarLogoutBtn} onClick={onLogout}>
            <LogOutIcon size={18} />
            <span>Cerrar sesión</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.shell}>
      {/* Sidebar fijo en escritorio */}
      <aside className={styles.sidebarDesktop}>{sidebarContent}</aside>

      {/* Drawer lateral en móviles */}
      {isSidebarOpen && (
        <button
          type="button"
          className={styles.mobileOverlay}
          onClick={() => setSidebarOpen(false)}
          aria-label="Cerrar menú"
        />
      )}
      <aside
        className={`${styles.sidebarMobile} ${
          isSidebarOpen ? styles.sidebarMobileOpen : ''
        }`}
      >
        <button
          type="button"
          className={styles.mobileCloseBtn}
          onClick={() => setSidebarOpen(false)}
          aria-label="Cerrar menú lateral"
        >
          <XIcon size={18} />
        </button>
        {sidebarContent}
      </aside>

      {/* Columna principal: Topbar + Contenido + Footer */}
      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú de navegación"
            >
              ☰
            </button>
            <span className={styles.topbarTitle}>Plataforma de Gestión Operativa</span>
          </div>

          {user && (
            <div className={styles.topbarRight}>
              {onOpenNotifications && (
                <button
                  type="button"
                  className={styles.bellBtn}
                  onClick={onOpenNotifications}
                  title="Ver notificaciones"
                  aria-label="Notificaciones"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  {unreadNotificationsCount > 0 && (
                    <span className={styles.bellBadge}>{unreadNotificationsCount}</span>
                  )}
                </button>
              )}

              <div className={styles.userPill}>
                <div className={styles.userAvatar}>
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.nombre}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        borderRadius: '9999px',
                      }}
                    />
                  ) : (
                    user.nombre?.charAt(0).toUpperCase()
                  )}
                </div>
                <div className={styles.userMeta}>
                  <span className={styles.userName}>
                    {user.nombre} {user.apellido}
                  </span>
                  <span className={styles.userEmail}>{user.correo}</span>
                </div>
                <Badge variant={getRoleBadgeVariant(user.rol)} size="sm">
                  {getRoleLabel(user.rol)}
                </Badge>
              </div>
            </div>
          )}
        </header>

        <main className={styles.contentArea}>
          <div className={styles.container}>{children}</div>
        </main>

        <footer className={styles.footer}>
          <span>© {new Date().getFullYear()} GoSYT — Gestión Operativa y Técnica</span>
          <span className={styles.footerSub}>Arquitectura Modular Multi-Tenant</span>
        </footer>
      </div>
    </div>
  );
};
