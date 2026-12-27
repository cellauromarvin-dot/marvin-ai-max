# Architecture multi-agents — choix et limites MARVIN AI MAX

## Objectif

Faire coopérer six spécialistes sans confondre séparation des rôles et indépendance des modèles. Le système doit garder les propositions, preuves, révisions et désaccords inspectables.

## Modèles d'architecture étudiés

### 1. Blackboard / espace de travail partagé

Le standard ETSI ENI décrit un blackboard comme un espace partagé où des agents spécialisés déposent des données d'entrée, des solutions partielles, alternatives et finales ; une entité de contrôle synchronise les contributions. C'est le modèle conceptuel retenu pour MARVIN.

Adaptation actuelle :
- événements append-only et versions monotones ;
- six contributions initiales, deux revues, six révisions ;
- provenance déclarée et lien de révision ;
- registres dérivés pour affirmations, hypothèses, réfutations alléguées et désaccords ouverts.

Source : https://www.etsi.org/deliver/etsi_gs/ENI/001_099/005/04.01.01_60/gs_ENI005v040101p.pdf

### 2. Superviseur, réseau et workflow en graphe

La documentation LangGraph distingue les topologies réseau, superviseur, hiérarchique et workflow personnalisé. Elle présente aussi le parallélisme comme une capacité du runtime du graphe (par exemple des branches parallèles / map-reduce), pas comme une propriété magique du prompt du superviseur.

Conséquence : MARVIN doit à terme séparer l'orchestrateur, l'état partagé et les exécuteurs d'agents. Une vraie exécution parallèle exige plusieurs tâches d'inférence indépendantes et un runtime qui sait les planifier.

Sources :
- https://langchain-ai.github.io/langgraphjs/concepts/multi_agent/
- https://langchain-ai.github.io/langgraphjs/agents/multi-agent/

### 3. Group chat séquentiel

La documentation AutoGen décrit un groupe où les agents partagent un fil commun, mais où le gestionnaire choisit un intervenant à la fois. C'est proche du round-robin actuel, pas du parallélisme. Le dépôt AutoGen historique est désormais archivé ; il sert de référence de conception, pas de dépendance à ajouter.

Sources :
- https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/group-chat.html
- https://github.com/microsoft/autogen

### 4. Inférence locale dans le navigateur

Transformers.js permet l'exécution de modèles dans le navigateur via ONNX Runtime. La documentation WebGPU précise que la prise en charge Safari/iOS dépend de la version et reste partielle. Pour un iPhone, charger plusieurs copies de modèles en parallèle risque d'augmenter fortement la mémoire et de faire interrompre l'onglet.

Sources :
- https://huggingface.co/docs/transformers.js
- https://github.com/huggingface/transformers.js/blob/main/packages/transformers/docs/source/guides/webgpu.md

## Décisions MARVIN

1. Ne pas ajouter LangGraph, AutoGen, Python, serveur distant ou autre dépendance à l'application web pour cette étape : coût, poids et compatibilité iPhone non justifiés.
2. Garder les six profils, contextes et mémoires distincts.
3. Garder le tableau noir comme source de vérité des événements, pas comme simple transcript mutable.
4. Ne jamais promouvoir une affirmation, une citation ou une réfutation générée en fait vérifié sans source contrôlée ou test reproductible.
5. Conserver les désaccords ouverts ; ne pas fabriquer de consensus.
6. Ne pas annoncer de parallélisme réel : les 14 générations du cycle actuel sont séquentielles sur une instance de modèle partagée.
7. Étape future avant le parallélisme : mesurer sur iPhone la mémoire et la latence d'un seul modèle, puis tester un ordonnanceur de tâches avec une concurrence strictement limitée. N'instancier plusieurs modèles qu'après une mesure réelle et sans dépasser le budget de 0 €.
8. Une modification de code proposée par un agent reste un candidat : revue indépendante, tests exécutés et approbation humaine avant toute fusion.

## Limites

- Les marqueurs du registre sont extraits du texte généré ; les agents peuvent omettre un marqueur ou l'employer à tort.
- Les URL et identifiants de sources sont de la provenance déclarée ; ils ne prouvent pas que la source soutient l'affirmation.
- Le stockage local append-only grandit avec les cycles ; prévoir ultérieurement une exportation / archivage explicite contrôlé par l'utilisateur, sans suppression automatique.
