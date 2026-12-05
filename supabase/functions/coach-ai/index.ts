// Supabase Edge Function: coach-ai
// Proxy seguro hacia Gemini. La clave GEMINI_API_KEY es un secreto del servidor
// y nunca viaja en la app. Requiere sesión válida y limita mensajes diarios por usuario.
//
// Despliegue (ver supabase/functions/README.md):
//   supabase secrets set GEMINI_API_KEY=...        (clave NUEVA, rotada)
//   supabase functions deploy coach-ai
import { createClient } from 'npm:@supabase/supabase-js@2';

const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';
const DAILY_LIMIT = Number(Deno.env.get('COACH_DAILY_LIMIT') ?? '60');
const MAX_TURNS = 40;
const MAX_CHARS = 24_000;
const MAX_OUTPUT_TOKENS = 1024;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Part = { text: string };
type Content = { role: 'user' | 'model'; parts: Part[] };

const isValidContents = (c: unknown): c is Content[] =>
  Array.isArray(c) &&
  c.length > 0 &&
  c.length <= MAX_TURNS &&
  c.every(
    (m) =>
      m &&
      (m.role === 'user' || m.role === 'model') &&
      Array.isArray(m.parts) &&
      m.parts.length > 0 &&
      m.parts.every((p: Part) => typeof p?.text === 'string')
  );

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'unauthorized' }, 401);

  // Cliente con el JWT del usuario: RLS y auth.uid() aplican
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) return json({ error: 'unauthorized' }, 401);

  let body: { contents?: unknown; generationConfig?: { temperature?: number; maxOutputTokens?: number } };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  if (!isValidContents(body.contents)) return json({ error: 'invalid_contents' }, 400);
  const totalChars = body.contents.reduce((n, m) => n + m.parts.reduce((k, p) => k + p.text.length, 0), 0);
  if (totalChars > MAX_CHARS) return json({ error: 'too_long' }, 400);

  // Límite diario por usuario (función SQL de la migración 004)
  const { data: used, error: usageError } = await supabase.rpc('increment_ai_usage');
  if (usageError) return json({ error: 'usage_check_failed' }, 500);
  if (typeof used === 'number' && used > DAILY_LIMIT) return json({ error: 'daily_limit_reached' }, 429);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'server_not_configured' }, 500);

  const temperature = Math.min(Math.max(body.generationConfig?.temperature ?? 0.7, 0), 1);
  const maxOutputTokens = Math.min(body.generationConfig?.maxOutputTokens ?? 800, MAX_OUTPUT_TOKENS);

  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: body.contents, generationConfig: { temperature, maxOutputTokens } }),
    }
  );

  if (!upstream.ok) {
    console.error('Gemini error', upstream.status, await upstream.text());
    return json({ error: 'upstream_error' }, upstream.status === 429 ? 429 : 502);
  }

  const data = await upstream.json();
  // Solo se devuelve lo que la app necesita
  return json({ candidates: data?.candidates?.slice(0, 1) ?? [] });
});
