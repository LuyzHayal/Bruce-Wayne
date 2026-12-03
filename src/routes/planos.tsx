import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";
import { UpgradeView } from "@/components/bw/UpgradeView";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos e Assinaturas — BRUCE" },
      {
        name: "description",
        content: "Escolha seu plano BRUCE FREE, BRUCE PRO ou BRUCE ENTERPRISE e desbloqueie mais créditos e recursos de IA.",
      },
      { property: "og:title", content: "Planos e Assinaturas — BRUCE" },
      {
        property: "og:description",
        content: "Continue sua experiência no BRUCE com mais capacidade, recursos e créditos mensais de IA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlanosPage,
});

function PlanosPage() {
  const [user, setUser] = useState<User | null>(null);
  const [reasonLimit, setReasonLimit] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setReasonLimit(params.get("motivo") === "limite");
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, session) => {
      if (active) setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const { planKey, plan, isActive, isPastDue, isOwner, refetch } = useSubscription(user?.id);

  return (
    <UpgradeView
      userId={user?.id ?? null}
      userEmail={user?.email ?? null}
      currentPlanKey={planKey}
      creditsLimit={plan.monthlyCredits}
      isOwner={isOwner}
      limitReached={!isOwner && reasonLimit}
      isPastDue={isPastDue}
      hasPaidSubscription={isActive && planKey !== "free"}
      onRefreshSubscription={refetch}
    />
  );
}