import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { useEnterprise } from "@/lib/enterprise/context";
import {
  deleteFinanceEntry,
  listFinanceEntries,
  saveFinanceEntry,
} from "@/lib/enterprise/modules.functions";
import {
  computeFinanceMetrics,
  formatCurrencyCents,
  parseBrlToCents,
  type FinanceKind,
  type FinanceStatus,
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

type Row = Tables<"enterprise_finance_entries">;

const KIND_LABELS: Record<FinanceKind, string> = {
  invoice: "Faturamento",
  revenue: "Receitas",
  expense: "Despesas",
  charge: "Cobranças",
};

const STATUS_LABELS: Record<FinanceStatus, string> = {
  pendente: "Pendente",
  pago: "Pago",
  atrasado: "Atrasado",
  cancelado: "Cancelado",
};

export function FinanceModule() {
  const { company, can, notify } = useEnterprise();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"fluxo" | FinanceKind | "relatorios">("fluxo");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<FinanceKind>("invoice");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [counterparty, setCounterparty] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [status, setStatus] = useState<FinanceStatus>("pendente");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const listFn = useServerFn(listFinanceEntries);
  const saveFn = useServerFn(saveFinanceEntry);
  const delFn = useServerFn(deleteFinanceEntry);

  const load = useCallback(async () => {
    if (!company || !can("financeiro")) return;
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

  const metrics = useMemo(() => computeFinanceMetrics(rows), [rows]);
  const filtered = useMemo(() => {
    const base = tab === "fluxo" || tab === "relatorios" ? rows : rows.filter((r) => r.kind === tab);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) =>
      [r.title, r.category, r.counterparty, r.status, r.notes].some((v) => v.toLowerCase().includes(q)),
    );
  }, [rows, tab, query]);

  const categorySummary = useMemo(() => {
    const map = new Map<string, { inCents: number; outCents: number }>();
    for (const r of rows) {
      if (r.status === "cancelado") continue;
      const key = r.category || "Sem categoria";
      const cur = map.get(key) ?? { inCents: 0, outCents: 0 };
      if (r.kind === "expense") cur.outCents += r.amount_cents;
      else cur.inCents += r.amount_cents;
      map.set(key, cur);
    }
    return [...map.entries()];
  }, [rows]);

  if (!can("financeiro")) return <EntAccessDenied moduleName="Gestão Financeira" />;

  function openNew(defaultKind?: FinanceKind) {
    setEditing(null);
    setKind(defaultKind ?? (tab === "fluxo" || tab === "relatorios" ? "invoice" : tab));
    setTitle("");
    setCategory("");
    setCounterparty("");
    setAmountInput("");
    setStatus("pendente");
    setDueDate("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setKind(row.kind as FinanceKind);
    setTitle(row.title);
    setCategory(row.category);
    setCounterparty(row.counterparty);
    setAmountInput(row.amount_cents ? (row.amount_cents / 100).toFixed(2).replace(".", ",") : "");
    setStatus(row.status as FinanceStatus);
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
          category: category.trim(),
          counterparty: counterparty.trim(),
          amount_cents: parseBrlToCents(amountInput),
          status,
          due_date: dueDate || null,
          paid_at: status === "pago" ? new Date().toISOString().slice(0, 10) : null,
          notes: notes.trim(),
        },
      });
      setModalOpen(false);
      notify(editing ? "Lançamento atualizado." : "Lançamento registrado.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao salvar lançamento.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!company) return;
    try {
      await delFn({ data: { companyId: company.id, id } });
      notify("Lançamento removido.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  return (
    <div>
      <EntPageHeader
        eyebrow="GESTÃO FINANCEIRA"
        title="Faturamento, Fluxo de Caixa e Cobranças"
        description="Controle de faturamento, receitas e despesas, fluxo de caixa líquido, cobranças e relatórios financeiros."
        action={
          <button type="button" className="bw-btn pri sm" onClick={() => openNew()}>
            <Plus className="h-4 w-4" />
            <span>Novo lançamento</span>
          </button>
        }
      />

      <EntKpiGrid
        items={[
          { label: "Faturamento", value: formatCurrencyCents(metrics.billedCents), hint: `A receber: ${formatCurrencyCents(metrics.pendingReceivableCents)}` },
          { label: "Receitas pagas", value: formatCurrencyCents(metrics.revenuePaidCents), hint: "Entradas confirmadas" },
          { label: "Despesas pagas", value: formatCurrencyCents(metrics.expensePaidCents), hint: `A pagar: ${formatCurrencyCents(metrics.pendingPayableCents)}` },
          { label: "Fluxo líquido", value: formatCurrencyCents(metrics.netCashflowCents), hint: `Em atraso: ${formatCurrencyCents(metrics.overdueChargesCents)}` },
        ]}
      />

      <EntTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "fluxo", label: "Fluxo de caixa", count: rows.length },
          ...(["invoice", "revenue", "expense", "charge"] as FinanceKind[]).map((k) => ({
            id: k,
            label: KIND_LABELS[k],
            count: rows.filter((r) => r.kind === k).length,
          })),
          { id: "relatorios", label: "Relatórios financeiros" },
        ]}
      />
      {tab !== "relatorios" && (
        <EntSearchBar value={query} onChange={setQuery} placeholder="Buscar lançamento, categoria ou cliente…" />
      )}

      {loading ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center text-[13.5px] text-bw-dim">
          Carregando dados financeiros…
        </div>
      ) : tab === "relatorios" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-bw-line bg-bw-panel p-5">
            <h2 className="m-0 font-[family-name:var(--font-heading)] text-[15px] font-semibold">
              Demonstrativo consolidado
            </h2>
            <div className="mt-4 flex flex-col gap-2.5 text-[13.5px]">
              <div className="flex justify-between border-b border-bw-line pb-2">
                <span className="text-bw-muted">Total faturado</span>
                <span className="font-[family-name:var(--font-mono)] text-bw-ink">{formatCurrencyCents(metrics.billedCents)}</span>
              </div>
              <div className="flex justify-between border-b border-bw-line pb-2">
                <span className="text-bw-muted">Entradas realizadas</span>
                <span className="font-[family-name:var(--font-mono)] text-bw-ink">{formatCurrencyCents(metrics.revenuePaidCents)}</span>
              </div>
              <div className="flex justify-between border-b border-bw-line pb-2">
                <span className="text-bw-muted">Saídas realizadas</span>
                <span className="font-[family-name:var(--font-mono)] text-bw-ink">{formatCurrencyCents(metrics.expensePaidCents)}</span>
              </div>
              <div className="flex justify-between pt-1 font-semibold">
                <span>Saldo líquido</span>
                <span className="font-[family-name:var(--font-mono)]">{formatCurrencyCents(metrics.netCashflowCents)}</span>
              </div>
            </div>
          </section>
          <section className="rounded-xl border border-bw-line bg-bw-panel p-5">
            <h2 className="m-0 font-[family-name:var(--font-heading)] text-[15px] font-semibold">
              Resumo por categoria
            </h2>
            {categorySummary.length === 0 ? (
              <p className="mt-4 mb-0 text-[13px] text-bw-dim">Nenhum lançamento registrado para consolidação.</p>
            ) : (
              <div className="mt-4 flex flex-col gap-2.5 text-[13px]">
                {categorySummary.map(([cat, vals]) => (
                  <div key={cat} className="flex items-center justify-between border-b border-bw-line pb-2 last:border-b-0">
                    <span className="text-bw-ink">{cat}</span>
                    <span className="font-[family-name:var(--font-mono)] text-bw-muted">
                      +{formatCurrencyCents(vals.inCents)} / -{formatCurrencyCents(vals.outCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center">
          <p className="m-0 text-[14px] text-bw-muted">Nenhum lançamento financeiro cadastrado.</p>
          <button type="button" className="bw-btn pri sm mt-4" onClick={() => openNew()}>
            Registrar primeiro lançamento
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-bw-line bg-bw-panel">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-bw-line text-[11px] tracking-[0.12em] text-bw-dim uppercase">
                <th className="px-4 py-3 font-medium">Descrição / Tipo</th>
                <th className="px-4 py-3 font-medium">Cliente / Fornecedor</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Valor</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-bw-line last:border-b-0">
                  <td className="px-4 py-3">
                    <div className="font-medium text-bw-ink">{item.title}</div>
                    <div className="text-[11.5px] text-bw-dim">
                      {KIND_LABELS[item.kind as FinanceKind] ?? item.kind}
                      {item.category ? ` · ${item.category}` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-bw-muted">{item.counterparty || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11.5px] ${item.status === "atrasado" ? "border-bw-danger text-bw-ink" : "border-bw-line2 bg-bw-bg text-bw-ink"}`}>
                      {STATUS_LABELS[item.status as FinanceStatus] ?? item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-bw-ink">
                    {item.kind === "expense" ? "-" : "+"}
                    {formatCurrencyCents(item.amount_cents)}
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

      <EntModal open={modalOpen} title={editing ? "Editar lançamento" : "Novo lançamento financeiro"} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => void handleSave(e)} className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fin-kind" className={ENT_LABEL_CLS}>Tipo</label>
              <select id="fin-kind" className={ENT_INPUT_CLS} value={kind} onChange={(e) => setKind(e.target.value as FinanceKind)}>
                {(Object.keys(KIND_LABELS) as FinanceKind[]).map((k) => (
                  <option key={k} value={k}>{KIND_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fin-status" className={ENT_LABEL_CLS}>Status</label>
              <select id="fin-status" className={ENT_INPUT_CLS} value={status} onChange={(e) => setStatus(e.target.value as FinanceStatus)}>
                {(Object.keys(STATUS_LABELS) as FinanceStatus[]).map((st) => (
                  <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="fin-title" className={ENT_LABEL_CLS}>Descrição</label>
            <input id="fin-title" className={ENT_INPUT_CLS} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Ex.: Mensalidade cliente corporativo" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fin-val" className={ENT_LABEL_CLS}>Valor (R$)</label>
              <input id="fin-val" className={ENT_INPUT_CLS} value={amountInput} onChange={(e) => setAmountInput(e.target.value)} required placeholder="2500,00" />
            </div>
            <div>
              <label htmlFor="fin-due" className={ENT_LABEL_CLS}>Vencimento</label>
              <input id="fin-due" type="date" className={ENT_INPUT_CLS} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fin-cat" className={ENT_LABEL_CLS}>Categoria</label>
              <input id="fin-cat" className={ENT_INPUT_CLS} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Vendas, Infraestrutura…" />
            </div>
            <div>
              <label htmlFor="fin-cp" className={ENT_LABEL_CLS}>Cliente / Fornecedor</label>
              <input id="fin-cp" className={ENT_INPUT_CLS} value={counterparty} onChange={(e) => setCounterparty(e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="fin-notes" className={ENT_LABEL_CLS}>Observações</label>
            <textarea id="fin-notes" rows={3} className={ENT_INPUT_CLS} value={notes} onChange={(e) => setNotes(e.target.value)} />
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