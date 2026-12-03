import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUpRight, Check, Copy, Phone } from "lucide-react";
import logoMono from "@/assets/logo-mono.png";
import { Button } from "@/components/ui/button";
import { BRUCE_PLANS, formatBrlInt, type BillingCycle } from "@/lib/bw/plans";
import { ratingProofLabel } from "@/lib/bw/ratings";
import { BRUCE_PIX_KEY, BRUCE_PIX_KEY_DISPLAY } from "@/lib/pix";
import { getRealSocialProof, type RealSocialProofData } from "@/utils/social-proof.functions";

function Eyebrow({ children }: { children: string }) {
  return <p className="m-0 font-mono text-[11px] uppercase tracking-[0.3em] text-bw-muted">{children} |</p>;
}

export function LandingPage() {
  const [cycle, setCycle] = useState<BillingCycle>("month");
  const [proof, setProof] = useState<RealSocialProofData | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const realProofFn = useServerFn(getRealSocialProof);

  useEffect(() => {
    let active = true;
    void realProofFn().then((data) => {
      if (active) setProof(data);
    }).catch(() => {});
    return () => { active = false; };
  }, [realProofFn]);

  async function copyPixKey() {
    try {
      await navigator.clipboard.writeText(BRUCE_PIX_KEY);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }

  const stats = [
    { label: "Assinaturas ativas", value: proof?.activeSubscriptions },
    { label: "Pagamentos Pix confirmados", value: proof?.confirmedPixPayments },
    {
      label: "Avaliação média",
      value: ratingProofLabel(proof?.ratingAverage ?? null, proof?.ratingTotal ?? 0),
    },
  ];

  return (
    <div className="min-h-dvh bg-bw-bg text-bw-ink">
      <header className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-6 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="bw-logo shrink-0"><img src={logoMono} alt="" /></div>
          <span className="font-[family-name:var(--font-heading)] text-lg font-semibold tracking-[0.2em]">BRUCE</span>
        </div>
      </header>

      <main>
        {/* CTA + prova social real */}
        <section className="mx-auto max-w-[1120px] px-5 pt-10 pb-16 sm:px-8 sm:pt-16 sm:pb-24">
          <Eyebrow>Protocolo Bruce Wayne</Eyebrow>
          <h1 className="mt-5 mb-0 max-w-[14ch] font-[family-name:var(--font-heading)] text-5xl font-semibold leading-[0.95] tracking-tight sm:text-7xl">
            Assine o BRUCE.
            <span className="mt-2 block text-3xl font-bold uppercase tracking-tight text-bw-muted sm:text-5xl">Mensal ou anual.</span>
          </h1>
          <Button asChild size="lg" className="mt-9 h-14 rounded-full pl-7 pr-2 text-base">
            <a href="#planos">
              Ver assinaturas
              <span className="ml-3 grid size-10 place-items-center rounded-full bg-bw-bg text-bw-ink"><ArrowDown className="size-4" /></span>
            </a>
          </Button>

          <dl id="prova-social" aria-label="Provas sociais reais" className="mt-14 mb-0 grid grid-cols-1 overflow-hidden rounded-2xl border border-bw-line2 bg-bw-panel sm:grid-cols-3">
            {stats.map((s, i) => (
              <div key={s.label} className={`min-w-0 px-4 py-7 text-center sm:py-9 ${i > 0 ? "border-t border-bw-line2 sm:border-t-0 sm:border-l" : ""}`}>
                <dd className="m-0 font-[family-name:var(--font-heading)] text-4xl font-semibold tabular-nums sm:text-6xl">{s.value ?? "—"}</dd>
                <dt className="mt-3 font-mono text-[10px] uppercase tracking-[0.25em] text-bw-muted sm:text-[11px]">{s.label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 mb-0 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-bw-dim">Dados reais, atualizados em tempo real</p>
        </section>

        {/* Assinaturas */}
        <section id="planos" className="border-y border-bw-line bg-bw-panel/40">
          <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-24">
            <div className="text-center">
              <Eyebrow>Assinaturas</Eyebrow>
              <h2 className="mt-4 mb-0 font-[family-name:var(--font-heading)] text-3xl font-semibold sm:text-5xl">Escolha seu plano.</h2>
              <div className="mt-7 inline-flex gap-1 rounded-full border border-bw-line2 p-1" role="group" aria-label="Periodicidade dos planos">
                <Button className="rounded-full" variant={cycle === "month" ? "default" : "ghost"} size="sm" onClick={() => setCycle("month")} aria-pressed={cycle === "month"}>Mensal</Button>
                <Button className="rounded-full" variant={cycle === "year" ? "default" : "ghost"} size="sm" onClick={() => setCycle("year")} aria-pressed={cycle === "year"}>Anual</Button>
              </div>
            </div>
            <div className="mt-10 grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
              {BRUCE_PLANS.map((plan) => {
                const amount = cycle === "year" ? plan.yearlyPriceBrl : plan.monthlyPriceBrl;
                return (
                  <article key={plan.key} className={`relative flex min-w-0 flex-col rounded-2xl border p-6 sm:p-7 ${plan.highlighted ? "border-bw-ink bg-bw-panel" : "border-bw-line2 bg-bw-bg"}`}>
                    {plan.highlighted && <span className="absolute -top-3 left-6 rounded-full bg-bw-ink px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-bw-bg">Mais escolhido</span>}
                    <h3 className="m-0 font-mono text-xs uppercase tracking-[0.25em] text-bw-muted">{plan.name}</h3>
                    <p className="mt-6 mb-0 flex flex-wrap items-baseline gap-1.5">
                      <span className="font-[family-name:var(--font-heading)] text-5xl font-semibold tabular-nums tracking-tight">{formatBrlInt(amount)}</span>
                      {amount > 0 && <span className="text-sm text-bw-muted">/{cycle === "year" ? "ano" : "mês"}</span>}
                    </p>
                    <p className="mt-3 mb-8 text-sm text-bw-muted">{plan.monthlyCredits.toLocaleString("pt-BR")} créditos de IA/mês</p>
                    <Button asChild size="lg" variant={plan.highlighted ? "default" : "outline"} className="mt-auto h-12 w-full justify-between rounded-full pl-6 pr-2">
                      {plan.key === "free" ? (
                        <Link to="/login" search={{ modo: "criar" }}>Começar grátis <ArrowUpRight /></Link>
                      ) : (
                        <Link to="/planos">Assinar agora <ArrowUpRight /></Link>
                      )}
                    </Button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pix e celular */}
        <section id="pix" className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-24">
          <div className="text-center">
            <Eyebrow>Pix e celular</Eyebrow>
          </div>
          <div className="mx-auto mt-6 grid max-w-[640px] gap-5 rounded-2xl border border-bw-line2 bg-bw-panel p-6 text-center sm:p-8">
            <div className="min-w-0">
              <p className="m-0 text-xs text-bw-muted">Chave Pix · telefone</p>
              <p className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-3xl font-semibold tabular-nums sm:text-4xl">{BRUCE_PIX_KEY_DISPLAY}</p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Button className="rounded-full" onClick={() => void copyPixKey()} aria-label="Copiar chave Pix">
                {copied ? <Check /> : <Copy />} {copied ? "Copiada" : "Copiar Pix"}
              </Button>
              <Button asChild variant="outline" size="icon" className="rounded-full">
                <a href={`tel:${BRUCE_PIX_KEY}`} aria-label="Ligar para (21) 97928-8752" title="Ligar"><Phone /></a>
              </Button>
            </div>
            {copyError && <p role="status" className="m-0 text-sm text-bw-muted">Não foi possível copiar. Chave Pix: {BRUCE_PIX_KEY}</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
