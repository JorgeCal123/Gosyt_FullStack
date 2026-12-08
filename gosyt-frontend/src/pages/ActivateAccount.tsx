import React from 'react';
import { ActivateForm } from '../features/auth/components/ActivateForm/ActivateForm';
import logoGeneral from '../assets/logo_general.png';
import styles from './ActivateAccount.module.css';

export const ActivateAccount: React.FC = () => {
  return (
    <div className={styles.page}>
      <div className={styles.brandHeader}>
        <img
          src={logoGeneral}
          alt="GoSYT"
          style={{ height: 44, width: 'auto', marginBottom: 10, objectFit: 'contain' }}
        />
        <h1 className={styles.title}>Configuración Inicial de Cuenta</h1>
      </div>
      <div className={styles.formContainer}>
        <ActivateForm />
      </div>
    </div>
  );
};

export default ActivateAccount;

