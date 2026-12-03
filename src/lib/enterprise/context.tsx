import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getEnterpriseSession } from "./enterprise.functions";
import {
  canAccessModule,
  type EnterpriseCompanyDTO,
  type EnterpriseModule,
  type EnterpriseSessionDTO,
} from "./types";

interface EnterpriseContextValue {
  authChecked: boolean;
  signedIn: boolean;
  loading: boolean;
  session: EnterpriseSessionDTO | null;
  company: EnterpriseCompanyDTO | null;
  setActiveCompanyId: (id: string) => void;
  can: (mod: EnterpriseModule) => boolean;
  isOwner: boolean;
  refresh: () => Promise<void>;
  toastMsg: string;
  notify: (msg: string) => void;
  signOut: () => Promise<void>;
}

const EnterpriseContext = createContext<EnterpriseContextValue | null>(null);

export function EnterpriseProvider({ children }: { children: React.ReactNode }) {
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<EnterpriseSessionDTO | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState<string>("");
  const [toastMsg, setToastMsg] = useState("");
  const fetchSessionFn = useServerFn(getEnterpriseSession);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? "" : cur));
    }, 3200);
  }, []);

  const loadSession = useCallback(
    async (recordAccess = false) => {
      setLoading(true);
      try {
        const {
          data: { session: authSession },
        } = await supabase.auth.getSession();
        if (!authSession?.user) {
          setSignedIn(false);
          setSession(null);
          return;
        }
        setSignedIn(true);
        const res = await fetchSessionFn({ data: { recordAccess } });
        setSession(res);
        setActiveCompanyId((prev) => {
          if (prev && res.companies.some((c) => c.id === prev)) return prev;
          return res.companies[0]?.id ?? "";
        });
      } catch (err) {
        console.error("Failed to load enterprise session:", err);
        setSession(null);
      } finally {
        setAuthChecked(true);
        setLoading(false);
      }
    },
    [fetchSessionFn],
  );

  useEffect(() => {
    void loadSession(true);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void loadSession(event === "SIGNED_IN");
      }
    });
    return () => subscription.unsubscribe();
  }, [loadSession]);

  const company = useMemo(() => {
    if (!session?.companies.length) return null;
    return session.companies.find((c) => c.id === activeCompanyId) ?? session.companies[0] ?? null;
  }, [session, activeCompanyId]);

  const can = useCallback(
    (mod: EnterpriseModule) => {
      if (!company) return false;
      return canAccessModule(
        {
          role: company.role,
          crmAccessEnabled: company.crmAccessEnabled,
          isActive: true,
          permissions: company.permissions,
        },
        mod,
      );
    },
    [company],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSignedIn(false);
    setSession(null);
    setActiveCompanyId("");
  }, []);

  const value: EnterpriseContextValue = {
    authChecked,
    signedIn,
    loading,
    session,
    company,
    setActiveCompanyId,
    can,
    isOwner: company?.role === "owner",
    refresh: () => loadSession(false),
    toastMsg,
    notify,
    signOut,
  };

  return <EnterpriseContext.Provider value={value}>{children}</EnterpriseContext.Provider>;
}

export function useEnterprise() {
  const ctx = useContext(EnterpriseContext);
  if (!ctx) throw new Error("useEnterprise must be used inside EnterpriseProvider");
  return ctx;
}