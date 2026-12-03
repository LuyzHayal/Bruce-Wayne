import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  RATING_COMMENT_MAX_LENGTH,
  RATING_MAX_STARS,
  RATING_MIN_STARS,
  averageRatingStars,
  countRatingsByStar,
  normalizeRatingDraft,
} from "@/lib/bw/ratings";

export interface BruceRatingEntry {
  stars: number;
  comment: string | null;
  createdAt: string;
}

export interface BruceRatingBoard {
  average: number | null;
  total: number;
  byStar: number[];
  myRating: { stars: number; comment: string } | null;
  recent: BruceRatingEntry[];
}

export const getBruceRatingBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BruceRatingBoard> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [mineRes, boardRes] = await Promise.all([
      context.supabase
        .from("bruce_ratings")
        .select("stars, comment")
        .eq("user_id", context.userId)
        .maybeSingle(),
      supabaseAdmin
        .from("bruce_ratings")
        .select("stars, comment, created_at")
        .order("created_at", { ascending: false })
        .limit(300),
    ]);

    if (mineRes.error) throw new Error(mineRes.error.message);
    if (boardRes.error) throw new Error(boardRes.error.message);

    const rows = boardRes.data ?? [];
    const mine = mineRes.data;
    const stars = rows.map((row) => row.stars);

    return {
      average: averageRatingStars(stars),
      total: rows.length,
      byStar: countRatingsByStar(stars),
      myRating: mine ? { stars: mine.stars, comment: mine.comment ?? "" } : null,
      recent: rows.slice(0, 6).map((row) => ({
        stars: row.stars,
        comment: row.comment,
        createdAt: row.created_at,
      })),
    };
  });

export const submitBruceRating = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        stars: z.number().int().min(RATING_MIN_STARS).max(RATING_MAX_STARS),
        comment: z.string().max(RATING_COMMENT_MAX_LENGTH * 4),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const rating = normalizeRatingDraft({ stars: data.stars, comment: data.comment });

    const { error } = await context.supabase
      .from("bruce_ratings")
      .upsert(
        {
          user_id: context.userId,
          stars: rating.stars,
          comment: rating.comment,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

    if (error) throw new Error(error.message);

    return rating;
  });
