import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Serviço e Reembolso — BRUCE" },
      {
        name: "description",
        content: "Termos de serviço, uso aceitável, faturamento e política de reembolso do BRUCE.",
      },
      { property: "og:title", content: "Termos de Serviço — BRUCE" },
      { property: "og:description", content: "Termos de serviço e política de reembolso da plataforma BRUCE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermosPage,
});

function TermosPage() {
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
          Termos de Serviço e Política de Reembolso
        </h1>
        <p className="mt-2 text-[13.5px] text-bw-dim">
          BRUCE — Intelligent Personal &amp; Business Platform
        </p>

        <div className="mt-6 space-y-5 text-[14.5px] leading-relaxed text-bw-muted">
          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">1. Aceitação e serviço</h2>
            <p>
              Ao criar uma conta ou continuar utilizando o BRUCE, você concorda com estes Termos de Serviço. O serviço oferece assistente de inteligência artificial, gestão de estudos, rotina e recursos empresariais conforme o plano contratado, sem garantia de disponibilidade ininterrupta ou isenta de erros.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">2. Uso aceitável e IA generativa</h2>
            <p>
              É proibido utilizar o BRUCE para atividades ilegais, fraude, spam, violação de propriedade intelectual, engenharia reversa, invasão de segurança, malware ou tentativas de burlar limites técnicos. Você é responsável pelos conteúdos enviados e pela conferência das respostas geradas pela IA, que podem conter imprecisões e não substituem aconselhamento profissional regulamentado. Podemos moderar, restringir conteúdos ou suspender contas em caso de violação grave, inadimplência ou risco de segurança.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">3. Propriedade intelectual</h2>
            <p>
              Todo o software, interface, documentação e marca do BRUCE pertencem ao titular da plataforma. Você mantém os direitos sobre os conteúdos que criar e concede licença limitada para processamento e sincronização necessários à prestação do serviço.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">4. Pagamentos e assinaturas</h2>
            <p>
              Nosso processo de pedido é conduzido pelo revendedor online Paddle.com. A Paddle.com atua como Merchant of Record em todos os pedidos, sendo responsável pela cobrança, tributação, faturas, cancelamentos, reembolsos e suporte relacionado a pagamentos, conforme os{" "}
              <a
                href="https://www.paddle.com/legal/checkout-buyer-terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-bw-ink underline"
              >
                Termos do Comprador da Paddle
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">5. Política de reembolso (30 dias)</h2>
            <p>
              Oferecemos garantia de reembolso de 30 dias. Caso não esteja satisfeito com sua assinatura, você pode solicitar reembolso integral em até 30 dias após a data do pedido diretamente pelo portal de suporte do processador de pagamentos em{" "}
              <a href="https://paddle.net" target="_blank" rel="noopener noreferrer" className="text-bw-ink underline">
                paddle.net
              </a>
              {" "}ou consultar nossa{" "}
              <Link to="/reembolso" className="text-bw-ink underline">
                Política de Reembolso
              </Link>
              .
            </p>
          </section>
        </div>

        <footer className="mt-10 flex flex-wrap gap-4 border-t border-bw-line pt-6 text-[12.5px] text-bw-dim">
          <Link to="/privacidade" className="text-bw-muted hover:text-bw-ink">
            Política de Privacidade
          </Link>
          <Link to="/reembolso" className="text-bw-muted hover:text-bw-ink">
            Política de Reembolso
          </Link>
        </footer>
      </div>
    </div>
  );
}