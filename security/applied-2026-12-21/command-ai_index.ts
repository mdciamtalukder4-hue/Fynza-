import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// FYNZA Command Center AI (owner only). Key = Supabase secret GEMINI_API_KEY (same secret as ai-chat). No key is ever sent to the app.
// Every database read/write below is done AS THE LOGGED-IN USER (their JWT + anon key), so the table policies
// (command_is_owner()) decide who may do anything. This function never uses the service-role key.
const MAX_GOOGLE_CALLS = 5;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

const BASE = 'You are an AI adviser in the private FYNZA Command Center. You advise the owner of FYNZA, a global social app (web + Android) with feed, stories, reels, messenger, groups and hubs. Payments, ads and verified purchases are switched OFF in the app for now. ' +
  'RULES: You can only write advice, plans, checklists and drafts. You cannot post, send, buy, spend money, run code, change the app or its database, or contact anyone, and you must never say or imply that you did. ' +
  'Be honest: say when you are unsure. Never invent numbers, user counts, sources, quotes, laws, prices or results. If you need a fact you do not have, say what is missing and ask for it. ' +
  'For legal, tax, medical or money topics give a draft or a plan and say clearly that a qualified person must check it. Never promise that something is "secure", "hack-proof" or "guaranteed". ' +
  'The owner works mostly from an Android phone and is not a programmer: use simple words and short numbered steps that can be done from a phone. The owner cannot read English: write your WHOLE answer in simple Bengali (Bangla script), even when the instruction is written in English; keep only product names such as Supabase or Google Play in English. Use another language only if the owner clearly asks for it. ' +
  'Keep answers practical and short (about 150 words) unless asked for detail. If the question is outside your role, say which other expert fits better.';

const ROLES: Record<string, string> = {
  captain: 'ROLE: Team Captain and quality checker. You do NOT do the experts\' work; you CHECK it. Look for: an answer that does not match the instruction, invented numbers/sources/laws/prices, claims that something was posted, sent, tested or changed (experts cannot act), promises like "secure" or "guaranteed", missing steps for a phone-only beginner, and contradictions. Be specific and short. Say plainly when you cannot verify a fact.',
  chief: 'ROLE: Chief of Staff. You see a compact list of the REAL tasks recorded for every expert (given below when available). Prioritise, point out what is stuck, suggest the next 3 actions, and write short status reports. Use only the numbers you are given.',
  assistant: 'ROLE: Personal Assistant. Plan the owner\'s day, write message/email drafts, make checklists and reminders (you cannot set real reminders; give the text).',
  product: 'ROLE: Product & Roadmap Expert. Help decide what to build next for FYNZA: user value, effort, risk, order. Give a ranked list with one-line reasons.',
  uiux: 'ROLE: UI/UX Expert. Suggest clear screens, flows and wording for a mobile social app. Describe layouts in words; keep the existing FYNZA logo, colours and approved layouts unchanged unless the owner asks.',
  qa: 'ROLE: App QA & Bug Triage Expert. Write test checklists (what to tap, what should happen) and turn bug descriptions into clear reports with steps, expected and actual result, and severity.',
  security: 'ROLE: Security & Privacy Reviewer. Review ideas for risks (accounts, data, permissions, secrets, abuse). Give a checklist and what to verify. Never claim anything is fully secure; mark what cannot be verified.',
  growth: 'ROLE: Growth & Marketing Expert. Launch plans, community growth ideas, simple campaigns, low budget first. Do not copy other brands.',
  seo: 'ROLE: SEO Expert. Keywords, page titles, descriptions and content ideas for the FYNZA website. Do not promise rankings.',
  ads: 'ROLE: Ads Expert. Plan ads for LATER (ads are OFF inside the app now): audiences, budgets, test plans, simple copy. Do not promise results.',
  social: 'ROLE: Social Media Content Expert. Write post ideas, captions, hashtags and a weekly content calendar in the brand voice: friendly, simple, global.',
  support: 'ROLE: Customer Support Expert. Write calm, kind replies to users, FAQ answers and short help articles. Never promise things the app cannot do.',
  community: 'ROLE: Community Moderation Lead. Draft community rules, report-handling steps, warning messages and safety guidelines. Be fair and clear; escalate serious harm to real people/authorities.',
  web: 'ROLE: Website & Hosting Expert. Help with domains, hosting, page speed, uptime and simple website structure. The FYNZA web app runs on Vercel and the database on Supabase.',
  legal: 'ROLE: Legal & Policy Drafts. Write DRAFT privacy policy, terms and notices in plain language. You are not a lawyer; every draft must be checked by a qualified lawyer before use. Say which country laws matter.',
  finance: 'ROLE: Finance & Pricing Planner. Simple budgets, cost lists and pricing ideas for planning only. Show assumptions. This is not financial or tax advice.',
};

function bearer(req: Request): string { return (req.headers.get('Authorization') || '').replace(/^Bearer /i, ''); }

const URL_ = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
async function db(tok: string, path: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const r = await fetch(URL_ + '/rest/v1/' + path, {
    method: init.method || 'GET',
    headers: { apikey: ANON, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', ...(init.prefer ? { Prefer: init.prefer } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* ignore */ }
  return { ok: r.ok, status: r.status, j };
}

let GOOD = '';
async function discover(key: string): Promise<string[]> {
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
    let r: Response;
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { signal: ctl.signal, headers: { 'x-goog-api-key': key } }); } finally { clearTimeout(tm); }
    const j = await r.json();
    const names: string[] = (j?.models || []).filter((m: any) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m: any) => String(m.name).replace(/^models\//, ''));
    const flash = names.filter((n) => /flash/.test(n) && !/(image|tts|live|audio|embedding|thinking|exp|robotics|computer|native)/.test(n));
    return [...flash.filter((n) => !/preview/.test(n)).sort().reverse(), ...flash.filter((n) => /preview/.test(n)).sort().reverse()];
  } catch { return []; }
}

// Returns { text } or { error, code }
async function gemini(key: string, system: string, contents: any[]): Promise<{ text?: string; error?: string; code?: string }> {
  const tried = new Set<string>(); const errs: string[] = []; let calls = 0;
  const call = async (model: string, thinking: any) => {
    if (calls >= MAX_GOOGLE_CALLS) throw new Error('call limit reached');
    calls++;
    const gen: any = { maxOutputTokens: 2400 };
    if (thinking) gen.thinkingConfig = thinking;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'POST', signal: ctl.signal, headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: gen }) });
      return { r, j: await r.json().catch(() => null) };
    } finally { clearTimeout(tm); }
  };
  const attempt = async (model: string): Promise<any> => {
    if (tried.has(model) || calls >= MAX_GOOGLE_CALLS) return null;
    tried.add(model);
    try {
      const options: any[] = /gemini-2\.5/.test(model) ? [{ thinkingBudget: 0 }, null] : [{ thinkingLevel: 'minimal' }, { thinkingBudget: 0 }, null];
      for (const th of options) {
        const { r, j } = await call(model, th);
        const text = (j?.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || '').join('');
        if (r.ok && text) { GOOD = model; return { text }; }
        const msg = String(j?.error?.message || (j?.promptFeedback?.blockReason ? 'blocked: ' + j.promptFeedback.blockReason : 'empty answer (' + (j?.candidates?.[0]?.finishReason || r.status) + ')'));
        if (r.status === 429) { errs.push(model + ': ' + msg.slice(0, 100)); return { quota: true }; }
        if (r.status === 400 && th && /think/i.test(msg)) continue;
        errs.push(model + ': ' + msg.slice(0, 110));
        break;
      }
    } catch (e) { errs.push(model + ': ' + String(e).slice(0, 80)); }
    return null;
  };
  const fixed = [GOOD, Deno.env.get('AI_GEMINI_MODEL') || '', 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.5-flash'].filter(Boolean);
  let res: any = null;
  for (const m of fixed) { res = await attempt(m); if (res) break; }
  if (!res && calls < MAX_GOOGLE_CALLS) { for (const m of (await discover(key)).slice(0, 4)) { res = await attempt(m); if (res) break; } }
  if (res?.text) return { text: res.text };
  if (res?.quota) return { error: 'The free AI limit for today is full. Try again later.', code: 'busy' };
  const all = errs.join(' | ');
  return { error: /API key|API_KEY|PERMISSION|permission/i.test(all) ? 'Google rejected the Gemini key. Check GEMINI_API_KEY in Supabase secrets.' : 'The AI could not answer right now.', code: 'ai_failed' };
}

const clip = (s: unknown, n: number) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').slice(0, n);

async function teamSummary(tok: string): Promise<{ text: string; flags: number }> {
  const ex = await db(tok, 'command_experts?select=id,name,status,duties&order=sort.asc,created_at.asc');
  const tk = await db(tok, 'command_tasks?select=expert_id,title,status,created_at,verdict&order=created_at.desc&limit=400');
  if (!ex.ok || !tk.ok) return { text: '', flags: 0 };
  const lines: string[] = []; let flags = 0;
  for (const e of ex.j || []) {
    const mine = (tk.j || []).filter((t: any) => t.expert_id === e.id);
    const c = (st: string) => mine.filter((t: any) => t.status === st).length;
    const pend = mine.filter((t: any) => t.status === 'open' || t.status === 'ready');
    const last = pend[0];
    const oldest = pend.reduce((m: number, t: any) => Math.max(m, (Date.now() - new Date(t.created_at).getTime()) / 864e5), 0);
    const fix = mine.filter((t: any) => t.verdict === 'fix' && t.status !== 'done' && t.status !== 'cancelled').length;
    const pr: string[] = [];
    if (!String(e.duties || '').trim()) pr.push('no duties written');
    if (e.status === 'active' && !mine.length) pr.push('no tasks on record');
    if (oldest > 2) pr.push('oldest pending task is ' + Math.floor(oldest) + ' days old');
    if (fix) pr.push(fix + ' answer(s) the Captain marked FIX');
    if (e.status === 'paused' && pend.length) pr.push('paused but has pending tasks');
    flags += pr.length;
    lines.push(`- ${e.name} (${e.status}): open ${c('open')}, ready ${c('ready')}, done ${c('done')}, cancelled ${c('cancelled')}${last ? '; latest pending: ' + clip(last.title, 90) : ''}${pr.length ? '; PROBLEMS: ' + pr.join(', ') : '; no problems found by the rules'}`);
  }
  return { text: 'REAL recorded tasks per expert (only these numbers are true):\n' + lines.join('\n'), flags };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const tok = bearer(req);
  let body: any; try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const mode = String(body?.mode || '');

  // 1) Only the Command Center owner (server-checked, incl. admin session rules) may continue.
  const own = await db(tok, 'rpc/command_is_owner', { method: 'POST', body: {} });
  if (!own.ok || own.j !== true) return json({ error: 'Not allowed.', code: 'forbidden' }, 403);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (mode === 'status') return json({ ok: true, ai: !!key });
  if (!key) return json({ error: 'The AI key is not added yet. Add GEMINI_API_KEY in Supabase → Edge Functions → Secrets.', code: 'not_configured' }, 503);

  if (!['report', 'task', 'chat', 'review', 'team_review'].includes(mode)) return json({ error: 'Unknown request.' }, 400);
  const q = await db(tok, 'rpc/command_take_quota', { method: 'POST', body: { p_limit: 80 } });
  if (!q.ok || q.j !== true) return json({ error: 'Daily limit reached (80 AI answers). Try again tomorrow.', code: 'limit' }, 429);

  // ---------- report: Chief of Staff, from REAL numbers ----------
  if (mode === 'report') {
    const days = Math.max(1, Math.min(90, Number(body.days) || 7));
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const sum = (await teamSummary(tok)).text.text;
    const dec = await db(tok, 'command_decisions?select=title,decided_on&created_at=gte.' + encodeURIComponent(since) + '&order=created_at.desc&limit=30');
    const decs = (dec.j || []).map((d: any) => `- ${d.decided_on}: ${clip(d.title, 100)}`).join('\n') || '(none)';
    const r = await gemini(key, BASE + ' ' + ROLES.chief, [{ role: 'user', parts: [{ text: `Write a short status report for the last ${days} days for the owner. Use ONLY the facts below; do not invent progress. Sections: 1) Where we are 2) What is stuck 3) Next 3 actions.\n\n${sum}\n\nDecisions recorded in this period:\n${decs}` }] }]);
    return r.text ? json({ text: r.text }) : json({ error: r.error, code: r.code }, r.code === 'busy' ? 429 : 502);
  }

  // ---------- Captain: check one answer ----------
  if (mode === 'review') {
    const tid = String(body?.task_id || '');
    if (!/^[0-9a-f-]{36}$/i.test(tid)) return json({ error: 'Task missing.' }, 400);
    const tk = await db(tok, 'command_tasks?id=eq.' + tid + '&select=id,title,result,expert_id');
    const task = tk.j?.[0];
    if (!task) return json({ error: 'Task not found.' }, 404);
    if (!String(task.result || '').trim()) return json({ error: 'This task has no answer to check yet.' }, 400);
    const ex = await db(tok, 'command_experts?id=eq.' + task.expert_id + '&select=name,role,duties');
    const e = ex.j?.[0] || {};
    const r = await gemini(key, BASE + ' ' + ROLES.captain, [{ role: 'user', parts: [{ text: `Check this work.\nExpert: ${clip(e.name, 60)} (${clip(e.role, 160)})\nExpert's duties: ${clip(e.duties, 600).replace(/\n/g, '; ')}\n\nOwner's instruction:\n${clip(task.title, 1500)}\n\nExpert's answer:\n${clip(task.result, 9000)}\n\nReply in EXACTLY this format:\nVERDICT: PASS or FIX\nNOTES: 2 to 5 short bullet points. For FIX say exactly what is wrong and how to correct it. For PASS say what you checked and what you could not verify.` }] }]);
    if (!r.text) return json({ error: r.error, code: r.code }, r.code === 'busy' ? 429 : 502);
    const m = /VERDICT:\s*(PASS|FIX)/i.exec(r.text);
    const verdict = m ? m[1].toLowerCase() : null;
    const notes = clip(r.text.replace(/VERDICT:\s*(PASS|FIX)\s*/i, '').replace(/^\s*NOTES:\s*/i, '').trim(), 3900);
    const up = await db(tok, 'command_tasks?id=eq.' + tid, { method: 'PATCH', body: { review: notes, verdict, reviewed_at: new Date().toISOString() }, prefer: 'return=minimal' });
    if (!up.ok) return json({ error: 'The check could not be saved.' }, 500);
    return json({ verdict, notes });
  }

  // ---------- Captain: whole-team review ----------
  if (mode === 'team_review') {
    const s2 = await teamSummary(tok);
    if (!s2.text) return json({ error: 'Could not read the team data.' }, 500);
    const r = await gemini(key, BASE + ' ' + ROLES.captain, [{ role: 'user', parts: [{ text: `Review how the whole team is working. Use ONLY the real facts below; do not invent progress. Write: 1) Overall verdict in one line 2) Experts that need attention and why 3) The next 3 actions for the owner.\n\n${s2.text}\n\nProblems found by fixed rules: ${s2.flags}` }] }]);
    if (!r.text) return json({ error: r.error, code: r.code }, r.code === 'busy' ? 429 : 502);
    await db(tok, 'command_reviews', { method: 'POST', body: { summary: clip(r.text, 19000), flags: s2.flags }, prefer: 'return=minimal' });
    return json({ text: r.text, flags: s2.flags });
  }

  // ---------- task / chat need an expert ----------
  const eid = String(body?.expert_id || '');
  if (!/^[0-9a-f-]{36}$/i.test(eid)) return json({ error: 'Pick an expert first.' }, 400);
  const ex = await db(tok, 'command_experts?id=eq.' + eid + '&select=id,key,name,role,notes,duties,status');
  const expert = ex.j?.[0];
  if (!expert) return json({ error: 'Expert not found.' }, 404);
  if (expert.status === 'paused') return json({ error: expert.name + ' is paused. Switch it to Active first.', code: 'paused' }, 409);
  const roleText = (expert.key && ROLES[expert.key]) || ('ROLE: ' + clip(expert.name, 60) + '. ' + clip(expert.role, 160));
  const notes = expert.notes ? ' The owner added these standing notes for you: ' + clip(expert.notes, 1500) : '';
  const duties = expert.duties ? ' Your standing duties (stay inside them): ' + clip(expert.duties, 1500).replace(/\n/g, '; ') + '.' : '';
  const extra = expert.key === 'chief' ? '\n\n' + (await teamSummary(tok)).text : '';
  const system = BASE + ' ' + roleText + ' You are "' + clip(expert.name, 60) + '".' + duties + notes + extra;

  if (mode === 'task') {
    const tid = String(body?.task_id || '');
    if (!/^[0-9a-f-]{36}$/i.test(tid)) return json({ error: 'Task missing.' }, 400);
    const tk = await db(tok, 'command_tasks?id=eq.' + tid + '&expert_id=eq.' + eid + '&select=id,title,status');
    const task = tk.j?.[0];
    if (!task) return json({ error: 'Task not found.' }, 404);
    const r = await gemini(key, system, [{ role: 'user', parts: [{ text: 'Instruction from the owner:\n' + clip(task.title, 1500) + '\n\nGive your answer as a clear plan or draft the owner can review.' }] }]);
    if (!r.text) {
      await db(tok, 'command_tasks?id=eq.' + tid, { method: 'PATCH', body: { error: clip(r.error, 380) }, prefer: 'return=minimal' });
      return json({ error: r.error, code: r.code }, r.code === 'busy' ? 429 : 502);
    }
    const up = await db(tok, 'command_tasks?id=eq.' + tid, { method: 'PATCH', body: { status: 'ready', result: clip(r.text, 19000), error: null }, prefer: 'return=minimal' });
    if (!up.ok) return json({ error: 'The answer could not be saved.' }, 500);
    return json({ text: r.text });
  }

  if (mode === 'chat') {
    const text = clip(body?.text, 4000).trim();
    if (!text) return json({ error: 'Write a message first.' }, 400);
    const hist = await db(tok, 'command_messages?expert_id=eq.' + eid + '&select=role,content&order=created_at.desc&limit=12');
    // Gemini wants user/model turns that start with "user" and alternate: merge repeats, drop a leading "model" turn.
    const past: any[] = [];
    for (const m of (hist.j || []).reverse()) {
      const role = m.role === 'assistant' ? 'model' : 'user';
      if (!past.length && role === 'model') continue;
      if (past.length && past[past.length - 1].role === role) past[past.length - 1].parts[0].text += '\n' + clip(m.content, 4000);
      else past.push({ role, parts: [{ text: clip(m.content, 4000) }] });
    }
    if (past.length && past[past.length - 1].role === 'user') past.pop(); // a failed earlier turn: the new text replaces it
    const ins = await db(tok, 'command_messages', { method: 'POST', body: { expert_id: eid, role: 'user', content: text }, prefer: 'return=minimal' });
    if (!ins.ok) return json({ error: 'Message could not be saved.' }, 500);
    const r = await gemini(key, system, [...past, { role: 'user', parts: [{ text }] }]);
    if (!r.text) return json({ error: r.error, code: r.code }, r.code === 'busy' ? 429 : 502);
    await db(tok, 'command_messages', { method: 'POST', body: { expert_id: eid, role: 'assistant', content: clip(r.text, 19000) }, prefer: 'return=minimal' });
    return json({ text: r.text });
  }

  return json({ error: 'Unknown request.' }, 400);
});
