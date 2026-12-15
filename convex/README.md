# Backend Convex — Pizza Factory

Este directorio contiene el backend compartido en Convex para la web pública y la aplicación Android privada de administración de **Pizza Factory**.

## Estructura

- `schema.ts`: tablas comerciales (`categories`, `menuItems`, `schedules`, `dailyOffers`, `featuredProducts`, `siteSettings`) y tablas de seguridad/administración (`users`, `devices`, `sessions`, `securityPolicies`, `appReleases`, `pinRecoveryRequests`, `pinRecoveryTokens`).
- `authPin.ts`: inicialización controlada de único administrador (`bootstrapInitialAdmin` / `bootstrapWithSetupKey`), login con PIN mediante PBKDF2-SHA256 con sal, límite de intentos, bloqueos temporales, sesiones con hash SHA-256, validación, cambio de PIN y cierre de sesión.
- `users.ts`: CRUD administrativo de usuarios, roles (`ADMINISTRADOR`, `GERENTE`, `DEPENDIENTE`) y permisos granulares por módulo y operación.
- `devices.ts`: registro de instalaciones, políticas de máximo de dispositivos por usuario (por defecto 3), consulta y revocación inmediata en servidor.
- `appReleases.ts`: registro de versiones futuras del APK (`versionCode`, `versionName`, notas, fecha, enlace/storage).
- `lib/auth.ts` & `lib/permissions.ts`: validación RBAC en servidor (`requireModulePermission`) combinada con verificación de sesión y dispositivo autorizado.

## Despliegue e Inicialización Controlada del Administrador

```bash
# 1. Desplegar el esquema y funciones actualizadas
npx convex deploy

# 2. Inicializar de forma controlada la única cuenta inicial (usuario: adminP, PIN: 2233)
# Solo crea el usuario si la tabla users está vacía y guarda el PIN con PBKDF2-SHA256 + sal.
npx convex run authPin:bootstrapInitialAdmin
```

> Opcionalmente, si se desea ejecutar la inicialización inicial remota una sola vez desde la app Android sin CLI, configurar en el Dashboard de Convex la variable de entorno `ADMIN_BOOTSTRAP_KEY` (y opcionalmente `INITIAL_ADMIN_PIN`) antes de llamar a `authPin:bootstrapWithSetupKey`.
