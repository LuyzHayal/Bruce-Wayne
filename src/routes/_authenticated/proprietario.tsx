import { Suspense } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CreditCard,
  ExternalLink,
  LoaderCircle,
  Lock,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getAdminDashboard } from "@/utils/admin.functions";
import { BRUCE_PIX_KEY_DISPLAY } from "@/lib/pix";

export const Route = createFileRoute("/_authenticated/proprietario")({
  head: () => ({
    meta: [
      { title: "Área do Proprietário — BRUCE" },
      { name: "description", content: "Central privada de gestão, CRM e assinaturas do BRUCE." },
      { property: "og:title", content: "Área do Proprietário — BRUCE" },
      { property: "og:description", content: "Acesso exclusivo para proprietários e administradores do BRUCE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ProprietarioPage,
});

const OWNER_SECTIONS = [
  {
    to: "/enterprise" as const,
    title: "CRM Empresarial",
    description: "Clientes, leads, funil comercial, financeiro, operacional, equipe, auditoria e IA empresarial.",
    cta: "Abrir CRM",
    Icon: Building2,
  },
  {
    to: "/enterprise/assinaturas" as const,
    title: "Assinaturas e Pix Reais",
    description: `Gerencie assinantes reais, renovações e confirme pagamentos Pix na chave ${BRUCE_PIX_KEY_DISPLAY}.`,
    cta: "Gerenciar assinaturas",
    Icon: QrCode,
  },
  {
    to: "/admin" as const,
    title: "Administração do Site",
    description: "Usuários cadastrados, permissões, histórico de planos e aprovação rápida de pedidos Pix.",
    cta: "Abrir administração",
    Icon: ShieldCheck,
  },
  {
    to: "/assinaturas" as const,
    title: "Painel de Vendas",
    description: "Listagem direta de vendas por ambiente, status das assinaturas e próximas cobranças.",
    cta: "Ver vendas",
    Icon: ExternalLink,
  },
];

function Loading() {
  return (
    <div role="status" className="flex items-center gap-3 py-20 text-bw-muted">
      <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" />
      Verificando acesso…
    </div>
  );
}

function ProprietarioPage() {
  const { userId } = Route.useRouteContext();
  return (
    <main className="min-h-dvh bg-bw-bg px-5 py-8 text-bw-ink sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Suspense fallback={<Loading />}>
          <OwnerHubContent userId={userId} />
        </Suspense>
      </div>
    </main>
  );
}

function OwnerHubContent({ userId }: { userId: string }) {
  const fetchDashboard = useServerFn(getAdminDashboard);
  const { data: result } = useSuspenseQuery({
    queryKey: ["owner-hub", userId],
    queryFn: async () => {
      try {
        const dashboard = await fetchDashboard({ data: { environment: "live", view: "users", page: 0 } });
        return { dashboard, authorized: true as const };
      } catch {
        return { dashboard: null, authorized: false as const };
      }
    },
    staleTime: 15000,
  });

  if (!result.authorized || !result.dashboard) {
    return (
      <section className="mx-auto max-w-md py-20 text-center">
        <div className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl border border-bw-line2 bg-bw-panel">
          <Lock className="size-5 text-bw-dim" />
        </div>
        <h1 className="m-0 font-heading text-2xl font-semibold">Área indisponível</h1>
        <p className="mt-2 mb-6 text-sm text-bw-muted">
          Esta área não está disponível para a sua conta.
        </p>
        <Button asChild variant="outline">
          <Link to="/"><ArrowLeft />Voltar ao Workspace</Link>
        </Button>
      </section>
    );
  }

  const { counts, isOwner } = result.dashboard;
  const summary = [
    { label: "Usuários cadastrados", value: counts.users, Icon: Users },
    { label: "Assinaturas reais ativas", value: counts.active, Icon: CreditCard },
    { label: "Pix aguardando confirmação", value: counts.pixPending, Icon: QrCode },
  ];

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-bw-line pb-6">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-bw-dim">
            <ShieldCheck className="size-4" />
            {isOwner ? "BRUCE / PROPRIETÁRIO" : "BRUCE / ADMINISTRADOR"}
          </div>
          <h1 className="mt-3 mb-0 font-heading text-3xl font-semibold">Área do Proprietário</h1>
          <p className="mt-2 mb-0 text-sm text-bw-muted">
            CRM, assinaturas reais, Pix e administração reunidos em um espaço privado.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/"><ArrowLeft />Workspace</Link>
        </Button>
      </header>

      <section aria-label="Resumo em produção" className="grid grid-cols-1 gap-4 border-b border-bw-line py-7 sm:grid-cols-3">
        {summary.map(({ label, value, Icon }) => (
          <div key={label} className="rounded-2xl border border-bw-line bg-bw-panel p-5">
            <Icon className="mb-3 size-4 text-bw-dim" />
            <p className="m-0 font-heading text-3xl font-semibold tabular-nums">{value.toLocaleString("pt-BR")}</p>
            <p className="mt-1.5 mb-0 text-xs text-bw-muted">{label}</p>
          </div>
        ))}
      </section>

      <section aria-label="Ferramentas de gestão" className="py-8">
        <h2 className="m-0 font-heading text-lg font-semibold">CRM e gestão do site</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {OWNER_SECTIONS.map(({ to, title, description, cta, Icon }) => (
            <article key={to} className="flex flex-col rounded-2xl border border-bw-line2 bg-bw-panel p-6">
              <div className="flex items-center gap-2.5">
                <Icon className="size-4 text-bw-ink" />
                <h3 className="m-0 font-heading text-base font-semibold">{title}</h3>
              </div>
              <p className="mt-2.5 mb-6 text-sm leading-relaxed text-bw-muted">{description}</p>
              <Button asChild variant="outline" className="mt-auto w-full justify-between">
                <Link to={to}>{cta}<ArrowUpRight className="size-4" /></Link>
              </Button>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}