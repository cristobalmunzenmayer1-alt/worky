# Registro de actividades de tratamiento — WORKY

Documento interno (responsabilidad proactiva, Ley 21.719). Revisar cada vez que cambie la app o un proveedor.
Última revisión: 2026-12-07.

| Actividad | Datos | Finalidad | Base legal | Encargados / país | Conservación |
|---|---|---|---|---|---|
| Cuentas | nombre, correo, contraseña (hash), fecha y versión de términos | Acceso al servicio | Contrato | Supabase (Brasil), Google/Apple OAuth | Mientras exista la cuenta |
| Contenido del usuario | gastos, ingresos, presupuestos, ahorros, eventos, objetivos, hábitos, tareas | Prestar el servicio | Contrato | Supabase (Brasil), Vercel (EE.UU.) | Mientras exista la cuenta |
| Pagos | monto, fecha, comentario, N° boleta, aviso de retracto aceptado | Cobro y tributación | Contrato / obligación legal | Supabase; SII (boletas) | Cuenta + plazo tributario en SII |
| Invitaciones | código, quién invitó, fecha de premio | Programa “Invita y gana” | Contrato (bases) | Supabase | Mientras exista la cuenta |
| Mensajes y solicitudes | texto, estado, respuesta | Soporte y derechos ARCOP | Contrato / obligación legal | Supabase | Mientras exista la cuenta |
| Bitácora admin (`admin_audit`) | correo admin, acción, correo afectado, fecha | Seguridad y rendición de cuentas | Interés legítimo | Supabase | 5 años |

## Medidas de seguridad
- RLS en todas las tablas; cada usuario solo lee sus filas. El admin no puede leer contenido financiero.
- Funciones administrativas con `security definer` + `is_admin()`, todas registradas en `admin_audit` (sin acceso directo para nadie).
- HTTPS, contraseñas con hash (Supabase Auth), claves de servicio solo en variables de entorno.

## Derechos (ARCOP + portabilidad + bloqueo)
- Autoservicio: Configuración → Tus datos y privacidad (descarga JSON, solicitud, eliminar cuenta).
- Solicitudes en `privacy_requests`; el admin las ve y responde en /admin. **Plazo: 30 días corridos.**

## Pendientes del responsable
- Firmar/aceptar DPA de Supabase y Vercel (en sus paneles).
- Completar `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_LEGAL_RUT`, `NEXT_PUBLIC_LEGAL_ADDRESS` en Vercel.
