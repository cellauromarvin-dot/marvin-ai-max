# MARVIN AI MAX

Assistant personnel installable sur iPhone (PWA), avec mémoire locale, notes, projets et moteur IA distant optionnel.

## Déploiement recommandé

1. Importer ce dépôt GitHub dans Vercel.
2. Dans Vercel → Project Settings → Environment Variables, ajouter :
   - `OPENAI_API_KEY` : la clé API OpenAI (uniquement côté serveur).
   - `OPENAI_MODEL` : facultatif, par défaut `gpt-4.1-mini`.
3. Redéployer le projet.
4. Ouvrir l'URL Vercel sur iPhone. Dans Réglages, définir l'adresse du serveur sur `https://VOTRE-DOMAINE.vercel.app/api`.
5. Tester. La clé API ne doit jamais être ajoutée dans le navigateur, GitHub ou le code source.

## API

- `GET /api/health` : état du service et présence de la variable secrète (sans révéler sa valeur).
- `POST /api/chat` : reçoit `{ "message": "...", "context": [] }` et renvoie `{ "reply": "..." }`.

## Confidentialité et limites

Les mémoires, notes et projets de l'application restent dans le stockage local du navigateur. Lorsqu'une question est envoyée au moteur distant, le message et les extraits de mémoire pertinents sont transmis au serveur puis au fournisseur IA. Ne pas enregistrer de mots de passe, données bancaires ou informations sensibles. Prévoir des limites de dépenses et de débit dans le compte fournisseur avant une utilisation publique.

Le mode local reste utilisable sans clé API. Ce projet ne mine pas de cryptomonnaie et ne génère pas de revenus automatiquement.
