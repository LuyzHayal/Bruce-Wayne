import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { useEnterprise } from "@/lib/enterprise/context";
import {
  deleteAdminItem,
  listAdminItems,
  saveAdminItem,
} from "@/lib/enterprise/modules.functions";
import { computeAdminMetrics, type AdminKind } from "@/lib/enterprise/types";
import {
  ENT_INPUT_CLS,
  ENT_LABEL_CLS,
  EntAccessDenied,
  EntKpiGrid,
  EntModal,
  EntPageHeader,
  EntSearchBar,
  EntTabs,
} from "./EnterpriseUi";
import { GovernancePanel } from "./GovernancePanel";

type Row = Tables<"enterprise_admin_items">;

const KIND_LABELS: Record<AdminKind, string> = {
  employee: "Funcionários",
  department: "Departamentos",
  project: "Projetos",
  task: "Tarefas",
  automation: "Automações",
};

type AdminTab = AdminKind | "permissoes" | "auditoria" | "empresa";

export function AdminModule({
  initialTab,
  onTabChange,
}: {
  initialTab?: AdminTab | undefined;
  onTabChange?: (next: AdminTab) => void;
}) {
  const { company, can, isOwner, notify } = useEnterprise();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>(initialTab ?? "task");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<AdminKind>("task");
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [assigneeName, setAssigneeName] = useState("");
  const [assigneeEmail, setAssigneeEmail] = useState("");
  const [status, setStatus] = useState("ativo");
  const [priority, setPriority] = useState<"baixa" | "media" | "alta" | "critica">("media");
  const [progress, setProgress] = useState("0");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const listFn = useServerFn(listAdminItems);
  const saveFn = useServerFn(saveAdminItem);
  const delFn = useServerFn(deleteAdminItem);

  const load = useCallback(async () => {
    if (!company || !can("administrativo")) return;
    setLoading(true);
    try {
      setRows(await listFn({ data: { companyId: company.id } }));
    } finally {
      setLoading(false);
    }
  }, [company, can, listFn]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
      setQuery("");
    }
  }, [initialTab]);

  const metrics = useMemo(() => computeAdminMetrics(rows), [rows]);
  const isCrudTab = tab === "employee" || tab === "department" || tab === "project" || tab === "task" || tab === "automation";
  const filtered = useMemo(() => {
    if (!isCrudTab) return [];
    const base = rows.filter((r) => r.kind === tab);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) =>
      [r.title, r.department, r.assignee_name, r.assignee_email, r.status, r.notes].some((v) =>
        v.toLowerCase().includes(q),
      ),
    );
  }, [rows, tab, isCrudTab, query]);

  if (!can("administrativo") && !can("auditoria") && !isOwner) {
    return <EntAccessDenied moduleName="Gestão Administrativa" />;
  }

  function openNew() {
    setEditing(null);
    setKind(isCrudTab ? tab : "task");
    setTitle("");
    setDepartment("");
    setAssigneeName("");
    setAssigneeEmail("");
    setStatus("ativo");
    setPriority("media");
    setProgress("0");
    setDueDate("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setKind(row.kind as AdminKind);
    setTitle(row.title);
    setDepartment(row.department);
    setAssigneeName(row.assignee_name);
    setAssigneeEmail(row.assignee_email);
    setStatus(row.status);
    setPriority((["baixa", "media", "alta", "critica"].includes(row.priority) ? row.priority : "media") as "baixa" | "media" | "alta" | "critica");
    setProgress(String(row.progress_pct));
    setDueDate(row.due_date ?? "");
    setNotes(row.notes);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!company || !title.trim()) return;
    setSaving(true);
    try {
      await saveFn({
        data: {
          companyId: company.id,
          ...(editing ? { id: editing.id } : {}),
          kind,
          title: title.trim(),
          department: department.trim(),
          assignee_name: assigneeName.trim(),
          assignee_email: assigneeEmail.trim(),
          status,
          priority,
          progress_pct: Math.min(100, Math.max(0, Number.parseInt(progress || "0", 10) || 0)),
          due_date: dueDate || null,
          notes: notes.trim(),
        },
      });
      setModalOpen(false);
      notify(editing ? "Registro atualizado." : "Registro administrativo criado.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!company) return;
    try {
      await delFn({ data: { companyId: company.id, id } });
      notify("Registro removido.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  return (
    <div>
      <EntPageHeader
        eyebrow="GESTÃO ADMINISTRATIVA"
        title="Equipes, Projetos, Permissões e Auditoria"
        description="Funcionários, departamentos, cargos e permissões por módulo, projetos, tarefas, automações e histórico de auditoria."
        action={
          isCrudTab && can("administrativo") ? (
            <button type="button" className="bw-btn pri sm" onClick={openNew}>
              <Plus className="h-4 w-4" />
              <span>Novo registro</span>
            </button>
          ) : undefined
        }
      />

      <EntKpiGrid
        items={[
          { label: "Equipe & Deptos", value: `${metrics.employees} / ${metrics.departments}`, hint: "Funcionários / Departamentos" },
          { label: "Projetos ativos", value: String(metrics.activeProjects), hint: `${metrics.activeAutomations} automações ativas` },
          { label: "Tarefas abertas", value: String(metrics.openTasks), hint: `${metrics.doneTasks} concluídas` },
          { label: "Produtividade", value: `${metrics.productivityPct}%`, hint: "Taxa de conclusão de tarefas" },
        ]}
      />

      <EntTabs
        value={tab}
        onChange={(next) => {
          setTab(next);
          onTabChange?.(next);
        }}
        tabs={[
          ...(can("administrativo")
            ? (["task", "project", "employee", "department", "automation"] as AdminKind[]).map((k) => ({
                id: k as AdminTab,
                label: KIND_LABELS[k],
                count: rows.filter((r) => r.kind === k).length,
              }))
            : []),
          ...(isOwner ? [{ id: "permissoes" as AdminTab, label: "Cargos e Permissões" }] : []),
          ...(can("auditoria") ? [{ id: "auditoria" as AdminTab, label: "Auditoria e Acessos" }] : []),
          ...(isOwner ? [{ id: "empresa" as AdminTab, label: "Configurações" }] : []),
        ]}
      />
      {isCrudTab && (
        <EntSearchBar value={query} onChange={setQuery} placeholder={`Buscar em ${KIND_LABELS[tab].toLowerCase()}…`} />
      )}

      {tab === "permissoes" || tab === "auditoria" || tab === "empresa" ? (
        <GovernancePanel mode={tab} />
      ) : loading ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center text-[13.5px] text-bw-dim">
          Carregando registros administrativos…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center">
          <p className="m-0 text-[14px] text-bw-muted">Nenhum registro em {KIND_LABELS[tab]}.</p>
          <button type="button" className="bw-btn pri sm mt-4" onClick={openNew}>
            Adicionar primeiro item
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-bw-line bg-bw-panel">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-bw-line text-[11px] tracking-[0.12em] text-bw-dim uppercase">
                <th className="px-4 py-3 font-medium">Título / Departamento</th>
                <th className="px-4 py-3 font-medium">Responsável</th>
                <th className="px-4 py-3 font-medium">Status / Prioridade</th>
                <th className="px-4 py-3 font-medium text-right">Progresso</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-bw-line last:border-b-0">
                  <td className="px-4 py-3">
                    <div className="font-medium text-bw-ink">{item.title}</div>
                    {item.department && <div className="text-[12px] text-bw-muted">{item.department}</div>}
                  </td>
                  <td className="px-4 py-3 text-bw-muted">{item.assignee_name || item.assignee_email || "—"}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-bw-line2 bg-bw-bg px-2.5 py-0.5 text-[11.5px] text-bw-ink">
                      {item.status} · {item.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-bw-ink">
                    {item.progress_pct}%
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button type="button" className="bw-btn sm !px-2" aria-label="Editar" onClick={() => openEdit(item)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className="bw-btn danger sm !px-2" aria-label="Excluir" onClick={() => void handleDelete(item.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EntModal open={modalOpen} title={editing ? "Editar registro administrativo" : "Novo registro administrativo"} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => void handleSave(e)} className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="adm-kind" className={ENT_LABEL_CLS}>Tipo</label>
              <select id="adm-kind" className={ENT_INPUT_CLS} value={kind} onChange={(e) => setKind(e.target.value as AdminKind)}>
                {(Object.keys(KIND_LABELS) as AdminKind[]).map((k) => (
                  <option key={k} value={k}>{KIND_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="adm-dept" className={ENT_LABEL_CLS}>Departamento</label>
              <input id="adm-dept" className={ENT_INPUT_CLS} value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Comercial, Operações…" />
            </div>
          </div>
          <div>
            <label htmlFor="adm-title" className={ENT_LABEL_CLS}>Título / Nome</label>
            <input id="adm-title" className={ENT_INPUT_CLS} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="adm-assignee" className={ENT_LABEL_CLS}>Responsável</label>
              <input id="adm-assignee" className={ENT_INPUT_CLS} value={assigneeName} onChange={(e) => setAssigneeName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="adm-email" className={ENT_LABEL_CLS}>E-mail</label>
              <input id="adm-email" type="email" className={ENT_INPUT_CLS} value={assigneeEmail} onChange={(e) => setAssigneeEmail(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="adm-status" className={ENT_LABEL_CLS}>Status</label>
              <select id="adm-status" className={ENT_INPUT_CLS} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="ativo">Ativo</option>
                <option value="em_andamento">Em andamento</option>
                <option value="concluido">Concluído</option>
                <option value="inativo">Inativo</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-prio" className={ENT_LABEL_CLS}>Prioridade</label>
              <select id="adm-prio" className={ENT_INPUT_CLS} value={priority} onChange={(e) => setPriority(e.target.value as "baixa" | "media" | "alta" | "critica")}>
                <option value="baixa">Baixa</option>
                <option value="media">Média</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-prog" className={ENT_LABEL_CLS}>Progresso (%)</label>
              <input id="adm-prog" type="number" min={0} max={100} className={ENT_INPUT_CLS} value={progress} onChange={(e) => setProgress(e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="adm-notes" className={ENT_LABEL_CLS}>Observações</label>
            <textarea id="adm-notes" rows={3} className={ENT_INPUT_CLS} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className="bw-btn sm" onClick={() => setModalOpen(false)}>Cancelar</button>
            <button type="submit" className="bw-btn pri sm" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</button>
          </div>
        </form>
      </EntModal>
    </div>
  );
}