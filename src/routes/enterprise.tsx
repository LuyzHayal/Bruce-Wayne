import { useEffect, useState } from "react";
import { createFileRoute, Link, Navigate, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  Box,
  Cog,
  CreditCard,
  FileText,
  FolderKanban,
  Headphones,
  Home,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  Warehouse,
  X,
} from "lucide-react";
import logoMono from "@/assets/logo-mono.png";
import { supabase } from "@/integrations/supabase/client";
import { EnterpriseProvider, useEnterprise } from "@/lib/enterprise/context";
import { ROLE_LABELS, type EnterpriseModule } from "@/lib/enterprise/types";
import { EnterpriseAccessRestricted } from "@/components/enterprise/EnterpriseGate";

export const Route = createFileRoute("/enterprise")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login", search: { modo: "entrar" } });
  },
  head: () => ({
    meta: [
      { title: "Área do Proprietário — BRUCE" },
      { name: "description", content: "Ambiente privado de gestão do BRUCE." },
      { property: "og:title", content: "Área do Proprietário — BRUCE" },
      { property: "og:description", content: "Acesso restrito a proprietários e administradores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: EnterpriseLayoutRoot,
});

type EnterpriseNavItem = {
  id: string;
  to:
    | "/enterprise"
    | "/enterprise/assinaturas"
    | "/enterprise/comercial"
    | "/enterprise/empresarial"
    | "/enterprise/financeiro"
    | "/enterprise/administrativo"
    | "/enterprise/inteligencia";
  tab?: string;
  label: string;
  module?: EnterpriseModule;
  Icon: typeof Home;
};

const NAV_LINKS: EnterpriseNavItem[] = [
  { id: "inicio", to: "/enterprise", label: "Início", Icon: Home },
  { id: "assinaturas", to: "/enterprise/assinaturas", label: "Assinaturas", Icon: CreditCard },
  { id: "crm", to: "/enterprise/comercial", tab: "funil", label: "CRM", module: "comercial", Icon: Users },
  { id: "clientes", to: "/enterprise/comercial", tab: "client", label: "Clientes", module: "comercial", Icon: UserCheck },
  { id: "leads", to: "/enterprise/comercial", tab: "lead", label: "Leads", module: "comercial", Icon: UserPlus },
  { id: "vendas", to: "/enterprise/comercial", tab: "deal", label: "Vendas", module: "comercial", Icon: TrendingUp },
  { id: "marketing", to: "/enterprise/empresarial", tab: "marketing", label: "Marketing", module: "empresarial", Icon: Megaphone },
  { id: "atendimento", to: "/enterprise/empresarial", tab: "support", label: "Atendimento", module: "empresarial", Icon: Headphones },
  { id: "financeiro", to: "/enterprise/financeiro", label: "Financeiro", module: "financeiro", Icon: Wallet },
  { id: "contratos", to: "/enterprise/comercial", tab: "contract", label: "Contratos", module: "comercial", Icon: FileText },
  { id: "produtos", to: "/enterprise/empresarial", tab: "product", label: "Produtos", module: "empresarial", Icon: Box },
  { id: "estoque", to: "/enterprise/empresarial", tab: "inventory", label: "Estoque", module: "empresarial", Icon: Warehouse },
  { id: "projetos", to: "/enterprise/administrativo", tab: "project", label: "Projetos", module: "administrativo", Icon: FolderKanban },
  { id: "equipe", to: "/enterprise/administrativo", tab: "employee", label: "Equipe", module: "administrativo", Icon: UsersRound },
  { id: "fornecedores", to: "/enterprise/empresarial", tab: "supplier", label: "Fornecedores", module: "empresarial", Icon: Truck },
  { id: "relatorios", to: "/enterprise/inteligencia", label: "Relatórios", module: "inteligencia", Icon: BarChart3 },
  { id: "automacoes", to: "/enterprise/administrativo", tab: "automation", label: "Automações", module: "administrativo", Icon: Cog },
  { id: "configuracoes", to: "/enterprise/administrativo", tab: "empresa", label: "Configurações", module: "administrativo", Icon: SlidersHorizontal },
];

function formatDisplayName(email: string) {
  const prefix = email.split("@")[0] ?? "Administrador";
  return prefix
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function EnterpriseShell() {
  const {
    authChecked,
    signedIn,
    loading,
    session,
    company,
    setActiveCompanyId,
    can,
    isOwner,
    toastMsg,
    signOut,
  } = useEnterprise();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [clock, setClock] = useState("");
  const location = useRouterState({
    select: (s) => ({ pathname: s.location.pathname, searchStr: s.location.searchStr }),
  });

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const d = now.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
      const t = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      setClock(`${d} • ${t}`);
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  if (!authChecked || (signedIn && loading && !session)) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-bw-bg text-bw-ink">
        <div className="bw-logo !h-11 !w-11 opacity-80">
          <img src={logoMono} alt="BRUCE ENTERPRISE" />
        </div>
      </div>
    );
  }

  if (!signedIn) return <Navigate to="/login" search={{ modo: "entrar" }} replace />;
  if (!session?.siteAdmin || !session.authorized || !company) return <EnterpriseAccessRestricted />;

  const visibleNav = NAV_LINKS.filter((item) => {
    if (!item.module) return true;
    if (item.module === "administrativo") return can("administrativo") || can("auditoria") || isOwner;
    return can(item.module);
  });

  const activeTabParam = new URLSearchParams(location.searchStr).get("tab");
  const displayName = formatDisplayName(session.userEmail);

  function isNavActive(item: EnterpriseNavItem) {
    if (item.to === "/enterprise") {
      return location.pathname === "/enterprise" || location.pathname === "/enterprise/";
    }
    if (!location.pathname.startsWith(item.to)) return false;
    if (!item.tab) return true;
    if (activeTabParam) return activeTabParam === item.tab;
    if (item.to === "/enterprise/comercial") return item.tab === "funil";
    if (item.to === "/enterprise/empresarial") return item.tab === "marketing";
    if (item.to === "/enterprise/administrativo") return item.tab === "project";
    return false;
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-bw-bg p-4">
      <div className="flex-none">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-bw-line pb-4">
          <div className="flex items-center gap-2.5">
            <div className="bw-logo">
              <img src={logoMono} alt="BRUCE ENTERPRISE" />
            </div>
            <div>
              <div className="font-[family-name:var(--font-heading)] text-[13px] font-semibold tracking-[0.16em] text-bw-ink">
                BRUCE
              </div>
              <div className="text-[10.5px] tracking-[0.18em] text-bw-dim uppercase">ENTERPRISE</div>
            </div>
          </div>
          <button type="button" className="bw-btn sm lg:!hidden" aria-label="Fechar menu" onClick={() => setMobileMenu(false)}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-bw-line bg-bw-panel p-3">
          <div className="text-[10.5px] tracking-[0.14em] text-bw-dim uppercase">Empresa ativa</div>
          {session.companies.length > 1 ? (
            <select
              aria-label="Selecionar empresa"
              className="mt-1 w-full rounded-md border border-bw-line2 bg-bw-bg px-2 py-1 text-[13px] text-bw-ink"
              value={company.id}
              onChange={(e) => setActiveCompanyId(e.target.value)}
            >
              {session.companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          ) : (
            <div className="mt-0.5 truncate text-[13.5px] font-medium text-bw-ink">{company.name}</div>
          )}
          <div className="mt-1 text-[11.5px] text-bw-muted">
            {ROLE_LABELS[company.role]} · {session.userEmail}
          </div>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto pr-1" aria-label="Departamentos BRUCE ENTERPRISE">
        {visibleNav.map((item) => {
          const active = isNavActive(item);
          const { Icon } = item;
          const navClass = `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
            active ? "bg-bw-ink text-bw-bg" : "text-bw-muted hover:bg-bw-panel hover:text-bw-ink"
          }`;
          return item.tab ? (
            <Link
              key={item.id}
              to={item.to}
              search={{ tab: item.tab }}
              onClick={() => setMobileMenu(false)}
              className={navClass}
            >
              <Icon className="h-4 w-4 flex-none" />
              <span>{item.label}</span>
            </Link>
          ) : (
            <Link
              key={item.id}
              to={item.to}
              onClick={() => setMobileMenu(false)}
              className={navClass}
            >
              <Icon className="h-4 w-4 flex-none" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-3 flex flex-none flex-col gap-2 border-t border-bw-line pt-3">
        <div className="flex items-center justify-between px-1 text-[11.5px] text-bw-dim">
          <span className="flex items-center gap-2">
            <i className="bw-dot on" />
            <span>Sistema Online</span>
          </span>
          <span className="font-[family-name:var(--font-mono)]">v3.0</span>
        </div>
        <Link to="/proprietario" className="bw-btn sm w-full justify-start">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Área do Proprietário</span>
        </Link>
        <Link to="/admin" className="bw-btn sm w-full justify-start">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Administração do site</span>
        </Link>
        <Link to="/" className="bw-btn sm w-full justify-start">
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Abrir BRUCE APP</span>
        </Link>
        <button type="button" className="bw-btn sm w-full justify-start" onClick={() => void signOut()}>
          <LogOut className="h-3.5 w-3.5" />
          <span>Sair da conta</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh w-full bg-bw-bg text-bw-ink">
      <aside className="sticky top-0 hidden h-dvh w-[256px] flex-none border-r border-bw-line lg:block">{sidebar}</aside>
      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex bg-black/80 lg:hidden" onClick={(e) => { if (e.target === e.currentTarget) setMobileMenu(false); }}>
          <aside className="h-full w-[272px] border-r border-bw-line2 bg-bw-bg">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-bw-line bg-bw-bg/95 px-4 py-3 backdrop-blur sm:px-8 lg:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="bw-btn sm lg:!hidden" aria-label="Abrir menu" onClick={() => setMobileMenu(true)}>
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate font-[family-name:var(--font-heading)] text-[14px] font-semibold text-bw-ink sm:text-[17px]">
                Olá, {displayName}.
              </div>
              <div className="hidden truncate text-[12.5px] text-bw-muted sm:block">
                Bem-vindo de volta ao BRUCE Enterprise · {company.name}
              </div>
            </div>
          </div>
          <div className="flex flex-none items-center gap-2 sm:gap-3">
            {clock && (
              <span className="hidden font-[family-name:var(--font-mono)] text-[12px] text-bw-muted md:inline">
                {clock}
              </span>
            )}
            <Link to="/admin" className="bw-btn sm" title="Administração e notificações Pix">
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
            <Link to="/" className="bw-btn sm">App</Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </main>
      </div>
      {toastMsg && (
        <div className="bw-toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

function EnterpriseLayoutRoot() {
  return (
    <EnterpriseProvider>
      <EnterpriseShell />
    </EnterpriseProvider>
  );
}