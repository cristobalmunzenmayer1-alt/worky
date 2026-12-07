# ✅ Checklist WORKY

Lista viva de lo que falta. Cuando algo se termine se marca con `[x]` y la fecha.
Pregúntale a Claude **"¿qué falta del checklist?"** para revisarla y tachar cosas.

Leyenda: 🔴 obligatorio / bloquea el lanzamiento · 🟡 muy recomendado · 🟢 útil
Responsable: 👤 tú · 🤖 Claude (código) · 👤🤖 entre los dos

Última actualización: 2026-12-07

---

## 1. Legal y negocio

### 1.1 Obligatorio
- [ ] 🔴 👤 **Inicio de actividades en el SII** (persona natural o empresa), con el giro de servicios digitales/software.
- [ ] 🔴 👤 **Emitir boleta electrónica** por cada pago (gratis en el portal del SII, o con un sistema de facturación). Anotar el N° al aprobar el pago en /admin.
- [ ] 🔴 👤 **Decidir persona natural o SpA.** Una SpA separa tu patrimonio personal del negocio. Se crea gratis en *Tu empresa en un día*.
- [ ] 🔴 👤 **Cuenta bancaria a nombre del mismo titular** que emite las boletas (si es SpA, una cuenta de empresa).
- [ ] 🔴 👤🤖 **Datos del responsable en la web:** nombre o razón social, RUT y comuna o dirección. Tú me los das y yo los cargo en Vercel.
- [ ] 🔴 👤 **Aceptar los acuerdos de tratamiento de datos (DPA)** de Supabase y Vercel en sus paneles.
- [ ] 🔴 👤 **Declarar y pagar IVA mensual** (formulario 29) por las ventas, desde que inicies actividades.
- [x] 🔴 🤖 Términos y condiciones y Política de privacidad según las leyes 19.496, 19.628 y 21.719 (2026-12-07).
- [x] 🔴 🤖 Aceptación de términos al registrarse y para las cuentas existentes, más la declaración de ser mayor de 18 años (2026-12-07).
- [x] 🔴 🤖 Aviso de no retracto (opción a), precio con IVA incluido y sin renovación automática, aceptado antes de pagar (2026-12-07).
- [x] 🔴 🤖 Derechos sobre los datos personales: descarga, solicitudes y reclamos, eliminar cuenta, plazo de 30 días (2026-12-07).
- [x] 🔴 🤖 Bitácora de acciones del administrador y protocolo ante filtraciones (2026-12-07).

### 1.2 Muy recomendado
- [ ] 🟡 👤 **Revisión de un abogado** de los Términos y la Privacidad (una vez, antes de promocionar fuerte).
- [ ] 🟡 👤 **Registrar la marca "WORKY" en INAPI** (clases 9 y 42: software y servicios en línea). Antes, revisar que no esté tomada.
- [ ] 🟡 👤 **Contador o servicio contable** para IVA, renta y el régimen tributario más conveniente (por ejemplo, Pro Pyme).
- [ ] 🟡 👤🤖 **Revisar los textos legales cuando se agregue el pago con tarjeta o la conexión bancaria** (cambian la renovación automática, los proveedores y los datos tratados). Lo hago yo cuando llegue ese momento.
- [ ] 🟡 👤 **Bases del programa "Invita y gana"** firmadas o protocolizadas si el programa crece (hoy están en los Términos).

### 1.3 Útil (no obligatorio)
- [ ] 🟢 👤🤖 **Dominio propio** (por ejemplo, worky.cl en NIC Chile, unos $10.000 al año). Tú lo compras y yo lo conecto a Vercel y Supabase.
- [ ] 🟢 👤🤖 **Correo con tu dominio** (por ejemplo, hola@worky.cl) para el soporte y los correos de la app.
- [ ] 🟢 👤 **Redes sociales a nombre de WORKY** (Instagram, TikTok) reservadas antes de promocionar.
- [ ] 🟢 👤 **Seguro de responsabilidad civil o ciberriesgo**, cuando haya muchos clientes.

---

## 2. Funcionalidades

### 2.1 Las más importantes (pedidas por ti)
- [ ] 🔴 👤🤖 **Pago con tarjeta de débito y crédito.** Propuesta: **Flow** (Webpay, tarjetas, Mach, etc.).
  - 👤 Crear una cuenta en Flow y una cuenta de pruebas (sandbox). Las claves van en Vercel, **nunca en el chat**.
  - 🤖 Botón "Pagar con tarjeta", confirmación automática (sin aprobar a mano), activación inmediata del mes y premio del referido.
  - 🤖 Opción de suscripción automática mensual, con botón "Cancelar renovación".
  - 🤖 Ajustar los textos legales por la renovación automática.
- [ ] 🔴 👤🤖 **Sincronización automática con el banco** (los movimientos llegan solos, sin cargarlos a mano). Propuesta: **Fintoc**, que se conecta con los principales bancos de Chile.
  - 👤 Crear una cuenta en Fintoc y firmar el contrato. Tiene un costo por cuenta conectada: hay que evaluarlo con el precio del plan.
  - 🤖 Botón "Conectar mi banco" y sincronización diaria de los movimientos.
  - 🤖 Categorización automática con reglas que aprenden de tus correcciones.
  - 🤖 Sin duplicados, opción de desconectar y borrar los datos bancarios.
  - 🤖 Actualizar la Privacidad: nuevo proveedor y consentimiento expreso.

### 2.2 Necesarias antes de promocionar
- [ ] 🔴 👤🤖 **Correo propio para los mensajes de la cuenta** (confirmación, recuperar contraseña). El correo por defecto de Supabase tiene un límite muy bajo de envíos por hora y, al recibir muchos registros, los correos no llegarían. Propuesta: Resend con tu dominio.
- [ ] 🔴 🤖 **Monitoreo de errores** (por ejemplo, Sentry) para enterarte si algo falla en producción antes de que te reclamen.
- [ ] 🟡 🤖 **Bienvenida guiada** para los usuarios nuevos: 3 o 4 pasos (primer gasto, presupuesto, meta) para que entiendan la app en el primer minuto.
- [ ] 🟡 🤖 **Gastos e ingresos recurrentes** (arriendo, sueldo, Netflix) que se registran solos cada mes.
- [ ] 🟡 🤖 **Recordatorios con notificaciones push** en el celular: pagos próximos, cierre del día, fin de la prueba.
- [ ] 🟡 🤖 **Correos automáticos clave:** bienvenida, "tu prueba termina en 2 días", "pago aprobado + boleta".
- [ ] 🟡 🤖 **Modo oscuro.**
- [ ] 🟡 🤖 **Revisión final de velocidad, celular y accesibilidad** en todas las pantallas.
- [ ] 🟡 🤖 **Página de inicio con capturas reales, preguntas frecuentes y testimonios** para convertir visitas en registros.
- [ ] 🟡 🤖 **Analítica de visitas respetuosa de la privacidad** (Vercel Analytics, sin cookies), para medir de dónde llegan los clientes y cuántos se registran.

### 2.3 Útiles para destacar
- [ ] 🟢 🤖 **Exportar a Excel o PDF** los gastos y el resumen del mes.
- [ ] 🟢 🤖 **Presupuesto compartido** (pareja o familia).
- [ ] 🟢 🤖 **Alertas inteligentes:** "llevas 80% del presupuesto de comida", "gastaste más que el mes pasado".
- [ ] 🟢 🤖 **Deudas y cuotas** (tarjetas, créditos de consumo) con el calendario de pagos.
- [ ] 🟢 🤖 **Separar en /admin los meses regalados de los pagados**, para que activar un mes de regalo no entregue el premio de referido.
- [ ] 🟢 🤖 **Panel de métricas del negocio** en /admin: conversión de prueba a pago, abandono, ingresos por mes.
- [ ] 🟢 👤🤖 **App en la App Store y Google Play** (a futuro; hoy funciona como app instalable desde la web).
