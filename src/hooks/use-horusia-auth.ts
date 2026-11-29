import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

export type HorusiaAuthStatus = "checking" | "signed_out" | "owner" | "denied";

type AuthActionResult = {
  error: string | null;
  needsConfirmation?: boolean;
};

export function useHorusiaAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<HorusiaAuthStatus>("checking");

  useEffect(() => {
    let active = true;

    const resolveOwner = async (nextUser: User | null) => {
      if (!active) return;
      setUser(nextUser);

      if (!nextUser) {
        setStatus("signed_out");
        return;
      }

      setStatus("checking");
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", nextUser.id)
        .maybeSingle();

      if (!active) return;
      setStatus(!error && data?.role === "owner" ? "owner" : "denied");
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      if (nextUser) setStatus("checking");
      void Promise.resolve().then(() => resolveOwner(nextUser));
    });

    void supabase.auth.getUser().then(({ data, error }) => {
      void resolveOwner(error ? null : (data.user ?? null));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string): Promise<AuthActionResult> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp = async (email: string, password: string): Promise<AuthActionResult> => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    return {
      error: error?.message ?? null,
      needsConfirmation: !error && data.session === null,
    };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return { user, status, signIn, signUp, signOut };
}