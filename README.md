# WORKY

**Tu vida, tus finanzas, todo en orden.**

WORKY es una plataforma SaaS de organización personal: gastos, ingresos, presupuestos, ahorros, calendario, objetivos, hábitos y tareas en un solo lugar, con un asistente de IA (WORKY AI) que responde sobre los datos reales del usuario.

- Idioma: español · Moneda: CLP
- Plan único: **WORKY PRO — $9.999 CLP/mes** (con prueba gratuita configurable)

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 15 (App Router) · React 19 · TypeScript |
| Estilos | Tailwind CSS 4 · fuente Geist · iconos Lucide |
| Gráficos | Recharts |
| Datos y auth | Supabase (PostgreSQL + Auth + RLS) |
| IA | API de Anthropic (Claude) vía `@anthropic-ai/sdk`, solo en el servidor |
| Pagos | Mercado Pago (suscripciones / preapproval) |
| Hosting | Vercel |

## Estructura

```
src/
  app/
    page.tsx                 Landing
    (auth)/                  login, registro, recuperar, restablecer
    auth/callback/           Confirmación de correo y recuperación (PKCE)
    (app)/                   Rutas privadas: dashboard, gastos, ingresos, presupuestos,
                             ahorros, calendario, objetivos, habitos, estadisticas, ai,
                             configuracion, suscripcion
    api/ai/                  WORKY AI (servidor)
    api/subscription/        checkout y cancelación
    api/webhooks/mercadopago Webhook firmado de Mercado Pago
    configurar/              Estado de integraciones (sin secretos)
  components/                UI, gráficos, shell de la app
  hooks/useCollection.ts     CRUD genérico protegido por RLS
  lib/                       finanzas, fechas, acceso, Supabase, Mercado Pago, IA
  middleware.ts              Sesión, rutas privadas y control por suscripción
supabase/migrations/         Esquema SQL + políticas RLS
```

## Puesta en marcha local

```bash
npm install
cp .env.example .env.local   # completa los valores
npm run dev
```

Comandos útiles: `npm run typecheck`, `npm run build`.

## Variables de entorno

| Variable | Dónde | Obligatoria | Descripción |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | cliente + servidor | Sí | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | cliente + servidor | Sí | Clave pública (`sb_publishable_…`). Segura en el navegador gracias a RLS |
| `NEXT_PUBLIC_APP_URL` | cliente + servidor | Recomendada | URL pública, p. ej. `https://worky.vercel.app` |
| `SUPABASE_SERVICE_ROLE_KEY` | **solo servidor** | Para pagos | Clave secreta. Solo la usan el checkout y el webhook |
| `ANTHROPIC_API_KEY` | **solo servidor** | Para WORKY AI | Sin ella, WORKY AI muestra un aviso y el resto funciona |
| `AI_MODEL` | solo servidor | No | Modelo de Claude (por defecto `claude-opus-5-5`) |
| `MERCADOPAGO_ACCESS_TOKEN` | **solo servidor** | Para pagos | Access token de producción de Mercado Pago Chile |
| `MERCADOPAGO_WEBHOOK_SECRET` | **solo servidor** | Para pagos | Clave secreta de firma de webhooks |
| `TRIAL_DAYS` | servidor + middleware | No | Días de prueba gratuita (por defecto 7) |

Ningún secreto se expone al navegador: solo las variables `NEXT_PUBLIC_*` llegan al cliente.

## Base de datos (Supabase)

La migración `supabase/migrations/20261129000001_init.sql` crea:

`profiles`, `expenses`, `incomes`, `budgets`, `savings_goals`, `savings_contributions`, `events`, `goals`, `habits`, `habit_logs`, `tasks`, `subscriptions`, `payment_events`.

Seguridad:

- **RLS activado en todas las tablas.** Cada usuario solo puede leer y escribir sus filas (`auth.uid() = user_id`).
- Las tablas hijas (`savings_contributions`, `habit_logs`) además verifican que el registro padre sea del mismo usuario.
- `subscriptions`: el usuario solo puede **leer** la suya. Escribirla solo es posible con la service role (webhook verificado).
- `payment_events`: sin acceso para usuarios (auditoría de webhooks).
- Restricciones `CHECK` para montos positivos, categorías válidas y rangos.
- Un trigger crea el perfil al registrarse.

Para aplicarla en otro proyecto: pega el SQL en *SQL Editor* de Supabase o usa `supabase db push`.

### Configuración de Auth en Supabase (obligatoria)

En **Authentication → URL Configuration**:

- **Site URL**: tu URL de producción (p. ej. `https://worky-xxx.vercel.app`).
- **Redirect URLs**: agrega `https://worky-xxx.vercel.app/**` y `http://localhost:3000/**`.

Sin esto, los enlaces de confirmación de correo y recuperación de contraseña apuntarán a `localhost`.

## WORKY AI

`POST /api/ai` (requiere sesión):

1. Lee los datos del usuario **con su propia sesión** (RLS garantiza que solo son suyos).
2. Calcula agregados (totales, categorías, presupuestos, metas, comparación de meses).
3. Llama a Claude con un prompt de sistema que prohíbe inventar datos.

La clave nunca sale del servidor. Si falta `ANTHROPIC_API_KEY`, la página muestra un estado informativo.

## Suscripciones (Mercado Pago)

Flujo:

1. El usuario pulsa **Suscribirme** → `POST /api/subscription/checkout` crea una *preapproval* de $9.999 CLP/mes y redirige a Mercado Pago. Se guarda como `pending`.
2. Al volver a WORKY **no se activa nada**: la página indica que se está esperando la confirmación.
3. Mercado Pago envía un webhook a `/api/webhooks/mercadopago`:
   - Se verifica la firma `x-signature` (HMAC-SHA256 con `MERCADOPAGO_WEBHOOK_SECRET`) y la antigüedad del aviso.
   - No se confía en el contenido: se **vuelve a consultar** la preapproval o el pago en la API de Mercado Pago.
   - Se valida el monto ($9.999 CLP) y se actualiza `subscriptions` con el estado real.
4. `POST /api/subscription/cancel` cancela en Mercado Pago y sincroniza el estado informado por el proveedor. El acceso se mantiene hasta el fin del período pagado.

Control de acceso (middleware, en cada navegación): acceso completo con suscripción `active` o con un período pagado vigente; si no, prueba gratuita de `TRIAL_DAYS` días desde el registro; si terminó, solo se puede entrar a Suscripción y Configuración.

### Activar pagos

1. Crea una aplicación en [Mercado Pago Developers](https://www.mercadopago.cl/developers) con tu cuenta de vendedor de Chile.
2. Copia el **Access Token de producción** → `MERCADOPAGO_ACCESS_TOKEN`.
3. En *Webhooks*, configura la URL `https://TU-DOMINIO/api/webhooks/mercadopago` con los eventos **Planes y suscripciones** (`subscription_preapproval`, `subscription_authorized_payment`). Copia la **clave secreta** → `MERCADOPAGO_WEBHOOK_SECRET`.
4. Copia la **service role key** de Supabase (*Project Settings → API keys → secret*) → `SUPABASE_SERVICE_ROLE_KEY`.
5. Vuelve a desplegar.

> Las suscripciones de Mercado Pago requieren que el correo del pagador sea una cuenta de Mercado Pago; prueba con usuarios de prueba antes de pasar a producción.

## Datos de demostración

En **Configuración → Datos de demostración** cada usuario puede cargar registros de ejemplo marcados con `[Demo]` y borrarlos después. Nunca se mezclan con datos reales sin esa marca.

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Next.js, sin configuración extra).
2. Agrega las variables de entorno de la tabla anterior.
3. Despliega y actualiza las URLs de Auth en Supabase con el dominio final.
