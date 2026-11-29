import "server-only";
import nodemailer from "nodemailer";

/** Envío de correos con Gmail (contraseña de aplicación). Solo servidor. */
export function emailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

let transporter: nodemailer.Transporter | null = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string, text: string) {
  await getTransporter().sendMail({
    from: { name: "WORKY", address: process.env.GMAIL_USER! },
    to,
    subject,
    html,
    text,
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function reminderEmail(opts: {
  name: string | null; kind: string; dueAt: string; appUrl: string;
  bank: { bank: string; account_type: string; account_number: string; holder_name: string; holder_rut: string } | null;
}) {
  const first = opts.name?.split(" ")[0] ?? "";
  const due = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "America/Santiago" }).format(new Date(opts.dueAt));
  const isTrial = opts.kind.startsWith("trial");
  const ended = opts.kind.endsWith("ended");
  const subject = ended
    ? (isTrial ? "Tu prueba de WORKY terminó" : "Tu plan WORKY PRO venció")
    : (isTrial ? `Tu prueba de WORKY termina el ${due}` : `Tu plan WORKY PRO vence el ${due}`);
  const lead = ended
    ? `${isTrial ? "Tu prueba gratuita terminó" : "Tu plan WORKY PRO venció"} el ${due}. Tus datos están guardados: transfiere $9.999 para recuperar tu acceso.`
    : `${isTrial ? "Tu prueba gratuita termina" : "Tu plan WORKY PRO vence"} el ${due}. Para seguir usando WORKY sin interrupciones, transfiere $9.999.`;
  const link = `${opts.appUrl}/suscripcion`;
  const b = opts.bank?.account_number ? opts.bank : null;

  const text = [
    `Hola${first ? ` ${first}` : ""},`, "", lead, "",
    ...(b ? [`Banco: ${b.bank}`, `${b.account_type}: ${b.account_number}`, `Titular: ${b.holder_name}`, `RUT: ${b.holder_rut}`, `Monto: $9.999`, ""] : []),
    `Después de transferir, avísanos aquí: ${link}`, "", "Equipo WORKY",
  ].join("\n");

  const row = (k: string, v: string) => `<tr><td style="padding:6px 0;color:#71717a;font-size:13px">${esc(k)}</td><td style="padding:6px 0;text-align:right;font-weight:600;font-size:14px">${esc(v)}</td></tr>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f7f7f5;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111113">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border:1px solid #ececea;border-radius:16px;padding:32px">
<tr><td style="font-size:15px;font-weight:700;letter-spacing:.14em">WORKY</td></tr>
<tr><td style="padding-top:24px;font-size:20px;font-weight:600">${esc(subject)}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#3f3f46">Hola${first ? ` ${esc(first)}` : ""}, ${esc(lead)}</td></tr>
${b ? `<tr><td style="padding-top:20px"><table width="100%" style="border-top:1px solid #ececea;border-bottom:1px solid #ececea">
${row("Banco", b.bank)}${row(b.account_type || "Cuenta", b.account_number)}${row("Titular", b.holder_name)}${row("RUT", b.holder_rut)}${row("Monto", "$9.999")}</table></td></tr>` : ""}
<tr><td style="padding-top:24px"><a href="${esc(link)}" style="display:inline-block;background:#111113;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px">Avisar que transferí</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#a1a1aa">Recibes este correo porque tienes una cuenta en WORKY.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, text };
}
