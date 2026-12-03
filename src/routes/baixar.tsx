import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Download, Laptop, Smartphone } from "lucide-react";
import logoMono from "@/assets/logo-mono.png";
import { usePwaInstall, type InstallPlatform } from "@/hooks/usePwaInstall";

export const Route = createFileRoute("/baixar")({
  head: () => ({
    meta: [
      { title: "Baixar BRUCE — PC e Celular | Protocolo Bruce Wayne" },
      {
        name: "description",
        content:
          "Instale o BRUCE no PC (Windows, Mac e Linux), Android e iPhone com ícone próprio e janela dedicada.",
      },
      { property: "og:title", content: "Baixar BRUCE — PC e Celular" },
      {
        property: "og:description",
        content: "Use o Protocolo Bruce Wayne como aplicativo no computador e no celular.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BaixarPage,
});

const PLATFORM_GUIDES: Record<
  InstallPlatform,
  { label: string; subtitle: string; steps: string[] }
> = {
  desktop: {
    label: "PC (Windows, Mac e Linux)",
    subtitle: "Funciona no Google Chrome, Microsoft Edge e Brave com janela própria e atalho na barra de tarefas.",
    steps: [
      "Abra o BRUCE no Chrome ou Edge pelo computador.",
      "Clique no botão Instalar BRUCE acima ou no ícone de instalação na barra de endereço (canto superior direito).",
      "Confirme em Instalar — o BRUCE abre em janela dedicada e fica fixado nos seus aplicativos.",
    ],
  },
  android: {
    label: "Celular Android",
    subtitle: "Instale no Chrome ou Edge para abrir em tela cheia com ícone na tela inicial.",
    steps: [
      "Abra o BRUCE no Chrome ou Edge pelo seu Android.",
      "Toque no botão Instalar BRUCE acima ou abra o menu ⋮ no canto superior direito.",
      "Toque em Instalar aplicativo (ou Adicionar à tela inicial) e confirme.",
    ],
  },
  ios: {
    label: "iPhone e iPad",
    subtitle: "No Safari, adicione à Tela de Início para usar em tela cheia como aplicativo.",
    steps: [
      "Abra o BRUCE no Safari do seu iPhone ou iPad.",
      "Toque no botão Compartilhar (quadrado com seta para cima) na barra inferior.",
      "Role as opções, toque em Adicionar à Tela de Início e confirme em Adicionar.",
    ],
  },
};

function BaixarPage() {
  const { canInstall, isInstalled, installing, platform, triggerInstall } = usePwaInstall();
  const [selected, setSelected] = useState<InstallPlatform>("desktop");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSelected(platform);
  }, [platform]);

  async function handleInstall() {
    setFeedback(null);
    const outcome = await triggerInstall();
    if (outcome === "accepted") {
      setFeedback("Instalação iniciada. O ícone do BRUCE aparecerá nos seus aplicativos.");
    } else if (outcome === "dismissed") {
      setFeedback("Instalação cancelada. Você pode instalar novamente quando quiser.");
    }
  }

  const activeGuide = PLATFORM_GUIDES[selected];

  return (
    <div className="min-h-dvh w-full bg-bw-bg text-bw-ink">
      <header className="border-b border-bw-line bg-bw-bg/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[960px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5 text-bw-ink no-underline">
            <div className="bw-logo">
              <img src={logoMono} alt="BRUCE" />
            </div>
            <span className="font-[family-name:var(--font-heading)] text-[14px] font-semibold tracking-[0.22em]">
              BRUCE
            </span>
          </Link>
          <Link to="/" className="bw-btn sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[960px] px-5 py-12 sm:px-8 sm:py-16">
        <section className="max-w-[660px]">
          <p className="m-0 font-[family-name:var(--font-heading)] text-[11.5px] font-semibold tracking-[0.26em] text-bw-dim uppercase">
            APLICATIVO · PC E CELULAR
          </p>
          <h1 className="mt-3 mb-0 font-[family-name:var(--font-heading)] text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[48px]">
            Baixe o BRUCE no seu computador e celular
          </h1>
          <p className="mt-4 mb-0 text-[15.5px] leading-relaxed text-bw-muted">
            Instale em segundos com ícone próprio, janela dedicada sem barra de navegador e sincronização automática da sua conta em todos os aparelhos.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {isInstalled ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-bw-line2 bg-bw-panel px-4 py-3 text-[14px] text-bw-ink">
                <CheckCircle2 className="h-4 w-4" />
                <span>BRUCE já está rodando como aplicativo instalado neste dispositivo.</span>
              </div>
            ) : canInstall ? (
              <button type="button" className="bw-btn pri !h-12 !px-6 font-medium" disabled={installing} onClick={handleInstall}>
                <Download className="h-4 w-4" />
                <span>{installing ? "Abrindo instalador…" : "Instalar BRUCE agora"}</span>
              </button>
            ) : (
              <p className="m-0 rounded-xl border border-bw-line bg-bw-panel px-4 py-3 text-[13.5px] text-bw-muted">
                Siga os 3 passos abaixo para adicionar o BRUCE no seu aparelho.
              </p>
            )}
            <Link to="/login" className="bw-btn !h-12 !px-5">
              Acessar minha conta
            </Link>
          </div>
          {feedback && (
            <p className="mt-3 mb-0 text-[13.5px] text-bw-ink" role="status">
              {feedback}
            </p>
          )}
        </section>

        <section className="mt-12 border-t border-bw-line pt-10">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Escolher dispositivo">
            {(["desktop", "android", "ios"] as const).map((key) => {
              const active = selected === key;
              const Icon = key === "desktop" ? Laptop : Smartphone;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelected(key)}
                  className={`bw-btn ${active ? "pri" : ""}`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{PLATFORM_GUIDES[key].label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-2xl border border-bw-line bg-bw-panel p-6 sm:p-8" role="tabpanel">
            <h2 className="m-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold tracking-[-0.02em]">
              {activeGuide.label}
            </h2>
            <p className="mt-2 mb-0 text-[14.5px] leading-relaxed text-bw-muted">
              {activeGuide.subtitle}
            </p>

            <ol className="mt-6 mb-0 flex list-none flex-col gap-4 p-0">
              {activeGuide.steps.map((step, index) => (
                <li key={step} className="flex items-start gap-3.5 border-t border-bw-line pt-4">
                  <span className="font-[family-name:var(--font-mono)] text-[12.5px] text-bw-dim">
                    0{index + 1}
                  </span>
                  <span className="text-[14.5px] leading-relaxed text-bw-ink">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </div>
  );
}