// Events, Memories, Activity log, Smart search API (online mode).
import { rest } from './supabase.js';
import { uploadProfileImage } from './cloud.js';
import { friendlyError, profilesById } from './groupsApi.js';

const rpc = (fn, body = {}) => rest('rpc/' + fn, { method: 'POST', body });
const one = (r) => (Array.isArray(r) ? r[0] : r);
export { friendlyError, profilesById };

export const listEvents = (scope) => rpc('list_events', { p_scope: scope }).then((r) => r || []);
export const rsvpEvent = (id, status) => rpc('rsvp_event', { p_event: id, p_status: status });
export async function getEvent(id) {
  const all = [...await listEvents('upcoming'), ...await listEvents('mine'), ...await listEvents('past')];
  return all.find((e) => e.id === id) || null;
}
export async function eventAttendees(id) {
  const rows = (await rest(`event_rsvps?event_id=eq.${id}&select=user_id,status`).catch(() => [])) || [];
  const prof = await profilesById(rows.map((r) => r.user_id));
  return rows.map((r) => ({ ...(prof[r.user_id] || { id: r.user_id, name: 'Member', username: '' }), status: r.status }));
}
export async function saveEvent(meId, o, id) {
  const body = {
    title: o.title, description: o.description || '', location: o.location || '',
    starts_at: o.starts_at, ends_at: o.ends_at || null, privacy: o.privacy || 'public',
  };
  if (o.groupId && !id) body.group_id = o.groupId;
  if (o.coverDataUrl) body.cover_url = await uploadProfileImage(meId, 'cover', o.coverDataUrl);
  if (id) { await rest('events?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body }); return id; }
  const rows = await rest('events', { method: 'POST', headers: { Prefer: 'return=representation' }, body: { ...body, host_id: meId } });
  return one(rows)?.id;
}
export const deleteEvent = (id) => rest('events?id=eq.' + id, { method: 'DELETE' });

export const myMemories = () => rpc('my_memories').then((r) => r || []);
export const activityLog = (limit = 30, before = null) => rpc('activity_log', { p_limit: limit, p_before: before }).then((r) => r || []);
export const smartSearch = (q) => rpc('smart_search', { p_q: q }).then((r) => r || {});
