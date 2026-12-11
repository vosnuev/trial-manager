import { createClient } from '@supabase/supabase-js';

const rawUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, '');
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const ALLOWED_TABLES = new Set(['campaigns', 'blocked_times']);

function getSupabase() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase environment variables not configured');
  }
  return createClient(supabaseUrl, supabaseKey);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Trial-Token');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { slug } = req.query;
    let parts = Array.isArray(slug) ? slug : (slug ? slug.split('/') : []);
  if (parts.length === 0) {
    const pathname = (req.url || '').split('?')[0];
    const m = pathname.match(/^\/(?:local-api\/)?api\/db\/(.+)$/);
    if (m) parts = m[1].split('/').filter(Boolean);
  }
  const table = parts[0];
  const rowId = parts[1];

  if (!ALLOWED_TABLES.has(table)) {
    return res.status(400).json({ detail: `허용되지 않은 테이블: ${table}` });
  }

  try {
    const supabase = getSupabase();

    if (req.method === 'GET') {
      if (rowId) {
        const { data, error } = await supabase.from(table).select('*').eq('id', rowId).maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ detail: '없음' });
        return res.status(200).json(data);
      } else {
        const { data, error } = await supabase.from(table).select('*').order('created_at', { ascending: false });
        if (error) throw error;
        return res.status(200).json(data || []);
      }
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : { ...req.body };
      delete body.id;
      delete body.created_at;
      delete body.updated_at;
      delete body.user_id;

      let insertRes = await supabase.from(table).insert([body]).select().single();
      if (insertRes.error && insertRes.error.message?.includes('color')) {
        delete body.color;
        insertRes = await supabase.from(table).insert([body]).select().single();
      }
      if (insertRes.error) throw insertRes.error;
      return res.status(200).json(insertRes.data);
    }

    if (req.method === 'PATCH') {
      if (!rowId) return res.status(400).json({ detail: 'id가 필요합니다' });
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : { ...req.body };
      delete body.id;
      delete body.created_at;
      delete body.updated_at;
      delete body.user_id;

      let updateRes = await supabase
        .from(table)
        .update({ ...body, updated_at: new Date().toISOString() })
        .eq('id', rowId)
        .select()
        .single();
      if (updateRes.error && updateRes.error.message?.includes('color')) {
        delete body.color;
        updateRes = await supabase
          .from(table)
          .update({ ...body, updated_at: new Date().toISOString() })
          .eq('id', rowId)
          .select()
          .single();
      }
      if (updateRes.error) throw updateRes.error;
      return res.status(200).json(updateRes.data);
    }

    if (req.method === 'DELETE') {
      if (!rowId) return res.status(400).json({ detail: 'id가 필요합니다' });
      const { error } = await supabase.from(table).delete().eq('id', rowId);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ detail: '지원하지 않는 메소드입니다' });
  } catch (err) {
    console.error('API Error:', err);
    return res.status(500).json({ detail: err.message || '서버 오류' });
  }
}
