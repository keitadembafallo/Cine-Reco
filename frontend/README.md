# CinéReco — frontend

Application React (Vite + Tailwind CSS), en ligne sur https://keitadembafallo.github.io/Cine-Reco/

En développement, elle utilise l'API FastAPI du projet. Une fois construite, elle calcule les recommandations
dans le navigateur (`src/engine.js`) et n'a plus besoin de l'API.

```bash
npm install
npm run dev      # http://localhost:5173 (l'API doit tourner sur http://localhost:8000)
npm run lint
npm run build
```

Adresse de l'API : variable `VITE_API_URL` (par défaut `http://localhost:8000`). La définir au moment du build
fait utiliser l'API à la version construite.
Voir le README à la racine du projet pour l'architecture et le lancement complet.
