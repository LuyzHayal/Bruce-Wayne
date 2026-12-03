import { resolvePaddlePrice } from "@/utils/payments.functions";

const clientToken = import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"] as string | undefined;

interface PaddleGlobal {
  Environment: { set: (env: "sandbox" | "production") => void };
  Initialize: (opts: {
    token: string;
    eventCallback?: (event: { name?: string; data?: { transaction_id?: string } }) => void;
  }) => void;
  Checkout: {
    open: (opts: {
      items: Array<{ priceId: string; quantity: number }>;
      customer?: { email: string; address?: { countryCode?: string } };
      customData?: Record<string, string>;
      settings?: {
        displayMode?: "overlay" | "inline";
        successUrl?: string;
        allowLogout?: boolean;
        variant?: "one-page" | "multi-page";
        locale?: string;
        theme?: "dark" | "light";
      };
    }) => void;
  };
}

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

export type PaddleEnv = "sandbox" | "live";
export type CheckoutCompletedListener = (transactionId: string | null) => void;

const checkoutCompletedListeners = new Set<CheckoutCompletedListener>();

export function onPaddleCheckoutCompleted(listener: CheckoutCompletedListener): () => void {
  checkoutCompletedListeners.add(listener);
  return () => {
    checkoutCompletedListeners.delete(listener);
  };
}

export function getPaddleEnvironment(): PaddleEnv {
  return clientToken?.startsWith("test_") ? "sandbox" : "live";
}

let paddleInitPromise: Promise<void> | null = null;

export async function initializePaddle(): Promise<void> {
  if (typeof window === "undefined") return;
  if (paddleInitPromise) return paddleInitPromise;
  if (!clientToken) {
    throw new Error("Token de pagamentos não configurado.");
  }

  paddleInitPromise = new Promise<void>((resolve, reject) => {
    const init = () => {
      if (!window.Paddle) {
        paddleInitPromise = null;
        reject(new Error("Checkout indisponível no momento."));
        return;
      }
      const paddleJsEnv = getPaddleEnvironment() === "sandbox" ? "sandbox" : "production";
      window.Paddle.Environment.set(paddleJsEnv);
      window.Paddle.Initialize({
        token: clientToken,
        eventCallback: (event) => {
          if (event?.name === "checkout.completed") {
            const txId = event.data?.transaction_id ?? null;
            for (const listener of checkoutCompletedListeners) {
              listener(txId);
            }
          }
        },
      });
      resolve();
    };

    if (window.Paddle) {
      init();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = init;
    script.onerror = () => {
      paddleInitPromise = null;
      reject(new Error("Não foi possível carregar o checkout."));
    };
    document.head.appendChild(script);
  });

  return paddleInitPromise;
}

export async function getPaddlePriceId(priceId: string): Promise<string> {
  const environment = getPaddleEnvironment();
  return resolvePaddlePrice({ data: { priceId, environment } });
}