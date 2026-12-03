import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Star } from "lucide-react";
import {
  RATING_COMMENT_MAX_LENGTH,
  RATING_MAX_STARS,
  formatRatingAverage,
} from "@/lib/bw/ratings";
import {
  getBruceRatingBoard,
  submitBruceRating,
  type BruceRatingBoard,
} from "@/utils/ratings.functions";

interface RatingPanelProps {
  userId?: string | null;
  className?: string;
  onNotify?: (message: string) => void;
}

function StarRow({ value, size = "h-4 w-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: RATING_MAX_STARS }, (_, index) => {
        const filled = value >= index + 1;
        return (
          <Star
            key={index}
            className={`${size} flex-none ${filled ? "fill-bw-ink text-bw-ink" : "text-bw-dim"}`}
          />
        );
      })}
    </span>
  );
}

export function RatingPanel({ userId, className = "", onNotify }: RatingPanelProps) {
  const [board, setBoard] = useState<BruceRatingBoard | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadBoard = useServerFn(getBruceRatingBoard);
  const sendRating = useServerFn(submitBruceRating);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await loadBoard();
      setBoard(data);
      if (data.myRating) {
        setStars(data.myRating.stars);
        setComment(data.myRating.comment);
      }
    } catch {
      setError("Não foi possível carregar as avaliações agora.");
    }
  }, [loadBoard, userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function handleSubmit() {
    if (!userId) return;
    if (stars < 1) {
      setError("Escolha de 1 a 5 estrelas.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await sendRating({ data: { stars, comment } });
      onNotify?.("Avaliação salva. Obrigado!");
      await refresh();
    } catch {
      setError("Não foi possível salvar sua avaliação agora.");
    } finally {
      setSaving(false);
    }
  }

  const total = board?.total ?? 0;

  return (
    <div
      className={`rounded-2xl border border-bw-line2 bg-bw-panel p-5 sm:p-6 ${className}`}
    >
      <p className="m-0 font-[family-name:var(--font-heading)] text-[11.5px] font-semibold tracking-[0.2em] text-bw-dim uppercase">
        AVALIAÇÃO · SUA OPINIÃO
      </p>
      <h3 className="mt-2 mb-0 font-[family-name:var(--font-heading)] text-[22px] font-semibold sm:text-[26px]">
        Como está sendo usar o BRUCE?
      </h3>
      <p className="mt-2.5 mb-0 text-[14.5px] leading-relaxed text-bw-muted">
        Dê de 1 a 5 estrelas e escreva um comentário se quiser. Sua nota entra na média do site e
        você pode alterar quando quiser.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-bw-line bg-bw-bg px-4 py-3">
        <span className="font-[family-name:var(--font-heading)] text-[26px] font-semibold tabular-nums text-bw-ink">
          {formatRatingAverage(board?.average ?? null)}
        </span>
        <StarRow value={Math.round(board?.average ?? 0)} size="h-[18px] w-[18px]" />
        <span className="text-[12.5px] text-bw-muted">
          {total === 1 ? "1 avaliação" : `${total.toLocaleString("pt-BR")} avaliações`}
        </span>
      </div>

      {userId ? (
        <>
          <div className="mt-4">
            <span className="block text-[12.5px] font-medium text-bw-ink">Sua nota</span>
            <div
              className="mt-1.5 flex flex-wrap gap-1.5"
              role="group"
              aria-label="Escolha de 1 a 5 estrelas"
            >
              {Array.from({ length: RATING_MAX_STARS }, (_, index) => {
                const value = index + 1;
                const active = stars === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${value} ${value === 1 ? "estrela" : "estrelas"}`}
                    onClick={() => {
                      setStars(value);
                      setError(null);
                    }}
                    className={`bw-btn sm ${active ? "pri" : ""}`}
                  >
                    <Star className={`h-3.5 w-3.5 ${active ? "fill-current" : ""}`} />
                    <span>{value}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="bruce-rating-comment" className="block text-[12.5px] font-medium text-bw-ink">
              Comentário (opcional)
            </label>
            <textarea
              id="bruce-rating-comment"
              value={comment}
              maxLength={RATING_COMMENT_MAX_LENGTH}
              onChange={(event) => setComment(event.target.value)}
              placeholder="O que funcionou bem e o que falta?"
              className="bw-input mt-1.5 w-full min-h-[92px] resize-y"
            />
            <p className="mt-1 mb-0 text-right text-[11.5px] text-bw-dim tabular-nums">
              {comment.length}/{RATING_COMMENT_MAX_LENGTH}
            </p>
          </div>

          {error && (
            <p className="mt-2 mb-0 text-[12.5px] text-bw-danger" role="alert">
              {error}
            </p>
          )}

          <button
            type="button"
            className="bw-btn pri mt-3 w-full"
            disabled={saving || stars < 1}
            onClick={() => void handleSubmit()}
          >
            <span>{saving ? "Salvando…" : board?.myRating ? "Atualizar minha avaliação" : "Enviar avaliação"}</span>
          </button>
        </>
      ) : (
        <p className="mt-4 mb-0 rounded-xl border border-bw-line bg-bw-bg px-4 py-3 text-[13.5px] text-bw-muted">
          Entre na sua conta para dar sua nota e comentar.
        </p>
      )}

      {(board?.recent.length ?? 0) > 0 && (
        <ul className="mt-5 mb-0 flex list-none flex-col gap-2.5 border-t border-bw-line p-0 pt-4">
          {(board?.recent ?? []).map((entry, index) => (
            <li key={`${entry.createdAt}-${index}`} className="min-w-0">
              <StarRow value={entry.stars} />
              {entry.comment && (
                <p className="mt-1.5 mb-0 text-[13.5px] leading-relaxed text-bw-muted">
                  {entry.comment}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
