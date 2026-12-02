# TODO — Cohérence Cardiaque (web)

## À faire

### Déploiement
- [ ] Tester l'installation PWA sur un vrai Android, un iPhone et macOS (Safari › Ajouter au Dock)
- [ ] Vérifier le bouton « Installer l'application » de l'accueil sur un vrai Android (invite) et un iPhone (marche à suivre) : testé avec une invite simulée seulement
- [ ] Fond figé signalé sur Android (2026-12-01) : confirmer la cause sur l'appareil — badge « qualité minimale » + avis « réduire les animations » sur l'accueil ?

### Validation sur appareils réels
- [ ] Mesurer les images/s sur un téléphone d'entrée de gamme avec GPU (le mode Auto devrait rester en Haute avec réduction adaptative)
- [ ] iPhone : son avec le bouton silencieux activé (`navigator.audioSession`), ambiance personnelle via Web Audio
- [ ] Android : signaux sonores écran verrouillé ou app en arrière-plan
- [ ] Écouter les sons refaits le 2026-12-01 (ressac, signal « vague », nappe céleste, vent, oiseaux, grillons, goutte) au casque et sur haut-parleur de téléphone : réglés par mesure (niveaux, spectre, enveloppe), pas à l'oreille

### Plus tard (sur demande)
- [ ] Aurores et Cosmos quasi immobiles à la vitesse par défaut (20 %) : 0,3 % et 0,1 % des pixels changent en 5 s (mesuré) — relever la vitesse par défaut ou l'échelle du réglage
- [ ] Orbe Lotus très petit par rapport aux autres styles
- [ ] Mode yeux fermés : souffle sonore qui suit la respiration, vibration aux changements de phase (Android)
- [ ] Rappels « 365 » (3 fois/jour, 5 min)
- [ ] Historique minimal des séances
- [ ] Élaguer : Aurore / Aurore réaliste font doublon
- [ ] Play Store via TWA ou Capacitor

## Fait

### Portage web (2026-11-29)
- [x] Projet web autonome depuis les sources Electron V21, Electron retiré
- [x] Code mort supprimé : `shaders.js`, `WebGLBackground.jsx`, chargement de textures jamais lues par les shaders
- [x] GPU : `powerPreference: 'high-performance'`, badge affichant le GPU réel ou le rendu logiciel, restauration après perte de contexte, libération des ressources GL
- [x] Correctif orbe ovale (shaders classique et étoile sans correction d'aspect)
- [x] PWA : manifest, icônes 192/512/maskable, service worker hors-ligne dès la 1re visite
- [x] Wake lock pendant la séance ; init audio dans le geste utilisateur (iOS)
- [x] Médias personnels persistés dans IndexedDB (image, vidéo, sons) + nettoyage des orphelins
- [x] Profil courant conservé entre les visites
- [x] Suppression du contournement « reset du thème en fin de séance » (sortie testée 6× avec vidéo locale, sans plantage)
- [x] Contrôles de séance révélés au tap (événements pointer) ; bouton plein écran masqué si non supporté
- [x] Workflow GitHub Actions → Pages

### Correctifs issus de la review (2026-11-29)
- [x] Grillons (Nuit désert) 84× trop forts → niveau visé exact (mesuré)
- [x] Notes tenues 6× trop fortes et pulsées → niveau exact, trémolo ±20 % (mesuré)
- [x] Volumes : un seul point d'application par bus, courbe v² constante
- [x] Horloge de respiration pure (`breath.js`, 6 tests) : plus de dérive, séance en cycles entiers, reprise au point exact
- [x] Signaux programmés sur l'horloge audio (`session.js`), annulés proprement en pause, son de départ
- [x] Sons personnels via Web Audio (signaux décodés, ambiance en flux) ; `audioSession` iOS
- [x] Décompte 3 s avec fondu d'entrée de l'ambiance ; gong, fondu et écran de fin
- [x] Orbe dans un petit canvas net (DPR plafonné), déplacé par le compositeur ; halo corrigé (double alpha)
- [x] Fonds statiques rendus une fois ; fond figé en pause
- [x] Étoiles en grille (coût constant, tailles en pixels) : Désert/Cosmos ×15 en rendu logiciel
- [x] Trace défilante (onde), identique en portrait et paysage, sans filtre de flou
- [x] Sans GPU : niveaux de qualité (Haute / Économie / Minimale / sans WebGL), résolution adaptative, repli CSS + orbe 2D
- [x] « Réduire les animations » respecté (fond figé, particules coupées)
- [x] Cibles tactiles 44 px, curseurs pointer + clavier, aria-labels, raccourcis (Espace, Échap, F, M), `100dvh`
- [x] Profils : mettre à jour, enregistrer sous, suppression confirmée
- [x] Libellés sans promesse d'effet ; binaural signalé « casque » ; rythmes groupés (cohérence / autres)
- [x] Vidéo YouTube/Vimeo dimensionnée au plus juste (au lieu de 300 % de l'écran)
- [x] Code découpé : config, audio, session, breath, gpu, shaders `.glsl`, composants

### Internationalisation et nom (2026-11-29)
- [x] Publication : dépôt `jmchantrein/train-your-heart`, un seul commit initial, site en ligne sur GitHub Pages
- [x] Workflow : `checkout` et `setup-node` en v7 (Node 24, fin de l'avertissement Node 20)
- [x] App renommée « Train your heart » (dépôt `train-your-heart`)
- [x] FR/EN : textes de l'interface (`locales.js`), libellés de données bilingues (`config.js`), langue du navigateur + bouton FR/EN, `<html lang>` à jour
- [x] Tests : mêmes clés et variables dans chaque langue, libellés de config complets, pluriels

### One-shots
- [x] 2026-11-29 — Dernières versions : React 19, Vite 8, Tailwind 4 (plugin Vite, styles de base en `@layer base`), lucide 1.x (icône YouTube remplacée), deploy-pages v5, Node 24 en CI
- [x] 2026-11-29 — Review complète (code, audio mesuré, UI mobile)
- [x] 2026-11-29 — Page blanche au double-clic : JS/CSS intégrés dans `dist/index.html` (fonctionne en file://), message explicite sur le gabarit source

### Réalisme des fonds, traînée et sons (2026-12-01)
- [x] Océan : scène remise à l'endroit (lumière en haut), rayons en éventail depuis un soleil hors cadre, inclinés et mouvants ; surface vue du dessous ; shader 25 % moins coûteux (mesuré en rendu logiciel)
- [x] Jungle : rais de soleil inclinés depuis la canopée (étaient verticaux, fixes et plus forts au sol) ; Désert : dunes en bas, ciel en haut (scène inversée)
- [x] Traînée de l'orbe : ruban continu à largeur et opacité progressives (les raccords entre tranches formaient des points qui glissaient)
- [x] Thème par défaut : Océan (fond, ambiance « Bord de mer », signal « Vague »)
- [x] Ambiance « Bord de mer » : vagues programmées sur l'horloge audio (montée, déferlement, écume qui se retire), durée/force/timbre/stéréo aléatoires, toutes les 7,5 à 12 s
- [x] Signal « Vague » : vraie petite vague qui déferle au changement de phase (était un grondement 15 dB sous les autres signaux)
- [x] « Drone spatial » → « Nappe céleste » : accord ouvert, notes à peine désaccordées qui enflent chacune à leur rythme, sans le 55 Hz ; −12 dB. Même traitement pour « Om terrestre » et les notes tenues
- [x] Signal « Cosmique » : quintes empilées à la place d'un triton, attaque adoucie
- [x] Bruit rose bouclé sans raccord pour toutes les ambiances (moins de souffle aigu) ; vent en rafales irrégulières ; niveaux réalignés par mesure
- [x] Oiseaux (phrases de 2 à 5 notes), goutte d'eau (hauteur montante), grillons (trains d'impulsions, deux insectes) : fini les glissandos façon « laser »
- [x] Binaural : −4,5 dB (était l'ambiance la plus forte)

### One-shots
- [x] 2026-12-01 — Bouton « Installer l'application » sur l'accueil (invite du navigateur sur Android/Chromium, marche à suivre sur iPhone/iPad, masqué une fois installée)
- [x] 2026-12-01 — Orbe classique refait (sphère lumineuse éclairée d'en haut, bord lissé, couronne, léger gonflement à l'inspiration) ; reflets remis en haut et bords lissés sur Eau et Cristal
- [x] 2026-12-01 — Océan 2,5× plus vif (mouvement net dès la vitesse minimale du réglage)
- [x] 2026-12-01 — « Réduire les animations » : l'accueil explique le fond figé et propose de l'animer quand même
- [x] 2026-12-01 — Installation sur Android : bouton toujours présent, marche à suivre par le menu tant que le navigateur n'a pas fourni son invite
