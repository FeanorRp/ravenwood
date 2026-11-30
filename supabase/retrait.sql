-- Ravenwood : retrait d'un cours par le staff (a coller une fois dans Supabase > SQL Editor > Run,
-- apres setup.sql, portail.sql et nouveaux_cours.sql).
--  * Le fichier n'est PAS supprime : son en-tete recoit "retire: true" et le site ne l'affiche plus.
--    Pour le restaurer : retirer cette ligne du fichier dans le depot GitHub.
--  * Le retrait est inscrit dans l'historique (kind 'retrait', valide par le nom du staff).
--  * Les suggestions en attente sur ce cours sont refusees automatiquement.

alter table private.suggestions drop constraint if exists suggestions_kind_check;
alter table private.suggestions add constraint suggestions_kind_check
  check (kind in ('cours', 'reglement', 'nouveau', 'retrait'));

create or replace function public.rw_staff_remove(p_name text, p_password text, p_target text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  token text;
  path text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  j jsonb;
  cur text;
  fm text;
  rest text;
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
  if p_target is null or p_target !~ '^[a-z0-9][a-z0-9-]{0,99}$' then
    return jsonb_build_object('error', 'Cours invalide.');
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 1000 then
    return jsonb_build_object('error', 'Indique la raison du retrait.');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    return jsonb_build_object('error', 'Jeton GitHub absent du Vault (rw_github_token).');
  end if;

  path := 'content/cours/' || p_target || '.md';
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);
  if r.status = 404 then
    return jsonb_build_object('error', 'Cours introuvable.');
  elsif r.status <> 200 then
    return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
  end if;
  j := r.content::jsonb;
  cur := replace(convert_from(decode(replace(j->>'content', E'\n', ''), 'base64'), 'UTF8'), E'\r\n', E'\n');
  fm := substring(cur from '^(---\n.*?\n---)');
  if fm is null then
    return jsonb_build_object('error', 'En-tête du cours introuvable.');
  end if;
  rest := substring(cur from char_length(fm) + 1);
  fm := regexp_replace(fm, '\nretire:[^\n]*', '', 'g');
  fm := regexp_replace(fm, '\n---$', E'\nretire: true\n---');
  newtext := fm || rest;

  r := extensions.http(('PUT', url, hdrs, 'application/json',
         jsonb_build_object(
           'message', 'Cours retiré par ' || who || ' : ' || path || ' (' || btrim(p_reason) || ')',
           'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
           'sha', j->>'sha',
           'branch', 'main')::text)::extensions.http_request);
  if r.status not in (200, 201) then
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'rejected', decided_at = now(), decided_by = who,
         error = 'Cours retiré'
   where status = 'pending' and kind = 'cours' and target = p_target;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('retrait', p_target, who, btrim(p_reason), '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_staff_remove(text, text, text, text) from public, authenticated;
grant execute on function public.rw_staff_remove(text, text, text, text) to anon;
notify pgrst, 'reload schema';
