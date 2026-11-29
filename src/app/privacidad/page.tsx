import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Cómo WORKY trata y protege tus datos personales.",
  alternates: { canonical: "/privacidad" },
};

export default function Privacy() {
  return (
    <LegalPage title="Política de privacidad" updated="29 de noviembre de 2026">
      <section>
        <h2>1. Responsable</h2>
        <p>El responsable del tratamiento de tus datos es el titular de WORKY. Puedes contactarnos en <Contact />.</p>
      </section>
      <section>
        <h2>2. Qué datos tratamos</h2>
        <ul>
          <li><b>Datos de cuenta:</b> nombre, correo electrónico, contraseña (almacenada cifrada) y, si lo entregas, tu teléfono.</li>
          <li><b>Datos que registras:</b> gastos, ingresos, presupuestos, ahorros, eventos, objetivos, hábitos y tareas.</li>
          <li><b>Datos de pago:</b> monto, fecha y comentario de los avisos de transferencia que envías. No recibimos ni guardamos datos de tarjetas ni claves bancarias.</li>
          <li><b>Datos técnicos:</b> registros básicos necesarios para el funcionamiento y la seguridad del servicio.</li>
        </ul>
      </section>
      <section>
        <h2>3. Para qué los usamos</h2>
        <ul>
          <li>Prestarte el servicio y mostrarte tus resúmenes y estadísticas.</li>
          <li>Gestionar tu suscripción, verificar pagos y enviarte recordatorios de vencimiento por correo o WhatsApp.</li>
          <li>Atender tus consultas y mantener la seguridad de la plataforma.</li>
        </ul>
        <p>No vendemos tus datos ni los usamos para publicidad de terceros.</p>
      </section>
      <section>
        <h2>4. Base de licitud</h2>
        <p>Tratamos tus datos para ejecutar el contrato de servicio que aceptas al crear tu cuenta, con tu consentimiento cuando corresponde (por ejemplo, el teléfono opcional) y para cumplir obligaciones legales, conforme a la Ley N° 19.628 y la Ley N° 21.719 sobre protección de datos personales.</p>
      </section>
      <section>
        <h2>5. Con quién se comparten</h2>
        <p>Usamos proveedores que alojan el servicio por cuenta nuestra: Supabase (base de datos y autenticación, servidores en São Paulo, Brasil), Vercel (alojamiento web) y Google (envío de correos). Solo acceden a los datos necesarios para prestar su servicio.</p>
      </section>
      <section>
        <h2>6. Seguridad</h2>
        <p>Cada cuenta está aislada a nivel de base de datos: ninguna otra persona usuaria puede ver ni modificar tu información. Las conexiones van cifradas (HTTPS) y las contraseñas se guardan cifradas.</p>
      </section>
      <section>
        <h2>7. Conservación</h2>
        <p>Conservamos tus datos mientras tengas una cuenta. Si la eliminas, borramos tu información de forma permanente, salvo lo que debamos guardar por obligación legal (por ejemplo, registros tributarios de pagos).</p>
      </section>
      <section>
        <h2>8. Tus derechos</h2>
        <p>Puedes solicitar acceso, rectificación, eliminación, oposición y portabilidad de tus datos escribiéndonos a <Contact />. Responderemos dentro de los plazos legales. También puedes corregir tu nombre y teléfono directamente en Configuración.</p>
      </section>
      <section>
        <h2>9. Cambios</h2>
        <p>Si modificamos esta política de forma relevante, te lo informaremos en la app o por correo.</p>
      </section>
    </LegalPage>
  );
}
