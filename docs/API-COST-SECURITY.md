# Sécuriser et plafonner les crédits API MARVIN

Ce guide configure l’API OpenAI pour un usage ponctuel et contrôlé. Ne dépose jamais une clé OpenAI dans le navigateur, dans GitHub ou dans une conversation.

## 1. Créer un projet dédié

1. Ouvrir https://platform.openai.com/ et sélectionner l’organisation API correcte.
2. Créer un projet nommé `MARVIN AI MAX`.
3. Dans ce projet, créer une clé API dédiée à MARVIN (ne pas réutiliser une clé d’un autre projet).
4. Si les options de permissions sont proposées, choisir une clé restreinte et n’activer que les accès modèle nécessaires à l’application.
5. Si l’option de limite stricte mensuelle par clé est disponible, la régler au montant en USD choisi pour le budget MARVIN.

## 2. Régler les dépenses

Dans les paramètres du projet, ouvrir **Limits / Spend** :

- Définir la limite mensuelle du projet au montant USD acheté pour MARVIN.
- Activer **Enforce a hard limit** (appliquer une limite stricte), si disponible.
- Ajouter des alertes, par exemple à 80 % et 95 %.
- Régler également une limite stricte sur la clé si cette option est disponible.

Important : une alerte seule n’arrête pas les appels. L’application d’une limite stricte n’est pas instantanée ; une petite différence au-delà du plafond peut donc survenir. Les limites mensuelles de projet et de clé se réinitialisent chaque mois : elles ne constituent pas un plafond à vie.

## 3. Acheter les crédits sans recharge

Lors de l’achat de crédits prépayés :

1. Choisir le montant affiché en USD après vérification des taxes et du montant débité.
2. Désactiver **Use auto-reload / Utiliser le rechargement automatique** avant de confirmer.
3. Vérifier une seconde fois le montant total et l’absence de recharge automatique.
4. Ne pas confirmer si le total affiché dépasse le budget accepté.

Les crédits prépayés sont consommés au fur et à mesure et l’API s’arrête lorsque le solde est épuisé, sous réserve du délai de mise à jour du solde. Les crédits achetés expirent après un an et ne sont généralement pas remboursables.

## 4. Configurer le serveur MARVIN

Dans les variables d’environnement du projet serveur (Vercel ou autre hébergeur Node) :

- `OPENAI_API_KEY` : la clé dédiée au projet MARVIN.
- `MARVIN_API_ACCESS_TOKEN` : un secret aléatoire long, distinct de la clé OpenAI (au moins 32 caractères).
- `OPENAI_MODEL` : facultatif ; laisser vide pour utiliser `gpt-6-luna`.

Ne jamais mettre `OPENAI_API_KEY` dans le code client. Le champ « Jeton d’accès personnel » de MARVIN doit contenir exactement la valeur de `MARVIN_API_ACCESS_TOKEN`. Si le Studio vidéo est utilisé, le champ partagé doit également correspondre à `MARVIN_VIDEO_ACCESS_TOKEN`.

## 5. Contrôles de sécurité intégrés

- Les routes POST `/chat`, `/agents`, `/improve` et `/evaluate` exigent un jeton Bearer.
- Les comparaisons du jeton utilisent une comparaison en temps constant.
- Les requêtes IA utilisent `store: false`, `reasoning_effort: low` et un plafond explicite de tokens de sortie.
- Le cycle multi-agents est limité à huit appels fournisseur par exécution.
- Les appels locaux Qwen restent disponibles sans crédits API.

Le jeton d’accès de MARVIN protège les routes de l’application, mais il ne remplace pas les contrôles de dépenses du projet OpenAI. Pour une utilisation publique, ajouter aussi un mécanisme de limitation de débit partagé et persistant (par exemple via un service de stockage/limitation de débit), car la mémoire d’une fonction serverless ne constitue pas un compteur fiable entre instances.

## Liens officiels

- [Gérer les projets, clés et limites de dépenses](https://help.openai.com/fr-fr/articles/9186755-managing-projects-in-the-api-platform)
- [Configurer les crédits prépayés et désactiver la recharge automatique](https://help.openai.com/fr-fr/articles/8264644-setting-up-and-managing-prepaid-api-billing)
- [Bonnes pratiques de sécurité des clés API](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)
