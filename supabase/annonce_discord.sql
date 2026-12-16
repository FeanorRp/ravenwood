-- Ravenwood : envoyer l'annonce de l'accueil sur Discord (a coller une fois dans Supabase > SQL Editor > Run,
-- apres infos_signalements.sql et gazette_programme.sql).
--  * Reserve au Ministere (staff).
--  * Envoie l'annonce enregistree dans le salon du webhook de la Gazette, sans mention @everyone / @here.
--  * Un envoi toutes les 30 secondes au plus.

create or replace function public.rw_staff_announce_discord(p_name text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  hook text;
  a jsonb;
  last_try timestamptz;
  txt text;
  r extensions.http_response;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  select value into hook from private.settings where key = 'discord_webhook';
  if coalesce(hook, '') = '' then
    return jsonb_build_object('error', 'Aucun webhook enregistré (Atelier Gazette).');
  end if;
  select value::jsonb into a from private.settings where key = 'announce';
  if a is null or coalesce(a->>'text', '') = '' then
    return jsonb_build_object('error', 'Aucune annonce enregistrée.');
  end if;
  select to_timestamp(value::bigint) into last_try from private.settings where key = 'an_last_discord';
  if last_try is not null and last_try > now() - interval '30 seconds' then
    return jsonb_build_object('error', 'Attends quelques secondes avant un nouvel envoi.');
  end if;
  insert into private.settings values ('an_last_discord', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  txt := '**Annonce du Ministère**' || E'\n' || (a->>'text') ||
    case when coalesce(a->>'until', '') <> '' then E'\n' || '_(jusqu''au ' || to_char((a->>'until')::date, 'DD/MM/YYYY') || ')_' else '' end;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
    r := extensions.http(('POST', hook, array[]::extensions.http_header[], 'application/json',
      jsonb_build_object('username', 'Ministère de la Magie', 'content', left(txt, 1900),
                         'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb))::text)::extensions.http_request);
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

revoke all on function public.rw_staff_announce_discord(text, text) from public, authenticated;
grant execute on function public.rw_staff_announce_discord(text, text) to anon;
notify pgrst, 'reload schema';
