import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { useEnterprise } from "@/lib/enterprise/context";
import {
  deleteOperationsItem,
  listOperationsItems,
  saveOperationsItem,
} from "@/lib/enterprise/modules.functions";
import {
  computeOperationsMetrics,
  formatCurrencyCents,
  parseBrlToCents,
  type OperationsKind,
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

type Row = Tables<"enterprise_operations_items">;

const KIND_LABELS: Record<OperationsKind, string> = {
  marketing: "Marketing",
  support: "Atendimento",
  post_sale: "Pós-venda",
  product: "Produtos e serviços",
  inventory: "Estoque",
  supplier: "Fornecedores",
  purchase: "Compras",
};

const ALL_KINDS: OperationsKind[] = [
  "marketing",
  "support",
  "post_sale",
  "product",
  "inventory",
  "supplier",
  "purchase",
];

export function OperationsModule({
  initialTab,
  onTabChange,
}: {
  initialTab?: OperationsKind | undefined;
  onTabChange?: (next: OperationsKind) => void;
}) {
  const { company, can, notify } = useEnterprise();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<OperationsKind>(initialTab ?? "marketing");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<OperationsKind>("marketing");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [partnerName, setPartnerName] = useState("");
  const [status, setStatus] = useState("ativo");
  const [quantity, setQuantity] = useState("0");
  const [minQuantity, setMinQuantity] = useState("0");
  const [unitPrice, setUnitPrice] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  const listFn = useServerFn(listOperationsItems);
  const saveFn = useServerFn(saveOperationsItem);
  const delFn = useServerFn(deleteOperationsItem);

  const load = useCallback(async () => {
    if (!company || !can("empresarial")) return;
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

  const metrics = useMemo(() => computeOperationsMetrics(rows), [rows]);
  const filtered = useMemo(() => {
    const base = rows.filter((r) => r.kind === tab);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) =>
      [r.title, r.category, r.partner_name, r.status, r.notes].some((v) => v.toLowerCase().includes(q)),
    );
  }, [rows, tab, query]);

  if (!can("empresarial")) return <EntAccessDenied moduleName="Gestão Empresarial" />;

  function openNew() {
    setEditing(null);
    setKind(tab);
    setTitle("");
    setCategory("");
    setPartnerName("");
    setStatus("ativo");
    setQuantity("1");
    setMinQuantity("0");
    setUnitPrice("");
    setDueDate("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(row: Row) {
    setEditing(row);
    setKind(row.kind as OperationsKind);
    setTitle(row.title);
    setCategory(row.category);
    setPartnerName(row.partner_name);
    setStatus(row.status);
    setQuantity(String(row.quantity));
    setMinQuantity(String(row.min_quantity));
    setUnitPrice(row.unit_price_cents ? (row.unit_price_cents / 100).toFixed(2).replace(".", ",") : "");
    setDueDate(row.due_date ?? "");
    setNotes(row.notes);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!company || !title.trim()) return;
    setSaving(true);
    try {
      const qty = Math.max(0, Number.parseInt(quantity || "0", 10) || 0);
      const minQty = Math.max(0, Number.parseInt(minQuantity || "0", 10) || 0);
      const unitCents = parseBrlToCents(unitPrice);
      await saveFn({
        data: {
          companyId: company.id,
          ...(editing ? { id: editing.id } : {}),
          kind,
          title: title.trim(),
          category: category.trim(),
          partner_name: partnerName.trim(),
          status,
          quantity: qty,
          min_quantity: minQty,
          unit_price_cents: unitCents,
          total_cents: qty * unitCents,
          due_date: dueDate || null,
          notes: notes.trim(),
        },
      });
      setModalOpen(false);
      notify(editing ? "Registro operacional atualizado." : "Registro operacional criado.");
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
        eyebrow="GESTÃO EMPRESARIAL"
        title="Operações, Marketing, Estoque e Fornecedores"
        description="Marketing, atendimento, pós-venda, catálogo de produtos e serviços, estoque, fornecedores e compras."
        action={
          <button type="button" className="bw-btn pri sm" onClick={openNew}>
            <Plus className="h-4 w-4" />
            <span>Novo item</span>
          </button>
        }
      />

      <EntKpiGrid
        items={[
          { label: "Campanhas ativas", value: String(metrics.activeCampaigns), hint: "Marketing" },
          { label: "Chamados abertos", value: String(metrics.openTickets), hint: "Atendimento e pós-venda" },
          { label: "Estoque crítico", value: String(metrics.lowStockItems), hint: `${metrics.productsCount} produtos cadastrados` },
          { label: "Compras registradas", value: formatCurrencyCents(metrics.purchasesTotalCents), hint: `${metrics.suppliersCount} fornecedores` },
        ]}
      />

      <EntTabs
        value={tab}
        onChange={(next) => {
          setTab(next);
          onTabChange?.(next);
        }}
        tabs={ALL_KINDS.map((k) => ({
          id: k,
          label: KIND_LABELS[k],
          count: rows.filter((r) => r.kind === k).length,
        }))}
      />
      <EntSearchBar value={query} onChange={setQuery} placeholder={`Buscar em ${KIND_LABELS[tab].toLowerCase()}…`} />

      {loading ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center text-[13.5px] text-bw-dim">
          Carregando operações…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center">
          <p className="m-0 text-[14px] text-bw-muted">Nenhum registro em {KIND_LABELS[tab]}.</p>
          <button type="button" className="bw-btn pri sm mt-4" onClick={openNew}>
            Adicionar em {KIND_LABELS[tab]}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-bw-line bg-bw-panel">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-bw-line text-[11px] tracking-[0.12em] text-bw-dim uppercase">
                <th className="px-4 py-3 font-medium">Item / Categoria</th>
                <th className="px-4 py-3 font-medium">Parceiro / Cliente</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Qtd / Valor</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const lowStock = item.kind === "inventory" && item.quantity <= item.min_quantity;
                return (
                  <tr key={item.id} className="border-b border-bw-line last:border-b-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-bw-ink">{item.title}</div>
                      {item.category && <div className="text-[12px] text-bw-muted">{item.category}</div>}
                    </td>
                    <td className="px-4 py-3 text-bw-muted">{item.partner_name || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11.5px] ${lowStock ? "border-bw-danger text-bw-ink" : "border-bw-line2 bg-bw-bg text-bw-ink"}`}>
                        {lowStock ? "Estoque baixo" : item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] tabular-nums text-bw-ink">
                      {item.quantity > 0 ? `${item.quantity} un.` : ""}
                      {item.total_cents > 0 ? ` · ${formatCurrencyCents(item.total_cents)}` : item.unit_price_cents > 0 ? ` · ${formatCurrencyCents(item.unit_price_cents)}` : ""}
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <EntModal open={modalOpen} title={editing ? "Editar item empresarial" : "Novo item empresarial"} onClose={() => setModalOpen(false)}>
        <form onSubmit={(e) => void handleSave(e)} className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ops-kind" className={ENT_LABEL_CLS}>Área</label>
              <select id="ops-kind" className={ENT_INPUT_CLS} value={kind} onChange={(e) => setKind(e.target.value as OperationsKind)}>
                {ALL_KINDS.map((k) => (
                  <option key={k} value={k}>{KIND_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ops-status" className={ENT_LABEL_CLS}>Status</label>
              <select id="ops-status" className={ENT_INPUT_CLS} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="ativo">Ativo</option>
                <option value="em_andamento">Em andamento</option>
                <option value="pendente">Pendente</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="ops-title" className={ENT_LABEL_CLS}>Título / Nome</label>
            <input id="ops-title" className={ENT_INPUT_CLS} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ops-cat" className={ENT_LABEL_CLS}>Categoria</label>
              <input id="ops-cat" className={ENT_INPUT_CLS} value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div>
              <label htmlFor="ops-partner" className={ENT_LABEL_CLS}>Fornecedor / Cliente</label>
              <input id="ops-partner" className={ENT_INPUT_CLS} value={partnerName} onChange={(e) => setPartnerName(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="ops-qty" className={ENT_LABEL_CLS}>Quantidade</label>
              <input id="ops-qty" type="number" min={0} className={ENT_INPUT_CLS} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <label htmlFor="ops-min" className={ENT_LABEL_CLS}>Mínimo estoque</label>
              <input id="ops-min" type="number" min={0} className={ENT_INPUT_CLS} value={minQuantity} onChange={(e) => setMinQuantity(e.target.value)} />
            </div>
            <div>
              <label htmlFor="ops-price" className={ENT_LABEL_CLS}>Valor unitário (R$)</label>
              <input id="ops-price" className={ENT_INPUT_CLS} value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="0,00" />
            </div>
          </div>
          <div>
            <label htmlFor="ops-notes" className={ENT_LABEL_CLS}>Detalhes</label>
            <textarea id="ops-notes" rows={3} className={ENT_INPUT_CLS} value={notes} onChange={(e) => setNotes(e.target.value)} />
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