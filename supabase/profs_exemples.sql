-- Ravenwood : cartes "a definir" pour remplir le Corps enseignant (a coller une fois dans Supabase > SQL Editor > Run).
-- Cree : 3 cartes a la Direction, 2 par discipline, et par maison 1 directeur de maison, 2 prefets, 4 delegues.
-- Toutes sans image, nom "A definir" : il suffit ensuite de les modifier sur le site (Ministere > Modifier).
-- Relancer le fichier ne cree pas de doublons (les cartes "a definir" deja presentes sont d'abord supprimees).

delete from private.profs where updated_by = 'modele' and name = 'À définir';

insert into private.profs (subject, name, title, house, pos, updated_by)
select x.subject, 'À définir', x.title, x.house, x.pos, 'modele'
from (
  select d.subject, d.title, d.house, d.pos
  from (values ('Direction de l''école', 'Directeur', '', 0),
               ('Direction de l''école', 'Directeur adjoint', '', 1),
               ('Direction de l''école', 'Directeur adjoint', '', 2)) as d(subject, title, house, pos)
  union all
  select s.subject, r.title, '', r.pos
  from unnest(array['Métamorphose', 'Sortilège', 'Défense contre les forces du mal', 'Potions', 'Botanique',
                    'Histoire de la magie', 'Divination', 'Étude des créatures magiques', 'Étude moldue']) as s(subject)
  cross join (values ('Professeur titulaire', 0), ('Assistant', 1)) as r(title, pos)
  union all
  select 'Maison ' || h.house, r.title, h.house, r.pos
  from unnest(array['Gryffondor', 'Poufsouffle', 'Serdaigle', 'Serpentard']) as h(house)
  cross join (values ('Directeur de maison', 0), ('Préfet', 1), ('Préfet', 2),
                     ('Délégué', 3), ('Délégué', 4), ('Délégué', 5), ('Délégué', 6)) as r(title, pos)
) as x;

-- Retire le portrait de la carte Gryffondor dont le nom commence par E (demande du 01/12).
-- Pour verifier avant : select id, name, subject from private.profs where house = 'Gryffondor' and name ilike 'e%';
update private.profs set portrait = '', updated_at = now()
 where house = 'Gryffondor' and name ilike 'e%' and portrait <> '';

select count(*) as cartes_a_definir from private.profs where updated_by = 'modele';
