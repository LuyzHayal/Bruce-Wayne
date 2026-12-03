import { createFileRoute } from "@tanstack/react-router";
import { OperationsModule } from "@/components/enterprise/OperationsModule";

const VALID_TABS = new Set(["marketing", "support", "post_sale", "product", "inventory", "supplier", "purchase"]);

export const Route = createFileRoute("/enterprise/empresarial")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const raw = search["tab"];
    if (typeof raw === "string" && VALID_TABS.has(raw)) return { tab: raw };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Gestão Empresarial — BRUCE ENTERPRISE" },
      { name: "description", content: "Marketing, atendimento, pós-venda, produtos, estoque, fornecedores e compras." },
      { property: "og:title", content: "Gestão Empresarial — BRUCE ENTERPRISE" },
      { property: "og:description", content: "Operações empresariais integradas no BRUCE ENTERPRISE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OperationsRoutePage,
});

function OperationsRoutePage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <OperationsModule
      initialTab={tab as "marketing" | "support" | "post_sale" | "product" | "inventory" | "supplier" | "purchase" | undefined}
      onTabChange={(next) => void navigate({ search: { tab: next }, replace: true })}
    />
  );
}