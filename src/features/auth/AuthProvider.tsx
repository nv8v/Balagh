import type { Session } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Tables } from "@/data/database.types";
import { supabase } from "@/data/supabase";
import { isLocaleCode } from "@/i18n/languages";

interface AuthState {
  session: Session | null;
  profile: Tables<"profiles"> | null;
  /** True until the stored session has been resolved. */
  loading: boolean;
  /** True until the signed-in user's profile has been fetched once (never reverts on refetch). */
  profileLoading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoading(false);
    });
    // The profile query is keyed by user id, so it refetches by itself when the user changes.
    // Token refreshes must not reset it: that would unmount guarded pages and lose form input.
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "USER_UPDATED") void queryClient.invalidateQueries({ queryKey: ["profile"] });
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const userId = session?.user.id;
  const profileQuery = useQuery({
    queryKey: ["profile", userId],
    enabled: Boolean(supabase && userId),
    queryFn: async () => {
      const { data, error } = await supabase!.from("profiles").select("*").eq("id", userId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const profile = profileQuery.data ?? null;

  // Signing in applies the language saved on the profile; afterwards, changes are saved back to it.
  const appliedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!profile || appliedFor.current === profile.id) return;
    appliedFor.current = profile.id;
    if (isLocaleCode(profile.preferred_locale) && profile.preferred_locale !== i18n.language) {
      void i18n.changeLanguage(profile.preferred_locale);
    }
  }, [profile, i18n]);

  useEffect(() => {
    if (!supabase || !profile) return;
    const onChange = (code: string) => {
      if (!isLocaleCode(code) || code === profile.preferred_locale) return;
      void supabase!.from("profiles").update({ preferred_locale: code }).eq("id", profile.id).then(() => {
        void queryClient.invalidateQueries({ queryKey: ["profile", profile.id] });
      });
    };
    i18n.on("languageChanged", onChange);
    return () => i18n.off("languageChanged", onChange);
  }, [profile, i18n, queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      profile,
      loading: sessionLoading,
      profileLoading: Boolean(userId) && !profileQuery.isFetched,
      isStaff: profile?.role === "admin" || profile?.role === "agent",
      isAdmin: profile?.role === "admin",
      signOut: async () => {
        await supabase?.auth.signOut();
        appliedFor.current = null;
        queryClient.removeQueries({ queryKey: ["my-reports"] });
        queryClient.removeQueries({ queryKey: ["admin-reports"] });
        queryClient.removeQueries({ queryKey: ["report"] });
      },
    }),
    [session, profile, sessionLoading, userId, profileQuery.isFetched, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
