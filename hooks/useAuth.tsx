// lib/auth.tsx  ─── Auth context — wraps the whole app
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User }    from '@supabase/supabase-js';
import { supabase, Profile, getProfile, upsertProfile } from '@/services/supabase';

type AuthCtx = {
  session:  Session | null;
  user:     User    | null;
  profile:  Profile | null;
  loading:  boolean;
  signIn:   (email: string, password: string)  => Promise<string | null>;
  signUp:   (email: string, password: string, firstName: string, lastName: string, phone: string) => Promise<string | null>;
  signOut:  () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({} as AuthCtx);

function isStaleSessionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const message = 'message' in error
    ? String((error as { message?: string }).message ?? '')
    : String(error);
  return /refresh token/i.test(message) || /invalid.*token/i.test(message);
}

async function clearLocalSession() {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Local storage may already be cleared.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  /* ── Load session on mount ── */
  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (!mounted) return;

        if (error) {
          if (isStaleSessionError(error)) await clearLocalSession();
          setSession(null);
          setProfile(null);
          setLoading(false);
          return;
        }

        setSession(session);
        if (session?.user) await loadProfile(session.user.id);
        else setLoading(false);
      } catch (error) {
        if (!mounted) return;
        if (isStaleSessionError(error)) await clearLocalSession();
        setSession(null);
        setProfile(null);
        setLoading(false);
      }
    };

    bootstrap();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!mounted) return;
      setSession(session);
      if (session?.user) loadProfile(session.user.id);
      else { setProfile(null); setLoading(false); }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = async (userId: string) => {
    const p = await getProfile(userId);
    setProfile(p);
    setLoading(false);
  };

  /* ── Sign in ── */
  const signIn = async (email: string, password: string): Promise<string | null> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error?.message ?? null;
  };

  /* ── Sign up ── */
  const signUp = async (
    email: string, password: string,
    firstName: string, lastName: string, phone: string,
  ): Promise<string | null> => {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { first_name: firstName, last_name: lastName, phone } },
    });
    if (error) return error.message;

    // The DB trigger creates the profile automatically,
    // but upsert here in case of timing issues.
    if (data.user) {
      await upsertProfile({
        id: data.user.id,
        first_name: firstName,
        last_name: lastName,
        phone,
      });
    }
    return null;
  };

  /* ── Sign out ── */
  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error && isStaleSessionError(error)) await clearLocalSession();
    setProfile(null);
  };

  /* ── Refresh profile (call after editing) ── */
  const refreshProfile = async () => {
    if (session?.user) await loadProfile(session.user.id);
  };

  return (
    <Ctx.Provider value={{
      session, user: session?.user ?? null,
      profile, loading,
      signIn, signUp, signOut, refreshProfile,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);