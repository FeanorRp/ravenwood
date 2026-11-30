-- Ravenwood : propositions de NOUVEAUX cours (a coller une fois dans Supabase > SQL Editor > Run,
-- apres setup.sql et portail.sql).
--  * kind = 'nouveau' : content = JSON {title, subject, year, summary, body}, target = nom du fichier.
--  * A l'acceptation, le fichier content/cours/<target>.md est CREE ; refuse s'il existe deja.

alter table private.suggestions drop constraint if exists suggestions_kind_check;
alter table private.suggestions add constraint suggestions_kind_check
  check (kind in ('cours', 'reglement', 'nouveau'));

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
  c jsonb;
  cur text;
  fm text;
  newtext text;
  yr int;
  body jsonb;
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

  path := case s.kind when 'reglement' then 'content/reglement.json' else 'content/cours/' || s.target || '.md' end;
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);

  if s.kind = 'nouveau' then
    if r.status = 200 then
      return jsonb_build_object('error', 'Un cours portant ce nom existe déjà : rien n''a été écrasé.');
    elsif r.status <> 404 then
      return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
    end if;
    begin
      c := s.content::jsonb;
    exception when others then
      return jsonb_build_object('error', 'Proposition invalide (JSON).');
    end;
    if char_length(btrim(coalesce(c->>'title', ''))) not between 2 and 120 then
      return jsonb_build_object('error', 'Titre manquant ou trop long.');
    end if;
    if coalesce(c->>'subject', '') not in ('Métamorphose', 'Sortilège', 'Défense contre les forces du mal', 'Potions',
        'Botanique', 'Histoire de la magie', 'Divination', 'Étude des créatures magiques', 'Étude moldue') then
      return jsonb_build_object('error', 'Discipline inconnue.');
    end if;
    begin
      yr := coalesce((c->>'year')::int, 0);
    exception when others then
      yr := 0;
    end;
    if yr not between 0 and 7 then yr := 0; end if;
    if char_length(btrim(coalesce(c->>'body', ''))) < 1 then
      return jsonb_build_object('error', 'Le contenu du cours est vide.');
    end if;
    -- to_jsonb(texte)::text donne une chaine entre guillemets, valide en YAML
    newtext := '---' || E'\n' ||
      'title: ' || to_jsonb(btrim(c->>'title'))::text || E'\n' ||
      'subject: ' || to_jsonb(c->>'subject')::text || E'\n' ||
      'year: ' || yr || E'\n' ||
      'summary: ' || to_jsonb(btrim(coalesce(c->>'summary', '')))::text || E'\n' ||
      'author: ' || to_jsonb(s.author)::text || E'\n' ||
      'date: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---\n\n' ||
      btrim(replace(c->>'body', E'\r\n', E'\n'), E' \n') || E'\n';
    body := jsonb_build_object(
      'message', 'Nouveau cours #' || s.id || ' de ' || s.author || ', validé par ' || who || ' : ' || path,
      'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
      'branch', 'main');
  else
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
    body := jsonb_build_object(
      'message', 'Suggestion #' || s.id || ' de ' || s.author || ', validée par ' || who || ' : ' || path,
      'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
      'sha', j->>'sha',
      'branch', 'main');
  end if;

  r := extensions.http(('PUT', url, hdrs, 'application/json', body::text)::extensions.http_request);
  if r.status not in (200, 201) then
    update private.suggestions set error = 'GitHub HTTP ' || r.status where id = s.id;
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'accepted', decided_at = now(), decided_by = who, error = null where id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_staff_accept(text, text, bigint) from public, authenticated;
grant execute on function public.rw_staff_accept(text, text, bigint) to anon;
notify pgrst, 'reload schema';
