import type { Metadata } from "next";
import { Contact, LegalPage, Responsible } from "@/components/legal/LegalPage";
import { TERMS_UPDATED_LABEL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Cómo WORKY trata tus datos personales y cómo ejercer tus derechos.",
  alternates: { canonical: "/privacidad" },
};

export default function Privacy() {
  return (
    <LegalPage title="Política de privacidad" updated={TERMS_UPDATED_LABEL}>
      <section>
        <p>Esta política explica cómo tratamos tus datos personales conforme a la Ley N° 19.628 sobre Protección de la Vida Privada y a la Ley N° 21.719, que la modifica y crea la Agencia de Protección de Datos Personales.</p>
      </section>

      <section>
        <h2>1. Responsable del tratamiento</h2>
        <Responsible />
      </section>

      <section>
        <h2>2. Qué datos tratamos</h2>
        <ul>
          <li><b>Cuenta:</b> nombre, correo, contraseña (guardada cifrada, nunca la vemos), fecha de registro y versión de términos aceptada. Si entras con Google o Apple, recibimos tu nombre y correo de ese proveedor.</li>
          <li><b>Contenido que ingresas:</b> gastos, ingresos, presupuestos, metas de ahorro, eventos, objetivos, hábitos y tareas. Pueden revelar aspectos de tu situación económica; los tratamos con especial reserva.</li>
          <li><b>Pagos:</b> montos, fechas y comentarios de tus avisos de transferencia, y número de boleta.</li>
          <li><b>Invitaciones:</b> tu código de invitación y quién te invitó, si corresponde.</li>
          <li><b>Comunicaciones:</b> mensajes que te enviamos y solicitudes o reclamos que nos haces.</li>
          <li><b>Datos técnicos mínimos:</b> registros de acceso y seguridad que generan nuestros proveedores (dirección IP, navegador).</li>
        </ul>
        <p className="mt-2">No vendemos tus datos, no hacemos publicidad con ellos ni los usamos para perfilarte con fines comerciales. No pedimos ni guardamos claves bancarias ni datos de tarjetas.</p>
      </section>

      <section>
        <h2>3. Para qué los usamos y con qué base legal</h2>
        <ul>
          <li><b>Prestar el servicio</b> (guardar y mostrarte tu información, estadísticas, recordatorios): ejecución del contrato que aceptas al registrarte.</li>
          <li><b>Cobrar y emitir boletas</b>: ejecución del contrato y cumplimiento de obligaciones tributarias.</li>
          <li><b>Soporte, avisos sobre tu cuenta y atención de solicitudes</b>: ejecución del contrato y cumplimiento legal.</li>
          <li><b>Seguridad, prevención de abusos y registro de acciones administrativas</b>: interés legítimo en proteger el servicio y tus datos.</li>
          <li><b>Programa de invitaciones</b>: ejecución de las bases del programa, que aceptas al usarlo.</li>
        </ul>
      </section>

      <section>
        <h2>4. Quién más accede (encargados) y transferencias internacionales</h2>
        <p>Usamos proveedores que tratan datos por nuestra cuenta, bajo contrato y con medidas de seguridad:</p>
        <ul>
          <li><b>Supabase</b>: base de datos y autenticación. Servidores en São Paulo, Brasil.</li>
          <li><b>Vercel</b>: alojamiento de la aplicación. Puede procesar solicitudes desde Estados Unidos u otros países.</li>
          <li><b>Google / Apple</b>: solo si eliges entrar con esas cuentas.</li>
          <li><b>Tu navegador</b>: si usas el dictado por voz, el reconocimiento lo hace el servicio de voz de tu navegador o sistema operativo (por ejemplo, Google o Apple); WORKY solo recibe el texto resultante.</li>
        </ul>
        <p className="mt-2">Esto implica transferencias internacionales de datos, que se realizan a proveedores que ofrecen garantías adecuadas de protección. El equipo de WORKY, en la administración, solo ve tu nombre, correo, estado del plan y avisos de pago; no ve tus movimientos, tareas ni notas.</p>
      </section>

      <section>
        <h2>5. Cuánto tiempo los guardamos</h2>
        <ul>
          <li>Tu contenido y tu cuenta: mientras tu cuenta exista. Si eliminas tu cuenta, se borran de inmediato y de forma permanente (los respaldos del proveedor se sobrescriben en su ciclo normal).</li>
          <li>Cuentas sin pago y sin uso por más de 24 meses: podremos eliminarlas, previo aviso.</li>
          <li>Boletas y datos tributarios: el plazo que exige la ley tributaria (las boletas quedan en el SII).</li>
          <li>Registro de acciones administrativas y de eliminaciones: hasta 5 años, solo con correo, fecha y tipo de acción.</li>
        </ul>
      </section>

      <section>
        <h2>6. Cookies y almacenamiento local</h2>
        <p>Solo usamos cookies técnicas, necesarias para mantener tu sesión iniciada, y almacenamiento local del navegador para preferencias (por ejemplo, si cerraste un aviso o un código de invitación pendiente). No usamos cookies de publicidad ni de analítica de terceros.</p>
      </section>

      <section>
        <h2>7. Seguridad</h2>
        <p>Conexión cifrada (HTTPS), contraseñas cifradas, reglas de acceso a nivel de base de datos para que cada usuario solo pueda leer sus propios datos, acceso administrativo restringido y registrado. Si ocurre una brecha de seguridad que afecte tus datos, la informaremos a la Agencia de Protección de Datos Personales y a ti, cuando corresponda, sin dilaciones indebidas.</p>
      </section>

      <section>
        <h2>8. Tus derechos</h2>
        <p>Tienes derecho de <b>acceso, rectificación, supresión, oposición, portabilidad y bloqueo</b> de tus datos. Puedes ejercerlos:</p>
        <ul>
          <li>Directamente en <b>Configuración → Tus datos y privacidad</b>: descargar todos tus datos, enviar una solicitud o eliminar tu cuenta.</li>
          <li>Escribiendo a <Contact />.</li>
        </ul>
        <p className="mt-2">Respondemos en un plazo máximo de 30 días corridos. Es gratuito. Si no quedas conforme con nuestra respuesta, puedes reclamar ante la Agencia de Protección de Datos Personales.</p>
      </section>

      <section>
        <h2>9. Menores de edad</h2>
        <p>WORKY es solo para mayores de 18 años. Si detectamos una cuenta de un menor, la eliminaremos.</p>
      </section>

      <section>
        <h2>10. Cambios</h2>
        <p>Si cambiamos esta política te avisaremos en la app y te pediremos aceptar la nueva versión. La fecha de la última actualización está al inicio de esta página.</p>
      </section>
    </LegalPage>
  );
}
