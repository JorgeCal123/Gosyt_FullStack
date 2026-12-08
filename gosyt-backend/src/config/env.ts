import dotenv from 'dotenv';
dotenv.config({ quiet: true });

// --- Función para verificar si una variable del entorno .env es requerida para la ejecución del programa ---
function required(key: string): string {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Falta la variable de entorno: ${key}`);
    }
    return value;
}

// --- Constante con la configuración que hay en el entorno local .env ---
export const env = {
    port: process.env.PORT || 4000,
    nodeEnv: process.env.NODE_ENV || 'development',
    trialDays: Number(process.env.TRIAL_DAYS) || 30,


    db: {
        host: required('DB_HOST'),
        port: Number(process.env.DB_PORT) || 5432,
        name: required('DB_NAME'),
        user: required('DB_USER'),
        password: required('DB_PASSWORD'),
    },

    mongo: {
        uri: required('MONGO_URI'),
    },

    jwt: {
        secret: required('JWT_SECRET'),
        expiresIn: (process.env.JWT_EXPIRES_IN || '1d') as string,
    },

    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

    smtp: {
        host: process.env.SMTP_HOST || '',
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
        from: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@gosyt.local',
    },

    cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
        apiKey: process.env.CLOUDINARY_API_KEY || '',
        apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    },
};