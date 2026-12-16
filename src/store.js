// FYNZA local data store (Phase 2).
// Everything is saved in THIS browser only (localStorage + IndexedDB for videos).
// In Phase 3 this file is replaced by the real Supabase backend with the same functions.
import { useSyncExternalStore } from 'react';
import * as cloud from './cloud.js';
import * as mfaApi from './supabase.js';
import { totpCode, getKey, saveKey, uidFromToken } from './totp.js';
import { rememberAccount, activateAccount, forgetAccount, detachSession, isOnline, cloudSignUp, cloudSignIn, cloudSignOut, usernameAvailable, validSession, fetchMyProfile, patchMyProfile, passwordProblems, mfaLoginVerify, mfaResend, verifyPhoneOtp, resendPhoneOtp, normalizePhone, looksLikePhone } from './supabase.js';

const KEY = 'fynza_v2';
const DAY = 86400000;
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const now = () => Date.now();

export async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fynza:' + text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const COLORS = ['#2563EB', '#7C3AED', '#0EA5E9', '#EA580C', '#16A34A', '#DB2777', '#0891B2', '#4F46E5'];

function empty() {
  return {
    v: 2, users: {}, me: null, posts: [], saved: {}, friends: [], requests: [], follows: [],
    stories: [], chats: [], groups: [], pages: [], notifs: [], visits: [], settings: {},
    blocks: [], reports: [], reels: [], demoOn: false,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) };
  } catch (e) { /* ignore */ }
  return empty();
}

let state = load();
let errorHandler = () => {};
export const setErrorHandler = (f) => { errorHandler = f; };
const listeners = new Set();
export let saveError = null;

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveError = null; }
  catch (e) { saveError = 'Browser storage is full. Use fewer images or delete old posts.'; }
}
function set(fn) {
  state = fn(state) || state;
  state = { ...state };
  persist();
  listeners.forEach((l) => l());
}
export function useStore() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}
export const getState = () => state;

// ---------- helpers ----------
export const colorFor = (id) => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const me = (s = state) => (s.me ? s.users[s.me] : null);
export const areFriends = (s, a, b) => s.friends.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export const isBlocked = (s, a, b) => s.blocks.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
export const requestBetween = (s, a, b) => s.requests.find((r) => (r.from === a && r.to === b) || (r.from === b && r.to === a));
export const mySettings = (s = state, id = state.me) => ({
  recordMyVisits: true, keepVisitors: true, autoDeleteDays: 0, profilePublic: true, whoCanMessage: 'everyone', whoCanRequest: 'everyone', whoCanComment: 'everyone',
  postAudience: 'public', showLastSeen: true, showReadReceipts: true, darkMode: false, mutedUsers: [], notifOff: [], ...(s.settings[id] || {}),
});

// Notification types the person turned off in Settings are hidden from the list and the unread badge.
export const NOTIF_GROUPS = { reactions: ['like'], comments: ['comment'], shares: ['share'], requests: ['friend_request'], visits: ['visit'] };
export const notifShown = (s, n) => { const off = mySettings(s).notifOff || []; return !off.some((g) => (NOTIF_GROUPS[g] || []).includes(n.type)); };
export const isMuted = (s, id) => (mySettings(s).mutedUsers || []).includes(id) || (mySettings(s).snoozed?.[id] || 0) > Date.now();
export const isSnoozed = (s, id) => (mySettings(s).snoozed?.[id] || 0) > Date.now();
export function snoozeUser(id, days) { const cur = { ...(mySettings().snoozed || {}) }; Object.keys(cur).forEach((k) => { if (cur[k] <= Date.now()) delete cur[k]; }); if (days) cur[id] = Date.now() + days * 86400000; else delete cur[id]; updateSettings({ snoozed: cur }); }
/** Quiet hours: { on, from: 'HH:MM', to: 'HH:MM' } in the phone's local time. Pauses the badge and browser alerts; nothing is deleted. */
export const inQuiet = (s = state) => { const q = mySettings(s).quietHours; if (!q?.on) return false; const m = new Date(); const now = m.getHours() * 60 + m.getMinutes(); const f = (x) => { const [h, mi] = String(x || '0:0').split(':'); return (+h || 0) * 60 + (+mi || 0); }; const a = f(q.from); const b = f(q.to); return a <= b ? now >= a && now < b : now >= a || now < b; };
export const isRestricted = (s, id) => (mySettings(s).restricted || []).includes(id);
export function toggleRestrict(id) { const cur = mySettings().restricted || []; updateSettings({ restricted: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }); }
export function toggleMute(id) { const cur = mySettings().mutedUsers || []; updateSettings({ mutedUsers: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }); }

export function timeAgo(t) {
  const d = Math.max(0, now() - t);
  const m = Math.floor(d / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' h ago';
  const dd = Math.floor(h / 24);
  if (dd < 30) return dd + ' d ago';
  return new Date(t).toLocaleDateString();
}
export const fullTime = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// ---------- auth ----------
export async function register({ name, username, email = '', phone = '', password, birthday = '', gender = '' }) {
  name = name.trim(); username = username.trim().replace(/^@/, '').toLowerCase(); email = email.trim().toLowerCase();
  const ph = phone.trim() ? normalizePhone(phone) : '';
  if (name.length < 2) return 'Name must be at least 2 characters.';
  if (!/^[a-z0-9_.]{3,20}$/.test(username)) return 'Username must be 3-20 characters; only a-z, 0-9, _ and . allowed.';
  if (phone.trim()) { if (!ph) return 'Enter your phone number with country code, e.g. +14155550123.'; }
  else if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a valid email.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return 'Please choose your date of birth.';
  { const [by, bm, bd] = birthday.split('-').map(Number), d = new Date(by, bm - 1, bd), n = new Date();
    if (d.getFullYear() !== by || d.getMonth() !== bm - 1 || d.getDate() !== bd || by < 1900 || d > n) return 'Enter a real date of birth.';
    let age = n.getFullYear() - by; if (n.getMonth() < bm - 1 || (n.getMonth() === bm - 1 && n.getDate() < bd)) age--;
    if (age < 13) return 'You must be at least 13 years old to join FYNZA.'; }
  if (!gender) return 'Please choose your gender (or "Prefer not to say").';
  const bad = passwordProblems(password); if (bad.length) return 'Password needs: ' + bad.join(', ');
  if (isOnline()) return cloudRegister({ name, username, email, phone: ph, password, birthday, gender });
  const users = Object.values(state.users);
  if (users.some((u) => u.username === username)) return 'This username is already taken.';
  if (ph ? users.some((u) => u.phone === ph) : users.some((u) => u.email === email)) return 'An account with this email or phone already exists.';
  const hash = await sha(password);
  const id = 'u_' + uid();
  set((s) => {
    s.users = { ...s.users, [id]: { id, name, username, email, phone: ph, hash, bio: '', avatar: '', cover: '', created: now() } };
    s.me = id;
    if (!s.demoOn && Object.values(s.users).filter((u) => !u.demo).length === 1) seedDemo(s, id);
  });
  return null;
}
export async function login(emailOrUser, password) {
  const key = emailOrUser.trim().toLowerCase().replace(/^@/, '');
  if (isOnline()) return cloudLogin(key, password);
  const ph = looksLikePhone(key) ? normalizePhone(key) : null;
  const u = Object.values(state.users).find((x) => !x.demo && !x.cloud && (x.email === key || x.username === key || (ph && x.phone === ph)));
  if (!u) return 'No account found for this email, phone or username.';
  if ((await sha(password)) !== u.hash) return 'Wrong password.';
  set((s) => { s.me = u.id; });
  return null;
}
export const logout = () => { cloudSignOut(); set((s) => { s.me = null; }); };
// Add another account: keep the current one saved on this phone, then show the login page.
export const addAccount = () => { detachSession(); set((s) => { s.me = null; }); };
export async function switchAccount(id) {
  try {
    activateAccount(id);
    const ses = await validSession();
    if (!ses) { forgetAccount(id); return 'This login has expired. Please log in to that account again.'; }
    const p = await fetchMyProfile();
    if (!p) return 'Profile not found.';
    adopt(p, ''); window.location.hash = '#/'; setTimeout(() => window.location.reload(), 50); return null;
  } catch (e) { return e.message; }
}

// ---------- online (Supabase) accounts ----------
function adopt(profile, email) {
  if (profile.banned) { cloudSignOut(); set((s) => { s.me = null; }); throw new Error('Your account has been suspended. Contact an admin.'); }
  rememberAccount(profile);
  set((s) => {
    const prev = s.users[profile.id] || {};
    s.users = { ...s.users, [profile.id]: cloud.toUser(profile, { email: email || prev.email }) };
    s.me = profile.id;
  });
  refreshAll();
}
let refreshing = null;
let feedLimit = 30;
const extraIds = new Set();
// Reload feed, authors, reactions, comments and saved posts from the online database
export function refreshFeed() {
  const meId = state.me;
  if (!meId || !state.users[meId]?.cloud) return Promise.resolve();
  if (refreshing) return refreshing.then(() => refreshFeed()); // a refresh started earlier may not contain the newest change
  refreshing = cloud.loadFeed(meId, feedLimit, [...extraIds]).then((d) => set((s) => {
    s.feedMore = d.more;
    const users = { ...s.users };
    d.users.forEach((p) => { users[p.id] = cloud.toUser(p, users[p.id]); });
    s.users = users;
    s.posts = [...d.posts, ...s.posts.filter((p) => !p.cloud)];
    s.saved = { ...s.saved, [meId]: d.saved };
  })).catch((e) => errorHandler('Could not load feed: ' + e.message)).finally(() => { refreshing = null; });
  return refreshing;
}
export const loadMoreFeed = () => { feedLimit += 30; return refreshFeed(); };
export const openPostOnline = (id) => { if (state.posts.some((p) => p.id === id) || !state.users[state.me]?.cloud) return Promise.resolve(); extraIds.add(id); return refreshFeed(); };
export async function ensureUsers(ids) {
  if (!state.users[state.me]?.cloud) return;
  const miss = [...new Set(ids)].filter((i) => i && !state.users[i]);
  if (!miss.length) return;
  try { const rows = await cloud.profilesByIds(miss); set((s) => { const u = { ...s.users }; rows.forEach((p) => { u[p.id] = cloud.toUser(p, u[p.id]); }); s.users = u; }); } catch (e) { /* ignore */ }
}
const pendingW = new Set();
const track = (p) => { pendingW.add(p); const d = () => pendingW.delete(p); p.then(d, d); return p; };
const snap = (s) => [s.friends, s.requests, s.follows, s.notifs, s.visits, s.blocks, s.settings];
let socialBusy = null;
export function refreshSocial() {
  const meId = state.me;
  if (!meId || !state.users[meId]?.cloud) return Promise.resolve();
  if (socialBusy) return socialBusy.then(() => refreshSocial());
  const before = snap(state);
  socialBusy = Promise.allSettled([...pendingW]).then(() => cloud.loadSocial(meId)).then((d) => {
    // if something changed locally while we were loading (or a write is still running), this server copy may be stale: ask again later
    if (pendingW.size || snap(state).some((x, i) => x !== before[i])) { stale = true; return; }
    applySocial(d, meId);
  }).catch((e) => errorHandler('Could not fetch updates: ' + e.message)).finally(() => { socialBusy = null; if (stale) { stale = false; setTimeout(refreshSocial, 400); } });
  return socialBusy;
}
let stale = false;
function applySocial(d, meId) {
  set((s) => {
    const users = { ...s.users }; d.profiles.forEach((p) => { users[p.id] = cloud.toUser(p, users[p.id]); }); s.users = users;
    const local = (id) => !users[id]?.cloud;               // entries between local-only demo users stay as they are
    const keep = (a, b) => local(a) && local(b);
    s.friends = [...s.friends.filter(([a, b]) => keep(a, b)), ...d.friends];
    s.requests = [...s.requests.filter((r) => keep(r.from, r.to)), ...d.requests];
    // follows of other cloud profiles that I loaded while browsing are kept
    s.follows = [...s.follows.filter(([a, b]) => keep(a, b) || (a !== meId && b !== meId)), ...d.follows.filter(([a, b], i, arr) => arr.findIndex(([x, y]) => x === a && y === b) === i)];
    s.notifs = [...s.notifs.filter((n) => n.to !== meId), ...d.notifs];
    s.visits = [...s.visits.filter((v) => v.profile !== meId), ...d.visits];
    s.blocks = [...s.blocks.filter(([a, b]) => keep(a, b)), ...d.blocks];
    s.settings = { ...s.settings, [meId]: { ...mySettings(s), ...d.settings } };
    if (s.users[meId]) s.users = { ...s.users, [meId]: { ...s.users[meId], role: d.self.role, banned: d.self.banned } };
  });
  if (d.self.banned) { cloudSignOut(); set((s) => { s.me = null; }); errorHandler('Your account has been suspended.'); }
}
export async function suggestPeopleOnline() {
  if (!state.users[state.me]?.cloud) return;
  try { const rows = await cloud.newestProfiles(state.me); set((s) => { const u = { ...s.users }; rows.forEach((p) => { u[p.id] = cloud.toUser(p, u[p.id]); }); s.users = u; }); } catch (e) { /* ignore */ }
}
let mediaBusy = null;
export function refreshMedia() {
  const meId = state.me;
  if (!meId || !state.users[meId]?.cloud) return Promise.resolve();
  if (mediaBusy) return mediaBusy.then(() => refreshMedia());
  mediaBusy = Promise.allSettled([...pendingW]).then(() => cloud.loadMedia()).then((d) => set((s) => {
    const users = { ...s.users }; d.profiles.forEach((p) => { users[p.id] = cloud.toUser(p, users[p.id]); }); s.users = users;
    s.stories = [...d.stories, ...s.stories.filter((x) => !x.cloud)];
    s.reels = [...d.reels, ...s.reels.filter((x) => !x.cloud)];
  })).catch((e) => errorHandler('Could not load stories/reels: ' + e.message)).finally(() => { mediaBusy = null; });
  return mediaBusy;
}
let chatBusy = null;
export function refreshChats() {
  const meId = state.me;
  if (!meId || !state.users[meId]?.cloud) return Promise.resolve();
  if (chatBusy) return chatBusy.then(() => refreshChats());
  chatBusy = Promise.allSettled([...pendingW]).then(() => cloud.loadChats(meId)).then((d) => set((s) => {
    const users = { ...s.users }; d.profiles.forEach((p) => { users[p.id] = cloud.toUser(p, users[p.id]); }); s.users = users;
    s.chats = [...d.chats, ...s.chats.filter((c) => !c.cloud)];
  })).catch((e) => errorHandler('Could not fetch messages: ' + e.message)).finally(() => { chatBusy = null; });
  return chatBusy;
}
let groupBusy = null;
export function refreshGroups() {
  const meId = state.me;
  if (!meId || !state.users[meId]?.cloud) return Promise.resolve();
  if (groupBusy) return groupBusy.then(() => refreshGroups());
  groupBusy = Promise.allSettled([...pendingW]).then(() => cloud.loadGroups()).then((d) => set((s) => {
    const users = { ...s.users }; d.profiles.forEach((p) => { users[p.id] = cloud.toUser(p, users[p.id]); }); s.users = users;
    s.groups = [...d.groups, ...s.groups.filter((g) => !g.cloud)];
    s.pages = [...d.pages, ...s.pages.filter((p) => !p.cloud)];
  })).catch((e) => errorHandler('Could not fetch groups/pages: ' + e.message)).finally(() => { groupBusy = null; });
  return groupBusy;
}
export const refreshAll = () => Promise.all([refreshFeed(), refreshSocial(), refreshMedia(), refreshChats(), refreshGroups()]);
const grpErr = (m) => (/only friends|you can only add friends/.test(m) ? 'You can only add your friends.' : /only the group owner/.test(m) ? 'Only the group owner/admin can add members.' : m);
export async function createGroupOnline(name, desc, privacy) { try { await cloud.makeGroup(state.me, name, desc, privacy); await refreshGroups(); return null; } catch (e) { return e.message; } }
export async function createPageOnline(name, kind, desc) { try { await cloud.makePage(state.me, name, kind, desc); await refreshGroups(); return null; } catch (e) { return e.message; } }
export async function addGroupMemberOnline(groupId, userId) { try { await cloud.addGroupMember(groupId, userId); await refreshGroups(); return null; } catch (e) { return grpErr(e.message); } }
const chatErr = (m) => (/only friends/.test(m) ? 'This user only accepts messages from friends.' : /blocked/.test(m) ? 'Cannot send message because of a block.' : /you can only add friends/.test(m) ? 'Only friends can be added to a group.' : m);
export async function openChatOnline(otherId) {
  try { const id = await cloud.startChat(otherId); await refreshChats(); return { id }; } catch (e) { return { error: chatErr(e.message) }; }
}
export async function createGroupChatOnline(title, memberIds) {
  try { const id = await cloud.makeGroupChat(title, memberIds); await refreshChats(); return { id }; } catch (e) { return { error: chatErr(e.message) }; }
}
export async function loadProfileExtras(id) {
  if (!state.users[state.me]?.cloud || !state.users[id]?.cloud) return;
  try {
    const f = await cloud.followersOf(id);
    // my own edge stays as the app already knows it (it may have just changed); only other people's follows are replaced
    set((s) => { s.follows = [...s.follows.filter(([a, b]) => b !== id || a === s.me), ...f.filter((x) => x.follower_id !== s.me).map((x) => [x.follower_id, x.following_id])]; });
  } catch (e) { /* ignore */ }
}
export async function fetchUserOnline(id) {
  if (!state.users[state.me]?.cloud || state.users[id]) return;
  try { const p = await cloud.loadProfile(id); if (p) set((s) => { s.users = { ...s.users, [id]: cloud.toUser(p) }; }); } catch (e) { /* ignore */ }
}
export async function searchPeopleOnline(term) {
  const rows = await cloud.searchProfiles(term);
  set((s) => { const u = { ...s.users }; rows.forEach((p) => { u[p.id] = cloud.toUser(p, u[p.id]); }); s.users = u; });
  return rows.map((p) => p.id);
}
export const sameWorld = (s, u) => !!u?.cloud === !!s.users[s.me]?.cloud;
export const isCloudMe = (s = state) => !!s.users[s.me]?.cloud;
let pendingPhone = null;
// Many people share a name, so names may repeat; only the @username must be unique. Suggest free ones.
async function takenMsg(u) {
  const base = u.slice(0, 15), r = () => Math.floor(10 + Math.random() * 990);
  const tries = [base + '.' + r(), base + '_' + r(), base + r(), 'the.' + base.slice(0, 12), base + '_official'].filter((x) => /^[a-z0-9_.]{3,20}$/.test(x));
  const free = [];
  for (const c of tries) { try { if (await usernameAvailable(c)) free.push(c); } catch {} if (free.length >= 3) break; }
  return 'This username is taken (names can repeat, but each @username is unique).' + (free.length ? ' Try: ' + free.map((x) => '@' + x).join(', ') : '');
}
async function cloudRegister({ name, username, email, phone, password, birthday, gender }) {
  try {
    if (!(await usernameAvailable(username))) return await takenMsg(username);
    const r = await cloudSignUp({ email, phone, password, name, username, birthday, gender });
    if (r.needsOtp) { pendingPhone = phone; return { otp: phone }; }
    if (r.needsConfirm) { pendingPhone = email; return { otp: email }; } // email code (needs the Confirm-signup email template to contain {{ .Token }})
    const p = await fetchMyProfile();
    if (!p) return 'Account created but profile not found. Check that schema.sql has been run.';
    adopt(p, email); return null;
  } catch (e) { return e.message; }
}
// Step 2 of phone sign-up / phone recovery: the SMS code the user types in
export async function confirmPhoneCode(code, phone = pendingPhone) {
  try { await verifyPhoneOtp(phone, code); pendingPhone = null; return finishCloudLogin(phone); } catch (e) { return e.message; }
}
export async function resendPhoneCode(phone = pendingPhone) { try { await resendPhoneOtp(phone); return null; } catch (e) { return e.message; } }
async function cloudLogin(key, password) {
  try {
    const r = await cloudSignIn(key, password);
    if (r?.mfa && r.mfa.type === 'totp') { // this phone holds the key: no typing needed
      const secret = getKey(uidFromToken(r.mfa.token));
      if (secret) { try { await mfaLoginVerify(r.mfa.factorId, r.mfa.token, await totpCode(secret)); return finishCloudLogin(key); } catch (e) { /* fall back to typing the code */ } }
    }
    if (r?.mfa) { pendingMfa = { ...r.mfa, email: key }; return { mfa: { type: r.mfa.type, phone: r.mfa.phone } }; }
    return finishCloudLogin(key);
  } catch (e) { return e.message; }
}
let pendingMfa = null;
// the new phone asks the logged-in phone to approve the login (no typing)
export async function startLoginApproval() {
  if (!pendingMfa) return null;
  try { const row = await mfaApi.createLoginRequest(pendingMfa.token); pendingMfa.reqId = row.id; return row.id; } catch (e) { return null; }
}
export async function waitLoginApproval() {
  if (!pendingMfa?.reqId) return 'none';
  try {
    const r = await mfaApi.readLoginRequest(pendingMfa.token, pendingMfa.reqId);
    if (!r) return 'none';
    if (r.status === 'denied') return 'denied';
    if (r.status === 'approved' && r.code) {
      await mfaLoginVerify(pendingMfa.factorId, pendingMfa.token, r.code);
      const k = pendingMfa.email; mfaApi.dropLoginRequest(pendingMfa.token, pendingMfa.reqId); pendingMfa = null; await finishCloudLogin(k); return 'done';
    }
    return 'wait';
  } catch (e) { return 'wait'; }
}
let asking = false;
export async function checkLoginAsk() {
  const meId = state.me; const u = state.users[meId];
  if (asking || !u?.cloud || !getKey(meId)) return;
  if (state.loginAsk && Date.now() - new Date(state.loginAsk.created_at).getTime() < 5 * 60000) return;
  asking = true;
  try { const [row] = await mfaApi.pendingLoginRequests(); if (row) set((s) => { s.loginAsk = row; }); } catch (e) { /* ignore */ } finally { asking = false; }
}
export async function answerLogin(ok) {
  const row = state.loginAsk; if (!row) return;
  set((s) => { s.loginAsk = null; });
  try { await mfaApi.answerLoginRequest(row.id, ok ? 'approved' : 'denied', ok ? await totpCode(getKey(state.me)) : null); return true; } catch (e) { errorHandler('Could not answer: ' + e.message); return false; }
}
export async function loginMfa(code) {
  if (!pendingMfa) return 'Please log in again.';
  try {
    let c = String(code).trim();
    const recovery = c.replace(/[\s-]/g, '').toUpperCase();
    if (recovery.length >= 16) { c = await totpCode(recovery); try { await mfaLoginVerify(pendingMfa.factorId, pendingMfa.token, c); saveKey(uidFromToken(pendingMfa.token), recovery); } catch (e2) { return 'That recovery key is not correct.'; } const k0 = pendingMfa.email; pendingMfa = null; return finishCloudLogin(k0); }
    await mfaLoginVerify(pendingMfa.factorId, pendingMfa.token, c); const k = pendingMfa.email; pendingMfa = null; return finishCloudLogin(k); }
  catch (e) { return /expired|invalid|incorrect/i.test(e.message) ? 'Wrong or expired code. Try again.' : e.message; }
}
export const cancelMfa = () => { pendingMfa = null; };
export async function resendMfaCode() {
  if (!pendingMfa) return 'Please log in again.';
  try { await mfaResend(pendingMfa.factorId, pendingMfa.token); return null; } catch (e) { return e.message; }
}
async function finishCloudLogin(key) {
  try {
    const p = await fetchMyProfile();
    if (!p) return 'Logged in but profile not found. Check that schema.sql has been run.';
    adopt(p, key); return null;
  } catch (e) { return e.message; }
}
// Called once when the app starts: refresh the online session and profile
export async function initCloud() {
  const u = state.me && state.users[state.me];
  if (!isOnline() || !u?.cloud) return;
  const ses = await validSession();
  if (!ses) { set((s) => { s.me = null; }); return; }
  try { const p = await fetchMyProfile(); if (p) adopt(p, u.email); } catch (e) { /* offline: keep local copy */ }
  if (!pollTimer) pollTimer = setInterval(() => { if (!document.hidden && state.me && state.users[state.me]?.cloud) refreshAll(); }, 15000);
  if (!reactTimer) reactTimer = setInterval(() => { if (!document.hidden) { refreshReactions(); checkLoginAsk(); } }, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshAll(); refreshReactions(); } });
}
let pollTimer = null, reactTimer = null;

// ---------- demo data ----------
const DEMO = [
  ['Ayesha Akter', 'ayesha', 'Nature lover. Photography & travel.'],
  ['Tanvir Rahman', 'tanvir', 'Dream Big • Work Hard • Be Happy'],
  ['Sadia Islam', 'sadia', 'Coffee, books and good vibes.'],
  ['Rakib Hasan', 'rakib', 'Learning to code, one day at a time.'],
  ['Nusrat Jahan', 'nusrat', 'Designer. Sunsets are my thing.'],
];
function seedDemo(s, meId) {
  s.demoOn = true;
  const ids = DEMO.map(([name, username, bio]) => {
    const id = 'd_' + username;
    s.users[id] = { id, name, username, email: username + '@demo.fynza', hash: '', bio, avatar: '', cover: '', created: now() - 30 * DAY, demo: true };
    return id;
  });
  const [a, t, sa, r, n] = ids;
  s.posts.push(
    { id: uid(), author: a, text: 'Good vibes only! 😎', img: '', time: now() - 2 * 3600000, aud: 'public', reactions: { [t]: 'like', [sa]: 'love' }, comments: [{ id: uid(), author: t, text: 'Looks amazing!', time: now() - 3600000, replies: [] }] },
    { id: uid(), author: r, text: 'First week of learning to code is done. Small steps count.', img: '', time: now() - 5 * 3600000, aud: 'public', reactions: { [a]: 'like' }, comments: [] },
    { id: uid(), author: n, text: 'Sunset by the river. Sharing the calm with all of you.', img: '', scene: 'sunset', time: now() - 9 * 3600000, aud: 'public', reactions: {}, comments: [] },
  );
  s.requests.push({ from: t, to: meId, time: now() - 5 * 60000 }, { from: sa, to: meId, time: now() - 2 * 3600000 });
  s.notifs.push(
    { id: uid(), to: meId, type: 'friend_request', from: t, time: now() - 5 * 60000, read: false },
    { id: uid(), to: meId, type: 'friend_request', from: sa, time: now() - 2 * 3600000, read: false },
    { id: uid(), to: meId, type: 'system', from: '', text: 'Welcome to FYNZA! This is demo data - you can delete it from Settings.', time: now() - 60000, read: false },
  );
  s.groups.push(
    { id: uid(), name: 'Fynza Community', desc: 'Welcome to the FYNZA community.', privacy: 'public', members: [a, t, sa, r, n], owner: a, demo: true },
    { id: uid(), name: 'Tech Lovers BD', desc: 'Everything about technology.', privacy: 'public', members: [r, t], owner: r, demo: true },
    { id: uid(), name: 'Nature Lovers', desc: 'Photos and trips in nature.', privacy: 'private', members: [a, n], owner: n, demo: true },
  );
  s.pages.push({ id: uid(), name: 'Fynza News', kind: 'Business', desc: 'Product news and updates.', owner: a, followers: [t, sa], demo: true });
  s.chats.push({ id: uid(), members: [meId, a], group: false, title: '', msgs: [{ id: uid(), from: a, text: 'Hi! Welcome to FYNZA 👋', time: now() - 600000 }] });
  [a, t, sa].forEach((v, i) => s.visits.push({ id: uid(), profile: meId, visitor: v, time: now() - (i + 1) * 7 * 3600000 }));
}
export function clearDemo() {
  set((s) => {
    const demoIds = Object.values(s.users).filter((u) => u.demo).map((u) => u.id);
    const isD = (id) => demoIds.includes(id);
    demoIds.forEach((id) => delete s.users[id]);
    s.posts = s.posts.filter((p) => !isD(p.author)).map((p) => ({ ...p, comments: p.comments.filter((c) => !isD(c.author)) }));
    s.requests = s.requests.filter((r) => !isD(r.from) && !isD(r.to));
    s.friends = s.friends.filter(([x, y]) => !isD(x) && !isD(y));
    s.follows = s.follows.filter(([x, y]) => !isD(x) && !isD(y));
    s.notifs = s.notifs.filter((x) => !isD(x.from));
    s.visits = s.visits.filter((v) => !isD(v.visitor));
    s.stories = s.stories.filter((x) => !isD(x.author));
    s.chats = s.chats.filter((c) => !c.members.some(isD));
    s.groups = s.groups.filter((g) => !g.demo).map((g) => ({ ...g, members: g.members.filter((m) => !isD(m)) }));
    s.pages = s.pages.filter((p) => !p.demo);
    s.demoOn = false;
  });
}

// ---------- profile ----------
export async function updateProfile(patch) {
  if (!state.users[state.me]?.cloud) {
    set((s) => { s.users = { ...s.users, [s.me]: { ...s.users[s.me], ...patch } }; });
    return null;
  }
  try {
    let { avatar, cover } = patch;
    if (avatar && avatar.startsWith('data:')) avatar = await cloud.uploadProfileImage(state.me, 'avatar', avatar);
    if (cover && cover.startsWith('data:')) cover = await cloud.uploadProfileImage(state.me, 'cover', cover);
    const row = await cloud.patchProfile(state.me, { name: patch.name, bio: patch.bio, avatar_url: avatar || '', cover_url: cover || '' });
    set((s) => { s.users = { ...s.users, [s.me]: cloud.toUser(row, s.users[s.me]) }; });
    return null;
  } catch (e) { return e.message; }
}
export function updateSettings(patch) {
  set((s) => { s.settings = { ...s.settings, [s.me]: { ...mySettings(s), ...patch } }; });
  if (state.users[state.me]?.cloud) track(cloud.saveSettings(state.me, patch, mySettings())).catch((e) => { errorHandler('Could not save setting: ' + e.message); refreshSocial(); });
}

// ---------- profile visitors ----------
export function recordVisit(profileId) {
  const s0 = state;
  if (!s0.me || s0.me === profileId) return;
  if (!mySettings(s0).recordMyVisits) return;            // I browse privately
  if (!mySettings(s0, profileId).keepVisitors) return;   // owner turned visitor log off
  if (isBlocked(s0, s0.me, profileId)) return;
  if (s0.users[profileId]?.cloud) { cloud.visit(profileId).catch(() => {}); return; } // server applies both people's privacy rules
  const last = s0.visits.find((v) => v.profile === profileId && v.visitor === s0.me && now() - v.time < 30 * 60000);
  if (last) return; // one entry per 30 minutes
  set((s) => {
    s.visits = [{ id: uid(), profile: profileId, visitor: s.me, time: now() }, ...s.visits].slice(0, 2000);
    s.notifs = [{ id: uid(), to: profileId, type: 'visit', from: s.me, time: now(), read: false }, ...s.notifs];
  });
}
export function visitsOfMe(s = state) {
  const st = mySettings(s);
  const cutoff = st.autoDeleteDays ? now() - st.autoDeleteDays * DAY : 0;
  return s.visits.filter((v) => v.profile === s.me && v.time >= cutoff && s.users[v.visitor]);
}
export const removeVisit = (id) => {
  set((s) => { s.visits = s.visits.filter((v) => v.id !== id); });
  if (state.users[state.me]?.cloud) track(cloud.deleteVisit(id)).catch((e) => { errorHandler('Could not delete: ' + e.message); refreshSocial(); });
};
export const clearVisits = () => {
  set((s) => { s.visits = s.visits.filter((v) => v.profile !== s.me); });
  if (state.users[state.me]?.cloud) track(cloud.clearVisitsOnline(state.me)).catch((e) => { errorHandler('Could not delete: ' + e.message); refreshSocial(); });
};

// ---------- friends / follow / block ----------
const fail = (msg) => (e) => { errorHandler(msg + e.message); refreshSocial(); };
export function sendRequest(to) {
  if (state.users[to]?.cloud) {
    set((s) => { if (!requestBetween(s, s.me, to) && !areFriends(s, s.me, to)) s.requests = [...s.requests, { from: s.me, to, time: now() }]; });
    return track(cloud.requestFriend(state.me, to)).catch(fail('Request failed: '));
  }
  set((s) => {
    if (requestBetween(s, s.me, to) || areFriends(s, s.me, to)) return;
    s.requests = [...s.requests, { from: s.me, to, time: now() }];
    s.notifs = [{ id: uid(), to, type: 'friend_request', from: s.me, time: now(), read: false }, ...s.notifs];
  });
}
export function acceptRequest(from) {
  if (state.users[from]?.cloud) {
    set((s) => {
      s.requests = s.requests.filter((r) => !(r.from === from && r.to === s.me));
      if (!areFriends(s, from, s.me)) s.friends = [...s.friends, [from, s.me]];
      s.notifs = s.notifs.filter((n) => !(n.type === 'friend_request' && n.from === from));
    });
    return track(cloud.acceptFriend(state.me, from)).catch(fail('Could not confirm: '));
  }
  set((s) => {
    s.requests = s.requests.filter((r) => !(r.from === from && r.to === s.me));
    if (!areFriends(s, from, s.me)) s.friends = [...s.friends, [from, s.me]];
    s.notifs = s.notifs.filter((n) => !(n.type === 'friend_request' && n.from === from && n.to === s.me));
  });
}
export function declineRequest(from) {
  if (state.users[from]?.cloud) {
    set((s) => { s.requests = s.requests.filter((r) => !((r.from === from && r.to === s.me) || (r.from === s.me && r.to === from))); s.notifs = s.notifs.filter((n) => !(n.type === 'friend_request' && n.from === from)); });
    return track(cloud.removeFriendship(state.me, from)).catch(fail('Could not cancel: '));
  }
  set((s) => {
    s.requests = s.requests.filter((r) => !((r.from === from && r.to === s.me) || (r.from === s.me && r.to === from)));
    s.notifs = s.notifs.filter((n) => !(n.type === 'friend_request' && n.from === from && n.to === s.me));
  });
}
export const unfriend = (id) => {
  if (state.users[id]?.cloud) track(cloud.removeFriendship(state.me, id)).catch(fail('Could not unfriend: '));
  localUnfriend(id);
};
const localUnfriend = (id) => set((s) => { s.friends = s.friends.filter(([x, y]) => !((x === id && y === s.me) || (y === id && x === s.me))); });
export const toggleFollow = (id) => {
  const on = !state.follows.some(([a, b]) => a === state.me && b === id);
  if (state.users[id]?.cloud) track(cloud.followOnline(state.me, id, on)).catch(fail('Could not follow: '));
  localFollow(id);
};
const localFollow = (id) => set((s) => {
  const has = s.follows.some(([a, b]) => a === s.me && b === id);
  s.follows = has ? s.follows.filter(([a, b]) => !(a === s.me && b === id)) : [...s.follows, [s.me, id]];
});
export const blockUser = (id) => {
  if (state.users[id]?.cloud) cloud.addBlockOnline(state.me, id).catch((e) => { errorHandler('Could not save block: ' + e.message); });
  localBlock(id);
};
const localBlock = (id) => set((s) => {
  if (!isBlocked(s, s.me, id)) s.blocks = [...s.blocks, [s.me, id]];
  s.friends = s.friends.filter(([x, y]) => !((x === id && y === s.me) || (y === id && x === s.me)));
  s.requests = s.requests.filter((r) => !((r.from === id && r.to === s.me) || (r.from === s.me && r.to === id)));
});
export const unblockUser = (id) => {
  if (state.users[id]?.cloud) cloud.removeBlockOnline(state.me, id).catch((e) => errorHandler('Could not save unblock: ' + e.message));
  set((s) => { s.blocks = s.blocks.filter(([a, b]) => !(a === s.me && b === id)); });
};
export const report = async (kind, target, reason) => {
  if (state.users[state.me]?.cloud) { try { await cloud.sendReport(state.me, kind, target, reason); return true; } catch (e) { errorHandler('Could not send report: ' + e.message); return false; } }
  localReport(kind, target, reason); return true;
};
const localReport = (kind, target, reason) => set((s) => { s.reports = [...s.reports, { id: uid(), by: s.me, kind, target, reason, time: now() }]; });

// ---------- posts ----------
export function addPost({ text, img, videoKey, aud, groupId, pageId }) {
  set((s) => { s.posts = [{ id: uid(), author: s.me, text, img: img || '', videoKey: videoKey || '', aud: aud || mySettings(s).postAudience, time: now(), reactions: {}, comments: [], groupId, pageId }, ...s.posts]; });
}
export async function addPostOnline(args) {
  try { await cloud.createPost(state.me, args); await refreshFeed(); return null; } catch (e) { return e.message; }
}
export const deletePost = (id) => {
  const p = state.posts.find((x) => x.id === id);
  set((s) => { s.posts = s.posts.filter((x) => x.id !== id || x.author !== s.me); });
  if (p?.cloud && p.author === state.me) cloud.deletePostOnline(p).catch((e) => { errorHandler('Could not delete: ' + e.message); refreshFeed(); });
};
let reactWrites = 0;
export async function refreshReactions() {
  const meId = state.me;
  if (!meId || !state.users[meId]?.cloud || reactWrites) return;
  const ids = state.posts.filter((p) => p.cloud).map((p) => p.id);
  if (!ids.length) return;
  try {
    const rx = await cloud.reactionsFor(ids);
    if (reactWrites) return;
    set((s) => { s.posts = s.posts.map((p) => (rx[p.id] && JSON.stringify(rx[p.id]) !== JSON.stringify(p.reactions) ? { ...p, reactions: rx[p.id] } : p)); });
  } catch (e) { /* try again next time */ }
}
export function react(postId, type) {
  set((s) => {
    s.posts = s.posts.map((p) => {
      if (p.id !== postId) return p;
      const r = { ...p.reactions };
      if (!type || r[s.me] === type) delete r[s.me]; else r[s.me] = type;
      if (type && p.author !== s.me && r[s.me] && !p.cloud) s.notifs = [{ id: uid(), to: p.author, type: 'like', from: s.me, postId, time: now(), read: false }, ...s.notifs];
      return { ...p, reactions: r };
    });
  });
  const p = state.posts.find((x) => x.id === postId);
  if (p?.cloud) { reactWrites++; cloud.setReaction(state.me, postId, p.reactions[state.me] || null).then(() => setTimeout(refreshReactions, 300)).catch((e) => { errorHandler('Could not save reaction: ' + e.message); refreshFeed(); }).finally(() => { reactWrites--; }); }
}
export function addComment(postId, text, parentId) {
  if (state.posts.find((p) => p.id === postId)?.cloud) {
    return cloud.createComment(state.me, postId, text, parentId).then(() => refreshFeed()).catch((e) => errorHandler('Could not post comment: ' + e.message));
  }
  set((s) => {
    s.posts = s.posts.map((p) => {
      if (p.id !== postId) return p;
      const c = { id: uid(), author: s.me, text, time: now(), replies: [] };
      if (p.author !== s.me) s.notifs = [{ id: uid(), to: p.author, type: 'comment', from: s.me, postId, time: now(), read: false }, ...s.notifs];
      if (!parentId) return { ...p, comments: [...p.comments, c] };
      return { ...p, comments: p.comments.map((x) => (x.id === parentId ? { ...x, replies: [...x.replies, c] } : x)) };
    });
  });
}
export function deleteComment(postId, cid) {
  const p = state.posts.find((x) => x.id === postId);
  set((s) => { s.posts = s.posts.map((x) => (x.id !== postId ? x : { ...x, comments: x.comments.filter((c) => c.id !== cid || c.author !== s.me).map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== cid || r.author !== s.me) })) })); });
  if (p?.cloud) cloud.deleteCommentOnline(cid).then(() => refreshFeed()).catch((e) => { errorHandler('Could not delete comment: ' + e.message); refreshFeed(); });
}
export function toggleCommentLike(postId, cid) {
  const p = state.posts.find((x) => x.id === postId);
  const meId = state.me;
  let on = false;
  const flip = (c) => { if (c.id !== cid) return c; const l = c.likes || []; on = !l.includes(meId); return { ...c, likes: on ? [...l, meId] : l.filter((x) => x !== meId) }; };
  set((s) => { s.posts = s.posts.map((x) => (x.id !== postId ? x : { ...x, comments: x.comments.map((c) => ({ ...flip(c), replies: c.replies.map(flip) })) })); });
  if (p?.cloud) cloud.setCommentLike(meId, cid, on).catch((e) => { errorHandler('Could not save like: ' + e.message); refreshFeed(); });
}
export async function publishNow(postId) {
  try { await cloud.publishPostNow(postId); await refreshFeed(); return null; } catch (e) { return e.message; }
}
export async function lockProfile(lock) {
  if (!state.users[state.me]?.cloud) { updateSettings({ profilePublic: !lock }); return null; }
  try {
    await cloud.setProfileLock(lock);
    set((s) => { s.settings = { ...s.settings, [s.me]: { ...mySettings(s), profilePublic: !lock } }; });
    refreshSocial(); return null;
  } catch (e) { return e.message; }
}
export function sharePost(postId, text) {
  if (state.posts.find((p) => p.id === postId)?.cloud) {
    return cloud.createPost(state.me, { text: text || '', sharedId: postId, aud: mySettings(state).postAudience }).then(() => refreshFeed()).catch((e) => errorHandler('Could not share: ' + e.message));
  }
  set((s) => {
    const o = s.posts.find((p) => p.id === postId);
    if (!o) return;
    s.posts = [{ id: uid(), author: s.me, text: text || '', img: '', time: now(), aud: mySettings(s).postAudience, reactions: {}, comments: [], shareOf: postId }, ...s.posts];
    if (o.author !== s.me) s.notifs = [{ id: uid(), to: o.author, type: 'share', from: s.me, postId, time: now(), read: false }, ...s.notifs];
  });
}
export const toggleSave = (postId) => {
  set((s) => {
    const cur = s.saved[s.me] || [];
    s.saved = { ...s.saved, [s.me]: cur.includes(postId) ? cur.filter((x) => x !== postId) : [...cur, postId] };
  });
  if (state.posts.find((p) => p.id === postId)?.cloud) {
    cloud.setSaved(state.me, postId, (state.saved[state.me] || []).includes(postId)).catch((e) => { errorHandler('Could not save: ' + e.message); refreshFeed(); });
  }
};

// ---------- stories ----------
export async function addStoryOnline(a) { try { await cloud.createStory(state.me, { text: a.text, imgDataUrl: a.img, videoFile: a.videoFile, bg: a.bg, poll: a.poll, question: a.question, audience: a.audience, audioFile: a.audioFile, musicTitle: a.musicTitle, musicExt: a.musicExt }); await refreshMedia(); return null; } catch (e) { return e.message; } }
export const deleteStory = (id) => {
  const st = state.stories.find((x) => x.id === id);
  set((s) => { s.stories = s.stories.filter((x) => x.id !== id || x.author !== s.me); });
  if (st?.cloud && st.author === state.me) track(cloud.deleteStoryOnline(st)).catch((e) => { errorHandler('Could not delete: ' + e.message); refreshMedia(); });
};
export const addStory = ({ text, img, bg }) => set((s) => { s.stories = [{ id: uid(), author: s.me, text, img, bg, time: now() }, ...s.stories]; });
export const liveStories = (s = state) => s.stories.filter((x) => now() - x.time < DAY);

// ---------- reels ----------
export async function addReelOnline(file, caption) { try { await cloud.createReel(state.me, file, caption); await refreshMedia(); return null; } catch (e) { return e.message; } }
export const deleteReel = (id) => {
  const r = state.reels.find((x) => x.id === id);
  set((s) => { s.reels = s.reels.filter((x) => x.id !== id || x.author !== s.me); });
  if (r?.cloud && r.author === state.me) cloud.deleteReelOnline(r).catch((e) => { errorHandler('Could not delete: ' + e.message); refreshMedia(); });
};
export const addReel = (videoKey, caption) => set((s) => { s.reels = [{ id: uid(), author: s.me, videoKey, caption, time: now(), likes: [], reactions: {}, comments: [], shares: 0 }, ...s.reels]; });
export const reactReel = (id, type) => {
  const r = state.reels.find((x) => x.id === id); if (!r) return;
  const next = r.reactions?.[state.me] === type ? null : type; // tapping the same reaction again removes it
  set((s) => { s.reels = s.reels.map((x) => { if (x.id !== id) return x; const rx = { ...(x.reactions || {}) }; if (next) rx[s.me] = next; else delete rx[s.me]; return { ...x, reactions: rx, likes: Object.keys(rx) }; }); });
  if (r.cloud) track(cloud.setReelReaction(state.me, id, next)).catch((e) => { errorHandler('Could not react: ' + e.message); refreshMedia(); });
};
export const toggleReelLike = (id) => reactReel(id, 'love');
export function addReelComment(id, text, parentId) {
  const r = state.reels.find((x) => x.id === id); if (!r || !text.trim()) return;
  if (r.cloud) return track(cloud.createReelComment(state.me, id, text.trim(), parentId)).then(() => refreshMedia()).catch((e) => errorHandler('Could not comment: ' + e.message));
  set((s) => { s.reels = s.reels.map((x) => { if (x.id !== id) return x; const c = { id: uid(), author: s.me, text: text.trim(), time: now(), replies: [] }; const list = [...(x.comments || [])];
    if (parentId) return { ...x, comments: list.map((k) => (k.id === parentId ? { ...k, replies: [...k.replies, c] } : k)) }; return { ...x, comments: [...list, c] }; }); });
}
export function deleteReelComment(id, cid) {
  const r = state.reels.find((x) => x.id === id); if (!r) return;
  set((s) => { s.reels = s.reels.map((x) => (x.id !== id ? x : { ...x, comments: (x.comments || []).filter((c) => c.id !== cid).map((c) => ({ ...c, replies: c.replies.filter((k) => k.id !== cid) })) })); });
  if (r.cloud) cloud.deleteReelCommentOnline(cid).catch((e) => { errorHandler('Could not delete: ' + e.message); refreshMedia(); });
}
export function countReelShare(id) {
  const r = state.reels.find((x) => x.id === id); if (!r) return;
  set((s) => { s.reels = s.reels.map((x) => (x.id === id ? { ...x, shares: (x.shares || 0) + 1 } : x)); });
  if (r.cloud) cloud.recordReelShare(state.me, id).catch(() => {});
}

// ---------- chat ----------
export function openChat(otherId) {
  const ex = state.chats.find((c) => !c.group && c.members.includes(state.me) && c.members.includes(otherId));
  if (ex) return ex.id;
  const id = uid();
  set((s) => { s.chats = [{ id, members: [s.me, otherId], group: false, title: '', msgs: [] }, ...s.chats]; });
  return id;
}
export function createGroupChat(title, memberIds) {
  const id = uid();
  set((s) => { s.chats = [{ id, members: [s.me, ...memberIds], group: true, title, msgs: [] }, ...s.chats]; });
  return id;
}
export function sendMessage(chatId, text, img) {
  const c = state.chats.find((x) => x.id === chatId);
  if (!c?.cloud) return localSend(chatId, text, img);
  return sendRich(chatId, { text, kind: img ? 'image' : 'text', dataUrl: img });
}
const patchChat = (chatId, fn) => set((s) => { s.chats = s.chats.map((x) => (x.id !== chatId ? x : fn(x))); });
const patchMsg = (chatId, mid, fn) => patchChat(chatId, (x) => ({ ...x, msgs: x.msgs.map((m) => (m.id !== mid ? m : fn(m))) }));
// o: { text, kind, dataUrl | blob, fileName, duration, replyTo }
export function sendRich(chatId, o) {
  const tmp = 'tmp' + uid();
  const local = o.blob ? URL.createObjectURL(o.blob) : (o.dataUrl || '');
  const kind = o.kind || 'text';
  patchChat(chatId, (x) => ({ ...x, msgs: [...x.msgs, { id: tmp, from: state.me, text: o.text || '', kind, url: local, img: kind === 'image' ? local : '', fileName: o.fileName || '', duration: o.duration || 0, reply: o.replyTo || '', rx: {}, time: now(), sending: true }] }));
  return track(cloud.sendChatMessage(state.me, chatId, o)).catch((e) => {
    errorHandler('Could not send message: ' + chatErr(e.message));
    patchChat(chatId, (x) => ({ ...x, msgs: x.msgs.filter((m) => m.id !== tmp) }));
  }).finally(() => refreshChats());
}
export function reactToMessage(chatId, mid, emoji) {
  const mine = state.me; const cur = state.chats.find((c) => c.id === chatId)?.msgs.find((m) => m.id === mid)?.rx?.[mine];
  const next = cur === emoji ? '' : emoji;
  patchMsg(chatId, mid, (m) => { const rx = { ...m.rx }; if (next) rx[mine] = next; else delete rx[mine]; return { ...m, rx }; });
  return track(cloud.reactMessage(mine, mid, next)).catch((e) => { errorHandler('Could not react: ' + chatErr(e.message)); refreshChats(); });
}
export function editMessageOnline(chatId, mid, text) {
  patchMsg(chatId, mid, (m) => ({ ...m, text, edited: true }));
  return track(cloud.editMessage(mid, text)).catch((e) => { errorHandler('Could not edit: ' + chatErr(e.message)); refreshChats(); });
}
export function deleteMessageOnline(chatId, mid) {
  patchMsg(chatId, mid, (m) => ({ ...m, deleted: true, text: '', url: '', img: '', rx: {} }));
  return track(cloud.deleteMessage(mid)).catch((e) => { errorHandler('Could not delete: ' + chatErr(e.message)); refreshChats(); });
}
export function markChatRead(chatId) {
  const c = state.chats.find((x) => x.id === chatId);
  if (!c?.cloud) return Promise.resolve();
  return cloud.markChatRead(chatId).catch(() => {});
}
export async function leaveChatOnline(chatId) {
  try { await cloud.leaveChat(chatId); set((s) => { s.chats = s.chats.filter((c) => c.id !== chatId); }); return null; } catch (e) { return e.message; }
}
const localSend = (chatId, text, img) => set((s) => {
  s.chats = s.chats.map((c) => (c.id !== chatId ? c : { ...c, msgs: [...c.msgs, { id: uid(), from: s.me, text, img: img || '', time: now() }] }));
});

// ---------- groups & pages ----------
export const createGroup = (name, desc, privacy) => set((s) => { s.groups = [{ id: uid(), name, desc, privacy, members: [s.me], owner: s.me }, ...s.groups]; });
export const toggleGroup = (id) => {
  const g = state.groups.find((x) => x.id === id);
  if (g?.cloud) {
    const joined = g.members.includes(state.me);
    if (joined && g.owner === state.me) { errorHandler('The owner cannot leave the group.'); return; }
    return track(joined ? cloud.leaveGroupOnline(state.me, id) : cloud.joinGroupOnline(state.me, id)).then(() => refreshGroups()).catch((e) => { errorHandler('Failed: ' + e.message); refreshGroups(); });
  }
  localToggleGroup(id);
};
const localToggleGroup = (id) => set((s) => {
  s.groups = s.groups.map((g) => (g.id !== id ? g : { ...g, members: g.members.includes(s.me) ? g.members.filter((m) => m !== s.me) : [...g.members, s.me] }));
});
export const createPage = (name, kind, desc) => set((s) => { s.pages = [{ id: uid(), name, kind, desc, owner: s.me, followers: [s.me] }, ...s.pages]; });
export const togglePage = (id) => {
  const p = state.pages.find((x) => x.id === id);
  if (p?.cloud) {
    const on = !p.followers.includes(state.me);
    set((s) => { s.pages = s.pages.map((x) => (x.id !== id ? x : { ...x, followers: on ? [...x.followers, s.me] : x.followers.filter((u) => u !== s.me) })); });
    return track(cloud.followPageOnline(state.me, id, on)).catch((e) => { errorHandler('Could not follow: ' + e.message); refreshGroups(); });
  }
  localTogglePage(id);
};
const localTogglePage = (id) => set((s) => {
  s.pages = s.pages.map((p) => (p.id !== id ? p : { ...p, followers: p.followers.includes(s.me) ? p.followers.filter((m) => m !== s.me) : [...p.followers, s.me] }));
});

// ---------- notifications ----------
export const deleteNotif = (id) => {
  set((s) => { s.notifs = s.notifs.filter((n) => n.id !== id); });
  if (state.users[state.me]?.cloud) track(cloud.deleteNotif(id)).catch(() => {});
};
export const clearNotifs = () => {
  const meId = state.me;
  set((s) => { s.notifs = s.notifs.filter((n) => n.to !== meId); });
  if (state.users[meId]?.cloud) track(cloud.clearNotifs(meId)).catch(() => {});
};
export const markNotifsRead = () => {
  const had = state.notifs.some((n) => n.to === state.me && !n.read);
  set((s) => { s.notifs = s.notifs.map((n) => (n.to === s.me ? { ...n, read: true } : n)); });
  if (had && state.users[state.me]?.cloud) track(cloud.markRead(state.me)).catch(() => {});
};

// ---------- media (images + videos) ----------
export function compressImage(file, max = 1000, q = 0.78) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', q));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('fynza_media', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('v');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function saveVideo(file) {
  const db = await idb(); const key = 'vid_' + uid();
  await new Promise((res, rej) => { const t = db.transaction('v', 'readwrite'); t.objectStore('v').put(file, key); t.oncomplete = res; t.onerror = () => rej(t.error); });
  return key;
}
export async function getVideoUrl(key) {
  const db = await idb();
  const blob = await new Promise((res, rej) => { const q = db.transaction('v').objectStore('v').get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  return blob ? URL.createObjectURL(blob) : '';
}

// ---------- hidden words / not interested (synced through user_settings.prefs) ----------
export const hiddenWordsOf = (s = state) => (mySettings(s).hiddenWords || []).map((w) => String(w).toLowerCase().trim()).filter(Boolean);
export const hitsHidden = (words, text) => { if (!words || !words.length || !text) return false; const t = String(text).toLowerCase(); return words.some((w) => t.includes(w)); };
export function setHiddenWords(list) { updateSettings({ hiddenWords: [...new Set(list.map((w) => String(w).trim().slice(0, 40)).filter(Boolean))].slice(0, 60) }); }
export function hidePostForMe(id) { const cur = mySettings().notInterested || []; updateSettings({ notInterested: [id, ...cur.filter((x) => x !== id)].slice(0, 300) }); }

// ---------- trending hashtags (from posts you can see, last 7 days) ----------
export function trendingTags(s = state, limit = 8) {
  const since = Date.now() - 7 * 86400000; const m = new Map();
  s.posts.forEach((p) => { if (p.time < since || p.groupId || !p.text) return; new Set((p.text.match(/#[\p{L}\p{N}_]{2,30}/gu) || []).map((t) => t.toLowerCase())).forEach((t) => m.set(t, (m.get(t) || 0) + 1)); });
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([tag, n]) => ({ tag, n }));
}
