import { createFileRoute } from "@tanstack/react-router";
import { AdminModule } from "@/components/enterprise/AdminModule";

const VALID_TABS = new Set(["task", "project", "employee", "department", "automation", "permissoes", "auditoria", "empresa"]);

export const Route = createFileRoute("/enterprise/administrativo")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const raw = search["tab"];
    if (typeof raw === "string" && VALID_TABS.has(raw)) return { tab: raw };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Gestão Administrativa — BRUCE ENTERPRISE" },
      { name: "description", content: "Funcionários, departamentos, cargos e permissões, projetos, tarefas e auditoria." },
      { property: "og:title", content: "Gestão Administrativa — BRUCE ENTERPRISE" },
      { property: "og:description", content: "Governança, equipes, permissões e auditoria no BRUCE ENTERPRISE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminRoutePage,
});

function AdminRoutePage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminModule
      initialTab={tab as "task" | "project" | "employee" | "department" | "automation" | "permissoes" | "auditoria" | "empresa" | undefined}
      onTabChange={(next) => void navigate({ search: { tab: next }, replace: true })}
    />
  );
}