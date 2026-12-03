import { createFileRoute } from "@tanstack/react-router";
import { EnterpriseSubscriptionsModule } from "@/components/enterprise/EnterpriseSubscriptionsModule";

export const Route = createFileRoute("/enterprise/assinaturas")({
  head: () => ({
    meta: [
      { title: "Assinaturas Reais — BRUCE ENTERPRISE" },
      { name: "description", content: "Gestão de assinaturas reais, pagamentos Pix e membros dentro do BRUCE ENTERPRISE CRM." },
      { property: "og:title", content: "Assinaturas Reais — BRUCE ENTERPRISE" },
      { property: "og:description", content: "Confirme pagamentos Pix e acompanhe assinaturas reais diretamente no CRM." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EnterpriseSubscriptionsModule,
});