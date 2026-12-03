import { useState } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useBw } from "@/lib/bw/store";

function mapAuthError(raw: string): string {
  const msg = raw.toLowerCase();
  if (msg.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (msg.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar.";
  if (msg.includes("user already registered")) return "Este e-mail já está cadastrado.";
  if (msg.includes("password should be at least")) return "Use uma senha com pelo menos 6 caracteres.";
  return raw || "Não foi possível autenticar.";
}

export function AuthPanel({
  standalone = false,
  initialMode = "signin",
  initialEmail = "",
}: {
  standalone?: boolean;
  initialMode?: "signin" | "signup";
  initialEmail?: string;
}) {
  const { user, syncState, signOut, toast } = useBw();
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "reset">(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setInfo(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErr("Informe seu e-mail.");
      return;
    }
    setLoading(true);
    try {
      if (authMode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setInfo("Enviamos um link de verificação e criação de senha para o seu e-mail.");
      } else if (authMode === "signup") {
        if (password.length < 6) {
          setErr("Use uma senha com pelo menos 6 caracteres.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo("Conta criada. Verifique seu e-mail para confirmar o acesso e sincronizar seus dados.");
        } else {
          toast("Conta conectada e sincronizada");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
        toast("Sessão iniciada");
      }
    } catch (e2) {
      setErr(mapAuthError(e2 instanceof Error ? e2.message : ""));
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setErr(null);
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        setErr(result.error.message || "Falha ao entrar.");
      }
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Falha ao iniciar autenticação.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut();
  }

  if (user) {
    return (
      <div className="bw-panel">
        <h2>Conta conectada</h2>
        <p className="d">Seus estudos, rotina, memórias e conversas sincronizam automaticamente na nuvem.</p>
        <div className="bw-kv">
          <span>E-mail</span>
          <span>{user.email}</span>
        </div>
        <div className="bw-kv">
          <span>Sincronização</span>
          <span>{syncState === "saving" ? "Sincronizando…" : "Sincronizado"}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="bw-btn danger sm" onClick={handleSignOut}>
            Sair da conta
          </button>
        </div>
      </div>
    );
  }

  const switchMode = (next: "signin" | "signup" | "reset") => {
    setAuthMode(next);
    setErr(null);
    setInfo(null);
  };

  return (
    <div className={`bw-panel ${standalone ? "!rounded-2xl !border-bw-line2 !p-6 sm:!p-7" : ""}`}>
      {authMode === "reset" ? (
        <div className="mb-5">
          <button
            type="button"
            className="mb-3 inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[12.5px] text-bw-muted hover:text-bw-ink"
            onClick={() => switchMode("signin")}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para entrar
          </button>
          <h2 className="!m-0 !text-[18px]">Redefinir senha</h2>
          <p className="d !mt-1 !mb-0">
            Informe seu e-mail para receber o link de recuperação de acesso.
          </p>
        </div>
      ) : (
        <>
          <div
            className="mb-5 grid grid-cols-2 rounded-xl border border-bw-line bg-bw-bg p-1"
            role="tablist"
            aria-label="Modo de acesso"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "signin"}
              onClick={() => switchMode("signin")}
              className={`min-h-[38px] cursor-pointer rounded-lg border-0 text-[13.5px] font-medium transition ${
                authMode === "signin"
                  ? "bg-bw-ink text-bw-bg"
                  : "bg-transparent text-bw-muted hover:text-bw-ink"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === "signup"}
              onClick={() => switchMode("signup")}
              className={`min-h-[38px] cursor-pointer rounded-lg border-0 text-[13.5px] font-medium transition ${
                authMode === "signup"
                  ? "bg-bw-ink text-bw-bg"
                  : "bg-transparent text-bw-muted hover:text-bw-ink"
              }`}
            >
              Criar conta
            </button>
          </div>
          {!standalone && (
            <p className="d !mb-4">
              Entre ou crie sua conta para sincronizar páginas, rotina, memórias e conversas em qualquer aparelho.
            </p>
          )}
        </>
      )}

      <form onSubmit={handleEmailSubmit} className="grid gap-3.5">
        <label className="bw-field">
          <span>E-mail</span>
          <input
            type="email"
            className="bw-input !h-11"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
            autoComplete="email"
            required
          />
        </label>

        {authMode !== "reset" && (
          <div className="bw-field">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="bw-auth-password" className="text-[13px] text-bw-muted">
                Senha
              </label>
              {authMode === "signin" && (
                <button
                  type="button"
                  className="cursor-pointer border-0 bg-transparent p-0 text-[12px] text-bw-dim hover:text-bw-ink"
                  onClick={() => switchMode("reset")}
                >
                  Esqueci minha senha
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="bw-auth-password"
                type={showPassword ? "text" : "password"}
                className="bw-input !h-11 !pr-11"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authMode === "signup" ? "Mínimo 6 caracteres" : "Digite sua senha"}
                autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-bw-dim hover:text-bw-ink"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {err && (
          <p className="m-0 rounded-lg border border-bw-danger/40 bg-bw-bg px-3 py-2 text-[13px] text-bw-danger" role="alert">
            {err}
          </p>
        )}
        {info && (
          <p className="m-0 rounded-lg border border-bw-ok/40 bg-bw-bg px-3 py-2 text-[13px] text-bw-ok" role="status">
            {info}
          </p>
        )}

        <button type="submit" className="bw-btn pri !h-11 w-full font-medium" disabled={loading}>
          {loading
            ? "Aguarde…"
            : authMode === "signin"
              ? "Entrar"
              : authMode === "signup"
                ? "Criar conta"
                : "Enviar link de recuperação"}
        </button>
      </form>

      {authMode !== "reset" && (
        <>
          <div className="my-5 flex items-center gap-3 text-[11.5px] tracking-[0.08em] text-bw-dim uppercase">
            <span className="h-px flex-1 bg-bw-line" />
            <span>ou continue com</span>
            <span className="h-px flex-1 bg-bw-line" />
          </div>

          <div className={`grid gap-2.5${standalone ? "" : " sm:grid-cols-2"}`}>
            <button
              type="button"
              className="bw-google-btn !h-11 w-full"
              disabled={loading}
              onClick={() => void handleOAuth("google")}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-[18px] w-[18px] flex-none" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              Continuar com Google
            </button>
            <button
              type="button"
              className="bw-btn !h-11 w-full"
              disabled={loading}
              onClick={() => void handleOAuth("lovable")}
            >
              <LovableMark className="h-[18px] w-[18px]" />
              Continuar com Lovable
            </button>
          </div>
        </>
      )}
    </div>
  );
}