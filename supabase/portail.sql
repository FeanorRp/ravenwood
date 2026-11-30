-- Ravenwood : portail (a coller une fois dans Supabase > SQL Editor > Run, apres setup.sql).
--  * Professeurs : code professeur (l'ancien "code staff") -> sommaire des suggestions en lecture + proposer.
--  * Staff : nom + mot de passe admin commun -> accepter / refuser. Le nom saisi est enregistre a chaque decision.

alter table private.suggestions add column if not exists decided_by text;

-- Message du code professeur
create or replace function private.check_code(p_kind text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h text;
  fails int;
begin
  select count(*) into fails from private.attempts
   where kind = p_kind and not ok and at > now() - interval '15 minutes';
  if fails >= 10 then
    return 'Trop de tentatives, réessaie dans 15 minutes.';
  end if;
  select value into h from private.settings where key = p_kind || '_hash';
  if h is null then
    return 'Codes non configurés.';
  end if;
  if p_code is null or extensions.crypt(p_code, h) <> h then
    insert into private.attempts (kind, ok) values (p_kind, false);
    return case p_kind when 'admin' then 'Mot de passe staff incorrect.' else 'Code professeur incorrect.' end;
  end if;
  delete from private.attempts where at < now() - interval '1 day';
  return null;
end;
$$;

-- Portail : connexion + sommaire. p_role = 'prof' (p_secret = code professeur) ou 'staff' (nom + mot de passe).
create or replace function public.rw_portal(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
begin
  if p_role = 'staff' then
    if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
      return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
    end if;
    err := private.check_code('admin', p_secret);
    who := trim(p_name);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  return jsonb_build_object(
    'role', case when p_role = 'staff' then 'staff' else 'prof' end,
    'name', who,
    'pending', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at)
                         from private.suggestions s where s.status = 'pending'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.decided_at desc) from (
                        select id, created_at, kind, target, author, comment, status, decided_at, decided_by
                        from private.suggestions where status <> 'pending'
                        order by decided_at desc limit 40) d), '[]'::jsonb));
end;
$$;

create or replace function public.rw_staff_reject(p_name text, p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
  end if;
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := trim(p_name);
  update private.suggestions set status = 'rejected', decided_at = now(), decided_by = who
   where id = p_id and status = 'pending';
  return jsonb_build_object('ok', found);
end;
$$;

create or replace function public.rw_staff_accept(p_name text, p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  s private.suggestions;
  token text;
  path text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  j jsonb;
  cur text;
  fm text;
  newtext text;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
  end if;
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := trim(p_name);
  select * into s from private.suggestions where id = p_id and status = 'pending' for update;
  if not found then
    return jsonb_build_object('error', 'Suggestion introuvable ou déjà traitée.');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    return jsonb_build_object('error', 'Jeton GitHub absent du Vault (rw_github_token).');
  end if;

  path := case s.kind when 'cours' then 'content/cours/' || s.target || '.md' else 'content/reglement.json' end;
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);
  if r.status <> 200 then
    return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
  end if;
  j := r.content::jsonb;
  cur := convert_from(decode(replace(j->>'content', E'\n', ''), 'base64'), 'UTF8');

  if s.kind = 'cours' then
    fm := substring(replace(cur, E'\r\n', E'\n') from '^(---\n.*?\n---)');
    if fm is null then
      return jsonb_build_object('error', 'En-tête du cours introuvable.');
    end if;
    fm := regexp_replace(fm, '\ndate:[^\n]*', '');
    fm := regexp_replace(fm, '\n---$', E'\ndate: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---');
    newtext := fm || E'\n\n' || btrim(replace(s.content, E'\r\n', E'\n'), E' \n') || E'\n';
  else
    begin
      perform s.content::jsonb;
    exception when others then
      return jsonb_build_object('error', 'Règlement invalide (JSON).');
    end;
    newtext := s.content;
  end if;

  r := extensions.http(('PUT', url, hdrs, 'application/json',
         jsonb_build_object(
           'message', 'Suggestion #' || s.id || ' de ' || s.author || ', validée par ' || who || ' : ' || path,
           'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
           'sha', j->>'sha',
           'branch', 'main')::text)::extensions.http_request);
  if r.status not in (200, 201) then
    update private.suggestions set error = 'GitHub HTTP ' || r.status where id = s.id;
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'accepted', decided_at = now(), decided_by = who, error = null where id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Anciennes fonctions admin remplacees par rw_portal / rw_staff_*.
drop function if exists public.rw_admin_list(text);
drop function if exists public.rw_admin_reject(text, bigint);
drop function if exists public.rw_admin_accept(text, bigint);

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.rw_portal(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_reject(text, text, bigint) from public, authenticated;
revoke all on function public.rw_staff_accept(text, text, bigint) from public, authenticated;
grant execute on function public.rw_portal(text, text, text) to anon;
grant execute on function public.rw_staff_reject(text, text, bigint) to anon;
grant execute on function public.rw_staff_accept(text, text, bigint) to anon;

notify pgrst, 'reload schema';
