"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Tipos mínimos de la Web Speech API (no vienen en lib.dom). */
interface SRAlternative { transcript: string }
interface SRResult { isFinal: boolean; 0: SRAlternative; length: number }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SRErrorEvent { error: string }
interface SR {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onaudiostart?: (() => void) | null;
}
type SRCtor = new () => SR;

function getCtor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** iPhone/iPad (todos sus navegadores usan el motor de Safari). */
export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
const isMobile = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
/** Navegadores internos de apps (Instagram, Facebook, WhatsApp, TikTok…): el micrófono no funciona ahí. */
export const isInAppBrowser = () =>
  typeof navigator !== "undefined" && /Instagram|FBAN|FBAV|FB_IAB|WhatsApp|TikTok|musical_ly|Line\/|Snapchat|; wv\)/i.test(navigator.userAgent);

const ERRORS: Record<string, string> = {
  "not-allowed": "El micrófono está bloqueado. Toca el candado junto a la dirección de la página, permite el micrófono y vuelve a intentarlo.",
  "service-not-allowed": "Este navegador no permite el dictado aquí. Abre WORKY en Chrome o Safari, o escribe tu día en el cuadro.",
  "audio-capture": "No encontramos un micrófono. Revisa que esté conectado y que otra app no lo esté usando.",
  network: "El dictado necesita internet. Revisa tu conexión o escribe tu día en el cuadro.",
  "language-not-supported": "Tu navegador no tiene dictado en español. Puedes escribir tu día en el cuadro.",
};

/** Une los resultados de una sesión. Algunos Android repiten el texto acumulado: se evita duplicarlo. */
function joinResults(e: SREvent): string {
  const parts: string[] = [];
  for (let i = 0; i < e.results.length; i++) {
    const t = (e.results[i]?.[0]?.transcript ?? "").trim();
    if (!t) continue;
    const last = parts[parts.length - 1];
    if (last && t.toLowerCase().startsWith(last.toLowerCase())) parts[parts.length - 1] = t;
    else if (last && last.toLowerCase().startsWith(t.toLowerCase())) continue;
    else parts.push(t);
  }
  return parts.join(" ");
}

/**
 * Dictado con el reconocimiento de voz del navegador (es-CL).
 * - `live`: lo que se está escuchando ahora (se muestra en vivo).
 * - `onCommit(texto)`: se llama con todo lo escuchado cuando termina cada frase o al detener,
 *   aunque el navegador nunca lo haya marcado como "definitivo" (pasa en iPhone y Android).
 */
export function useSpeech(onCommit: (text: string) => void) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [inApp, setInApp] = useState(false);
  const [listening, setListening] = useState(false);
  const [live, setLive] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [silent, setSilent] = useState(false);
  const rec = useRef<SR | null>(null);
  const wanted = useRef(false);
  const session = useRef("");
  const heard = useRef(false);
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cb = useRef(onCommit);
  cb.current = onCommit;

  useEffect(() => {
    setSupported(!!getCtor());
    setInApp(isInAppBrowser());
    return () => { wanted.current = false; rec.current?.abort(); if (silenceTimer.current) clearTimeout(silenceTimer.current); };
  }, []);

  /** Guarda lo escuchado en la sesión actual (una sola vez). */
  const commit = useCallback(() => {
    const t = session.current.trim();
    session.current = "";
    setLive("");
    if (t) cb.current(t);
  }, []);

  const begin = useCallback((r: SR) => {
    try { r.start(); return true; } catch { return false; }
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) { setSupported(false); return; }
    setError(null);
    setSilent(false);
    heard.current = false;
    session.current = "";
    rec.current?.abort();

    const r = new Ctor();
    r.lang = "es-CL";
    // En celulares el modo continuo falla o duplica texto: se escucha por frases y se reanuda solo.
    r.continuous = !isMobile();
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onspeechstart = () => { heard.current = true; setSilent(false); };
    r.onresult = (e) => {
      if (rec.current !== r) return;
      heard.current = true;
      setSilent(false);
      session.current = joinResults(e);
      setLive(session.current);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wanted.current = false;
      setError(ERRORS[e.error] ?? `No pudimos usar el micrófono (${e.error}). Puedes escribir tu día en el cuadro.`);
    };
    r.onend = () => {
      if (rec.current !== r) return; // ya se detuvo y se guardó en stop()
      commit();
      if (wanted.current && begin(r)) return;
      wanted.current = false;
      setListening(false);
      if (silenceTimer.current) clearTimeout(silenceTimer.current);
    };

    rec.current = r;
    wanted.current = true;
    if (!begin(r)) { wanted.current = false; setError("No pudimos iniciar el micrófono. Recarga la página e inténtalo de nuevo."); return; }
    setListening(true);
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    silenceTimer.current = setTimeout(() => { if (wanted.current && !heard.current) setSilent(true); }, 7000);
  }, [begin, commit]);

  const stop = useCallback(() => {
    wanted.current = false;
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    // Se guarda de inmediato lo escuchado: algunos navegadores nunca disparan el final.
    commit();
    const r = rec.current;
    rec.current = null;
    try { r?.stop(); } catch { /* ya detenido */ }
    setListening(false);
    setSilent(false);
  }, [commit]);

  return { supported, inApp, listening, live, error, silent, start, stop };
}
