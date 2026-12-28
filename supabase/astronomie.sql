-- Ajoute la discipline Astronomie aux fonctions qui verifient la discipline d'un cours.
-- Modifie seulement la liste dans les fonctions installees ; une seule transaction.
begin;
do $$
declare r record; d text; n int := 0;
begin
  for r in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname in ('public', 'private')
             and p.prosrc like '%''Divination'', ''Étude des créatures magiques''%'
             and p.prosrc not like '%''Astronomie''%'
  loop
    d := replace(pg_get_functiondef(r.oid), '''Divination'', ''Étude des créatures magiques''',
                 '''Divination'', ''Astronomie'', ''Étude des créatures magiques''');
    execute d;
    n := n + 1;
  end loop;
  raise notice 'Fonctions mises a jour : %', n;
end $$;
commit;
