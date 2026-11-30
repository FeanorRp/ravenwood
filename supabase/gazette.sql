-- Ravenwood : acces "Gazette" (a coller une fois dans Supabase > SQL Editor > Run, apres ameliorations.sql).
--  * Troisieme connexion au portail : mot de passe Gazette -> uniquement l'Atelier Gazette.
--  * Le mot de passe Gazette se definit dans le portail (staff > Gestion > Codes d'acces).

create or replace function private.check_code(p_kind text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h text;
  me text := private.client_ip();
  mine int;
  total int;
begin
  select count(*) filter (where ip = me), count(*) into mine, total from private.attempts
   where kind = p_kind and not ok and at > now() - interval '15 minutes';
  if mine >= 10 or total >= 100 then
    return 'Trop de tentatives, réessaie dans 15 minutes.';
  end if;
  select value into h from private.settings where key = p_kind || '_hash';
  if h is null then
    return case p_kind when 'gazette' then 'Mot de passe Gazette pas encore défini (staff : Portail > Codes d''accès).'
                       else 'Codes non configurés.' end;
  end if;
  if p_code is null or extensions.crypt(p_code, h) <> h then
    insert into private.attempts (kind, ok, ip) values (p_kind, false, me);
    return case p_kind when 'admin' then 'Mot de passe staff incorrect.'
                       when 'gazette' then 'Mot de passe Gazette incorrect.'
                       else 'Code professeur incorrect.' end;
  end if;
  delete from private.attempts where at < now() - interval '1 day';
  return null;
end;
$$;

-- Portail : connexion Gazette = verification seule, aucune donnee renvoyee.
create or replace function public.rw_portal(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  r extensions.http_response;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
    if err is not null then
      return jsonb_build_object('error', err);
    end if;
    return jsonb_build_object('role', 'gazette');
  end if;
  if p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
    who := btrim(p_name);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_role = 'staff' and coalesce((select value from private.settings where key = 'gh_checked'), '') <> to_char(now(), 'YYYY-MM-DD') then
    begin
      r := private.gh('GET', '', null);
      insert into private.settings values ('gh_status', r.status::text) on conflict (key) do update set value = excluded.value;
    exception when others then
      null;
    end;
  end if;
  return jsonb_build_object(
    'role', case when p_role = 'staff' then 'staff' else 'prof' end,
    'name', who,
    'gazette_set', case when p_role = 'staff' then exists (select 1 from private.settings where key = 'gazette_hash') end,
    'token_expiry', case when p_role = 'staff' then (select value from private.settings where key = 'gh_token_expiry') end,
    'token_status', case when p_role = 'staff' then (select value from private.settings where key = 'gh_status') end,
    'pending', coalesce((select jsonb_agg(to_jsonb(s) - 'error' || jsonb_build_object('error', case when p_role = 'staff' then s.error end)
                         order by s.created_at)
                         from private.suggestions s where s.status = 'pending'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.decided_at desc) from (
                        select id, created_at, kind, target, author, comment, status, decided_at, decided_by, note, meta
                        from private.suggestions where status <> 'pending'
                        order by decided_at desc limit 60) d), '[]'::jsonb));
end;
$$;

-- Codes : ajout du mot de passe Gazette (laisser vide = inchange).
drop function if exists public.rw_staff_set_codes(text, text, text, text);
create or replace function public.rw_staff_set_codes(p_name text, p_password text, p_prof_code text, p_staff_password text,
                                                     p_gazette_password text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text := btrim(coalesce(p_name, ''));
  what text[] := '{}';
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if coalesce(p_prof_code, '') = '' and coalesce(p_staff_password, '') = '' and coalesce(p_gazette_password, '') = '' then
    return jsonb_build_object('error', 'Rien à changer.');
  end if;
  if coalesce(p_prof_code, '') <> '' and char_length(p_prof_code) not between 4 and 100 then
    return jsonb_build_object('error', 'Code professeur : 4 caractères minimum.');
  end if;
  if coalesce(p_staff_password, '') <> '' and char_length(p_staff_password) not between 10 and 200 then
    return jsonb_build_object('error', 'Mot de passe staff : 10 caractères minimum.');
  end if;
  if coalesce(p_gazette_password, '') <> '' and char_length(p_gazette_password) not between 4 and 100 then
    return jsonb_build_object('error', 'Mot de passe Gazette : 4 caractères minimum.');
  end if;
  if coalesce(p_prof_code, '') <> '' then
    update private.settings set value = extensions.crypt(p_prof_code, extensions.gen_salt('bf', 10)) where key = 'staff_hash';
    what := what || 'code professeur'::text;
  end if;
  if coalesce(p_staff_password, '') <> '' then
    update private.settings set value = extensions.crypt(p_staff_password, extensions.gen_salt('bf', 10)) where key = 'admin_hash';
    what := what || 'mot de passe staff'::text;
  end if;
  if coalesce(p_gazette_password, '') <> '' then
    insert into private.settings values ('gazette_hash', extensions.crypt(p_gazette_password, extensions.gen_salt('bf', 10)))
      on conflict (key) do update set value = excluded.value;
    what := what || 'mot de passe Gazette'::text;
  end if;
  delete from private.attempts where not ok;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('codes', 'codes', who, array_to_string(what, ' et ') || ' modifié', '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.rw_portal(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_set_codes(text, text, text, text, text) from public, authenticated;
grant execute on function public.rw_portal(text, text, text) to anon;
grant execute on function public.rw_staff_set_codes(text, text, text, text, text) to anon;
notify pgrst, 'reload schema';
