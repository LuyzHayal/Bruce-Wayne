import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/reembolso")({
  head: () => ({
    meta: [
      { title: "Política de Reembolso — BRUCE" },
      {
        name: "description",
        content: "Garantia de reembolso de 30 dias e procedimentos para assinaturas do BRUCE.",
      },
      { property: "og:title", content: "Política de Reembolso — BRUCE" },
      {
        property: "og:description",
        content: "Saiba como funciona a garantia de reembolso de 30 dias das assinaturas do BRUCE.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReembolsoPage,
});

function ReembolsoPage() {
  return (
    <div className="min-h-dvh w-full bg-bw-bg text-bw-ink">
      <div className="mx-auto max-w-[760px] px-5 py-10 sm:px-8">
        <div className="mb-6 flex flex-wrap gap-2">
          <Link to="/" className="bw-btn sm inline-flex">
            <ArrowLeft className="h-4 w-4" />
            <span>Início</span>
          </Link>
          <Link to="/planos" className="bw-btn sm inline-flex">
            <span>Ver planos</span>
          </Link>
        </div>

        <h1 className="font-[family-name:var(--font-heading)] text-[28px] font-semibold">
          Política de Reembolso
        </h1>
        <p className="mt-2 text-[13.5px] text-bw-dim">
          BRUCE — Intelligent Personal &amp; Business Platform
        </p>

        <div className="mt-6 space-y-5 text-[14.5px] leading-relaxed text-bw-muted">
          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">1. Garantia de reembolso de 30 dias</h2>
            <p>
              Oferecemos garantia de reembolso de 30 dias em todas as assinaturas do BRUCE. Se você não ficar satisfeito com sua assinatura por qualquer motivo, pode solicitar o reembolso integral em até 30 dias corridos após a data do pedido.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">2. Como solicitar um reembolso</h2>
            <p>
              Todos os pedidos e pagamentos são processados por nosso revendedor autorizado Paddle.com, que atua como Merchant of Record. Para solicitar reembolso ou suporte sobre cobranças, acesse o portal do comprador em{" "}
              <a
                href="https://paddle.net"
                target="_blank"
                rel="noopener noreferrer"
                className="text-bw-ink underline"
              >
                paddle.net
              </a>{" "}
              informando o e-mail ou número do pedido. Você também pode consultar a{" "}
              <a
                href="https://www.paddle.com/legal/refund-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-bw-ink underline"
              >
                Política de Reembolso da Paddle
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">3. Cancelamento de renovação</h2>
            <p>
              Você pode cancelar a renovação automática da sua assinatura a qualquer momento pela Central de Pagamentos dentro do aplicativo ou pelo portal do cliente. Ao cancelar, o acesso ao plano contratado permanece ativo até o final do período já pago, sem novas cobranças futuras.
            </p>
          </section>
        </div>

        <footer className="mt-10 flex flex-wrap gap-4 border-t border-bw-line pt-6 text-[12.5px] text-bw-dim">
          <Link to="/termos" className="text-bw-muted hover:text-bw-ink">
            Termos de Serviço
          </Link>
          <Link to="/privacidade" className="text-bw-muted hover:text-bw-ink">
            Política de Privacidade
          </Link>
        </footer>
      </div>
    </div>
  );
}