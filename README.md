# SmartSalle — IHM contextuelle (cuisine + salon)

Frontend uniquement (React + Vite + Three.js). Les capteurs sont **simulés** (aucun backend).

## Lancer
```bash
npm install
npm run dev      # http://localhost:5173
```

## Structure
- `src/store.js` : simulation temps réel (1 tick/s), pannes de capteurs, commandes d'appareils
- `src/scenarios.js` : les 8 scénarios de démonstration
- `src/context.js` : **cœur de l'adaptation** : lectures de capteurs → alertes, recommandations, état des pièces
- `src/hooks.js` : thème adaptatif (profil + luminosité de la pièce)
- `src/i18n.js` : français / anglais / arabe (RTL)
- `src/components/` : maison 3D, panneau de pièce, vue d'ensemble, démo, alerte prioritaire, commande vocale

## Démo
Bouton **Démo** (en haut à droite) : scénarios, curseur de lumière du jour, présence, pannes de capteurs (Normal / Figé / Panne).

## Commande vocale (Chrome)
« allume la lumière du salon », « éteins le four », « cuisine », « vue d'ensemble » (FR / EN / AR).
