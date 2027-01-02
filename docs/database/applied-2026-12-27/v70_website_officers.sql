-- v70 (2026-12-28): more website officers.
-- The owner asked that the experts look after everything a website needs. New automatic checks (no AI, plain rules):
--   Terms link, contact address, share preview (Open Graph), language tag, icon, and the files robots.txt, sitemap.xml, privacy.html, terms.html.
-- Only the function _command_watch_collect is replaced; new officer rows and new watch rows are added. No table structure changes.
-- Rollback: v70_ROLLBACK.sql

insert into public.command_officers (key, expert_key, name, duty, kind, sort) values
  ('web_terms',   'legal', 'Terms Page Officer',      'Checks that the website links to the Terms of Use.', 'web', 61),
  ('web_contact', 'web',   'Contact Officer',         'Checks that the website shows a way to contact FYNZA (e-mail or Contact link).', 'web', 62),
  ('web_share',   'seo',   'Share Preview Officer',   'Checks that links to FYNZA show a title and a picture when shared (Open Graph tags).', 'web', 63),
  ('web_lang',    'uiux',  'Language Tag Officer',    'Checks that the page says which language it is written in (helps screen readers and translation).', 'web', 64),
  ('web_icon',    'uiux',  'Icon Officer',            'Checks that the page has a small icon for the browser tab.', 'web', 65),
  ('web_files',   'seo',   'Website Files Officer',   'Checks that robots.txt, sitemap.xml, the Privacy page and the Terms page can be opened.', 'web', 66)
on conflict (key) do nothing;

-- website page: more checks; web app page: its own list; new file targets
update public.command_watch set checks = '{title,description,viewport,privacy,terms,contact,share,lang,icon}' where id = 'site';
update public.command_watch set checks = '{title,description,viewport,lang,icon,share}' where id = 'webapp';
insert into public.command_watch (id, label, url, kind, expect, checks, expert_key) values
  ('site_robots',  'Website robots.txt',      'https://fynza-website.vercel.app/robots.txt',  'page', 'User-agent', '{file}', 'seo'),
  ('site_sitemap', 'Website sitemap.xml',     'https://fynza-website.vercel.app/sitemap.xml', 'page', '<urlset',    '{file}', 'seo'),
  ('site_privacy', 'Website Privacy page',    'https://fynza-website.vercel.app/privacy.html','page', 'Privacy Policy', '{file}', 'legal'),
  ('site_terms',   'Website Terms page',      'https://fynza-website.vercel.app/terms.html',  'page', 'Terms of Use',   '{file}', 'legal')
on conflict (id) do nothing;

create or replace function public._command_watch_collect(p_now timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare w record; resp record; ok boolean; note text; j jsonb; a jsonb; sz numeric; c text; unknown boolean; got boolean; v_status int;
begin
  for w in select * from public.command_watch where enabled and req_id is not null and fired_at is not null and (last_checked is null or last_checked < fired_at) loop
    select * into resp from net._http_response where id = w.req_id;
    got := found;
    if not got and w.fired_at >= p_now - interval '10 minutes' then continue; end if;
    ok := false; unknown := false; note := '';
    if not got then note := 'No answer was received for the check.';
    elsif resp.timed_out then note := 'The site did not answer in time.';
    elsif resp.error_msg is not null then note := 'Connection problem: ' || left(resp.error_msg, 100);
    elsif w.kind = 'page' then
      c := coalesce(resp.content, '');
      if resp.status_code between 200 and 399 then
        if w.expect is not null and position(w.expect in c) = 0 then note := 'The page opened, but "' || w.expect || '" was not found on it.';
        else ok := true; note := 'Answered HTTP ' || resp.status_code || '.'; end if;
      else note := 'The site answered HTTP ' || resp.status_code || '.'; end if;
    elsif w.kind = 'github_release' then
      if resp.status_code in (403, 429) then unknown := true; note := 'GitHub limit reached, will check again.';
      elsif resp.status_code = 200 then
        begin
          j := coalesce(resp.content, '{}')::jsonb;
          a := jsonb_path_query_first(j, '$.assets[*] ? (@.name == "FYNZA.apk")');
          if a is null then note := 'The newest release has no FYNZA.apk file.';
          else
            sz := coalesce((a->>'size')::numeric, 0);
            if sz < 1000000 then note := 'FYNZA.apk is too small (' || sz || ' bytes).';
            else ok := true; note := coalesce(j->>'tag_name', 'release') || ': FYNZA.apk ' || round(sz / 1048576.0, 1) || ' MB'; end if;
          end if;
        exception when others then note := 'The answer from GitHub could not be read.'; end;
      else note := 'GitHub answered HTTP ' || resp.status_code || '.'; end if;
    end if;

    if got then v_status := resp.status_code; else v_status := null; end if;
    update public.command_watch set last_status = v_status, last_note = note, last_checked = p_now,
      last_ok = case when unknown then last_ok else ok end, last_ok_at = case when ok then p_now else last_ok_at end where id = w.id;
    if unknown then continue; end if;

    -- a plain file (robots.txt, sitemap.xml, privacy.html, terms.html): missing = "web_files" warning, never "site is down"
    if w.kind = 'page' and 'file' = any(w.checks) then
      if ok then perform public._command_close_key(p_now, 'web_files:' || w.id);
      else perform public._command_find(p_now, 'web_files', w.id, w.label || ' cannot be opened', note, 'warn', w.expert_key, 'web', jsonb_build_object('url', w.url)); end if;
      continue;
    end if;

    if w.kind = 'github_release' then
      if ok then perform public._command_close_key(p_now, 'apk_bad:' || w.id);
      else perform public._command_find(p_now, 'apk_bad', w.id, w.label || ' has a problem', note, 'high', w.expert_key, 'web', jsonb_build_object('url', w.url)); end if;
    else
      if ok then perform public._command_close_key(p_now, 'web_down:' || w.id);
      else perform public._command_find(p_now, 'web_down', w.id, w.label || ' is not working', note, 'high', w.expert_key, 'web', jsonb_build_object('url', w.url)); end if;
    end if;

    if w.kind = 'page' and ok then
      if 'title' = any(w.checks) then
        if c ~* '<title>[^<]{3,}</title>' then perform public._command_close_key(p_now, 'web_seo:' || w.id || ':title');
        else perform public._command_find(p_now, 'web_seo', w.id || ':title', w.label || ' has no page title', 'Search engines and browser tabs need a title.', 'warn', 'seo', 'web', '{}'::jsonb); end if;
      end if;
      if 'description' = any(w.checks) then
        if c ~* '<meta[^>]+name=.description' then perform public._command_close_key(p_now, 'web_seo:' || w.id || ':description');
        else perform public._command_find(p_now, 'web_seo', w.id || ':description', w.label || ' has no search description', 'Add a short description so search results show a good text.', 'warn', 'seo', 'web', '{}'::jsonb); end if;
      end if;
      if 'viewport' = any(w.checks) then
        if c ~* '<meta[^>]+name=.viewport' then perform public._command_close_key(p_now, 'web_mobile:' || w.id);
        else perform public._command_find(p_now, 'web_mobile', w.id, w.label || ' is not set up for phone screens', 'The page has no viewport tag, so phones may show it too small.', 'warn', 'uiux', 'web', '{}'::jsonb); end if;
      end if;
      if 'privacy' = any(w.checks) then
        if c ~* 'privacy' then perform public._command_close_key(p_now, 'web_policy:' || w.id);
        else perform public._command_find(p_now, 'web_policy', w.id, w.label || ' has no Privacy Policy link', 'Google Play and users expect a Privacy Policy. The Legal minister can write a draft; a lawyer must check it.', 'warn', 'legal', 'web', '{}'::jsonb); end if;
      end if;
      if 'terms' = any(w.checks) then
        if c ~* 'terms' then perform public._command_close_key(p_now, 'web_terms:' || w.id);
        else perform public._command_find(p_now, 'web_terms', w.id, w.label || ' has no Terms of Use link', 'People should be able to read the rules of using FYNZA. The Legal minister can write a draft; a lawyer must check it.', 'warn', 'legal', 'web', '{}'::jsonb); end if;
      end if;
      if 'contact' = any(w.checks) then
        if c ~* 'mailto:|>\s*contact\s*<' then perform public._command_close_key(p_now, 'web_contact:' || w.id);
        else perform public._command_find(p_now, 'web_contact', w.id, w.label || ' shows no way to contact FYNZA', 'Add an e-mail address or a Contact link so people can reach you.', 'warn', 'web', 'web', '{}'::jsonb); end if;
      end if;
      if 'share' = any(w.checks) then
        if c ~* 'property=.og:title' and c ~* 'property=.og:image' then perform public._command_close_key(p_now, 'web_share:' || w.id);
        else perform public._command_find(p_now, 'web_share', w.id, w.label || ' has no share preview', 'When someone shares the link, apps cannot show a title and a picture. Add Open Graph tags (og:title and og:image).', 'info', 'seo', 'web', '{}'::jsonb); end if;
      end if;
      if 'lang' = any(w.checks) then
        if c ~* '<html[^>]+lang=' then perform public._command_close_key(p_now, 'web_lang:' || w.id);
        else perform public._command_find(p_now, 'web_lang', w.id, w.label || ' does not say its language', 'Add lang="en" to the html tag. It helps screen readers and translation.', 'info', 'uiux', 'web', '{}'::jsonb); end if;
      end if;
      if 'icon' = any(w.checks) then
        if c ~* '<link[^>]+rel=.(shortcut )?icon' then perform public._command_close_key(p_now, 'web_icon:' || w.id);
        else perform public._command_find(p_now, 'web_icon', w.id, w.label || ' has no browser-tab icon', 'Add a small icon so the tab and bookmarks show the FYNZA logo.', 'info', 'uiux', 'web', '{}'::jsonb); end if;
      end if;
    end if;
  end loop;
end $$;
revoke all on function public._command_watch_collect(timestamptz) from public, anon, authenticated;
