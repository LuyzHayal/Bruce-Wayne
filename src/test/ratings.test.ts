import { describe, expect, it } from "vitest";
import {
  RATING_COMMENT_MAX_LENGTH,
  averageRatingStars,
  countRatingsByStar,
  formatRatingAverage,
  normalizeRatingDraft,
  ratingProofLabel,
} from "@/lib/bw/ratings";

describe("avaliação do BRUCE", () => {
  it("guarda a nota escolhida e limpa o comentário", () => {
    expect(normalizeRatingDraft({ stars: 4, comment: "  Ótimo app  " })).toEqual({
      stars: 4,
      comment: "Ótimo app",
    });
  });

  it("corta comentários acima de 500 caracteres", () => {
    const long = "a".repeat(900);
    const result = normalizeRatingDraft({ stars: 5, comment: long });
    expect(result.comment).not.toBeNull();
    expect(result.comment?.length).toBe(RATING_COMMENT_MAX_LENGTH);
  });

  it("salva sem comentário quando o campo fica em branco", () => {
    expect(normalizeRatingDraft({ stars: 3, comment: "   \n  " })).toEqual({
      stars: 3,
      comment: null,
    });
  });

  it("recusa nota fora de 1 a 5 ou quebrada", () => {
    expect(() => normalizeRatingDraft({ stars: 0, comment: "" })).toThrow();
    expect(() => normalizeRatingDraft({ stars: 6, comment: "" })).toThrow();
    expect(() => normalizeRatingDraft({ stars: 2.5, comment: "" })).toThrow();
  });

  it("calcula a média com uma casa decimal e ignora notas inválidas", () => {
    expect(averageRatingStars([5, 4])).toBe(4.5);
    expect(averageRatingStars([5, 5, 4])).toBe(4.7);
    expect(averageRatingStars([])).toBeNull();
    expect(averageRatingStars([9, 0])).toBeNull();
  });

  it("conta quantas avaliações há em cada estrela", () => {
    expect(countRatingsByStar([5, 5, 3])).toEqual([0, 0, 1, 0, 2]);
    expect(countRatingsByStar([])).toEqual([0, 0, 0, 0, 0]);
  });

  it("mostra a média em português", () => {
    expect(formatRatingAverage(4.5)).toBe("4,5");
    expect(formatRatingAverage(null)).toBe("—");
  });

  it("monta a nota com estrelas ao lado das provas sociais", () => {
    expect(ratingProofLabel(4.9, 12)).toBe("4,9 ★ · 12 avaliações");
    expect(ratingProofLabel(5, 1)).toBe("5,0 ★ · 1 avaliação");
    expect(ratingProofLabel(null, 0)).toBe("—");
  });
});
