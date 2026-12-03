import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Clock, Home, Settings, ShieldCheck } from "lucide-react";
import logoMono from "@/assets/logo-mono.png";
import { BwProvider, useBw } from "@/lib/bw/store";
import type { BwSection } from "@/lib/bw/types";
import { BruceView } from "@/components/bw/BruceView";
import { EstudosView } from "@/components/bw/EstudosView";
import { RotinaView } from "@/components/bw/RotinaView";
import { ConfigView } from "@/components/bw/ConfigView";
import { BwModals } from "@/components/bw/BwModals";
import { LandingPage } from "@/components/bw/LandingPage";
import { UpgradeView } from "@/components/bw/UpgradeView";
import { canSeeOwnerArea, computeCreditsOverview } from "@/lib/bw/plans";
import { credState } from "@/lib/bw/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Protocolo Bruce Wayne" },
      {
        name: "description",
        content:
          "Protocolo Bruce Wayne — inteligência pessoal, estudos em Markdown, hábitos, objetivos e sincronização em nuvem.",
      },
      { property: "og:title", content: "Protocolo Bruce Wayne" },
      {
        property: "og:description",
        content:
          "Workspace pessoal com IA do Bruce, base de estudos, rotina, cronômetro, voz e alarmes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const NAV_ITEMS: Array<{ id: BwSection; label: string; Icon: typeof Home }> = [
  { id: "bruce", label: "My Workspace", Icon: Home },
  { id: "estudos", label: "Estudos", Icon: BookOpen },
  { id: "rotina", label: "Rotina", Icon: Clock },
  { id: "config", label: "Configurações", Icon: Settings },
];

function WorkspaceShell() {
  const {
    hydrated,
    authChecked,
    sec,
    go,
    user,
    meta,
    syncState,
    toastMsg,
    toast,
    planKey,
    plan,
    isSubscriptionActive,
    isSubscriptionPastDue,
    isOwner,
    isSiteAdmin,
    refetchSubscription,
    upgradeOpen,
    upgradeLimitReached,
    openUpgrade,
    closeUpgrade,
  } = useBw();

  if (!hydrated || !authChecked || !user) {
    return (
      <>
        <LandingPage />
        {toastMsg && (
          <div className="bw-toast" role="status">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  if (upgradeOpen) {
    const cs = credState(meta, plan.monthlyCredits);
    const credits = computeCreditsOverview(cs.used, plan.monthlyCredits, isOwner);
    return (
      <>
        <UpgradeView
          userId={user.id}
          userEmail={user.email ?? null}
          currentPlanKey={planKey}
          creditsUsed={credits.used}
          creditsLimit={plan.monthlyCredits}
          isOwner={isOwner}
          limitReached={!isOwner && (upgradeLimitReached || credits.exhausted)}
          isPastDue={isSubscriptionPastDue}
          hasPaidSubscription={isSubscriptionActive && planKey !== "free"}
          onRefreshSubscription={refetchSubscription}
          onBack={closeUpgrade}
          onNotify={toast}
        />
        {toastMsg && (
          <div className="bw-toast" role="status">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  const cs = credState(meta, plan.monthlyCredits);
  const credits = computeCreditsOverview(cs.used, plan.monthlyCredits, isOwner);
  const syncLabel = !user
    ? "Modo local"
    : syncState === "saving"
      ? "Sincronizando…"
      : "Sincronizado";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bw-bg">
      <div className="bw-shell">
        <div className="bw-mainwrap">
          <main className="bw-content">
            {sec === "bruce" && <BruceView />}
            {(sec === "estudos" || sec === "financas") && <EstudosView />}
            {sec === "rotina" && <RotinaView />}
            {sec === "config" && <ConfigView />}
          </main>
        </div>

        <nav className="bw-nav" aria-label="Navegação principal">
          <div className="bw-nav-brand">
            <div className="bw-logo">
              <img src={logoMono} alt="" />
            </div>
            <div>
              <div className="bw-bn">Protocolo Bruce Wayne</div>
              <div className="bw-bs">2.9</div>
            </div>
          </div>
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = sec === id || (sec === "financas" && id === "estudos");
            return (
              <button
                key={id}
                type="button"
                className="bw-ni"
                aria-current={active ? "page" : undefined}
                onClick={() => go(id)}
              >
                <Icon className={`h-[18px] w-[18px] flex-none ${active ? "stroke-[2.1]" : "stroke-[1.7]"}`} />
                <span>{label}</span>
              </button>
            );
          })}
          {canSeeOwnerArea(isSiteAdmin) && (
            <Link to="/proprietario" className="bw-ni no-underline" aria-label="Área do Proprietário">
              <ShieldCheck className="h-[18px] w-[18px] flex-none stroke-[1.7]" />
              <span>Proprietário</span>
            </Link>
          )}
          <div className="mt-3 hidden flex-col gap-2 rounded-xl border border-bw-line bg-bw-bg/70 p-2.5 min-[900px]:flex">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <span className="font-medium text-bw-ink">
                {credits.unlimited ? "Proprietário" : plan.name}
              </span>
              <span className="tabular-nums text-bw-muted">
                {credits.unlimited ? "Ilimitado" : `${credits.left}/${credits.limit}`}
              </span>
            </div>
            {!credits.unlimited && (
              <div className="h-1 overflow-hidden rounded-full bg-bw-soft">
                <i className="block h-full bg-bw-ink" style={{ width: `${credits.percentUsed}%` }} />
              </div>
            )}
            <button
              type="button"
              className={`bw-btn sm w-full ${credits.exhausted ? "pri" : ""}`}
              onClick={() => openUpgrade(credits.exhausted)}
            >
              {credits.exhausted ? "Faça upgrade" : "Planos e Pix"}
            </button>
          </div>
          <div className="bw-navfoot">
            <i className={`bw-dot${user ? " on" : ""}`} />
            <span>{syncLabel}</span>
          </div>
        </nav>
      </div>

      <BwModals />

      {toastMsg && (
        <div className="bw-toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function Index() {
  return (
    <BwProvider>
      <WorkspaceShell />
    </BwProvider>
  );
}
