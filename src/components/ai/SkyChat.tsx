import { useState, useRef, useEffect, useMemo } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { MessageSquare, X, Send, Sparkles, AlertTriangle, RotateCcw, Square, Trash2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentOrgId } from "@/hooks/use-org";

export function SkyChat() {
  const [open, setOpen] = useState(false);
  const [orgId] = useCurrentOrgId();
  const [input, setInput] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Refs so the transport (created once) always reads the freshest values.
  const tokenRef = useRef<string | null>(null);
  const orgRef = useRef<string | null>(null);
  tokenRef.current = token;
  orgRef.current = orgId ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setToken(data.session?.access_token ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setToken(s?.access_token ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        headers: () => ({ Authorization: `Bearer ${tokenRef.current ?? ""}` }),
        body: () => ({ orgId: orgRef.current, token: tokenRef.current }),
      }),
    [],
  );

  const { messages, sendMessage, status, error, stop, setMessages, clearError } = useChat({ transport });


  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status, error]);

  const busy = status === "submitted" || status === "streaming";

  const ask = (text: string) => {
    clearError?.();
    setLastPrompt(text);
    sendMessage({ text });
  };

  const retry = () => {
    clearError?.();
    // Drop a trailing empty assistant turn, then resend the last user prompt.
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    const text =
      lastPrompt ??
      lastUser?.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();
    if (!text) return;
    setMessages(messages.filter((m) => m.role !== "assistant" || m.id !== messages.at(-1)?.id));
    sendMessage({ text });
  };

  if (!orgId || !token) return null;


  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open SkyTrack Copilot"
          className="fixed bottom-6 right-6 z-50 h-12 w-12 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105"
          style={{
            background: "linear-gradient(135deg, #0ea5e9, #00C2A8)",
            color: "white",
            boxShadow: "0 8px 24px rgba(14,165,233,0.4)",
          }}
        >
          <MessageSquare className="w-5 h-5" />
        </button>
      )}

      {open && (
        <div
          className="fixed bottom-6 right-6 z-50 w-[min(95vw,400px)] h-[min(80vh,600px)] flex flex-col rounded-lg overflow-hidden shadow-2xl"
          style={{
            background: "var(--bg-panel)",
            border: "1px solid var(--border-active)",
          }}
        >
          <div
            className="flex items-center justify-between px-3 py-2 border-b"
            style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <div className="font-display uppercase tracking-[0.12em] text-xs text-primary-fg">
                SkyTrack Copilot
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  onClick={() => { stop(); clearError?.(); setMessages([]); setLastPrompt(null); }}
                  aria-label="Clear conversation"
                  title="Clear conversation"
                  className="h-7 w-7 flex items-center justify-center text-secondary-fg hover:text-primary-fg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="h-7 w-7 flex items-center justify-center text-secondary-fg hover:text-primary-fg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.length === 0 && (
              <div className="text-secondary-fg text-xs space-y-2">
                <p className="font-mono uppercase tracking-wider text-[10px]">Try asking:</p>
                {[
                  "How many aircraft are AOG right now?",
                  "Give me a fleet performance summary",
                  "What's our crew availability today?",
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => ask(q)}
                    className="block w-full text-left px-2 py-1.5 rounded text-[12px] transition-colors hover:bg-elevated border"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m) => {
              const text = m.parts
                .map((p) => (p.type === "text" ? p.text : ""))
                .join("");
              return (
                <div
                  key={m.id}
                  className={`text-[13px] leading-relaxed ${m.role === "user" ? "text-primary-fg" : "text-secondary-fg"}`}
                >
                  <div className="font-mono uppercase tracking-wider text-[9px] mb-1 text-muted-fg">
                    {m.role === "user" ? "You" : "Copilot"}
                  </div>
                  <div
                    className="px-3 py-2 rounded prose prose-invert prose-sm max-w-none"
                    style={{
                      background: m.role === "user" ? "var(--bg-elevated)" : "transparent",
                      border: m.role === "assistant" ? "1px solid var(--border-subtle)" : "none",
                    }}
                  >
                    {text ? <ReactMarkdown>{text}</ReactMarkdown> : <span className="opacity-60">…</span>}
                  </div>
                </div>
              );
            })}
            {status === "submitted" && (
              <div className="flex items-center gap-1.5 text-xs text-muted-fg font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: "120ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: "240ms" }} />
                <span className="ml-1">Copilot is thinking…</span>
              </div>
            )}

            {error && (
              <div
                className="rounded-md p-3 text-[12px] space-y-2"
                style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.35)" }}
              >
                <div className="flex items-center gap-2 font-medium text-red-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Copilot couldn’t answer that
                </div>
                <p className="text-secondary-fg leading-relaxed">
                  {error.message?.slice(0, 240) || "The assistant service is temporarily unavailable."}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={retry}
                    className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium"
                    style={{ background: "var(--accent-primary)", color: "white" }}
                  >
                    <RotateCcw className="w-3 h-3" /> Try again
                  </button>
                  <button
                    onClick={() => clearError?.()}
                    className="rounded px-2 py-1 text-[11px] border text-secondary-fg hover:text-primary-fg"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!input.trim() || busy) return;
              ask(input.trim());
              setInput("");
            }}
            className="border-t p-2 flex gap-2"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <input
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about fleet, crew, cargo…"
              className="flex-1 bg-transparent text-sm px-2 py-1.5 focus:outline-none text-primary-fg"
            />
            {busy ? (
              <button
                type="button"
                onClick={() => stop()}
                className="h-8 w-8 flex items-center justify-center rounded border"
                style={{ borderColor: "var(--border-subtle)" }}
                aria-label="Stop generating"
                title="Stop generating"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="h-8 w-8 flex items-center justify-center rounded disabled:opacity-40"
                style={{ background: "var(--accent-primary)", color: "white" }}
                aria-label="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </form>

        </div>
      )}
    </>
  );
}
