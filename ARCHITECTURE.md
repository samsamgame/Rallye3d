# Architecture — Rallye 3D (6 Modules)

- `index.html` / `style.css` : Coque HTML/CSS plein écran (`100dvh`), HUD télémétrie, barre de progression et contrôles tactiles multi-touch.
- `src/core/InputTouch.js` : Gestion multi-touch mobile avec glissement de pouce, clavier et mode accélération auto 1 pouce.
- `src/physics/RallyPhysics.js` : Physique rallye (dérive contrôlée, force centrifuge, roulis de caisse, adhérence asphalte/terre/verglas, rebond glissière et collisions).
- `src/audio/EngineAudio.js` : Synthèse audio Web Audio API (moteur boîte 5 rapports, crissement pneus, gravier hors-piste, bips départ et chocs).
- `src/fx/DriftParticles.js` : Pool `InstancedMesh` de 120 particules (fumée de dérapage, projections de gravier, étincelles de glissière).
- `src/world/TrackConfigs.js` & `src/world/MountainRoad.js` : Catalogue des 3 spéciales (Tourmalet, Galibier verglas, Turini nuit) et des 3 voitures avec génération procédurale optimisée.
- `src/entities/RallyCar.js` & `src/entities/OpponentAI.js` : Modèles 3D des voitures avec livrées dynamiques, phares de nuit et IA rivale.
- `src/ui/RaceMenu.js` & `src/ui/PaceNotes.js` : Menu Garage/Spéciales avec records par col et copilote dynamique annonçant les virages serrés et épingles.
- `src/main.js` : Boucle principale Three.js, caméra dynamique (FOV vitesse + tremblements) et orchestration des modules.
