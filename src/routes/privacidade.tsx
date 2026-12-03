import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — BRUCE" },
      {
        name: "description",
        content: "Como o BRUCE coleta, protege e trata seus dados pessoais e de assinatura.",
      },
      { property: "og:title", content: "Política de Privacidade — BRUCE" },
      { property: "og:description", content: "Política de privacidade e proteção de dados da plataforma BRUCE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacidadePage,
});

function PrivacidadePage() {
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
          Política de Privacidade
        </h1>
        <p className="mt-2 text-[13.5px] text-bw-dim">
          BRUCE — Intelligent Personal &amp; Business Platform
        </p>

        <div className="mt-6 space-y-5 text-[14.5px] leading-relaxed text-bw-muted">
          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">1. Controlador e dados coletados</h2>
            <p>
              O operador do BRUCE atua como controlador dos dados pessoais tratados na plataforma. Coletamos nome, e-mail, credenciais de autenticação, notas, páginas, rotina, conversas sincronizadas e registros técnicos de acesso (como endereço IP e dispositivo) estritamente para operar sua conta.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">2. Finalidades e base legal</h2>
            <p>
              Utilizamos os dados para execução do contrato (criação de conta, sincronização em nuvem e respostas de IA), segurança e prevenção contra fraudes (legítimo interesse) e cumprimento de obrigações legais.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">3. Compartilhamento de dados</h2>
            <p>
              Compartilhamos dados somente com provedores essenciais de infraestrutura e hospedagem, com a Paddle.com (Merchant of Record responsável por faturamento, assinaturas, cobrança e conformidade fiscal), assessores legais/contábeis e autoridades quando exigido por lei.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">4. Retenção, segurança e direitos</h2>
            <p>
              Mantemos os dados enquanto sua conta estiver ativa e os excluímos ou anonimizamos quando não forem mais necessários. Aplicamos criptografia em trânsito, controles de acesso por usuário e isolamento por conta. Você pode solicitar acesso, correção, portabilidade (exportação JSON em Configurações) ou exclusão dos seus dados a qualquer momento, conforme a LGPD e legislações aplicáveis.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">5. Cookies essenciais</h2>
            <p>
              Utilizamos cookies e armazenamento local para manter sua sessão autenticada, preferências de interface e cópia local dos seus dados de trabalho. Nosso provedor de hospedagem define um cookie estritamente necessário para garantir que todas as páginas carregadas venham da mesma versão do site. Ele não contém informações sobre você e expira em até 7 dias.
            </p>
          </section>
          <section>
            <h2 className="text-[16px] font-semibold text-bw-ink">6. Estatísticas de visitas</h2>
            <p>
              As estatísticas da Lovable não usam cookies, não armazenam nada no dispositivo do visitante, não guardam endereços IP e não identificam visitantes. Registram páginas visitadas, origem das visitas, país, navegador, sistema operacional, tipo de dispositivo, duração das visitas, velocidade de carregamento, erros e cliques em links e botões. Dados detalhados são mantidos por 90 dias e resumos diários por um ano.
            </p>
            <p className="mt-2">Registramos cliques e outras ações para todos os visitantes, exceto quando o navegador envia um sinal Global Privacy Control. Contamos estatísticas básicas de visita para todos os visitantes: páginas visitadas, tempo na página, velocidade e erros. Isso não usa cookies e não identifica você.</p>
            <p className="mt-2">A Lovable coleta esses dados para nós. A <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-bw-ink underline">Política de Privacidade da Lovable</a> explica como ela os trata.</p>
          </section>
        </div>

        <footer className="mt-10 flex flex-wrap gap-4 border-t border-bw-line pt-6 text-[12.5px] text-bw-dim">
          <Link to="/termos" className="text-bw-muted hover:text-bw-ink">
            Termos de Serviço
          </Link>
          <Link to="/reembolso" className="text-bw-muted hover:text-bw-ink">
            Política de Reembolso
          </Link>
        </footer>
      </div>
    </div>
  );
}