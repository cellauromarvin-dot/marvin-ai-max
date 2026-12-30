# Revue indépendante des candidats d'évolution

## Règle

Un candidat ne peut entrer dans le registre d'évolution que si :
- son auteur est l'un des six agents connus ;
- deux autres agents distincts ont relu le même SHA exact ;
- chaque revue contient une décision explicite et une justification substantielle ;
- aucun relecteur ne rejette le candidat ;
- le moteur d'évolution confirme les preuves CI et l'absence de régression mesurée.

## Frontière de confiance

Ce module valide la structure des revues fournies par son appelant. Il ne prouve pas l'identité réelle d'un agent, ne récupère pas lui-même les journaux GitHub et ne vérifie pas la véracité des justifications. L'orchestrateur doit obtenir les décisions des agents indépendamment et les preuves CI directement depuis GitHub.

## Approbation humaine

Même après deux avis favorables et des tests réussis, le résultat est uniquement « admissible à la revue humaine ». Aucune fusion, publication ou approbation humaine n'est déduite automatiquement.

## Test

`node --test tests/agent-independent-review.test.js`
