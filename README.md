# MARVIN AI MAX

Assistant personnel installable sur iPhone (PWA), avec mémoire locale, notes, projets et espace d'agents supervisés.

## Site public

Le frontend est publié sur Vercel : https://marvin-ai-max.vercel.app

GitHub Pages héberge les fichiers statiques. Il ne peut pas exécuter les routes serveur dans `api/`. Le moteur IA nécessite donc un hébergement serveur séparé.

## Cerveau IA local sur l'appareil

Dans Chat, le bouton « Télécharger et activer le cerveau IA » charge le modèle ouvert `onnx-community/Qwen3-0.6B-Instruct-ONNX` avec Transformers.js. Le modèle quantifié demande un premier téléchargement d'environ 650 Mo ; Wi-Fi et espace libre sont recommandés. Le navigateur tente WebGPU puis utilise WASM/CPU si nécessaire. Une fois les fichiers présents dans le cache du navigateur, les conversations peuvent être générées localement sans envoyer les messages à l'API OpenAI et sans crédit par message. Le navigateur peut toutefois effacer son cache ; le modèle devra alors être téléchargé de nouveau. La vitesse dépend fortement du téléphone et du navigateur. Sur iPhone, garder MARVIN ouvert pendant le premier téléchargement et le chargement. Le modèle 0.6B est volontairement compact : il est réellement génératif, mais ses réponses sont moins puissantes qu'un grand modèle cloud.

Référence du modèle et exemple Transformers.js : https://huggingface.co/onnx-community/Qwen3-0.6B-Instruct-ONNX

## Activer le moteur IA

1. Importer ce dépôt dans Vercel (ou déployer les routes API sur un hébergeur Node compatible).
2. Ajouter la variable d'environnement `OPENAI_API_KEY` dans les réglages du projet. Ne jamais la mettre dans GitHub Pages, dans le navigateur ou dans le dépôt.
3. Facultatif : définir `OPENAI_MODEL`. Le modèle par défaut est `gpt-4.1-mini`.
4. Déployer le projet serveur.
5. Dans MARVIN AI MAX → Réglages, saisir l'adresse de base de l'API, par exemple `https://VOTRE-PROJET.vercel.app/api`.
6. Utiliser le bouton Tester, puis lancer une conversation ou une analyse dans l'onglet Agents.


## Moteur vidéo gratuit expérimental

Le fichier `motion-engine.html` ajoute MARVIN Motion Engine : un moteur procédural exécuté dans le navigateur, sans clé API ni crédits. Il anime des compositions Canvas et exporte un fichier vidéo lorsque le navigateur prend en charge `MediaRecorder`. Cette version produit des vidéos graphiques silencieuses ; elle ne prétend pas remplacer un modèle de génération photoréaliste. Les modèles vidéo ouverts comme Wan 2.2 existent, mais nécessitent une machine équipée d'un GPU puissant ; par exemple, les variantes lourdes de HunyuanVideo demandent des dizaines de Go de mémoire GPU. Voir les [modèles HunyuanVideo](https://github.com/Tencent-Hunyuan/HunyuanVideo) et la [documentation Hugging Face Spaces](https://huggingface.co/docs/hub/en/spaces-overview) sur les limites du calcul gratuit.

## Moteur vidéo gratuit expérimental

`motion-engine.html` propose un moteur procédural local qui anime une composition et peut rechercher des images sur Wikimedia Commons. Les résultats sont filtrés selon les métadonnées de licence et affichent leur auteur, leur licence et la page source. La disponibilité des images dépend de leurs droits et de leur autorisation CORS. Le rendu reste exécuté dans le navigateur et n'utilise aucun crédit IA. Il ne génère pas encore de scènes photoréalistes ni de voix synchronisée. Documentation : [API Commons et CORS](https://www.mediawiki.org/wiki/API:Cross-site_requests) et [métadonnées de licence](https://commons.wikimedia.org/wiki/Commons:Machine-readable_data).

## Activer le rendu vidéo (facultatif)

1. Créer un compte Runway Dev sur https://dev.runway.com/ et générer une clé API. Les crédits API sont distincts des crédits de l’application Runway.
2. Dans Vercel → Settings → Environment Variables, ajouter `RUNWAYML_API_SECRET` avec la clé API Runway.
3. Ajouter `MARVIN_VIDEO_ACCESS_TOKEN` avec un jeton long et aléatoire de ton choix. Ce jeton protège les appels de génération et de suivi vidéo.
4. Redéployer le projet Vercel après l’ajout des variables.
5. Dans MARVIN AI MAX → Réglages, saisir le même `MARVIN_VIDEO_ACCESS_TOKEN` dans « Jeton d’accès personnel ». Ne saisis jamais la clé Runway dans le navigateur.
6. Dans Studio, choisir 480p, 720p ou 1080p. Le coût estimé est affiché avant lancement ; une confirmation est demandée. PixVerse V7 produit un clip de 3 à 60 secondes avec audio généré.

Le prix indicatif Runway Dev est de 3,552 crédits/s en 480p, 7,104 crédits/s en 720p et 14,208 crédits/s en 1080p ; 1 crédit coûte 0,01 USD. Le montant affiché est arrondi au crédit supérieur et peut varier si le fournisseur modifie ses tarifs. Les liens vidéo de sortie sont temporaires (environ 24 à 48 heures) : télécharge les fichiers dès qu’ils sont prêts.

## API

- `GET /api/health` : état du service et présence de la variable secrète (sans révéler sa valeur).
- `POST /api/chat` : reçoit `{ "message": "...", "context": [], "history": [] }` et renvoie `{ "reply": "..." }`. `history` est facultatif ; le serveur ne conserve que les 12 derniers tours valides `user`/`assistant` et limite la taille de chaque message.
- `POST /api/agents` : orchestre quatre rôles spécialisés en parallèle, une critique croisée puis une synthèse. Le cycle est borné à six appels IA et ne modifie aucun fichier ni service externe.\n- `POST /api/improve` : analyse un objectif et l'inventaire non sensible de l'application, puis renvoie jusqu'à quatre propositions structurées avec tests, risques et retour arrière. Le laboratoire ne modifie jamais le dépôt ; chaque proposition doit être examinée.\n- `POST /api/evaluate` : exécute trois épreuves reproductibles (calcul, incertitude, respect des consignes), puis les fait noter par un évaluateur IA. Le score est indicatif, enregistré localement et comparable entre versions ; il ne mesure pas une intelligence générale.
- Les routes autorisent les requêtes navigateur provenant du site GitHub Pages du projet.

## Agents et amélioration continue supervisée

L'onglet Agents permet de demander un audit IA, de stocker les propositions d'amélioration, d'utiliser le laboratoire d'évolution supervisée et de suivre les missions. Lorsque le cerveau Qwen3 local est chargé dans Discussion, le conseil fait travailler six agents spécialisés (Explorateur, Architecte, Scientifique, Ingénieur, Contradicteur, Gardien de la fiabilité). Chaque agent dispose d'une mission et d'une mémoire personnelle ; les contributions sont partagées dans un tableau collectif, puis deux passes de revue scientifique et de fiabilité les critiquent. Un deuxième tour round-robin donne ensuite à chaque agent les cinq contributions des autres et les deux revues afin qu'il défende ou révise sa position. Les connaissances révisées restent marquées comme non vérifiées tant qu'un contrôle humain n'a pas été effectué. Les six agents utilisent le même modèle local chargé sur l'appareil : ils sont isolés par rôle, contexte et mémoire, mais ne constituent pas six modèles de langage indépendants. Sans modèle chargé, le conseil conserve un mode de secours déterministe. Le conseil génère des propositions mais n'écrit ni ne publie de code. Le banc d'essai fournit un score indicatif reproductible pour suivre les progrès d'une version à l'autre. Les changements de code, connexions, dépenses et actions externes doivent rester soumis à validation humaine. Il n'y a pas d'auto-modification illimitée ni d'exécution en arrière-plan dans GitHub Pages.

### Atelier de développement supervisé

Dans l'onglet Agents, l'atelier de développement accepte un extrait JavaScript fourni par l'utilisateur et un objectif. Le modèle Qwen3 local peut proposer un fichier révisé, un résumé, des risques et un plan de tests. La proposition est enregistrée comme élément à examiner ; elle ne modifie pas le dépôt et n'est jamais exécutée automatiquement. Le contrôle intégré compile uniquement la syntaxe JavaScript avec le constructeur de fonction, sans exécuter le code. Il ne remplace pas les tests du projet, la revue du diff ni l'exécution dans un environnement isolé. Ne colle aucun secret ou code confidentiel dans cet atelier.

## Confidentialité et limites

Les mémoires, notes, projets et propositions sont stockés localement dans le navigateur.

### Mémoire documentaire extensible

Les connaissances documentaires sont désormais migrées vers un magasin IndexedDB dédié, avec un enregistrement par fragment et des index sur les sujets et les URL. Cela évite de conserver toute la bibliothèque dans l'enregistrement principal de l'application et facilite une évolution future vers la pagination et la recherche par lots. Les anciennes bibliothèques sont migrées automatiquement à l'ouverture, sans supprimer les données. Le cerveau local récupère aussi quelques extraits pertinents pour les intégrer au contexte de réponse.

Limite actuelle : l'application charge encore les fragments documentaires en mémoire vive pour ses écrans et outils existants. La capacité reste donc limitée par le quota de stockage et la mémoire du navigateur/appareil ; ce n'est pas une mémoire infinie ni encore une architecture serveur distribuée. La prochaine étape sera la consultation paginée et la recherche directement dans le magasin, sans charger toute la bibliothèque.

### Sauvegarde Memory Matrix en image

Dans l’onglet Mémoire, choisis une photo porteuse puis MARVIN cache la sauvegarde dans les bits de poids faible des canaux RGB (stéganographie LSB). Les 7 bits supérieurs de chaque canal sont préservés ; la sortie PNG est donc visuellement très proche de l’originale. Le format inclut une empreinte SHA-256 et la restauration vérifie l’intégrité avant de proposer le remplacement des données locales. Ce procédé masque les données mais ne les chiffre pas : garde le PNG privé. La capacité dépend de la taille de la photo (3 bits par pixel, avant l’en-tête) et la charge utile est limitée à 4 Mio. Le PNG ne doit pas être recompressé ou modifié ; pour les sauvegardes volumineuses, utilise l’export JSON. Lorsqu'une question est envoyée au moteur distant, le message et les extraits de mémoire pertinents sont transmis au serveur puis au fournisseur IA. Ne pas enregistrer de mots de passe, données bancaires ou informations sensibles. Configure des limites de dépenses et de débit chez le fournisseur IA avant toute utilisation régulière.

Le mode local reste utilisable sans clé API. Le moteur distant nécessite un déploiement serveur et une clé API facturée selon l'usage. MARVIN AI MAX ne mine pas de cryptomonnaie et ne génère pas automatiquement de revenus.


### Tableau noir versionné des six agents

Le conseil local conserve un journal append-only des contributions initiales, des deux revues et des révisions. Chaque événement reçoit une version monotone, un lien vers l'événement précédent, le cycle, le rôle, les sources déclarées et, pour une révision, l'identifiant de la contribution remplacée. Les registres dérivés séparent affirmations, hypothèses à tester, réfutations alléguées et désaccords ouverts. Aucune entrée issue du modèle n'est promue automatiquement au statut vérifié ; une réfutation reste explicitement non vérifiée jusqu'au contrôle d'une preuve par un humain. Le journal est stocké dans IndexedDB avec l'état local de l'application et n'est envoyé à aucun service.


Les choix d'architecture multi-agents, les références open source et les limites du parallélisme local sont détaillés dans [docs/MULTI-AGENT-ARCHITECTURE.md](docs/MULTI-AGENT-ARCHITECTURE.md).
