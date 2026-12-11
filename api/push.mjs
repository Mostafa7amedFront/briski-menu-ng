/* بريسكي — إرسال إشعار Web Push حسب الدور.
   - طلب جديد: الأدمن والكاشير، وكل واحد بيفتح على شاشته.
   - إسناد طلب لكورير: الكورير صاحب الطلب بس، ويفتح على الطلب نفسه. */
import { sendNotification, setVapidDetails } from 'web-push';

const out = (res, code, obj) => {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
};

/** لينك الشاشة لكل دور + عنوان الإشعار */
function forRole(role, rec, type) {
  const id = rec.id || '';
  const no = rec.order_no || '';
  if (role === 'cashier') {
    return {
      title: type === 'INSERT' ? 'طلب جديد ' + no : 'تحديث طلب ' + no,
      body: [rec.customer_name, rec.total ? Number(rec.total).toLocaleString('en-US') + ' ج.م' : '']
        .filter(Boolean)
        .join(' · '),
      url: '/cashier?order=' + id,
    };
  }
  if (role === 'courier') {
    return {
      title: 'طلب مسند لك ' + no,
      body: [rec.customer_name, rec.address].filter(Boolean).join(' · '),
      url: '/courier?order=' + id,
    };
  }
  return {
    title: (type === 'INSERT' ? 'طلب جديد ' : 'تحديث طلب ') + no,
    body: [rec.customer_name, rec.total ? Number(rec.total).toLocaleString('en-US') + ' ج.م' : '']
      .filter(Boolean)
      .join(' · '),
    url: '/admin/orders/' + id,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return out(res, 405, { error: 'method_not_allowed' });

  const secret = process.env.PUSH_SECRET || '';
  const got = req.headers['x-push-secret'] || '';
  if (!secret || got !== secret) return out(res, 401, { error: 'unauthorized' });

  const url = process.env.SUPABASE_URL || '';
  const anon = process.env.SUPABASE_ANON_KEY || '';
  const pub = process.env.VAPID_PUBLIC_KEY || '';
  const priv = process.env.VAPID_PRIVATE_KEY || '';
  if (!url || !anon || !pub || !priv) return out(res, 500, { error: 'missing_env' });

  setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@briski.eg', pub, priv);

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (_) {
      body = {};
    }
  }
  const type = (body && body.type) || 'INSERT';
  const rec = (body && body.record) || {};
  const courierUser = (body && body.courier_user) || null;

  // مين المفروض يوصله الإشعار
  const roles = type === 'ASSIGN' ? ['courier'] : ['admin', 'cashier'];

  const headers = { apikey: anon, Authorization: 'Bearer ' + anon, 'Content-Type': 'application/json' };
  let subs = [];
  let legacy = false;
  try {
    const r = await fetch(url + '/rest/v1/rpc/push_targets', {
      method: 'POST',
      headers,
      body: JSON.stringify({ p_secret: secret, p_roles: roles, p_user: courierUser }),
    });
    if (r.ok) {
      subs = await r.json();
    } else if (r.status === 404 || r.status === 400) {
      // الميجريشن 0009 لسه ماتطبقش: نرجع للسلوك القديم (كل الاشتراكات)
      legacy = true;
      const old = await fetch(url + '/rest/v1/rpc/push_subs_for', {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_secret: secret }),
      });
      if (!old.ok) return out(res, 502, { error: 'subs_failed', status: old.status });
      subs = await old.json();
    } else {
      return out(res, 502, { error: 'subs_failed', status: r.status });
    }
  } catch (e) {
    return out(res, 502, { error: 'subs_error' });
  }

  const dead = [];
  let sent = 0;
  await Promise.all(
    (subs || []).map(async (s) => {
      const role = s.role || 'admin';
      const msg = forRole(role, rec, type);
      const payload = JSON.stringify({
        title: msg.title,
        body: msg.body,
        url: msg.url,
        tag: 'order-' + (rec.order_no || rec.id || ''),
      });
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 3600, urgency: 'high' }
        );
        sent++;
      } catch (e) {
        const code = e && (e.statusCode || e.status);
        if (code === 404 || code === 410) dead.push(s.endpoint);
      }
    })
  );

  if (dead.length) {
    try {
      await fetch(url + '/rest/v1/rpc/push_prune', {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_secret: secret, p_endpoints: dead }),
      });
    } catch (_) {
      /* prune is best-effort */
    }
  }

  return out(res, 200, {
    ok: true,
    type,
    legacy,
    subs: (subs || []).length,
    sent,
    pruned: dead.length,
  });
}
