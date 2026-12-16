-- Ravenwood : tester le webhook Discord depuis l'Atelier (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_programme.sql).
--  * Reserve au Ministere (staff).
--  * Envoie un message d'essai dans le salon du webhook enregistre ; rien n'est publie en jeu.
--  * Un essai toutes les 10 secondes au plus.

create or replace function public.rw_gazette_test_webhook(p_name text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  hook text;
  last_try timestamptz;
  r extensions.http_response;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  select value into hook from private.settings where key = 'discord_webhook';
  if coalesce(hook, '') = '' then
    return jsonb_build_object('error', 'Aucun webhook enregistré.');
  end if;
  select to_timestamp(value::bigint) into last_try from private.settings where key = 'gz_last_hooktest';
  if last_try is not null and last_try > now() - interval '10 seconds' then
    return jsonb_build_object('error', 'Attends quelques secondes avant un nouvel essai.');
  end if;
  insert into private.settings values ('gz_last_hooktest', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
    r := extensions.http(('POST', hook, array[]::extensions.http_header[], 'application/json',
      jsonb_build_object('username', 'La Gazette',
        'content', 'Message d''essai de l''Atelier (par ' || btrim(coalesce(p_name, '')) || ') : les prochaines gazettes seront annoncées ici.')::text)::extensions.http_request);
  exception when others then
    return jsonb_build_object('error', 'Discord injoignable : ' || SQLERRM);
  end;
  if r.status not between 200 and 299 then
    return jsonb_build_object('error', 'Discord a refusé le message (code ' || r.status ||
      case when r.status in (401, 404) then ' : webhook supprimé ou invalide' else '' end || ').');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_gazette_test_webhook(text, text) from public, authenticated;
grant execute on function public.rw_gazette_test_webhook(text, text) to anon;
notify pgrst, 'reload schema';
