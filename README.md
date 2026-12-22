# MARVIN AI MAX

Assistant personnel installable sur iPhone (PWA), avec mémoire locale, notes, projets et espace d'agents supervisés.

## Site public

Le frontend est publié sur GitHub Pages : https://cellauromarvin-dot.github.io/marvin-ai-max/

GitHub Pages héberge les fichiers statiques. Il ne peut pas exécuter les routes serveur dans `api/`. Le moteur IA nécessite donc un hébergement serveur séparé.

## Activer le moteur IA distant

1. Importer ce dépôt dans Vercel (ou déployer les routes API sur un hébergeur Node compatible).
2. Dans Vercel → Settings → Environment Variables, ajouter `OPENAI_API_KEY` avec la clé fournisseur. Ne jamais la mettre dans GitHub Pages, dans le navigateur ou dans le dépôt.
3. Ajouter `MARVIN_API_ACCESS_TOKEN` avec un jeton long, aléatoire et privé. Les routes `/api/chat` et `/api/agents` refusent désormais les requêtes sans ce jeton.
4. Facultatif : définir `OPENAI_MODEL`. Le modèle par défaut est `gpt-4.1-mini`.
5. Déployer le projet serveur.
6. Dans MARVIN AI MAX → Réglages, saisir l'adresse de base de l'API, par exemple `https://VOTRE-PROJET.vercel.app/api`.
7. Saisir le même jeton privé dans « Jeton d'accès personnel », puis utiliser le bouton Tester.

**Attention budget :** les appels au fournisseur OpenAI peuvent être facturés. Pour rester à 0 €, ne configure pas de clé fournisseur et n'utilise pas les fonctions distantes. Le mode local reste disponible, avec des capacités limitées aux règles locales et aux données enregistrées.

## Activer le rendu vidéo (facultatif et payant)

1. Créer un compte Runway Dev sur https://dev.runway.com/ et générer une clé API. Les crédits API sont distincts des crédits de l’application Runway.
2. Dans Vercel → Settings → Environment Variables, ajouter `RUNWAYML_API_SECRET` avec la clé API Runway.
3. Définir `MARVIN_VIDEO_ACCESS_TOKEN`. Pour utiliser le champ unique « Jeton d'accès personnel » de l'application avec le chat, les agents et la vidéo, définir la même valeur que `MARVIN_API_ACCESS_TOKEN`.
4. Redéployer le projet Vercel après l'ajout des variables.
5. Dans Studio, choisir 480p, 720p ou 1080p. Le coût estimé est affiché avant lancement ; une confirmation est demandée. PixVerse V7 produit un clip de 3 à 60 secondes avec audio généré.

Le prix indicatif Runway Dev est de 3,552 crédits/s en 480p, 7,104 crédits/s en 720p et 14,208 crédits/s en 1080p ; 1 crédit coûte 0,01 USD. Le montant affiché est arrondi au crédit supérieur et peut varier si le fournisseur modifie ses tarifs. Les liens vidéo de sortie sont temporaires (environ 24 à 48 heures) : télécharge les fichiers dès qu’ils sont prêts.

## API

- `GET /api/health` : état du service et indicateurs de configuration des secrets, sans révéler leurs valeurs.
- `POST /api/chat` : reçoit `{ "message": "...", "context": [], "history": [] }` et renvoie `{ "reply": "..." }`. `history` est facultatif ; le serveur ne conserve que les 12 derniers tours valides `user`/`assistant` et limite la taille de chaque message.
- `POST /api/agents` : orchestre quatre rôles spécialisés en parallèle, une critique croisée puis une synthèse. Le cycle est borné à six appels IA et ne modifie aucun fichier ni service externe.
- `/api/chat` et `/api/agents` exigent `Authorization: Bearer <MARVIN_API_ACCESS_TOKEN>`. La vidéo exige `MARVIN_VIDEO_ACCESS_TOKEN`.
- Les routes autorisent les requêtes navigateur provenant du site GitHub Pages du projet. CORS n'est pas un mécanisme d'authentification ; le jeton serveur est requis.

## Agents et amélioration continue supervisée

L'onglet Agents permet de demander un audit IA, de stocker les propositions d'amélioration et de suivre les missions. Les changements de code, connexions, dépenses et actions externes doivent rester soumis à validation humaine. Il n'y a pas d'auto-modification illimitée ni d'exécution en arrière-plan dans GitHub Pages.

## Confidentialité et limites

Les mémoires, notes, projets et propositions sont stockés localement dans le navigateur. Lorsqu'une question est envoyée au moteur distant, le message et les extraits de mémoire pertinents sont transmis au serveur puis au fournisseur IA. Ne pas enregistrer de mots de passe, données bancaires ou informations sensibles. Configure des limites de dépenses et de débit chez le fournisseur IA avant toute utilisation régulière.

Le mode local reste utilisable sans clé API. Le moteur distant nécessite un déploiement serveur et une clé API facturée selon l'usage. MARVIN AI MAX ne mine pas de cryptomonnaie et ne génère pas automatiquement de revenus.


## MARVIN REASONING (local)

The Agents page includes a deterministic local planner. It converts a goal and optional context into bounded steps, acceptance checks, assumptions, and risk warnings. It makes no network calls and performs no actions. It is a rule-based helper, not a general-purpose language model. Its tests are in `test/reasoning.test.js`.


## MARVIN SWARM (local)

The Agents page can run five deterministic roles (strategy, planning, security, budget, and quality) against one goal. The roles produce findings, a shared plan, and recommendations. They are rule-based local checks, not independent language models. No network calls, background work, spending, or external actions are performed. Tests: `test/swarm.test.js`.


## MARVIN LAB (local)

The Agents page includes a fixed five-scenario evaluation harness for the local planner and swarm. It checks plan structure, expected risk flags, zero external calls, role count, and advisory-only behavior. Results are saved as a reviewable mission. This is deterministic rule coverage, not a measure of general AI intelligence or a security certification. Tests: `test/lab.test.js`.


## MARVIN MEMORY 2.0 (local)

The Memory page can scan saved memories for possible duplicate titles or similar content and report missing metadata. It never merges or deletes records automatically. New memory entries are checked against existing records before saving. JSON exports use a versioned backup envelope with collection counts; imports are validated for required collections, record shape, and a 10 MB file-size ceiling before the existing replace-after-confirmation flow. Data remains in the device's IndexedDB. Duplicate detection is heuristic and may produce false positives; review each suggestion manually. Tests: `test/memory-v2.test.js`.


## MARVIN LEARNING 3.0 — auto-amélioration supervisée

- Enregistre les retours utiles, incorrects, incomplets ou dépassés et les corrections fournies par l'utilisateur, sur l'appareil.
- Refuse les retours qui ressemblent à des secrets (clés API, jetons, mots de passe).
- Lance un cycle local qui réexécute le banc MARVIN LAB, compare les résultats précédents et produit des propositions d'amélioration mesurables.
- Les cycles d'autonomie existants incluent désormais cette évaluation et ajoutent des propositions dans le plan des agents.
- Les propositions ne modifient pas le code, les réglages, les comptes ni les services. L'intégration et le déploiement restent une étape distincte, contrôlée.
- Aucune requête externe et aucun coût supplémentaire. Ce système n'entraîne pas les poids d'un modèle de langage.
- Tests : `test/learning.test.js`.


## MARVIN EVOLUTION ENGINE

Le moteur d'évolution génère localement jusqu'à 24 variantes de scénarios à chaque génération, les passe dans le planificateur et mesure les risques non reconnus. Les catégories faibles sont priorisées à la génération suivante. Les rapports peuvent être conservés dans l'historique d'apprentissage.

Cette boucle améliore d'abord le banc de tests et révèle les règles manquantes : elle ne réécrit pas le code, ne modifie pas automatiquement les règles en production, n'envoie aucune donnée et n'appelle aucun service externe. Les corrections restent isolées, testées et soumises à validation humaine. L'application peut enchaîner un cycle toutes les 60 secondes sans limite de nombre tant que la page reste ouverte et visible. Elle se met en pause en arrière-plan ou à la fermeture ; iOS ne garantit pas un fonctionnement permanent en arrière-plan.


## MARVIN CODE WORKSHOP

L'onglet Agents comprend un atelier de programmation. Avec le serveur distant configuré, l'utilisateur décrit une fonctionnalité ; `POST /api/code` demande au modèle de produire un brouillon structuré comprenant jusqu'à six fichiers et des tests proposés. Les chemins sont limités à `lib/`, `test/`, `components/` et `src/`, avec plafonds de taille. Les brouillons sont conservés dans IndexedDB et peuvent être copiés ou téléchargés fichier par fichier.

Les brouillons ne sont jamais exécutés, écrits dans le dépôt, fusionnés ou déployés automatiquement. Ils doivent être relus, installés dans une branche de développement et testés dans CI avant toute intégration. Le générateur utilise `OPENAI_API_KEY` côté serveur : chaque génération peut être facturée par le fournisseur. Le mode local seul ne peut pas produire du code librement.


## MARVIN CODE REVIEW (local)

Chaque brouillon généré passe dans une analyse statique locale qui repère quelques motifs dangereux (exécution dynamique, lancement de processus, écriture de fichiers, accès potentiel aux secrets), signale les appels réseau et le stockage à examiner, et vérifie la présence de tests. Un brouillon marqué « bloqué » ne doit pas être utilisé sans correction. Cette analyse est heuristique : elle peut manquer des problèmes ou produire des faux positifs. Elle n'exécute pas le code et ne remplace ni une revue humaine ni des tests dans un environnement isolé. Tests : `test/code-review.test.js`.


## MARVIN CANDIDATE TEST SANDBOX

A manually triggered GitHub Actions workflow (`.github/workflows/marvin-candidate-sandbox.yml`) runs the repository unit tests and JavaScript syntax checks on a disposable GitHub-hosted runner. It is intended for a reviewed candidate already committed to a development branch. The workflow has read-only repository permissions, does not persist checkout credentials, provides no application secrets, and has a five-minute job limit.

This is a constrained test runner, not a hardened execution sandbox: outbound network access is not disabled, and tests execute code from the selected branch. Only run code that has passed static review and that you are willing to execute on a temporary CI runner. A green result is evidence that the current tests passed, not proof of security or correctness. No merge or deployment is performed.


## MARVIN AUTO-EVOLUTION — correction supervisée

Chaque brouillon racine de l'atelier de code peut demander une tentative de correction au moteur distant. Le client transmet un contexte borné contenant des extraits de fichiers, les alertes statiques et, lorsque fournis, des échecs de tests. Le serveur génère un nouveau brouillon via la route authentifiée `POST /api/code`. Le nouveau brouillon est validé, analysé statiquement et comparé à la version d'origine ; les fichiers modifiés et ajoutés sont indiqués.

Cette boucle ne lance pas elle-même les tests, ne modifie aucun fichier du dépôt, ne crée aucun commit et ne publie rien. Le brouillon corrigé reste une proposition. Une revue humaine est obligatoire avant de le télécharger, de le placer dans une branche, ou de le soumettre au workflow CI. Une génération/correction distante peut être facturée par le fournisseur OpenAI. Le contexte transmis est limité, mais peut contenir des extraits du code : ne pas y inclure de secrets ou de données sensibles.
