# WORKY

**Tu vida, tus finanzas, todo en orden.**

WORKY es una plataforma SaaS de organización personal: gastos, ingresos, presupuestos, ahorros, calendario, objetivos, hábitos y tareas en un solo lugar.

- Idioma: español · Moneda: CLP
- Plan único: **WORKY PRO — $9.999 CLP/mes** (con prueba gratuita configurable)

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 15 (App Router) · React 19 · TypeScript |
| Estilos | Tailwind CSS 4 · fuente Geist · iconos Lucide |
| Gráficos | Recharts |
| Datos y auth | Supabase (PostgreSQL + Auth + RLS) |
| Pagos | Transferencia bancaria con aprobación manual desde el panel de administración |
| Hosting | Vercel |

## Estructura

```
src/
  app/
    page.tsx                 Landing
    (auth)/                  login, registro, recuperar, restablecer
    auth/callback/           Confirmación de correo y recuperación (PKCE)
    (app)/                   Rutas privadas: dashboard, gastos, ingresos, presupuestos,
                             ahorros, calendario, objetivos, habitos, estadisticas,
                             configuracion, suscripcion, admin (panel de clientes)
    configurar/              Estado de integraciones (sin secretos)
  components/                UI, gráficos, shell de la app
  hooks/useCollection.ts     CRUD genérico protegido por RLS
  lib/                       finanzas, fechas, acceso, Supabase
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
| `TRIAL_DAYS` | servidor + middleware | No | Días de prueba gratuita (por defecto 7) |
| `CRON_SECRET` | **solo servidor** | Para recordatorios | Secreto de la tarea diaria. Su hash está en `private.cron_config` |
| `GMAIL_USER` | **solo servidor** | Para recordatorios | Cuenta de Gmail que envía los recordatorios |
| `GMAIL_APP_PASSWORD` | **solo servidor** | Para recordatorios | Contraseña de aplicación de Google (16 caracteres) |
| `NEXT_PUBLIC_CONTACT_EMAIL` | cliente + servidor | Recomendada | Correo de contacto que aparece en Términos y Privacidad |
| `GOOGLE_SITE_VERIFICATION` | servidor | No | Código de verificación de Google Search Console |

Ningún secreto se expone al navegador: solo las variables `NEXT_PUBLIC_*` llegan al cliente.

## Base de datos (Supabase)

La migración `supabase/migrations/20261129000001_init.sql` crea:

`profiles`, `expenses`, `incomes`, `budgets`, `savings_goals`, `savings_contributions`, `events`, `goals`, `habits`, `habit_logs`, `tasks`, `subscriptions`, `admins`, `bank_details`, `payment_reports`.

Seguridad:

- **RLS activado en todas las tablas.** Cada usuario solo puede leer y escribir sus filas (`auth.uid() = user_id`).
- Las tablas hijas (`savings_contributions`, `habit_logs`) además verifican que el registro padre sea del mismo usuario.
- `subscriptions`: el usuario solo puede **leer** la suya. Solo un administrador puede cambiarla, a través de funciones de la base de datos que verifican `is_admin()`.
- `payment_reports`: el cliente solo crea avisos propios en estado `pending`; no puede aprobarlos.
- `bank_details`: lectura para usuarios autenticados; edición solo para administradores.
- Restricciones `CHECK` para montos positivos, categorías válidas y rangos.
- Un trigger crea el perfil al registrarse.

Las migraciones están en `supabase/migrations/` (aplícalas en orden). Para aplicarlas en otro proyecto: pega el SQL en *SQL Editor* de Supabase o usa `supabase db push`.

### Configuración de Auth en Supabase (obligatoria)

En **Authentication → URL Configuration**:

- **Site URL**: tu URL de producción (p. ej. `https://worky-xxx.vercel.app`).
- **Redirect URLs**: agrega `https://worky-xxx.vercel.app/**` y `http://localhost:3000/**`.

Sin esto, los enlaces de confirmación de correo y recuperación de contraseña apuntarán a `localhost`.

## Suscripciones por transferencia bancaria

Flujo:

1. Cada cuenta nueva tiene `TRIAL_DAYS` días de prueba gratuita.
2. En **Suscripción**, el cliente ve los datos bancarios y el monto ($9.999), transfiere y pulsa **Ya transferí**. Esto crea un aviso de pago `pending`.
3. El administrador abre **Clientes** (`/admin`), confirma en su banco que llegó la transferencia y pulsa **Aprobar y activar 1 mes**.
4. Cuando vence el mes, el cliente queda sin acceso (solo ve Suscripción y Configuración) hasta su siguiente pago.

Desde el panel **Clientes** el administrador además puede:

- ver métricas: clientes, activos, en prueba, vencidos e ingreso mensual estimado;
- **Activar 1 mes** o **Sumar 1 mes** manualmente (se acumula sobre el período vigente);
- **Desactivar** a un cliente (pierde el acceso de inmediato);
- **Eliminar** permanentemente la cuenta de un cliente y todos sus datos (hay que escribir su correo para confirmar; los administradores no se pueden eliminar);
- editar los **datos bancarios** que ven los clientes.

Todas estas acciones pasan por funciones `security definer` de PostgreSQL (`admin_list_clients`, `admin_set_access`, `admin_review_payment`, `admin_delete_user`) que rechazan a quien no sea administrador. No se necesita ninguna clave secreta en el servidor.

### Agregar un administrador

En el *SQL Editor* de Supabase:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'correo@ejemplo.com';
```

Los administradores nunca quedan bloqueados por la prueba gratuita.

## Recordatorios de pago

- **En la app:** cuando a un cliente le quedan 5 días o menos (prueba o plan), ve un aviso con el enlace para pagar.
- **Desde el panel:** el filtro *Por vencer* y los botones **Recordar** (correo con el mensaje listo) y **WhatsApp** (si el cliente dejó su teléfono).
- **Automático:** `vercel.json` programa `/api/cron/reminders` todos los días a las 13:00 UTC. Envía un correo cuando la prueba o el plan vence en ≤3 días y otro si venció hace ≤7 días (una vez por vencimiento, registrado en `reminder_log`). Requiere `GMAIL_USER` y `GMAIL_APP_PASSWORD`; sin ellas la tarea no envía nada.

## Escalabilidad

Los totales y gráficos se calculan en PostgreSQL (`finance_totals`, `finance_monthly`, `savings_progress`, con `security invoker` y RLS), así que las páginas no descargan el historial completo. Gastos, ingresos, presupuestos y hábitos piden solo el período visible. El panel de clientes pagina en el servidor (25 por página).

## Google (SEO)

`robots.txt`, `sitemap.xml`, imagen para compartir (`/opengraph-image`) y datos estructurados `SoftwareApplication` se generan automáticamente con la URL de `NEXT_PUBLIC_APP_URL`.

## Datos de demostración

En **Configuración → Datos de demostración** cada usuario puede cargar registros de ejemplo marcados con `[Demo]` y borrarlos después. Nunca se mezclan con datos reales sin esa marca.

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Next.js, sin configuración extra).
2. Agrega las variables de entorno de la tabla anterior (solo las de Supabase son obligatorias).
3. Despliega y actualiza las URLs de Auth en Supabase con el dominio final.
