import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from "@/hooks/useSubscription";

export const Route = createFileRoute("/checkout/success")({
  head: () => ({
    meta: [
      { title: "Assinatura confirmada — BRUCE" },
      { name: "description", content: "Confirmação da sua assinatura no BRUCE." },
      { property: "og:title", content: "Assinatura confirmada — BRUCE" },
      { property: "og:description", content: "Seus novos créditos do BRUCE serão liberados automaticamente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutSuccessPage,
});

function CheckoutSuccessPage() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
  }, []);

  const { plan, isActive, refetch } = useSubscription(user?.id);

  useEffect(() => {
    if (!user?.id || isActive) return;
    const id = setInterval(() => {
      void refetch();
    }, 1500);
    return () => clearInterval(id);
  }, [user?.id, isActive, refetch]);

  return (
    <div className="flex min-h-dvh w-full flex-col bg-bw-bg text-bw-ink">
      <div className="flex flex-1 items-center justify-center px-5 py-10">
      <div className="w-full max-w-[460px] rounded-2xl border border-bw-line2 bg-bw-panel p-6 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-bw-line2 bg-bw-soft">
          <CheckCircle2 className="h-6 w-6 text-bw-ink" />
        </div>
        <h1 className="mt-4 mb-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold">
          Pagamento recebido
        </h1>
        <p className="mt-2 mb-0 text-[14px] leading-relaxed text-bw-muted">
          {isActive
            ? `Seu plano ${plan.name} já está ativo com ${plan.monthlyCredits.toLocaleString("pt-BR")} créditos mensais.`
            : "Confirmando seu pagamento (Pix ou Cartão). Assim que validado, seus novos créditos serão liberados automaticamente."}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {!isActive && (
            <button type="button" className="bw-btn w-full" onClick={() => void refetch()}>
              Verificar liberação agora
            </button>
          )}
          <Link to="/" className="bw-btn pri w-full">
            Voltar ao BRUCE
          </Link>
        </div>
      </div>
      </div>
    </div>
  );
}