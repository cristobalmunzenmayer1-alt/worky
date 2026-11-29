import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { emailConfigured, reminderEmail, sendEmail } from "@/lib/email";
import { publicEnv, trialDays } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Tarea diaria (Vercel Cron): envía recordatorios de pago a clientes cuya prueba
 * o plan vence en ≤3 días o venció hace ≤7 días. Cada vencimiento se recuerda
 * una sola vez por tipo. Protegida con CRON_SECRET (Vercel lo envía como Bearer).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!emailConfigured()) {
    return NextResponse.json({ ok: true, sent: 0, skipped: "Correo no configurado (GMAIL_USER / GMAIL_APP_PASSWORD)" });
  }

  const { supabaseUrl, supabaseAnonKey, appUrl } = publicEnv();
  const sb = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });

  const [due, bank] = await Promise.all([
    sb.rpc("cron_due_reminders", { p_token: secret, p_trial_days: trialDays() }),
    sb.rpc("cron_bank_details", { p_token: secret }),
  ]);
  if (due.error) return NextResponse.json({ error: due.error.message }, { status: 500 });

  const bankRow = Array.isArray(bank.data) ? bank.data[0] ?? null : null;
  const rows = (due.data ?? []) as { user_id: string; email: string; full_name: string | null; kind: string; due_at: string }[];
  let sent = 0;
  const failed: string[] = [];

  for (const r of rows.slice(0, 80)) {
    try {
      const mail = reminderEmail({ name: r.full_name, kind: r.kind, dueAt: r.due_at, appUrl: appUrl || new URL(req.url).origin, bank: bankRow });
      await sendEmail(r.email, mail.subject, mail.html, mail.text);
      await sb.rpc("cron_mark_reminded", { p_token: secret, p_user: r.user_id, p_kind: r.kind, p_due: r.due_at });
      sent++;
    } catch (e) {
      console.error("recordatorio fallido", r.user_id, e instanceof Error ? e.message : e);
      failed.push(r.user_id);
    }
  }
  return NextResponse.json({ ok: true, pending: rows.length, sent, failed: failed.length });
}
