import { createFileRoute } from "@tanstack/react-router";
import { CommercialModule } from "@/components/enterprise/CommercialModule";

const VALID_TABS = new Set(["funil", "client", "lead", "deal", "proposal", "contract", "goal"]);

export const Route = createFileRoute("/enterprise/comercial")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const raw = search["tab"];
    if (typeof raw === "string" && VALID_TABS.has(raw)) return { tab: raw };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Gestão Comercial — BRUCE ENTERPRISE" },
      { name: "description", content: "CRM de clientes, leads, funil de vendas, negociações, propostas e contratos." },
      { property: "og:title", content: "Gestão Comercial — BRUCE ENTERPRISE" },
      { property: "og:description", content: "Controle completo do pipeline comercial no BRUCE ENTERPRISE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CommercialRoutePage,
});

function CommercialRoutePage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <CommercialModule
      initialTab={tab as "funil" | "client" | "lead" | "deal" | "proposal" | "contract" | "goal" | undefined}
      onTabChange={(next) => void navigate({ search: { tab: next }, replace: true })}
    />
  );
}