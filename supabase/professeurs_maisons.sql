-- Ravenwood : ajoute la maison "Corps enseignant" (carte aux couleurs des 4 maisons).
-- A coller une fois dans Supabase > SQL Editor > Run (apres professeurs.sql).

create or replace function public.rw_profs_save(p_name text, p_password text, p_id bigint, p_subject text, p_pname text,
                                                p_title text, p_house text, p_bio text, p_portrait text, p_pos int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  new_id bigint;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if char_length(btrim(coalesce(p_pname, ''))) not between 1 and 60
     or char_length(btrim(coalesce(p_subject, ''))) not between 1 and 60
     or char_length(coalesce(p_title, '')) > 80
     or char_length(coalesce(p_bio, '')) > 700
     or coalesce(p_house, '') not in ('', 'Gryffondor', 'Poufsouffle', 'Serdaigle', 'Serpentard', 'Corps enseignant')
     or coalesce(p_pos, 0) not between 0 and 999 then
    return jsonb_build_object('error', 'Champs invalides.');
  end if;
  if coalesce(p_portrait, '') <> '' and (char_length(p_portrait) > 1000000
     or p_portrait !~ '^data:image/(jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$') then
    return jsonb_build_object('error', 'Portrait invalide ou trop lourd.');
  end if;
  if p_id is null then
    if (select count(*) from private.profs) >= 200 then
      return jsonb_build_object('error', 'Trop de cartes (200 au maximum).');
    end if;
    insert into private.profs (subject, name, title, house, bio, portrait, pos, updated_by)
    values (btrim(p_subject), btrim(p_pname), btrim(coalesce(p_title, '')), coalesce(p_house, ''), btrim(coalesce(p_bio, '')),
            coalesce(p_portrait, ''), coalesce(p_pos, 0), btrim(p_name))
    returning id into new_id;
  else
    update private.profs set subject = btrim(p_subject), name = btrim(p_pname), title = btrim(coalesce(p_title, '')),
           house = coalesce(p_house, ''), bio = btrim(coalesce(p_bio, '')), portrait = coalesce(p_portrait, ''),
           pos = coalesce(p_pos, 0), updated_at = now(), updated_by = btrim(p_name)
     where id = p_id
    returning id into new_id;
    if new_id is null then
      return jsonb_build_object('error', 'Carte introuvable (déjà supprimée ?).');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'id', new_id);
end;
$$;

revoke all on function public.rw_profs_save(text, text, bigint, text, text, text, text, text, text, int) from public, authenticated;
grant execute on function public.rw_profs_save(text, text, bigint, text, text, text, text, text, text, int) to anon;
notify pgrst, 'reload schema';
