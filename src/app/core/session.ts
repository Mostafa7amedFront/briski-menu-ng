/** الجلسة خلصت؟ بنعرف من خطأ Supabase بدل ما نعرض صفر وقايمة فاضية. */
export function isAuthDead(err: unknown): boolean {
  if (!err) return false;
  const e = err as { status?: number; code?: string; message?: string };
  if (e.status === 401 || e.code === 'PGRST301' || e.code === '401') return true;
  return /jwt|token|expired|invalid claim|not authenticated|refresh/i.test(String(e.message || ''));
}

/** بنرجّع الموظف على تسجيل دخول دوره. */
export function bounceToLogin(path: string): void {
  if (typeof location === 'undefined') return;
  if (location.pathname.includes('/login')) return;
  location.href = path;
}

/** فيه توكن محفوظ أصلاً؟ لو مفيش، مفيش جلسة نفقدها. */
export function hasStoredSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      if (k.startsWith('sb-') && k.endsWith('-auth-token')) return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/**
 * الجلسة باينة مقفولة؟ بنجرّب نجدّدها مرة قبل ما نطرد حد للوجين،
 * عشان ريفريش فاشل مؤقت (شبكة، رجوع من الخلفية) مش يبقى تسجيل خروج.
 */
export async function stillSignedIn(client: {
  auth: { refreshSession: () => Promise<{ data?: { session?: unknown }; error?: unknown }> };
} | null): Promise<boolean> {
  if (!client) return false;
  try {
    const r = await client.auth.refreshSession();
    return !!r?.data?.session;
  } catch {
    return false;
  }
}
