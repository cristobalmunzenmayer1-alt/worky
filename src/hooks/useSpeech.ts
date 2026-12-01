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
}
type SRCtor = new () => SR;

function getCtor(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "Tu navegador bloqueó el micrófono. Permite el acceso al micrófono para este sitio y vuelve a intentarlo.",
  "service-not-allowed": "Tu navegador no permite el dictado aquí. Puedes escribir tu día en el cuadro de texto.",
  "audio-capture": "No encontramos un micrófono. Revisa que esté conectado.",
  network: "El dictado necesita conexión a internet. Revisa tu conexión o escribe tu día.",
  "language-not-supported": "Tu navegador no tiene dictado en español. Puedes escribir tu día.",
};

/**
 * Dictado con el reconocimiento de voz del navegador (es-CL).
 * Entrega el texto definitivo por `onFinal` y el texto provisional en `interim`.
 */
export function useSpeech(onFinal: (text: string) => void) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<SR | null>(null);
  const wanted = useRef(false);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  useEffect(() => { setSupported(!!getCtor()); return () => { wanted.current = false; rec.current?.abort(); }; }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) { setSupported(false); return; }
    setError(null);
    const r = new Ctor();
    r.lang = "es-CL";
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? "";
        if (res.isFinal) { if (t.trim()) cb.current(t.trim()); } else live += t;
      }
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wanted.current = false;
      setError(ERRORS[e.error] ?? "No pudimos usar el micrófono. Puedes escribir tu día en el cuadro de texto.");
    };
    // Algunos navegadores cortan el dictado tras un silencio: se reanuda mientras el usuario no lo detenga.
    r.onend = () => {
      setInterim("");
      if (wanted.current) { try { r.start(); return; } catch { /* sigue abajo */ } }
      wanted.current = false;
      setListening(false);
    };
    rec.current = r;
    wanted.current = true;
    try { r.start(); setListening(true); } catch { wanted.current = false; setError("No pudimos iniciar el micrófono."); }
  }, []);

  const stop = useCallback(() => {
    wanted.current = false;
    rec.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, interim, error, start, stop };
}
