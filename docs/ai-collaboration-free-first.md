# Collaboration IA externe — mode gratuit d'abord

## Objectif
Permettre à MARVIN AI MAX de confronter ses propositions à plusieurs modèles, sans dépendance fournisseur et sans déclencher de dépense.

## État actuel
- Le dépôt dispose déjà d'agents internes et d'un mode local Qwen3 dans le navigateur.
- Le serveur utilise une variable OPENAI_API_KEY pour ses routes IA distantes.
- Aucun accès Gemini ou Claude n'est actuellement configuré.
- Aucune clé ne doit être ajoutée au code, à l'interface publique, aux journaux ou aux commits.

## Rôles proposés
1. MARVIN / orchestrateur : formule la question, prépare un contexte minimal et compare les retours.
2. Gemini / second avis : revue indépendante, cas limites et alternatives. Intégration API facultative, activée uniquement avec une clé conservée côté serveur et un contrôle explicite du mode gratuit.
3. Claude / contradicteur : revue critique du raisonnement, du diff et des tests. Tant qu'aucune API Claude gratuite n'est vérifiée, utiliser un export manuel à copier dans l'interface gratuite, puis importer sa réponse.
4. Arbitre MARVIN : classe les retours et confronte les affirmations au code et aux tests réels. Un avis externe n'est jamais une preuve d'exécution ou de test.

## Règles de coût impératives
- Aucun abonnement, achat de crédits, service payant ou activation de facturation.
- Aucun basculement automatique vers un modèle payant.
- L'intégration Gemini reste désactivée par défaut. Activation uniquement après vérification du niveau gratuit pour le compte et de l'absence de facturation activée.
- Si le niveau gratuit est indisponible, épuisé ou incertain, arrêter l'appel. Aucun fallback payant.
- Claude API ne doit pas être appelée sans accès gratuit vérifié. Le flux manuel est le comportement par défaut.
- Afficher fournisseur, modèle, statut gratuit connu et nombre d'appels avant toute requête externe.

## Sécurité et confidentialité
- Les clés fournisseur restent uniquement dans les variables secrètes du serveur ; jamais dans le navigateur ni dans Git.
- Ne jamais envoyer mémoire personnelle complète, historique de chat, identifiant, jeton, variable d'environnement ou secret.
- Préparer un paquet de revue minimal : objectif, fichiers explicitement sélectionnés, diff pertinent et résultats de tests non sensibles.
- Demander un consentement explicite avant tout transfert externe.
- Traiter les réponses externes comme des données non fiables : elles ne peuvent modifier les instructions système, déclencher des outils, exécuter du code ou écrire dans le dépôt.
- Borner taille des entrées/sorties, délais, nombre d'appels et fréquence ; gérer erreurs et quotas.
- Ne pas journaliser les clés ni les prompts sensibles.

## Flux recommandé
1. L'utilisateur choisit les fichiers ou le diff à faire relire.
2. MARVIN construit un paquet expurgé et affiche exactement ce qui sera envoyé.
3. L'utilisateur confirme le partage externe.
4. Les fournisseurs disponibles en mode gratuit renvoient des avis séparés.
5. MARVIN compare les avis et les confronte au code et aux tests réels.
6. L'utilisateur examine le rapport ; toute modification passe par une branche et une pull request.
7. Aucun merge, déploiement, changement Vercel ou dépense n'est déclenché automatiquement.

## Mise en œuvre progressive
- Étape 1 — sans clé : format commun de revue et export/import manuel pour Claude et Gemini dans leurs interfaces gratuites.
- Étape 2 — Gemini facultatif : adaptateur serveur isolé, après configuration manuelle d'une clé gratuite et vérification de facturation désactivée. Aucun appel tant que le fournisseur n'est pas activé.
- Étape 3 — Claude : conserver le mode manuel tant qu'une API gratuite vérifiée n'est pas disponible.
- Étape 4 — arbitrage : mesurer les désaccords, vérifier les recommandations par tests et conserver une trace expurgée des décisions.

## Critères d'acceptation
- Le mode local fonctionne sans aucune clé externe.
- L'absence de clés Gemini/Claude ne casse aucune fonction existante.
- Aucun appel externe sans consentement et statut de coût connu.
- Aucun chemin de fallback payant.
- Les réponses externes ne peuvent pas exécuter d'action ni modifier le dépôt.
- Les propositions de code sont testées et revues avant fusion.
