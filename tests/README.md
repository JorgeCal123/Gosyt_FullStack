# Carpeta de Pruebas Automatizadas — GoSYT

Esta carpeta contiene las pruebas funcionales, de integración y de seguridad diseñadas a partir del documento **PLAN DE PRUEBAS GOSYT**.

## Estructura de archivos
- `helpers.mjs`: Levanta temporalmente el servidor Express de `gosyt-backend`, crea una empresa ficticia aislada en PostgreSQL para cada prueba y la elimina al terminar (no altera tus datos reales).
- `01-autenticacion.test.mjs`: Pruebas de inicio de sesión válido, contraseña incorrecta, usuario inexistente, campos vacíos y protección de rutas con JWT.
- `02-roles-permisos-multitenant.test.mjs`: Pruebas de permisos por rol (`owner_gosyt`, `admin_empresa`, `coordinador`, `tecnico`) y aislamiento entre empresas.
- `03-usuarios-y-planes.test.mjs`: Pruebas de cupos, creación manual de usuarios, correos duplicados y bloqueo en modo solo lectura cuando vence el plan.
- `04-tareas-evidencias-insumos.test.mjs`: Pruebas de creación y asignación de tareas, bandera `Retrasada`, evidencias exclusivas del Técnico Líder, ciclo de vida de la tarea y flujo de insumos.
- `05-pagos-y-reportes.test.mjs`: Pruebas de simulación de pago (fallido y exitoso), notificaciones y reportes.

## Cómo ejecutar las pruebas
1. Asegúrate de haber compilado el backend (`cd gosyt-backend; pnpm run build`) y tener PostgreSQL encendido.
2. Desde la raíz `Gosyt_FullStack`, ejecuta todas las pruebas:
   ```powershell
   node --test tests/01-autenticacion.test.mjs tests/02-roles-permisos-multitenant.test.mjs tests/03-usuarios-y-planes.test.mjs tests/04-tareas-evidencias-insumos.test.mjs tests/05-pagos-y-reportes.test.mjs
   ```
3. Para ejecutar un solo archivo (por ejemplo autenticación):
   ```powershell
   node --test tests/01-autenticacion.test.mjs
   ```
