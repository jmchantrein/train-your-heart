# Train your heart

*Heart coherence breathing guide · Guide de cohérence cardiaque*

**Démo** : https://jmchantrein.github.io/train-your-heart/

Guide de respiration : un orbe monte à l'inspiration et descend à l'expiration, et laisse derrière lui l'onde de la respiration. Les fonds sont animés en shaders WebGL et les ambiances sonores synthétisées en Web Audio.

Application web installable (PWA), en français et en anglais, multiplateforme : Android, iOS, macOS, Windows, Linux. Elle fonctionne hors-ligne et **avec ou sans GPU**.

## Fonctionnalités

- Rythmes :
  - cohérence cardiaque à 6 respirations/min (4/6, 5/5) ;
  - autres techniques (carré, 4-7-8) ;
  - réglage libre avec rétentions.
- Séance en cycles entiers : décompte de 3 s, gong et fondu en fin de séance, écran récapitulatif.
- Signaux sonores calés à l'échantillon près sur l'horloge audio : ils continuent même écran masqué ou onglet en arrière-plan.
- 9 fonds animés, 6 styles d'orbe, trace défilante.
- 8 sons de transition et 14 ambiances synthétisés. Les sons binauraux nécessitent un casque.
- Médias personnels (image, vidéo locale, YouTube, Vimeo, sons) stockés dans le navigateur (IndexedDB).
- Profils : enregistrer, mettre à jour, supprimer.
- Écran maintenu allumé pendant la séance.
- Français et anglais : langue du navigateur par défaut, bouton FR/EN sur l'accueil.

## Qualité graphique

| Niveau | Quand | Rendu du fond |
|---|---|---|
| Haute | GPU détecté | Pleine résolution, 30 i/s, résolution réduite automatiquement si les images/s chutent |
| Économie | Rendu logiciel (pas de GPU) | 40 % de résolution, 20 i/s, adaptative |
| Minimale | Choix manuel ou « réduire les animations » du système | Rendu une fois, puis figé |
| Sans WebGL | Navigateur sans WebGL | Dégradés CSS, orbe dessiné en 2D |

Le réglage « Auto » (Paramètres › Visuels) choisit le niveau tout seul. Les fonds statiques ne sont jamais redessinés.

Pour activer l'accélération matérielle si le badge indique « Sans GPU » :
- **Chrome / Edge** : Paramètres › Système › *Utiliser l'accélération graphique* (diagnostic : `chrome://gpu`).
- **Firefox** : Paramètres › Performances (diagnostic : `about:support`).

## Raccourcis en séance

| Touche | Action |
|---|---|
| Espace | Pause / reprise |
| Échap | Quitter la séance |
| F | Plein écran |
| M | Couper / rétablir le son |

## Développement

Node ≥ 22.12 (Vite 8). Stack : React 19, Vite 8, Tailwind 4.

```bash
npm install
npm run dev       # serveur de dev
npm test          # tests : horloge de respiration, traductions (node:test, sans dépendance)
npm run build     # build statique dans dist/
npm run preview   # sert dist/ (service worker actif)
```

## Ouvrir sans serveur

`npm run build` produit un `dist/index.html` autonome (JS et CSS intégrés) : un double-clic suffit pour l'ouvrir. Dans ce mode, le hors-ligne et l'installation ne sont pas disponibles, faute de service worker.

Le `index.html` à la racine est le gabarit source de Vite : il ne s'ouvre pas tel quel.

## Déploiement (GitHub Pages)

Chaque push sur `main` lance `.github/workflows/deploy.yml` : tests, build, puis publication de `dist/`.

Activation, une seule fois : **Settings › Pages › Build and deployment › Source : GitHub Actions**.

Les chemins sont relatifs (`base: './'`) : le site fonctionne à la racine d'un domaine comme dans un sous-dossier (`https://<user>.github.io/<repo>/`).

## Installation sur l'appareil

Une fois installée, l'application s'ouvre en plein écran depuis son icône, sans barre de navigateur, y compris hors-ligne.
L'accueil propose un bouton *Installer l'application* : il déclenche l'invite du navigateur quand elle existe (Chrome, Edge, Samsung Internet ; sur Android, Chrome ne la fournit qu'après une trentaine de secondes), sinon il affiche la marche à suivre sur Android et sur iPhone / iPad. Le bouton disparaît une fois l'app installée. Par les menus du navigateur :

- **Android** (Chrome) : menu ⋮ › *Installer l'application*
- **iOS / iPadOS** (Safari) : Partager › *Sur l'écran d'accueil*
- **macOS** : Safari › Fichier › *Ajouter au Dock*, ou Chrome › *Installer*
- **Windows / Linux** : Chrome ou Edge › icône d'installation dans la barre d'adresse

## Structure

| Fichier | Rôle |
|---|---|
| `src/App.jsx` | Vues accueil, séance, profils ; état de l'application |
| `src/breath.js` | Horloge de respiration (fonctions pures, testées dans `breath.test.js`) |
| `src/session.js` | Pilote de séance : décompte, pause, fin, programmation des sons sur l'horloge audio |
| `src/audio.js` | Moteur Web Audio : bus de volume, sons synthétisés, sons personnels, fondus |
| `src/gpu.js` | Contexte WebGL, détection GPU, niveaux de qualité, résolution adaptative |
| `src/shaders/*.glsl` | Shaders des fonds et des orbes |
| `src/components/` | Fond, orbe et trace, barre latérale, paramètres |
| `src/orb2d.js` | Orbes en Canvas 2D (aperçus, repli sans WebGL) |
| `src/config.js` | Thèmes, rythmes, sons, profil par défaut (libellés bilingues `{ fr, en }`) |
| `src/install.js` | Bouton d'installation (invite du navigateur, ou marche à suivre sur iOS) |
| `src/locales.js`, `src/i18n.jsx` | Textes de l'interface FR/EN, détection et choix de la langue |
| `src/mediaStore.js` | Fichiers personnels dans IndexedDB |
| `public/sw.js`, `public/manifest.webmanifest` | Hors-ligne, installation |

## Ajouter une langue

1. Dans `src/locales.js`, ajouter la langue à `LANGS` et un bloc complet dans `MESSAGES`.
2. Dans `src/config.js`, ajouter la clé de langue à chaque libellé `{ fr, en }`.
3. `npm test` signale toute clé ou tout libellé manquant.
4. Le bouton de l'accueil bascule entre deux langues : au-delà, le remplacer par une liste.
