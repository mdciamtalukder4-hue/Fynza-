const M = require('./mock.cjs'); const { ok, uid, iso } = M;
(async () => {
  const ME = '11111111-1111-4111-8111-111111111111', OT = '22222222-2222-4222-8222-222222222222';
  const names = { [ME]: ['Me Tester', 'metester'], [OT]: ['Olivia Other', 'olivia'] };
  const H = { items: [], entries: [] };
  const nowI = () => new Date().toISOString();
  const err = (m) => ({ __error: m });
  const find = (id) => H.items.find((x) => x.id === id);
  const view = (it) => ({ ...it, author_name: names[it.author_id][0], author_username: names[it.author_id][1], mine: it.author_id === ME });
  const cnt = (it) => it.kind === 'course' ? H.entries.filter((e) => e.item_id === it.id && e.kind === 'lesson').length : it.kind === 'bookclub' || it.kind === 'expert' ? H.entries.filter((e) => e.item_id === it.id && e.kind === 'join').length : it.kind === 'board' ? H.entries.filter((e) => e.item_id === it.id && e.kind === 'card').length : H.entries.filter((e) => e.item_id === it.id).length;
  const member = (it) => it.author_id === ME || H.entries.some((e) => e.item_id === it.id && e.kind === 'join' && e.author_id === ME);
  const rpc = {
    comm_list: (d) => H.items.filter((i) => i.kind === d.p_kind && (d.p_scope === 'mine' ? i.author_id === ME : i.visibility === 'public' || i.author_id === ME)).map((i) => ({ ...view(i), author_avatar: null, entries: cnt(i) })),
    comm_search: (d) => H.items.filter((i) => i.kind === d.p_kind && i.visibility === 'public' && (i.title + ' ' + JSON.stringify(i.meta)).toLowerCase().includes(String(d.p_q).toLowerCase())).map((i) => ({ ...view(i), author_avatar: null, entries: cnt(i) })),
    comm_create: (d) => {
      let meta = d.p_meta || {};
      if (d.p_kind === 'bookclub' && String(meta.book || '').length < 2) return err('Write the book title');
      if (d.p_kind === 'expert' && H.items.some((i) => i.kind === 'expert' && i.author_id === ME)) return err('You already have an expert listing. Edit it instead.');
      if (d.p_kind === 'board' && !meta.columns) meta = { columns: ['To do', 'Doing', 'Done'] };
      const it = { id: uid(), kind: d.p_kind, title: d.p_title, body: d.p_body, meta, visibility: d.p_visibility === 'private' && d.p_kind === 'board' ? 'private' : 'public', status: 'open', created_at: nowI(), author_id: ME, group_id: d.p_group };
      H.items.push(it); return it.id;
    },
    comm_get: (d) => {
      const it = find(d.p_id); if (!it) return err('Not found');
      const es = H.entries.filter((e) => e.item_id === it.id && e.kind !== 'vote' && (e.kind !== 'done' || e.author_id === ME) && !(it.kind === 'course' && e.kind === 'join' && e.author_id !== ME)).map((e) => ({ id: e.id, kind: e.kind, body: e.body, choice: e.choice, accepted: false, created_at: e.created_at, author_id: e.author_id, author_name: names[e.author_id][0], author_username: names[e.author_id][1], mine: e.author_id === ME }));
      const dc = {}; if (it.author_id === ME) H.entries.filter((e) => e.item_id === it.id && e.kind === 'done').forEach((e) => { dc[e.choice] = (dc[e.choice] || 0) + 1; });
      return { item: { ...view(it), staff: false, board_member: member(it) }, entries: es, votes: {}, my_vote: null, joined: H.entries.some((e) => e.item_id === it.id && e.kind === 'join' && e.author_id === ME), members: H.entries.filter((e) => e.item_id === it.id && e.kind === 'join').length, my_done: H.entries.filter((e) => e.item_id === it.id && e.kind === 'done' && e.author_id === ME).map((e) => e.choice).sort(), done_counts: dc };
    },
    comm_add: (d) => {
      const it = find(d.p_id); if (!it) return err('Not found'); const k = d.p_kind; const add = (o) => H.entries.push({ id: uid(), item_id: it.id, author_id: ME, created_at: nowI(), body: '', choice: null, ...o });
      if (k === 'lesson') { if (it.author_id !== ME) return err('Only the course owner can add lessons'); add({ kind: 'lesson', body: d.p_body, choice: H.entries.filter((e) => e.item_id === it.id && e.kind === 'lesson').length }); }
      else if (k === 'join') { if (it.author_id === ME) return err('This is your own'); if (!H.entries.some((e) => e.item_id === it.id && e.kind === 'join' && e.author_id === ME)) add({ kind: 'join' }); }
      else if (k === 'done') { if (!member(it)) return err('Enrol in the course first'); const i = H.entries.findIndex((e) => e.item_id === it.id && e.kind === 'done' && e.author_id === ME && e.choice === d.p_choice); if (i >= 0) H.entries.splice(i, 1); else add({ kind: 'done', choice: d.p_choice }); }
      else if (k === 'card') { if (!member(it)) return err('Join the board first'); add({ kind: 'card', body: d.p_body, choice: d.p_choice }); }
      else if (k === 'answer') { if (it.kind === 'bookclub' && !member(it)) return err('Join the club to take part in the talk'); add({ kind: 'answer', body: d.p_body }); }
      else if (k === 'update') { if (!member(it)) return err('Join first'); add({ kind: 'update', body: d.p_body }); }
    },
    comm_leave: (d) => { const i = H.entries.findIndex((e) => e.item_id === d.p_id && e.kind === 'join' && e.author_id === ME); if (i >= 0) H.entries.splice(i, 1); },
    comm_card_move: (d) => { const e = H.entries.find((x) => x.id === d.p_entry); if (!e) return err('Not found'); e.choice = d.p_col; },
    comm_entry_delete: (d) => { const i = H.entries.findIndex((x) => x.id === d.p_entry); if (i < 0) return err('Not found'); const e = H.entries[i]; if (e.kind === 'lesson') H.entries.filter((x) => x.item_id === e.item_id && x.kind === 'done' && x.choice === e.choice).forEach((x) => H.entries.splice(H.entries.indexOf(x), 1)); H.entries.splice(H.entries.indexOf(e), 1); },
    comm_update: (d) => { const it = find(d.p_id); if (!it || it.author_id !== ME) return err('Only the owner can edit this'); it.title = d.p_title; it.body = d.p_body; it.meta = d.p_meta; },
    comm_set_status: (d) => { find(d.p_id).status = d.p_status; },
    comm_delete: (d) => { const i = H.items.findIndex((x) => x.id === d.p_id); if (i >= 0) H.items.splice(i, 1); },
  };
  // other people's content
  const oc = { id: uid(), kind: 'course', title: 'Olivia Excel basics', body: 'Learn sheets', meta: { topic: 'Excel', level: 'beginner' }, visibility: 'public', status: 'open', created_at: nowI(), author_id: OT };
  const ob = { id: uid(), kind: 'bookclub', title: 'Olivia Sunday readers', body: 'We read slowly', meta: { book: 'Dune', writer: 'F. Herbert', pace: '2 chapters a week', next: 'Sat 8pm' }, visibility: 'public', status: 'open', created_at: nowI(), author_id: OT };
  const od = { id: uid(), kind: 'board', title: 'Olivia event plan', body: '', meta: { columns: ['Ideas', 'Doing'] }, visibility: 'public', status: 'open', created_at: nowI(), author_id: OT };
  const oe = { id: uid(), kind: 'expert', title: 'Spreadsheet helper', body: 'I help with Excel', meta: { field: 'Excel and data', languages: 'Bengali', link: 'https://example.org/olivia' }, visibility: 'public', status: 'open', created_at: nowI(), author_id: OT };
  H.items.push(oc, ob, od, oe);
  H.entries.push({ id: uid(), item_id: oc.id, author_id: OT, kind: 'lesson', body: 'Cells and rows\nA cell is one box.', choice: 0, created_at: nowI() }, { id: uid(), item_id: oc.id, author_id: OT, kind: 'lesson', body: 'Simple sums\nUse =A1+A2', choice: 1, created_at: nowI() });
  const t = await M.open({ db: { profiles: [{ id: OT, name: names[OT][0], username: 'olivia', created_at: iso(1e9), is_public: true }], reports: [] }, rpc });
  const { p, S, txt, goto } = t; p.on('dialog', (d) => d.accept());
  const rc = (n) => S.rpcCalls.filter((c) => c.name === n);
  // ---- hub pages
  await goto('#/hub/courses', 1200); let tx = await txt();
  ok('courses page: title, 4 tabs and honest about text', /Community Courses/i.test(tx) && /Book Club/.test(tx) && /Boards/.test(tx) && /Experts/.test(tx) && /gives no certificates/.test(tx), tx.slice(0, 200));
  ok('another member\'s course is listed with lesson count', /Olivia Excel basics/.test(tx) && /2 lessons/.test(tx) && /Beginner/.test(tx), tx.slice(0, 300));
  // ---- create a course
  await p.click('button:has-text("+ New")'); await p.fill('input[aria-label=Title]', 'My Maths course'); await p.fill('input[aria-label=Topic]', 'Maths'); await p.selectOption('select[aria-label=Level]', 'beginner');
  await p.click('button:has-text("Create a course")'); await p.waitForTimeout(1200); tx = await txt();
  const cc = rc('comm_create').pop();
  ok('course created with topic and level', cc && cc.d.p_kind === 'course' && cc.d.p_meta.topic === 'Maths' && cc.d.p_meta.level === 'beginner', JSON.stringify(cc && cc.d));
  ok('opens the course page as owner (Lessons (0), add form, Edit, Delete, no Enrol)', /Lessons \(0\)/i.test(tx) && /Add lesson 1 of up to 30/i.test(tx) && /Edit/.test(tx) && !/\bEnrol\b/.test(tx) && !/Report/.test(tx), tx.slice(0, 300));
  await p.fill('input[aria-label="Lesson title"]', 'Numbers'); await p.fill('textarea[aria-label="Lesson text"]', 'Count from 1 to 10.'); await p.click('button:has-text("Add lesson")'); await p.waitForTimeout(700);
  await p.fill('input[aria-label="Lesson title"]', 'Adding'); await p.fill('textarea[aria-label="Lesson text"]', '1+1=2'); await p.click('button:has-text("Add lesson")'); await p.waitForTimeout(700); tx = await txt();
  const ls = rc('comm_add').filter((c) => c.d.p_kind === 'lesson');
  ok('two lessons sent as "title newline text"', ls.length === 2 && ls[0].d.p_body === 'Numbers\nCount from 1 to 10.', JSON.stringify(ls.map((l) => l.d.p_body)));
  ok('lessons listed in order with 0 finished (owner view)', /1\. Numbers/.test(tx) && /2\. Adding/.test(tx) && /0 finished/.test(tx), tx.slice(0, 400));
  await p.click('button:has-text("Remove last lesson")'); await p.waitForTimeout(700); tx = await txt();
  ok('last lesson removed', /Lessons \(1\)/i.test(tx) && !/2\. Adding/.test(tx), tx.slice(0, 200)); ok('comm_entry_delete called', rc('comm_entry_delete').length === 1);
  await p.screenshot({ path: '/tmp/vt/hub_course_owner.png' });
  // ---- learner view of Olivia's course
  await goto('#/hub/courses', 900); await p.click('button:has-text("Olivia Excel basics")'); await p.waitForTimeout(1000); tx = await txt();
  ok('learner sees Enrol, lessons, Report, disclaimer; no Edit/Delete', /Enrol/.test(tx) && /1\. Cells and rows/.test(tx) && /Report/.test(tx) && /not checked this course/.test(tx.replace(/\s+/g, ' ')) || /has not checked this course/.test(tx), tx.slice(0, 400));
  ok('no owner controls for a learner', !/Add lesson/.test(tx) && !/>Delete</.test(tx) && !/Remove last lesson/.test(tx));
  await p.click('button:has-text("Enrol")'); await p.waitForTimeout(800); tx = await txt();
  await p.screenshot({ path: '/tmp/vt/hub_course_learner.png' });
  ok('enrolled: Leave course + progress 0 of 2', /Leave course/.test(tx) && /0 of 2 lessons done/.test(tx), tx.slice(0, 300));
  await p.click('summary:has-text("1. Cells and rows")'); await p.waitForTimeout(200); await p.click('details[open] input[type=checkbox]'); await p.waitForTimeout(800); tx = await txt();
  ok('mark lesson done: progress 1 of 2, tick shown', /1 of 2 lessons done/.test(tx) && /1\. Cells and rows\s*✓/.test(tx), tx.slice(0, 300));
  ok('done call sent with lesson number 0', rc('comm_add').some((c) => c.d.p_kind === 'done' && c.d.p_choice === 0));
  await p.fill('textarea[aria-label="Discussion message"]', 'Is lesson 2 hard?'); await p.click('button:has-text("Post")'); await p.waitForTimeout(700); tx = await txt();
  ok('discussion message posted', /Is lesson 2 hard\?/.test(tx));
  // report flow
  await p.click('button:has-text("Report")'); await p.waitForTimeout(200); await p.click('button:has-text("Fake or misleading")'); await p.waitForTimeout(800);
  const rep = S.calls.find((c) => c.m === 'POST' && /\/rest\/v1\/reports/.test(c.path));
  ok('report sent about the author with item id and reason', !!rep && rep.body.includes(OT) && /Fake or misleading/.test(rep.body) && rep.body.includes(oc.id), rep && rep.body.slice(0, 250));
  // ---- book club
  await goto('#/hub/bookclubs', 1000); tx = await txt();
  ok('club listed: book, writer, members', /Olivia Sunday readers/.test(tx) && /Dune by F\. Herbert/.test(tx) && /0 members/.test(tx), tx.slice(0, 300));
  await p.click('button:has-text("+ New")'); await p.fill('input[aria-label=Title]', 'My club'); const before = rc('comm_create').length; await p.click('button:has-text("Start a club")'); await p.waitForTimeout(500);
  ok('club without a book title is refused before sending', rc('comm_create').length === before && /Write the book title/.test(await txt()), '');
  await p.fill('input[aria-label="Book title"]', 'Dune'); await p.fill('input[aria-label=Writer]', 'F. Herbert'); await p.click('button:has-text("Start a club")'); await p.waitForTimeout(1000); tx = await txt();
  ok('own club page: book, edit, no join button', /📖 Dune by F\. Herbert/.test(tx) && /Edit/.test(tx) && !/Join the club/.test(tx), tx.slice(0, 300));
  await goto('#/hub/bookclubs', 800); await p.click('button:has-text("Olivia Sunday readers")'); await p.waitForTimeout(900); tx = await txt();
  ok('other club: Next meeting, pace, Join; talk locked with explanation', /Next meeting: Sat 8pm/.test(tx) && /Pace: 2 chapters a week/.test(tx) && /Join the club to take part in the talk/.test(tx) && !(await p.locator('textarea[aria-label="Talk message"]').count()), tx.slice(0, 500));
  await p.click('button:has-text("Join the club")'); await p.waitForTimeout(800); tx = await txt();
  ok('joined: Leave club + talk form appears', /Leave club/.test(tx) && (await p.locator('textarea[aria-label="Talk message"]').count()) === 1);
  await p.fill('textarea[aria-label="Talk message"]', 'Loved chapter one'); await p.click('button:has-text("Post"):below(textarea[aria-label="Talk message"])'); await p.waitForTimeout(700); tx = await txt();
  ok('talk message posted', /Loved chapter one/.test(tx));
  // ---- boards
  await goto('#/hub/boards', 1000); tx = await txt();
  ok('board list shows other board with columns and card count', /Olivia event plan/.test(tx) && /Ideas \/ Doing/.test(tx) && /0 cards/.test(tx), tx.slice(0, 300));
  await p.click('button:has-text("+ New")'); await p.fill('input[aria-label=Title]', 'Trip plan'); await p.click('button:has-text("Create a board")'); await p.waitForTimeout(1000); tx = await txt();
  ok('new board has To do / Doing / Done', /To do/.test(tx) && /Doing/.test(tx) && /Done/.test(tx));
  await p.fill('input[aria-label="New card in To do"]', 'Book tickets'); await p.click('form:has(input[aria-label="New card in To do"]) button'); await p.waitForTimeout(800);
  ok('card added in column 0', rc('comm_add').some((c) => c.d.p_kind === 'card' && c.d.p_choice === 0 && c.d.p_body === 'Book tickets'));
  await p.click('button[aria-label="Move right"]'); await p.waitForTimeout(800);
  const mv = rc('comm_card_move').pop(); ok('move right sends column 1', mv && mv.d.p_col === 1, JSON.stringify(mv && mv.d));
  const colTexts = await p.locator('.hub2-col').allInnerTexts(); ok('card now sits in the Doing column', /Book tickets/.test(colTexts[1]) && !/Book tickets/.test(colTexts[0]), JSON.stringify(colTexts).slice(0, 200));
  ok('no horizontal page overflow on the board', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await p.screenshot({ path: '/tmp/vt/hub_board.png' });
  await p.click('button[aria-label="Remove card"]'); await p.waitForTimeout(700); ok('card removed', !/Book tickets/.test(await txt()));
  await goto('#/hub/boards', 800); await p.click('button:has-text("Olivia event plan")'); await p.waitForTimeout(900); tx = await txt();
  ok('other board: join to edit, no add-card input for non-members', /Join this board to add cards/.test(tx) && (await p.locator('input[aria-label^="New card in"]').count()) === 0, tx.slice(0, 300));
  await p.click('button:has-text("Join this board")'); await p.waitForTimeout(800);
  ok('after joining: add-card inputs appear', (await p.locator('input[aria-label^="New card in"]').count()) === 2);
  // ---- experts
  await goto('#/hub/experts', 1000); tx = await txt();
  ok('expert page shows honest "self-declared" warning and listing', /Self-declared|self-declared/.test(tx) && /Spreadsheet helper/.test(tx) && /Excel and data/.test(tx) && /0 endorsements/.test(tx), tx.slice(0, 400));
  await p.fill('input[aria-label=Search]', 'excel'); await p.click('button:has-text("Search")'); await p.waitForTimeout(700);
  ok('search sends comm_search and shows result', rc('comm_search').some((c) => c.d.p_q === 'excel') && /Spreadsheet helper/.test(await txt()));
  await p.fill('input[aria-label=Search]', 'x'); await p.click('button:has-text("Search")'); await p.waitForTimeout(600); ok('one-letter search refused politely', /at least 2 letters/.test(await txt()));
  await p.click('button:has-text("Clear")'); await p.waitForTimeout(500);
  await p.click('button:has-text("+ New")'); await p.fill('input[aria-label=Title]', 'Guitar teacher'); await p.fill('input[aria-label=Field]', 'Guitar'); await p.fill('input[aria-label=Link]', 'javascript:alert(1)');
  const b2 = rc('comm_create').length; await p.click('button:has-text("List myself")'); await p.waitForTimeout(400);
  ok('javascript: link refused in the form', rc('comm_create').length === b2 && /must start with https/.test(await txt()));
  await p.fill('input[aria-label=Link]', 'https://example.org/me'); await p.click('button:has-text("List myself")'); await p.waitForTimeout(1000); tx = await txt();
  ok('own listing page: field, link button, no endorse button', /Guitar/.test(tx) && /Open link/.test(tx) && !/Endorse this person/.test(tx), tx.slice(0, 300));
  await goto('#/hub/experts', 1000); tx = await txt(); ok('"+ New" replaced by "My listing" (one listing per person)', /My listing/.test(tx) && !/\+ New/.test(tx));
  await p.click('button:has-text("Spreadsheet helper")'); await p.waitForTimeout(900); tx = await txt();
  ok('other expert: endorse + message + disclaimer + safe link', /Endorse this person/.test(tx) && /Send a message/.test(tx) && /has not checked this person/.test(tx.replace(/\s+/g, ' ')) && /Open link/.test(tx), tx.slice(0, 500));
  const href = await p.getAttribute('a:has-text("Open link")', 'href'); const rel = await p.getAttribute('a:has-text("Open link")', 'rel'); ok('link is https and noopener', href === 'https://example.org/olivia' && /noopener/.test(rel), href + ' ' + rel);
  await p.screenshot({ path: '/tmp/vt/hub_expert.png' });
  await p.click('button:has-text("Endorse this person")'); await p.waitForTimeout(800); tx = await txt(); ok('endorsed: undo shown and count 1', /Endorsed \(tap to undo\)/.test(tx) && /1 endorsement/i.test(tx) && /Endorsed by Me Tester/.test(tx), tx.slice(0, 300));
  // ---- edit own course
  await goto('#/hub/courses', 800); await p.click('button:has-text("Mine")'); await p.waitForTimeout(600); await p.click('button:has-text("My Maths course")'); await p.waitForTimeout(900);
  await p.click('button:has-text("Edit")'); await p.fill('input[aria-label=Title]', 'My Maths course v2'); await p.click('button:has-text("Save changes")'); await p.waitForTimeout(900);
  ok('edit saves through comm_update and shows the new title', rc('comm_update').length === 1 && /My Maths course v2/.test(await txt()));
  // ---- registry / Knowledge hub
  await goto('#/learn', 900); tx = await txt();
  ok('Knowledge hub: courses, book club, experts, boards are open items now', !/Not built\. FYNZA will not fake courses/.test(tx) && /Made by members\. Not checked by FYNZA/.test(tx) && /Read one book together/.test(tx) && /Self-declared, not verified/.test(tx), tx.slice(0, 600));
  await goto('#/universe', 900); tx = await txt(); ok('Feature Universe lists the four as available, not Planned', /Community courses/.test(tx) && /Book club/.test(tx) && !/Global Book Club/.test(tx) && !/Collaborative Boards/.test(tx), tx.slice(0, 200));
  ok('no page errors', S.errs.length === 0, JSON.stringify(S.errs).slice(0, 300));
  M.report(); await t.close && t.close();
})().catch((e) => { console.error('TEST CRASH', e); process.exit(1); });
