/**
 * إنشاء/تعديل حسابات الدليفري والكاشير.
 * المفتاح service_role بيتستخدم هنا على السيرفر بس، وعمره ما بيوصل للمتصفح.
 * النداء لازم يكون من مستخدم أدمن (بنتحقق من توكنه مع Supabase قبل أي حاجة).
 */
const SB = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const SVC = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DOMAIN = 'briski.eg';

function json(res, code, body) {
  res.status(code).setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
}

async function sb(path, opts = {}) {
  const r = await fetch(`${SB}${path}`, {
    ...opts,
    headers: {
      apikey: SVC,
      authorization: `Bearer ${SVC}`,
      'content-type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const text = await r.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: r.ok, status: r.status, data };
}

/** بيدور على مستخدم Auth موجود بنفس الإيميل (عشان لو الحساب متعمل قبل كده نربطه بدل ما نفشل). */
async function findUserByEmail(email) {
  const target = String(email || '').toLowerCase();
  for (let page = 1; page <= 10; page++) {
    const r = await sb(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const list = Array.isArray(r.data?.users) ? r.data.users : [];
    const hit = list.find((u) => String(u.email || '').toLowerCase() === target);
    if (hit) return hit;
    if (list.length < 200) break;
  }
  return null;
}


/** أسماء وتليفونات الحسابات من metadata بتاعة الـ auth (admins مش فيه غير الإيميل). */
async function usersMeta() {
  const map = {};
  for (let page = 1; page <= 10; page++) {
    const r = await sb(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const list = Array.isArray(r.data?.users) ? r.data.users : [];
    for (const u of list) {
      const m = u.user_metadata || {};
      map[u.id] = { name: String(m.name || ''), phone: String(m.phone || '') };
    }
    if (list.length < 200) break;
  }
  return map;
}

/** إيميل الحساب: اللي المستخدم كتبه، أو موبايل@briski.eg لو الإدخال أرقام. */
function emailFor(input, phone) {
  const v = String(input || '').trim();
  if (v.includes('@')) return v.toLowerCase();
  const digits = String(phone || v).replace(/\D/g, '');
  return `${digits}@${DOMAIN}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });
  if (!SB || !SVC || !ANON) return json(res, 500, { error: 'env', message: 'إعدادات السيرفر ناقصة' });

  // 1) لازم يكون أدمن
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return json(res, 401, { error: 'auth' });
  const me = await fetch(`${SB}/auth/v1/user`, {
    headers: { apikey: ANON, authorization: `Bearer ${token}` },
  });
  if (!me.ok) return json(res, 401, { error: 'auth' });
  const user = await me.json();
  const adminRow = await sb(`/rest/v1/admins?user_id=eq.${user.id}&select=role`);
  const role = Array.isArray(adminRow.data) && adminRow.data[0] ? adminRow.data[0].role : null;
  if (role !== 'admin') return json(res, 403, { error: 'forbidden' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

  // حذف حساب (كورير أو كاشير) مع حساب الدخول بتاعه
  if (body.action === 'delete') {
    const uid = body.user_id || null;
    if (body.kind === 'courier' && body.id) {
      await sb(`/rest/v1/couriers?id=eq.${body.id}`, { method: 'DELETE' });
    }
    if (body.kind === 'cashier' && uid) {
      await sb(`/rest/v1/admins?user_id=eq.${uid}`, { method: 'DELETE' });
    }
    if (uid) await sb(`/auth/v1/admin/users/${uid}`, { method: 'DELETE' });
    return json(res, 200, { ok: true });
  }

  // قراءة حسابات الكاشير (RLS بيخلي الأدمن يشوف صفه هو بس، فبنقراها بمفتاح السيرفر)
  if (body.action === 'list' && body.kind === 'cashier') {
    const rows = await sb('/rest/v1/admins?role=eq.cashier&select=user_id,email,role,created_at');
    const meta = await usersMeta();
    const cashiers = (Array.isArray(rows.data) ? rows.data : []).map((r) => ({
      ...r,
      name: meta[r.user_id]?.name || '',
      phone: meta[r.user_id]?.phone || '',
    }));
    return json(res, 200, { ok: true, cashiers });
  }

  const action = body.action === 'update' ? 'update' : 'create';
  const kind = body.kind === 'cashier' ? 'cashier' : 'courier';
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').trim();
  const password = String(body.password || '');
  const email = emailFor(body.email, phone);

  if (!name || !phone) return json(res, 400, { error: 'missing', message: 'الاسم والموبايل مطلوبين' });
  if (action === 'create' && password.length < 6)
    return json(res, 400, { error: 'password', message: 'الباسورد لازم 6 حروف على الأقل' });

  let userId = body.user_id || null;

  if (action === 'create') {
    const created = await sb('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name, phone } }),
    });
    if (!created.ok) {
      // الحساب موجود قبل كده (محاولة قديمة أو كورير بنفس الإيميل): بنستخدمه بدل ما نفشل
      const existing = await findUserByEmail(email);
      if (!existing) {
        const msg = created.data?.msg || created.data?.message || 'مقدرناش نعمل الحساب';
        return json(res, 400, { error: 'auth_user', message: msg });
      }
      userId = existing.id;
      if (password.length >= 6) {
        await sb(`/auth/v1/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify({ password }) });
      }
    } else {
      userId = created.data?.id || null;
    }
  } else if (userId) {
    const patch = { user_metadata: { name, phone } };
    if (password.length >= 6) patch.password = password;
    await sb(`/auth/v1/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(patch) });
  }

  if (kind === 'courier') {
    const row = {
      name,
      phone,
      email,
      plate: body.plate || null,
      id_photo_path: body.id_photo_path || null,
      user_id: userId,
      is_active: body.is_active !== false,
    };
    const q = action === 'create'
      ? await sb('/rest/v1/couriers', { method: 'POST', body: JSON.stringify(row), headers: { prefer: 'return=representation' } })
      : await sb(`/rest/v1/couriers?id=eq.${body.id}`, { method: 'PATCH', body: JSON.stringify(row), headers: { prefer: 'return=representation' } });
    if (!q.ok) return json(res, 400, { error: 'courier', message: q.data?.message || 'مقدرناش نحفظ بيانات الكوريير' });
    return json(res, 200, { ok: true, courier: Array.isArray(q.data) ? q.data[0] : q.data, user_id: userId });
  }

  // كاشير: صف في admins بدور cashier
  // (مش بنستخدم on_conflict لأن الجدول مش مضمون إن عليه unique على user_id)
  if (!userId) return json(res, 400, { error: 'user', message: 'مفيش حساب' });
  const found = await sb(`/rest/v1/admins?user_id=eq.${userId}&select=user_id,role`);
  const exists = Array.isArray(found.data) && found.data.length > 0;
  const a = exists
    ? await sb(`/rest/v1/admins?user_id=eq.${userId}`, {
        method: 'PATCH',
        headers: { prefer: 'return=representation' },
        body: JSON.stringify({ role: 'cashier' }),
      })
    : await sb('/rest/v1/admins', {
        method: 'POST',
        headers: { prefer: 'return=representation' },
        body: JSON.stringify({ user_id: userId, role: 'cashier', email }),
      });
  if (!a.ok) return json(res, 400, { error: 'cashier', message: a.data?.message || 'مقدرناش نحفظ الكاشير' });
  return json(res, 200, { ok: true, cashier: Array.isArray(a.data) ? a.data[0] : a.data, user_id: userId });
}
