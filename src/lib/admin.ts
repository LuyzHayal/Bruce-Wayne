export function requireSiteAdmin(owner: { data: unknown; error: unknown }, admin: { data: unknown; error: unknown }) {
  if (owner.error || admin.error || (owner.data !== true && admin.data !== true)) {
    throw new Error("Acesso restrito ao administrador ou proprietário.");
  }
}

export const ADMIN_PAGE_SIZE = 25;