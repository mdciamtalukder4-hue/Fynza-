// Owner Command (the FYNZA "government": owner, Captain, ministers, officers) - data helpers. Everything here is enforced by the server:
// the tables and functions only answer for the single claimed owner account (see docs/database/applied-2026-12-21/v65_command_center.sql).
import { useEffect, useState } from 'react';
import { rest, callFunction } from './supabase.js';

const rpc = (fn, body = {}) => rest('rpc/' + fn, { method: 'POST', body });
const KEY = (id) => 'fz_oc_state:' + id;
const cached = (id) => { try { return sessionStorage.getItem(KEY(id)); } catch (e) { return null; } };
const remember = (id, v) => { try { sessionStorage.setItem(KEY(id), v); } catch (e) { /* ignore */ } };

export const ownerState = () => rpc('command_state').then((r) => String(Array.isArray(r) ? Object.values(r[0] || {})[0] : r));
export const ownerClaim = () => rpc('command_claim');
export const ownerRelease = () => rpc('command_release');
export const seedDefault = () => rpc('command_seed_default');
export const ownerAi = (body) => callFunction('command-ai', body);

// 'owner' | 'can_claim' | 'none' | null (not known yet). Only admin accounts on an online profile ever ask the server.
export function useOwnerState(user, fresh = false) {
  const eligible = !!(user && user.cloud && user.role === 'admin');
  const [st, setSt] = useState(() => (eligible ? cached(user.id) : 'none'));
  useEffect(() => {
    if (!eligible) { setSt('none'); return undefined; }
    let on = true;
    if (fresh || cached(user.id) === null) ownerState().then((v) => { if (on) { remember(user.id, v); setSt(v); } }).catch(() => { if (on && fresh) setSt((p) => p || 'none'); });
    return () => { on = false; };
  }, [eligible, user && user.id, fresh]); // eslint-disable-line
  return st;
}
export const forgetOwnerState = (id) => { try { sessionStorage.removeItem(KEY(id)); } catch (e) { /* ignore */ } };
export const rememberOwnerState = remember;

// The automatic checks (officers, findings, requests, website watch, runs). If this part cannot be read, the rest of the screen still works.
export async function loadOps() {
  const get = (q) => rest(q).then((r) => r || []);
  const [officers, findings, actions, watch, runs] = await Promise.all([
    get('command_officers?select=*&order=sort.asc'),
    get('command_findings?select=*&order=status.asc,last_seen.desc&limit=200'),
    get('command_actions?select=*&order=created_at.desc&limit=100'),
    get('command_watch?select=*&order=id.asc'),
    get('command_runs?select=*&order=at.desc&limit=5'),
  ]);
  return { officers, findings, actions, watch, runs };
}
export async function loadAll() {
  const [experts, tasks, decisions, reviews, ops] = await Promise.all([
    rest('command_experts?select=*&order=sort.asc,created_at.asc'),
    rest('command_tasks?select=*&order=created_at.desc&limit=500'),
    rest('command_decisions?select=*&order=created_at.desc&limit=200'),
    rest('command_reviews?select=*&order=created_at.desc&limit=20'),
    loadOps().catch(() => null),
  ]);
  return { experts: experts || [], tasks: tasks || [], decisions: decisions || [], reviews: reviews || [], ops };
}
// Run all automatic checks now (the server also does this by itself every 15 minutes). Returns { throttled: true } if one just ran.
export const runNow = () => rpc('command_run_now').then((r) => (Array.isArray(r) ? r[0] : r) || {});
// Approve or reject one waiting request. Resolves to 'done' | 'failed' | 'rejected'.
export const decideAction = (id, approve) => rpc('command_action_decide', { p_id: id, p_approve: !!approve }).then((r) => String(Array.isArray(r) ? Object.values(r[0] || {})[0] : r).replace(/"/g, ''));
export const snoozeFinding = (id, days) => rpc('command_finding_snooze', { p_id: id, p_days: days });
const one = (r) => (Array.isArray(r) ? r[0] : r);
export const createTask = (expert_id, title) => rest('command_tasks', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { expert_id, title } }).then(one);
export const patchTask = (id, patch) => rest('command_tasks?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: patch });
export const deleteTask = (id) => rest('command_tasks?id=eq.' + id, { method: 'DELETE' });
export const addDecision = (title, note) => rest('command_decisions', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { title, note: note || '' } });
export const deleteDecision = (id) => rest('command_decisions?id=eq.' + id, { method: 'DELETE' });
export const saveExpert = (id, f) => (id
  ? rest('command_experts?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: f })
  : rest('command_experts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { ...f, sort: 100 } }));
export const deleteExpert = (id) => rest('command_experts?id=eq.' + id, { method: 'DELETE' });
export const loadMessages = (expert_id) => rest('command_messages?expert_id=eq.' + expert_id + '&select=id,role,content,created_at&order=created_at.desc&limit=40').then((r) => (r || []).reverse());
export const clearMessages = (expert_id) => rest('command_messages?expert_id=eq.' + expert_id, { method: 'DELETE' });
export const reviewTask = (task_id) => ownerAi({ mode: 'review', task_id });
export const teamReview = () => ownerAi({ mode: 'team_review' });
