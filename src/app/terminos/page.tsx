import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: "Condiciones de uso de WORKY, la app para organizar tus finanzas y tu vida.",
  alternates: { canonical: "/terminos" },
};

export default function Terms() {
  return (
    <LegalPage title="Términos y condiciones" updated="29 de noviembre de 2026">
      <section>
        <h2>1. Qué es WORKY</h2>
        <p>WORKY es una aplicación web de organización personal que permite registrar gastos, ingresos, presupuestos, ahorros, eventos, objetivos, hábitos y tareas. Al crear una cuenta aceptas estos términos.</p>
      </section>
      <section>
        <h2>2. Cuenta</h2>
        <ul>
          <li>Debes entregar datos verdaderos y mantener tu contraseña en reserva.</li>
          <li>Eres responsable de la actividad realizada con tu cuenta.</li>
          <li>Debes ser mayor de 18 años o contar con autorización de tu representante legal.</li>
        </ul>
      </section>
      <section>
        <h2>3. Plan, precio y pago</h2>
        <ul>
          <li>Las cuentas nuevas incluyen un período de prueba gratuito.</li>
          <li>Después, el acceso requiere el plan WORKY PRO a $9.999 CLP mensuales, impuestos incluidos.</li>
          <li>El pago se realiza por transferencia bancaria a la cuenta indicada en la app. El plan se activa por un mes una vez confirmada la transferencia.</li>
          <li>Si el pago no se renueva, el acceso se suspende al terminar el período pagado. Tus datos se conservan y vuelves a tener acceso al pagar.</li>
          <li>Puedes dejar de usar WORKY cuando quieras; no hay renovación automática ni cobros sin tu transferencia.</li>
        </ul>
      </section>
      <section>
        <h2>4. Retracto y devoluciones</h2>
        <p>Por tratarse de un servicio digital que se activa de inmediato y que incluye un período de prueba gratuito para evaluarlo, no corresponde el derecho de retracto una vez activado el período pagado, salvo en los casos que establezca la Ley N° 19.496 sobre Protección de los Derechos de los Consumidores. Si hubo un error en el cobro, escríbenos y lo revisaremos.</p>
      </section>
      <section>
        <h2>5. Uso aceptable</h2>
        <p>No puedes usar WORKY para fines ilícitos, intentar acceder a datos de otras personas, vulnerar la seguridad del servicio ni sobrecargarlo de forma intencional. Podemos suspender cuentas que incumplan estas reglas.</p>
      </section>
      <section>
        <h2>6. Naturaleza de la información</h2>
        <p>WORKY es una herramienta de organización. Los cálculos, gráficos y resúmenes se basan en los datos que tú ingresas y no constituyen asesoría financiera, tributaria ni de inversión.</p>
      </section>
      <section>
        <h2>7. Disponibilidad</h2>
        <p>Trabajamos para que WORKY esté disponible y tus datos estén respaldados, pero el servicio puede tener interrupciones por mantenciones o causas ajenas. No respondemos por daños indirectos derivados de interrupciones, en la medida que la ley lo permita.</p>
      </section>
      <section>
        <h2>8. Término de la cuenta</h2>
        <p>Puedes solicitar la eliminación de tu cuenta y de todos tus datos en cualquier momento escribiéndonos. También podemos dar término a cuentas inactivas o que incumplan estos términos, avisándote previamente cuando sea posible.</p>
      </section>
      <section>
        <h2>9. Cambios</h2>
        <p>Podemos actualizar estos términos. Si los cambios son relevantes, te avisaremos en la app o por correo antes de que entren en vigencia.</p>
      </section>
      <section>
        <h2>10. Contacto y ley aplicable</h2>
        <p>Para consultas escríbenos a <Contact />. Estos términos se rigen por las leyes de la República de Chile.</p>
      </section>
    </LegalPage>
  );
}
