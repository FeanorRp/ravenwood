-- Ravenwood : retirer une Gazette publiee (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_jeu.sql).
--  * Reserve au Ministere (staff).
--  * Enleve l'edition de content/gazette/editions.json puis supprime son image du depot.
--    Le jeu et le site ne l'affichent plus apres la republication (1 a 2 minutes).
--  * L'image reste dans l'historique git du depot (seul un nettoyage manuel l'en retire).

create or replace function public.rw_gazette_remove(p_name text, p_password text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  r extensions.http_response;
  j jsonb;
  cur jsonb;
  nxt jsonb;
  sha text;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if coalesce(p_id, '') !~ '^[0-9]{8}-[0-9]{6}-[a-z]+\.(gif|png)$' then
    return jsonb_build_object('error', 'Edition inconnue.');
  end if;

  -- 1. la liste des editions
  begin
    r := private.gh('GET', '/contents/content/gazette/editions.json?ref=main', null);
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status <> 200 then
    return jsonb_build_object('error', private.gh_err('editions', r.status));
  end if;
  j := r.content::jsonb;
  sha := j->>'sha';
  begin
    cur := private.b64_text(j->>'content')::jsonb;
    if jsonb_typeof(cur) <> 'array' then cur := '[]'::jsonb; end if;
  exception when others then
    cur := '[]'::jsonb;
  end;
  select coalesce(jsonb_agg(t.e order by t.ord), '[]'::jsonb) into nxt
    from jsonb_array_elements(cur) with ordinality as t(e, ord) where t.e->>'id' is distinct from p_id;
  if jsonb_array_length(nxt) <> jsonb_array_length(cur) then
    begin
      r := private.gh('PUT', '/contents/content/gazette/editions.json', jsonb_build_object(
        'message', 'Gazette : edition retiree (' || p_id || ') par ' || btrim(coalesce(p_name, '')),
        'content', private.text_b64(jsonb_pretty(nxt)), 'sha', sha, 'branch', 'main'));
    exception when others then
      return jsonb_build_object('error', SQLERRM);
    end;
    if r.status not in (200, 201) then
      return jsonb_build_object('error', private.gh_err('editions', r.status));
    end if;
  end if;

  -- 2. l'image (absente : deja supprimee, ce n'est pas une erreur)
  begin
    r := private.gh('GET', '/contents/content/gazette/' || p_id || '?ref=main', null);
    if r.status = 200 then
      r := private.gh('DELETE', '/contents/content/gazette/' || p_id, jsonb_build_object(
        'message', 'Gazette : image retiree (' || p_id || ')', 'sha', r.content::jsonb->>'sha', 'branch', 'main'));
      if r.status not in (200, 201) then
        return jsonb_build_object('error', private.gh_err('image', r.status));
      end if;
    end if;
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_gazette_remove(text, text, text) from public, authenticated;
grant execute on function public.rw_gazette_remove(text, text, text) to anon;
notify pgrst, 'reload schema';
