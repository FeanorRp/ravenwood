-- Ravenwood : branches Vol et Surveillants, plus de titre Assistant / Stagiaire.
-- A coller une fois dans Supabase > SQL Editor > Run.

-- Les cartes "A definir" qui portaient le titre Assistant deviennent "Professeur".
update private.profs set title = 'Professeur', updated_at = now()
 where name = 'À définir' and title in ('Assistant', 'Assistante', 'Stagiaire');

-- Une carte "A definir" pour le professeur de vol et une pour le surveillant (pas de doublon si relance).
insert into private.profs (subject, name, title, house, pos, updated_by)
select v.subject, 'À définir', v.title, '', 0, 'modele'
from (values ('Vol', 'Professeur de vol'), ('Surveillants', 'Surveillant')) as v(subject, title)
where not exists (select 1 from private.profs p where p.subject = v.subject);

select subject, title, count(*) from private.profs
 where subject in ('Vol', 'Surveillants') or (name = 'À définir' and title = 'Professeur')
 group by subject, title order by subject;
