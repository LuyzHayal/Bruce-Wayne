import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Building2, Check, Lock, LogOut } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import logoMono from "@/assets/logo-mono.png";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useEnterprise } from "@/lib/enterprise/context";
import { acceptEnterpriseInvite, createEnterpriseCompany } from "@/lib/enterprise/enterprise.functions";
import { ROLE_LABELS } from "@/lib/enterprise/types";
import { ENT_INPUT_CLS, ENT_LABEL_CLS } from "./EnterpriseUi";

export function EnterpriseLoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Credenciais inválidas.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setErr(null);
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/enterprise`,
      });
      if (result.error) setErr(result.error.message || "Falha ao entrar.");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Falha ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-bw-bg px-4 py-8 text-bw-ink">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="bw-logo mb-3 !h-12 !w-12">
            <img src={logoMono} alt="BRUCE ENTERPRISE" />
          </div>
          <h1 className="m-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold tracking-[0.14em] text-bw-ink">
            BRUCE ENTERPRISE
          </h1>
          <p className="mt-1 mb-0 text-[13px] text-bw-dim">
            CRM administrativo privado · Acesso exclusivo para proprietários
          </p>
        </div>

        <div className="bw-panel">
          <h2>Autenticação empresarial</h2>
          <p className="d">Entre com sua conta BRUCE autorizada para acessar o painel administrativo.</p>
          <div className="mb-3 grid gap-2">
            <button type="button" className="bw-google-btn w-full" disabled={loading} onClick={() => void handleOAuth("google")}>
              Continuar com Google
            </button>
            <button type="button" className="bw-btn w-full" disabled={loading} onClick={() => void handleOAuth("lovable")}>
              <LovableMark className="h-[18px] w-[18px]" />
              Continuar com Lovable
            </button>
          </div>
          <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-3">
            <label className="bw-field">
              E-mail
              <input type="email" className="bw-input" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="voce@empresa.com" />
            </label>
            <label className="bw-field">
              Senha
              <input type="password" className="bw-input" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Sua senha" />
            </label>
            {err && <p className="m-0 text-[13px] text-bw-danger">{err}</p>}
            <button type="submit" className="bw-btn pri w-full" disabled={loading}>
              {loading ? "Verificando acesso…" : "Entrar no BRUCE ENTERPRISE"}
            </button>
          </form>
          <div className="mt-4 border-t border-bw-line pt-3 text-center">
            <Link to="/" className="text-[12.5px] text-bw-muted hover:text-bw-ink">
              Voltar para o BRUCE APP
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EnterpriseAccessRestricted() {
  const { session, refresh, notify, signOut } = useEnterprise();
  const [companyName, setCompanyName] = useState("");
  const [segment, setSegment] = useState("");
  const [document, setDocument] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const acceptFn = useServerFn(acceptEnterpriseInvite);
  const createFn = useServerFn(createEnterpriseCompany);

  async function handleAccept(inviteId: string) {
    setBusy(true);
    setError("");
    try {
      await acceptFn({ data: { inviteId } });
      notify("Convite aceito. Acesso ao BRUCE ENTERPRISE liberado.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível aceitar o convite.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCompany(e: FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) {
      setError("Informe o nome da empresa.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await createFn({
        data: { name: companyName.trim(), segment: segment.trim(), document: document.trim() },
      });
      notify("Empresa criada no BRUCE ENTERPRISE.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível criar a empresa.");
    } finally {
      setBusy(false);
    }
  }

  const invites = session?.pendingInvites ?? [];

  if (!session?.siteAdmin) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-bw-bg px-5 py-10 text-bw-ink">
        <div className="w-full max-w-[440px] rounded-2xl border border-bw-line2 bg-bw-panel p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-bw-line2 bg-bw-bg">
            <Lock className="h-4 w-4 text-bw-dim" />
          </div>
          <h1 className="m-0 font-[family-name:var(--font-heading)] text-[20px] font-semibold">
            Área indisponível
          </h1>
          <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-bw-muted">
            Esta área não está disponível para a sua conta.
          </p>
          <Link to="/" className="bw-btn sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar ao Workspace</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-bw-bg px-5 py-10 text-bw-ink">
      <div className="w-full max-w-[520px] rounded-2xl border border-bw-line2 bg-bw-panel p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 border-b border-bw-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="bw-logo">
              <img src={logoMono} alt="BRUCE ENTERPRISE" />
            </div>
            <div>
              <div className="font-[family-name:var(--font-heading)] text-[14px] font-semibold tracking-[0.18em]">
                BRUCE ENTERPRISE
              </div>
              <div className="text-[12px] text-bw-dim">{session?.userEmail}</div>
            </div>
          </div>
          <button type="button" className="bw-btn sm" onClick={() => void signOut()}>
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair</span>
          </button>
        </div>

        <div className="mt-6 flex items-start gap-3">
          <div className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-bw-line2 bg-bw-bg">
            <Lock className="h-4 w-4 text-bw-ink" />
          </div>
          <div>
            <h1 className="m-0 font-[family-name:var(--font-heading)] text-[20px] font-semibold">
              Acesso restrito ao ambiente empresarial
            </h1>
            <p className="mt-1.5 mb-0 text-[13.5px] leading-relaxed text-bw-muted">
              O BRUCE ENTERPRISE CRM é exclusivo para proprietários do site. Contas sem papel de proprietário permanecem no BRUCE APP.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-bw-danger bg-bw-bg px-3.5 py-2.5 text-[13px] text-bw-ink" role="alert">
            {error}
          </div>
        )}

        {invites.length > 0 && (
          <div className="mt-6 rounded-xl border border-bw-line2 bg-bw-bg p-4">
            <p className="m-0 font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.18em] text-bw-dim uppercase">
              CONVITES PENDENTES PARA SUA CONTA
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              {invites.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-bw-line bg-bw-panel p-3">
                  <div>
                    <div className="text-[14px] font-medium text-bw-ink">{inv.companyName}</div>
                    <div className="text-[12px] text-bw-muted">
                      Perfil: {ROLE_LABELS[inv.role]}
                      {inv.department ? ` · ${inv.department}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="bw-btn pri sm"
                    disabled={busy}
                    onClick={() => void handleAccept(inv.id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Aceitar acesso</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {session?.canCreateCompany && (
          <form onSubmit={(e) => void handleCreateCompany(e)} className="mt-6 rounded-xl border border-bw-line2 bg-bw-bg p-4">
            <div className="mb-3 flex items-center gap-2 text-[13px] font-medium text-bw-ink">
              <Building2 className="h-4 w-4" />
              <span>Configurar nova empresa no BRUCE ENTERPRISE</span>
            </div>
            <div className="grid gap-3">
              <div>
                <label htmlFor="ent-new-name" className={ENT_LABEL_CLS}>
                  Nome da empresa
                </label>
                <input
                  id="ent-new-name"
                  className={ENT_INPUT_CLS}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ex.: Wayne Enterprises"
                  required
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ent-new-seg" className={ENT_LABEL_CLS}>
                    Segmento
                  </label>
                  <input
                    id="ent-new-seg"
                    className={ENT_INPUT_CLS}
                    value={segment}
                    onChange={(e) => setSegment(e.target.value)}
                    placeholder="Tecnologia, Serviços…"
                  />
                </div>
                <div>
                  <label htmlFor="ent-new-doc" className={ENT_LABEL_CLS}>
                    CNPJ (opcional)
                  </label>
                  <input
                    id="ent-new-doc"
                    className={ENT_INPUT_CLS}
                    value={document}
                    onChange={(e) => setDocument(e.target.value)}
                    placeholder="00.000.000/0001-00"
                  />
                </div>
              </div>
              <button type="submit" className="bw-btn pri w-full" disabled={busy}>
                {busy ? "Criando empresa…" : "Criar ambiente empresarial"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-bw-line pt-4">
          <Link to="/" className="bw-btn sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Ir para o BRUCE APP</span>
          </Link>
          {!session?.siteAdmin && (
            <span className="text-[12px] text-bw-dim">Acesso exclusivo para proprietários do site.</span>
          )}
        </div>
      </div>
    </div>
  );
}