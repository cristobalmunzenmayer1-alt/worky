"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, KeyRound, RotateCcw, Sparkles } from "lucide-react";
import { Alert, Button, Card, PageHeader, cn } from "@/components/ui/primitives";

interface Msg { role: "user" | "assistant"; content: string }

const SUGGESTIONS = [
  "¿En qué gasté más este mes?",
  "¿Cuánto puedo gastar todavía?",
  "¿Cómo puedo ahorrar para mi objetivo?",
  "¿Cuáles fueron mis gastos más importantes?",
  "¿Cómo se compara este mes con el anterior?",
];

export function AiChat({ configured }: { configured: boolean }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, loading]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const next = [...messages, { role: "user" as const, content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-20) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "No se pudo obtener respuesta.");
      setMessages([...next, { role: "assistant", content: body.reply }]);
    } catch (e) {
      setError((e as Error).message);
      setMessages(messages);
      setInput(q);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <>
      <PageHeader title="WORKY AI" description="Tu asistente financiero. Responde con base en tus registros reales."
        action={messages.length > 0 && <Button variant="ghost" size="sm" onClick={() => { setMessages([]); setError(null); }}><RotateCcw className="size-4" />Nueva conversación</Button>} />

      {!configured ? (
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 grid size-11 place-items-center rounded-xl border border-line bg-canvas text-muted"><KeyRound className="size-5" strokeWidth={1.75} /></div>
          <h2 className="font-semibold">WORKY AI aún no está activado</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            Falta configurar la clave de la API de IA en el servidor (<code className="rounded bg-black/[0.05] px-1 text-[12px]">ANTHROPIC_API_KEY</code>).
            El resto de WORKY funciona con normalidad.
          </p>
        </Card>
      ) : (
        <Card className="flex h-[calc(100dvh-15rem)] min-h-[460px] flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
            {messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center text-center animate-fade-in">
                <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-ink text-white shadow-lift"><Sparkles className="size-5" /></div>
                <h2 className="text-lg font-semibold">¿En qué te ayudo hoy?</h2>
                <p className="mt-1 text-sm text-muted">Analizo tus gastos, presupuestos y metas. Nunca invento datos.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-[13px] text-ink-2 transition hover:border-ink hover:text-ink">{s}</button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-2xl space-y-5">
                {messages.map((m, i) => (
                  <div key={i} className={cn("flex gap-3 animate-fade-in", m.role === "user" && "justify-end")}>
                    {m.role === "assistant" && <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-ink text-white"><Sparkles className="size-3.5" /></div>}
                    <div className={cn("max-w-[85%] whitespace-pre-wrap text-[14.5px] leading-relaxed",
                      m.role === "user" ? "rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-white" : "pt-0.5 text-ink")}>
                      {m.role === "assistant" ? <Rich text={m.content} /> : m.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex gap-3">
                    <div className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink text-white"><Sparkles className="size-3.5" /></div>
                    <div className="flex items-center gap-1 pt-2" aria-label="Pensando">
                      {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-faint" style={{ animationDelay: `${i * 120}ms` }} />)}
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>
            )}
          </div>
          <div className="border-t border-line bg-surface p-3 sm:p-4">
            {error && <div className="mx-auto mb-3 max-w-2xl"><Alert tone="negative">{error}</Alert></div>}
            <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="mx-auto flex max-w-2xl items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10">
              <textarea ref={inputRef} rows={1} value={input} maxLength={4000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
                placeholder="Pregunta sobre tus finanzas…" aria-label="Mensaje"
                className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-faint" />
              <Button type="submit" size="sm" className="size-9 rounded-xl p-0" disabled={!input.trim()} loading={loading} aria-label="Enviar">
                {!loading && <ArrowUp className="size-4" />}
              </Button>
            </form>
            <p className="mt-2 text-center text-[11px] text-faint">WORKY AI puede equivocarse. Verifica la información importante.</p>
          </div>
        </Card>
      )}
    </>
  );
}

/** Render mínimo y seguro de **negritas** y listas, sin HTML arbitrario. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        const bullet = /^\s*[-•*]\s+/.test(line);
        const clean = line.replace(/^\s*[-•*]\s+/, "").replace(/^#+\s*/, "");
        const parts = clean.split(/(\*\*[^*]+\*\*)/g).map((p, j) =>
          p.startsWith("**") && p.endsWith("**") ? <strong key={j} className="font-semibold">{p.slice(2, -2)}</strong> : <span key={j}>{p}</span>);
        if (!line.trim()) return <div key={i} className="h-2" />;
        return bullet ? <div key={i} className="flex gap-2 pl-1"><span className="text-faint">•</span><span>{parts}</span></div> : <div key={i}>{parts}</div>;
      })}
    </>
  );
}
