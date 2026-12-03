import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Definir nova senha — Protocolo Bruce Wayne" },
      { name: "description", content: "Defina uma nova senha para sua conta no Protocolo Bruce Wayne." },
      { property: "og:title", content: "Definir nova senha — Protocolo Bruce Wayne" },
      { property: "og:description", content: "Defina uma nova senha para sua conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (password.length < 6) {
      setErr("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setErr("As senhas não coincidem.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      setTimeout(() => void navigate({ to: "/" }), 1200);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Não foi possível atualizar a senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bw-bg px-4 text-bw-ink">
      <div className="bw-panel w-full max-w-[420px]">
        <h2>Definir nova senha</h2>
        <p className="d">Escolha uma nova senha para sua conta no Protocolo Bruce Wayne.</p>
        {done ? (
          <p className="text-bw-ok">Senha atualizada com sucesso. Redirecionando…</p>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-3">
            <label className="bw-field">
              Nova senha
              <input
                type="password"
                className="bw-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </label>
            <label className="bw-field">
              Confirmar senha
              <input
                type="password"
                className="bw-input"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                minLength={6}
                required
              />
            </label>
            {err && <p className="m-0 text-[13px] text-bw-danger">{err}</p>}
            <div className="flex items-center justify-between gap-2 pt-1">
              <Link to="/" className="bw-btn ghost sm">
                Voltar
              </Link>
              <button type="submit" className="bw-btn pri" disabled={loading}>
                {loading ? "Salvando…" : "Salvar senha"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}