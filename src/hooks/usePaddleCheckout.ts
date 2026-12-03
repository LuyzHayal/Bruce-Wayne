import { useCallback, useEffect, useState } from "react";
import { getPaddlePriceId, initializePaddle, onPaddleCheckoutCompleted } from "@/lib/paddle";

export interface OpenCheckoutOptions {
  priceId: string;
  quantity?: number;
  customerEmail?: string | null;
  userId: string;
  successUrl?: string;
}

export function usePaddleCheckout(onCompleted?: (transactionId: string | null) => void) {
  const [loadingPriceId, setLoadingPriceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!onCompleted) return;
    return onPaddleCheckoutCompleted(onCompleted);
  }, [onCompleted]);

  const openCheckout = useCallback(async (options: OpenCheckoutOptions) => {
    setLoadingPriceId(options.priceId);
    setError(null);
    try {
      await initializePaddle();
      const paddlePriceId = await getPaddlePriceId(options.priceId);
      if (!window.Paddle) {
        throw new Error("Checkout indisponível no momento.");
      }

      window.Paddle.Checkout.open({
        items: [{ priceId: paddlePriceId, quantity: options.quantity ?? 1 }],
        ...(options.customerEmail
          ? {
              customer: {
                email: options.customerEmail,
                address: { countryCode: "BR" },
              },
            }
          : {}),
        customData: { userId: options.userId },
        settings: {
          displayMode: "overlay",
          successUrl: options.successUrl ?? `${window.location.origin}/checkout/success`,
          allowLogout: false,
          variant: "one-page",
          locale: "pt",
          theme: "dark",
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível abrir o pagamento.";
      setError(msg);
      throw err;
    } finally {
      setLoadingPriceId(null);
    }
  }, []);

  return { openCheckout, loadingPriceId, loading: loadingPriceId !== null, error };
}