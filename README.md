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
| `NEXT_PUBLIC_CONTACT_EMAIL` | cliente + servidor | Recomendada | Correo de contacto: aparece en Recuperar contraseña, Términos y Privacidad |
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

### Ingreso con Google y Apple

Las páginas de ingreso y registro muestran **Continuar con Google** y **Continuar con Apple** solo cuando el proveedor está activado en Supabase (*Authentication → Sign In / Providers*); el correo sigue funcionando igual. La URL de retorno que piden Google y Apple es `https://<proyecto>.supabase.co/auth/v1/callback`. El nombre del perfil se toma de `full_name` o `name` (migración `20261202000001_oauth_profile_name.sql`).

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
- **Enviar un mensaje personalizado** (ícono de mensaje): el cliente lo ve como aviso "Mensaje de WORKY" al entrar a la app y lo marca con *Entendido*; el administrador ve el historial con "Leído" / "Sin leer" y puede borrar mensajes (tabla `client_messages`, migración `20261203000001_client_messages.sql`);
- **Eliminar** permanentemente la cuenta de un cliente y todos sus datos (hay que escribir su correo para confirmar; los administradores no se pueden eliminar);
- editar los **datos bancarios** que ven los clientes.

Todas estas acciones pasan por funciones `security definer` de PostgreSQL (`admin_list_clients`, `admin_set_access`, `admin_review_payment`, `admin_delete_user`, `admin_set_password`, `admin_send_message`, `admin_list_messages`, `admin_delete_message`) que rechazan a quien no sea administrador. No se necesita ninguna clave secreta en el servidor.

### Agregar un administrador

En el *SQL Editor* de Supabase:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'correo@ejemplo.com';
```

Los administradores nunca quedan bloqueados por la prueba gratuita.

## Resumen quincenal (puntaje de 1 a 100)

Al cerrar cada quincena (del 1 al 15 y del 16 a fin de mes) WORKY calcula un puntaje en `src/lib/score.ts`:

| Componente | Puntos | Cómo se mide |
|---|---|---|
| Ahorro | 30 | (ingresos − gastos) / ingresos de la quincena; 20% o más = puntaje completo |
| Control de gastos | 25 | gasto del mes hasta el cierre de la quincena vs. presupuesto mensual (si no hay presupuestos: gastos / ingresos) |
| Metas de ahorro | 25 | aportes de la quincena vs. lo que cada meta necesita por quincena para llegar a su fecha |
| Hábitos | 10 | días cumplidos / días posibles |
| Tareas | 10 | tareas con fecha en la quincena completadas |

Los componentes sin datos se excluyen y el resto se re-escala. La página `/resumen` muestra el puntaje, el desglose, el avance de cada meta, recomendaciones y la evolución de las últimas quincenas. El Dashboard muestra la última quincena cerrada con una etiqueta "Nuevo" hasta que se abre el resumen.

## Cierre del día por voz

En **Cierre del día** (`/cierre`, también desde el Dashboard) el usuario cuenta su día hablando o escribiendo, y WORKY lo convierte en registros:

1. **Grabar:** botón de micrófono con el reconocimiento de voz del navegador (`es-CL`, `src/hooks/useSpeech.ts`). Si el navegador no tiene dictado (p. ej. Firefox) se escribe o pega el texto. El texto queda guardado localmente hasta ordenarlo.
2. **Entender:** `src/lib/voice/parse.ts` separa varias acciones en una misma frase y reconoce, sin servicios externos:
   - montos coloquiales: lucas, luca y media, gamba (100), quina (500), palo / medio palo, "5k", "$5.000", "veinticinco mil quinientos";
   - fechas y horas: hoy, ayer, anteayer, mañana, pasado mañana, "el viernes", "el 15", "el 5 de enero", "a las 5 de la tarde", "8 y media", mediodía;
   - gastos (gasté, pagué, compré, eché, cargué…), ingresos (me pagaron, me depositaron, vendí, me devolvieron…), eventos (tengo, recuérdame, hay que, reunión, cita, cumpleaños…) y hábitos (los del usuario por nombre, o fui al gym, leí, medité…);
   - categoría por palabras clave chilenas (bencina, Bip, Líder, carrete, gastos comunes, farmacia…).
3. **Revisar:** vista previa agrupada en Gastos, Ingresos, Hábitos y Eventos. Cada ítem se puede editar, cambiar de tipo o quitar; también se pueden agregar ítems a mano.
4. **Guardar:** cada ítem va a su tabla (`expenses`, `incomes`, `events`, `habit_logs`; los hábitos nuevos se crean en `habits`) con las mismas políticas RLS de siempre.

Migración: `20261201000003_event_time.sql` agrega la hora opcional (`events.time`), que también se puede editar en el Calendario.

## App en el celular (PWA)

WORKY se puede instalar como app desde el navegador, sin App Store ni Play Store: queda con su ícono en la pantalla de inicio y abre directo en `/dashboard`, en pantalla completa.

- `src/app/manifest.ts` (nombre, colores, íconos en `public/icon-*.png`, accesos directos), `src/app/apple-icon.png` para iPhone y `public/sw.js` (service worker mínimo, sin caché).
- **`/instalar`**: página pública con el botón *Instalar WORKY* (Chrome/Edge en Android y computador) o los pasos para iPhone (Compartir → Agregar a inicio). Es el enlace para compartir con clientes.
- También está en **Configuración → App en tu celular**, y en el celular aparece un aviso que se puede cerrar.

## Invita y gana (referidos)

Cada usuario tiene un código (`profiles.referral_code`) y un enlace corto `/r/CODIGO` que lleva a `/registro?ref=CODIGO`. La página **Invita y gana** (`/invita`) muestra el enlace, botones para copiar, WhatsApp y compartir, y cuántos amigos se registraron, cuántos pagaron y cuántos meses ganó.

- Registro con correo: el código viaja en los metadatos y `handle_new_user` guarda `referred_by`.
- Registro con Google/Apple: el código queda en el navegador y la app llama a `claim_referral()` tras el primer ingreso (solo cuentas nuevas, nunca propias).
- **Premio:** cuando un administrador activa o aprueba el pago de un invitado (`admin_set_access` → `grant_referral_reward`), quien lo invitó recibe **1 mes gratis**, una sola vez por amigo, sumado al final de su plan o de su prueba, más un mensaje dentro de la app. Los meses regalados no generan premios en cadena.
- El cliente no puede editar `referred_by` ni el premio (permisos por columna). Migración: `20261206000001_referrals.sql`.

## Cumplimiento legal (Chile)

- **Términos y privacidad** (`/terminos`, `/privacidad`): Ley 19.496 (consumidor) y Leyes 19.628 / 21.719 (datos personales). Versión vigente en `src/lib/legal.ts` (`TERMS_VERSION`); al cambiarla, todos deben aceptar de nuevo.
- **Aceptación**: casilla obligatoria al registrarse (mayor de 18) y ventana bloqueante en la app para cuentas con Google/Apple o versiones antiguas (`accept_terms`).
- **Retracto**: no aplica una vez activado el mes pagado (hay 7 días de prueba). Se informa y se acepta antes de cada aviso de pago (`withdrawal_notice_accepted`).
- **Boleta**: el admin anota el N° de boleta del SII al aprobar un pago; el cliente lo ve en Suscripción.
- **Derechos ARCOP**: Configuración → Tus datos y privacidad (descarga JSON, solicitudes/reclamos, eliminar cuenta). El admin responde en /admin (plazo 30 días).
- **Bitácora**: toda acción del admin queda en `admin_audit` (visible en /admin, no editable).
- **Identidad del responsable**: variables `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_LEGAL_RUT`, `NEXT_PUBLIC_LEGAL_ADDRESS` (se muestran en pies de página y textos legales).
- Documentos internos: `docs/legal/`.

## Modo oscuro y bienvenida guiada

- **Modo oscuro**: tokens de color en `src/app/globals.css` (claro por defecto, oscuro con `prefers-color-scheme` o `data-theme="dark"` en `<html>`). Preferencia en `localStorage` (`worky-theme`), aplicada antes de pintar por `THEME_BOOT_SCRIPT` (`src/lib/theme.ts`). Selector en Configuración → Apariencia y botón luna/sol en el menú. Usa `text-on-ink` sobre `bg-ink` y `bg-scrim` en fondos de ventanas.
- **Bienvenida guiada** (`src/components/onboarding/WelcomeWizard.tsx`): solo la primera vez; pregunta sueldo y metas, y crea el ingreso y la meta de ahorro.
- **Tus primeros pasos** (`FirstSteps.tsx`, en el Dashboard): gasto, presupuesto, sueldo, meta, cierre del día y agregar a la pantalla de inicio; se marcan solos. Estado en `profiles.onboarding` (claves `welcome`, `close`, `app`, `hidden`) vía `onboarding_mark()`. Migración `20261208000001_onboarding.sql`.

## Recordatorios de pago

Cuando a un cliente le quedan 5 días o menos (prueba o plan), ve un aviso dentro de la app con el enlace para pagar. En el panel, el filtro *Por vencer* muestra quiénes están por vencer.

## Contraseñas olvidadas

No se envían correos automáticos. La página *¿Olvidaste tu contraseña?* le pide al cliente que escriba a `NEXT_PUBLIC_CONTACT_EMAIL` **desde el correo de su cuenta**, indicando la nueva contraseña que quiere. El administrador verifica el remitente y la asigna en el panel **Clientes** (ícono de llave, función `admin_set_password`).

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
