/* CV en ligne – Emilien DARNE
   Améliorations légères et progressives (chargé avec defer). */
(function () {
  "use strict";

  // Année de copyright toujours à jour
  var annee = document.getElementById("annee");
  if (annee) {
    annee.textContent = String(new Date().getFullYear());
  }

  // Met en évidence le lien de sommaire de la section visible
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
    var cible = document.querySelector(lien.getAttribute("href"));
    if (cible) {
      parCible[cible.id] = lien;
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
          liens.forEach(function (l) {
            l.removeAttribute("aria-current");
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
