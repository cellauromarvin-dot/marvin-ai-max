# MARVIN AI MAX — moteur d'évolution mesurée des candidats

## But

`agent-evolution-engine.js` fournit un registre déterministe pour comparer des variantes de code à une référence, génération après génération. Il ne prétend pas rendre un modèle plus intelligent par simple duplication du code.

## Cycle

1. Un agent propose une modification dans une branche isolée.
2. La variante est testée par GitHub Actions.
3. Le contrôleur récupère les résultats du workflow et vérifie que le SHA testé correspond exactement au commit candidat.
4. Le moteur compare qualité, latence et mémoire à la référence.
5. Il refuse toute régression sur ces trois mesures et ne retient que les candidats présentant une amélioration mesurée.
6. La meilleure variante admissible devient la référence de la génération suivante.

## Garde-fous

- Limites configurables et plafonnées à 50 générations et 100 candidats par génération.
- Pas d'exécution de code candidat dans ce module.
- Pas de commit, de fusion, de déploiement, d'appel IA ni de dépense.
- Les URL et SHA de preuve doivent venir d'une lecture réelle de GitHub Actions ; un texte généré par un modèle n'est pas une preuve.
- Un test CI réussi prouve uniquement que les tests exécutés ont réussi, pas que le changement est sûr ou intelligent.
- Les mesures doivent être produites par un benchmark reproductible ; ne pas inventer les scores.

## Mesures

- `quality` : score d'un benchmark stable, de 0 à 100.
- `latencyMs` : durée mesurée en millisecondes.
- `memoryMb` : mémoire mesurée en mégaoctets.

Le moteur applique une règle stricte sans régression : qualité non diminuée, latence et mémoire non augmentées, et au moins une amélioration stricte. Cette règle peut refuser un compromis qualité/vitesse ; c'est volontaire pour éviter qu'un gain artificiel masque une régression.

## Tests

`node --test tests/agent-evolution-engine.test.js`

Ces tests valident le registre et les règles de sélection. Ils ne constituent pas un benchmark de l'application et ne lancent aucun code candidat.
