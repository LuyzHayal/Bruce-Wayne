import { createFileRoute } from "@tanstack/react-router";
import { IntelligenceModule } from "@/components/enterprise/IntelligenceModule";

export const Route = createFileRoute("/enterprise/inteligencia")({
  head: () => ({
    meta: [
      { title: "Inteligência Empresarial — BRUCE ENTERPRISE" },
      { name: "description", content: "Relatórios automáticos, indicadores, oportunidades, recomendações e previsões com o BRUCE AI Core." },
      { property: "og:title", content: "Inteligência Empresarial — BRUCE ENTERPRISE" },
      { property: "og:description", content: "Análises executivas integradas ao BRUCE AI Core." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntelligenceModule,
});