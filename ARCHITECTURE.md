# Architecture — Rallye des Cols de France (3D Modulaire)

## Stack & Contraintes
- **Moteur 3D :** Three.js (ES Modules via `importmap` dans `index.html`, zéro bundler).
- **Cible :** Smartphone (Pixel), portrait & paysage, plein écran verrouillé (`100dvh`), contrôles tactiles un pouce.
- **Audio :** Synthèse procédurale uniquement (Web Audio API), aucun fichier externe.

## Arborescence
- `index.html` : Structure DOM, `importmap` Three.js, HUD minimaliste (vitesse, chrono, boutons tactiles).
- `style.css` : Verrouillage viewport, boutons tactiles gauche/droite/frein, responsive.
- `src/main.js` : Chef d'orchestre — initialise la scène, la boucle `requestAnimationFrame` et relie les modules.
- `src/core/InputTouch.js` : Gestion du tactile (zones gauche/droite + clavier pour tests).
- `src/world/MountainRoad.js` : Génération procédurale de la route sinueuse en montée, ravins, parois rocheuses et virages en épingle.
- `src/entities/RallyCar.js` : Voiture de rallye 3D low-poly, physique arcade (accélération, dérapage/drift, adhérence, caméra poursuite).

## Règles pour les agents IA (Jules)
1. Ne jamais fusionner les fichiers en un monolithe.
2. Chaque nouveau système (ex: `src/audio/EngineAudio.js`, `src/world/Weather.js`) doit être un module ES autonome importé dans `src/main.js`.
3. Garder les contrôles tactiles toujours accessibles sans masquer le centre de l'écran.
