/* CV en ligne 8 bits — Emilien DARNE
   JavaScript natif, chargé avec defer, sans dépendance externe.
   - Thèmes nuit / jour et mode lecture « Parchemin » (mémorisés localement)
   - Mini-HUD : progression de quête + objets liés aux ancres
   - Décor : chevalier 3D voxel en CSS (moteur css3d), sprite 2D (parallaxe)
     ou aucun décor (statique). Choix du moteur : voir README (« Piste de secours »).
*/
(function () {
  "use strict";

  var html = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var reduit = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  /* --- Stockage local tolérant (navigation privée, stockage indisponible…) --- */
  var stockage = {
    lire: function (cle) {
      try { return window.localStorage.getItem(cle); } catch (e) { return null; }
    },
    ecrire: function (cle, valeur) {
      try { window.localStorage.setItem(cle, valeur); } catch (e) { /* ignoré */ }
    },
    supprimer: function (cle) {
      try { window.localStorage.removeItem(cle); } catch (e) { /* ignoré */ }
    }
  };

  /* --- Appareil ou connexion limités ? -------------------------------------- */
  var connexion = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
  var appareilLimite = Boolean(
    connexion.saveData ||
    /^(slow-2g|2g)$/.test(connexion.effectiveType || "") ||
    (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 2) ||
    (typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 2)
  );

  var MOTEURS = { css3d: true, parallax: true, statique: true };
  var parametres = null;
  try { parametres = new URLSearchParams(window.location.search); } catch (e) { parametres = null; }
  var moteurForce = parametres ? parametres.get("moteur") : null;
  if (!MOTEURS[moteurForce]) { moteurForce = null; }
  if (!moteurForce) {
    var moteurMemorise = stockage.lire("cv-moteur");
    if (MOTEURS[moteurMemorise]) { moteurForce = moteurMemorise; }
  }

  var etat = {
    theme: stockage.lire("cv-theme") === "jour" ? "jour" : "nuit",
    lecture: (function () {
      var memo = stockage.lire("cv-lecture");
      if (memo === "1") { return true; }
      if (memo === "0") { return false; }
      return reduit.matches;
    })(),
    moteur: "css3d",
    palette: (function () {
      var p = stockage.lire("cv-palette");
      return /^(normal|rouge-vert|bleu-jaune|contraste)$/.test(p || "") ? p : "normal";
    })(),
    confortMoteur: stockage.lire("cv-confort-moteur") === "1",
    animationsReduites: (function () {
      var m = stockage.lire("cv-animations-reduites");
      if (m === "1") { return true; }
      if (m === "0") { return false; }
      return Boolean(reduit.matches);
    })(),
    taille: (function () {
      var n = parseInt(stockage.lire("cv-taille-texte"), 10);
      return (n >= 0 && n <= 4) ? n : 1;
    })(),
    espacement: stockage.lire("cv-espacement-confort") === "1",
    zone: null,
    cible: null,
    preference: null,
    actif: true,
    pret: false
  };

  /* --- Éléments de l'interface ---------------------------------------------- */
  var imageHero = $("hero-image");
  var metaCouleur = $("meta-theme-color");
  var scene = $("scene");
  var chevalier = $("chevalier");
  var corps = $("chevalier-corps");
  var paliers = Array.prototype.slice.call(document.querySelectorAll(".palier"));
  var zones = Array.prototype.slice.call(document.querySelectorAll("main .zone[data-zone]"));
  var objets = Array.prototype.slice.call(document.querySelectorAll(".objet"));
  var hud = document.querySelector(".hud");
  var jauge = $("jauge");
  var remplissage = $("jauge-remplissage");
  var pct = $("pct");
  var annonce = $("annonce");
  var COULEURS = { nuit: "#0c0a1c", jour: "#bfe2f7" };

  /* --- Menu d'accessibilité : éléments --------------------------------------- */
  var panneauA11y = $("panneau-a11y");
  var btnA11y = $("btn-a11y");
  var btnFermerA11y = $("a11y-fermer");
  var optConfort = $("opt-confort-moteur");
  var optAnimations = $("opt-animations");
  var optEspacement = $("opt-espacement");
  var radiosPalette = Array.prototype.slice.call(document.querySelectorAll('input[name="palette"]'));
  var optionsPalette = Array.prototype.slice.call(document.querySelectorAll(".a11y__option"));
  var btnTailleMoins = $("taille-moins");
  var btnTailleDefaut = $("taille-defaut");
  var btnTaillePlus = $("taille-plus");
  var valeurTaille = $("valeur-taille");
  var etatsA11y = {
    confort: $("etat-confort-moteur"),
    animations: $("etat-animations"),
    espacement: $("etat-espacement")
  };
  var TAILLES = [93.75, 100, 112.5, 125, 140];
  var PALETTES = {
    "normal": "Normal",
    "rouge-vert": "Daltonien rouge-vert, palette bleu et orange",
    "bleu-jaune": "Daltonien bleu-jaune, palette magenta et turquoise",
    "contraste": "Contraste élevé, noir blanc et jaune"
  };

  function message(texte) {
    if (annonce) { annonce.textContent = texte; }
  }

  function libelleTaille(n) {
    return String(Math.round(TAILLES[n] * 100) / 100).replace(".", ",") + " %";
  }

  function texteEtat(actif) {
    return actif ? "✓ Activé" : "✕ Désactivé";
  }

  function appliquerPalette(palette, avecAnnonce) {
    if (!PALETTES[palette]) { palette = "normal"; }
    etat.palette = palette;
    html.setAttribute("data-palette", palette);
    radiosPalette.forEach(function (radio) { radio.checked = radio.value === palette; });
    optionsPalette.forEach(function (option) {
      var radio = option.querySelector('input[name="palette"]');
      option.classList.toggle("est-choisie", Boolean(radio && radio.value === palette));
    });
    if (avecAnnonce) { message("Palette de couleurs : " + PALETTES[palette] + "."); }
  }

  function appliquerConfort(actif, avecAnnonce) {
    etat.confortMoteur = Boolean(actif);
    html.classList.toggle("confort-moteur", etat.confortMoteur);
    if (optConfort) { optConfort.checked = etat.confortMoteur; }
    if (etatsA11y.confort) { etatsA11y.confort.textContent = texteEtat(etat.confortMoteur); }
    if (avecAnnonce) {
      message(etat.confortMoteur
        ? "Confort moteur activé : cibles agrandies à 52 pixels, boutons espacés, focus renforcé, aucun mouvement au survol."
        : "Confort moteur désactivé.");
    }
  }

  function appliquerAnimations(actif, avecAnnonce) {
    etat.animationsReduites = Boolean(actif);
    html.classList.toggle("animations-reduites", etat.animationsReduites);
    html.classList.toggle("anim-off", !etat.animationsReduites);
    if (optAnimations) { optAnimations.checked = etat.animationsReduites; }
    if (etatsA11y.animations) { etatsA11y.animations.textContent = texteEtat(etat.animationsReduites); }
    try {
      window.dispatchEvent(new CustomEvent("cv:animations-reduites", { detail: etat.animationsReduites }));
    } catch (e) { /* navigateur sans CustomEvent */ }
    if (etat.animationsReduites && typeof window.__cvIntroArreter === "function") {
      window.__cvIntroArreter(true);
    }
    if (avecAnnonce) {
      message(etat.animationsReduites ? "Animations réduites activées." : "Animations réduites désactivées.");
    }
  }

  function appliquerTaille(n, avecAnnonce) {
    n = Math.max(0, Math.min(4, parseInt(n, 10) || 0));
    etat.taille = n;
    html.setAttribute("data-taille", String(n));
    if (valeurTaille) { valeurTaille.textContent = libelleTaille(n); }
    if (btnTailleMoins) { btnTailleMoins.disabled = n <= 0; }
    if (btnTaillePlus) { btnTaillePlus.disabled = n >= 4; }
    if (panneauOuvert()) { positionnerPanneau(); }
    if (avecAnnonce) { message("Taille du texte : " + libelleTaille(n) + "."); }
  }

  function appliquerEspacement(actif, avecAnnonce) {
    etat.espacement = Boolean(actif);
    html.classList.toggle("espacement-confort", etat.espacement);
    if (optEspacement) { optEspacement.checked = etat.espacement; }
    if (etatsA11y.espacement) { etatsA11y.espacement.textContent = texteEtat(etat.espacement); }
    if (avecAnnonce) {
      message(etat.espacement
        ? "Espacement confort dyslexie activé : lignes, lettres et mots plus espacés."
        : "Espacement confort dyslexie désactivé.");
    }
  }

  /* --- Thème jour / nuit ------------------------------------------------------ */
  function appliquerTheme(theme, texteAnnonce) {
    etat.theme = theme;
    html.setAttribute("data-theme", theme);
    if (metaCouleur) { metaCouleur.setAttribute("content", COULEURS[theme]); }
    var bouton = $("btn-theme");
    if (bouton) { bouton.setAttribute("aria-pressed", theme === "jour" ? "true" : "false"); }
    if (imageHero) {
      var src = imageHero.getAttribute("data-src-" + theme);
      var srcset = imageHero.getAttribute("data-srcset-" + theme);
      if (src && srcset && imageHero.getAttribute("src") !== src) {
        imageHero.setAttribute("srcset", srcset);
        imageHero.setAttribute("src", src);
      }
    }
    if (texteAnnonce) { message(texteAnnonce); }
  }

  /* --- Chevalier 3D voxel (CSS 3D, aucune bibliothèque) ---------------------- */
  /* Coordonnées en pixels autour de l'origine (0,0 = bassin). */
  var PIECES = [
    { x: -9, y: 23, z: 0, l: 9, h: 19, p: 9, c: "#5a6a9c", cl: "voxel--jambe-g" },
    { x: 9, y: 23, z: 0, l: 9, h: 19, p: 9, c: "#5a6a9c", cl: "voxel--jambe-d" },
    { x: -9, y: 35, z: 2, l: 9, h: 6, p: 12, c: "#3a2c28" },
    { x: 9, y: 35, z: 2, l: 9, h: 6, p: 12, c: "#3a2c28" },
    { x: 0, y: 3, z: 0, l: 25, h: 24, p: 15, c: "#8e2f3a" },
    { x: 0, y: 1, z: 8.5, l: 7, h: 9, p: 2, c: "#ffcf5c" },
    { x: 0, y: 14, z: 0, l: 26, h: 4, p: 16, c: "#2b2030" },
    { x: -17, y: 2, z: 0, l: 8, h: 21, p: 9, c: "#7f8db8", cl: "voxel--bras-g" },
    { x: 17, y: 2, z: 0, l: 8, h: 21, p: 9, c: "#7f8db8" },
    { x: -20, y: 8, z: 10, l: 16, h: 19, p: 4, c: "#1f6f8b" },
    { x: -20, y: 8, z: 12.3, l: 4, h: 13, p: 1.5, c: "#ffcf5c" },
    { x: -20, y: 6, z: 12.3, l: 10, h: 4, p: 1.5, c: "#ffcf5c" },
    { x: 21.5, y: -8, z: 10, l: 4, h: 28, p: 4, c: "#dfe8f7" },
    { x: 21.5, y: 7, z: 10, l: 11, h: 3, p: 6, c: "#ffcf5c" },
    { x: 21.5, y: 11, z: 10, l: 3, h: 6, p: 3, c: "#6b4226" },
    { x: 0, y: -19, z: 0, l: 19, h: 17, p: 17, c: "#f0c08a" },
    { x: 0, y: -26, z: 0, l: 21, h: 11, p: 19, c: "#aab7d8" },
    { x: 0, y: -20.5, z: 10.5, l: 15, h: 3, p: 2, c: "#1a1426" },
    { x: 0, y: -34, z: 0, l: 6, h: 9, p: 6, c: "#e2483d" }
  ];
  var FACES = [
    ["avant", 1.06], ["arriere", 0.58], ["droite", 0.84],
    ["gauche", 0.68], ["dessus", 1.24], ["dessous", 0.45]
  ];
  var chevalierConstruit = false;
  var HAUTEUR_PIXEL = 8;

  function teinte(hex, facteur) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, Math.round(((n >> 16) & 255) * facteur));
    var v = Math.min(255, Math.round(((n >> 8) & 255) * facteur));
    var b = Math.min(255, Math.round((n & 255) * facteur));
    return "rgb(" + r + "," + v + "," + b + ")";
  }

  /* La scène n'est visible qu'à partir de 64rem : inutile de construire le
     chevalier sur mobile (on économise le DOM et le travail de rendu). */
  function sceneAfficheable() {
    return window.matchMedia ? window.matchMedia("(min-width: 64rem)").matches : true;
  }

  function construireChevalier() {
    if (chevalierConstruit || !corps || !sceneAfficheable()) { return; }
    chevalierConstruit = true;
    var fragment = document.createDocumentFragment();
    PIECES.forEach(function (piece) {
      var voxel = document.createElement("span");
      voxel.className = "voxel" + (piece.cl ? " " + piece.cl : "");
      /* cspell:disable-next-line */
      voxel.style.cssText = "--x:" + piece.x + ";--y:" + piece.y + ";--z:" + piece.z +
        ";--l:" + piece.l + ";--h:" + piece.h + ";--p:" + piece.p;
      var boite = document.createElement("span");
      boite.className = "boite";
      FACES.forEach(function (face) {
        var f = document.createElement("i");
        f.className = "face face--" + face[0];
        f.style.setProperty("--f", teinte(piece.c, face[1]));
        boite.appendChild(f);
      });
      voxel.appendChild(boite);
      fragment.appendChild(voxel);
    });
    corps.appendChild(fragment);
  }

  /* --- Moteur de décor : css3d / parallax / statique ------------------------- */
  function resoudreMoteur() {
    if (etat.lecture) { return "statique"; }
    if (moteurForce) { return moteurForce; }
    return appareilLimite ? "parallax" : "css3d";
  }

  function appliquerMoteur() {
    etat.moteur = resoudreMoteur();
    html.setAttribute("data-moteur", etat.moteur);
    if (etat.moteur === "css3d") { construireChevalier(); }
    majActif();
    majZone(false);
  }

  /* --- Progression de quête (0 à 100 %) -------------------------------------- */
  function majProgression() {
    var max = html.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    var pourcent = Math.round(p * 100);
    if (hud) { hud.style.setProperty("--progression", p.toFixed(4)); }
    if (remplissage) { remplissage.style.transform = "scaleX(" + p.toFixed(4) + ")"; }
    if (jauge) {
      jauge.setAttribute("aria-valuenow", String(pourcent));
      jauge.setAttribute("aria-valuetext", pourcent + " % du CV exploré");
    }
    if (pct) { pct.textContent = String(pourcent); }
  }

  /* --- Zone active, palier du chevalier et objet d'inventaire actif ---------- */
  function zoneVisible() {
    var repere = window.innerHeight * 0.42;
    var active = zones[0];
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].getBoundingClientRect().top <= repere) { active = zones[i]; }
    }
    return active;
  }

  function cibleActive(zone) {
    if (zone.id === "competences") {
      /* Un clic sur l'épée ou le bouclier fixe le choix tant qu'on reste dans la forge */
      if (etat.preference === "competences-dev" || etat.preference === "competences-secu") {
        return etat.preference;
      }
      var dev = $("competences-dev");
      var secu = $("competences-secu");
      if (dev && secu) {
        /* La carte la plus proche du repère de lecture l'emporte ; à égalité
           (cartes côte à côte sur grand écran), l'épée est retenue. */
        var repere = window.innerHeight * 0.42;
        var centre = function (el) {
          var r = el.getBoundingClientRect();
          return r.top + r.height / 2;
        };
        if (Math.abs(centre(secu) - repere) + 1 < Math.abs(centre(dev) - repere)) {
          return "competences-secu";
        }
      }
      return "competences-dev";
    }
    return zone.id;
  }

  function placerChevalier(zoneId) {
    if (!scene || !chevalier || !zoneId) { return; }
    var palier = scene.querySelector('.palier[data-zone="' + zoneId + '"]');
    if (!palier) { return; }
    chevalier.style.setProperty("--y", palier.offsetTop + "px");
  }

  function majZone(forcer) {
    var zone = zoneVisible();
    if (!zone) { return; }
    var cible = cibleActive(zone);
    if (!forcer && zone.id === etat.zone && cible === etat.cible) { return; }
    var zoneChange = zone.id !== etat.zone;
    if (zoneChange && zone.id !== "competences") { etat.preference = null; }
    etat.zone = zone.id;
    etat.cible = cible;

    objets.forEach(function (lien) {
      if (lien.getAttribute("data-cible") === cible) {
        lien.setAttribute("aria-current", "true");
      } else {
        lien.removeAttribute("aria-current");
      }
    });

    var index = zones.indexOf(zone);
    paliers.forEach(function (palier, i) {
      palier.classList.toggle("est-actif", palier.getAttribute("data-zone") === zone.id);
      palier.classList.toggle("est-passe", i < index);
    });
    placerChevalier(zone.id);

    if (zoneChange && etat.pret) {
      var lieu = zone.querySelector(".zone__lieu");
      var titre = zone.querySelector("h2");
      var nomLieu = "";
      if (lieu) {
        var dernier = lieu.lastChild;
        nomLieu = (dernier && dernier.nodeType === 3 ? dernier.textContent : lieu.textContent)
          .replace(/\s+/g, " ").trim();
      }
      message("Zone " + (index + 1) + " sur " + zones.length + " : " + nomLieu +
        (titre ? " — " + titre.textContent.trim() : "") + ".");
    }
  }

  /* --- Défilement : progression, palier, petite marche du chevalier ---------- */
  var minuterieMarche = 0;
  var frameEnAttente = false;

  function surDefilement() {
    if (!frameEnAttente) {
      frameEnAttente = true;
      window.requestAnimationFrame(function () {
        frameEnAttente = false;
        majProgression();
        majZone(false);
      });
    }
    if (scene && etat.moteur !== "statique" && !etat.lecture) {
      scene.classList.add("marche");
      window.clearTimeout(minuterieMarche);
      minuterieMarche = window.setTimeout(function () {
        scene.classList.remove("marche");
      }, 280);
    }
  }

  function surRedimensionnement() {
    if (etat.moteur === "css3d") { construireChevalier(); }
    majProgression();
    placerChevalier(etat.zone);
    majZone(true);
  }

  /* --- Pause des animations : onglet caché ou scène hors écran --------------- */
  var sceneVisible = true;
  var observateurScene = null;

  function majActif() {
    var actif = etat.moteur !== "statique" && !document.hidden && sceneVisible;
    etat.actif = actif;
    html.setAttribute("data-actif", actif ? "oui" : "non");
  }

  /* --- Mode lecture « Parchemin » ------------------------------------------- */
  function appliquerLecture(lecture, avecAnnonce) {
    etat.lecture = lecture;
    html.classList.toggle("mode-lecture", lecture);
    var bouton = $("btn-lecture");
    if (bouton) { bouton.setAttribute("aria-pressed", lecture ? "true" : "false"); }
    appliquerMoteur();
    majProgression();
    if (avecAnnonce) {
      if (lecture) {
        message("Mode lecture Parchemin activé : 3D et animations désactivées.");
      } else if (etat.moteur === "parallax") {
        message("Mode lecture désactivé : décor 2D parallaxe activé (appareil ou connexion limités).");
      } else {
        message("Mode lecture désactivé : chevalier 3D activé.");
      }
    }
  }

  /* --- Menu d'accessibilité : ouverture, fermeture, réinitialisation --------- */
  function panneauOuvert() {
    return Boolean(panneauA11y && !panneauA11y.hidden);
  }

  /* Place le panneau fixe juste sous la barre de réglages, quelle que soit sa
     hauteur (retour à la ligne sur mobile, texte agrandi) : il reste dans l'écran. */
  function positionnerPanneau() {
    if (!panneauA11y) { return; }
    var barre = document.querySelector(".reglages__barre");
    if (!barre) { return; }
    var r = barre.getBoundingClientRect();
    var marge = 8;
    var haut = Math.max(marge, Math.round(r.bottom + marge));
    var droite = Math.max(marge, Math.round(window.innerWidth - r.right));
    panneauA11y.style.setProperty("--a11y-top", haut + "px");
    panneauA11y.style.setProperty("--a11y-right", droite + "px");
  }

  function ouvrirPanneau() {
    if (!panneauA11y) { return; }
    positionnerPanneau();
    panneauA11y.hidden = false;
    if (btnA11y) { btnA11y.setAttribute("aria-expanded", "true"); }
  }

  function fermerPanneau(rendreFocus) {
    if (!panneauA11y || panneauA11y.hidden) { return; }
    panneauA11y.hidden = true;
    if (btnA11y) {
      btnA11y.setAttribute("aria-expanded", "false");
      if (rendreFocus) {
        try { btnA11y.focus(); } catch (e) { /* ignoré */ }
      }
    }
  }

  function reinitialiserA11y() {
    ["cv-palette", "cv-confort-moteur", "cv-animations-reduites", "cv-taille-texte", "cv-espacement-confort"]
      .forEach(function (cle) { stockage.supprimer(cle); });
    appliquerPalette("normal", false);
    appliquerConfort(false, false);
    appliquerTaille(1, false);
    appliquerEspacement(false, false);
    appliquerAnimations(Boolean(reduit.matches), false);
    message("Réglages d'accessibilité réinitialisés.");
  }

  /* --- Démarrage ------------------------------------------------------------- */
  function initialiser() {
    appliquerPalette(etat.palette, false);
    appliquerConfort(etat.confortMoteur, false);
    appliquerTaille(etat.taille, false);
    appliquerEspacement(etat.espacement, false);
    appliquerAnimations(etat.animationsReduites, false);
    appliquerTheme(etat.theme, "");
    appliquerLecture(etat.lecture, false);
    majProgression();

    var annee = $("annee");
    if (annee) { annee.textContent = String(new Date().getFullYear()); }

    var boutonTheme = $("btn-theme");
    if (boutonTheme) {
      boutonTheme.addEventListener("click", function () {
        var theme = etat.theme === "nuit" ? "jour" : "nuit";
        stockage.ecrire("cv-theme", theme);
        appliquerTheme(theme, theme === "jour"
          ? "Thème jour activé : ciel clair et contraste renforcé."
          : "Thème nuit activé : ambiance château et torches.");
      });
    }

    var boutonLecture = $("btn-lecture");
    if (boutonLecture) {
      boutonLecture.addEventListener("click", function () {
        var lecture = !etat.lecture;
        stockage.ecrire("cv-lecture", lecture ? "1" : "0");
        appliquerLecture(lecture, true);
      });
    }

    /* --- Menu d'accessibilité : bouton ♿ et panneau -------------------------- */
    if (btnA11y) {
      btnA11y.addEventListener("click", function () {
        if (panneauOuvert()) {
          fermerPanneau(false);
        } else {
          ouvrirPanneau();
        }
      });
    }
    if (btnFermerA11y) {
      btnFermerA11y.addEventListener("click", function () { fermerPanneau(true); });
    }
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Escape" || e.key === "Esc") && panneauOuvert()) {
        e.preventDefault();
        fermerPanneau(true);
      }
    });
    document.addEventListener("click", function (e) {
      if (!panneauOuvert()) { return; }
      var conteneur = document.querySelector(".reglages");
      if (conteneur && e.target && !conteneur.contains(e.target)) { fermerPanneau(false); }
    });

    if (optConfort) {
      optConfort.addEventListener("change", function () {
        stockage.ecrire("cv-confort-moteur", optConfort.checked ? "1" : "0");
        appliquerConfort(optConfort.checked, true);
      });
    }
    if (optAnimations) {
      optAnimations.addEventListener("change", function () {
        stockage.ecrire("cv-animations-reduites", optAnimations.checked ? "1" : "0");
        appliquerAnimations(optAnimations.checked, true);
      });
    }
    if (optEspacement) {
      optEspacement.addEventListener("change", function () {
        stockage.ecrire("cv-espacement-confort", optEspacement.checked ? "1" : "0");
        appliquerEspacement(optEspacement.checked, true);
      });
    }
    radiosPalette.forEach(function (radio) {
      radio.addEventListener("change", function () {
        if (!radio.checked) { return; }
        stockage.ecrire("cv-palette", radio.value);
        appliquerPalette(radio.value, true);
      });
    });
    if (btnTailleMoins) {
      btnTailleMoins.addEventListener("click", function () {
        if (etat.taille <= 0) { return; }
        var n = etat.taille - 1;
        stockage.ecrire("cv-taille-texte", String(n));
        appliquerTaille(n, true);
      });
    }
    if (btnTailleDefaut) {
      btnTailleDefaut.addEventListener("click", function () {
        stockage.ecrire("cv-taille-texte", "1");
        appliquerTaille(1, true);
      });
    }
    if (btnTaillePlus) {
      btnTaillePlus.addEventListener("click", function () {
        if (etat.taille >= 4) { return; }
        var n = etat.taille + 1;
        stockage.ecrire("cv-taille-texte", String(n));
        appliquerTaille(n, true);
      });
    }
    var btnReinit = $("a11y-reinitialiser");
    if (btnReinit) { btnReinit.addEventListener("click", reinitialiserA11y); }

    /* Épée / bouclier : le choix cliqué reste actif tant qu'on est dans la forge */
    objets.forEach(function (lien) {
      lien.addEventListener("click", function () {
        var cible = lien.getAttribute("data-cible");
        etat.preference = (cible === "competences-dev" || cible === "competences-secu") ? cible : null;
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll(".sommaire a"), function (lien) {
      lien.addEventListener("click", function () {
        etat.preference = null;
      });
    });

    /* Si l'utilisateur active « mouvement réduit » en cours de visite */
    if (reduit.addEventListener) {
      reduit.addEventListener("change", function (e) {
        if (e.matches && stockage.lire("cv-lecture") === null) {
          appliquerLecture(true, true);
        }
      });
      reduit.addEventListener("change", function (e) {
        if (e.matches) {
          appliquerAnimations(true, true);
        } else if (stockage.lire("cv-animations-reduites") === null) {
          appliquerAnimations(false, false);
        }
      });
    }

    if ("IntersectionObserver" in window && scene) {
      observateurScene = new IntersectionObserver(function (entrees) {
        sceneVisible = entrees[0].isIntersecting;
        majActif();
      }, { threshold: 0 });
      observateurScene.observe(scene);
    }
    document.addEventListener("visibilitychange", majActif);

    window.addEventListener("scroll", surDefilement, { passive: true });
    window.addEventListener("resize", surRedimensionnement, { passive: true });
    window.addEventListener("resize", function () {
      if (panneauOuvert()) { positionnerPanneau(); }
    }, { passive: true });

    etat.pret = true;
    majActif();
    majZone(true);
  }

  initialiser();
})();
