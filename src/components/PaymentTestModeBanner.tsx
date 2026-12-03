import { getPaddleEnvironment } from "@/lib/paddle";

export function PaymentTestModeBanner() {
  if (getPaddleEnvironment() !== "sandbox") return null;

  return (
    <div className="w-full border-b border-bw-line2 bg-bw-soft px-4 py-1.5 text-center text-[12px] text-bw-muted">
      Todos os pagamentos neste preview estão em modo de teste.{" "}
      <a
        href="https://docs.lovable.dev/features/payments#test-and-live-environments"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-bw-ink underline underline-offset-2"
      >
        Saiba mais
      </a>
    </div>
  );
}