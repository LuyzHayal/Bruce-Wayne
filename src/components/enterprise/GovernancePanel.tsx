import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ShieldAlert, UserPlus } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { useEnterprise } from "@/lib/enterprise/context";
import {
  cancelCompanyInvite,
  createCompanyInvite,
  listAuditLogs,
  listCompanyMembersAndInvites,
  updateCompanySettings,
  updateMemberPermissions,
} from "@/lib/enterprise/enterprise.functions";
import {
  ALL_ENTERPRISE_MODULES,
  MODULE_LABELS,
  ROLE_LABELS,
  defaultModulePermissions,
  normalizePermissions,
  type EnterpriseModule,
  type EnterpriseRole,
  type ModulePermissions,
} from "@/lib/enterprise/types";
import { ENT_INPUT_CLS, ENT_LABEL_CLS } from "./EnterpriseUi";

type MemberRow = Tables<"enterprise_memberships">;
type InviteRow = Tables<"enterprise_invites">;
type AuditRow = Tables<"enterprise_audit_logs">;

export function GovernancePanel({ mode }: { mode: "permissoes" | "auditoria" | "empresa" }) {
  const { company, isOwner, can, notify, refresh } = useEnterprise();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<"admin" | "manager" | "employee">("admin");
  const [invCrm, setInvCrm] = useState(true);
  const [invDept, setInvDept] = useState("");
  const [invPerms, setInvPerms] = useState<ModulePermissions>({
    ...defaultModulePermissions(false),
    comercial: true,
  });

  const [compName, setCompName] = useState(company?.name ?? "");
  const [compSeg, setCompSeg] = useState(company?.segment ?? "");
  const [compDoc, setCompDoc] = useState(company?.document ?? "");

  const listGovFn = useServerFn(listCompanyMembersAndInvites);
  const createInvFn = useServerFn(createCompanyInvite);
  const updateMemFn = useServerFn(updateMemberPermissions);
  const cancelInvFn = useServerFn(cancelCompanyInvite);
  const auditFn = useServerFn(listAuditLogs);
  const updateCompFn = useServerFn(updateCompanySettings);

  useEffect(() => {
    setCompName(company?.name ?? "");
    setCompSeg(company?.segment ?? "");
    setCompDoc(company?.document ?? "");
  }, [company]);

  const load = useCallback(async () => {
    if (!company) return;
    setLoading(true);
    try {
      if (mode === "permissoes" && isOwner) {
        const res = await listGovFn({ data: { companyId: company.id } });
        setMembers(res.members);
        setInvites(res.invites);
      } else if (mode === "auditoria" && can("auditoria")) {
        setAudits(await auditFn({ data: { companyId: company.id, limit: 60 } }));
      }
    } finally {
      setLoading(false);
    }
  }, [company, mode, isOwner, can, listGovFn, auditFn]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!company || !invEmail.trim()) return;
    setBusy(true);
    try {
      await createInvFn({
        data: {
          companyId: company.id,
          email: invEmail.trim(),
          role: invRole,
          crmAccessEnabled: invRole === "employee" ? false : invCrm,
          department: invDept.trim(),
          jobTitle: ROLE_LABELS[invRole],
          permissions: invPerms,
        },
      });
      setInvEmail("");
      setInvDept("");
      notify("Convite registrado com permissões definidas.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao criar convite.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleMember(m: MemberRow, patch: { isActive?: boolean; perm?: EnterpriseModule; crm?: boolean }) {
    if (!company || m.role === "owner") return;
    const curPerms = normalizePermissions(m.module_permissions, m.role as EnterpriseRole);
    const nextPerms = patch.perm ? { ...curPerms, [patch.perm]: !curPerms[patch.perm] } : curPerms;
    try {
      await updateMemFn({
        data: {
          companyId: company.id,
          membershipId: m.id,
          role: (m.role === "admin" || m.role === "manager" || m.role === "employee" ? m.role : "employee"),
          crmAccessEnabled: patch.crm !== undefined ? patch.crm : m.crm_access_enabled,
          department: m.department,
          jobTitle: m.job_title,
          permissions: nextPerms,
          isActive: patch.isActive !== undefined ? patch.isActive : m.is_active,
        },
      });
      notify(patch.isActive === false ? "Acesso revogado imediatamente." : "Permissões atualizadas.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Falha ao atualizar membro.");
    }
  }

  async function handleCancelInvite(inviteId: string) {
    if (!company) return;
    try {
      await cancelInvFn({ data: { companyId: company.id, inviteId } });
      notify("Convite revogado.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Falha ao cancelar convite.");
    }
  }

  async function handleSaveCompany(e: FormEvent) {
    e.preventDefault();
    if (!company || !compName.trim()) return;
    setBusy(true);
    try {
      await updateCompFn({
        data: { companyId: company.id, name: compName.trim(), segment: compSeg.trim(), document: compDoc.trim() },
      });
      notify("Configurações empresariais salvas.");
      await refresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao salvar empresa.");
    } finally {
      setBusy(false);
    }
  }

  if (mode === "empresa") {
    if (!isOwner) {
      return <p className="text-[13.5px] text-bw-muted">Apenas o proprietário pode alterar configurações empresariais.</p>;
    }
    return (
      <form onSubmit={(e) => void handleSaveCompany(e)} className="max-w-[540px] rounded-xl border border-bw-line bg-bw-panel p-5">
        <h2 className="m-0 font-[family-name:var(--font-heading)] text-[15px] font-semibold">Configurações empresariais</h2>
        <div className="mt-4 grid gap-3">
          <div>
            <label htmlFor="cfg-name" className={ENT_LABEL_CLS}>Nome da empresa</label>
            <input id="cfg-name" className={ENT_INPUT_CLS} value={compName} onChange={(e) => setCompName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="cfg-seg" className={ENT_LABEL_CLS}>Segmento</label>
            <input id="cfg-seg" className={ENT_INPUT_CLS} value={compSeg} onChange={(e) => setCompSeg(e.target.value)} />
          </div>
          <div>
            <label htmlFor="cfg-doc" className={ENT_LABEL_CLS}>Documento / CNPJ</label>
            <input id="cfg-doc" className={ENT_INPUT_CLS} value={compDoc} onChange={(e) => setCompDoc(e.target.value)} />
          </div>
          <button type="submit" className="bw-btn pri sm mt-1 w-fit" disabled={busy}>
            {busy ? "Salvando…" : "Salvar configurações"}
          </button>
        </div>
      </form>
    );
  }

  if (mode === "auditoria") {
    if (!can("auditoria")) {
      return <p className="text-[13.5px] text-bw-muted">Sem permissão para visualizar logs de auditoria.</p>;
    }
    return loading ? (
      <div className="rounded-xl border border-bw-line bg-bw-panel p-8 text-center text-[13px] text-bw-dim">Carregando auditoria…</div>
    ) : (
      <div className="overflow-x-auto rounded-xl border border-bw-line bg-bw-panel">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-bw-line text-[11px] tracking-[0.12em] text-bw-dim uppercase">
              <th className="px-4 py-3 font-medium">Data / Hora</th>
              <th className="px-4 py-3 font-medium">Usuário</th>
              <th className="px-4 py-3 font-medium">Ação</th>
              <th className="px-4 py-3 font-medium">Módulo</th>
              <th className="px-4 py-3 font-medium">Origem</th>
            </tr>
          </thead>
          <tbody>
            {audits.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-bw-dim">Nenhum evento registrado ainda.</td>
              </tr>
            ) : (
              audits.map((a) => (
                <tr key={a.id} className="border-b border-bw-line last:border-b-0">
                  <td className="px-4 py-2.5 font-[family-name:var(--font-mono)] text-bw-dim">
                    {new Date(a.created_at).toLocaleString("pt-BR")}
                  </td>
                  <td className="px-4 py-2.5 text-bw-ink">{a.actor_email || a.actor_user_id.slice(0, 8)}</td>
                  <td className="px-4 py-2.5 font-medium text-bw-ink">{a.action}</td>
                  <td className="px-4 py-2.5 text-bw-muted">{a.module}</td>
                  <td className="px-4 py-2.5">
                    <span className="rounded-full border border-bw-line2 bg-bw-bg px-2 py-0.5 text-[11px] text-bw-muted">
                      {a.source === "bruce_ai" ? "BRUCE IA" : a.source === "auth" ? "Acesso" : "CRM"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  // mode === "permissoes"
  if (!isOwner) {
    return <p className="text-[13.5px] text-bw-muted">Apenas o proprietário pode criar administradores, enviar convites e revogar acessos.</p>;
  }

  return (
    <div className="grid gap-5">
      <form onSubmit={(e) => void handleInvite(e)} className="rounded-xl border border-bw-line bg-bw-panel p-5">
        <div className="mb-3 flex items-center gap-2 font-[family-name:var(--font-heading)] text-[14px] font-semibold">
          <UserPlus className="h-4 w-4" />
          <span>Convidar administrador, gerente ou funcionário</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="inv-email" className={ENT_LABEL_CLS}>E-mail</label>
            <input id="inv-email" type="email" className={ENT_INPUT_CLS} value={invEmail} onChange={(e) => setInvEmail(e.target.value)} required placeholder="gestor@empresa.com" />
          </div>
          <div>
            <label htmlFor="inv-role" className={ENT_LABEL_CLS}>Perfil</label>
            <select
              id="inv-role"
              className={ENT_INPUT_CLS}
              value={invRole}
              onChange={(e) => {
                const next = e.target.value as "admin" | "manager" | "employee";
                setInvRole(next);
                setInvCrm(next !== "employee");
              }}
            >
              <option value="admin">Administrador (conforme permissões)</option>
              <option value="manager">Gerente (apenas se autorizado)</option>
              <option value="employee">Funcionário (sem acesso ao CRM)</option>
            </select>
          </div>
          <div>
            <label htmlFor="inv-dept" className={ENT_LABEL_CLS}>Departamento</label>
            <input id="inv-dept" className={ENT_INPUT_CLS} value={invDept} onChange={(e) => setInvDept(e.target.value)} placeholder="Comercial, Financeiro…" />
          </div>
        </div>
        {invRole !== "employee" && (
          <div className="mt-4">
            <label className="mb-2 flex items-center gap-2 text-[13px] text-bw-ink">
              <input type="checkbox" checked={invCrm} onChange={(e) => setInvCrm(e.target.checked)} />
              <span>Autorizar entrada no CRM BRUCE ENTERPRISE</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_ENTERPRISE_MODULES.map((mod) => (
                <label key={mod} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-bw-line2 bg-bw-bg px-2.5 py-1.5 text-[12px] text-bw-ink">
                  <input
                    type="checkbox"
                    checked={invPerms[mod]}
                    onChange={(e) => setInvPerms((p) => ({ ...p, [mod]: e.target.checked }))}
                  />
                  <span>{MODULE_LABELS[mod].short}</span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="mt-4">
          <button type="submit" className="bw-btn pri sm" disabled={busy}>
            {busy ? "Enviando…" : "Criar convite com permissões"}
          </button>
        </div>
      </form>

      <section className="rounded-xl border border-bw-line bg-bw-panel p-5">
        <h2 className="m-0 font-[family-name:var(--font-heading)] text-[14px] font-semibold">
          Membros e controle de permissões ({members.length})
        </h2>
        <div className="mt-3 flex flex-col gap-3">
          {members.map((m) => {
            const perms = normalizePermissions(m.module_permissions, m.role as EnterpriseRole);
            return (
              <div key={m.id} className="rounded-lg border border-bw-line bg-bw-bg p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-medium text-bw-ink">
                      {m.user_email || m.display_name} ·{" "}
                      <span className="text-bw-muted">{ROLE_LABELS[m.role as EnterpriseRole] ?? m.role}</span>
                    </div>
                    <div className="text-[12px] text-bw-dim">
                      {m.department || "Geral"} · {m.is_active && !m.revoked_at ? "Ativo" : "Acesso revogado"}
                    </div>
                  </div>
                  {m.role !== "owner" && (
                    <button
                      type="button"
                      className={`bw-btn sm ${m.is_active ? "danger" : "pri"}`}
                      onClick={() => void handleToggleMember(m, { isActive: !m.is_active })}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>{m.is_active ? "Revogar acesso" : "Reativar acesso"}</span>
                    </button>
                  )}
                </div>
                {m.role !== "owner" && m.is_active && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {ALL_ENTERPRISE_MODULES.map((mod) => (
                      <button
                        key={mod}
                        type="button"
                        onClick={() => void handleToggleMember(m, { perm: mod })}
                        className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11.5px] ${
                          perms[mod]
                            ? "border-bw-ink bg-bw-ink text-bw-bg"
                            : "border-bw-line2 bg-bw-panel text-bw-dim"
                        }`}
                      >
                        {MODULE_LABELS[mod].short}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {invites.length > 0 && (
        <section className="rounded-xl border border-bw-line bg-bw-panel p-5">
          <h2 className="m-0 font-[family-name:var(--font-heading)] text-[14px] font-semibold">
            Convites ({invites.length})
          </h2>
          <div className="mt-3 flex flex-col gap-2">
            {invites.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-bw-line bg-bw-bg px-3.5 py-2.5 text-[13px]">
                <div>
                  <span className="font-medium text-bw-ink">{inv.email}</span>{" "}
                  <span className="text-bw-muted">· {ROLE_LABELS[inv.role as EnterpriseRole]} · {inv.status}</span>
                </div>
                {inv.status === "pending" && (
                  <button type="button" className="bw-btn danger sm" onClick={() => void handleCancelInvite(inv.id)}>
                    Revogar convite
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}