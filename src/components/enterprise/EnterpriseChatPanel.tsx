import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Mic, MicOff, Send, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { renderMarkdown } from "@/lib/bw/markdown";
import { useEnterprise } from "@/lib/enterprise/context";
import { executeEnterpriseAiTool } from "@/lib/enterprise/enterprise.functions";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
  tools?: string[];
}

const QUICK_ACTIONS = [
  { label: "Desempenho comercial", prompt: "Consulte o módulo comercial e resuma o desempenho comercial atual da empresa." },
  { label: "Leads do dia", prompt: "Consulte os leads cadastrados no módulo comercial e destaque as prioridades." },
  { label: "Fluxo de caixa", prompt: "Consulte o módulo financeiro e resuma o fluxo de caixa, entradas, saídas e pendências." },
  { label: "Tarefas pendentes", prompt: "Consulte o módulo administrativo e liste as tarefas e projetos pendentes." },
];

function nowTimeLabel() {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function EnterpriseChatPanel({ displayName, onDataUpdated }: { displayName: string; onDataUpdated?: () => void }) {
  const { company, notify } = useEnterprise();
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      text: `Olá, ${displayName}. Sou o BRUCE. Como posso ajudar na gestão da sua empresa hoje?`,
      time: "Agora",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<{ stop: () => void } | null>(null);
  const toolFn = useServerFn(executeEnterpriseAiTool);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setMicSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function toggleVoice() {
    if (typeof window === "undefined") return;
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    type RecInstance = {
      lang: string;
      interimResults: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: new () => RecInstance;
      webkitSpeechRecognition?: new () => RecInstance;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      notify("Ditado por voz não suportado neste navegador.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function sendPrompt(rawText: string) {
    const text = rawText.trim();
    if (!text || busy || !company) return;
    setBusy(true);
    setInput("");

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text, time: nowTimeLabel() };
    const aiId = `a-${Date.now() + 1}`;
    const history = [...messages.filter((m) => m.id !== "welcome"), userMsg];
    setMessages((prev) => [...prev, userMsg, { id: aiId, role: "assistant", text: "", time: nowTimeLabel(), tools: [] }]);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error("Sessão expirada. Entre novamente.");

      const apiMessages: Array<{ role: "user" | "assistant"; content: string | Array<Record<string, unknown>> }> =
        history.slice(-10).map((m) => ({ role: m.role, content: m.text }));
      const system =
        "Você é o BRUCE AI Core operando na central executiva do BRUCE ENTERPRISE. " +
        "Responda em português brasileiro, de forma direta e executiva, sem inventar números. " +
        "Consulte sempre os dados reais via consultar_enterprise antes de informar indicadores.";

      let acc = "";
      const usedTools: string[] = [];
      for (let round = 0; round < 5; round++) {
        const resp = await fetch("/api/bruce", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            tier: "default",
            system,
            messages: apiMessages,
            enableTools: true,
            enterpriseCompanyId: company.id,
          }),
        });
        if (resp.status === 402) throw new Error("Créditos mensais de IA esgotados.");
        if (!resp.ok || !resp.body) throw new Error("Não foi possível consultar o BRUCE AI Core.");

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let roundText = "";
        const toolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const chunks = buf.split("\n\n");
          buf = chunks.pop() ?? "";
          for (const chunk of chunks) {
            const line = chunk.trim();
            if (!line.startsWith("data:")) continue;
            const ev = JSON.parse(line.slice(5).trim()) as Record<string, unknown>;
            if (ev["type"] === "text" && typeof ev["text"] === "string") {
              roundText += ev["text"];
              acc += ev["text"];
              setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, text: acc } : m)));
            } else if (ev["type"] === "tool_use") {
              toolCalls.push({ id: String(ev["id"]), name: String(ev["name"]), input: (ev["input"] as Record<string, unknown>) ?? {} });
            } else if (ev["type"] === "error") {
              throw new Error(String(ev["message"] || "Erro na resposta da IA."));
            }
          }
        }

        if (!toolCalls.length) break;
        const blocks: Array<Record<string, unknown>> = [];
        if (roundText) blocks.push({ type: "text", text: roundText });
        for (const tc of toolCalls) blocks.push({ type: "tool_use", id: tc.id, name: tc.name, input: tc.input });
        apiMessages.push({ role: "assistant", content: blocks });

        const results: Array<Record<string, unknown>> = [];
        for (const tc of toolCalls) {
          if (tc.name === "consultar_enterprise" || tc.name === "criar_registro_enterprise" || tc.name === "atualizar_registro_enterprise") {
            const res = await toolFn({ data: { tool: tc.name, input: tc.input, companyId: company.id } });
            usedTools.push(`${tc.name} (${String(tc.input["modulo"] ?? "resumo")})`);
            setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, tools: [...usedTools] } : m)));
            results.push({ type: "tool_result", tool_use_id: tc.id, content: res.output });
          } else {
            results.push({ type: "tool_result", tool_use_id: tc.id, content: "Ferramenta indisponível nesta tela.", is_error: true });
          }
        }
        apiMessages.push({ role: "user", content: results });
      }
      if (usedTools.length > 0) onDataUpdated?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao consultar o BRUCE.";
      setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, text: `Erro: ${message}` } : m)));
      notify(message);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

  return (
    <section aria-label="Chat central BRUCE AI" className="mb-8 rounded-2xl border border-bw-line2 bg-bw-panel p-4 sm:p-6">
      <div ref={scrollRef} className="flex max-h-[360px] flex-col gap-4 overflow-y-auto pr-1">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div key={msg.id} className={`flex gap-3 ${isUser ? "flex-row-reverse self-end" : "self-start"} max-w-full sm:max-w-[85%]`}>
              <div
                className={`flex h-9 w-9 flex-none items-center justify-center rounded-xl border ${
                  isUser ? "border-bw-ink bg-bw-ink text-bw-bg" : "border-bw-line2 bg-bw-bg text-bw-ink"
                }`}
              >
                {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              <div
                className={`min-w-0 rounded-2xl border px-4 py-3 text-[13.5px] leading-relaxed ${
                  isUser ? "border-bw-line2 bg-bw-soft text-bw-ink" : "border-bw-line bg-bw-bg text-bw-ink"
                }`}
              >
                {msg.tools && msg.tools.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {msg.tools.map((t, i) => (
                      <span key={`${t}-${i}`} className="rounded-full border border-bw-line2 bg-bw-panel px-2 py-0.5 text-[10.5px] text-bw-muted">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {msg.text ? (
                  isUser ? (
                    <p className="m-0 whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <div className="bw-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.text, [], { staticTasks: true }) }} />
                  )
                ) : (
                  <p className="m-0 text-bw-dim">Consultando dados reais da empresa…</p>
                )}
                <span className="mt-1.5 block text-[10.5px] text-bw-dim">{msg.time}</span>
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2 rounded-full border border-bw-line2 bg-bw-bg p-1.5 pl-3">
        {micSupported && (
          <button
            type="button"
            onClick={toggleVoice}
            title={listening ? "Parar voz" : "Ativar voz"}
            aria-label={listening ? "Parar ditado por voz" : "Ativar ditado por voz"}
            className={`flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full border-0 transition ${
              listening ? "bg-bw-ink text-bw-bg" : "bg-transparent text-bw-muted hover:bg-bw-panel hover:text-bw-ink"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="O que deseja fazer?"
          disabled={busy}
          autoComplete="off"
          className="min-w-0 flex-1 border-0 bg-transparent px-2 py-1.5 text-[14px] text-bw-ink outline-none placeholder:text-bw-dim"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="Enviar mensagem"
          className="flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-bw-ink text-bw-bg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {QUICK_ACTIONS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={busy}
            onClick={() => void sendPrompt(item.prompt)}
            className="cursor-pointer rounded-full border border-bw-line bg-bw-bg px-3.5 py-1.5 text-[12px] text-bw-muted transition hover:border-bw-ink hover:text-bw-ink disabled:opacity-50"
          >
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}