import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AppRole } from "@/lib/roleAccess";

type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  gender: "L" | "P" | null;
  city: string | null;
  birth_date: string | null;
  address: string | null;
  is_complete: boolean;
  points: number;
  avatar_url: string | null;
  province_code: string | null;
  province_name: string | null;
  regency_code: string | null;
  regency_name: string | null;
  district_code: string | null;
  district_name: string | null;
  occupation: string | null;
  instansi: string | null;
  hobi: string | null;
};

type AuthCtx = {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: AppRole[];
  isAdmin: boolean;
  isStaff: boolean;
  isCashier: boolean;
  canAccessAdmin: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({} as AuthCtx);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const loadExtras = async (uid: string, isCurrent: () => boolean = () => true) => {
    try {
      const [{ data: prof, error: profError }, { data: userRoles, error: rolesError }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", uid),
      ]);
      
      if (profError) console.error("Error loading profile:", profError);
      if (rolesError) console.error("Error loading roles:", rolesError);

      if (!isCurrent()) return;
      
      setProfile(prof as any);
      setRoles((userRoles ?? []).map((r) => r.role as AppRole));
    } catch (err) {
      console.error("Error loading extras:", err);
      if (isCurrent()) {
        setProfile(null);
        setRoles([]);
      }
    }
  };

  useEffect(() => {
    let mounted = true;
    let hydrationId = 0;

    const hydrateSession = async (s: Session | null, showLoading = true) => {
      if (!mounted) return;
      const currentHydrationId = ++hydrationId;
      const isCurrent = () => mounted && currentHydrationId === hydrationId;
      setSession(s);
      setUser(s?.user ?? null);
      if (showLoading) setLoading(true);

      if (!s?.user) {
        setProfile(null);
        setRoles([]);
        if (isCurrent()) setLoading(false);
        return;
      }

      await loadExtras(s.user.id, isCurrent);
      if (isCurrent() && showLoading) setLoading(false);
    };

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // getSession() below owns the initial hydration; handling this event too
      // would race it and could leave the route in a loading state.
      if (event === "INITIAL_SESSION") return;
      // Token refreshes happen when a background tab becomes active again. Keep
      // the current admin screen mounted while Supabase rotates the token.
      if (event === "TOKEN_REFRESHED" && s?.user) {
        setSession(s);
        setUser(s.user);
        return;
      }
      void hydrateSession(s);
      if (event === "SIGNED_IN" && s?.user) {
        void supabase.from("login_events").insert({ user_id: s.user.id, user_agent: navigator.userAgent });
      }
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      void hydrateSession(s);
    }).catch(err => {
      console.error("Session error:", err);
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    if (user) {
      await loadExtras(user.id);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const isAdmin = roles.includes("admin");
  const isStaff = roles.includes("staff");
  const isCashier = roles.includes("cashier");
  const canAccessAdmin = isAdmin || isStaff || isCashier;

  return (
    <Ctx.Provider value={{ user, session, profile, roles, isAdmin, isStaff, isCashier, canAccessAdmin, loading, refreshProfile, signOut }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => useContext(Ctx);
