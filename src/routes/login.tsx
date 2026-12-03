import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BwProvider, useBw } from "@/lib/bw/store";
import { LoginScreen } from "@/components/bw/LoginScreen";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { modo?: "entrar" | "criar"; email?: string } => {
    const raw = search["modo"];
    const rawEmail = search["email"];
    const out: { modo?: "entrar" | "criar"; email?: string } = {};
    if (raw === "criar" || raw === "entrar") out.modo = raw;
    if (typeof rawEmail === "string" && rawEmail.trim().length > 0) out.email = rawEmail.trim().slice(0, 160);
    return out;
  },
  head: () => ({
    meta: [
      { title: "Entrar — Protocolo Bruce Wayne" },
      {
        name: "description",
        content: "Acesse sua conta ou crie seu workspace no Protocolo Bruce Wayne com sincronização em nuvem.",
      },
      { property: "og:title", content: "Entrar — Protocolo Bruce Wayne" },
      {
        property: "og:description",
        content: "Entre com e-mail, Google ou Lovable para acessar o BRUCE.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginRoutePage,
});

function LoginGate({ initialMode, initialEmail }: { initialMode: "signin" | "signup"; initialEmail?: string }) {
  const { authChecked, user, toastMsg } = useBw();
  const navigate = useNavigate();

  useEffect(() => {
    if (authChecked && user) {
      void navigate({ to: "/", replace: true });
    }
  }, [authChecked, user, navigate]);

  return (
    <>
      <LoginScreen initialMode={initialMode} {...(initialEmail ? { initialEmail } : {})} />
      {toastMsg && (
        <div className="bw-toast" role="status">
          {toastMsg}
        </div>
      )}
    </>
  );
}

function LoginRoutePage() {
  const { modo, email } = Route.useSearch();
  return (
    <BwProvider>
      <LoginGate initialMode={modo === "criar" ? "signup" : "signin"} {...(email ? { initialEmail: email } : {})} />
    </BwProvider>
  );
}