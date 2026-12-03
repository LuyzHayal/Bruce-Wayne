import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import logoMono from "@/assets/logo-mono.png";
import { AuthPanel } from "./AuthPanel";

export function LoginScreen({
  initialMode = "signin",
  initialEmail = "",
}: {
  initialMode?: "signin" | "signup";
  initialEmail?: string;
}) {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-bw-bg text-bw-ink">
      <header className="border-b border-bw-line">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <Link to="/" className="bw-btn sm ghost">
            <ArrowLeft className="h-4 w-4" />
            <span>Início</span>
          </Link>
          <Link to="/planos" className="bw-btn sm">
            Planos
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-4 py-8 sm:px-0 sm:py-12">
        <header className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-bw-line2 bg-bw-panel p-2.5">
            <img src={logoMono} alt="BRUCE" className="h-full w-full object-contain" />
          </div>
          <span className="font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.28em] text-bw-dim uppercase">
            BRUCE · 2.9
          </span>
          <h1 className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-[24px] font-semibold tracking-[-0.02em] text-bw-ink">
            Protocolo Bruce Wayne
          </h1>
          <p className="mt-1.5 mb-0 max-w-[320px] text-[13.5px] leading-relaxed text-bw-muted">
            Inteligência pessoal, estudos e rotina sincronizados na sua conta.
          </p>
        </header>

        <AuthPanel standalone initialMode={initialMode} initialEmail={initialEmail} />
      </main>

      <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 pb-8 text-[12px] text-bw-dim">
        <Link to="/termos" className="text-bw-dim transition hover:text-bw-ink">
          Termos de Serviço
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/privacidade" className="text-bw-dim transition hover:text-bw-ink">
          Política de Privacidade
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/reembolso" className="text-bw-dim transition hover:text-bw-ink">
          Política de Reembolso
        </Link>
      </footer>
    </div>
  );
}