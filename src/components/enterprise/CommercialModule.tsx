import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { useEnterprise } from "@/lib/enterprise/context";
import {
  deleteCommercialItem,
  listCommercialItems,
  saveCommercialItem,
} from "@/lib/enterprise/modules.functions";
import {
  computeCommercialMetrics,
  formatCurrencyCents,
  parseBrlToCents,
  type CommercialKind,
  type CommercialStage,
} from "@/lib/enterprise/types";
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

type Row = Tables<"enterprise_commercial_items">;

const KIND_LABELS: Record<CommercialKind, string> = {
  client: "Clientes",
  lead: "Leads",
  deal: "Negociações",
  proposal: "Propostas",
  contract: "Contratos",
  goal: "Metas",
};

const STAGE_LABELS: Record<CommercialStage, string> = {
  novo: "Novo",
  qualificacao: "Qualificação",
  proposta: "Proposta",
  negociacao: "Negociação",
  ganho: "Ganho",
  perdido: "Perdido",
};

const STAGES: CommercialStage[] = ["novo", "qualificacao", "proposta", "negociacao", "ganho", "perdido"];

export function CommercialModule({
  initialTab,
  onTabChange,
}: {
  initialTab?: "funil" | CommercialKind | undefined;
  onTabChange?: (next: "funil" | CommercialKind) => void;
}) {
  const { company, can, notify } = useEnterprise();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"funil" | CommercialKind>(initialTab ?? "funil");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<CommercialKind>("lead");
  const [title, setTitle] = useState("");
  const [accountName, setAccountName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [stage, setStage] = useState<CommercialStage>("novo");
  const [status, setStatus] = useState("ativo");
  const [valueInput, setValueInput] = useState("");
  const [probability, setProbability] = useState("50");
  const [ownerName, setOwnerName] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const listFn = useServerFn(listCommercialItems);
  const saveFn = useServerFn(saveCommercialItem);
  const delFn = useServerFn(deleteCommercialItem);

  const load = useCallback(async () => {
    if (!company || !can("comercial")) return;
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

  const metrics = useMemo(() => computeCommercialMetrics(rows), [rows]);
  const filtered = useMemo(() => {
    const base = tab === "funil" ? rows.filter((r) => r.kind === "lead" || r.kind === "deal") : rows.filter((r) => r.kind === tab);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) =>
      [r.title, r.account_name, r.contact_name, r.contact_email, r.owner_name, r.stage, r.notes]
        .some((v) => v.toLowerCase().includes(q)),
    );
  }, [rows, tab, query]);

  if (!can("comercial")) return <EntAccessDenied moduleName="Gestão Comercial" />;

  function openNew(defaultKind?: CommercialKind) {
    setEditing(null);
    setKind(defaultKind ?? (tab === "funil" ? "deal" : tab));
    setTitle("");
    setAccountName("");
    setContactName("");
    setContactEmail("");
    setContactPhone("");
    setStage("novo");
    setStatus("ativo");
    setValueInput("");
    setProbability("50");
    setOwnerName("");
    setDueDate("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setKind(row.kind as CommercialKind);
    setTitle(row.title);
    setAccountName(row.account_name);
    setContactName(row.contact_name);
    setContactEmail(row.contact_email);
    setContactPhone(row.contact_phone);
    setStage((STAGES.includes(row.stage as CommercialStage) ? row.stage : "novo") as CommercialStage);
    setStatus(row.status);
    setValueInput(row.value_cents ? (row.value_cents / 100).toFixed(2).replace(".", ",") : "");
    setProbability(String(row.probability_pct));
    setOwnerName(row.owner_name);
    setDueDate(row.due_date ?? "");
    setNotes(row.notes);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!company || !title.trim()) return;
    setSaving(true);
    try {
      const prob = Math.min(100, Math.max(0, Number.parseInt(probability || "50", 10) || 0));
      await saveFn({
        data: {
          companyId: company.id,
          ...(editing ? { id: editing.id } : {}),
          kind,
          title: title.trim(),
          account_name: accountName.trim(),
          contact_name: contactName.trim(),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          stage,
          status,
          value_cents: parseBrlToCents(valueInput),
          probability_pct: prob,
          owner_name: ownerName.trim(),
          due_date: dueDate || null,
          notes: notes.trim(),
        },
      });
      setModalOpen(false);
      notify(editing ? "Registro comercial atualizado." : "Registro comercial criado.");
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
        eyebrow="GESTÃO COMERCIAL"
        title="CRM, Funil de Vendas e Negociações"
        description="Clientes, leads, oportunidades, propostas comerciais, contratos e metas de conversão."
        action={
          <button type="button" className="bw-btn pri sm" onClick={() => openNew()}>
            <Plus className="h-4 w-4" />
            <span>Novo registro</span>
          </button>
        }
      />

      <EntKpiGrid
        items={[
          { label: "Pipeline aberto", value: formatCurrencyCents(metrics.pipelineCents), hint: `${metrics.openDeals} oportunidades` },
          { label: "Receita ganha", value: formatCurrencyCents(metrics.wonCents), hint: `${metrics.wonDeals} fechadas` },
          { label: "Taxa de conversão", value: `${metrics.conversionRate}%`, hint: `Previsão: ${formatCurrencyCents(metrics.weightedForecastCents)}` },
          { label: "Clientes & Contratos", value: `${metrics.clients} / ${metrics.contractsActive}`, hint: `${metrics.proposalsOpen} propostas ativas` },
        ]}
      />

      <EntTabs
        value={tab}
        onChange={(next) => {
          setTab(next);
          onTabChange?.(next);
        }}
        tabs={[
          { id: "funil", label: "Funil de vendas", count: rows.filter((r) => r.kind === "lead" || r.kind === "deal").length },
          ...(["client", "lead", "deal", "proposal", "contract", "goal"] as CommercialKind[]).map((k) => ({
            id: k,
            label: KIND_LABELS[k],
            count: rows.filter((r) => r.kind === k).length,
          })),
        ]}
      />
      <EntSearchBar value={query} onChange={setQuery} placeholder="Buscar cliente, lead, negócio ou responsável…" />

      {loading ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center text-[13.5px] text-bw-dim">
          Carregando registros comerciais…
        </div>
      ) : tab === "funil" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {STAGES.map((st) => {
            const stRows = filtered.filter((r) => r.stage === st);
            const sum = stRows.reduce((acc, r) => acc + r.value_cents, 0);
            return (
              <section key={st} className="rounded-xl border border-bw-line bg-bw-panel p-4">
                <div className="mb-3 flex items-center justify-between border-b border-bw-line pb-2.5">
                  <h2 className="m-0 font-[family-name:var(--font-heading)] text-[13px] font-semibold tracking-[0.08em] uppercase">
                    {STAGE_LABELS[st]} ({stRows.length})
                  </h2>
                  <span className="font-[family-name:var(--font-mono)] text-[12px] text-bw-muted">
                    {formatCurrencyCents(sum)}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {stRows.length === 0 ? (
                    <p className="m-0 py-3 text-[12.5px] text-bw-dim">Nenhum item nesta etapa.</p>
                  ) : (
                    stRows.map((item) => (
                      <div key={item.id} className="rounded-lg border border-bw-line bg-bw-bg p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[13.5px] font-medium text-bw-ink">{item.title}</div>
                            {item.account_name && <div className="truncate text-[12px] text-bw-muted">{item.account_name}</div>}
                          </div>
                          <button type="button" className="bw-btn sm !px-2" aria-label="Editar" onClick={() => openEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[12px] text-bw-dim">
                          <span className="font-[family-name:var(--font-mono)] text-bw-ink">
                            {formatCurrencyCents(item.value_cents)}
                          </span>
                          <span>{item.probability_pct}% prob.</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center">
          <p className="m-0 text-[14px] text-bw-muted">Nenhum registro em {KIND_LABELS[tab]}.</p>
          <button type="button" className="bw-btn pri sm mt-4" onClick={() => openNew(tab)}>
            Adicionar primeiro item
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-bw-line bg-bw-panel">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-bw-line text-[11px] tracking-[0.12em] text-bw-dim uppercase">
                <th className="px-4 py-3 font-medium">Título / Conta</th>
                <th className="px-4 py-3 font-medium">Contato</th>
                <th className="px-4 py-3 font-medium">Estágio / Status</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-bw-line last:border-b-0">
                  <td className="px-4 py-3">
                    <div className="font-medium text-bw-ink">{item.title}</div>
                    {item.account_name && <div className="text-[12px] text-bw-muted">{item.account_name}</div>}
                  </td>
                  <td className="px-4 py-3 text-bw-muted">
                    <div>{item.contact_name || "—"}</div>
                    {item.contact_email && <div className="text-[11.5px] text-bw-dim">{item.contact_email}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-bw-line2 bg-bw-bg px-2.5 py-0.5 text-[11.5px] text-bw-ink">
                      {STAGE_LABELS[item.stage as CommercialStage] ?? item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-bw-ink">
                    {formatCurrencyCents(item.value_cents)}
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

      <EntModal open={modalOpen} title={editing ? "Editar registro comercial" : "Novo registro comercial"} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => void handleSave(e)} className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="com-kind" className={ENT_LABEL_CLS}>Tipo</label>
              <select id="com-kind" className={ENT_INPUT_CLS} value={kind} onChange={(e) => setKind(e.target.value as CommercialKind)}>
                {(Object.keys(KIND_LABELS) as CommercialKind[]).map((k) => (
                  <option key={k} value={k}>{KIND_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="com-stage" className={ENT_LABEL_CLS}>Etapa do funil</label>
              <select id="com-stage" className={ENT_INPUT_CLS} value={stage} onChange={(e) => setStage(e.target.value as CommercialStage)}>
                {STAGES.map((st) => (
                  <option key={st} value={st}>{STAGE_LABELS[st]}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="com-title" className={ENT_LABEL_CLS}>Título</label>
            <input id="com-title" className={ENT_INPUT_CLS} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Ex.: Contrato anual Grupo Atlas" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="com-acc" className={ENT_LABEL_CLS}>Empresa / Cliente</label>
              <input id="com-acc" className={ENT_INPUT_CLS} value={accountName} onChange={(e) => setAccountName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="com-val" className={ENT_LABEL_CLS}>Valor (R$)</label>
              <input id="com-val" className={ENT_INPUT_CLS} value={valueInput} onChange={(e) => setValueInput(e.target.value)} placeholder="15000,00" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="com-contact" className={ENT_LABEL_CLS}>Contato</label>
              <input id="com-contact" className={ENT_INPUT_CLS} value={contactName} onChange={(e) => setContactName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="com-email" className={ENT_LABEL_CLS}>E-mail</label>
              <input id="com-email" type="email" className={ENT_INPUT_CLS} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="com-phone" className={ENT_LABEL_CLS}>Telefone</label>
              <input id="com-phone" className={ENT_INPUT_CLS} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </div>
            <div>
              <label htmlFor="com-prob" className={ENT_LABEL_CLS}>Probabilidade (%)</label>
              <input id="com-prob" type="number" min={0} max={100} className={ENT_INPUT_CLS} value={probability} onChange={(e) => setProbability(e.target.value)} />
            </div>
            <div>
              <label htmlFor="com-due" className={ENT_LABEL_CLS}>Previsão / Prazo</label>
              <input id="com-due" type="date" className={ENT_INPUT_CLS} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="com-notes" className={ENT_LABEL_CLS}>Observações</label>
            <textarea id="com-notes" rows={3} className={ENT_INPUT_CLS} value={notes} onChange={(e) => setNotes(e.target.value)} />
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