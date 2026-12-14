# SoloQ Challenge entre potes

Petit site pour suivre un SoloQ Challenge League of Legends entre amis : classement en direct, LP gagnés dans la journée, podium, fiches joueurs, games en cours, historique et records.

- **Serveur** : EUW, file **Solo/Duo classée** uniquement (queue 420)
- **Durée** : 5 jours (date de début réglée dans l'admin, heure de Paris)
- **Classement** : rang + LP réels convertis en score absolu ; à égalité, meilleur winrate puis le moins de games
- **Lot** : un skin pour le gagnant

> Ce site est prévu pour un petit groupe privé. Il ne doit pas être présenté comme un produit public : pour l'ouvrir à tout le monde, il faudrait une clé Riot *Production*.

---

## Ce qu'il te faut faire (Tom)

1. **Compte développeur Riot** : connecte-toi sur <https://developer.riotgames.com> avec ton compte Riot. Copie la **clé de développement** affichée sur la page d'accueil : elle suffit pour tester, mais **expire toutes les 24 h**.
2. **Clé personnelle** (indispensable pour les 5 jours) : sur le portail, *Register Product* → *Personal*. Description à coller :
   « Site privé de suivi d'un SoloQ Challenge entre 6 amis, données ranked et matchs, aucune monétisation. »
   La validation prend quelques jours : **demande-la au moins une semaine avant le début**. Elle n'expire pas (limites : 20 requêtes/s et 100 requêtes / 2 min, largement assez).
3. **Créer un projet Supabase gratuit** et un **compte Vercel**, puis coller les variables d'environnement (pas à pas ci-dessous).
4. **Récupérer le Riot ID exact** de chaque joueur, au format `Pseudo#TAG` (visible dans le client LoL en haut à droite, ou sur op.gg).

---

## Mise en ligne pas à pas

### 1. Supabase (la base de données)

1. Va sur <https://supabase.com>, crée un compte puis **New project** (région : Europe, par ex. Paris ou Francfort). Note bien le mot de passe de la base.
2. Dans le projet : **SQL Editor** → **New query**, colle tout le contenu de [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), puis **Run**. Ça crée les tables.
3. Va dans **Project Settings → API** et copie :
   - **Project URL** → ce sera `SUPABASE_URL`
   - la clé **service_role** (section *Project API keys*, clique sur *Reveal*) → ce sera `SUPABASE_SERVICE_ROLE_KEY`.
     ⚠️ Cette clé donne tous les droits : ne la mets jamais dans le code ni dans le navigateur, seulement dans Vercel.

### 2. Vercel (le site)

1. Mets ce dépôt sur ton GitHub (c'est déjà le cas s'il est sur `jltko/soloq-challenge`).
2. Sur <https://vercel.com> : **Add New… → Project**, choisis le dépôt, laisse les réglages par défaut (Next.js est détecté tout seul).
3. Avant de cliquer sur **Deploy**, ouvre **Environment Variables** et ajoute les 5 variables (voir [`.env.example`](.env.example)) :

   | Nom | Valeur |
   |---|---|
   | `RIOT_API_KEY` | ta clé Riot (`RGAPI-…`) |
   | `SUPABASE_URL` | l'URL du projet Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | la clé service_role |
   | `SYNC_SECRET` | une longue phrase au hasard (sers-toi d'un générateur de mots de passe, 40 caractères) |
   | `ADMIN_PASSWORD` | le mot de passe de la page admin |

4. **Deploy**. Note l'adresse du site, par ex. `https://soloq-challenge.vercel.app`.

### 3. La synchro automatique toutes les 3 minutes

Le cron de Vercel ne tourne qu'une fois par jour sur l'offre gratuite, donc c'est **Supabase** qui appelle le site toutes les 3 minutes.

1. Ouvre [`supabase/migrations/0002_cron.sql`](supabase/migrations/0002_cron.sql) et remplace :
   - `https://VOTRE-SITE.vercel.app` par l'adresse de ton site,
   - `VOTRE_SYNC_SECRET` par **exactement** la même valeur que `SYNC_SECRET` dans Vercel.
2. Dans Supabase : **SQL Editor** → colle le fichier modifié → **Run**.
3. Pour vérifier, 5 minutes plus tard : page **Admin** du site → le journal des synchros doit montrer des lignes « OK ».

Pour mettre la synchro en pause : `select cron.unschedule('soloq-sync');` dans le SQL Editor.

### 4. Régler le challenge

1. Va sur `https://ton-site.vercel.app/admin`, entre `ADMIN_PASSWORD`.
2. **Joueurs** : ajoute chaque `Pseudo#TAG`, son rôle et une couleur. Le site retrouve le compte chez Riot tout seul.
3. **Challenge** : nom, date et heure de début (heure de Paris) ; la fin se calcule à +5 jours (modifiable), le lot, les règles.
4. Tant qu'aucune date n'est réglée, l'accueil affiche « Date de début bientôt annoncée ».

### Quand la clé de développement expire

Si l'admin affiche « Clé Riot expirée », génère une nouvelle clé sur le portail Riot, colle-la dans **Vercel → Settings → Environment Variables → RIOT_API_KEY**, puis **Deployments → … → Redeploy**. Avec la clé personnelle, ça n'arrive plus.

---

## Travailler sur le site en local

Il faut [Node.js](https://nodejs.org) 20 ou plus.

```bash
npm install
```

```bash
npm run seed
```

```bash
npm run dev
```

Puis ouvre <http://localhost:3000>. `npm run seed` crée 6 joueurs fictifs et 5 jours de games : pas besoin de clé Riot ni de Supabase pour voir le site. Sans les variables Supabase, les données vont dans `.data/db.json` (développement seulement ; en production il faut Supabase). Avec les variables Supabase dans un fichier `.env.local`, le seed **remplace** le contenu de la base Supabase.

Pour l'admin en local, crée un fichier `.env.local` avec au moins `ADMIN_PASSWORD=…`.

Autres commandes :

```bash
npm test
```

```bash
npm run build
```

```bash
npm run lint
```

---

## Comment c'est fait

- **Next.js (App Router) + TypeScript**, hébergé sur Vercel ; **Supabase** (Postgres) pour les données.
- **Interface** : web components [UI SDK](https://ui-sdk.dev) (`@ui-sdk/web`) pour les onglets, dialogues, tiroir mobile, listes déroulantes, infobulles, aperçus au survol, barres, notifications, pagination, frise et recherche Ctrl K ; style « verre dépoli » maison par-dessus (`src/app/globals.css`). Thème clair/sombre/système, respect de `prefers-reduced-motion` et `prefers-reduced-transparency`.
- **API Riot officielle** uniquement (pas de scraping) : account-v1 (Riot ID → PUUID), league-v4 (rang et LP), match-v5 (games), spectator-v5 (en game), summoner-v4 (icône). Icônes : Data Dragon ; emblèmes : Community Dragon, avec un repli dessiné si l'image ne charge pas.
- La clé Riot ne quitte jamais le serveur. Les requêtes passent par une file d'attente (Bottleneck), avec un budget par synchro, la gestion du code 429 (`Retry-After`) et un message clair si la clé est refusée.

### Le calcul des LP

- **Score absolu** : Fer IV 0 LP = 0, +100 par division, +400 par palier (Fer → Diamant), puis Maître et au-dessus = 2800 + LP. Une promotion ou une rétrogradation se lit donc comme un gain ou une perte normale.
- **match-v5 ne donne pas les LP.** À chaque synchro, le site prend un instantané league-v4. Quand de nouvelles games apparaissent, l'écart de score entre l'instantané d'avant et le nouveau leur est attribué : exact s'il n'y a qu'une game, réparti et marqué « ≈ » (approximatif) s'il y en a plusieurs. Si la ligue Riot n'a pas encore compté la game, le site attend (jusqu'à 30 min après la fin de la game).
- **Placements** : tant que les 5 games de placement ne sont pas finies, le joueur est « En placement (X/5) » avec un score de 0. Le « gain depuis le début » part de son premier rang obtenu.
- Ne comptent que les games **commencées pendant le challenge**, en **queue 420**, hors **remakes** (abandon précoce ou moins de 5 min).
- À la fin du challenge, le classement est figé (la synchro continue 2 h au plus pour attribuer les LP des dernières games).
- Les **corrections** de l'admin (+/− LP avec un motif) s'ajoutent au score et sont affichées publiquement (« Score modifié »).

### Arborescence

```
src/app/                 pages (classement, joueur, live, historique, stats, règles, admin) et API
src/components/          composants d'interface
src/lib/domain/          calculs purs (score, LP, filtres, classement, stats) — testés
src/lib/riot/            client Riot, conversion des réponses, synchronisation
src/lib/data/            accès aux données (Supabase ou fichier local)
supabase/migrations/     schéma SQL et tâche pg_cron
scripts/seed.ts          faux jeu de données
tests/                   tests Vitest
```

---

*SoloQ Challenge entre potes n'est pas approuvé par Riot Games et ne reflète pas les opinions de Riot Games ni de quiconque officiellement impliqué dans la production ou la gestion des propriétés de Riot Games. Riot Games et toutes les propriétés associées sont des marques commerciales ou déposées de Riot Games, Inc.*
