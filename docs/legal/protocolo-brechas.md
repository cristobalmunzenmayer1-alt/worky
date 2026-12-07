# Protocolo ante brechas de seguridad — WORKY

1. **Contener (inmediato):** rotar claves en Supabase/Vercel, revocar sesiones (Supabase → Auth), desactivar la función o cuenta comprometida.
2. **Evaluar (24 h):** qué datos, cuántos titulares, desde cuándo. Revisar logs de Supabase/Vercel y `admin_audit`.
3. **Notificar:**
   - A la **Agencia de Protección de Datos Personales**, sin dilaciones indebidas, si hay riesgo razonable para los titulares.
   - A los **titulares afectados**, en lenguaje claro, cuando la brecha involucre datos sensibles, financieros o de menores, o pueda causar daño. Canal: mensaje en la app (`client_messages`) + correo.
   - Contenido: qué pasó, qué datos, qué hicimos, qué deben hacer ellos (p. ej., cambiar contraseña), contacto.
4. **Registrar:** fecha, descripción, datos afectados, medidas, notificaciones enviadas. Guardar este registro 5 años.
5. **Corregir y revisar:** causa raíz, cambios en el código o configuración, actualizar el registro de actividades.
