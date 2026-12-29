-- Galerie « Ouidah vue par vous » : photos des visiteurs des Vodun Days. Page /galerie, route /api/galerie, écran « Photos ».
-- photos : une ligne par photo ; les fichiers sont sur Cloudflare R2 (depot/<id>, hd/<id>.jpg, v/<id>-1600.webp, v/<id>-640.webp).
--   Le prénom et le pays affichés sont ceux du pass : ils ne sont pas recopiés, l'effacement du pass emporte la photo.
--   grande : le jour dont elle est l'image ; foyer_x, foyer_y : son point sujet, en pourcentage de l'image, gardé visible sur chaque écran.
--   pass_id vide : photo d'Ouidah Heritage Tour. États : TRANSITIONS_PHOTO, src/lib/serveur/galerie/regles.ts.
-- photos_signalements : une ligne par photo et par connexion, pour ne compter chacun qu'une fois.
-- photos_fichiers : fichiers R2 à effacer, inscrits par la base dès qu'une photo disparaît, quel que soit le chemin (son auteur,
--   l'effacement de ses données, la purge des 3 ans) ; src/lib/serveur/galerie/effacement.ts les enlève de R2.
-- anonymiser_services efface déjà les pass de la personne : la clé étrangère en cascade emporte ses photos, rien à y ajouter.
-- Additive et rejouable. À appliquer juste avant la mise en ligne du code. HT et GCF : à faire relire par un locuteur.
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  cree_le timestamptz not null default now(),
  pass_id uuid references public.passes(id) on delete cascade,
  depose_par uuid references public.equipe_profils(id) on delete set null,
  etat text not null default 'depot' check (etat in ('depot','recue','publiee','refusee','retiree')),
  octets integer not null check (octets between 1 and 15000000),
  jour date,
  lieu text check (lieu ~ '^[a-z]{2,20}$'),
  mot text check (char_length(mot) between 1 and 140),
  communication boolean not null default false,
  accord_le timestamptz,
  largeur integer check (largeur > 0),
  hauteur integer check (hauteur > 0),
  couleur integer check (couleur between 0 and 16777215),
  vignette text check (char_length(vignette) between 1 and 4000),
  empreinte text check (empreinte ~ '^[0-9a-f]{16}$'),
  alertes text[] not null default '{}' check (alertes <@ array['floue','sombre','petite','double']),
  motifs text[] not null default '{}' check (motifs <@ array['personne','ceremonie','enfant','autre']),
  signale_le timestamptz,
  publiee_le timestamptz,
  decide_le timestamptz,
  decide_par uuid references public.equipe_profils(id) on delete set null,
  decide_oht boolean,
  grande date,
  foyer_x smallint not null default 50 check (foyer_x between 0 and 100),
  foyer_y smallint not null default 40 check (foyer_y between 0 and 100),
  prevenu_le timestamptz,
  image_prevenue_le timestamptz,
  ip_hash text not null,
  constraint photos_controlee check (etat = 'depot' or num_nulls(accord_le, largeur, hauteur, couleur, vignette, empreinte) = 0),
  constraint photos_publiee check (etat <> 'publiee' or publiee_le is not null),
  constraint photos_grande_publiee check (grande is null or etat = 'publiee')
);
create index if not exists photos_publiees on public.photos (publiee_le desc, id) where etat = 'publiee';
create index if not exists photos_file on public.photos (etat, cree_le);
create index if not exists photos_pass on public.photos (pass_id, cree_le);
create index if not exists photos_ip on public.photos (ip_hash, cree_le);
create unique index if not exists photos_grande on public.photos (grande) where grande is not null;
create table if not exists public.photos_signalements (
  photo_id uuid not null references public.photos(id) on delete cascade,
  ip_hash text not null,
  cree_le timestamptz not null default now(),
  primary key (photo_id, ip_hash)
);
create index if not exists photos_signalements_ip on public.photos_signalements (ip_hash, cree_le);
create table if not exists public.photos_fichiers (
  fichier text primary key check (fichier ~ '^(depot|hd|v)/[0-9a-f-]{36}(\.jpg|-1600\.webp|-640\.webp)?$'),
  cree_le timestamptz not null default now()
);
alter table public.photos enable row level security;
alter table public.photos_signalements enable row level security;
alter table public.photos_fichiers enable row level security;
revoke all on public.photos, public.photos_signalements, public.photos_fichiers from public, anon, authenticated;
grant select, insert, update, delete on public.photos, public.photos_fichiers to service_role;
grant select on public.photos_signalements to service_role;

drop trigger if exists etats_transitions on public.photos;
create trigger etats_transitions before update of etat on public.photos for each row
  execute function public.etats_transitions('etat', '{"depot":["recue"],"recue":["publiee","refusee"],"publiee":["retiree","recue"],"refusee":["publiee"],"retiree":["publiee"]}');

-- 30 photos par pass et par jour, 600 par heure et par connexion (toute une place partage parfois un même réseau). Les photos de
-- l'équipe ne sont pas comptées.
create or replace function public.limiter_photos() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.pass_id is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('photo-pass:'||new.pass_id::text,0));
  if (select count(*) from photos where pass_id=new.pass_id and cree_le>=now()-interval '24 hours')>=30 then raise exception 'limite'; end if;
  perform pg_advisory_xact_lock(hashtextextended('photo-ip:'||new.ip_hash,0));
  if (select count(*) from photos where ip_hash=new.ip_hash and pass_id is not null and cree_le>=now()-interval '1 hour')>=600 then raise exception 'limite'; end if;
  return new;
end; $$;
drop trigger if exists limiter_photos on public.photos;
create trigger limiter_photos before insert on public.photos for each row execute function public.limiter_photos();

-- Une photo qui n'est plus publiée n'est plus l'image d'un jour.
create or replace function public.photos_sans_grande() returns trigger language plpgsql set search_path=public as $$
begin
  if new.etat<>'publiee' then new.grande:=null; end if;
  return new;
end; $$;
drop trigger if exists photos_sans_grande on public.photos;
create trigger photos_sans_grande before update of etat on public.photos for each row execute function public.photos_sans_grande();

create or replace function public.photos_a_effacer() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into photos_fichiers(fichier)
    select 'depot/'||old.id::text where tg_op='DELETE' or (old.etat='depot' and new.etat<>'depot')
    union all select x from unnest(array['hd/'||old.id::text||'.jpg','v/'||old.id::text||'-1600.webp','v/'||old.id::text||'-640.webp']) x where tg_op='DELETE'
  on conflict do nothing;
  return null;
end; $$;
drop trigger if exists photos_a_effacer on public.photos;
create trigger photos_a_effacer after delete or update of etat on public.photos for each row execute function public.photos_a_effacer();

-- La galerie en une lecture. Noms courts : la liste part sur des téléphones. La première tranche ajoute les images du jour plus
-- anciennes, pour que la page puisse toujours nommer leur auteur.
create or replace function public.galerie_publique(p_debut integer, p_limite integer) returns jsonb language sql stable security definer set search_path=public as $$
  with pub as (select * from photos where etat='publiee'),
  tranche as (select id from pub order by publiee_le desc, id limit least(greatest(p_limite,0),600) offset greatest(p_debut,0))
  select jsonb_build_object(
    'total',(select count(*) from pub),
    'pays',(select count(distinct p.pays) from pub join passes p on p.id=pub.pass_id),
    'jours',coalesce((select jsonb_object_agg(jour,n) from (select jour,count(*) n from pub where jour is not null group by jour) x),'{}'::jsonb),
    'grandes',coalesce((select jsonb_object_agg(grande,jsonb_build_array(id,foyer_x,foyer_y)) from pub where grande is not null),'{}'::jsonb),
    'photos',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'p',coalesce(p.prenom,''),'c',coalesce(p.pays,''),'j',f.jour,'l',f.lieu,'m',f.mot,
        'w',f.largeur,'h',f.hauteur,'k',f.couleur,'v',f.vignette,'t',floor(extract(epoch from f.publiee_le)),'o',case when f.pass_id is null then 1 else 0 end) order by f.publiee_le desc, f.id)
      from pub f left join passes p on p.id=f.pass_id where f.id in (select id from tranche) or (p_debut=0 and f.grande is not null)),'[]'::jsonb));
$$;

-- Vrai si une autre photo est la même à 4 bits près sur 64 (recadrage léger, nouvelle compression).
create or replace function public.photo_double(p_id uuid, p_empreinte text) returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from photos where id<>p_id and etat<>'depot' and bit_count(('x'||empreinte)::bit(64) # ('x'||p_empreinte)::bit(64))<=4);
$$;

-- Un signalement par photo et par connexion, 30 par jour et par connexion. Au troisième, la photo quitte la galerie et revient à
-- l'équipe. Faux si la photo n'est pas publiée.
create or replace function public.photo_signaler(p_id uuid, p_motif text, p_ip text) returns boolean language plpgsql security definer set search_path=public as $$
declare v_photo photos;
begin
  perform pg_advisory_xact_lock(hashtextextended('photo-signal:'||p_ip,0));
  select * into v_photo from photos where id=p_id and etat='publiee' for update;
  if not found then return false; end if;
  if (select count(*) from photos_signalements where ip_hash=p_ip and cree_le>=now()-interval '24 hours')>=30 then raise exception 'limite'; end if;
  insert into photos_signalements(photo_id,ip_hash) values(p_id,p_ip) on conflict do nothing;
  if not found then return true; end if;
  update photos set motifs=motifs||p_motif, signale_le=coalesce(signale_le,now()),
    etat=case when cardinality(motifs)>=2 then 'recue' else etat end where id=p_id;
  return true;
end; $$;

-- L'image d'un jour : une seule photo par jour, un seul jour par photo. p_jour vide : la photo cesse d'être une image du jour.
create or replace function public.photo_image_du_jour(p_id uuid, p_jour date) returns boolean language plpgsql security definer set search_path=public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('photo-grande',0));
  if not exists(select 1 from photos where id=p_id and etat='publiee') then return false; end if;
  update photos set grande=null where grande=p_jour and id<>p_id;
  update photos set grande=p_jour where id=p_id;
  return true;
end; $$;

-- Qui prévenir, une seule fois : la ligne n'est rendue qu'à la première demande. « Votre photo est en ligne » : un e-mail par
-- personne (adresse) et par jour, jamais deux fois pour la même photo. « Image du jour » : une fois par photo, à partir du jour choisi.
create or replace function public.photo_prevenir(p_id uuid, p_image boolean) returns table(email text, prenom text, langue text, jour date) language plpgsql security definer set search_path=public as $$
declare v_email text; v_jour date := (now() at time zone 'Africa/Porto-Novo')::date;
begin
  select p.email into v_email from photos f join passes p on p.id=f.pass_id where f.id=p_id and f.etat='publiee';
  if v_email is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('photo-courriel:'||v_email,0));
  if p_image then
    update photos set image_prevenue_le=now() where id=p_id and image_prevenue_le is null and grande<=v_jour;
  else
    if exists(select 1 from photos f join passes p on p.id=f.pass_id where p.email=v_email and (f.prevenu_le at time zone 'Africa/Porto-Novo')::date=v_jour) then return; end if;
    update photos set prevenu_le=now() where id=p_id and prevenu_le is null;
  end if;
  if not found then return; end if;
  return query select p.email,p.prenom,p.langue,f.grande from photos f join passes p on p.id=f.pass_id where f.id=p_id;
end; $$;

-- Purge du jour : dépôts jamais confirmés après 24 h, empreintes de connexion des signalements après 90 jours. Les photos des pass
-- de plus de 3 ans partent avec eux.
create or replace function public.purger_photos() returns void language sql security definer set search_path=public as $$
  delete from photos where etat='depot' and cree_le<now()-interval '24 hours';
  delete from photos_signalements where cree_le<now()-interval '90 days';
$$;

do $$ declare f text; begin
  foreach f in array array['limiter_photos()','photos_sans_grande()','photos_a_effacer()','galerie_publique(integer,integer)','photo_double(uuid,text)','photo_signaler(uuid,text,text)','photo_image_du_jour(uuid,date)','photo_prevenir(uuid,boolean)','purger_photos()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- Accès aux données : reprise de 20261228 à l'identique, avec les photos en plus.
create or replace function public.utiliser_acces_donnees(p_hash text,p_action text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_ac acces_donnees; v_d jsonb;
begin
  if p_action is distinct from 'export' then raise exception 'action'; end if;
  select * into v_ac from acces_donnees where jeton_hash=p_hash and envoye and expire_le>now() and consomme_le is null for update;
  if not found then raise exception 'jeton'; end if;
  -- Colonnes publiques explicites : aucun jeton, empreinte, note interne, identité d'agent ou secret passerelle.
  select jsonb_build_object(
    'email',v_ac.email,'exporte_le',now(),
    'clients',coalesce((select jsonb_agg(to_jsonb(x)) from (select nom,email,pays,langue,telephone from clients where lower(email)=v_ac.email) x),'[]'::jsonb),
    'demandes',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,cree_le,statut,intention,circuit,langue,dossier,reponses,nom,email,whatsapp,pays,message from demandes where lower(email)=v_ac.email) x),'[]'::jsonb),
    'devis',coalesce((select jsonb_agg(to_jsonb(x)) from (select v.id,v.cree_le,v.statut,v.lignes,v.montant,v.devise,v.valable_jusqu_au,v.note from devis v join demandes d on d.id=v.demande_id where lower(d.email)=v_ac.email and v.statut<>'brouillon') x),'[]'::jsonb),
    'reservations',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,cree_le,evenement,occurrence,formule_nom,quantite,montant,devise,statut,nom,email,telephone,paye_le,montant_recu from reservations where lower(email)=v_ac.email) x),'[]'::jsonb),
    'commandes',coalesce((select jsonb_agg(to_jsonb(x)) from (select reference,statut,lignes,contact,remise,message,devise,total_eur,cree_le from boutique_commandes where lower(contact->>'email')=v_ac.email) x),'[]'::jsonb),
    'lettre',coalesce((select jsonb_agg(to_jsonb(x)) from (select email,langue,sujets,consentement_le,desinscrit_le from abonnes_lettre where lower(email)=v_ac.email) x),'[]'::jsonb),
    'factures',coalesce((select jsonb_agg(to_jsonb(x)) from (select f.numero,f.cree_le,f.client,f.lignes,f.montant,f.devise,f.statut from factures f join demandes d on d.id=f.demande_id where lower(d.email)=v_ac.email) x),'[]'::jsonb),
    'avoirs',coalesce((select jsonb_agg(to_jsonb(x)) from (select a.numero,a.cree_le,a.montant,a.motif from avoirs a join factures f on f.id=a.facture_id join demandes d on d.id=f.demande_id where lower(d.email)=v_ac.email) x),'[]'::jsonb),
    'paiements',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.cree_le,p.mode,p.montant,p.etat from paiements_manuels p where p.devis_id in (select v.id from devis v join demandes d on d.id=v.demande_id where lower(d.email)=v_ac.email) or p.reservation_id in (select id from reservations where lower(email)=v_ac.email) or p.commande_id in (select id from boutique_commandes where lower(contact->>'email')=v_ac.email)) x),'[]'::jsonb),
    'courriels',coalesce((select jsonb_agg(to_jsonb(x)) from (select objet,corps,envoye_le from courriels_envoyes where lower(destinataire)=v_ac.email and statut='envoye') x),'[]'::jsonb),
    'courriels_recus',coalesce((select jsonb_agg(to_jsonb(x)) from (select recu_le,expediteur,nom,objet,texte,pieces from courriels_recus where lower(expediteur)=v_ac.email) x),'[]'::jsonb),
    'documents',coalesce((select jsonb_agg(to_jsonb(x)) from (select e.nom,e.type,e.type_mime,e.taille,e.cree_le from equipe_documents e join demandes d on d.id=e.demande_id where lower(d.email)=v_ac.email) x),'[]'::jsonb),
    'rendez_vous',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.nom,r.email,r.telephone,r.message,r.statut,c.debut,c.fin,c.mode,c.lieu from rendez_vous r join rdv_creneaux c on c.id=r.creneau_id where r.email=v_ac.email) x),'[]'::jsonb),
    'candidatures',coalesce((select jsonb_agg(to_jsonb(x)) from (select nom,email,organisation,activite,ville,site,message,statut,cree_le from candidatures_partenaires where email=v_ac.email) x),'[]'::jsonb),
    'pass',coalesce((select jsonb_agg(to_jsonb(x)) from (select cree_le,prenom,nom,telephone,email,pays,langue,choix,offres_le,accueilli_le from passes where email=lower(v_ac.email)) x),'[]'::jsonb),
    'photos',coalesce((select jsonb_agg(to_jsonb(x)) from (select f.id,f.cree_le,f.etat,f.jour,f.lieu,f.mot,f.accord_le,f.communication,f.publiee_le,f.largeur,f.hauteur from photos f join passes p on p.id=f.pass_id where p.email=lower(v_ac.email) and f.etat<>'depot' order by f.cree_le) x),'[]'::jsonb),
    'conversations',coalesce((select jsonb_agg(to_jsonb(x)) from (select c.cree_le,c.langue,c.mode,c.resume,c.contact_nom,c.contact_email,c.contact_whatsapp,c.contact_accord_le,
       coalesce((select jsonb_agg(jsonb_build_object('cree_le',m.cree_le,'auteur',m.auteur,'texte',m.texte) order by m.id) from conversation_messages m where m.conversation_id=c.id),'[]'::jsonb) messages
       from conversations c where lower(c.contact_email)=v_ac.email or c.demande_id in (select id from demandes where lower(email)=v_ac.email)) x),'[]'::jsonb)
  ) into v_d;
  update acces_donnees set consomme_le=now() where id=v_ac.id;
  return v_d;
end; $$;
revoke all on function public.utiliser_acces_donnees(text,text) from public,anon,authenticated;
grant execute on function public.utiliser_acces_donnees(text,text) to service_role;

-- Confidentialité : une ligne de plus dans « Ce que nous recueillons », la Mairie et Cloudflare pour les photos. Une seule fois,
-- sans toucher à ce que l'équipe a saisi.
create or replace function pg_temp.galerie_legal(v jsonb, ligne jsonb, dest text, maj text) returns jsonb language sql immutable as $f$
  select case when jsonb_typeof(v #> '{pages,/politique-de-confidentialite,sections}') = 'array' and position('Cloudflare' in v::text) = 0 then
    jsonb_set(jsonb_set(v, '{pages,/politique-de-confidentialite,sections}', (
      select jsonb_agg(case
        when s ->> 'id' in ('donnees','destinataires') and jsonb_typeof(s -> 'blocs') = 'array' then jsonb_set(s, '{blocs}', (
          select jsonb_agg(case
            when s ->> 'id' = 'donnees' and jsonb_typeof(b #> '{tableau,lignes}') = 'array' then jsonb_set(b, '{tableau,lignes}', (b #> '{tableau,lignes}') || jsonb_build_array(ligne))
            when s ->> 'id' = 'destinataires' and jsonb_typeof(b -> 'liste') = 'array' then jsonb_set(b, '{liste}', (b -> 'liste') || to_jsonb(dest))
            else b end order by m)
          from jsonb_array_elements(s -> 'blocs') with ordinality y(b, m)))
        else s end order by n)
      from jsonb_array_elements(v #> '{pages,/politique-de-confidentialite,sections}') with ordinality x(s, n))), '{miseAJour}', to_jsonb(maj))
  else v end
$f$;
update public.contenu_site c set valeur = pg_temp.galerie_legal(c.valeur, t.ligne, t.dest, t.maj), brouillon = pg_temp.galerie_legal(c.brouillon, t.ligne, t.dest, t.maj)
from (values
  ('legal', '["Vous partagez des photos dans la galerie « Ouidah vue par vous »", "Vos photos, sans le lieu GPS ni les autres informations cachées dans le fichier ; votre prénom et votre pays, affichés à côté ; le jour, le lieu et le mot que vous ajoutez ; vos accords", "Montrer vos photos dans la galerie, après un regard de notre équipe ; les utiliser dans les publications d''Ouidah Heritage Tour et de la Mairie de Ouidah seulement si vous cochez la case", "3 ans après la création de votre pass, ou moins : vous retirez une photo quand vous voulez depuis la galerie"]'::jsonb, 'Pour les photos de la galerie : la Mairie de Ouidah, qui les valide avec nous, et Cloudflare (États-Unis), qui garde les fichiers. Une photo publiée est visible par tous.', '29 décembre 2026'),
  ('EN:legal', '["You share photos in the “Ouidah through your eyes” gallery", "Your photos, without the GPS location or the other information hidden in the file; your first name and country, shown beside them; the day, the place and the words you add; your permissions", "To show your photos in the gallery, after a member of our team has looked at them; to use them in the publications of Ouidah Heritage Tour and the City of Ouidah only if you tick the box", "3 years after your pass was created, or less: you can remove a photo from the gallery whenever you like"]'::jsonb, 'For the gallery photos: the City of Ouidah, which approves them with us, and Cloudflare (United States), which stores the files. A published photo can be seen by everyone.', '29 December 2026'),
  ('ES:legal', '["Comparte fotos en la galería «Ouidah a través de sus ojos»", "Sus fotos, sin la ubicación GPS ni los demás datos ocultos en el archivo; su nombre y su país, que se muestran al lado; el día, el lugar y las palabras que añade; sus permisos", "Mostrar sus fotos en la galería, después de que nuestro equipo las haya visto; utilizarlas en las publicaciones de Ouidah Heritage Tour y del Ayuntamiento de Ouidah solo si marca la casilla", "3 años después de la creación de su pase, o menos: puede retirar una foto de la galería cuando quiera"]'::jsonb, 'Para las fotos de la galería: el Ayuntamiento de Ouidah, que las aprueba con nosotros, y Cloudflare (Estados Unidos), que guarda los archivos. Una foto publicada es visible para todos.', '29 de diciembre de 2026'),
  ('DE:legal', '["Sie teilen Fotos in der Galerie „Ouidah mit Ihren Augen“", "Ihre Fotos, ohne den GPS-Ort und die anderen in der Datei verborgenen Angaben; Ihr Vorname und Ihr Land, die daneben stehen; der Tag, der Ort und die Worte, die Sie hinzufügen; Ihre Einwilligungen", "Ihre Fotos in der Galerie zeigen, nachdem unser Team sie angesehen hat; sie in den Veröffentlichungen von Ouidah Heritage Tour und der Stadt Ouidah nur verwenden, wenn Sie das Kästchen ankreuzen", "3 Jahre nach der Erstellung Ihres Passes, oder kürzer: Sie können ein Foto jederzeit aus der Galerie entfernen"]'::jsonb, 'Für die Fotos der Galerie: die Stadt Ouidah, die sie mit uns freigibt, und Cloudflare (USA), das die Dateien speichert. Ein veröffentlichtes Foto ist für alle sichtbar.', '29. Dezember 2026'),
  ('PT:legal', '["Partilha fotografias na galeria «Ouidah pelos seus olhos»", "As suas fotografias, sem a localização GPS nem as outras informações escondidas no ficheiro; o seu nome próprio e o seu país, mostrados ao lado; o dia, o lugar e as palavras que acrescenta; as suas autorizações", "Mostrar as suas fotografias na galeria, depois de a nossa equipa as ter visto; utilizá-las nas publicações da Ouidah Heritage Tour e da Câmara Municipal de Ouidah apenas se assinalar a caixa", "3 anos após a criação do seu passe, ou menos: retira uma fotografia da galeria quando quiser"]'::jsonb, 'Para as fotografias da galeria: a Câmara Municipal de Ouidah, que as aprova connosco, e a Cloudflare (Estados Unidos), que guarda os ficheiros. Uma fotografia publicada é visível para todos.', '29 de dezembro de 2026'),
  ('HT:legal', '["Ou pataje foto nan galri « Ouidah nan je ou »", "Foto ou yo, san kote GPS la ni lòt enfòmasyon ki kache nan fichye a ; prenon ou ak peyi ou, ki parèt bò kote yo ; jou a, kote a ak mo ou ajoute ; otorizasyon ou yo", "Montre foto ou yo nan galri a, apre ekip nou an fin gade yo ; sèvi ak yo nan piblikasyon Ouidah Heritage Tour ak Meri Ouidah sèlman si ou koche kaz la", "3 zan apre ou te kreye pas ou, oswa mwens : ou ka retire yon foto nan galri a lè ou vle"]'::jsonb, 'Pou foto galri a : Meri Ouidah, ki apwouve yo ansanm ak nou, ak Cloudflare (Etazini), ki kenbe fichye yo. Tout moun ka wè yon foto ki pibliye.', '29 desanm 2026'),
  ('GCF:legal', '["Ou ka pataché foto adan galri-la « Ouidah an zyé a-w »", "Foto a-w, san koté GPS-la ni lézòt enfòwmasyon ki séré adan fichié-la ; prénon a-w é péyi a-w, ki ka parèt bò kaz a yo ; jou-la, koté-la é mo ou ajouté ; lotorizasyon a-w", "Montré foto a-w adan galri-la, aprè lékip an nou gadé yo ; sèvi èvè yo adan piblikasyon a Ouidah Heritage Tour é a Mèri a Ouidah sèlman si ou koché kaz-la", "3 lanné aprè ou kréyé pas a-w, oben mwens : ou pé rétiré on foto adan galri-la lè ou vlé"]'::jsonb, 'Pou foto a galri-la : Mèri a Ouidah, ki ka validé yo èvè nou, é Cloudflare (Lézétazini), ki ka gadé fichié-la. Tout moun pé vwè on foto ki pibliyé.', '29 désanm 2026')
) t(cle, ligne, dest, maj)
where c.cle = t.cle and (c.valeur, c.brouillon) is distinct from (pg_temp.galerie_legal(c.valeur, t.ligne, t.dest, t.maj), pg_temp.galerie_legal(c.brouillon, t.ligne, t.dest, t.maj));
