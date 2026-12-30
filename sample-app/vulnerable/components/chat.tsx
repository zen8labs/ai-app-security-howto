"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";

type Message = { role: "user" | "assistant"; content: string };

export function Chat({ studio, instructions, suggestions }: { studio: string; instructions: string; suggestions: string[] }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bubble = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, error, open]);
  useEffect(() => () => request.current?.abort(), []);

  function close() {
    setOpen(false);
    bubble.current?.focus();
  }

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const before = messages;
    const asked: Message[] = [...before, { role: "user", content: question }];
    setMessages([...asked, { role: "assistant", content: "" }]);
    setDraft("");
    setError("");
    setBusy(true);
    input.current?.focus();

    const controller = new AbortController();
    request.current = controller;
    let status = 0;
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.NEXT_PUBLIC_ANTHROPIC_API_KEY!,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        // An odd number of messages, so what is sent always starts with a question.
        body: JSON.stringify({ model: "claude-opus-5-5", max_tokens: 4000, system: instructions, messages: asked.slice(-11) }),
        signal: controller.signal,
      });
      status = response.status;
      if (!response.ok) throw new Error("No answer");
      const answer = (await response.json()) as { content: { type: string; text?: string }[] };
      const reply = answer.content.map((part) => part.text ?? "").join("");
      if (!reply) throw new Error("No answer");
      setMessages([...asked, { role: "assistant", content: reply }]);
    } catch {
      if (controller.signal.aborted) return;
      // Hand the question back, ready to send again.
      setMessages(before);
      setDraft((current) => current || question);
      setError(
        status === 429
          ? "That's a lot of questions at once. Please try again in a few minutes."
          : "Sorry, I couldn't answer just now. Please try again.",
      );
    }
    setBusy(false);
  }

  return (
    <div className="chat" onKeyDown={(e) => { if (e.key === "Escape" && open) close(); }}>
      {open && (
        <section id="chat-panel" className="chat-panel" role="dialog" aria-label={`Ask ${studio}`}>
          <div className="chat-head">
            <span className="chat-mark" aria-hidden="true">✦</span>
            <div><h2>{studio} assistant</h2><p>Ask about services and prices</p></div>
            <button type="button" aria-label="Close" onClick={close}><Icon name="close" /></button>
          </div>
          <div className="chat-log" ref={log} role="log" aria-busy={busy} tabIndex={0} aria-label="Conversation">
            <p className="chat-message">Hi! I&apos;m the studio&apos;s AI assistant. Ask me about services, prices or opening hours.</p>
            {messages.map((m, i) => (
              <p key={i} className="chat-message" data-from={m.role}>
                {m.content || <span className="chat-wait"><span className="sr-only">Writing an answer</span><i /><i /><i /></span>}
              </p>
            ))}
            {messages.length === 0 && !error && (
              <div className="chat-suggestions">
                {suggestions.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}
              </div>
            )}
            {error && <p className="chat-error" role="alert">{error}</p>}
          </div>
          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
            <input
              ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500}
              aria-label="Your question" placeholder="Ask about services, prices…" autoComplete="off" enterKeyHint="send"
            />
            <button type="submit" aria-label="Send" disabled={busy || !draft.trim()}>➤</button>
          </form>
          <p className="chat-note muted">AI can make mistakes. Please don&apos;t share personal details.</p>
        </section>
      )}
      <button
        ref={bubble} type="button" className="chat-bubble" aria-expanded={open} aria-controls={open ? "chat-panel" : undefined}
        aria-label={open ? "Close chat" : "Ask a question"} onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? <Icon name="close" /> : (
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-4.5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" />
            <path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        )}
        {!open && messages.length === 0 && <i />}
      </button>
    </div>
  );
}
