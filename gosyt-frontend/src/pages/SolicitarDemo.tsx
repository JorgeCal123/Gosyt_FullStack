import React from 'react';
import { SolicitudForm } from '../features/solicitudes/components/SolicitudForm/SolicitudForm';
import logoGeneral from '../assets/logo_general.png';
import styles from './SolicitarDemo.module.css';

export const SolicitarDemo: React.FC = () => {
  return (
    <div className={styles.page}>
      <div className={styles.brandHeader}>
        <img
          src={logoGeneral}
          alt="GoSYT"
          style={{ height: 44, width: 'auto', marginBottom: 10, objectFit: 'contain' }}
        />
        <h1 className={styles.title}>Comienza tu prueba gratuita hoy</h1>
      </div>
      <div className={styles.formContainer}>
        <SolicitudForm />
      </div>
    </div>
  );
};

export default SolicitarDemo;

