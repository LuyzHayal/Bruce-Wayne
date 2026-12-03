<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project Architecture

- **Public landing page, dedicated `/login`, and per-user sync (`src/routes/index.tsx`, `src/routes/login.tsx`, `src/components/bw/LandingPage.tsx`, `src/lib/bw/store.tsx`, `src/lib/bw/cloudSync.ts`):** Serve the SSR-crawlable Full Black `LandingPage` at `/` when signed out and render the personal workspace immediately once `supabase.auth` resolves a session, while serving the standalone login flow at `/login` and scoping local cache keys to `bw-v4:${userId}` with per-`auth.uid()` cloud sync.
- **Authenticated Bruce AI streaming endpoint (`src/routes/api/bruce.ts`):** Require a verified Supabase Bearer JWT inside `/api/bruce` before invoking `@lovable.dev/ai-gateway` `streamMessage`, bypass monthly credit caps for server-verified `owner` roles (`public.has_role`), and keep client-side tool approval and execution in `BwProvider`.
- **Environment-scoped subscriptions, billing controls, and public legal routes (`src/routes/api/public/payments/webhook.ts`, `src/utils/payments.functions.ts`, `src/hooks/useSubscription.ts`, `src/lib/bw/plans.ts`, `src/routes/reembolso.tsx`):** Store subscriptions in `public.subscriptions` keyed by `paddle_subscription_id` with explicit `environment` (`sandbox` or `live`), expose authenticated billing overview, portal, and renewal cancel/resume server functions scoped to `context.userId`, and serve public `/termos`, `/privacidade`, and `/reembolso` routes for payment compliance.
- **Integrated BRUCE ENTERPRISE CRM and Owner Hub restricted to site owners and admins (`src/routes/_authenticated/proprietario.tsx`, `src/routes/enterprise.tsx`, `src/routes/enterprise/*`, `src/lib/enterprise/*`, `src/routes/api/bruce.ts`):** Keep public pages (`LandingPage`, `/inicio`), member sales/ratings/Pix (`/planos`, `UpgradeView`), and member views (`BruceView`, `ConfigView`) completely free of CRM or admin links; expose a single `Proprietário` navigation entry gated by `canSeeOwnerArea(isSiteAdmin)` leading to `/proprietario` (which centralizes `/enterprise`, `/enterprise/assinaturas`, `/admin`, and `/assinaturas`), redirect unauthenticated visitors from private management routes to `/login`, and enforce server-verified `owner`/`admin` roles across server functions, RLS (`enterprise_is_site_admin`), and AI tools.
- **Safe Markdown and math (`src/lib/bw/markdown.ts`, `src/lib/bw/utils.ts`):** Escape raw HTML before Markdown transforms and evaluate math with a recursive-descent parser instead of dynamic code execution, preventing script injection inside notes and AI tool calls.
- **Private subscription sales (`/assinaturas`, `src/utils/subscription-sales.functions.ts`):** Verify `owner` or `admin` role through the authenticated client before dynamically loading the privileged client; paginate environment-filtered subscription reads and resolve only the displayed subscribers' identities to prevent customer-data exposure.
- **Site administration (`/admin`), CRM subscriptions module (`/enterprise/assinaturas`), live social proof, and always-live direct Pix checkout (`src/lib/pix.ts`, `src/utils/pix.functions.ts`, `src/lib/bw/plans.ts`, `src/utils/social-proof.functions.ts`, `src/components/bw/PixCheckoutModal.tsx`, `src/components/enterprise/EnterpriseSubscriptionsModule.tsx`):** Generate server-side EMVCo Pix BR Codes with authoritative plan prices strictly in `environment: "live"` inside `public.pix_payment_orders`, resolve live Pix subscriptions across payment environments via `pickBestSubscription`, keep `LandingPage` and `UpgradeView` strictly member-focused (plans, live Pix key, ratings, and real aggregate social proof only, with zero CRM or admin links), and place real subscription and Pix approval management inside `/proprietario`, `/enterprise/assinaturas`, and `/admin` behind server-verified roles.
