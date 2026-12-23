# 🏰 CV en ligne 8 bits — Emilien DARNE

CV web statique, interactif et accessible, publié avec **GitHub Pages**.

- **Dépôt :** <https://github.com/energilien/page_cv>
- **Site :** <https://energilien.github.io/page_cv/>
- **Source du contenu :** [`cv.md`](cv.md)

> ⚠️ **Confidentialité** — Aucune donnée personnelle sensible n'est publiée : ni téléphone, ni adresse
> postale, ni e-mail personnel. Le contact se fait **uniquement** via
> [le profil GitHub](https://github.com/energilien).

---

## 1. Concept

Le CV se lit comme une **quête dans un château médiéval en pixel art 8 bits** : chaque section du CV
est une zone du château, et un **petit chevalier** (construit en cubes CSS 3D, sans Three.js) gravit les
paliers au fil du défilement. Le décor reste toujours confiné à un **rail latéral de 11 rem** sur grand
écran : il ne recouvre jamais le texte et disparaît entièrement sur mobile, en mode Parchemin et avec
`prefers-reduced-motion`.

À la première visite, une **introduction cinématique** (environ 10 secondes, dessinée en Canvas 2D
vectoriel haute définition, sans image ni bibliothèque) précède le CV : un chevalier sort de son château,
saute dans sa calèche, est poursuivi par un dragon, percute un arbre, tombe, trouve un rouleau, le lit…
et « BAM ! » le CV apparaît. Elle se saute à tout moment et ne s'affiche jamais sans JavaScript.

## 2. Plan complet du CV (zones du château)

| # | Zone du château | Ancre | Contenu du CV | Badge d'inventaire (HUD) | Palier du chevalier |
|---|-----------------|-------|---------------|--------------------------|---------------------|
| — | En-tête / donjon | `#haut` | Nom, accroche BTS CIEL, présentation, sommaire des 5 zones, image du château | — | — |
| I | **Pont-levis** | `#profil` | Phrase d'accroche, citation, fiche du héros (classe, forteresse, équipement, quête), centres d'intérêt et hobbies | Badge « pont-levis » | 1 |
| II | **La forge** | `#competences` | 4 cartes : Épée (développement & outils, `#competences-dev`), Bouclier (cybersécurité, réseaux & tests, `#competences-secu`), Bourse (vente, accueil & bien-être animal), Armure (qualités humaines) | Badges « épée » et « bouclier » | 2 |
| III | **La bibliothèque** | `#formation` | Frise des diplômes : BTS CIEL (IRUP), Bac Pro TCVA, brevet, BSR | Badge « grimoire » | 3 |
| IV | **La tour des quêtes** | `#experiences` | Stages Botanic et Jardins des Monts d'Or, CDI Cuisinier Memphis Café, projet « Ce CV web interactif » | Badge « bannière » | 4 |
| V | **La salle du trône** | `#contact` | Lien unique vers GitHub + rappel de confidentialité | Badge « clé » | 5 |

**Éléments transverses**

- **Sommaire** dans l'en-tête : 5 liens vers les ancres des zones.
- **Mini-HUD d'inventaire** (`<aside>`) : jauge de quête 0–100 % (`role="progressbar"`, `aria-valuenow` et
  `aria-valuetext` mis à jour) + 6 badges pixel cliquables (`data-cible`) liés aux ancres. Le badge de la
  zone lue porte `aria-current="true"` ; dans la forge, l'épée ou le bouclier s'activent selon la carte
  lue (ou le badge cliqué).
- **Annonces vocales** (`aria-live="polite"`) lors d'un changement de zone ou de réglage.
- **Pied de page** : année mise à jour par script, code source, retour en haut.

## 3. Fonctionnalités

### Introduction cinématique (accueil)

- **Rendu vectoriel HD** : `<canvas>` redimensionné au DPR (plafonné à 2), unités de scène (600 unités de
  haut en paysage, 690 en portrait), tracés vectoriels, dégradés, halos et particules. **Aucune image,
  aucune police web, aucune bibliothèque** : tout est dans `js/intro.js` (~112 Ko brut, ~28 Ko gzip).
- **Déroulé (~10 s)** : nuit étoilée → la herse s'ouvre → le chevalier traverse le pont-levis, saute dans
  sa calèche (le cheval se cabre) → le dragon surgit et crache du feu → course-poursuite, l'aube se lève
  → impact contre l'arbre, le chevalier est éjecté → le rouleau se décroche, roule jusqu'à lui et s'envole
  dans ses mains → il le lit, le parchemin grandit jusqu'à occuper l'écran → « BAM ! » et fondu vers le CV.
- **Texte** : titre « La quête commence », légende contextuelle (masquée à la fin), écran « BAM ! Le CV
  d'Emilien est déverrouillé ».
- **Se passer l'intro** : bouton « Passer l'intro » ou touche **Échap** (fondu de 0,5 s puis retrait).
  L'intro se joue **une fois par session** (`sessionStorage` `cv-intro-vue = "1"`).
- **Rejouer / désactiver par l'URL** : `?intro=1` force la lecture même si la session a déjà vu l'intro ;
  `?intro=0` la désactive.
- **Accessibilité** : `role="dialog"`, `aria-modal="true"`, titre et description `sr-only`, focus piégé
  sur le bouton (Tab / Maj+Tab), reste de la page rendu `inert` + `aria-hidden` pendant la lecture puis
  libéré, focus rendu à `<main id="contenu">` (qui reçoit `tabindex="-1"`), annonce dans `#annonce`.
  Avec `prefers-reduced-motion: reduce`, l'intro n'est **jamais** lancée. Sans JavaScript, l'overlay reste
  caché (`display: none`) et le CV s'affiche normalement.
- **Filet de sécurité** : un minuteur de 15 s dans `<head>` retire la classe `intro-en-cours` si le script
  ne démarrait pas ; la classe est posée avant le premier rendu pour éviter tout flash du CV.
- **Sans incidence sur le reste** : la scène, les particules et les événements sont coupés à la fin
  (`cancelAnimationFrame`, écouteurs retirés). Les captures de contrôle sont dans
  `C:\Users\emili\page_cv_apercu\galerie_intro.html` (hors dépôt).

### Thème Nuit / Jour

- **Nuit (défaut)** : indigo profond, or des torches, lune orangée, étoiles et nuages pixellisés.
- **Jour** : ciel bleu clair, soleil, nuages, château clair (`chateau-jour-*.webp`), encre foncée.
- Le bouton « Jour » (`aria-pressed`) bascule le thème, l'image d'en-tête (`src`/`srcset`), la couleur du
  navigateur (`meta name="theme-color"`) et mémorise le choix dans `localStorage` (`cv-theme`).

### Mode « Parchemin » (lecture rapide)

- Bouton « Parchemin » (`aria-pressed`) : fond papier clair, **aucune 3D ni animation**, décor masqué,
  HUD replacé dans le flux au-dessus du CV. Mémorisé dans `localStorage` (`cv-lecture`).
- Activé **automatiquement** si `prefers-reduced-motion: reduce` (et si l'utilisateur n'a pas déjà
  exprimé un choix explicite).

### Menu d'accessibilité (bouton ♿)

- **Ouverture** : bouton ♿ en haut à droite, à côté de « Jour » et « Parchemin ». Il ouvre un panneau
  `role="dialog"` non modal (`aria-expanded`, `aria-controls="panneau-a11y"`, `aria-labelledby`),
  refermable par le bouton ✕, la touche **Échap** ou un clic à l'extérieur ; le focus revient alors sur
  le bouton ♿. Tout le panneau est utilisable au clavier (Tab / Entrée / Espace), avec des champs
  natifs (`fieldset`/`legend`, cases à cocher, boutons radio, boutons).
- **Confort moteur (tremblements)** : cibles cliquables autonomes de **52 px minimum** (boutons de
  réglage, sommaire, HUD, bascules, options, boutons du panneau, liens du pied de page), espacement
  accru entre boutons, transitions et mouvements au survol supprimés (`transform: none`), contour de
  focus `:focus-visible` porté à **6 px** avec décalage de 4 px.
- **Couleurs et contraste** : 4 profils en boutons radio, chacun avec icône, texte et pastille
  « ✓ Actif » — l'état n'est jamais porté par la couleur seule :
  - **Normal** : palette d'origine (Nuit / Jour / Parchemin) ;
  - **Daltonien rouge-vert** : bleu et orange (sans rouge ni vert), image d'en-tête et chevalier teintés
    en bleu par filtre CSS ;
  - **Daltonien bleu-jaune** : magenta et turquoise (sans bleu ni jaune), image d'en-tête et chevalier
    teintés en magenta, astre du décor en magenta ;
  - **Contraste élevé** : noir, blanc et jaune (`#000`, `#fff`, `#ffe600`), image d'en-tête remplacée par
    un fond noir uni.
  Les profils se composent avec les thèmes Nuit / Jour et le mode Parchemin (12 combinaisons vérifiées,
  voir § 7).
- **Réduire les animations** : coupe transitions, animations, défilement fluide et intro ; la case est
  cochée et l'effet appliqué automatiquement avec `prefers-reduced-motion: reduce`, y compris si la
  préférence système change en cours de visite. Décocher explicitement mémorise `0` et outrepasse la
  préférence système aux visites suivantes ; la réinitialisation du menu rend la main à
  `prefers-reduced-motion`.
- **Texte** : taille en 5 crans (A− / A / A+) : **93,75 %**, 100 %, 112,5 %, 125 %, **140 %** — la
  taille racine passe de 15 px à 22,4 px (corps de texte de 15,9 px à 23,8 px), les tailles de police
  étant exprimées en `rem`/`em` ; et **espacement confort dyslexie** : interligne 1,85, espacement des lettres
  0,035 em, espacement des mots 0,12 em, paragraphes mieux séparés.
- **Réinitialiser** : efface les cinq clés d'accessibilité et rétablit les valeurs par défaut (en
  respectant `prefers-reduced-motion`).
- **Mémorisation** (`localStorage`, tolérant à un stockage indisponible) : `cv-palette`,
  `cv-confort-moteur`, `cv-animations-reduites`, `cv-taille-texte` (0 à 4), `cv-espacement-confort`.
  Les classes et attributs (`data-palette`, `data-taille`, `confort-moteur`, `animations-reduites`,
  `espacement-confort`) sont posés dans le `<head>` avant le premier rendu (aucun flash), puis
  synchronisés par `js/app.js`. Chaque changement est annoncé dans `#annonce` (`aria-live="polite"`).
- **Sans JavaScript** : le panneau reste masqué (`hidden`) et le CV s'affiche normalement ; les styles
  `prefers-reduced-motion` et d'impression restent actifs.

### Chevalier et progression

- **Chevalier voxel en CSS 3D** : 19 cubes (tête, casque, armure, cape, épée, bouclier) générés par
  `js/app.js`, chaque face teintée sans filtre CSS. Aucune image, aucune bibliothèque.
- Un palier par zone (Pont-levis → Salle du trône) ; le chevalier glisse vers le palier de la zone lue,
  avec une animation de marche (`steps()`) déclenchée par le défilement.
- **Pause** : `data-actif="non"` sur `<html>` (animations en `animation-play-state: paused`) dès que
  l'onglet est caché (`visibilitychange`) ou que la scène sort du viewport (`IntersectionObserver`).
- Sur mobile (< 64 rem), la scène est masquée en CSS et le chevalier n'est même pas construit en DOM.

### Accessibilité et UX

- Mobile-first, **zéro défilement horizontal** (vérifié à 390 px et 1440 px, ainsi qu'à 320 px et
  1024 px avec texte à 140 %, confort moteur, espacement et contraste élevé).
- Police de base 17 px (≥ 16 px), polices système uniquement (aucune police web à télécharger).
- Contrastes WCAG AA vérifiés par script pour les **12 combinaisons** (4 palettes × Nuit / Jour /
  Parchemin) : texte ≥ 4,5:1, repères graphiques ≥ 3:1 (détail au § 7).
- Menu d'accessibilité ♿ complet (voir ci-dessus) : confort moteur, palettes daltonisme et contraste
  élevé, animations réduites, taille du texte et espacement dyslexie, mémorisés dans `localStorage`.
- Focus visibles (contour 3 px + décalage, 6 px en confort moteur), lien d'évitement « Aller au contenu
  principal », cibles cliquables de 44 px minimum (52 px en confort moteur), textes de liens explicites,
  infobulles des badges au survol **et** au focus clavier.
- Décor `aria-hidden="true"`, icônes `aria-hidden`, image d'en-tête décorative `alt=""`.
- `@media print` : version papier noir et blanc, décor et HUD masqués, URL des liens externes affichées.

### SEO

- `<title>` descriptif, `<meta name="description">`, `lang="fr"`, `canonical`, Open Graph de base.
- Un seul `<h1>`, hiérarchie `H2` (5 zones) → `H3` (cartes, entrées de frise) → `H4` (sous-titres de
  carte) logique, balises `header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, `blockquote`, `dl`.
- Ancres lisibles (`#profil`, `#competences`, `#formation`, `#experiences`, `#contact`).

### Performances

- **6 requêtes** au premier chargement : `index.html`, `css/style.css`, `js/app.js`, `js/intro.js`,
  `img/chateau-nuit-960.webp` (ou 640/320 selon la largeur), `img/favicon.png`.
- Aucune bibliothèque, aucun CDN, aucune police web, aucun script bloquant : `js/app.js` et `js/intro.js`
  sont chargés avec `defer`, le CSS est dans un seul fichier. Les deux scripts sont de simples IIFE.
- L'intro ne représente que du code (aucune image) ; son coût réseau est d'environ 28 Ko gzip, mis en
  cache par le navigateur, et elle n'ajoute aucune requête tierce.
- Images **WebP** générées en 3 largeurs (`srcset`/`sizes`, `width`/`height` pour éviter les
  décalages de mise en page, `fetchpriority="high"` sur l'image d'en-tête).
- Inventaire actuel (fichiers non compressés, avec le menu d'accessibilité) : HTML ≈ 32,4 Ko
  (≈ 8 Ko gzip), CSS ≈ 59,4 Ko (≈ 13 Ko gzip), `app.js` ≈ 25,2 Ko (≈ 7 Ko gzip), `intro.js`
  ≈ 109,5 Ko (≈ 28 Ko gzip), images 7–11 Ko chacune, favicon 0,9 Ko.

## 4. Architecture des fichiers

```text
page_cv/
├─ index.html            Page unique, sémantique, sans script bloquant
├─ css/
│  └─ style.css          Jetons de thème, mobile-first, rail + chevalier, mode lecture, palettes
│                        daltonisme/contraste, menu d'accessibilité, impression
├─ js/
│  ├─ app.js             IIFE stricte, chargée avec defer : thèmes, HUD, moteurs, chevalier CSS 3D,
│  │                     menu d'accessibilité
│  └─ intro.js           IIFE stricte, chargée avec defer : cinématique Canvas 2D vectorielle, focus/inert
├─ img/
│  ├─ chateau-nuit-320.webp / 640 / 960   Image d'en-tête, thème nuit
│  ├─ chateau-jour-320.webp / 640 / 960   Image d'en-tête, thème jour
│  └─ favicon.png                         Favicon 32×32
├─ cv.md                 Contenu source du CV (Markdown)
└─ README.md             Ce fichier
```

## 5. Moteurs de décor et piste de secours (fallback)

Le décor latéral possède **trois moteurs**, pilotés par l'attribut `data-moteur` sur `<html>` :

| Moteur | Décor | Quand est-il choisi ? |
|--------|-------|-----------------------|
| `css3d` | Chevalier voxel CSS 3D animé + rail | Par défaut sur appareil et connexion normaux |
| `parallax` | Sprite chevalier 2D (SVG pixel inline) + rail et fond CSS | Automatiquement si l'appareil ou la connexion semble limité : `saveData`, `effectiveType` `2g`/`slow-2g`, `deviceMemory ≤ 2` Go, `hardwareConcurrency ≤ 2` |
| `statique` | Aucun décor (page seule) | Mode Parchemin actif ou `prefers-reduced-motion: reduce` |

**Forcer un moteur** (utile pour tester ou si PageSpeed mobile reste trop bas) :

- par l'URL : `?moteur=css3d`, `?moteur=parallax` ou `?moteur=statique` (prime sur tout le reste) ;
- ou en déposant la clé dans le stockage local : `localStorage.setItem("cv-moteur", "parallax")`
  (la clé `cv-moteur` est lue au démarrage, sans interface dédiée).

**Basculer durablement sur le décor 2D léger** : dans `js/app.js`, fonction `resoudreMoteur()`, remplacer
la dernière ligne

```js
return appareilLimite ? "parallax" : "css3d";
```

par `return "parallax";`. Le reste (rail, paliers, HUD, pause) continue de fonctionner avec le sprite 2D.
Le mode Parchemin et `prefers-reduced-motion` restent prioritaires (`statique`).

## 6. Confidentialité

- Aucune donnée personnelle sensible (téléphone, adresse postale, e-mail personnel) dans le site, les
  commentaires, les données structurées ou les images.
- Le CV PDF d'origine n'est pas publié sur le dépôt.
- Seul lien de contact : <https://github.com/energilien> (`rel="me noopener noreferrer"`).
- Aucun cookie, aucun traceur, aucune requête vers un service tiers (polices, analytics, CDN).

---

## 7. Auto-évaluation

### 7.1 Vérifications locales réalisées

Réalisées sur la version finale (fichiers locaux) avec Python (parseur HTML5 `html5lib`, script de
contraste WCAG) et Microsoft Edge piloté par Playwright :

| Vérification | Résultat |
|--------------|----------|
| Syntaxe HTML (parseur HTML5 strict `html5lib`) | 0 erreur de syntaxe |
| Hiérarchie des titres | 1 `<h1>`, 6 `<h2>` (dont le titre `sr-only` de l'intro), 14 `<h3>`, 2 `<h4>` ; aucun niveau sauté |
| `id` uniques / ancres internes / ressources locales | 0 doublon, 0 ancre cassée, 0 fichier manquant |
| Données sensibles dans `index.html` | Aucune (ni téléphone, ni adresse, ni e-mail) |
| Contrastes WCAG (12 combinaisons : 4 palettes × Nuit / Jour / Parchemin ; 48 à 84 paires selon le mode : textes, cartes, boutons, liens, accents, contact, pied, rail, voile de l'en-tête, pastilles du sommaire, focus, bordures de contrôle) | **Texte** (seuil 4,5:1) — Normal : 7,79:1 (nuit), 5,19:1 (jour), 5,81:1 (parchemin) · Rouge-vert : 6,62 / 6,59 / 6,59 · Bleu-jaune : 7,12 / 5,78 / 5,78 · Contraste élevé : 16,57:1 partout. **Repères non textuels** (seuil 3:1) : minimum 3,49:1. 0 paire sous seuil |
| Texte de l'en-tête sur image + voile et pastilles du sommaire | Pire cas confondu : Nuit ≥ 7,79:1 — Jour ≥ 5,19:1 (palette normale) ; aucun texte sous 4,5:1 dans les 12 combinaisons |
| Défilement horizontal (390×844, 320×568, 1024×600, 1440×900 ; réglage extrême : texte 140 % + confort moteur + espacement + contraste élevé, panneau ouvert et fermé) | Aucun (`scrollWidth = innerWidth`) ; panneau entièrement dans l'écran et bouton « Réinitialiser » atteignable |
| Erreurs / avertissements console | 0 |
| Clavier | 1er `Tab` → lien d'évitement ; focus visibles ; badges atteignables |
| Pause des animations | `data-actif="non"` quand l'onglet est caché, `oui` au retour |
| `prefers-reduced-motion: reduce` | Case « Réduire les animations » cochée + classe `animations-reduites`, mode Parchemin + moteur `statique` activés automatiquement, intro jamais lancée (même avec `?intro=1`) ; changement système dynamique suivi ; choix explicite « 0 » respecté après rechargement |
| Appareil limité (`deviceMemory = 2`) | Moteur `parallax` choisi automatiquement |
| Persistance des réglages | Thème, mode Parchemin, image d'en-tête et 5 réglages d'accessibilité (palette, confort moteur, animations, taille, espacement) restaurés après rechargement ; réinitialisation fonctionnelle |
| Poids initial | 6 requêtes ; HTML ≈ 32,4 Ko (≈ 8 Ko gzip), CSS ≈ 59,4 Ko (≈ 13 Ko gzip), `app.js` ≈ 25,2 Ko (≈ 7 Ko gzip), `intro.js` ≈ 109,5 Ko (≈ 28 Ko gzip), 1 WebP (7–11 Ko) + favicon 0,9 Ko |
| Menu ♿ — audit fonctionnel, clavier, ARIA | **54 vérifications Playwright OK, 0 échec** (Edge) : bouton ♿ en haut à droite (`aria-label`, `aria-expanded`, `aria-controls`, `aria-haspopup`), panneau `role="dialog"` nommé, Entrée ouvre, Tab entre dans le panneau puis traverse les réglages, Échap referme et rend le focus au bouton ♿, clic extérieur, annonces `aria-live`, 0 erreur / avertissement console |
| Menu ♿ — réglages et états | Confort moteur, animations réduites, espacement, 4 palettes (icône + texte + pastille « ✓ Actif »), taille 5 crans (93,75 % → 140 %), réinitialisation, 5 clés `localStorage` ; persistance vérifiée après rechargement |
| Menu ♿ — confort moteur | Cibles autonomes ≥ 52 px (bouton ♿ 52×52, bascules, options, boutons du panneau, sommaire, HUD, pied de page), transitions 0 s, aucun `transform` au survol, focus `:focus-visible` 6 px |
| Menu ♿ — extrêmes et sans JS | Texte 140 % + confort + espacement + contraste à 390×844, 320×568, 1024×600 et 1440×900 : panneau fixe sous la barre, entièrement dans l'écran, défilable ; sans JS : panneau caché (`hidden`), CV et intro lisibles |
| Intro — déroulé complet | 44 vérifications Playwright OK (horloge rAF simulée) : légendes, BAM visible à 9,5 s, sortie après 10 s |
| Intro — accession | `?intro=1` rejoue, `?intro=0` et 2e visite sans paramètre ne la jouent pas, `sessionStorage` = `1` après passage |
| Intro — clavier et focus | focus initial + Tab/Maj+Tab piégés sur « Passer », Échap et clic ferment l'intro, focus rendu à `#contenu`, `inert` et `aria-hidden` libérés |
| Intro — mouvements réduits / sans JS | `prefers-reduced-motion` : aucune intro, page non inertée ; JS désactivé : intro `display: none` et CV visible |
| Intro — mobile 390×844 | bouton et légende dans l'écran, fermeture au toucher, aucun débordement horizontal, 0 erreur console |
| Captures de contrôle | 31 captures (21 instants en 960×600, 10 en 390×844) inspectées ; 20 sont présentées dans `C:\Users\emili\page_cv_apercu\galerie_intro.html` (hors dépôt) |

### 7.2 Résultats des validateurs en ligne (à compléter)

> Les services en ligne n'étaient pas joignables depuis la machine de développement
> (`validator.w3.org` : HTTP 403/502, `jigsaw.w3.org` : HTTP 522). À lancer après publication sur
> l'URL GitHub Pages, puis à reporter ci-dessous **sans arrondir ni inventer**.

- **W3C (HTML)** — <https://validator.w3.org/> : `__ erreur(s) / __ avertissement(s)`
  - Points relevés : …
  - Corrections apportées : …
- **W3C (CSS)** — <https://jigsaw.w3.org/css-validator/> : `__ erreur(s) / __ avertissement(s)`
  - Points relevés : …
- **Outiref** — <https://www.outiref.fr/> : `H1 unique : oui / non` — hiérarchie H2–H6 : …
  - Observations / score : …
- **PageSpeed Insights (mobile)** — <https://pagespeed.web.dev/?hl=fr> :
  - Performance : `__` — Accessibilité : `__` — Bonnes pratiques : `__` — SEO : `__`
  - Données de laboratoire : LCP `__ s` · CLS `__` · TBT `__ ms`
  - Opportunités relevées : …
  - Corrections apportées : …
- **GTmetrix (optionnel)** : …

### 7.3 Évolution V1 → V2 → finale

| Point | V1 (`71890a2`) | V2 (`1b7db90`) | Finale (V3) |
|-------|----------------|----------------|-------------|
| Structure HTML | 1re version sémantique, sections simples | Thème horreur 8 bits, « œil rouge » animé, château pixel art PNG, contenu BTS CIEL | Sémantique enrichie : `article`, `blockquote`, `dl`, sommaire, HUD, annonces `aria-live` ; 4 PNG remplacés par 6 WebP |
| Décor | Aucun | Œil rouge animé en CSS + image `chateau.png` (15,9 Ko) et `chateau-640.png` (11,2 Ko) | Rail latéral 11 rem : chevalier voxel **CSS 3D** (19 cubes générés en JS), 5 paliers, marche au défilement, pause hors écran/onglet |
| Thèmes | Clair uniquement | Sombre « horreur » | **Nuit** (torches) et **Jour** (ciel clair) avec images WebP dédiées et `theme-color` dynamique |
| Lecture | — | — | Mode **Parchemin** (lecture rapide sans 3D), automatique avec `prefers-reduced-motion` |
| Fallback | — | — | Moteurs `parallax` (sprite SVG 2D, détection appareil/connexion limités) et `statique`, surcharge `?moteur=` |
| HUD | — | — | Jauge de quête 0–100 % (`progressbar`), 6 badges pixel cliquables avec `aria-current`, infobulles |
| JavaScript | 53 lignes : année + sommaire actif | 71 lignes | `app.js` ≈ 660 lignes : thèmes, lecture, moteurs, construction du chevalier, pause, progression, préférences et menu d'accessibilité (`localStorage`) ; `intro.js` ≈ 2 490 lignes |
| Intro | — | — | Cinématique Canvas 2D vectorielle (~10 s, ≈ 2 500 lignes, 0 image) : chevalier, calèche, dragon, rouleau, « BAM ! » ; bouton + Échap, `?intro=0/1`, `prefers-reduced-motion`, sans JS |
| Images | Aucune | 2 PNG (27 Ko) | 6 WebP (7–11 Ko) + favicon 32×32 (0,9 Ko), `srcset`/`sizes` |
| Accessibilité | Base (skip link, focus) | À revoir | Contrastes AA scriptés sur 12 combinaisons (min. texte 5,19:1, repères 3,49:1), cibles 44 px (52 px en confort moteur), focus 3 px (6 px en confort moteur), pause animations, annonces vocales, impression ; **menu ♿** : confort moteur, palettes daltonien rouge-vert / bleu-jaune / contraste élevé, animations réduites, texte 93,75–140 %, espacement dyslexie |
| Confidentialité | OK | OK | OK : toujours aucun e-mail, téléphone ou adresse ; contact GitHub uniquement |

### 7.4 Ce qu'il reste à faire

1. Après chaque poussée sur `main`, vérifier le déploiement GitHub Pages (Settings → Pages :
   `main` / `/root`).
2. Ouvrir le site publié sur mobile et ordinateur, tester les deux thèmes, le mode Parchemin, l'intro
   (première visite, « Passer l'intro », Échap, `?intro=1`, `?intro=0`) et le menu ♿ (confort moteur,
   4 palettes, animations réduites, taille, espacement, persistance).
3. Lancer W3C (HTML + CSS), Outiref et PageSpeed Insights sur l'URL publiée et compléter le § 7.2 —
   l'impact de l'intro (~28 Ko gzip) et du menu d'accessibilité (≈ 8 Ko HTML + ≈ 13 Ko CSS + ≈ 7 Ko JS
   gzip) est à mesurer, pas à estimer.
4. Si PageSpeed mobile est insuffisant, appliquer la piste de secours du § 5 (décor 2D `parallax`) et,
   si besoin, ne charger `js/intro.js` que lorsque l'intro doit être jouée.
5. Committer les mises à jour du README (résultats des validateurs, mesures PageSpeed).
