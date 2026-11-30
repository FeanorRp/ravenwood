-- Ravenwood : numeros de Gazette partages (a coller une fois dans Supabase > SQL Editor > Run, apres gazette.sql).
--  * Un compteur par journal (la Gazette du Sorcier, ses deux styles partagent le meme).
--  * L'atelier lit le dernier numero pour proposer le suivant, et le reserve au telechargement.
--  * Accessible avec le mot de passe Gazette, le code professeur ou le mot de passe du Ministere.

create or replace function public.rw_gazette_number(p_role text, p_name text, p_secret text, p_journal text,
                                                    p_take boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  k text;
  n int;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
  elsif p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_journal not in ('sorcier', 'gothique', 'poudlard') then
    return jsonb_build_object('error', 'Journal inconnu.');
  end if;
  k := 'gz_num_' || case p_journal when 'poudlard' then 'poudlard' else 'sorcier' end;
  if p_take then
    insert into private.settings values (k, '1') on conflict (key) do update set value = (private.settings.value::int + 1)::text
      returning value::int into n;
  else
    select coalesce((select value::int from private.settings where key = k), 0) into n;
  end if;
  return jsonb_build_object('last', n);
end;
$$;

-- Le staff peut fixer le dernier numero (ex. reprendre la numerotation d'une gazette deja commencee).
create or replace function public.rw_gazette_set_number(p_name text, p_password text, p_journal text, p_last int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_journal not in ('sorcier', 'poudlard') or p_last not between 0 and 100000 then
    return jsonb_build_object('error', 'Valeur invalide.');
  end if;
  insert into private.settings values ('gz_num_' || p_journal, p_last::text) on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_gazette_number(text, text, text, text, boolean) from public, authenticated;
revoke all on function public.rw_gazette_set_number(text, text, text, int) from public, authenticated;
grant execute on function public.rw_gazette_number(text, text, text, text, boolean) to anon;
grant execute on function public.rw_gazette_set_number(text, text, text, int) to anon;
notify pgrst, 'reload schema';
