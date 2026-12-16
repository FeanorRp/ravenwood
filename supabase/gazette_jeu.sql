-- Ravenwood : publier une Gazette dans le jeu (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_numeros.sql).
--  * L'Atelier envoie le GIF (ou PNG) de la gazette ; la fonction l'ecrit dans le depot GitHub
--    (content/gazette/<date>-<journal>.gif) et ajoute l'edition en tete de content/gazette/editions.json.
--  * GitHub Pages republie le site (1 a 2 minutes) ; le serveur du jeu lit gazette/editions.json.
--  * Reserve au mot de passe Gazette et au Ministere (pas au code professeur).
--  * Une publication par minute au plus ; 30 editions gardees dans editions.json (les images restent
--    dans l'historique du depot).

create or replace function public.rw_gazette_publish(p_role text, p_name text, p_secret text, p_journal text,
                                                     p_num text, p_title text, p_ticker text,
                                                     p_image text, p_mime text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  ext text;
  fname text;
  img text;
  r extensions.http_response;
  j jsonb;
  cur jsonb := '[]'::jsonb;
  sha text;
  entry jsonb;
  lines jsonb;
  last_pub timestamptz;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
    who := 'Gazette';
  elsif p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
    who := btrim(coalesce(p_name, ''));
  else
    err := 'Publication réservée à la Gazette et au Ministère.';
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;

  if p_journal not in ('sorcier', 'gothique', 'poudlard') then
    return jsonb_build_object('error', 'Journal inconnu.');
  end if;
  ext := case p_mime when 'image/gif' then 'gif' when 'image/png' then 'png' end;
  if ext is null then
    return jsonb_build_object('error', 'Format d''image refusé (GIF ou PNG).');
  end if;
  img := regexp_replace(coalesce(p_image, ''), '^data:[^,]*,', '');
  if char_length(img) < 100 or char_length(img) > 8000000 then
    return jsonb_build_object('error', 'Image vide ou trop lourde (6 Mo au plus).');
  end if;
  if img !~ '^[A-Za-z0-9+/=\s]+$' then
    return jsonb_build_object('error', 'Image illisible (base64).');
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 200 then
    return jsonb_build_object('error', 'Titre manquant ou trop long.');
  end if;

  select to_timestamp(value::bigint) into last_pub from private.settings where key = 'gz_last_publish';
  if last_pub is not null and last_pub > now() - interval '60 seconds' then
    return jsonb_build_object('error', 'Une gazette vient d''être publiée : attends une minute.');
  end if;
  -- Bandeau defilant : 10 lignes de 160 caracteres au plus.
  select coalesce(jsonb_agg(l), '[]'::jsonb) into lines from (
    select left(btrim(x), 160) as l from regexp_split_to_table(coalesce(p_ticker, ''), E'\n') as x
     where btrim(x) <> '' limit 10) s;

  fname := to_char(now() at time zone 'Europe/Paris', 'YYYYMMDD-HH24MISS') || '-' || p_journal || '.' || ext;

  -- 1. l'image
  begin
    r := private.gh('PUT', '/contents/content/gazette/' || fname, jsonb_build_object(
      'message', 'Gazette ' || coalesce(nullif(btrim(p_num), ''), '') || ' publiée dans le jeu par ' || who,
      'content', regexp_replace(img, '\s', '', 'g'), 'branch', 'main'));
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status not in (200, 201) then
    return jsonb_build_object('error', private.gh_err('image', r.status));
  end if;

  -- 2. la liste des editions
  begin
    r := private.gh('GET', '/contents/content/gazette/editions.json?ref=main', null);
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status = 200 then
    j := r.content::jsonb;
    sha := j->>'sha';
    begin
      cur := private.b64_text(j->>'content')::jsonb;
      if jsonb_typeof(cur) <> 'array' then cur := '[]'::jsonb; end if;
    exception when others then
      cur := '[]'::jsonb;
    end;
  elsif r.status <> 404 then
    return jsonb_build_object('error', private.gh_err('editions', r.status));
  end if;

  entry := jsonb_build_object(
    'id', fname, 'image', 'gazette/' || fname, 'journal', p_journal,
    'num', left(btrim(coalesce(p_num, '')), 20), 'title', left(btrim(p_title), 200),
    'ticker', lines, 'date', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', who);
  select jsonb_agg(z.e order by z.o) into cur from (
    select s.e, s.o from (select entry as e, 0::bigint as o
                          union all
                          select t.e, t.ord from jsonb_array_elements(cur) with ordinality as t(e, ord)) s
     where s.o = 0 or s.e->>'id' is distinct from entry->>'id'
     order by s.o limit 30) z;

  begin
    r := private.gh('PUT', '/contents/content/gazette/editions.json', jsonb_strip_nulls(jsonb_build_object(
      'message', 'Gazette : nouvelle édition dans le jeu (' || left(btrim(p_title), 60) || ')',
      'content', private.text_b64(jsonb_pretty(cur)), 'sha', sha, 'branch', 'main')));
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status not in (200, 201) then
    return jsonb_build_object('error', private.gh_err('editions', r.status));
  end if;
  -- Le delai d'une minute ne compte qu'apres une publication reussie.
  insert into private.settings values ('gz_last_publish', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true, 'id', fname);
end;
$$;

revoke all on function public.rw_gazette_publish(text, text, text, text, text, text, text, text, text) from public, authenticated;
grant execute on function public.rw_gazette_publish(text, text, text, text, text, text, text, text, text) to anon;
notify pgrst, 'reload schema';
