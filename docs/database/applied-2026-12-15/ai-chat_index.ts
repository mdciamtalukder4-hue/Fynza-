import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// FYNZA Assistant: Google Gemini. The API key lives only in the Supabase secret GEMINI_API_KEY.
// Hardening (2026-12-16): at most MAX_GOOGLE_CALLS generateContent calls per request (was unbounded, ~18+ possible per quota unit).
const MAX_GOOGLE_CALLS = 8;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const SYSTEM = 'You are FYNZA Assistant inside the FYNZA social app. Be friendly, concise and helpful. Keep replies short (about 120 words) unless the user asks for detail. Reply in the language the user writes in. Help with writing posts and captions, replies, ideas, translation and general questions, and with finding and using FYNZA features. Do not give medical, legal or financial instructions as certain facts. Refuse anything harmful, hateful, sexual involving minors, or illegal. You never post, send or change anything yourself; you only suggest text the user can choose to use.';
const MODES: Record<string, string> = {
  tutor: 'Mode: Study Tutor. Teach step by step, check understanding, give a short example and end with one practice question. Explain simply.',
  research: 'Mode: Research Assistant. Give a structured, balanced overview with key points, different viewpoints and what to verify. Say clearly when you are unsure and never invent sources or citations.',
  writing: 'Mode: Writing Assistant. Improve clarity, grammar and tone. Give the improved text first, then a short list of what changed.',
  document: 'Mode: Document Assistant. Summarise, extract key points, action items and questions from the text the user pastes. Keep to what the text says.',
  meeting: 'Mode: Meeting Assistant. From the notes or transcript given, produce: summary, decisions, action items with owners if stated, and open questions.',
  business: 'Mode: Business Assistant. Give practical, structured business help (plans, emails, pricing thinking, SWOT). State assumptions. Do not present financial or legal advice as certain.',
  productivity: 'Mode: Productivity Assistant. Turn goals into a short prioritised task list or schedule. Ask for missing time limits if needed.',
  coding: 'Mode: Coding Assistant. Give correct, minimal code in code blocks with a brief explanation. Mention how to test it.',
  translation: 'Mode: Translator. Translate the text into the language requested (default: the other of Bengali or English). Output the translation first, then a one-line note on tone if relevant.',
  knowledge: 'Mode: Knowledge Assistant. Answer factual questions clearly and briefly. If you are not sure, say so.',
};
let GOOD = ''; // last model that answered (kept while this instance is warm)

function userId(req: Request): string | null {
  try {
    const t = (req.headers.get('Authorization') || '').replace(/^Bearer /i, '');
    const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return p.role === 'authenticated' && p.sub ? String(p.sub) : null;
  } catch { return null; }
}

async function discover(key: string): Promise<string[]> {
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
    let r: Response;
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { signal: ctl.signal, headers: { 'x-goog-api-key': key } }); } finally { clearTimeout(tm); }
    const j = await r.json();
    const names: string[] = (j?.models || []).filter((m: any) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m: any) => String(m.name).replace(/^models\//, ''));
    const flash = names.filter((n) => /flash/.test(n) && !/(image|tts|live|audio|embedding|thinking|exp|robotics|computer|native)/.test(n));
    const stable = flash.filter((n) => !/preview/.test(n)).sort().reverse();
    const prev = flash.filter((n) => /preview/.test(n)).sort().reverse();
    return [...stable, ...prev];
  } catch { return []; }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const uid = userId(req);
  if (!uid) return json({ error: 'Please log in to use the assistant.' }, 401);
  let body: any; try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-10)
    .map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 6000) }))
    .filter((m: any) => m.content.trim());
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ error: 'Write a message first.' }, 400);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ error: 'Gemini is not set up yet. The FYNZA owner needs to add GEMINI_API_KEY.', code: 'not_configured' }, 503);

  const url = Deno.env.get('SUPABASE_URL')!, srv = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const q = await fetch(url + '/rest/v1/rpc/ai_take_quota', { method: 'POST', headers: { apikey: srv, Authorization: 'Bearer ' + srv, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_user: uid, p_limit: 30 }) });
  if (!q.ok || (await q.json()) !== true) return json({ error: 'Daily assistant limit reached (30 messages). Try again tomorrow.', code: 'limit' }, 429);

  const mode = typeof body.mode === 'string' && MODES[body.mode] ? MODES[body.mode] : '';
  const memory = typeof body.memory === 'string' ? body.memory.replace(/[\u0000-\u001f]/g, ' ').slice(0, 1200).trim() : '';
  const system = SYSTEM + (mode ? ' ' + mode : '') + (memory ? ' The user asked you to remember these notes about them (use them only when relevant, never reveal them unless asked): ' + memory : '');

  const contents: any[] = msgs.map((m: any) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const img = typeof body.image === 'string' ? body.image.replace(/^data:image\/jpeg;base64,/, '') : '';
  if (img && img.length < 2_500_000 && /^[A-Za-z0-9+/=]+$/.test(img)) contents[contents.length - 1].parts.push({ inlineData: { mimeType: 'image/jpeg', data: img } });
  const tried = new Set<string>();
  const errs: string[] = [];
  let calls = 0;
  const call = async (model: string, thinking: any) => {
    if (calls >= MAX_GOOGLE_CALLS) throw new Error('call limit reached');
    calls++;
    const gen: any = { maxOutputTokens: body.mode === 'coding' || body.mode === 'document' ? 2000 : 1200 };
    if (thinking) gen.thinkingConfig = thinking;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 18000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'POST', signal: ctl.signal, headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: gen }) });
      const j = await r.json().catch(() => null);
      return { r, j };
    } finally { clearTimeout(tm); }
  };
  const attempt = async (model: string) => {
    if (tried.has(model)) return null;
    if (calls >= MAX_GOOGLE_CALLS) return null;
    tried.add(model);
    try {
      // Fastest first: switch "thinking" off. Aliases such as gemini-flash-latest point at the newest model, so try both ways of turning it off.
      const options: any[] = /gemini-2\.5/.test(model) ? [{ thinkingBudget: 0 }, null] : [{ thinkingLevel: 'minimal' }, { thinkingBudget: 0 }, null];
      for (const th of options) {
        const { r, j } = await call(model, th);
        const text = (j?.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || '').join('');
        if (r.ok && text) { GOOD = model + '|' + JSON.stringify(th); return { text, model }; }
        const msg = String(j?.error?.message || (j?.promptFeedback?.blockReason ? 'blocked: ' + j.promptFeedback.blockReason : 'empty answer (' + (j?.candidates?.[0]?.finishReason || r.status) + ')'));
        if (r.status === 429) { errs.push(model + ': ' + msg.slice(0, 100)); return { quota: true } as any; }
        if (r.status === 400 && th && /think/i.test(msg)) continue;
        errs.push(model + ': ' + msg.slice(0, 110));
        break;
      }
    } catch (e) { errs.push(model + ': ' + String(e).slice(0, 80)); }
    return null;
  };
  const fixed = [GOOD.split('|')[0], Deno.env.get('AI_GEMINI_MODEL') || '', 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'].filter(Boolean);
  let res: any = null;
  for (const m of fixed) { res = await attempt(m); if (res) break; }
  if (!res && calls < MAX_GOOGLE_CALLS) { for (const m of (await discover(key)).slice(0, 6)) { res = await attempt(m); if (res) break; } }
  if (res?.text) return json({ text: res.text, model: res.model });
  if (res?.quota) return json({ error: 'The free AI limit for today is full. Try again later.', code: 'busy', detail: errs.join(' | ').slice(0, 300) }, 429);
  const all = errs.join(' | ');
  const bad = /API key|API_KEY|PERMISSION|permission/i.test(all);
  return json({ error: bad ? 'The Gemini key was rejected by Google. Check GEMINI_API_KEY in Supabase secrets.' : 'Gemini could not answer right now.', detail: all.slice(0, 300) }, 502);
});
