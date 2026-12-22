/* CV en ligne – Emilien DARNE – édition 8 bits
   Améliorations progressives, chargées avec defer. */
(function () {
  "use strict";

  // Année de copyright toujours à jour
  var annee = document.getElementById("annee");
  if (annee) {
    annee.textContent = String(new Date().getFullYear());
  }

  // --- L'œil rouge suit le pointeur -----------------------------------------
  var zoneOeil = document.querySelector(".hero-oeil");
  var iris = document.getElementById("iris");
  var mouvementReduit =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pointeurFin =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: fine)").matches;

  if (zoneOeil && iris && !mouvementReduit && pointeurFin) {
    var cible = null;
    var enAttente = false;
    var minuteurRepos = null;
    var MAX_X = 13;
    var MAX_Y = 8;

    var appliquerRegard = function () {
      enAttente = false;
      if (!cible) {
        return;
      }
      var rect = zoneOeil.getBoundingClientRect();
      var centreX = rect.left + rect.width / 2;
      var centreY = rect.top + rect.height / 2;
      var dx = Math.max(-1, Math.min(1, (cible.x - centreX) / (window.innerWidth * 0.45)));
      var dy = Math.max(-1, Math.min(1, (cible.y - centreY) / (window.innerHeight * 0.45)));
      zoneOeil.classList.add("oeil--actif");
      iris.style.transform =
        "translate(" + (dx * MAX_X).toFixed(1) + "px," + (dy * MAX_Y).toFixed(1) + "px)";
    };

    window.addEventListener(
      "pointermove",
      function (evenement) {
        if (evenement.pointerType === "touch") {
          return;
        }
        cible = { x: evenement.clientX, y: evenement.clientY };
        if (!enAttente) {
          enAttente = true;
          window.requestAnimationFrame(appliquerRegard);
        }
        if (minuteurRepos) {
          window.clearTimeout(minuteurRepos);
        }
        minuteurRepos = window.setTimeout(function () {
          zoneOeil.classList.remove("oeil--actif");
          iris.style.transform = "";
        }, 2600);
      },
      { passive: true }
    );
  }

  // --- Sommaire : met en évidence la section visible -------------------------
  if (!("IntersectionObserver" in window)) {
    return;
  }

  var liens = Array.prototype.slice.call(
    document.querySelectorAll('.sommaire a[href^="#"]')
  );
  if (!liens.length) {
    return;
  }

  var parCible = {};
  liens.forEach(function (lien) {
    var section = document.querySelector(lien.getAttribute("href"));
    if (section) {
      parCible[section.id] = lien;
    }
  });

  var observateur = new IntersectionObserver(
    function (entrees) {
      entrees.forEach(function (entree) {
        var lien = parCible[entree.target.id];
        if (!lien) {
          return;
        }
        if (entree.isIntersecting) {
          liens.forEach(function (autre) {
            autre.removeAttribute("aria-current");
          });
          lien.setAttribute("aria-current", "true");
        }
      });
    },
    { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
  );

  Object.keys(parCible).forEach(function (id) {
    observateur.observe(document.getElementById(id));
  });
})();
