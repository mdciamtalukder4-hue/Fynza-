// Counts one real view per person per post (when the post is on screen for ~1 second).
import { rest } from './supabase.js';
const done = new Set();
let queue = [];
let timer = null;
function flush() {
  timer = null;
  const rows = queue; queue = [];
  if (!rows.length) return;
  rest('post_views?on_conflict=post_id,viewer_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: rows }).catch(() => {});
}
export function trackView(post, meId) {
  if (!post || !post.cloud || !meId || post.author === meId || done.has(post.id)) return;
  done.add(post.id);
  queue.push({ post_id: post.id, author_id: post.author });
  if (!timer) timer = setTimeout(flush, 3000);
}
export async function viewStats(days = 30) {
  const since = new Date(Date.now() - days * 2 * 86400000).toISOString();
  const rows = await rest('post_views?select=post_id,created_at&created_at=gte.' + since + '&order=created_at.desc&limit=5000');
  return Array.isArray(rows) ? rows.map((r) => ({ id: r.post_id, t: new Date(r.created_at).getTime() })) : [];
}

const doneR = new Set();
export function trackReelView(reel, meId) {
  if (!reel || !reel.cloud || !meId || reel.author === meId || doneR.has(reel.id)) return;
  doneR.add(reel.id);
  rest('reel_views?on_conflict=reel_id,viewer_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: [{ reel_id: reel.id, author_id: reel.author }] }).catch(() => {});
}
export async function reelViewStats(days = 30) {
  const since = new Date(Date.now() - days * 2 * 86400000).toISOString();
  const rows = await rest('reel_views?select=reel_id,created_at&created_at=gte.' + since + '&order=created_at.desc&limit=5000');
  return Array.isArray(rows) ? rows.map((r) => ({ id: r.reel_id, t: new Date(r.created_at).getTime() })) : [];
}
