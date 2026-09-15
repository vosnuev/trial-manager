/**
 * AuthContext — Supabase Auth 기반
 * base44 AuthProvider 호환 인터페이스
 *
 * 제공하는 것:
 *   const { user, session, isLoadingAuth, authError, signOut } = useAuth();
 *
 * 인증 흐름:
 *   - 이메일 + 비밀번호 (magic link 또는 일반 가입)
 *   - 소셜 로그인 (Google, Kakao 등 — Supabase 대시보드에서 설정)
 *
 * RLS 정책:
 *   - campaigns 테이블은 user_id = auth.uid()인 행만 SELECT/INSERT/UPDATE/DELETE 가능
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/api/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  // 초기 세션 로드 + 변경 리슨
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsLoadingAuth(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return;
      setSession(s);
      setUser(s?.user ?? null);
      setIsLoadingAuth(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      setIsLoadingAuth(false);
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  /**
   * 이메일 매로직 링크 로그인 (Supabase 기본)
   */
  const signInWithMagicLink = useCallback(async (email) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      setAuthError({ type: 'auth_required', message: error.message });
      throw error;
    }
  }, []);

  /**
   * 이메일 + 비밀번호 가입
   */
  const signUp = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) {
      setAuthError({ type: 'auth_required', message: error.message });
      throw error;
    }
    return data;
  }, []);

  /**
   * 이메일 + 비밀번호 로그인
   */
  const signIn = useCallback(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError({ type: 'auth_required', message: error.message });
      throw error;
    }
  }, []);

  /**
   * 로그아웃
   */
  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
  }, []);

  const value = {
    user,
    session,
    isLoadingAuth,
    isLoadingPublicSettings: false,
    authError,
    signIn,
    signUp,
    signInWithMagicLink,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth는 AuthProvider 안에서만 사용할 수 있습니다.');
  }
  return ctx;
}