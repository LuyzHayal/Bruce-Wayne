export const RATING_MIN_STARS = 1;
export const RATING_MAX_STARS = 5;
export const RATING_COMMENT_MAX_LENGTH = 500;

export interface RatingDraft {
  stars: number;
  comment: string;
}

export interface StoredRating {
  stars: number;
  comment: string | null;
}

export function normalizeRatingDraft(draft: RatingDraft): StoredRating {
  if (
    !Number.isInteger(draft.stars) ||
    draft.stars < RATING_MIN_STARS ||
    draft.stars > RATING_MAX_STARS
  ) {
    throw new Error("Escolha uma nota de 1 a 5 estrelas.");
  }
  const comment = draft.comment.trim().slice(0, RATING_COMMENT_MAX_LENGTH);
  return { stars: draft.stars, comment: comment.length > 0 ? comment : null };
}

export function averageRatingStars(stars: number[]): number | null {
  const valid = stars.filter(
    (value) => Number.isInteger(value) && value >= RATING_MIN_STARS && value <= RATING_MAX_STARS,
  );
  if (valid.length === 0) return null;
  const total = valid.reduce((sum, value) => sum + value, 0);
  return Math.round((total / valid.length) * 10) / 10;
}

export function countRatingsByStar(stars: number[]): number[] {
  const counts: number[] = [0, 0, 0, 0, 0];
  for (const value of stars) {
    if (Number.isInteger(value) && value >= RATING_MIN_STARS && value <= RATING_MAX_STARS) {
      const index = value - 1;
      counts[index] = (counts[index] ?? 0) + 1;
    }
  }
  return counts;
}

export function formatRatingAverage(average: number | null): string {
  if (average === null) return "—";
  return average.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function ratingProofLabel(average: number | null, total: number): string {
  if (average === null || total < 1) return "—";
  const count = total.toLocaleString("pt-BR");
  return `${formatRatingAverage(average)} ★ · ${count} ${total === 1 ? "avaliação" : "avaliações"}`;
}
