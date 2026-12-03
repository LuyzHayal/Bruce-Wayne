import { createFileRoute } from "@tanstack/react-router";
import { FinanceModule } from "@/components/enterprise/FinanceModule";

export const Route = createFileRoute("/enterprise/financeiro")({
  head: () => ({
    meta: [
      { title: "Gestão Financeira — BRUCE ENTERPRISE" },
      { name: "description", content: "Faturamento, receitas e despesas, fluxo de caixa, cobranças e relatórios financeiros." },
      { property: "og:title", content: "Gestão Financeira — BRUCE ENTERPRISE" },
      { property: "og:description", content: "Controle financeiro corporativo no BRUCE ENTERPRISE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FinanceModule,
});