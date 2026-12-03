import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/bw/LandingPage";

export const Route = createFileRoute("/inicio")({
  head: () => ({
    meta: [
      { title: "BRUCE — Inteligência Pessoal e Empresarial" },
      {
        name: "description",
        content:
          "Conheça o Protocolo Bruce Wayne: IA por texto e voz, base de estudos em Markdown, rotina diária e sincronização em PC e celular.",
      },
      { property: "og:title", content: "BRUCE — Inteligência Pessoal e Empresarial" },
      {
        property: "og:description",
        content:
          "Plataforma Full Black com IA por texto e voz, estudos em Markdown, rotina diária e assinatura via Pix.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InicioRoutePage,
});

function InicioRoutePage() {
  return <LandingPage />;
}