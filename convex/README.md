# Backend Convex — Coffee Bar Romeo y Julieta

Este directorio contiene el backend compartido en Convex para administrar los datos de **Coffee Bar Romeo y Julieta** desde una futura aplicación Android y conectar la web en una fase posterior.

## Estructura

- `schema.ts`: definición de tablas e índices (`categories`, `menuItems`, `schedules`, `dailyOffers`, `featuredProducts`, `siteSettings`).
- `lib/auth.ts`: guardia de autorización administrativa `requireAdmin(ctx)` con enfoque *fail-closed* (deniega toda mutación administrativa si no existe identidad verificada y permiso de administrador).
- `lib/validators.ts`: validaciones de dominio (precios positivos, formato `HH:MM`, rutas de imágenes seguras, teléfonos, URLs y slugs).
- `data/initialData.ts`: catálogo real actual (4 categorías, 19 productos, 2 horarios, 1 oferta del día, 4 destacados y configuración general).
- `categories.ts`, `menu.ts`, `schedules.ts`, `dailyOffers.ts`, `featuredProducts.ts`, `siteSettings.ts`: consultas reactivas públicas y mutaciones administrativas protegidas.
- `landing.ts`: consulta reactiva compuesta (`getLandingSnapshot`) para hidratación rápida en Web y Android.
- `seed.ts`: `internalMutation` (`seed:seedAll`) e `internalQuery` (`seed:verifyMigration`) para migración idempotente sin exponer endpoints públicos de escritura.

## Seguridad y Autenticación (Pendiente de Proveedor OIDC/JWT)

Todas las mutaciones administrativas (`create*`, `update*`, `toggle*`, `reorder*`, `delete*`, `setFeaturedProducts`, `activateDailyOffer`, etc.) exigen `await requireAdmin(ctx)`:

1. **Sin mutaciones administrativas abiertas**: si un cliente intenta llamarlas sin sesión autenticada válida, Convex devuelve `UNAUTHENTICATED` o `FORBIDDEN`.
2. **Paso requerido antes de usar administración desde Android/Web**:
   - Configurar `convex/auth.config.ts` con el proveedor OIDC/JWT elegido (por ejemplo Clerk, Auth0, Firebase Auth o Convex Auth) para emitir tokens verificados por Convex.
   - Registrar en el Dashboard de Convex (Environment Variables) `ADMIN_EMAILS` o `ADMIN_SUBJECTS` (lista separada por comas) o incluir el claim `role: "admin"` en el token firmado.
3. **Nunca exponer `CONVEX_DEPLOY_KEY` en clientes**: la *deploy key* se usa exclusivamente en terminal/CI para desplegar funciones (`npx convex deploy`). Las apps Android y Web solo consumen la URL pública del deployment (`VITE_CONVEX_URL` / URL pública de Convex) y el token de sesión del usuario autenticado.

## Despliegue e Inicialización Manual

```bash
# 1. Enlazar proyecto / configurar credenciales de entorno (no subir .env a Git)
npx convex dev --once

# O en despliegue de producción con CONVEX_DEPLOY_KEY en el entorno:
npx convex deploy

# 2. Migrar datos reales iniciales (internalMutation segura, idempotente)
npx convex run seed:seedAll

# 3. Verificar integridad de la migración
npx convex run seed:verifyMigration
```
