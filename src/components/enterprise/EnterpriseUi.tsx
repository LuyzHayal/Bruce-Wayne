import type { ReactNode } from "react";
import { Search, X } from "lucide-react";

export function EntPageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-bw-line pb-5">
      <div className="min-w-0">
        <p className="m-0 font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.22em] text-bw-dim uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 mb-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold tracking-[-0.02em] text-bw-ink sm:text-[26px]">
          {title}
        </h1>
        {description && <p className="mt-1 mb-0 text-[13.5px] text-bw-muted">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function EntKpiGrid({
  items,
}: {
  items: Array<{ label: string; value: string; hint?: string }>;
}) {
  return (
    <div className="mb-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-xl border border-bw-line bg-bw-panel p-4">
          <div className="break-words text-[11px] font-medium tracking-[0.06em] text-bw-dim uppercase sm:text-[11.5px]">
            {item.label}
          </div>
          <div className="mt-1.5 break-words font-[family-name:var(--font-heading)] text-[20px] font-semibold tabular-nums text-bw-ink sm:text-[24px]">
            {item.value}
          </div>
          {item.hint && <div className="mt-1 break-words text-[12px] text-bw-muted">{item.hint}</div>}
        </div>
      ))}
    </div>
  );
}

export function EntTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap gap-1.5 border-b border-bw-line pb-3" role="tablist">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition ${
              active
                ? "border-bw-ink bg-bw-ink text-bw-bg"
                : "border-bw-line bg-bw-panel text-bw-muted hover:border-bw-line2 hover:text-bw-ink"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={`ml-1.5 tabular-nums ${active ? "opacity-75" : "text-bw-dim"}`}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EntModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-[540px] overflow-y-auto rounded-2xl border border-bw-line2 bg-bw-panel p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-bw-line pb-3">
          <h2 className="m-0 font-[family-name:var(--font-heading)] text-[17px] font-semibold text-bw-ink">
            {title}
          </h2>
          <button type="button" className="bw-btn sm" aria-label="Fechar" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EntAccessDenied({ moduleName }: { moduleName: string }) {
  return (
    <div className="rounded-2xl border border-bw-line2 bg-bw-panel p-6 text-center">
      <p className="m-0 font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.2em] text-bw-dim uppercase">
        PERMISSÃO NECESSÁRIA
      </p>
      <h2 className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-[19px] font-semibold text-bw-ink">
        Acesso restrito ao módulo {moduleName}
      </h2>
      <p className="mx-auto mt-2 mb-0 max-w-[460px] text-[13.5px] leading-relaxed text-bw-muted">
        Seu perfil atual não possui permissão ativa para este departamento. Solicite a liberação ao proprietário da empresa.
      </p>
    </div>
  );
}

export const ENT_INPUT_CLS =
  "w-full rounded-lg border border-bw-line2 bg-bw-bg px-3 py-2 text-[13.5px] text-bw-ink outline-none focus:border-bw-ink";
export const ENT_LABEL_CLS = "mb-1 block text-[12px] font-medium text-bw-muted";

export function EntSearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border border-bw-line bg-bw-panel px-3 py-2 sm:max-w-[360px]">
      <Search className="h-4 w-4 flex-none text-bw-dim" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full border-0 bg-transparent text-[13px] text-bw-ink outline-none placeholder:text-bw-dim"
      />
    </div>
  );
}