import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { Check, CheckCircle2, Copy, QrCode, X } from "lucide-react";
import { formatBrlCurrency } from "@/lib/pix";
import { reportPixOrderPaid, type PixOrderDto } from "@/utils/pix.functions";

interface PixCheckoutModalProps {
  order: PixOrderDto;
  initialPayerNote?: string;
  onClose: () => void;
  onOrderUpdated: (order: PixOrderDto) => void;
  onNotify?: (msg: string) => void;
}

export function PixCheckoutModal({ order, initialPayerNote = "", onClose, onOrderUpdated, onNotify }: PixCheckoutModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [payerNote, setPayerNote] = useState(order.payerNote ?? initialPayerNote);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const reportPaidFn = useServerFn(reportPixOrderPaid);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(order.brcode, {
      width: 248,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setErrorMsg("Não foi possível desenhar o QR Code. Use o código Copia e Cola abaixo.");
      });
    return () => {
      active = false;
    };
  }, [order.brcode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function copyText(text: string, which: "code" | "key") {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "code") {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2500);
      } else {
        setCopiedKey(true);
        setTimeout(() => setCopiedKey(false), 2500);
      }
    } catch {
      setErrorMsg("Copie manualmente o texto selecionado abaixo.");
    }
  }

  async function handleConfirmPaid() {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const trimmed = payerNote.trim();
      const res = await reportPaidFn({
        data: trimmed ? { orderId: order.id, payerNote: trimmed } : { orderId: order.id },
      });
      onOrderUpdated({
        ...order,
        status: res.status,
        payerNote: trimmed || null,
        reportedAt: res.reportedAt,
      });
      onNotify?.("Pagamento Pix informado. Seus créditos serão liberados assim que confirmado no painel.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível registrar seu aviso agora.");
    } finally {
      setSubmitting(false);
    }
  }

  const isReported = order.status === "reported_paid";
  const isApproved = order.status === "approved";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-bw-bg/90 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pix-modal-title"
    >
      <div className="my-auto max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-2xl border border-bw-line2 bg-bw-panel p-4 text-bw-ink sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-bw-line pb-4">
          <div className="min-w-0">
            <p className="m-0 flex items-center gap-1.5 font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.2em] text-bw-dim uppercase">
              <QrCode className="h-3.5 w-3.5" />
              PIX REAL · CHAVE {order.pixKeyDisplay}
            </p>
            <h2 id="pix-modal-title" className="mt-1.5 mb-0 truncate font-[family-name:var(--font-heading)] text-[19px] font-semibold sm:text-[20px]">
              {order.planName} · {order.cycle === "year" ? "Anual" : "Mensal"}
            </h2>
          </div>
          <button type="button" className="bw-btn sm shrink-0" onClick={onClose} aria-label="Fechar janela Pix">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-2 rounded-xl border border-bw-line bg-bw-bg px-4 py-3">
          <span className="text-[13px] text-bw-muted">Valor exato do Pix</span>
          <span className="font-[family-name:var(--font-heading)] text-[24px] font-semibold tabular-nums">
            {formatBrlCurrency(order.amountBrl)}
          </span>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border border-bw-line bg-bw-bg p-4">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code Pix para pagamento"
              width={220}
              height={220}
              className="h-[220px] w-[220px] rounded-lg border border-bw-line2"
            />
          ) : (
            <div className="flex h-[220px] w-[220px] items-center justify-center rounded-lg border border-bw-line text-[13px] text-bw-dim">
              Gerando QR Code…
            </div>
          )}
          <p className="m-0 text-center text-[12px] text-bw-muted">
            Aponte a câmera do app do seu banco para pagar via Pix.
          </p>
          <span className="font-[family-name:var(--font-mono)] text-[11px] text-bw-dim">
            ID {order.txid}
          </span>
        </div>

        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-bw-line bg-bw-bg p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-[0.14em] text-bw-dim">Chave Pix (telefone)</div>
                <div className="mt-0.5 font-[family-name:var(--font-mono)] text-[14px] font-medium text-bw-ink">
                  {order.pixKeyDisplay}
                </div>
              </div>
              <button
                type="button"
                className="bw-btn sm flex-none"
                onClick={() => void copyText(order.pixKey, "key")}
              >
                {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey ? "Copiada" : "Copiar chave"}</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-bw-line bg-bw-bg p-3">
            <label htmlFor="pix-copia-cola" className="block text-[11px] uppercase tracking-[0.14em] text-bw-dim">
              Pix Copia e Cola
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="pix-copia-cola"
                type="text"
                readOnly
                value={order.brcode}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full min-w-0 rounded-lg border border-bw-line2 bg-bw-panel px-2.5 py-2 font-[family-name:var(--font-mono)] text-[11.5px] text-bw-ink"
              />
              <button
                type="button"
                className="bw-btn sm pri flex-none"
                onClick={() => void copyText(order.brcode, "code")}
              >
                {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCode ? "Copiado" : "Copiar código"}</span>
              </button>
            </div>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="mt-3 mb-0 text-[12.5px] text-bw-danger">
            {errorMsg}
          </p>
        )}

        {isApproved ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-bw-line2 bg-bw-bg p-3.5 text-[13px]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-bw-ink" />
            <span>Pagamento Pix confirmado e créditos liberados na sua conta.</span>
          </div>
        ) : isReported ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-bw-line2 bg-bw-bg p-3.5 text-[13px] text-bw-muted">
            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-bw-ink" />
            <span>
              Aviso recebido! Assim que o Pix na chave {order.pixKeyDisplay} for confirmado no painel, seu plano e seus créditos serão liberados.
            </span>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5 border-t border-bw-line pt-4">
            <label htmlFor="pix-payer-note" className="block text-[12px] text-bw-muted">
              Nome do pagador ou código do comprovante (opcional)
            </label>
            <input
              id="pix-payer-note"
              type="text"
              maxLength={180}
              value={payerNote}
              onChange={(e) => setPayerNote(e.target.value)}
              placeholder="Ex.: Peterson Júnior · ID E2E"
              className="w-full rounded-lg border border-bw-line2 bg-bw-bg px-3 py-2 text-[13px] text-bw-ink placeholder:text-bw-dim"
            />
            <button
              type="button"
              className="bw-btn pri w-full"
              disabled={submitting}
              onClick={() => void handleConfirmPaid()}
            >
              {submitting ? "Registrando pagamento…" : "Já fiz o Pix"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}