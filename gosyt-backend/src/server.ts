import app from './app';
import { env } from './config/env';

import { connectPostgres, connectMongo, sequelize } from './config/database';
//import { connectPostgres, sequelize } from './config/database';

// Función principal de arranque: conecta las bases de datos, sincroniza modelos e inicia el servidor HTTP
async function bootstrap() {
    // Conecta con PostgreSQL
    await connectPostgres();
    // Conecta con MongoDB
    await connectMongo();

    // sync() crea/actualiza tablas automáticamente en dev.
    // En producción, usa migraciones reales (sequelize-cli), no sync({ alter: true }).
    await sequelize.sync({ alter: env.nodeEnv === 'development' });

    // Inicia el servidor Express en el puerto configurado
    app.listen(env.port, () => {
        console.log(`🚀 Servidor corriendo en http://localhost:${env.port}`);
    });
}

// Ejecuta el arranque de la aplicación
bootstrap();