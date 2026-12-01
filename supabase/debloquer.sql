-- Ravenwood : debloquer les connexions apres "Trop de tentatives".
-- A coller dans Supabase > SQL Editor, puis Run.

-- 1. Voir qui s'est trompe dans les 15 dernieres minutes (par adresse IP et par type de code).
select kind, ip, count(*) as echecs, max(at) as dernier
  from private.attempts
 where not ok and at > now() - interval '15 minutes'
 group by kind, ip
 order by echecs desc;

-- 2. Debloquer (efface les echecs enregistres ; les codes ne changent pas).
delete from private.attempts where not ok;
