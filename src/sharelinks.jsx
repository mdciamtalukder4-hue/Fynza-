// Links to posts and stories that people send in messages. A link never gives access by itself:
// the database decides who may open the post or story, so sending one leaks nothing.
const ID = '[0-9a-fA-F-]{36}';
const FIND = new RegExp('https?://[^\\s#]+/#/(post|story)/(' + ID + ')', 'g');

/** Base address for links. Inside the Android app the address is "localhost", which is useless to other people. */
export const appBase = () => {
  try { if (/^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return location.origin + '/'; } catch (e) { /* ignore */ }
  return 'https://fynza-os.vercel.app/';
};
export const postLink = (id) => appBase() + '#/post/' + id;
export const storyLink = (id) => appBase() + '#/story/' + id;

/** Message text where FYNZA post/story links become tappable buttons (everything else stays plain text). */
export function MsgText({ text }) {
  const t = String(text || '');
  const out = []; let last = 0; let m;
  FIND.lastIndex = 0;
  while ((m = FIND.exec(t))) {
    if (m.index > last) out.push(t.slice(last, m.index));
    const kind = m[1]; const id = m[2];
    out.push(<a key={m.index} className="msg-link" href={'#/' + kind + '/' + id} onClick={(e) => e.stopPropagation()}>{kind === 'story' ? '▶ Open story' : '↗ Open post'}</a>);
    last = m.index + m[0].length;
  }
  if (!out.length) return <p>{t}</p>;
  if (last < t.length) out.push(t.slice(last));
  return <p>{out}</p>;
}
