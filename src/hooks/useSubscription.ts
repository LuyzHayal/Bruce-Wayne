import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { getPaddleEnvironment } from "@/lib/paddle";
import {
  getPlanByKey,
  isSubscriptionEntitled,
  pickBestSubscription,
  resolvePlanFromSubscription,
  type BrucePlanDef,
  type BrucePlanKey,
} from "@/lib/bw/plans";

export type SubscriptionRow = Tables<"subscriptions">;

export interface UseSubscriptionResult {
  subscription: SubscriptionRow | null;
  planKey: BrucePlanKey;
  plan: BrucePlanDef;
  isActive: boolean;
  isPastDue: boolean;
  isOwner: boolean;
  isSiteAdmin: boolean;
  loading: boolean;
  refetch: () => Promise<void>;
}

export function useSubscription(userId: string | null | undefined): UseSubscriptionResult {
  const [subscription, setSubscription] = useState<SubscriptionRow | null>(null);
  const [isOwner, setIsOwner] = useState<boolean>(false);
  const [isSiteAdmin, setIsSiteAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(Boolean(userId));

  const fetchLatest = useCallback(async () => {
    if (!userId) {
      setSubscription(null);
      setIsOwner(false);
      setIsSiteAdmin(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const env = getPaddleEnvironment();
      const [subRes, roleRes] = await Promise.all([
        supabase
          .from("subscriptions")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .in("role", ["owner", "admin"]),
      ]);

      if (subRes.error) {
        console.error("Failed to fetch subscription:", subRes.error.message);
      } else {
        setSubscription(pickBestSubscription(subRes.data, env));
      }
      if (roleRes.error) {
        console.error("Failed to fetch admin roles:", roleRes.error.message);
      } else {
        const roles = (roleRes.data ?? []).map((row) => row.role);
        const owner = roles.includes("owner");
        setIsOwner(owner);
        setIsSiteAdmin(owner || roles.includes("admin"));
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchLatest();
  }, [fetchLatest]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`bw-sub-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "subscriptions",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          // Always re-query with environment filter instead of trusting payload.new
          void fetchLatest();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, fetchLatest]);

  const isActive = isSubscriptionEntitled(subscription);
  const isPastDue = subscription?.status === "past_due" && isActive;
  const planKey = resolvePlanFromSubscription(subscription);
  const plan = getPlanByKey(planKey);

  return { subscription, planKey, plan, isActive, isPastDue, isOwner, isSiteAdmin, loading, refetch: fetchLatest };
}