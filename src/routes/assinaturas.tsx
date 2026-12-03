import { Suspense, useEffect, useState } from "react";
import { createFileRoute, Link, Navigate, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getSubscriptionSales } from "@/utils/subscription-sales.functions";

export const Route = createFileRoute("/assinaturas")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login", search: { modo: "entrar" } });
  },
  head: () => ({ meta: [
    { title: "Painel de Assinaturas — BRUCE" },
    { name: "description", content: "Acompanhamento privado de assinantes, planos e próximas cobranças do BRUCE." },
    { property: "og:title", content: "Painel de Assinaturas — BRUCE" },
    { property: "og:description", content: "Central de acompanhamento de assinaturas do BRUCE para o proprietário." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: SubscriptionSalesPage,
});

const STATUS: Record<string, string> = {
  active: "Ativa", trialing: "Período de avaliação", past_due: "Pagamento pendente", canceled: "Cancelada", paused: "Pausada",
};
function dateLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}
function Loading() {
  return <p role="status" className="flex items-center gap-2 py-12 text-bw-muted"><LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />Carregando assinaturas…</p>;
}
function SubscriptionSalesPage() {
  const [auth, setAuth] = useState<{ checked: boolean; userId: string | null }>({ checked: false, userId: null });
  const [environment, setEnvironment] = useState<"live" | "sandbox">("live");
  const [page, setPage] = useState(0);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setAuth({ checked: true, userId: data.session?.user.id ?? null });
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setAuth({ checked: true, userId: session?.user.id ?? null });
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  if (auth.checked && !auth.userId) return <Navigate to="/login" search={{ modo: "entrar" }} replace />;
  return <main className="min-h-dvh bg-bw-bg px-5 py-8 text-bw-ink sm:px-8">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-bw-line pb-6">
        <div><p className="font-mono text-xs text-bw-dim">BRUCE / PROPRIETÁRIO</p><h1 className="mt-2 font-heading text-3xl font-semibold">Assinaturas</h1></div>
        <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/proprietario"><ArrowLeft />Proprietário</Link></Button><Button asChild variant="outline"><Link to="/">Workspace</Link></Button></div>
      </header>
      {!auth.checked || !auth.userId ? <Loading /> : <>
        <div className="flex flex-wrap items-center justify-between gap-4 py-6">
          <label className="flex items-center gap-3 text-sm text-bw-muted">Pagamentos
            <select aria-label="Ambiente de pagamentos" value={environment} onChange={(event) => { setEnvironment(event.target.value === "sandbox" ? "sandbox" : "live"); setPage(0); }} className="rounded-md border border-bw-line bg-bw-panel px-3 py-2 text-bw-ink">
              <option value="live">Reais</option><option value="sandbox">Teste</option>
            </select>
          </label>
        </div>
        <Suspense fallback={<Loading />}><SalesRows key={`${auth.userId}:${environment}:${page}`} userId={auth.userId} environment={environment} page={page} setPage={setPage} /></Suspense>
      </>}
    </div>
  </main>;
}

function SalesRows({ userId, environment, page, setPage }: { userId: string; environment: "live" | "sandbox"; page: number; setPage: (page: number) => void }) {
  const fetchSales = useServerFn(getSubscriptionSales);
  const { data: result, refetch, isFetching } = useSuspenseQuery({
    queryKey: ["subscription-sales", userId, environment, page],
    queryFn: async () => {
      try { return { sales: await fetchSales({ data: { environment, page } }), error: null }; }
      catch (error) { return { sales: null, error: error instanceof Error ? error.message : "Não foi possível carregar as assinaturas." }; }
    },
    refetchInterval: 15000,
    staleTime: 0,
  });
  if (!result.sales) return <section className="border-t border-bw-line py-10"><p role="alert" className="text-bw-muted">{result.error}</p><Button variant="outline" className="mt-4" disabled={isFetching} onClick={() => void refetch()}><RefreshCw />Tentar novamente</Button></section>;
  const { rows, total } = result.sales;
  return <section>
    <div className="mb-6 flex items-center justify-between gap-4"><p className="text-sm text-bw-muted"><span className="text-lg font-semibold tabular-nums text-bw-ink">{total}</span> {total === 1 ? "assinatura" : "assinaturas"} · {environment === "live" ? "Pagamentos reais" : "Pagamentos de teste"}</p><Button variant="outline" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className={isFetching ? "animate-spin motion-reduce:animate-none" : ""} />Atualizar</Button></div>
    {rows.length === 0 ? <p className="border-y border-bw-line py-12 text-bw-muted">Nenhuma assinatura {environment === "live" ? "real" : "de teste"} registrada.</p> : <>
      <div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm">
        <thead className="border-y border-bw-line text-xs text-bw-dim"><tr>{["Assinante", "Plano", "Status", "Próximo pagamento", "Contratação"].map((label) => <th key={label} className="px-3 py-4 font-medium">{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id} className="border-b border-bw-line"><td className="max-w-80 break-words px-3 py-5"><p className="font-medium">{row.name || row.email}</p>{row.name && <p className="text-bw-muted">{row.email}</p>}</td><td className="px-3 py-5">{row.plan}</td><td className="px-3 py-5 text-bw-muted">{STATUS[row.status] ?? row.status}{row.cancelAtPeriodEnd && <p className="mt-1 text-xs">Renovação cancelada</p>}</td><td className="px-3 py-5 tabular-nums">{dateLabel(row.nextPayment)}</td><td className="px-3 py-5 tabular-nums text-bw-muted">{dateLabel(row.createdAt)}</td></tr>)}</tbody>
      </table></div>
      <div className="md:hidden">{rows.map((row) => <article key={row.id} className="border-t border-bw-line py-5"><h2 className="break-words font-medium">{row.name || row.email}</h2>{row.name && <p className="break-words text-sm text-bw-muted">{row.email}</p>}<dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-bw-dim">Plano</dt><dd>{row.plan}</dd></div><div><dt className="text-bw-dim">Status</dt><dd>{STATUS[row.status] ?? row.status}</dd></div><div><dt className="text-bw-dim">Próximo pagamento</dt><dd>{dateLabel(row.nextPayment)}</dd></div><div><dt className="text-bw-dim">Contratação</dt><dd>{dateLabel(row.createdAt)}</dd></div></dl>{row.cancelAtPeriodEnd && <p className="mt-3 text-xs text-bw-muted">Renovação cancelada</p>}</article>)}</div>
    </>}
    <footer className="mt-6 flex items-center justify-between gap-4"><p className="text-xs text-bw-dim">Página {page + 1} de {Math.max(1, Math.ceil(total / 25))}</p><div className="flex gap-2"><Button aria-label="Página anterior" variant="outline" size="icon" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></Button><Button aria-label="Próxima página" variant="outline" size="icon" disabled={(page + 1) * 25 >= total} onClick={() => setPage(page + 1)}><ChevronRight /></Button></div></footer>
  </section>;
}