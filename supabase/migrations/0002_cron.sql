-- Synchronisation toutes les 3 minutes : pg_cron appelle POST /api/sync avec le secret.
-- AVANT d'exécuter ce fichier, remplacez les deux valeurs ci-dessous :
--   https://VOTRE-SITE.vercel.app  → l'adresse de votre site Vercel
--   VOTRE_SYNC_SECRET              → la même valeur que SYNC_SECRET dans Vercel
-- Les secrets sont rangés dans Supabase Vault (chiffrés), pas en clair dans la tâche.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://VOTRE-SITE.vercel.app', 'soloq_site_url');
select vault.create_secret('VOTRE_SYNC_SECRET', 'soloq_sync_secret');

select cron.schedule(
  'soloq-sync',
  '*/3 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'soloq_site_url') || '/api/sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'soloq_sync_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- Pour mettre en pause : select cron.unschedule('soloq-sync');
-- Pour voir les derniers appels : select * from cron.job_run_details order by start_time desc limit 10;
