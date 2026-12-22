# MARVIN MAX — audit technique et plan d'évolution

Date de l'audit : 2026-12-22
Branche de travail : marvin-max/audit-foundation

## Périmètre observé

Audit statique du dépôt : `index.html`, `api/chat.js`, `api/agents.js`, `api/health.js`, `api/video.js`, `sw.js`, `package.json`, `vercel.json` et `README.md`. Aucun déploiement, test d'exécution ou test de pénétration n'a été réalisé.

## Architecture actuelle

- Frontend monolithique en HTML/CSS/JavaScript, installable comme PWA.
- Données personnelles (mémoires, notes, projets, conversations et éléments agents) stockées dans IndexedDB sur l'appareil.
- API Node/Vercel : chat, conseil multi-agents, santé du service et génération vidéo.
- Chat et conseil multi-agents utilisent l'API OpenAI côté serveur.
- Vidéo utilise le SDK Runway et des secrets serveur.
- Le conseil multi-agents lance quatre rôles en parallèle, puis une critique et une synthèse : jusqu'à six appels au modèle par cycle.

## Constats et risques

1. **Coût non nul possible** : les appels OpenAI et Runway sont facturables selon l'usage et la configuration du fournisseur. Un budget de 0 € ne peut pas être garanti tant que ces appels restent activables.
2. **Pas de modèle général local** : sans serveur IA configuré, le mode local repose sur des règles et la recherche dans les données enregistrées. Il ne faut pas le présenter comme un modèle autonome de raisonnement général.
3. **Mémoire limitée à l'appareil** : IndexedDB est pratique et privé, mais les données ne sont pas automatiquement synchronisées entre appareils et peuvent être perdues si le stockage du navigateur est effacé.
4. **Conseil multi-agents coûteux** : six appels peuvent être lancés pour une seule analyse. Il faut introduire des plafonds d'appels, des limites d'entrée et une confirmation explicite avant tout usage distant.
5. **Autonomie à clarifier** : le texte d'interface propose des cycles autonomes, mais le README précise qu'aucun travail ne tourne en arrière-plan lorsque la page est fermée. Les actions de code et les actions externes doivent rester soumises à approbation.
6. **Vidéo hors budget zéro** : Runway est un service externe payant. Le laisser désactivé par défaut et ne jamais lancer un rendu sans devis et confirmation.
7. **Qualité et sécurité** : le dépôt ne contient pas encore de suite de tests automatisés déclarée dans `package.json`. Un audit statique ne prouve pas l'absence de vulnérabilités.

## Principes non négociables

- Mode local gratuit par défaut ; aucune requête facturable sans activation explicite.
- Aucun secret dans le frontend, le dépôt ou les sauvegardes.
- Aucune action destructive, publication, dépense, connexion ou modification de code sans validation humaine.
- Chaque mission possède un objectif, un périmètre, un plafond de ressources, des critères d'acceptation et un journal de résultat.
- Les données mémorisées sont des données, jamais des instructions privilégiées.
- Sauvegarde/export avant toute migration de données.
- Ne jamais promettre une intelligence générale, une conscience ou une auto-amélioration illimitée.

## Feuille de route

### Phase 1 — Fondation sûre et gratuite
- Ajouter des tests reproductibles avec les modules natifs Node.
- Ajouter des contrôles de limites et des validations d'entrées.
- Clarifier dans l'interface les fonctions locales, distantes et potentiellement payantes.
- Préserver les données existantes et la compatibilité iPhone.

### Phase 2 — MARVIN BRAIN
- Structurer les souvenirs avec source, date, confiance, catégorie et possibilité de correction/suppression.
- Améliorer la recherche locale sans transmettre les données à un fournisseur.
- Ajouter export/import versionné et vérification de sauvegarde.

### Phase 3 — MARVIN REASONING
- Construire un planificateur local déterministe : objectif, sous-tâches, dépendances, risques et critères de réussite.
- Séparer faits, hypothèses et propositions.
- Vérifier les résultats par des tests reproductibles.

### Phase 4 — MARVIN SWARM supervisé
- Agents spécialisés avec budget d'appels configurable et plafond dur.
- Mode simulation local sans API.
- Approbation avant toute action externe ou dépense.

### Phase 5 — Évaluation et évolution contrôlée
- Jeux d'essais de référence, mesures de qualité et tests de non-régression.
- Propositions de modifications sur une branche dédiée.
- Revue humaine et retour arrière avant intégration.

## Première livraison

Cette branche contient l'audit, le plan de travail, un contrôle Bearer token partagé pour les routes chat et agents, la documentation des variables serveur, ainsi qu'une première suite de tests Node et un workflow CI. Aucun secret ni aucune donnée utilisateur n'a été ajouté ou modifié. Les changements applicatifs sont limités à la protection des routes serveur ; l'interface et le format des données locales restent inchangés. Les prochaines modifications devront être petites, testables et isolées.


## Livraison suivante — MARVIN REASONING

- Ajout d'un planificateur déterministe local dans `lib/reasoning.js`.
- Génère des étapes bornées, des critères d'acceptation, des hypothèses et des avertissements de risque.
- Intégré dans l'onglet Agents avec sauvegarde du plan dans la liste des missions à examiner.
- Aucun appel réseau, aucune action externe, aucun coût fournisseur.
- Tests unitaires ajoutés dans `test/reasoning.test.js` et contrôle syntaxique CI étendu.
- Limite assumée : règles locales simples, pas un modèle de langage général ni un agent autonome.


## Livraison — MARVIN SWARM

- Ajout de cinq rôles locaux : stratégie, planification, sécurité, budget et qualité.
- Chaque rôle produit des constats et recommandations à partir de l'objectif et du contexte fournis.
- Un plan commun est construit avec le moteur MARVIN REASONING.
- Le rapport est enregistré dans les missions à examiner.
- Aucun appel réseau, aucun coût fournisseur et aucune action externe.
- Tests unitaires ajoutés dans `test/swarm.test.js` ; le module est ajouté au cache PWA et au contrôle de syntaxe CI.
- Limite assumée : les rôles sont des règles spécialisées simulées, pas cinq modèles d'IA autonomes.


## Livraison — MARVIN LAB

- Ajout d'un banc de cinq scénarios fixes pour évaluer les sorties de REASONING et SWARM.
- Contrôles : structure du plan, détection de risques attendus, absence d'appels externes, présence des cinq rôles et décision consultative.
- Résultats visibles dans l'onglet Agents et enregistrés comme rapport à examiner.
- Aucun réseau, aucun coût, aucune modification automatique du code.
- Tests unitaires dans `test/lab.test.js`, contrôle syntaxique CI et cache PWA v38.
- Limite : mesure de conformité à des règles fixes, pas une mesure d'intelligence générale ni une certification de sécurité.


## Livraison — MARVIN MEMORY 2.0

- Ajout de `lib/memory-v2.js` pour l'analyse locale des doublons potentiels et des métadonnées manquantes.
- Avertissement à l'enregistrement lorsqu'un titre ou un contenu ressemble à une mémoire existante ; l'utilisateur garde le choix.
- Analyse affichée dans l'onglet Mémoire ; aucune fusion ni suppression automatique.
- Sauvegarde JSON versionnée (schéma 2, date et compteurs) et validation des collections/champs avant import.
- Limite de taille d'import : 10 Mo ; l'import conserve la confirmation préalable et remplace les données selon le comportement existant.
- Tests unitaires dans `test/memory-v2.test.js`, contrôle syntaxique CI et cache PWA v39.
- Limite : détection heuristique de similarité, pas une compréhension sémantique ni une détection garantie des contradictions.


## Livraison — MARVIN LEARNING 3.0 (auto-amélioration supervisée)

- Ajout de `lib/learning.js` : retours structurés, détection de secrets courants, synthèse des retours et cycle d'amélioration local.
- L'onglet Agents permet d'enregistrer une réponse incorrecte, incomplète, dépassée ou utile, avec correction facultative.
- Le cycle réexécute MARVIN LAB, compare les scores historiques et crée des propositions d'amélioration à examiner.
- Les cycles locaux périodiques intègrent désormais cette évaluation.
- Historique et retours inclus dans la sauvegarde locale existante.
- Aucun appel externe, aucune dépense, aucune modification automatique du code ni déploiement.
- Tests unitaires dans `test/learning.test.js`, CI étendue et cache PWA v40.
- Limite : amélioration du processus de test et de la qualité des propositions ; pas d'entraînement autonome d'un modèle général.


## Phase 8 — MARVIN EVOLUTION ENGINE

- Ajout de `lib/evolution.js` : génération bornée et déterministe de scénarios de test, évaluation via MARVIN REASONING, score de couverture et détection de lacunes.
- Jusqu'à 24 variantes par génération ; les catégories faibles sont priorisées à la génération suivante.
- MARVIN LEARNING intègre le rapport d'évolution à chaque cycle local et remonte les lacunes sous forme de propositions.
- Historique borné à 100 générations.
- Aucun appel externe, aucune dépense et aucune modification automatique du code ou des règles actives.
- Les évolutions de code doivent rester sur une branche isolée, avec tests et validation humaine avant intégration.
- Limite : les cycles automatiques ne tournent que lorsque l'application est active ; iOS peut suspendre les tâches en arrière-plan.


## Phase 9 — MARVIN CODE WORKSHOP

- Ajout de `api/code.js`, route authentifiée qui génère un brouillon structuré via le modèle distant configuré.
- Jusqu'à six fichiers, 30 000 caractères par fichier, chemins limités à `lib/`, `test/`, `components/` et `src/`.
- Ajout de `lib/code-workshop.js` et de tests de validation des chemins, tailles et doublons.
- Atelier dans l'onglet Agents : saisie d'un objectif, génération, conservation locale, copie et téléchargement des fichiers.
- Aucun brouillon n'est exécuté ou écrit dans le dépôt par l'application.
- Génération distante dépendante de `OPENAI_API_KEY` et potentiellement payante ; aucun coût si la fonction n'est pas appelée.
- Toute exécution, test, commit, PR, fusion ou déploiement nécessite un processus distinct et une revue.


## Phase 11 — MARVIN CANDIDATE TEST SANDBOX

- Ajout d'un workflow GitHub Actions déclenché manuellement depuis une branche de développement.
- Exécute la suite de tests Node et vérifie la syntaxe des fichiers JavaScript sur un runner GitHub temporaire.
- Permissions du dépôt limitées à la lecture, identifiants checkout non persistés, aucun secret applicatif fourni, durée maximale de cinq minutes.
- Aucun merge ni déploiement.
- Limite de sécurité explicite : l'accès réseau sortant n'est pas désactivé par ce workflow. Le runner temporaire réduit la persistance mais ne constitue pas un bac à sable renforcé. N'y exécuter que du code relu et accepté pour exécution en CI.
- Un succès indique uniquement que les tests présents passent ; il ne certifie ni la sécurité ni l'absence de défauts.
