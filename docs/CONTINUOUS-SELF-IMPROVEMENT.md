# Boucle d'auto-amélioration continue

## Intention

MARVIN ne doit pas considérer une génération sans progrès comme une fin. Le contrôleur conserve une génération croissante, enregistre chaque tentative et relance le prochain cycle à partir de la meilleure référence mesurée.

## Fonctionnement

1. Un ordonnanceur déclenche un cycle borné.
2. Les agents proposent et critiquent des hypothèses.
3. Une modification candidate est construite dans une branche isolée.
4. Les tests et mesures sont exécutés sur le SHA exact.
5. Les revues indépendantes et les garde-fous existants évaluent le candidat.
6. Seule une amélioration mesurée sans régression actualise la référence.
7. Qu'un cycle échoue, stagne ou soit bloqué, la génération suivante reste disponible.

## Continuité réelle

Un processus infini dans une fonction serveur ou une exécution GitHub Actions n'est pas fiable : il finit par rencontrer une limite de temps, de quota ou d'infrastructure. Le contrôleur est donc conçu pour des cycles courts et reprenables. L'état JSON doit être persisté par l'appelant, puis le cycle suivant doit être déclenché par un ordonnanceur (par exemple l'automatisation horaire déjà utilisée pour le dépôt). L'historique est borné à 500 entrées pour éviter une croissance mémoire sans limite ; les archives durables doivent être conservées séparément.

## Limite actuelle essentielle

Ce module ne fournit pas à lui seul une intelligence qui réfléchit ni un générateur de code. Le cycle de raisonnement des six agents existant appelle une API de modèle et nécessite une clé configurée ; sans fournisseur de modèle gratuit réellement disponible, aucune réflexion IA autonome ne peut être exécutée gratuitement en continu. Le module fournit le contrôleur persistant, les règles de progression et les garde-fous, pas une fausse promesse de singularité.

Aucune clé, dépense, API payante, fusion automatique ou modification Vercel n'est nécessaire à ce contrôleur.
