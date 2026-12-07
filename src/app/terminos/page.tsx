import type { Metadata } from "next";
import Link from "next/link";
import { Contact, LegalPage, Responsible } from "@/components/legal/LegalPage";
import { TERMS_UPDATED_LABEL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: "Condiciones de uso y contratación de WORKY, la app para organizar tus finanzas y tu vida.",
  alternates: { canonical: "/terminos" },
};

export default function Terms() {
  return (
    <LegalPage title="Términos y condiciones" updated={TERMS_UPDATED_LABEL}>
      <section>
        <h2>1. Quién presta el servicio</h2>
        <Responsible />
        <p className="mt-2">Estos términos se rigen por las leyes de Chile, en especial la Ley N° 19.496 sobre Protección de los Derechos de los Consumidores.</p>
      </section>

      <section>
        <h2>2. Qué es WORKY</h2>
        <p>WORKY es una aplicación web de organización personal para registrar gastos, ingresos, presupuestos, ahorros, eventos, objetivos, hábitos y tareas. Es una herramienta de registro y orden: <b>no es una entidad financiera</b>, no mueve dinero, no se conecta a tus cuentas bancarias y no entrega asesoría financiera, tributaria ni de inversión.</p>
      </section>

      <section>
        <h2>3. Cuenta</h2>
        <ul>
          <li>Debes ser mayor de 18 años.</li>
          <li>Debes entregar datos verdaderos y mantener tu contraseña en reserva. Eres responsable del uso de tu cuenta.</li>
          <li>Al registrarte aceptas expresamente estos términos y la <Link href="/privacidad" className="underline">Política de privacidad</Link>. Guardamos la fecha y la versión aceptada.</li>
          <li>Puedes eliminar tu cuenta cuando quieras desde Configuración → Tus datos y privacidad.</li>
        </ul>
      </section>

      <section>
        <h2>4. Prueba gratuita, precio y pago</h2>
        <ul>
          <li>Toda cuenta nueva tiene <b>7 días de prueba gratuita</b>, con todas las funciones y sin ingresar medios de pago.</li>
          <li>Luego, WORKY PRO cuesta <b>$9.999 CLP por mes, IVA incluido</b>. No hay costos adicionales.</li>
          <li>El pago se hace por transferencia bancaria a la cuenta indicada en la sección Suscripción. Al confirmar la transferencia activamos un mes de servicio y emitimos la boleta electrónica correspondiente.</li>
          <li><b>No hay renovación automática</b>: nunca te cobraremos sin que tú transfieras. Si no pagas, tu acceso se pausa al terminar el período, pero tus datos se conservan.</li>
          <li>Si cambiamos el precio te avisaremos con al menos 30 días de anticipación; el cambio no afecta períodos ya pagados.</li>
        </ul>
      </section>

      <section>
        <h2>5. Derecho de retracto</h2>
        <p>De acuerdo con el artículo 3 bis de la Ley N° 19.496, te informamos de forma previa, clara y destacada que <b>en WORKY no procede el derecho de retracto una vez activado un mes pagado</b>. Esto, porque el servicio se presta de forma inmediata y porque dispones de 7 días de prueba gratuita para evaluarlo antes de pagar. Esta condición se muestra y debe aceptarse antes de cada pago.</p>
        <p>Lo anterior no limita tus derechos legales: si el servicio no funciona o no corresponde a lo ofrecido, o si hubo un cobro erróneo, tienes derecho a la reparación, a la prestación correcta del servicio o a la devolución de lo pagado. Escríbenos a <Contact />.</p>
      </section>

      <section>
        <h2>6. Programa “Invita y gana”</h2>
        <ul>
          <li>Cada usuario tiene un enlace de invitación personal.</li>
          <li>Ganas <b>1 mes gratis</b> por cada amigo que se registre con tu enlace y pague al menos un mes de WORKY PRO. El mes se suma al final de tu plan o de tu prueba.</li>
          <li>El premio se entrega una sola vez por amigo, solo por pagos aprobados, y no es canjeable por dinero.</li>
          <li>No puedes invitarte a ti mismo ni crear cuentas falsas. El abuso del programa puede dar lugar a la anulación de los meses obtenidos.</li>
          <li>Si modificamos o terminamos el programa, respetaremos los meses ya ganados.</li>
        </ul>
      </section>

      <section>
        <h2>7. Uso aceptable</h2>
        <p>No puedes usar WORKY para fines ilícitos, intentar acceder a cuentas ajenas, vulnerar la seguridad del servicio ni sobrecargarlo de forma intencional. Podemos suspender cuentas que incumplan esta cláusula, informándote el motivo.</p>
      </section>

      <section>
        <h2>8. Soporte y acciones sobre tu cuenta</h2>
        <ul>
          <li>Podemos enviarte mensajes dentro de la app sobre tu cuenta, tu plan o el servicio. No enviamos publicidad de terceros.</li>
          <li>Si nos lo pides para recuperar tu acceso, podemos asignarte una contraseña temporal que debes cambiar después.</li>
          <li>Toda acción administrativa sobre tu cuenta (activar, desactivar, cambiar contraseña, eliminar, mensajes) queda registrada.</li>
          <li>El equipo de WORKY no ve tus movimientos financieros, tareas ni notas en la administración del servicio.</li>
        </ul>
      </section>

      <section>
        <h2>9. Disponibilidad y responsabilidad</h2>
        <p>Trabajamos para que WORKY esté disponible y tus datos seguros, con respaldos del proveedor de base de datos. Pueden ocurrir interrupciones por mantenimiento o fallas de proveedores; si una interrupción relevante es imputable a nosotros, te compensaremos con días de servicio proporcionales. Los cálculos y reportes de WORKY dependen de los datos que tú ingresas. Nada en estos términos limita la responsabilidad que la ley nos impone frente a los consumidores.</p>
      </section>

      <section>
        <h2>10. Término</h2>
        <p>Puedes dejar de usar WORKY en cualquier momento simplemente no renovando, o eliminar tu cuenta desde Configuración. Si eliminas tu cuenta antes de que termine un mes pagado, no se reembolsa el saldo, salvo que la eliminación se deba a una falla del servicio.</p>
      </section>

      <section>
        <h2>11. Cambios a estos términos</h2>
        <p>Si cambiamos estos términos te avisaremos dentro de la app y te pediremos aceptar la nueva versión antes de seguir usándola. Si no estás de acuerdo, puedes descargar tus datos y eliminar tu cuenta.</p>
      </section>

      <section>
        <h2>12. Reclamos</h2>
        <p>Puedes hacer reclamos desde Configuración → Tus datos y privacidad, o escribiendo a <Contact />. Respondemos en un máximo de 30 días. También puedes acudir al Servicio Nacional del Consumidor (<a className="underline" href="https://www.sernac.cl" target="_blank" rel="noreferrer">SERNAC</a>) o al Juzgado de Policía Local de tu comuna, conforme a la Ley N° 19.496.</p>
      </section>
    </LegalPage>
  );
}
