# Architecture — Rallye des Cols de France (3D modulaire)

## Stack & Contraintes
- **Moteur 3D :** Three.js (ES Modules via `importmap` dans `index.html`, zéro bundler).
- **Cible :** Smartphone (Pixel), portrait & paysage, plein écran verrouillé (`100dvh`), contrôles tactiles un pouce.
- **Audio :** Synthèse procédurale uniquement (Web Audio API), aucun fichier externe.

## Arborescence
- `index.html` : Structure DOM, `importmap` Three.js, HUD minimaliste (vitesse, chrono, boutons tactiles).
- `style.css` : Verrouillage viewport, boutons tactiles gauche/droite/frein, responsive.
- `src/main.js` : Chef d'orchestre — initialise la scène, la boucle `requestAnimationFrame` et relie les modules.
- `src/core/InputTouch.js` : Gestion du tactile (zones gauche/droite + clavier pour tests).
- `src/world/MountainRoad.js` : Route montagneuse sinueuse, relief, garde-fous, végétation et ligne d'arrivée.
- `src/entities/RallyCar.js` : Modèle 3D de voiture de rallye (carrosserie, habitacle, roues, phares et numéros).
- `src/entities/OpponentAI.js` : Trajectoire et vitesse de l'adversaire contrôlé par l'ordinateur.

## Plan de travail modulaire
1. **Socle visuel et course jouable (livré)** : décor de montagne, voitures 3D, conduite, HUD, adversaire et arrivée.
2. **Conduite rallye** : adhérence, freinage, dérapage, collisions et pénalités hors-piste, isolés dans un module de physique.
3. **Contenu de championnat** : plusieurs spéciales, sélection de voitures et progression avec records locaux.
4. **Finition** : audio procédural, météo, particules, effets de caméra et optimisation mobile.

Les étapes 2 à 4 restent indépendantes du rendu et de l'interface : les ajouter comme modules autonomes, puis les relier depuis `src/main.js`.

## Règles de modularité
1. Ne jamais fusionner les fichiers en un monolithe.
2. Chaque nouveau système (ex. `src/audio/EngineAudio.js`, `src/world/Weather.js`) doit être un module ES autonome importé dans `src/main.js`.
3. Garder les contrôles tactiles toujours accessibles sans masquer le centre de l'écran.
