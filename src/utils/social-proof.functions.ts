import { createServerFn } from "@tanstack/react-start";
import { averageRatingStars } from "@/lib/bw/ratings";

export interface RealSocialProofData {
  activeSubscriptions: number;
  confirmedPixPayments: number;
  studyPagesCreated: number;
  conversationsCount: number;
  ratingAverage: number | null;
  ratingTotal: number;
}

export const getRealSocialProof = createServerFn({ method: "GET" }).handler(
  async (): Promise<RealSocialProofData> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [subsRes, pixRes, pagesRes, convsRes, ratingsRes] = await Promise.all([
      supabaseAdmin
        .from("subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("environment", "live")
        .in("status", ["active", "trialing"]),
      supabaseAdmin
        .from("pix_payment_orders")
        .select("id", { count: "exact", head: true })
        .eq("environment", "live")
        .eq("status", "approved"),
      supabaseAdmin.from("bw_pages").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("bw_conversations").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("bruce_ratings").select("stars").limit(1000),
    ]);

    return {
      activeSubscriptions: subsRes.count ?? 0,
      confirmedPixPayments: pixRes.count ?? 0,
      studyPagesCreated: pagesRes.count ?? 0,
      conversationsCount: convsRes.count ?? 0,
      ratingAverage: averageRatingStars((ratingsRes.data ?? []).map((row) => row.stars)),
      ratingTotal: ratingsRes.data?.length ?? 0,
    };
  },
);