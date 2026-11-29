export function AuthCard({ title, subtitle, children, footer }: {
  title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <>
      <div className="rounded-2xl border border-line bg-surface p-7 shadow-soft sm:p-8">
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
        <div className="mt-7">{children}</div>
      </div>
      {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
    </>
  );
}

export function authErrorMessage(msg: string) {
  if (/Invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/Email not confirmed/i.test(msg)) return "Debes confirmar tu correo antes de ingresar. Revisa tu bandeja de entrada.";
  if (/User already registered/i.test(msg)) return "Ya existe una cuenta con este correo.";
  if (/Password should be at least/i.test(msg)) return "La contraseña debe tener al menos 8 caracteres.";
  if (/rate limit|too many/i.test(msg)) return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  if (/same.*password|different from the old/i.test(msg)) return "La nueva contraseña debe ser distinta a la anterior.";
  return msg;
}
