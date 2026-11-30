-- Ravenwood : l'Atelier Gazette n'est plus ouvert aux professeurs (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_numeros.sql). Seuls le mot de passe Gazette et le Ministere de la Magie gardent l'acces aux numeros.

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
    return jsonb_build_object('error', 'Accès réservé à la Gazette et au Ministère de la Magie.');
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

revoke all on function public.rw_gazette_number(text, text, text, text, boolean) from public, authenticated;
grant execute on function public.rw_gazette_number(text, text, text, text, boolean) to anon;
notify pgrst, 'reload schema';
