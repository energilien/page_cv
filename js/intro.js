/* ==========================================================================
   Introduction cinématique « La quête commence » — CV d'Emilien DARNE
   Dessin vectoriel animé sur Canvas 2D (haute définition, 60 i/s), sans
   bibliothèque externe ni image : ciel, château, chevalier, calèche, dragon,
   forêt et rouleau sont tracés en courbes, dégradés et lumières.
   Jouée à l'arrivée sur le site, sauf :
     - prefers-reduced-motion: reduce
     - paramètre d'URL ?intro=0 (ou ?intro=1 pour la rejouer de force)
     - sessionStorage « cv-intro-vue » déjà à « 1 » (une fois par session)
   ========================================================================== */
(function () {
  "use strict";

  var html = document.documentElement;
  if (!html.classList.contains("intro-en-cours")) { return; }
  if (window.__cvIntroSecours) { window.clearTimeout(window.__cvIntroSecours); }

  var intro = document.getElementById("intro");
  var toile = document.getElementById("intro-toile");
  var legendeEl = document.getElementById("intro-legende");
  var bamEl = document.getElementById("intro-bam");
  var btnPasser = document.getElementById("intro-passer");
  if (!intro || !toile || !toile.getContext || !legendeEl || !btnPasser) {
    html.classList.remove("intro-en-cours");
    return;
  }
  var ctx = toile.getContext("2d");
  if (!ctx) { html.classList.remove("intro-en-cours"); return; }

  /* --- 1. Repères de temps (secondes) -------------------------------------- */
  var T = {
    porte: 0.55,     /* la herse se lève */
    course: 1.05,    /* le chevalier sort et court */
    saut: 2.2,       /* il saute dans la calèche */
    atterri: 2.62,   /* il est assis sur la banquette */
    dragon: 2.55,    /* le dragon surgit du château */
    depart: 3.0,     /* la calèche démarre */
    arbre: 5.95,     /* impact avec l'arbre */
    chute: 0.55,     /* durée de la chute du chevalier */
    rouleau: 6.72,   /* le rouleau se décroche de la branche */
    solRoul: 7.12,   /* il rebondit au sol */
    leve: 6.95,      /* le chevalier se relève */
    leveFin: 7.3,
    pick: 7.68,      /* le rouleau s'envole vers ses mains */
    lecture: 8.0,    /* il lit le rouleau */
    zoom: 8.7,       /* le rouleau grandit jusqu'à l'écran */
    bam: 9.3,        /* BAM ! le CV arrive */
    fin: 9.98        /* fondu vers la page */
  };
  var SOUFFLES = [[4.0, 4.45], [4.85, 5.25], [5.5, 5.85]];

  /* --- 2. Outils ----------------------------------------------------------- */
  var PI = Math.PI, TAU = 6.2832;
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function ease(u) { u = clamp01(u); return u * u * (3 - 2 * u); }
  function easeOut(u) { u = clamp01(u); return 1 - (1 - u) * (1 - u) * (1 - u); }
  function easeIn(u) { u = clamp01(u); return u * u * u; }
  function entre(t, a, b) { return clamp01((t - a) / (b - a)); }
  function mel(a, b, u) {
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * u) + "," +
      Math.round(a[1] + (b[1] - a[1]) * u) + "," +
      Math.round(a[2] + (b[2] - a[2]) * u) + ")";
  }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  var graine = 20261222;
  function alea() {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  }

  /* --- 3. Palettes : nuit étoilée → aube dorée ----------------------------- */
  var CIEL_N = [[6, 9, 36], [14, 14, 56], [40, 24, 86], [98, 48, 110], [172, 92, 116]];
  var CIEL_A = [[30, 62, 142], [72, 92, 176], [164, 114, 164], [250, 152, 108], [255, 204, 126]];
  var POS_CIEL = [0, 0.32, 0.6, 0.84, 1];

  var P_N = {
    lointain: [32, 34, 92], moyen: [22, 24, 72], proche: [14, 16, 52],
    herbe: [24, 54, 56], herbeSombre: [10, 26, 36], route: [86, 72, 62], routeBas: [44, 36, 40],
    pierre: [58, 54, 108], pierreSombre: [32, 30, 72], pierreClair: [94, 86, 150],
    toit: [74, 44, 124], toitSombre: [40, 24, 78],
    arbre: [22, 66, 66], arbreClair: [48, 116, 92], arbreSombre: [10, 38, 46], tronc: [56, 38, 44]
  };
  var P_A = {
    lointain: [122, 118, 178], moyen: [86, 82, 146], proche: [52, 56, 108],
    herbe: [70, 128, 70], herbeSombre: [26, 58, 52], route: [172, 132, 88], routeBas: [106, 76, 58],
    pierre: [150, 124, 150], pierreSombre: [98, 78, 118], pierreClair: [204, 172, 170],
    toit: [168, 86, 104], toitSombre: [104, 48, 84],
    arbre: [36, 104, 60], arbreClair: [112, 176, 84], arbreSombre: [18, 66, 52], tronc: [104, 68, 48]
  };
  function pal(nom, aube) { return mel(P_N[nom], P_A[nom], aube); }

  /* Personnages : couleurs constantes, éclairées par l'aube */
  var OR = "#ffcf5c", OR_CLAIR = "#ffe9a8", OR_SOMBRE = "#b9822e";

  /* --- 4. Géométrie adaptative --------------------------------------------- */
  var G = { etoiles: [], brins: [] };

  function mesurer() {
    var cw = Math.max(1, window.innerWidth);
    var ch = Math.max(1, window.innerHeight);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var H = cw / ch < 0.85 ? 690 : 600;
    var W = H * cw / ch;
    G.W = W; G.H = H;
    G.k = ch / H * dpr;
    toile.width = Math.round(cw * dpr);
    toile.height = Math.round(ch * dpr);
    G.dpr = dpr;
    G.SOL = H * 0.775;
    G.A = Math.max(0.5, Math.min(1, W / 560));
    G.VITESSE = Math.max(215, Math.min(420, W * 0.3125));
    G.RAMPE = 0.6;
    G.DIST = G.VITESSE * (T.arbre - T.depart - G.RAMPE / 2);
    G.decal = 150 * G.A;
    var etroit = W < 520;
    G.etroit = etroit;
    G.chateauX = W * (etroit ? 0.25 : 0.31);
    G.calX = W * (etroit ? 0.55 : 0.6);
    G.xChasse = W * (etroit ? 0.42 : 0.35);
    G.gateX = G.chateauX + 5 * G.A;
    G.xLecture = G.xChasse - (etroit ? 110 : 165) * G.A;
    G.xRoul = Math.max(10, G.xLecture - (etroit ? 95 : 105) * G.A);

    /* Étoiles */
    G.etoiles = [];
    graine = 20261222;
    var nb = Math.round(W / 5.5), i;
    for (i = 0; i < nb; i++) {
      G.etoiles.push({
        x: alea() * W, y: alea() * G.SOL * 0.74,
        r: 0.5 + alea() * 1.3, ph: alea() * TAU, v: 1.2 + alea() * 2.8
      });
    }
    /* Brins d'herbe (coordonnées monde, défilent avec la caméra) */
    G.brins = [];
    for (i = 0; i < 150; i++) {
      G.brins.push({ x: alea() * 2100, h: 7 + alea() * 12, ph: alea() * TAU, c: alea() });
    }
    /* Grandes herbes du premier plan */
    G.devant = [];
    for (i = 0; i < 44; i++) {
      G.devant.push({ x: alea() * 3400, h: 34 + alea() * 46, n: 2 + Math.floor(alea() * 3), ph: alea() * TAU, e: 0.7 + alea() * 0.6 });
    }
  }

  /* --- 5. Distance, caméra, dragon, souffle -------------------------------- */
  function distance(t) {
    if (t <= T.depart) { return 0; }
    var u = Math.min(t, T.arbre) - T.depart;
    if (u < G.RAMPE) { return 0.5 * (G.VITESSE / G.RAMPE) * u * u; }
    return G.VITESSE * (u - G.RAMPE / 2);
  }
  function camera(t) {
    return distance(t) + (G.calX - G.xChasse) * ease(clamp01((t - T.depart) / 1.0));
  }
  function intensiteFeu(t) {
    var m = 0, i, s0, s1, e;
    for (i = 0; i < SOUFFLES.length; i++) {
      s0 = SOUFFLES[i][0]; s1 = SOUFFLES[i][1];
      if (t >= s0 - 0.04 && t <= s1 + 0.12) {
        e = Math.min(clamp01((t - s0) / 0.07), clamp01((s1 - t) / 0.1));
        if (e > m) { m = e; }
      }
    }
    return m;
  }
  function souffleActif(t) {
    for (var i = 0; i < SOUFFLES.length; i++) {
      if (t >= SOUFFLES[i][0] - 0.06 && t <= SOUFFLES[i][1] + 0.04) { return true; }
    }
    return false;
  }
  function positionDragon(t) {
    var SOL = G.SOL, A = G.A;
    var e = A * (G.etroit ? 0.66 : 0.94);
    var u = ease(clamp01((t - T.dragon) / 0.85));
    var hx = Math.max(G.xChasse - 230 * A, 56 * A);
    var x = lerp(G.chateauX + 2 * A, hx, u);
    var y = lerp(SOL - 62 * A, SOL - 236 * A, u) + Math.sin(t * 3.1) * 7 * A;
    if (t > T.arbre) {
      var v = ease(clamp01((t - T.arbre) / 1.1));
      x = lerp(x, Math.max(hx - 42 * A, 44 * A), v);
      y = lerp(y, SOL - 286 * A + Math.sin(t * 2.3) * 7 * A, v);
    }
    return { x: x, y: y, e: e };
  }

  /* --- 6. Particules (flammes, fumée, poussière, feuilles, étincelles) ----- */
  var P = [];
  var FEU_C = [[255, 248, 220], [255, 228, 140], [255, 180, 74], [242, 100, 50], [160, 40, 32]];
  var FUMEE_C = [[74, 46, 52], [96, 62, 60], [56, 40, 58]];
  var POUSSIERE_C = [[206, 180, 148], [174, 150, 126], [232, 214, 188]];

  function ajouter(x, y, vx, vy, vie, r, type, c, grav, vr) {
    if (P.length > 520) { P.shift(); }
    P.push({ x: x, y: y, vx: vx, vy: vy, vie: vie, vie0: vie, r: r, type: type, c: c, g: grav || 0, rot: alea() * TAU, vr: vr || 0 });
  }
  function majParticules(dt) {
    var i, p;
    for (i = P.length - 1; i >= 0; i--) {
      p = P[i];
      p.vie -= dt;
      if (p.vie <= 0) { P.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
      p.vx *= 0.985;
      if (p.type === 2) { p.rot += p.vr * dt; p.vy += 0; }
    }
  }
  function dessinerParticules() {
    var i, p, a, u, g, r;
    for (i = 0; i < P.length; i++) {
      p = P[i];
      if (p.type === 1) {
        a = clamp01(p.vie / p.vie0 * 1.5);
        u = 1 - p.vie / p.vie0;
        r = p.r * (0.55 + u * 1.5);
        g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, rgba(p.c, (0.42 * a).toFixed(3)));
        g.addColorStop(1, rgba(p.c, "0"));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      } else if (p.type === 2) {
        a = clamp01(p.vie / p.vie0 * 1.6);
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = Array.isArray(p.c) ? "rgb(" + p.c[0] + "," + p.c[1] + "," + p.c[2] + ")" : p.c;
        ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.42, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = "lighter";
    for (i = 0; i < P.length; i++) {
      p = P[i];
      if (p.type !== 0) { continue; }
      a = clamp01(p.vie / p.vie0 * 1.35);
      r = p.r * (0.45 + 0.75 * a);
      g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, rgba(p.c, (0.85 * a).toFixed(3)));
      g.addColorStop(0.4, rgba(p.c, (0.4 * a).toFixed(3)));
      g.addColorStop(1, rgba(p.c, "0"));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  /* --- 7. Ciel, astres, nuages, collines, sol ------------------------------ */
  function couleurCiel(u, aube) {
    var i, p0, p1, k;
    u = clamp01(u);
    for (i = 0; i < POS_CIEL.length - 1; i++) {
      if (u <= POS_CIEL[i + 1]) {
        k = (u - POS_CIEL[i]) / (POS_CIEL[i + 1] - POS_CIEL[i]);
        p0 = [lerp(CIEL_N[i][0], CIEL_A[i][0], aube), lerp(CIEL_N[i][1], CIEL_A[i][1], aube), lerp(CIEL_N[i][2], CIEL_A[i][2], aube)];
        p1 = [lerp(CIEL_N[i + 1][0], CIEL_A[i + 1][0], aube), lerp(CIEL_N[i + 1][1], CIEL_A[i + 1][1], aube), lerp(CIEL_N[i + 1][2], CIEL_A[i + 1][2], aube)];
        return [lerp(p0[0], p1[0], k), lerp(p0[1], p1[1], k), lerp(p0[2], p1[2], k)];
      }
    }
    return [0, 0, 0];
  }

  function dessinerCiel(aube, W, SOL) {
    var g = ctx.createLinearGradient(0, 0, 0, SOL + 30);
    for (var i = 0; i < POS_CIEL.length; i++) {
      g.addColorStop(POS_CIEL[i], mel(CIEL_N[i], CIEL_A[i], aube));
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, SOL + 40);
    /* Halo chaud à l'horizon, côté soleil levant */
    var hs = ctx.createRadialGradient(W * 0.74, SOL + 10, 0, W * 0.74, SOL + 10, W * 0.72);
    hs.addColorStop(0, "rgba(255,198,124," + (0.5 * aube).toFixed(3) + ")");
    hs.addColorStop(1, "rgba(255,170,110,0)");
    ctx.fillStyle = hs;
    ctx.fillRect(0, 0, W, SOL + 40);
  }

  function dessinerAstres(t, aube, W, H, SOL) {
    var i, e, a;
    /* Étoiles */
    var fade = clamp01(1 - aube * 1.4);
    if (fade > 0.01) {
      for (i = 0; i < G.etoiles.length; i++) {
        e = G.etoiles[i];
        a = fade * (0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * e.v + e.ph), 2));
        if (a < 0.03) { continue; }
        ctx.fillStyle = "rgba(238,236,255," + a.toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill();
        if (e.r > 1.35) {
          ctx.globalAlpha = a * 0.45;
          ctx.fillRect(e.x - e.r * 4, e.y - 0.35, e.r * 8, 0.7);
          ctx.fillRect(e.x - 0.35, e.y - e.r * 4, 0.7, e.r * 8);
          ctx.globalAlpha = 1;
        }
      }
    }
    /* Lune croissante et son halo */
    var aL = clamp01(1 - aube * 1.55);
    if (aL > 0.01) {
      var mx = W * 0.8, my = H * 0.155 + aube * 46, mr = H * 0.06 * (G.A * 0.4 + 0.6);
      ctx.save();
      ctx.globalAlpha = aL;
      var gl = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.4);
      gl.addColorStop(0, "rgba(206,212,255,0.32)");
      gl.addColorStop(0.4, "rgba(180,184,255,0.1)");
      gl.addColorStop(1, "rgba(170,170,255,0)");
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(mx, my, mr * 4.4, 0, TAU); ctx.fill();
      var gm = ctx.createLinearGradient(mx - mr, my - mr, mx + mr, my + mr);
      gm.addColorStop(0, "#fffef6"); gm.addColorStop(0.6, "#ece9f8"); gm.addColorStop(1, "#c6c6e6");
      ctx.fillStyle = gm;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0.62, TAU - 0.62, false);
      ctx.arc(mx + mr * 0.52, my, mr * 0.9, TAU - 0.82, 0.82, true);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    /* Soleil levant */
    var aS = clamp01((aube - 0.16) / 0.5);
    if (aS > 0.01) {
      var sx = W * 0.74;
      var sy = SOL - lerp(-60, 105, ease((aube - 0.16) / 0.84)) * (G.A * 0.45 + 0.55) + 25;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * 0.62);
      gr.addColorStop(0, "rgba(255,216,150," + (0.62 * aS).toFixed(3) + ")");
      gr.addColorStop(0.35, "rgba(255,172,110," + (0.24 * aS).toFixed(3) + ")");
      gr.addColorStop(1, "rgba(255,150,100,0)");
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(sx, sy, H * 0.62, 0, TAU); ctx.fill();
      ctx.translate(sx, sy); ctx.rotate(t * 0.06);
      ctx.fillStyle = "rgba(255,226,170," + (0.085 * aS).toFixed(3) + ")";
      for (i = 0; i < 14; i++) {
        ctx.rotate(TAU / 14);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(H * 0.9, -H * 0.05); ctx.lineTo(H * 0.9, H * 0.05); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      var gd = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * 0.085);
      gd.addColorStop(0, "rgba(255,253,240," + aS.toFixed(3) + ")");
      gd.addColorStop(0.5, "rgba(255,238,186," + aS.toFixed(3) + ")");
      gd.addColorStop(1, "rgba(255,206,130,0)");
      ctx.fillStyle = gd;
      ctx.beginPath(); ctx.arc(sx, sy, H * 0.085, 0, TAU); ctx.fill();
    }
  }

  function dessinerNuages(t, aube, cam, W, H) {
    var nuages = [[0.1, 0.17, 1.0], [0.5, 0.3, 0.8], [0.3, 0.09, 0.62], [0.84, 0.24, 0.9], [0.64, 0.115, 0.7]];
    var i, j, n, s, nx, ny, ox, oy, rw, rh, g;
    var clair = [lerp(86, 255, aube), lerp(76, 198, aube), lerp(156, 180, aube)];
    var sombre = [lerp(44, 198, aube), lerp(40, 122, aube), lerp(104, 156, aube)];
    for (i = 0; i < nuages.length; i++) {
      n = nuages[i];
      s = n[2] * (G.A * 0.55 + 0.45) * 1.25;
      var span = W + 360;
      nx = ((n[0] * span - cam * 0.05 - t * 3 * s) % span + span) % span - 180;
      ny = n[1] * H * 0.9;
      for (j = 0; j < 6; j++) {
        ox = (j - 2.5) * 38 * s + Math.sin(i * 2.3 + j) * 14 * s;
        oy = Math.cos(i + j * 1.7) * 9 * s;
        rw = (68 - Math.abs(j - 2.3) * 14) * s;
        rh = 21 * s + (j % 2) * 8 * s;
        g = ctx.createRadialGradient(nx + ox, ny + oy, 0, nx + ox, ny + oy, rw);
        g.addColorStop(0, rgba(clair, (0.3 + 0.34 * aube).toFixed(3)));
        g.addColorStop(0.6, rgba(sombre, (0.13 + 0.15 * aube).toFixed(3)));
        g.addColorStop(1, rgba(sombre, "0"));
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(nx + ox, ny + oy);
        ctx.scale(1, rh / rw);
        ctx.beginPath(); ctx.arc(0, 0, rw, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  }

  function dessinerCollines(aube, cam, W, SOL) {
    var couches = [
      { f: 0.1, base: 0.15, a1: 0.085, a2: 0.035, fr1: 0.0052, fr2: 0.013, ph: 0.4, c: "lointain", y0: 0.1 },
      { f: 0.24, base: 0.09, a1: 0.07, a2: 0.03, fr1: 0.008, fr2: 0.021, ph: 2.1, c: "moyen", y0: 0.04 },
      { f: 0.42, base: 0.03, a1: 0.045, a2: 0.018, fr1: 0.012, fr2: 0.03, ph: 4.2, c: "proche", y0: -0.012 }
    ];
    var i, x, wx, step = 14, c, y, h, g, br, gb;
    for (i = 0; i < couches.length; i++) {
      c = couches[i];
      h = SOL * 0.62;
      function hauteur(px) {
        wx = px + cam * c.f;
        return SOL - (c.base * h + c.a1 * h * Math.sin(wx * c.fr1 + c.ph) + c.a2 * h * Math.sin(wx * c.fr2 + c.ph * 2.3)) + c.y0 * h;
      }
      ctx.beginPath();
      ctx.moveTo(0, SOL + 30);
      for (x = 0; x <= W + step; x += step) { ctx.lineTo(x, hauteur(x)); }
      ctx.lineTo(W + step, SOL + 30);
      ctx.closePath();
      g = ctx.createLinearGradient(0, SOL - h * 0.36, 0, SOL + 14);
      g.addColorStop(0, pal(c.c, aube));
      var bas = [lerp(P_N[c.c][0] * 0.62, P_A[c.c][0] * 0.72, aube), lerp(P_N[c.c][1] * 0.62, P_A[c.c][1] * 0.72, aube), lerp(P_N[c.c][2] * 0.62, P_A[c.c][2] * 0.72, aube)];
      g.addColorStop(1, mel(bas, bas, 0));
      ctx.fillStyle = g;
      ctx.fill();
      if (aube > 0.04) {
        ctx.strokeStyle = "rgba(255,206,152," + (0.42 * aube * (1 - i * 0.22)).toFixed(3) + ")";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (x = 0; x <= W + step; x += step) {
          if (x === 0) { ctx.moveTo(x, hauteur(x)); } else { ctx.lineTo(x, hauteur(x)); }
        }
        ctx.stroke();
      }
      br = aube > 0.3 ? [255, 198, 162] : [120, 112, 186];
      gb = ctx.createLinearGradient(0, SOL - 76, 0, SOL + 8);
      gb.addColorStop(0, rgba(br, "0"));
      gb.addColorStop(0.72, rgba(br, (0.07 + 0.14 * aube).toFixed(3)));
      gb.addColorStop(1, rgba(br, "0"));
      ctx.fillStyle = gb;
      ctx.fillRect(0, SOL - 76, W, 84);
    }
  }

  function brinHerbe(x, y, h, sway, coul, largeur) {
    ctx.strokeStyle = coul;
    ctx.lineWidth = largeur;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway * 0.35, y - h * 0.55, x + sway, y - h);
    ctx.stroke();
  }

  function dessinerSol(t, aube, cam, W, H, SOL) {
    var u = H - SOL, yRoute1 = SOL + u * 0.155, yRoute2 = SOL + u * 0.5;
    var i, b, x, y, g, s, g2;

    /* Prairie */
    g = ctx.createLinearGradient(0, SOL - 4, 0, H);
    g.addColorStop(0, pal("herbe", aube));
    g.addColorStop(0.55, mel([lerp(20, 62, aube), lerp(48, 112, aube), lerp(50, 64, aube)], [lerp(24, 60, aube), lerp(56, 106, aube), lerp(52, 62, aube)], 0));
    g.addColorStop(1, pal("herbeSombre", aube));
    ctx.fillStyle = g;
    ctx.fillRect(0, SOL - 2, W, H - SOL + 2);
    /* Liseré lumineux sur la ligne d'horizon */
    ctx.fillStyle = "rgba(255,214,150," + (0.12 + 0.3 * aube).toFixed(3) + ")";
    ctx.fillRect(0, SOL - 2, W, 2.2);

    /* Route de terre */
    g2 = ctx.createLinearGradient(0, yRoute1, 0, yRoute2);
    g2.addColorStop(0, pal("route", aube));
    g2.addColorStop(1, pal("routeBas", aube));
    ctx.fillStyle = g2;
    ctx.fillRect(0, yRoute1, W, yRoute2 - yRoute1);
    ctx.fillStyle = "rgba(255,222,170," + (0.14 + 0.2 * aube).toFixed(3) + ")";
    ctx.fillRect(0, yRoute1, W, 2);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(0, yRoute2 - 2, W, 3);

    /* Ornières */
    ctx.strokeStyle = "rgba(0,0,0,0.16)";
    ctx.lineWidth = 2.5;
    for (i = 0; i < 2; i++) {
      y = yRoute1 + (yRoute2 - yRoute1) * (0.36 + i * 0.34);
      ctx.beginPath();
      for (x = 0; x <= W + 20; x += 20) {
        var yy = y + Math.sin((x + cam) * 0.035 + i) * 1.8;
        if (x === 0) { ctx.moveTo(x, yy); } else { ctx.lineTo(x, yy); }
      }
      ctx.stroke();
    }
    /* Cailloux et terre qui défilent */
    var pas = 46, dep = -(cam % pas);
    for (x = dep - pas; x < W + pas; x += pas) {
      var id = Math.round((x - dep) / pas);
      var hh = (Math.sin(id * 12.9898 + 4.1) * 43758.5453) % 1;
      ctx.fillStyle = "rgba(255,226,180," + (0.1 + 0.16 * aube).toFixed(3) + ")";
      ctx.beginPath();
      ctx.ellipse(x + 8 + Math.abs(hh) * 20, yRoute1 + 9 + Math.abs(hh) * 6, 5 + Math.abs(hh) * 4, 2.2, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.ellipse(x + 26 - Math.abs(hh) * 14, yRoute1 + (yRoute2 - yRoute1) * 0.68, 7, 2.4, 0, 0, TAU);
      ctx.fill();
    }

    /* Brins d'herbe du bord de route */
    var coul1 = pal("herbeSombre", aube), coul2 = pal("herbe", aube);
    for (i = 0; i < G.brins.length; i++) {
      b = G.brins[i];
      x = ((b.x - cam) % 2100 + 2100) % 2100;
      if (x < -10 || x > W + 10) { continue; }
      var sw = Math.sin(t * 1.9 + b.ph + x * 0.01) * 4;
      brinHerbe(x, SOL + 2, b.h, sw, b.c > 0.55 ? coul2 : coul1, 2.2 * G.A + 0.6);
      brinHerbe(x + 3.5, SOL + 2, b.h * 0.72, sw * 0.8 + 1.5, b.c > 0.55 ? coul1 : coul2, 1.8 * G.A + 0.5);
    }

    /* Premier plan : herbes hautes et sombres, parallaxe rapide */
    g = ctx.createLinearGradient(0, yRoute2 - 4, 0, H);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.35, "rgba(6,10,22,0.5)");
    g.addColorStop(1, "rgba(4,6,16,0.94)");
    ctx.fillStyle = g;
    ctx.fillRect(0, yRoute2 - 4, W, H - yRoute2 + 4);
    var coulAv = aube > 0.5 ? "rgba(10,26,20,0.9)" : "rgba(6,10,24,0.92)";
    for (i = 0; i < G.devant.length; i++) {
      b = G.devant[i];
      x = ((b.x - cam * 1.42) % 3400 + 3400) % 3400 - 120;
      if (x < -80 || x > W + 80) { continue; }
      for (var k = 0; k < b.n; k++) {
        var sw2 = Math.sin(t * 1.5 + b.ph + k) * 9 * b.e;
        brinHerbe(x + k * 7 * b.e, H + 4, b.h * (0.75 + 0.25 * ((k * 7) % 3)), sw2 + (k - 1) * 5 * b.e, coulAv, 3.4 * b.e + 1);
      }
    }
  }

  /* --- 8. Le château -------------------------------------------------------- */
  function dessinerChateau(cx, sol, t, aube, e) {
    var pierre = pal("pierre", aube), sombre = pal("pierreSombre", aube), clair = pal("pierreClair", aube);
    var toit = pal("toit", aube), toitS = pal("toitSombre", aube);
    var lum = clamp01(1 - aube * 0.55);
    var i, k, yy, g;
    ctx.save();
    ctx.translate(cx, sol);
    ctx.scale(e, e);

    function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    function grad(x0, y0, x1, y1, stops) {
      var gg = ctx.createLinearGradient(x0, y0, x1, y1);
      for (var j = 0; j < stops.length; j++) { gg.addColorStop(stops[j][0], stops[j][1]); }
      return gg;
    }
    function fenetre(x, y, w, h) {
      ctx.save();
      var gl = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * 3.3);
      gl.addColorStop(0, "rgba(255,196,92," + (0.4 * lum).toFixed(3) + ")");
      gl.addColorStop(1, "rgba(255,170,70,0)");
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w * 3.3, 0, TAU); ctx.fill();
      ctx.fillStyle = grad(0, y, 0, y + h, [[0, "rgba(255,238,176," + lum.toFixed(3) + ")"], [1, "rgba(240,150,60," + lum.toFixed(3) + ")"]]);
      ctx.beginPath();
      ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
      ctx.arc(x + w / 2, y + w / 2, w / 2, PI, 0);
      ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(40,26,44,0.55)"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
      ctx.moveTo(x, y + h * 0.55); ctx.lineTo(x + w, y + h * 0.55);
      ctx.stroke();
      ctx.restore();
    }
    function drapeau(px, py, long, haut, coul, coul2, ph) {
      ctx.fillStyle = coul;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (i = 0; i <= long; i += 4) { ctx.lineTo(px + i, py + Math.sin(t * 6.5 - i * 0.085 + ph) * 4.5 * (i / long)); }
      for (i = long; i >= 0; i -= 4) { ctx.lineTo(px + i, py + haut + Math.sin(t * 6.5 - i * 0.085 + ph + 0.5) * 4.5 * (i / long)); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = coul2; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.8;
      ctx.beginPath();
      for (i = 2; i <= long - 2; i += 4) {
        yy = py + haut * 0.45 + Math.sin(t * 6.5 - i * 0.085 + ph) * 4.5 * (i / long);
        if (i === 2) { ctx.moveTo(px + i, yy); } else { ctx.lineTo(px + i, yy); }
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    function banniere(x, y, w, h, coul, ph) {
      ctx.fillStyle = coul;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w * 0.75, y + h - 9 + Math.sin(t * 3 + ph) * 2.5);
      ctx.lineTo(x + w * 0.5, y + h);
      ctx.lineTo(x + w * 0.25, y + h - 9 + Math.sin(t * 3 + ph + 1) * 2.5);
      ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      R(x, y, w, 3, "rgba(255,220,150,0.5)");
      ctx.fillStyle = OR;
      ctx.fillRect(x + w * 0.2, y + h * 0.2, w * 0.6, 2.5);
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.42, w * 0.17, 0, TAU); ctx.fill();
    }
    function torche(x, y, ph) {
      var fl = 0.82 + 0.18 * Math.sin(t * 19 + ph) * Math.sin(t * 7.3 + ph * 2);
      var al = (0.34 + 0.46 * lum) * fl;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      var gt = ctx.createRadialGradient(x, y - 12, 0, x, y - 12, 70);
      gt.addColorStop(0, "rgba(255,196,96," + al.toFixed(3) + ")");
      gt.addColorStop(0.4, "rgba(255,150,60," + (al * 0.42).toFixed(3) + ")");
      gt.addColorStop(1, "rgba(255,130,50,0)");
      ctx.fillStyle = gt;
      ctx.beginPath(); ctx.arc(x, y - 12, 70, 0, TAU); ctx.fill();
      ctx.restore();
      R(x - 8, y, 16, 4, "#2e2638"); R(x - 2.5, y + 2, 5, 10, "#2e2638");
      ctx.fillStyle = "#ff9a3c";
      ctx.beginPath(); ctx.moveTo(x, y - 22 - fl * 5);
      ctx.bezierCurveTo(x + 10, y - 9, x + 6.5, y + 1, x, y + 1);
      ctx.bezierCurveTo(x - 6.5, y + 1, x - 10, y - 9, x, y - 22 - fl * 5); ctx.fill();
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath(); ctx.moveTo(x, y - 13 - fl * 2);
      ctx.bezierCurveTo(x + 5, y - 6, x + 3.5, y, x, y);
      ctx.bezierCurveTo(x - 3.5, y, x - 5, y - 6, x, y - 13 - fl * 2); ctx.fill();
    }

    /* Rocher de fondation */
    g = ctx.createRadialGradient(-30, 0, 10, 0, 10, 190);
    g.addColorStop(0, mel([32, 28, 66], [88, 72, 106], aube));
    g.addColorStop(1, mel([14, 12, 40], [52, 44, 78], aube));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 9, 180, 27, 0, 0, TAU); ctx.fill();

    /* Donjon central */
    ctx.fillStyle = grad(0, -212, 0, 0, [[0, clair], [0.45, pierre], [1, sombre]]);
    ctx.fillRect(-66, -212, 132, 212);
    R(-66, -212, 132, 4, clair);
    for (i = -66; i < 66; i += 19) { R(i, -228, 11, 16, pierre); R(i, -228, 11, 2.5, clair); }
    ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 1.2;
    for (yy = -200; yy < 0; yy += 17) { ctx.beginPath(); ctx.moveTo(-66, yy); ctx.lineTo(66, yy); ctx.stroke(); }
    fenetre(-30, -186, 14, 28); fenetre(18, -186, 14, 28);
    fenetre(-28, -148, 14, 26); fenetre(16, -148, 14, 26);
    fenetre(0, -120, 11, 20);
    R(-2, -288, 4, 62, "#2e2638");
    ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(0, -230, 5, 0, TAU); ctx.fill();
    drapeau(2, -286, 64, 27, "#c9303c", OR_CLAIR, 0.8);

    /* Rempart crénelé */
    ctx.fillStyle = grad(0, -112, 0, 0, [[0, pierre], [1, sombre]]);
    ctx.fillRect(-136, -112, 272, 112);
    for (i = -136; i < 136; i += 22) { R(i, -124, 13, 13, pierre); R(i, -124, 13, 2.4, clair); }
    ctx.strokeStyle = "rgba(0,0,0,0.13)"; ctx.lineWidth = 1.2;
    for (yy = -102; yy < 0; yy += 15) { ctx.beginPath(); ctx.moveTo(-136, yy); ctx.lineTo(136, yy); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (k = 0; k < 42; k++) { ctx.fillRect(-130 + ((k * 37) % 252), -98 + ((k * 53) % 94), 12, 5); }

    /* Tourelles */
    function tour(xc, r, haut, toitH, coulDra, ph) {
      ctx.fillStyle = grad(xc - r, 0, xc + r, 0, [[0, sombre], [0.34, pierre], [0.62, pierre], [1, sombre]]);
      ctx.beginPath();
      ctx.moveTo(xc - r, 0); ctx.lineTo(xc - r, -haut); ctx.lineTo(xc + r, -haut); ctx.lineTo(xc + r, 0);
      ctx.closePath(); ctx.fill();
      R(xc - r * 0.45, -haut, r * 0.13, haut, "rgba(255,255,255,0.08)");
      R(xc - r - 7, -haut - 9, r * 2 + 14, 11, pierre);
      R(xc - r - 7, -haut - 9, r * 2 + 14, 2.2, clair);
      R(xc - r - 7, -haut - 3, r * 2 + 14, 3, "rgba(0,0,0,0.22)");
      for (k = -2; k <= 2; k++) { R(xc + k * (r * 44 / 100) - 5, -haut - 19, 10, 11, pierre); R(xc + k * (r * 44 / 100) - 5, -haut - 19, 10, 2, clair); }
      var yb = -haut - 19;
      ctx.fillStyle = grad(xc - r - 12, 0, xc + r + 12, 0, [[0, toit], [0.42, toit], [1, toitS]]);
      ctx.beginPath();
      ctx.moveTo(xc - r - 12, yb);
      ctx.quadraticCurveTo(xc - r * 0.5, yb - toitH * 0.5, xc, yb - toitH);
      ctx.quadraticCurveTo(xc + r * 0.5, yb - toitH * 0.5, xc + r + 12, yb);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,220,190," + (0.1 + 0.24 * aube).toFixed(3) + ")"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(xc - r - 9, yb - 2); ctx.quadraticCurveTo(xc - r * 0.5, yb - toitH * 0.5, xc - 2, yb - toitH + 3); ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,0.15)"; ctx.lineWidth = 1.4;
      for (k = 1; k <= 4; k++) {
        yy = yb - toitH * k / 5;
        var ww = (r + 12) * (1 - k / 5.4);
        ctx.beginPath(); ctx.moveTo(xc - ww, yy + 6); ctx.quadraticCurveTo(xc, yy - 3, xc + ww, yy + 6); ctx.stroke();
      }
      fenetre(xc - 7, -haut * 0.74, 14, 26);
      fenetre(xc - 6, -haut * 0.36, 12, 22);
      R(xc - 1.6, yb - toitH - 40, 3.2, 42, "#2e2638");
      ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(xc, yb - toitH - 2, 4.6, 0, TAU); ctx.fill();
      drapeau(xc + 1.5, yb - toitH - 38, 46, 21, coulDra, OR_CLAIR, ph);
    }
    tour(-106, 27, 152, 80, "#c9303c", 0.3);
    tour(106, 27, 142, 74, "#e9b23c", 1.4);

    /* Bannières sur le rempart */
    banniere(-70, -104, 15, 44, "#9c2430", 0.4);
    banniere(56, -104, 15, 44, "#9c2430", 1.7);

    /* Corps de garde et porte cochère */
    ctx.fillStyle = grad(0, -144, 0, 0, [[0, clair], [0.3, pierre], [1, sombre]]);
    ctx.fillRect(-52, -144, 104, 144);
    for (i = -52; i < 52; i += 17) { R(i, -158, 11, 15, pierre); R(i, -158, 11, 2.2, clair); }
    R(-52, -144, 104, 3, clair);
    R(-52, -134, 104, 3.5, "rgba(0,0,0,0.22)");
    ctx.strokeStyle = "rgba(0,0,0,0.13)"; ctx.lineWidth = 1.2;
    for (yy = -128; yy < 0; yy += 16) { ctx.beginPath(); ctx.moveTo(-52, yy); ctx.lineTo(52, yy); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (k = 0; k < 16; k++) { ctx.fillRect(-46 + ((k * 29) % 92), -122 + ((k * 41) % 112), 10, 4); }

    function arche() {
      ctx.beginPath();
      ctx.moveTo(-30, 0); ctx.lineTo(-30, -78);
      ctx.arc(0, -78, 30, PI, 0);
      ctx.lineTo(30, 0); ctx.closePath();
    }
    var leve = ease(entre(t, T.porte - 0.1, T.porte + 0.5));
    /* Intérieur chaud quand la herse se lève */
    arche();
    g = ctx.createLinearGradient(0, -108, 0, 0);
    g.addColorStop(0, mel([14, 11, 32], [96, 44, 44], leve));
    g.addColorStop(0.55, mel([8, 6, 22], [186, 92, 48], leve * 0.92));
    g.addColorStop(1, mel([5, 4, 14], [252, 176, 88], leve * 0.8));
    ctx.fillStyle = g; ctx.fill();
    /* Herse de fer */
    ctx.save();
    arche(); ctx.clip();
    var dy = -leve * 120;
    ctx.strokeStyle = "#5f5568"; ctx.lineWidth = 3.4;
    for (i = -27; i <= 27; i += 9) { ctx.beginPath(); ctx.moveTo(i, -120 + dy); ctx.lineTo(i, 4 + dy); ctx.stroke(); }
    ctx.strokeStyle = "#4c4356"; ctx.lineWidth = 3;
    for (yy = -112; yy <= 4; yy += 14) { ctx.beginPath(); ctx.moveTo(-34, yy + dy); ctx.lineTo(34, yy + dy); ctx.stroke(); }
    ctx.restore();
    /* Voussures de l'arche */
    ctx.strokeStyle = clair; ctx.lineWidth = 7.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-34.5, 0); ctx.lineTo(-34.5, -78); ctx.arc(0, -78, 34.5, PI, 0); ctx.lineTo(34.5, 0); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -78, 39, PI, 0); ctx.stroke();
    ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(0, -117, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(40,22,40,0.55)"; ctx.beginPath(); ctx.arc(0, -117, 2.6, 0, TAU); ctx.fill();

    /* Torches */
    torche(-44, -80, 0);
    torche(44, -80, 2.1);

    /* Nappe de lumière chaude devant la porte ouverte */
    if (leve > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      g = ctx.createLinearGradient(0, 0, 0, 80);
      g.addColorStop(0, "rgba(255,196,104," + (0.34 * leve * (1 - aube * 0.55)).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,170,80,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-27, 0); ctx.lineTo(27, 0); ctx.lineTo(86, 80); ctx.lineTo(-86, 80); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /* --- 9. L'arbre ----------------------------------------------------------- */
  function dessinerArbre(cx, sol, t, aube, secousse, e) {
    var tr = pal("tronc", aube), trC = mel([96, 64, 66], [168, 110, 70], aube);
    var f1 = pal("arbre", aube), f2 = pal("arbreClair", aube), f3 = pal("arbreSombre", aube);
    var angle = secousse > 0 ? Math.sin(t * 64) * 0.03 * secousse : 0;
    var i, a, g, amas;
    ctx.save();
    ctx.translate(cx, sol);
    ctx.fillStyle = "rgba(4,6,18,0.4)";
    ctx.beginPath(); ctx.ellipse(0, 4, 150, 22, 0, 0, TAU); ctx.fill();
    ctx.rotate(angle);
    ctx.scale(e, e);

    /* Houppier : amas de feuillages superposés */
    amas = [
      [-92, -196, 86, 3], [96, -190, 82, 3], [-34, -238, 100, 0], [46, -250, 96, 0],
      [-122, -250, 74, 0], [122, -248, 70, 0], [0, -298, 106, 0], [-70, -312, 76, 1],
      [60, -318, 80, 1], [-10, -344, 64, 1], [96, -286, 64, 1], [-104, -290, 60, 1], [22, -266, 68, 1]
    ];
    for (i = 0; i < amas.length; i++) {
      a = amas[i];
      var cl = a[3] === 0 ? f1 : (a[3] === 1 ? f2 : f3);
      var fo = a[3] === 0 ? f3 : (a[3] === 1 ? f1 : f3);
      g = ctx.createRadialGradient(a[0] - a[2] * 0.32, a[1] - a[2] * 0.36, a[2] * 0.08, a[0], a[1], a[2]);
      g.addColorStop(0, cl);
      g.addColorStop(1, fo);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(a[0], a[1], a[2], 0, TAU); ctx.fill();
    }
    if (aube > 0.03) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      g = ctx.createRadialGradient(112, -244, 10, 112, -244, 178);
      g.addColorStop(0, "rgba(255,196,120," + (0.26 * aube).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,170,100,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(112, -244, 178, 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* Touffes de feuilles pour la matière */
    ctx.globalAlpha = 0.55;
    for (i = 0; i < 54; i++) {
      var lx = -158 + ((i * 97) % 316), ly = -378 + ((i * 61) % 186);
      ctx.fillStyle = i % 3 === 0 ? f2 : (i % 3 === 1 ? f3 : f1);
      ctx.beginPath(); ctx.ellipse(lx, ly, 7.5, 3.4, (i % 7) * 0.45, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* Tronc, racines et branches */
    g = ctx.createLinearGradient(-34, 0, 30, 0);
    g.addColorStop(0, tr); g.addColorStop(0.45, trC); g.addColorStop(1, tr);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-46, 4);
    ctx.bezierCurveTo(-26, -6, -22, -40, -22, -120);
    ctx.bezierCurveTo(-22, -170, -34, -198, -54, -226);
    ctx.lineTo(-36, -232);
    ctx.bezierCurveTo(-22, -208, -12, -186, -8, -166);
    ctx.bezierCurveTo(-2, -196, 6, -218, 22, -234);
    ctx.lineTo(36, -226);
    ctx.bezierCurveTo(18, -206, 12, -178, 12, -130);
    ctx.bezierCurveTo(12, -60, 20, -8, 46, 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(10,8,18,0.35)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-8, -18); ctx.bezierCurveTo(-12, -60, -8, -110, -14, -150); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -40); ctx.bezierCurveTo(2, -80, 6, -110, 2, -140); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.bezierCurveTo(-2, -62, -10, -72, -6, -84); ctx.stroke();
    ctx.strokeStyle = tr; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(-16, -150); ctx.quadraticCurveTo(-60, -190, -106, -222); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -160); ctx.quadraticCurveTo(48, -190, 98, -212); ctx.stroke();
    /* Branche basse (celle qui lâche le rouleau) */
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(-20, -168); ctx.quadraticCurveTo(-52, -162, -84, -152); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-84, -152); ctx.lineTo(-101, -140); ctx.stroke();
    ctx.fillStyle = f1;
    ctx.beginPath(); ctx.ellipse(-104, -156, 22, 12, 0.2, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* --- 10. Le rouleau (fermé ou déroulé : le futur CV) ---------------------- */
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function capsule(xc, y0, y1, r) {
    ctx.beginPath();
    ctx.arc(xc, y0, r, PI, TAU, false);
    ctx.lineTo(xc + r, y1);
    ctx.arc(xc, y1, r, 0, PI, false);
    ctx.closePath();
  }
  function etoile4(x, y, r, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    ctx.closePath(); ctx.fill();
  }

  function dessinerRouleau(cx, cy, ouvert, ech, rot, t) {
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) { ctx.rotate(rot); }
    ctx.scale(ech, ech);
    var g, s, k, yy;
    if (!ouvert) {
      /* Parchemin enroulé */
      ctx.fillStyle = "rgba(8,6,20,0.28)";
      ctx.beginPath(); ctx.ellipse(0, 24, 60, 9, 0, 0, TAU); ctx.fill();
      g = ctx.createLinearGradient(0, -20, 0, 20);
      g.addColorStop(0, "#fff8e6"); g.addColorStop(0.45, "#f3dfb4"); g.addColorStop(1, "#c9a870");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-56, -18); ctx.lineTo(56, -18);
      ctx.quadraticCurveTo(64, 0, 56, 18); ctx.lineTo(-56, 18);
      ctx.quadraticCurveTo(-64, 0, -56, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(92,60,34,0.5)";
      ctx.fillRect(-44, -8, 24, 2.8); ctx.fillRect(-44, 0, 32, 2.8); ctx.fillRect(-44, 8, 20, 2.8);
      ctx.fillRect(16, -8, 28, 2.8); ctx.fillRect(16, 0, 22, 2.8); ctx.fillRect(16, 8, 26, 2.8);
      for (s = -1; s <= 1; s += 2) {
        ctx.fillStyle = "#d9b97c";
        ctx.beginPath(); ctx.ellipse(s * 58, 0, 9, 21, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = "#f9ebc8";
        ctx.beginPath(); ctx.ellipse(s * 58, 0, 4.6, 12, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#8a6a3e"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s * 58, 0, 7, 0.5, 4.4); ctx.stroke();
      }
      ctx.fillStyle = "#b42318"; ctx.fillRect(-7, -19, 14, 38);
      ctx.fillStyle = "#8e1a14"; ctx.fillRect(-7, -19, 4, 38);
      ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill();
      ctx.fillStyle = "#b42318"; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, TAU); ctx.fill();
    } else {
      /* Grand parchemin déroulé : 300 × 190 */
      var W2 = 150, H2 = 95;
      ctx.fillStyle = "rgba(8,6,20,0.28)";
      ctx.beginPath(); ctx.ellipse(0, H2 + 16, 148, 14, 0, 0, TAU); ctx.fill();
      g = ctx.createLinearGradient(0, -H2, 0, H2);
      g.addColorStop(0, "#fff9e8"); g.addColorStop(0.5, "#f7e5bf"); g.addColorStop(1, "#dcbc86");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-W2 + 26, -H2 + 5);
      ctx.bezierCurveTo(-62, -H2 - 7, 34, -H2 + 9, W2 - 26, -H2 + 3);
      ctx.lineTo(W2 - 26, H2 - 3);
      ctx.bezierCurveTo(42, H2 + 9, -52, H2 - 8, -W2 + 26, H2 - 5);
      ctx.closePath(); ctx.fill();
      /* Rouleaux latéraux */
      for (s = -1; s <= 1; s += 2) {
        var xc = s * (W2 - 20);
        g = ctx.createLinearGradient(xc - 15, 0, xc + 15, 0);
        g.addColorStop(0, s < 0 ? "#b08c56" : "#f9ebc9");
        g.addColorStop(0.5, "#e8cf9e");
        g.addColorStop(1, s < 0 ? "#f9ebc9" : "#b08c56");
        ctx.fillStyle = g;
        capsule(xc, -H2 - 2, H2 + 2, 15);
        ctx.fill();
        ctx.strokeStyle = "rgba(120,84,44,0.5)"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(xc + s * 5, -H2 + 12); ctx.lineTo(xc + s * 5, H2 - 12); ctx.stroke();
        ctx.fillStyle = OR;
        ctx.beginPath(); ctx.arc(xc, -H2 - 2, 6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(xc, H2 + 2, 6, 0, TAU); ctx.fill();
        ctx.fillStyle = OR_SOMBRE;
        ctx.beginPath(); ctx.arc(xc, -H2 - 2, 2.6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(xc, H2 + 2, 2.6, 0, TAU); ctx.fill();
      }
      /* Cadre ornemental */
      ctx.strokeStyle = "rgba(150,102,52,0.55)"; ctx.lineWidth = 2;
      rr(-112, -80, 224, 160, 10); ctx.stroke();
      ctx.strokeStyle = "rgba(201,146,58,0.5)"; ctx.lineWidth = 1;
      rr(-108, -76, 216, 152, 8); ctx.stroke();

      /* En-tête : couronne + titre */
      ctx.fillStyle = OR;
      ctx.beginPath();
      ctx.moveTo(-92, -46); ctx.lineTo(-97, -64); ctx.lineTo(-88, -56); ctx.lineTo(-84, -68);
      ctx.lineTo(-79, -56); ctx.lineTo(-70, -64); ctx.lineTo(-75, -46); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#b42318"; ctx.fillRect(-93, -48, 20, 4);
      ctx.fillStyle = "#b42318"; rr(-66, -66, 100, 12, 4); ctx.fill();
      ctx.fillStyle = "rgba(92,58,34,0.72)";
      ctx.fillRect(-66, -48, 64, 5); ctx.fillRect(-66, -38, 84, 4);
      /* Sceau de cire */
      ctx.fillStyle = "#b42318";
      ctx.beginPath(); ctx.moveTo(92, -36); ctx.lineTo(104, -36); ctx.lineTo(108, -14); ctx.lineTo(100, -20); ctx.lineTo(93, -13); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(78, -38); ctx.lineTo(86, -34); ctx.lineTo(76, -10); ctx.lineTo(70, -22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(86, -56, 17, 0, TAU); ctx.fill();
      ctx.fillStyle = "#b42318"; ctx.beginPath(); ctx.arc(86, -56, 12.5, 0, TAU); ctx.fill();
      ctx.fillStyle = OR;
      ctx.beginPath();
      ctx.moveTo(79, -52); ctx.lineTo(80, -62); ctx.lineTo(83.5, -57); ctx.lineTo(86, -64); ctx.lineTo(88.5, -57); ctx.lineTo(92, -62); ctx.lineTo(93, -52); ctx.closePath(); ctx.fill();

      /* Filet de séparation */
      ctx.fillStyle = "rgba(120,80,44,0.35)";
      ctx.fillRect(-100, -26, 200, 1.6);

      /* Deux colonnes : rubriques et lignes de texte */
      var cols = [-100, 10], c, x, y, j, w;
      var largeurs = [72, 86, 64, 80, 58, 76, 54, 84];
      for (k = 0; k < 2; k++) {
        x = cols[k];
        for (j = 0; j < 2; j++) {
          y = -16 + j * 44;
          ctx.fillStyle = "#b42318"; rr(x, y, 38, 6.5, 2.5); ctx.fill();
          ctx.fillStyle = OR_SOMBRE; rr(x + 42, y + 1, 16, 4.5, 2); ctx.fill();
          for (c = 0; c < 3; c++) {
            yy = y + 14 + c * 9;
            ctx.fillStyle = "#d39a30"; ctx.beginPath(); ctx.arc(x + 3.5, yy + 2, 2.2, 0, TAU); ctx.fill();
            ctx.fillStyle = "rgba(92,58,34,0.68)";
            w = largeurs[(k * 6 + j * 3 + c) % largeurs.length];
            rr(x + 10, yy, w, 4, 2); ctx.fill();
          }
        }
      }
      /* Pied de page */
      ctx.fillStyle = "rgba(120,80,44,0.4)";
      rr(-40, 78, 80, 4, 2); ctx.fill();
      etoile4(0, 80, 5, OR_SOMBRE);

      /* Scintillements quand le rouleau magique s'éveille */
      if (t !== undefined) {
        var pul = 0.6 + 0.4 * Math.sin(t * 7);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        etoile4(-96, -20, 5 * pul, "rgba(255,220,130,0.9)");
        etoile4(64, 22, 4 * pul, "rgba(255,220,130,0.85)");
        etoile4(-18, -68, 3.4 * (1.4 - pul), "rgba(255,236,170,0.85)");
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /* --- 11. Le chevalier (pantin vectoriel articulé) ------------------------- */
  var KC = {
    acier: "#c9d4ec", acierClair: "#f4f8ff", acierSombre: "#7c8ab3", acierOmbre: "#55618a",
    cape: "#c92c3a", capeSombre: "#7d1424", capeClair: "#f06a6a",
    tunique: "#a52a3c", tuniqueSombre: "#5e1222", or: "#ffd166", orSombre: "#b9822e",
    cuir: "#4a3228", cuirClair: "#7a5644", bouclier: "#1f86a8", bouclierSombre: "#114c66", visiere: "#141020"
  };

  function trait(x1, y1, x2, y2, larg, coul) {
    ctx.strokeStyle = coul; ctx.lineWidth = larg; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function jambeIK(hx, hy, fx, fy, bend, L, c1, c2, w1, w2) {
    var dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy), a, off, kx, ky;
    d = Math.max(4, Math.min(d, L * 2 - 0.6));
    a = Math.atan2(dy, dx);
    off = Math.acos(Math.max(-1, Math.min(1, d / (2 * L))));
    kx = hx + L * Math.cos(a - bend * off);
    ky = hy + L * Math.sin(a - bend * off);
    trait(hx, hy, kx, ky, w1 || 12, c1);
    trait(kx, ky, fx, fy, w2 || 10.5, c2 || c1);
  }

  /* Dessine le chevalier. (x, y) : point d'ancrage (pieds, ou assise pour « assis »). */
  function dessinerChevalier(x, y, e, pose, t, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(e, e);

    function grad(x0, y0, x1, y1, c0, c1, c2) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, c0); if (c2) { g.addColorStop(0.5, c1); g.addColorStop(1, c2); } else { g.addColorStop(1, c1); }
      return g;
    }
    function botte(fx, fy, derr) {
      ctx.fillStyle = derr ? "#33241e" : KC.cuir;
      rr(fx - 8, fy - 1, 23, 11, 5); ctx.fill();
      ctx.fillStyle = derr ? "rgba(255,255,255,0.08)" : "rgba(255,220,180,0.22)";
      rr(fx - 4, fy, 12, 3, 1.5); ctx.fill();
    }
    function main(mx, my, coul) {
      ctx.fillStyle = coul;
      ctx.beginPath(); ctx.arc(mx, my, 6.2, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.arc(mx - 1.8, my - 2, 2.2, 0, TAU); ctx.fill();
    }
    function cape(amp, vit, leve) {
      var p1 = Math.sin(t * vit + phase) * amp, p2 = Math.sin(t * vit + phase + 1.2) * amp;
      var g = ctx.createLinearGradient(-8, -86, -64, -30);
      g.addColorStop(0, KC.cape); g.addColorStop(0.55, KC.capeSombre); g.addColorStop(1, "#42091a");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-7, -86);
      ctx.bezierCurveTo(-24, -86 + p1 * 0.4, -46, -76 + p1 - leve * 12, -66 - leve * 18, -54 - leve * 26 + p2);
      ctx.bezierCurveTo(-58, -36 - leve * 18 + p2, -42, -32 - leve * 8 + p1 * 0.6, -24, -36);
      ctx.bezierCurveTo(-16, -44, -6, -54, -2, -60);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,150,140,0.4)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-10, -83);
      ctx.bezierCurveTo(-28, -80 + p1 * 0.4, -44, -72 + p1 - leve * 12, -62 - leve * 18, -57 - leve * 26 + p2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(60,8,20,0.45)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-16, -76); ctx.quadraticCurveTo(-34, -64 + p1 * 0.5, -48 - leve * 6, -50 - leve * 14 + p2 * 0.6); ctx.stroke();
    }
    function torse() {
      var g = ctx.createLinearGradient(-16, -86, 16, -46);
      g.addColorStop(0, "#c23648"); g.addColorStop(0.45, KC.tunique); g.addColorStop(1, KC.tuniqueSombre);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-14, -84); ctx.quadraticCurveTo(0, -88, 14, -84);
      ctx.lineTo(11, -50); ctx.quadraticCurveTo(0, -44, -11, -50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath(); ctx.moveTo(3, -86); ctx.lineTo(14, -84); ctx.lineTo(11, -50); ctx.lineTo(3, -47); ctx.closePath(); ctx.fill();
      /* ceinture et boucle */
      ctx.fillStyle = KC.cuir; rr(-12.5, -56, 25, 7.5, 3); ctx.fill();
      ctx.fillStyle = KC.or; rr(-4, -57, 8, 9.5, 2.5); ctx.fill();
      ctx.fillStyle = "#8a5a1c"; rr(-1.6, -54.4, 3.2, 4.4, 1); ctx.fill();
      /* écu doré sur la poitrine */
      ctx.fillStyle = KC.or;
      ctx.beginPath();
      ctx.moveTo(0, -79); ctx.lineTo(8.5, -75); ctx.lineTo(7.5, -65); ctx.lineTo(0, -60); ctx.lineTo(-7.5, -65); ctx.lineTo(-8.5, -75);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = KC.tunique; ctx.beginPath(); ctx.arc(0, -70, 2.8, 0, TAU); ctx.fill();
      /* gorgerin */
      ctx.fillStyle = KC.acierSombre; rr(-8, -88, 16, 6, 3); ctx.fill();
      /* épaulières */
      ctx.fillStyle = grad(-24, -88, -6, -72, KC.acierClair, KC.acier, KC.acierSombre);
      ctx.beginPath(); ctx.ellipse(-15, -81, 9.5, 7.8, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = grad(6, -88, 24, -72, KC.acierClair, KC.acier, KC.acierSombre);
      ctx.beginPath(); ctx.ellipse(15, -81, 9.5, 7.8, 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = KC.or;
      ctx.beginPath(); ctx.arc(-15, -81, 2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -81, 2, 0, TAU); ctx.fill();
    }
    function bouclier(bx, by, rot) {
      ctx.save();
      ctx.translate(bx, by); ctx.rotate(rot || 0);
      var gb = ctx.createLinearGradient(-12, -18, 12, 18);
      gb.addColorStop(0, "#46b2d4"); gb.addColorStop(0.5, KC.bouclier); gb.addColorStop(1, KC.bouclierSombre);
      ctx.fillStyle = gb;
      ctx.beginPath();
      ctx.moveTo(-12, -18); ctx.lineTo(12, -18);
      ctx.quadraticCurveTo(15.5, -4, 12, 4); ctx.quadraticCurveTo(8, 14, 0, 19.5);
      ctx.quadraticCurveTo(-8, 14, -12, 4); ctx.quadraticCurveTo(-15.5, -4, -12, -18);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = KC.or; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = KC.or; rr(-2.4, -13, 4.8, 24, 2); ctx.fill();
      rr(-8.5, -4, 17, 4.6, 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)"; rr(-9, -16, 4, 12, 2); ctx.fill();
      ctx.restore();
    }
    function tete(dy, sansPlume) {
      dy = dy || 0;
      ctx.save();
      ctx.translate(0, dy);
      if (!sansPlume) {
        var pw = Math.sin(t * 6.2 + phase) * 5, pw2 = Math.sin(t * 6.2 + phase + 1.1) * 5;
        var gp = ctx.createLinearGradient(0, -114, -46, -94);
        gp.addColorStop(0, KC.capeClair); gp.addColorStop(0.5, KC.cape); gp.addColorStop(1, KC.capeSombre);
        ctx.fillStyle = gp;
        ctx.beginPath();
        ctx.moveTo(-2, -108);
        ctx.bezierCurveTo(-14, -119 + pw * 0.4, -32, -117 + pw, -46, -102 + pw * 1.3);
        ctx.bezierCurveTo(-33, -105 + pw2 * 0.6, -18, -99 + pw2 * 0.3, -6, -101);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-2, -106);
        ctx.bezierCurveTo(-12, -108 + pw * 0.3, -26, -104 + pw2, -36, -91 + pw);
        ctx.bezierCurveTo(-25, -96, -14, -94, -6, -96);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,170,160,0.4)"; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(-4, -109); ctx.bezierCurveTo(-15, -116 + pw * 0.4, -30, -113 + pw, -42, -103 + pw * 1.25); ctx.stroke();
      }
      /* casque */
      var g = ctx.createLinearGradient(-12, -108, 12, -84);
      g.addColorStop(0, KC.acierClair); g.addColorStop(0.45, KC.acier); g.addColorStop(1, KC.acierOmbre);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-11, -88);
      ctx.bezierCurveTo(-13.5, -100, -8.5, -109, 0, -109);
      ctx.bezierCurveTo(9, -109, 13.5, -100, 11, -88);
      ctx.quadraticCurveTo(0, -83, -11, -88);
      ctx.closePath(); ctx.fill();
      /* visière */
      ctx.fillStyle = KC.visiere; rr(-10, -100, 20.5, 7.6, 3.2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.12)"; rr(-8.5, -99.4, 17, 1.6, 0.8); ctx.fill();
      /* œil lumineux */
      var ge = ctx.createRadialGradient(4, -96, 0, 4, -96, 8);
      ge.addColorStop(0, "rgba(255,224,138,0.9)"); ge.addColorStop(1, "rgba(255,190,80,0)");
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = ge;
      ctx.beginPath(); ctx.arc(4, -96, 8, 0, TAU); ctx.fill(); ctx.restore();
      ctx.fillStyle = "#ffe9a8"; rr(2, -97.8, 4.6, 3, 1.3); ctx.fill();
      /* arête, reflet, rivets */
      ctx.strokeStyle = "rgba(20,16,32,0.4)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0.5, -105); ctx.lineTo(0.5, -85); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-2, -106); ctx.quadraticCurveTo(3, -104, 3, -100.5); ctx.stroke();
      ctx.fillStyle = KC.acierClair;
      ctx.beginPath(); ctx.arc(-7.5, -90.5, 1.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(8.5, -90.5, 1.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
    function avecHaut(rot, fn) {
      ctx.save();
      ctx.translate(0, -50); ctx.rotate(rot); ctx.translate(0, 50);
      fn();
      ctx.restore();
    }

    var g, fx, fy, bob;

    if (pose === "debout" || pose === "lecture") {
      /* cape, jambes, torse, bras, tête */
      avecHaut(0, function () {
        cape(5, 2.4, 0);
        bouclier(-15, -66, -0.24);
        if (pose === "lecture") {
          trait(-15, -79, -31, -78, 11, KC.acierSombre); trait(-31, -78, -42, -68, 10, KC.acierOmbre);
          trait(15, -79, 31, -78, 11, KC.acier); trait(31, -78, 42, -68, 10, KC.acier);
        } else {
          trait(-15, -79, -19, -58, 11, KC.acierSombre);
          trait(15, -79, 19, -58, 11, KC.acier);
        }
        torse();
        if (pose === "lecture") {
          main(-43, -66, KC.acierOmbre); main(43, -66, KC.acierClair);
        } else {
          main(-20, -55, KC.acierOmbre); main(20, -55, KC.acier);
        }
        tete(0, false);
      });
      jambeIK(-5, -52, -9, -11, 1, 22, KC.acierSombre, KC.acierSombre, 13, 12);
      jambeIK(5, -52, 8, -11, 1, 22, KC.acier, KC.acier, 13, 12);
      botte(-9, -11, true);
      botte(8, -11, false);
    } else if (pose === "course") {
      var ph = phase;
      fx = 8 + Math.sin(ph) * 24 + Math.max(0, Math.cos(ph)) * 10;
      fy = -11 - Math.max(0, Math.cos(ph)) * 19;
      var fx2 = 6 + Math.sin(ph + PI) * 24 + Math.max(0, Math.cos(ph + PI)) * 10;
      var fy2 = -11 - Math.max(0, Math.cos(ph + PI)) * 19;
      bob = -Math.abs(Math.sin(ph)) * 3;
      ctx.save();
      ctx.translate(0, bob);
      jambeIK(-5, -50, fx2, fy2, 1, 22, KC.acierOmbre, KC.acierOmbre, 13, 11.5);
      botte(fx2, fy2, true);
      jambeIK(5, -50, fx, fy, 1, 22, KC.acier, KC.acier, 13, 11.5);
      botte(fx, fy, false);
      avecHaut(0.2, function () {
        cape(10, 8.5, 0.35);
        bouclier(-15, -66, -0.34);
        var a1 = Math.sin(ph + PI) * 15, a2 = Math.sin(ph) * 15;
        trait(-15, -79, -12 - a1 * 0.45, -62, 11, KC.acierSombre);
        trait(15, -79, 21 + a2 * 0.75, -63 - a2 * 0.3, 11, KC.acier);
        torse();
        main(-12 - a1 * 0.55, -57, KC.acierOmbre);
        main(22 + a2, -58 - a2 * 0.38, KC.acierClair);
        tete(0, false);
      });
      ctx.restore();
    } else if (pose === "saut" || pose === "chute") {
      var estChute = pose === "chute";
      avecHaut(estChute ? -0.3 : -0.12, function () {
        cape(estChute ? 14 : 12, 9.5, estChute ? 1.15 : 1);
        if (estChute) {
          trait(-15, -79, -35, -88, 11, KC.acierSombre);
          trait(15, -79, 34, -97, 11, KC.acier);
        } else {
          trait(-15, -79, -30, -95, 11, KC.acierSombre);
          trait(15, -79, 30, -93, 11, KC.acier);
        }
        torse();
        bouclier(-15, -66, -0.3);
        if (estChute) { main(-37, -90, KC.acierOmbre); main(36, -100, KC.acierClair); }
        else { main(-32, -97, KC.acierOmbre); main(32, -95, KC.acierClair); }
        tete(0, false);
      });
      if (estChute) {
        jambeIK(-5, -52, -26, -17, 1, 22, KC.acierOmbre, KC.acierOmbre, 13, 11.5); botte(-26, -17, true);
        jambeIK(5, -52, 27, -29, 1, 22, KC.acier, KC.acier, 13, 11.5); botte(27, -29, false);
      } else {
        jambeIK(-5, -52, -14, -21, 1, 22, KC.acierOmbre, KC.acierOmbre, 13, 11.5); botte(-14, -21, true);
        jambeIK(5, -52, 20, -25, 1, 22, KC.acier, KC.acier, 13, 11.5); botte(20, -25, false);
      }
    } else if (pose === "assis") {
      /* assis : origine au contact de l'assise */
      jambeIK(-4, -5, 25, 10, 1, 22, KC.acierOmbre, KC.acierOmbre, 13, 12); botte(25, 10, true);
      jambeIK(4, -5, 20, 15, 1, 22, KC.acier, KC.acier, 13, 12); botte(20, 15, false);
      ctx.save();
      ctx.translate(0, 46);
      cape(6, 3.4, 0.12);
      bouclier(-15, -64, -0.2);
      trait(15, -79, 25, -68, 11, KC.acier);
      trait(-15, -79, -3, -68, 11, KC.acierSombre);
      torse();
      main(28, -68, KC.acierClair);
      tete(0, false);
      ctx.restore();
    } else if (pose === "sol") {
      /* étendu sur le dos, tête à gauche, pieds à droite */
      g = ctx.createLinearGradient(-56, 0, 10, -20);
      g.addColorStop(0, "#4a0a1a"); g.addColorStop(0.5, KC.capeSombre); g.addColorStop(1, KC.cape);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-54, 0);
      ctx.bezierCurveTo(-64, -8, -50, -20 + Math.sin(t * 2) * 1.5, -32, -17);
      ctx.bezierCurveTo(-14, -14, 2, -10, 16, 0);
      ctx.closePath(); ctx.fill();
      /* jambes */
      trait(-2, -15, 16, -26, 13, KC.acier); trait(16, -26, 33, -8, 11.5, KC.acier); botte(33, -8, false);
      trait(0, -9, 20, -9, 12.5, KC.acierSombre); trait(20, -9, 37, -5, 11, KC.acierOmbre); botte(37, -5, true);
      /* torse allongé */
      ctx.save();
      ctx.translate(8, -10); ctx.rotate(-PI / 2); ctx.translate(0, 50);
      cape(4, 2.2, 0);
      torse();
      trait(15, -79, 30, -84, 11, KC.acier);
      ctx.restore();
      main(14, -38, KC.acierClair);
      /* bouclier tombé près de lui */
      ctx.save(); ctx.translate(-24, -2); ctx.rotate(-1.42); ctx.scale(0.92, 0.92); bouclier(0, 0, 0); ctx.restore();
      /* tête */
      ctx.save();
      ctx.translate(-40, -17); ctx.rotate(-PI / 2 + 0.14); ctx.translate(0, 96);
      tete(0, true);
      ctx.restore();
      /* plumet froissé au sol */
      ctx.fillStyle = KC.cape;
      ctx.beginPath(); ctx.ellipse(-60, -3, 11, 4.6, 0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = KC.capeSombre;
      ctx.beginPath(); ctx.ellipse(-65, -1.5, 6, 3, 0.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* --- 12. Le cheval et la calèche ------------------------------------------ */
  var CHV = {
    robe: "#f1ebf8", robeOmbre: "#a9a1cc", robeSombre: "#68628f",
    crin: "#ffe392", crinSombre: "#c4853a", sabot: "#2a2030", cuir: "#5a3a2a", cuirClair: "#94643c",
    velours: "#7e1628", veloursClair: "#b0283e", veloursSombre: "#420a1c", or: "#ffd166", orSombre: "#a8742a"
  };

  function sabotCheval(x, y) {
    ctx.fillStyle = CHV.sabot;
    ctx.beginPath();
    ctx.moveTo(x - 4.2, y - 4.6); ctx.lineTo(x + 5, y - 4.6);
    ctx.lineTo(x + 7, y); ctx.lineTo(x - 6, y);
    ctx.closePath(); ctx.fill();
  }
  function patte(hx, hy, ph, L, coul, arriere, leve, pedale, t) {
    var fx, fy, s = Math.sin(ph), c = Math.cos(ph);
    if (pedale) {
      var w = Math.sin(t * 15 + (arriere ? 1.2 : 0));
      fx = hx + 24 + c * 10 + w * 6;
      fy = hy + 20 - Math.abs(w) * 10;
    } else if (ph < 0) {
      fx = hx + (arriere ? -3 : 3);
      fy = 0;
    } else {
      fx = hx + (arriere ? -8 : 8) + c * 25;
      fy = -Math.max(0, s) * leve;
    }
    var dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy), dmax = L * 2 - 1.5;
    if (d > dmax) { fx = hx + dx * dmax / d; fy = hy + dy * dmax / d; }
    jambeIK(hx, hy, fx, fy, arriere ? -1 : 1, L, coul, coul, 10.5, 7);
    sabotCheval(fx, fy);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, TAU); ctx.fill();
  }

  /* Cheval de profil, tourné vers la droite. Origine : sol sous le milieu du corps. */
  function dessinerCheval(x, sol, e, phase, cabre, t, galop) {
    ctx.save();
    ctx.translate(x, sol);
    ctx.fillStyle = "rgba(4,6,20,0.34)";
    ctx.beginPath(); ctx.ellipse(8 * e, 3 * e, 64 * e, 10 * e, 0, 0, TAU); ctx.fill();
    ctx.scale(e, e);
    if (cabre > 0.001) { ctx.translate(-32, 0); ctx.rotate(-cabre); ctx.translate(32, 0); }
    var pedale = cabre > 0.08;
    var i, k, g, ond = fonctionOnde(t, galop);

    /* Patte arrière du fond */
    patte(-30, -64, phase < 0 ? -1 : phase + 2.5, 33, CHV.robeSombre, true, 15, pedale, t);
    /* Patte avant du fond */
    patte(28, -64, phase < 0 ? -1 : phase + 3.4, 33, CHV.robeOmbre, false, 22, pedale, t);

    /* Queue */
    g = ctx.createLinearGradient(-40, -78, -84, -44);
    g.addColorStop(0, CHV.crin); g.addColorStop(1, CHV.crinSombre);
    ctx.strokeStyle = g; ctx.lineCap = "round";
    for (k = 0; k < 5; k++) {
      ctx.lineWidth = 7.5 - k * 0.7;
      var qx = -40 - k * 2, qy = -76 + k * 3;
      ctx.beginPath(); ctx.moveTo(qx, qy);
      var amp = 7 + k * 1.6;
      ctx.bezierCurveTo(qx - 20, qy - 10 + ond * amp * 0.5, qx - 34, qy + 4 + ond * amp, qx - 46 - k, qy + 20 + k * 3 + ond * amp * 1.3);
      ctx.stroke();
    }

    /* Corps : croupe, ventre, poitrail */
    g = ctx.createLinearGradient(0, -92, 0, -38);
    g.addColorStop(0, "#fffaff"); g.addColorStop(0.3, CHV.robe); g.addColorStop(0.72, CHV.robeOmbre); g.addColorStop(1, CHV.robeSombre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -64, 40, 23, -0.06, 0, TAU);
    ctx.moveTo(-4, -64); ctx.arc(-28, -64, 23, 0, TAU);
    ctx.moveTo(9, -62); ctx.arc(30, -62, 21, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(40,30,80,0.2)";
    ctx.beginPath(); ctx.ellipse(2, -47, 30, 6, 0, 0, TAU); ctx.fill();

    /* Encolure */
    g = ctx.createLinearGradient(26, -110, 44, -60);
    g.addColorStop(0, CHV.robe); g.addColorStop(0.6, CHV.robeOmbre); g.addColorStop(1, CHV.robeSombre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(18, -78);
    ctx.bezierCurveTo(26, -94, 38, -112, 46, -120);
    ctx.lineTo(62, -112);
    ctx.bezierCurveTo(54, -98, 48, -82, 42, -60);
    ctx.closePath(); ctx.fill();

    /* Tête */
    ctx.save();
    ctx.translate(46, -117);
    ctx.rotate(0.62 + (galop ? Math.sin(t * 9) * 0.03 : 0));
    /* oreilles */
    ctx.fillStyle = CHV.robeOmbre;
    ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-5, -24); ctx.lineTo(6, -9); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -8); ctx.lineTo(7, -24); ctx.lineTo(13, -7); ctx.closePath(); ctx.fill();
    /* crâne et chanfrein */
    g = ctx.createLinearGradient(0, -10, 12, 14);
    g.addColorStop(0, "#fffaff"); g.addColorStop(0.55, CHV.robe); g.addColorStop(1, CHV.robeOmbre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.bezierCurveTo(8, -12, 20, -7, 34, 0);
    ctx.bezierCurveTo(42, 3, 44, 9, 40, 13);
    ctx.bezierCurveTo(34, 16, 20, 13, 8, 11);
    ctx.bezierCurveTo(0, 9, -6, 4, -6, -2);
    ctx.closePath(); ctx.fill();
    /* naseaux, bouche */
    ctx.fillStyle = "rgba(60,44,86,0.7)";
    ctx.beginPath(); ctx.ellipse(36, 4, 2.6, 1.8, 0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(60,44,86,0.65)"; ctx.lineWidth = 1.3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(40, 10); ctx.quadraticCurveTo(34, 12, 28, 11); ctx.stroke();
    /* œil */
    ctx.fillStyle = "#22182e";
    ctx.beginPath(); ctx.arc(13, -1.5, 3.2, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(12.2, -2.4, 1, 0, TAU); ctx.fill();
    /* toupet */
    ctx.fillStyle = CHV.crin;
    ctx.beginPath(); ctx.moveTo(-4, -7); ctx.quadraticCurveTo(-12, -16, -2, -20); ctx.quadraticCurveTo(2, -14, 5, -9); ctx.closePath(); ctx.fill();
    /* bride */
    ctx.strokeStyle = CHV.cuir; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(26, -7); ctx.lineTo(31, 13); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(26, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 10); ctx.stroke();
    /* mors */
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(31, 9, 3.4, 0, TAU); ctx.stroke();
    ctx.restore();

    /* Crinière */
    ctx.fillStyle = CHV.crin;
    for (i = 0; i < 9; i++) {
      var u = i / 8;
      var mx = lerp(26, 48, u), my = lerp(-82, -118, u);
      var mv = Math.sin(t * 9 + i * 0.9) * 3.2 + (galop ? 4 : 0);
      ctx.beginPath();
      ctx.moveTo(mx + 4, my - 3);
      ctx.quadraticCurveTo(mx - 9 - u * 5, my - 2 + mv, mx - 15 - u * 6, my + 7 + mv * 1.5);
      ctx.quadraticCurveTo(mx - 6, my + 4, mx + 5, my + 4);
      ctx.closePath(); ctx.fill();
    }
    /* Couverture de parade */
    g = ctx.createLinearGradient(0, -86, 0, -46);
    g.addColorStop(0, CHV.veloursClair); g.addColorStop(0.5, CHV.velours); g.addColorStop(1, CHV.veloursSombre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-44, -70); ctx.quadraticCurveTo(-26, -90, -4, -86);
    ctx.lineTo(-2, -52); ctx.quadraticCurveTo(-22, -44, -40, -52);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-43, -69); ctx.quadraticCurveTo(-26, -88, -5, -84); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, -54); ctx.quadraticCurveTo(-22, -46, -39, -53); ctx.stroke();
    ctx.fillStyle = CHV.or; ctx.beginPath(); ctx.arc(-22, -66, 3, 0, TAU); ctx.fill();
    /* sangle ventrale */
    ctx.strokeStyle = CHV.cuir; ctx.lineWidth = 4.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(12, -84); ctx.quadraticCurveTo(16, -64, 12, -42); ctx.stroke();
    /* collier de trait doré */
    g = ctx.createLinearGradient(26, -96, 52, -70);
    g.addColorStop(0, "#ffe9a8"); g.addColorStop(0.5, CHV.or); g.addColorStop(1, CHV.orSombre);
    ctx.strokeStyle = g; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(24, -90); ctx.quadraticCurveTo(40, -84, 50, -66); ctx.stroke();
    ctx.fillStyle = CHV.or; ctx.beginPath(); ctx.arc(40, -76, 4, 0, TAU); ctx.fill();

    /* Pattes du premier plan */
    patte(-22, -66, phase < 0 ? -1 : phase, 33, CHV.robeOmbre, true, 16, pedale, t);
    patte(34, -66, phase < 0 ? -1 : phase + 0.9, 33, "#f7f2ff", false, 24, pedale, t);
    ctx.restore();
  }
  function fonctionOnde(t, galop) {
    return Math.sin(t * (galop ? 8.5 : 2.2)) * (galop ? 1.25 : 0.6);
  }

  /* --- La calèche (origine : sol sous la caisse, tournée vers la droite) ---- */
  function roueCaleche(x, y, R, rot, fond) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (fond) { ctx.globalAlpha = 0.82; }
    ctx.fillStyle = fond ? "#22161f" : "#2c1c26";
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.fillStyle = fond ? "#5e3c28" : "#8a5a34";
    ctx.beginPath(); ctx.arc(0, 0, R * 0.84, 0, TAU); ctx.fill();
    ctx.fillStyle = fond ? "#4c2f20" : "#6e4530";
    ctx.beginPath(); ctx.arc(0, 0, R * 0.76, 0, TAU); ctx.fill();
    ctx.strokeStyle = fond ? "#6b4a30" : CHV.cuirClair;
    ctx.lineWidth = R * 0.09; ctx.lineCap = "round";
    for (var i = 0; i < 10; i++) {
      var a = i * TAU / 10;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.16, Math.sin(a) * R * 0.16);
      ctx.lineTo(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78); ctx.stroke();
    }
    ctx.strokeStyle = fond ? CHV.orSombre : CHV.or; ctx.lineWidth = R * 0.085;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.stroke();
    /* repère de rotation */
    ctx.fillStyle = fond ? CHV.orSombre : "#fff2c0";
    ctx.beginPath(); ctx.arc(R * 0.66, 0, R * 0.075, 0, TAU); ctx.fill();
    ctx.fillStyle = fond ? "#6e4c1e" : CHV.or; ctx.beginPath(); ctx.arc(0, 0, R * 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = "#3a2418"; ctx.beginPath(); ctx.arc(0, 0, R * 0.085, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function dessinerCaleche(cx, sol, e, t, aube, et) {
    var rot = et.roue, lum = clamp01(1.05 - aube * 0.6);
    var fl = 0.86 + 0.14 * Math.sin(t * 17) * Math.sin(t * 5.3 + 1);
    var g, i;
    ctx.save();
    ctx.translate(cx, sol);
    ctx.fillStyle = "rgba(4,6,20,0.36)";
    ctx.beginPath(); ctx.ellipse(0, 4 * e, 112 * e, 11 * e, 0, 0, TAU); ctx.fill();
    ctx.translate(0, et.dy || 0);
    ctx.rotate(et.tang || 0);
    ctx.scale(e, e);

    /* Timon vers le cheval */
    g = ctx.createLinearGradient(58, -56, 104, -66);
    g.addColorStop(0, "#7a5434"); g.addColorStop(1, "#c08c52");
    ctx.strokeStyle = g; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(56, -50); ctx.quadraticCurveTo(82, -52, 104, -64); ctx.stroke();
    ctx.strokeStyle = "rgba(255,226,170,0.45)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(58, -52.5); ctx.quadraticCurveTo(82, -54.5, 103, -66.5); ctx.stroke();

    /* Roues du fond */
    roueCaleche(-38, -36, 36, rot, true);
    roueCaleche(50, -28, 28, rot * 36 / 28, true);

    /* Caisse : habitacle */
    g = ctx.createLinearGradient(0, -128, 0, -40);
    g.addColorStop(0, "#b02c42"); g.addColorStop(0.45, CHV.velours); g.addColorStop(1, CHV.veloursSombre);
    ctx.fillStyle = g;
    rr(-96, -126, 94, 86, 13); ctx.fill();
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = "rgba(255,220,150,0.35)"; ctx.lineWidth = 1.2;
    rr(-91, -121, 84, 76, 10); ctx.stroke();
    /* Reflet vertical sur la laque */
    g = ctx.createLinearGradient(0, -120, 0, -60);
    g.addColorStop(0, "rgba(255,255,255,0.26)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; rr(-86, -118, 12, 64, 6); ctx.fill();
    /* Fenêtre éclairée */
    g = ctx.createLinearGradient(0, -112, 0, -74);
    g.addColorStop(0, "#fff3c4"); g.addColorStop(0.55, "#ffc75e"); g.addColorStop(1, "#cf7a2a");
    rr(-78, -112, 32, 38, 6); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = "#3a1f22"; ctx.lineWidth = 2.4; rr(-78, -112, 32, 38, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-62, -112); ctx.lineTo(-62, -74); ctx.moveTo(-78, -93); ctx.lineTo(-46, -93); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath(); ctx.moveTo(-75, -108); ctx.lineTo(-67, -108); ctx.lineTo(-74, -88); ctx.lineTo(-78, -88); ctx.closePath(); ctx.fill();
    /* Blason sur la portière */
    ctx.fillStyle = CHV.or;
    ctx.beginPath();
    ctx.moveTo(-32, -102); ctx.lineTo(-16, -102); ctx.lineTo(-16, -86); ctx.quadraticCurveTo(-16, -76, -24, -71);
    ctx.quadraticCurveTo(-32, -76, -32, -86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = CHV.velours; ctx.beginPath(); ctx.arc(-24, -88, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = CHV.or; ctx.beginPath(); ctx.arc(-24, -95, 2.4, 0, TAU); ctx.fill();

    /* Galon du haut de caisse */
    ctx.fillStyle = CHV.or; rr(-94, -128, 90, 5, 2.5); ctx.fill();
    /* Malle en cuir arrimée à l'arrière */
    g = ctx.createLinearGradient(0, -152, 0, -124);
    g.addColorStop(0, "#b07644"); g.addColorStop(1, "#5c361e");
    ctx.fillStyle = g; rr(-92, -150, 44, 24, 6); ctx.fill();
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 2.2; rr(-92, -150, 44, 24, 6); ctx.stroke();
    ctx.fillStyle = CHV.or; ctx.fillRect(-82, -150, 4.5, 24); ctx.fillRect(-61, -150, 4.5, 24);
    ctx.fillStyle = "#ffe9a8"; rr(-66, -141, 9, 8, 2); ctx.fill();
    ctx.fillStyle = "#5c361e"; ctx.beginPath(); ctx.arc(-61.5, -137, 1.6, 0, TAU); ctx.fill();
    /* Capote repliée (calèche décapotée) */
    g = ctx.createLinearGradient(0, -142, 0, -124);
    g.addColorStop(0, "#b84052"); g.addColorStop(0.5, "#7a182b"); g.addColorStop(1, "#3f0a1a");
    ctx.fillStyle = g; rr(-46, -140, 46, 15, 7.5); ctx.fill();
    ctx.strokeStyle = "rgba(255,220,150,0.55)"; ctx.lineWidth = 1.6; rr(-46, -140, 46, 15, 7.5); ctx.stroke();
    ctx.strokeStyle = "rgba(40,8,20,0.45)"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-36, -137); ctx.quadraticCurveTo(-34, -130, -36, -126); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -137); ctx.quadraticCurveTo(-20, -130, -22, -126); ctx.stroke();
    ctx.fillStyle = CHV.or; ctx.beginPath(); ctx.arc(-3, -133, 3.4, 0, TAU); ctx.fill();

    /* Siège du cocher */
    ctx.fillStyle = "#8a5a34";
    g = ctx.createLinearGradient(0, -70, 0, -42);
    g.addColorStop(0, "#9a6a3e"); g.addColorStop(1, "#4e2f1c");
    ctx.fillStyle = g; rr(-6, -67, 48, 25, 5); ctx.fill();
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 2; rr(-6, -67, 48, 25, 5); ctx.stroke();
    ctx.fillStyle = CHV.or; ctx.beginPath(); ctx.arc(18, -54, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = CHV.velours; ctx.beginPath(); ctx.arc(18, -54, 2.4, 0, TAU); ctx.fill();
    /* dossier et assise capitonnés */
    g = ctx.createLinearGradient(0, -104, 0, -70);
    g.addColorStop(0, CHV.veloursClair); g.addColorStop(1, CHV.veloursSombre);
    ctx.fillStyle = g; rr(-10, -102, 9, 30, 4); ctx.fill();
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 1.8; rr(-10, -102, 9, 30, 4); ctx.stroke();
    g = ctx.createLinearGradient(0, -80, 0, -66);
    g.addColorStop(0, "#d4506a"); g.addColorStop(0.4, CHV.veloursClair); g.addColorStop(1, CHV.velours);
    ctx.fillStyle = g; rr(-9, -79, 56, 11, 5); ctx.fill();
    ctx.strokeStyle = "rgba(255,220,150,0.55)"; ctx.lineWidth = 1.4; rr(-9, -79, 56, 11, 5); ctx.stroke();
    ctx.fillStyle = CHV.or; rr(42, -76, 5, 24, 2); ctx.fill();
    /* marchepied */
    ctx.fillStyle = "#4e2f1c"; rr(-46, -38, 28, 5, 2.5); ctx.fill();
    ctx.strokeStyle = CHV.orSombre; ctx.lineWidth = 1.4; rr(-46, -38, 28, 5, 2.5); ctx.stroke();

    /* Bras de lanterne */
    ctx.strokeStyle = "#3b2418"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(2, -102); ctx.quadraticCurveTo(30, -132, 58, -116); ctx.stroke();
    /* Lanterne */
    var lx = 58, ly = -100;
    ctx.fillStyle = CHV.or; rr(lx - 8, ly - 10, 16, 22, 3); ctx.fill();
    ctx.fillStyle = "#fff3bc"; rr(lx - 5, ly - 7, 10, 16, 2); ctx.fill();
    ctx.fillStyle = CHV.orSombre;
    ctx.beginPath(); ctx.moveTo(lx - 10, ly - 10); ctx.lineTo(lx, ly - 19); ctx.lineTo(lx + 10, ly - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = CHV.or; ctx.beginPath(); ctx.arc(lx, ly - 21, 3, 0, TAU); ctx.fill();
    /* halo de la lanterne */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 96);
    g.addColorStop(0, "rgba(255,214,120," + (0.62 * lum * fl).toFixed(3) + ")");
    g.addColorStop(0.35, "rgba(255,160,70," + (0.22 * lum * fl).toFixed(3) + ")");
    g.addColorStop(1, "rgba(255,140,60,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 96, 0, TAU); ctx.fill();
    ctx.restore();

    /* Garde-boue doré au-dessus de la roue avant */
    ctx.strokeStyle = CHV.cuir; ctx.lineWidth = 6.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(42, -28, 35, -PI * 1.02, -PI * 0.12); ctx.stroke();
    ctx.strokeStyle = CHV.or; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(42, -28, 38, -PI * 0.98, -PI * 0.16); ctx.stroke();

    /* Roues du premier plan */
    roueCaleche(-46, -36, 36, rot, false);
    roueCaleche(42, -28, 28, rot * 36 / 28, false);
    ctx.restore();
  }

  /* --- 13. Le dragon -------------------------------------------------------- */
  var DR = {
    ecaille: "#2f9078", ecailleClair: "#74d2a2", ecailleSombre: "#0f3944",
    ventre: "#e8a84a", ventreSombre: "#9c5624",
    aile: "#a52a3c", aileSombre: "#43102a", aileClair: "#e8663a",
    corne: "#e6d4ae", corneSombre: "#8a7458", dent: "#fff8e6", oeil: "#ffe45c"
  };

  function aileDragon(bx, by, bat, e, fond) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.18 + bat * 0.3);
    ctx.scale(e, e * (0.86 + 0.14 * Math.cos(bat * 2.1)));
    var g = ctx.createLinearGradient(0, 0, -78, -48);
    g.addColorStop(0, fond ? "#2e0c20" : DR.aileSombre);
    g.addColorStop(0.55, fond ? "#5e1a2c" : DR.aile);
    g.addColorStop(1, fond ? "#8a3a30" : DR.aileClair);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-22, -54);
    ctx.lineTo(-88, -76);
    ctx.quadraticCurveTo(-74, -44, -98, -28);
    ctx.quadraticCurveTo(-74, -20, -74, 6);
    ctx.quadraticCurveTo(-48, -4, -20, 10);
    ctx.closePath();
    ctx.fill();
    /* nervures */
    ctx.strokeStyle = fond ? DR.corneSombre : DR.corne;
    ctx.lineCap = "round";
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -54); ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-22, -54); ctx.lineTo(-88, -76); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -54); ctx.quadraticCurveTo(-50, -38, -98, -28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -54); ctx.quadraticCurveTo(-42, -24, -74, 6); ctx.stroke();
    /* griffe du poignet */
    ctx.fillStyle = fond ? DR.corneSombre : DR.corne;
    ctx.beginPath(); ctx.moveTo(-22, -54); ctx.lineTo(-10, -70); ctx.lineTo(-17, -51); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function dessinerDragon(t, aube, feu) {
    var pd = positionDragon(t);
    var e = pd.e, x = pd.x, y = pd.y;
    if (t < T.dragon) { return; }
    var bat = Math.sin(t * 8.2);
    var i, k, g;

    /* Ombre portée au sol */
    ctx.fillStyle = "rgba(4,6,20,0.16)";
    ctx.beginPath(); ctx.ellipse(x + 10 * e, G.SOL + 18 * e, 96 * e, 13 * e, 0, 0, TAU); ctx.fill();

    ctx.save();
    ctx.translate(x, y + Math.sin(t * 3.1) * 4 * e);
    ctx.scale(e, e);

    /* Aile du fond */
    aileDragon(16, -16, bat + 0.35, 0.92, true);

    /* Queue : segments et pointe en flèche */
    g = ctx.createLinearGradient(-30, 0, -124, -10);
    g.addColorStop(0, DR.ecailleSombre); g.addColorStop(0.6, DR.ecaille); g.addColorStop(1, DR.ecailleClair);
    ctx.strokeStyle = g; ctx.lineCap = "round";
    var qp = [];
    for (i = 0; i <= 5; i++) {
      var u = i / 5;
      qp.push([lerp(-30, -124, u), lerp(4, -22, u) + Math.sin(t * 2.8 - u * 3.6) * (5 + u * 13)]);
    }
    for (i = 0; i < 5; i++) {
      ctx.lineWidth = 19 - i * 3.2;
      ctx.beginPath(); ctx.moveTo(qp[i][0], qp[i][1]); ctx.lineTo(qp[i + 1][0], qp[i + 1][1]); ctx.stroke();
    }
    /* épines de queue */
    ctx.fillStyle = DR.corne;
    for (i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(qp[i][0] + 4, qp[i][1] - 6 + i);
      ctx.lineTo(qp[i][0] - 7, qp[i][1] - 17 - i * 1.5);
      ctx.lineTo(qp[i][0] - 4, qp[i][1] - 4 + i);
      ctx.closePath(); ctx.fill();
    }
    /* pointe de queue en flèche */
    var qx = qp[5][0], qy = qp[5][1];
    ctx.fillStyle = DR.corne;
    ctx.beginPath();
    ctx.moveTo(qx + 8, qy + 2); ctx.lineTo(qx - 16, qy - 18); ctx.lineTo(qx - 8, qy + 1);
    ctx.lineTo(qx - 24, qy + 12); ctx.closePath(); ctx.fill();

    /* Pattes repliées */
    function patteDr(px, py, griffe) {
      ctx.fillStyle = DR.ecailleSombre;
      ctx.beginPath(); ctx.ellipse(px, py, 13, 10, 0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = DR.ventre;
      ctx.beginPath(); ctx.ellipse(px + 2, py + 3, 8, 5, 0.2, 0, TAU); ctx.fill();
      if (griffe) {
        ctx.fillStyle = DR.corne;
        for (k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(px + 8 + k * 4, py + 3 - k);
          ctx.quadraticCurveTo(px + 18 + k * 3, py + 8, px + 17 + k * 3.5, py + 17 + k * 2);
          ctx.quadraticCurveTo(px + 11 + k * 4, py + 9, px + 7 + k * 2, py + 6 - k * 0.5);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    patteDr(-14, 20, false);
    patteDr(24, 24, true);

    /* Corps */
    g = ctx.createLinearGradient(0, -30, 0, 30);
    g.addColorStop(0, DR.ecailleClair); g.addColorStop(0.4, DR.ecaille); g.addColorStop(1, DR.ecailleSombre);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 25, -0.05, 0, TAU); ctx.fill();
    /* ventre cuivré */
    g = ctx.createLinearGradient(0, 4, 0, 26);
    g.addColorStop(0, DR.ventre); g.addColorStop(1, DR.ventreSombre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-36, 8); ctx.quadraticCurveTo(0, 30, 38, 8);
    ctx.quadraticCurveTo(22, 26, 0, 24); ctx.quadraticCurveTo(-22, 24, -36, 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(60,30,10,0.28)"; ctx.lineWidth = 1.3;
    for (i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 11, 14 + Math.abs(i) * -1.5); ctx.quadraticCurveTo(i * 11 - 2, 20, i * 11 - 1, 25 - Math.abs(i) * 2); ctx.stroke();
    }
    /* écailles */
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 25, -0.05, 0, TAU); ctx.clip();
    ctx.strokeStyle = "rgba(190,245,220,0.2)"; ctx.lineWidth = 1.3;
    for (i = 0; i < 44; i++) {
      var ex = -42 + ((i * 37) % 86), ey = -24 + ((i * 53) % 38);
      ctx.beginPath(); ctx.arc(ex, ey, 5.5, 0.15, PI - 0.15); ctx.stroke();
    }
    ctx.restore();
    /* reflet du dessus */
    ctx.fillStyle = "rgba(190,255,225,0.16)";
    ctx.beginPath(); ctx.ellipse(-6, -15, 30, 6, -0.08, 0, TAU); ctx.fill();

    /* Épines dorsales */
    ctx.fillStyle = DR.corne;
    for (i = 0; i < 6; i++) {
      var sx = -26 + i * 9, sy = -23 + Math.abs(i - 2) * 1.2;
      ctx.beginPath(); ctx.moveTo(sx - 4, sy + 3); ctx.lineTo(sx - 9, sy - 10 - (i % 2) * 3); ctx.lineTo(sx + 4, sy + 2); ctx.closePath(); ctx.fill();
    }

    /* Cou */
    g = ctx.createLinearGradient(20, -30, 56, 0);
    g.addColorStop(0, DR.ecailleClair); g.addColorStop(0.55, DR.ecaille); g.addColorStop(1, DR.ecailleSombre);
    ctx.strokeStyle = g; ctx.lineCap = "round";
    ctx.lineWidth = 26;
    ctx.beginPath(); ctx.moveTo(24, -6); ctx.quadraticCurveTo(44, -8, 54, -30); ctx.stroke();
    ctx.lineWidth = 20;
    ctx.beginPath(); ctx.moveTo(30, 2); ctx.quadraticCurveTo(52, -4, 60, -28); ctx.stroke();
    /* ventre du cou */
    ctx.strokeStyle = DR.ventre; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(32, 6); ctx.quadraticCurveTo(54, 2, 66, -22); ctx.stroke();
    /* épines du cou */
    ctx.fillStyle = DR.corne;
    for (i = 0; i < 4; i++) {
      var uu = i / 3.4, nx = lerp(22, 48, uu), ny = lerp(-17, -40, uu);
      ctx.beginPath(); ctx.moveTo(nx + 5, ny + 3); ctx.lineTo(nx - 6, ny - 10); ctx.lineTo(nx + 10, ny - 1); ctx.closePath(); ctx.fill();
    }

    /* Tête */
    var ouverture = 0.14 + 0.34 * feu;
    ctx.save();
    ctx.translate(56, -32);
    ctx.rotate(-0.08 + Math.sin(t * 3.4) * 0.04);

    /* cornes */
    ctx.fillStyle = DR.corne;
    ctx.strokeStyle = DR.corne; ctx.lineCap = "round";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(2, -12); ctx.quadraticCurveTo(-14, -28, -34, -36); ctx.stroke();
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(10, -14); ctx.quadraticCurveTo(-2, -32, -20, -44); ctx.stroke();
    ctx.fillStyle = DR.corneSombre;
    ctx.beginPath(); ctx.arc(-34, -36, 3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-20, -44, 2.6, 0, TAU); ctx.fill();
    /* épines de joue */
    ctx.fillStyle = DR.ventre;
    for (i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(2 + i * 4, -2 + i * 4); ctx.lineTo(-16 - i * 3, 6 + i * 6); ctx.lineTo(6 + i * 4, 4 + i * 4); ctx.closePath(); ctx.fill();
    }

    /* gueule : lueur interne */
    if (feu > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      g = ctx.createRadialGradient(34, 2, 0, 34, 2, 40);
      g.addColorStop(0, "rgba(255,246,200," + (0.95 * feu).toFixed(3) + ")");
      g.addColorStop(0.4, "rgba(255,160,60," + (0.7 * feu).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,90,40,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(34, 2, 40, 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* mâchoire inférieure */
    ctx.save();
    ctx.translate(4, 4);
    ctx.rotate(ouverture);
    g = ctx.createLinearGradient(0, 0, 36, 8);
    g.addColorStop(0, DR.ecaille); g.addColorStop(1, DR.ecailleSombre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-2, -3); ctx.lineTo(36, 0); ctx.quadraticCurveTo(40, 4, 34, 8);
    ctx.lineTo(10, 9); ctx.quadraticCurveTo(0, 8, -4, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = DR.ventre;
    ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(34, 6); ctx.quadraticCurveTo(20, 12, 4, 9); ctx.closePath(); ctx.fill();
    /* dents du bas */
    ctx.fillStyle = DR.dent;
    for (i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(14 + i * 6, 1); ctx.lineTo(17 + i * 6, -6); ctx.lineTo(20 + i * 6, 1); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* crâne et museau supérieur */
    g = ctx.createLinearGradient(0, -22, 30, 8);
    g.addColorStop(0, DR.ecailleClair); g.addColorStop(0.5, DR.ecaille); g.addColorStop(1, DR.ecailleSombre);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.bezierCurveTo(-8, -16, 8, -22, 26, -18);
    ctx.lineTo(48, -12);
    ctx.quadraticCurveTo(54, -8, 50, -3);
    ctx.lineTo(26, -2);
    ctx.quadraticCurveTo(14, 0, 6, 6);
    ctx.closePath(); ctx.fill();
    /* arcade */
    ctx.fillStyle = "rgba(8,28,36,0.55)";
    ctx.beginPath(); ctx.moveTo(6, -10); ctx.quadraticCurveTo(16, -17, 24, -10); ctx.quadraticCurveTo(16, -12, 8, -7); ctx.closePath(); ctx.fill();
    /* œil */
    var ge = ctx.createRadialGradient(16, -8, 0, 16, -8, 12);
    ge.addColorStop(0, "rgba(255,230,110,0.75)"); ge.addColorStop(1, "rgba(255,200,80,0)");
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = ge;
    ctx.beginPath(); ctx.arc(16, -8, 12, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = DR.oeil;
    ctx.beginPath(); ctx.ellipse(16, -8, 4.4, 3.4, -0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = "#1a0e12";
    ctx.beginPath(); ctx.ellipse(16.6, -8, 1.2, 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath(); ctx.arc(15, -9.4, 0.9, 0, TAU); ctx.fill();
    /* narine */
    ctx.strokeStyle = "rgba(8,28,36,0.7)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(44, -9, 2.6, 0.4, 3.6); ctx.stroke();
    /* dents du haut */
    ctx.fillStyle = DR.dent;
    for (i = 0; i < 5; i++) {
      var tx = 28 + i * 4.6;
      ctx.beginPath(); ctx.moveTo(tx, -2.5); ctx.lineTo(tx + 2.2, 3.6 + (i === 1 ? 2.2 : 0)); ctx.lineTo(tx + 4.2, -2.5); ctx.closePath(); ctx.fill();
    }
    /* reflet sur le museau */
    ctx.fillStyle = "rgba(200,255,230,0.22)";
    ctx.beginPath(); ctx.ellipse(24, -14, 16, 3.2, -0.12, 0, TAU); ctx.fill();
    ctx.restore();

    /* Aile du premier plan */
    aileDragon(-4, -16, bat, 1, false);

    ctx.restore();

    /* Souffle enflammé */
    var gx = x + 102 * e, gy = y - 36 * e;
    for (i = 0; i < SOUFFLES.length; i++) {
      var s0 = SOUFFLES[i][0], s1 = SOUFFLES[i][1];
      if (t >= s0 - 0.02 && t <= s1 + 0.14) {
        var env = Math.min(clamp01((t - s0) / 0.07), clamp01((s1 - t) / 0.1));
        if (env > 0.01) { coneDeFeu(gx, gy, e, t, env, i); }
      }
    }
  }

  /* Cône de flammes projeté par la gueule du dragon */
  function coneDeFeu(gx, gy, e, t, env, graine) {
    var L = 205 * e, ang = 0.52 + Math.sin(t * 6 + graine) * 0.035, ouv = 0.4;
    var i, a, s, g;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = "lighter";

    /* halo à la gueule */
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64 * e);
    g.addColorStop(0, "rgba(255,234,170," + (0.7 * env).toFixed(3) + ")");
    g.addColorStop(0.4, "rgba(255,140,52," + (0.36 * env).toFixed(3) + ")");
    g.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 64 * e, 0, TAU); ctx.fill();

    /* Corps du cône : 3 nappes emboîtées */
    function nappe(fL, fOuv, cols, alpha) {
      var gr = ctx.createLinearGradient(0, 0, L * fL, 0);
      gr.addColorStop(0, rgba([255, 236, 170], alpha * 0.9));
      gr.addColorStop(0.2, rgba([255, 196, 84], alpha * 0.9));
      gr.addColorStop(0.5, rgba([255, 126, 38], alpha * 0.78));
      gr.addColorStop(0.8, rgba([214, 62, 26], alpha * 0.42));
      gr.addColorStop(1, rgba([140, 30, 24], 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      var n = 14, haut = [], bas = [];
      for (i = 0; i <= n; i++) {
        s = i / n;
        var large = L * fL * s;
        var demi = fOuv * 0.5 * (0.35 + s * 0.85) * L * fL + Math.sin(s * 9 - t * 26 + graine) * 7 * e * s;
        a = Math.sin(s * 13 + t * 18 + graine * 2) * 6 * e * s + Math.sin(t * 31 + i) * 2.5 * e * s;
        haut.push([large, -demi + a]);
        bas.push([large, demi + a * 0.7]);
      }
      for (i = 0; i <= n; i++) { ctx.lineTo(haut[i][0], haut[i][1]); }
      for (i = n; i >= 0; i--) { ctx.lineTo(bas[i][0], bas[i][1]); }
      ctx.closePath(); ctx.fill();
    }
    nappe(1.0, 1.0, 0, 0.4 * env);
    nappe(0.78, 0.62, 0, 0.48 * env);
    nappe(0.52, 0.34, 0, 0.58 * env);

    /* Langues de feu qui filent le long de l'axe */
    for (i = 0; i < 12; i++) {
      s = ((i / 12 + t * 2.1 + i * 0.37) % 1);
      var d = L * (0.08 + s * 0.95);
      var yy = Math.sin(i * 12.9898 + s * 4) * L * 0.085 * s;
      var rr = L * (0.085 * (1 - s * 0.6));
      g = ctx.createRadialGradient(d, yy, 0, d, yy, rr);
      var al = env * (1 - s) * 0.75;
      g.addColorStop(0, "rgba(255,246,214," + al.toFixed(3) + ")");
      g.addColorStop(0.5, "rgba(255,170,70," + (al * 0.6).toFixed(3) + ")");
      g.addColorStop(1, "rgba(240,90,40,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(d, yy, rr, rr * 0.6, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();

    /* Éclat au sol sous la calèche */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    g = ctx.createRadialGradient(gx + 190 * e, gy + 130 * e, 0, gx + 190 * e, gy + 130 * e, 140 * e);
    g.addColorStop(0, "rgba(255,150,70," + (0.26 * env).toFixed(3) + ")");
    g.addColorStop(1, "rgba(255,110,60,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx + 190 * e, gy + 130 * e, 140 * e, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* --- 14. Rouleau dans la scène, éclat « BAM ! », rendu global ------------- */
  function halo(x, y, r, alpha, coul) {
    if (alpha <= 0.003 || r <= 0) { return; }
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(coul, alpha.toFixed(3)));
    g.addColorStop(0.5, rgba(coul, (alpha * 0.36).toFixed(3)));
    g.addColorStop(1, rgba(coul, "0"));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function rayons(cx, cy, r0, r1, n, alpha, rot, coul) {
    if (alpha <= 0.003) { return; }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < n; i++) {
      ctx.rotate(TAU / n);
      var large = 0.045 + 0.03 * Math.sin(i * 2.7 + 0.6);
      var g = ctx.createLinearGradient(r0, 0, r1, 0);
      g.addColorStop(0, rgba(coul, "0"));
      g.addColorStop(0.22, rgba(coul, (alpha * 0.72).toFixed(3)));
      g.addColorStop(0.68, rgba(coul, (alpha * 0.34).toFixed(3)));
      g.addColorStop(1, rgba(coul, "0"));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(r0, 0);
      ctx.lineTo(r1, -r1 * Math.tan(large));
      ctx.lineTo(r1, r1 * Math.tan(large));
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function posRoulade(t) {
    var e = G.A, finRoul = T.pick - 0.07;
    var v = clamp01((t - T.solRoul) / (finRoul - T.solRoul));
    return {
      v: v,
      x: lerp(G.xChasse + 12 * e, G.xRoul, easeOut(v)),
      y: G.SOL - 9 * e - 18 * e * Math.sin(PI * clamp01(v * 2.1)) * (1 - v),
      tour: easeOut(v) * (G.xChasse + 12 * e - G.xRoul) / (15 * e)
    };
  }

  function dessinerRouleauScene(t, arbreX) {
    var SOL = G.SOL, e = G.A, W = G.W, H = G.H, xLecture = G.xLecture;
    var OR_RGB = [255, 214, 120];

    if (t < T.rouleau) {
      /* accroché sous la branche basse */
      var bx = arbreX - 88 * e, by = SOL - 158 * e + Math.sin(t * 2.3) * 1.5 * e;
      halo(bx, by, 44 * e, 0.22 + 0.1 * Math.sin(t * 4.2), OR_RGB);
      dessinerRouleau(bx, by, false, 0.44 * e, -0.2 + Math.sin(t * 2.3) * 0.07, undefined);
      return;
    }
    if (t < T.solRoul) {
      /* délogé par la secousse : chute en arc jusqu'au sol */
      var u = clamp01((t - T.rouleau) / (T.solRoul - T.rouleau));
      var x0 = arbreX - 88 * e, y0 = SOL - 158 * e;
      var x1 = G.xChasse + 12 * e, y1 = SOL - 9 * e;
      var k;
      for (k = 1; k <= 3; k++) {
        var uu = clamp01(u - k * 0.07);
        halo(lerp(x0, x1, ease(uu)) - 8 * e, lerp(y0, y1, uu * uu) - 6 * e, 24 * e, 0.28 - k * 0.06, OR_RGB);
      }
      dessinerRouleau(lerp(x0, x1, ease(u)), lerp(y0, y1, u * u), false, 0.46 * e, u * 4.6, undefined);
      return;
    }
    var finRoul = T.pick - 0.07;
    if (t < finRoul) {
      var pr = posRoulade(t);
      halo(pr.x, pr.y + 8 * e, 34 * e, 0.24 * (1 - pr.v), [255, 224, 156]);
      dessinerRouleau(pr.x, pr.y, false, 0.46 * e, 4.6 - pr.tour, undefined);
      return;
    }
    var xM = xLecture, yM = SOL - 82 * e;
    if (t < T.lecture) {
      /* envol vers les mains du chevalier ; le parchemin s'ouvre en vol */
      var w = clamp01((t - finRoul) / (T.lecture - finRoul));
      var ew = ease(w);
      var xs = lerp(G.xRoul, xM, ew);
      var ys = lerp(SOL - 9 * e, yM, ew) - 36 * e * Math.sin(PI * ew);
      var ouvert = w > 0.58;
      var ech = lerp(0.46 * e, 0.32 * e, ew) * (1 + 0.16 * Math.sin(PI * w));
      var rotF = 4.6 - posRoulade(finRoul).tour;
      halo(xs, ys, 74 * e, 0.34 * Math.sin(PI * w) + 0.1, [255, 224, 150]);
      dessinerRouleau(xs, ys, ouvert, ech, rotF * (1 - ew), ouvert ? t : undefined);
      return;
    }
    if (t < T.zoom) {
      /* lecture : le rouleau flotte entre ses mains, auréolé de lumière */
      var yl = yM - 3 * e * Math.sin(t * 3.4);
      halo(xM, yl, 100 * e, 0.36 + 0.08 * Math.sin(t * 5), [255, 214, 130]);
      dessinerRouleau(xM, yl, true, 0.32 * e, 0, t);
      return;
    }
    /* Zoom : le rouleau grandit jusqu'à occuper l'écran */
    var z = clamp01((t - T.zoom) / (T.bam - T.zoom));
    var ez = ease(z);
    var echMax = Math.min(W * 0.8 / 300, H * 0.72 / 190);
    var echZ = lerp(0.32 * e, echMax, ez) * (1 + 0.04 * Math.sin(PI * z));
    var zx = lerp(xM, W * 0.5, ez), zy = lerp(yM, H * 0.47, ez);
    ctx.fillStyle = "rgba(6,4,22," + (0.6 * ez).toFixed(3) + ")";
    ctx.fillRect(0, 0, W, H);
    rayons(zx, zy, 60 * echZ, 420 * echZ + 200, 20, 0.34 * ez, t * 0.22, [255, 212, 130]);
    halo(zx, zy, 230 * echZ, 0.4 * ez, [255, 200, 116]);
    dessinerRouleau(zx, zy, true, echZ, 0, t);
    if (ez > 0.4) { halo(zx, zy, 150 * echZ, 0.2 * ez, [255, 240, 200]); }
  }

  function dessinerEclatBam(t) {
    if (t < T.bam) { return; }
    var W = G.W, H = G.H, cx = W * 0.5, cy = H * 0.47;
    var u = t - T.bam, i;
    var flash = Math.pow(1 - clamp01(u / 0.3), 2.2);
    var p = clamp01(u / 0.6);
    rayons(cx, cy, 90, Math.max(W, H) * 0.95, 22, 0.5 * (1 - p * 0.55), u * 0.3, [255, 226, 150]);
    halo(cx, cy, 250 + u * 60, 0.42 * (1 - p * 0.45), [255, 232, 170]);
    for (i = 0; i < 14; i++) {
      var ang = i * TAU / 14 + 0.35, r0 = 150 + (i % 4) * 52 + u * (70 + (i % 3) * 46);
      etoile4(cx + Math.cos(ang) * r0 * 1.45, cy + Math.sin(ang) * r0 * 0.82, 3.6 + (i % 3) * 2, "rgba(255,246,206," + (0.9 * Math.pow(Math.max(0, 1 - p * 0.75), 1.4)).toFixed(3) + ")");
    }
    if (flash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255,248,226," + (0.94 * flash).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function dessiner(t) {
    var W = G.W, H = G.H, SOL = G.SOL, e = G.A;
    var cam = camera(t);
    var aube = ease(clamp01((t - 2.6) / 6.4));

    ctx.setTransform(G.k, 0, 0, G.k, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    dessinerCiel(aube, W, SOL);
    dessinerAstres(t, aube, W, H, SOL);
    dessinerNuages(t, aube, cam, W, H);
    dessinerCollines(aube, cam, W, SOL);
    dessinerSol(t, aube, cam, W, H, SOL);

    var chateauXe = G.chateauX - cam * 0.55;
    var arbreX = G.calX + G.DIST + G.decal - cam;
    var dImp = Math.max(0, t - T.arbre);

    /* Château */
    if (chateauXe > -230 * e) {
      halo(chateauXe, SOL - 150 * e, 250 * e, 0.15 * clamp01(1 - aube * 0.8), [255, 178, 96]);
      dessinerChateau(chateauXe, SOL, t, aube, e);
    }
    /* Arbre */
    var secousse = dImp > 0 ? Math.exp(-3.2 * dImp) * Math.cos(dImp * 21) : 0;
    if (arbreX - 210 * e < W) {
      dessinerArbre(arbreX, SOL, t, aube, secousse, e);
    }

    /* Calèche */
    var carX = G.calX + distance(t) - cam;
    var roulant = t > T.depart && t < T.arbre;
    var dy = 0, tang = 0;
    if (roulant) {
      dy = -Math.abs(Math.sin(t * 11)) * 2.2;
    } else if (dImp > 0) {
      dy = -7 * Math.exp(-9 * dImp) * Math.abs(Math.sin(dImp * 26));
      tang = -0.12 * Math.exp(-4.5 * dImp) * Math.cos(dImp * 17) - 0.03 * ease(clamp01(dImp / 0.6));
    }
    var roue = distance(Math.min(t, T.arbre)) / (34 * e) - (dImp > 0 ? 0.5 * Math.exp(-5 * dImp) * Math.sin(dImp * 15) : 0);
    dessinerCaleche(carX, SOL, e, t, aube, { roue: roue, dy: dy, tang: tang });

    /* Cheval */
    var galop = etat.phaseGalop > 0.001;
    var phase = galop ? etat.phaseGalop : -1;
    var chevX, chevY = SOL + dy * e, cabre = 0;
    if (t < T.arbre + 0.02) {
      chevX = carX + 132 * e;
      cabre = 0.6 * ease(clamp01((t - (T.saut + 0.06)) / 0.24)) * (1 - ease(clamp01((t - (T.depart - 0.04)) / 0.2)));
    } else {
      /* libéré par le choc, il s'élance au galop */
      chevX = G.xChasse + 132 * e + 170 * e * dImp + 2500 * e * dImp * dImp;
      chevY = SOL;
    }
    dessinerCheval(chevX, chevY, e, phase, cabre, t, galop);

    /* Rênes */
    if (t < T.arbre) {
      var morsX = chevX + 68 * e, morsY = chevY - 92 * e;
      ctx.strokeStyle = "#4a2c1c"; ctx.lineWidth = Math.max(1.3, 2.4 * e); ctx.lineCap = "round";
      ctx.beginPath();
      if (t >= T.atterri) {
        ctx.moveTo(carX + 60 * e, SOL - 140 * e + dy * e);
        ctx.quadraticCurveTo(lerp(carX + 60 * e, morsX, 0.55), lerp(SOL - 140 * e, morsY, 0.5) + 30 * e, morsX, morsY);
      } else {
        ctx.moveTo(carX + 62 * e, SOL - 58 * e + dy * e);
        ctx.quadraticCurveTo(carX + 100 * e, SOL - 36 * e + dy * e, morsX, morsY);
      }
      ctx.stroke();
    }

    /* Chevalier */
    var siegeX = carX + 16 * e, siegeY = SOL - 74 * e + dy * e;
    if (t >= T.course) {
      if (t < T.saut) {
        var uc = clamp01((t - T.course) / (T.saut - T.course));
        dessinerChevalier(lerp(G.gateX, G.calX - 66 * e, uc), SOL + 1, e, "course", t, (t - T.course) * 15.5);
      } else if (t < T.atterri) {
        var us = ease(clamp01((t - T.saut) / (T.atterri - T.saut)));
        var xs2 = lerp(G.calX - 66 * e, G.calX + 16 * e, us);
        var ys2 = lerp(SOL, SOL - 74 * e, us) - 118 * e * Math.sin(PI * us);
        dessinerChevalier(xs2, ys2, e, "saut", t, 0);
      } else if (t < T.arbre) {
        dessinerChevalier(siegeX, siegeY, e, "assis", t, 0);
      } else if (t < T.arbre + T.chute) {
        var u = clamp01((t - T.arbre) / T.chute);
        var xch = lerp(G.xChasse + 16 * e, G.xLecture + 56 * e, easeOut(u));
        var ych = lerp(SOL - 81 * e, SOL - 12 * e, u * u) - 92 * e * Math.sin(PI * u) * (1 - 0.25 * u);
        ctx.save();
        ctx.translate(xch, ych);
        ctx.rotate(-PI / 2 * ease(u));
        dessinerChevalier(0, 0, e, "chute", t, 0);
        ctx.restore();
      } else if (t < T.leve) {
        var dr = t - T.arbre - T.chute;
        var reb = -9 * e * Math.exp(-7 * dr) * Math.abs(Math.sin(dr * 24));
        dessinerChevalier(G.xLecture, SOL + reb, e, "sol", t, 0);
      } else if (t < T.leveFin) {
        var wr = ease(clamp01((t - T.leve) / (T.leveFin - T.leve)));
        ctx.save();
        ctx.translate(G.xLecture, SOL);
        ctx.rotate(-(1 - wr) * 0.36);
        ctx.scale(1, 0.6 + 0.4 * wr);
        ctx.translate(-G.xLecture, -SOL);
        dessinerChevalier(G.xLecture, SOL, e, "debout", t, 0);
        ctx.restore();
      } else {
        dessinerChevalier(G.xLecture, SOL, e, t >= T.pick - 0.04 ? "lecture" : "debout", t, 0);
      }
    }

    /* Dragon */
    if (t >= T.dragon) {
      dessinerDragon(t, aube, intensiteFeu(t));
    }

    /* Rouleau, particules, éclat final */
    dessinerRouleauScene(t, arbreX);
    dessinerParticules();
    dessinerEclatBam(t);
  }

  /* --- 15. Légendes, particules d'ambiance, événements ---------------------- */
  var etat = {
    t: 0, dernier: null, fini: false, sorti: false, raf: 0,
    phaseGalop: 0, feuAcc: 0, pousAcc: 0, lumAcc: 0, ak: {}
  };
  var ORC = [255, 214, 120];
  var LEGENDES = [
    [0, "Un chevalier quitte son château…"],
    [1.05, "Il file vers sa calèche"],
    [2.2, "Hop ! Dans la calèche"],
    [2.6, "Un dragon surgit !"],
    [3.3, "La course-poursuite commence"],
    [5.95, "Aïe… l'arbre."],
    [6.72, "Un rouleau tombe de l'arbre"],
    [7.68, "Il s'envole vers ses mains"],
    [8.0, "Que dit ce rouleau ?"],
    [8.7, "…"],
    [9.3, ""]
  ];
  var derniereLegende = null;
  function majLegende(t) {
    var txt = "", i;
    for (i = 0; i < LEGENDES.length; i++) { if (t >= LEGENDES[i][0]) { txt = LEGENDES[i][1]; } }
    if (txt !== derniereLegende) {
      derniereLegende = txt;
      legendeEl.textContent = txt;
      if (txt) { legendeEl.classList.remove("est-vide"); } else { legendeEl.classList.add("est-vide"); }
    }
  }

  function uneFois(cle, t, moment, fn) {
    if (t >= moment && !etat.ak[cle]) { etat.ak[cle] = true; fn(); }
  }
  function poussiere(x, y, n, amp, vent) {
    var e = G.A, i, a, sp;
    for (i = 0; i < n; i++) {
      a = -PI * (0.08 + alea() * 0.84); sp = ((30 + alea() * 110) * amp + 20) * e;
      ajouter(x + (alea() - 0.5) * 26 * e, y - alea() * 6 * e,
        Math.cos(a) * sp + (vent || 0) * e, Math.sin(a) * sp * 0.62,
        0.5 + alea() * 0.55, (5 + alea() * 9) * e, 1,
        POUSSIERE_C[Math.floor(alea() * 3)], -16 * e, 0);
    }
  }
  function etincelles(x, y, n, coul, vit, vie, grav) {
    var e = G.A, i, a, sp;
    for (i = 0; i < n; i++) {
      a = alea() * TAU; sp = (0.3 + alea()) * vit * e;
      ajouter(x + (alea() - 0.5) * 14 * e, y + (alea() - 0.5) * 14 * e,
        Math.cos(a) * sp, Math.sin(a) * sp - 30 * e, (vie || 0.5) * (0.6 + alea() * 0.75),
        (1.5 + alea() * 2.6) * e, 0, coul, (grav === undefined ? 110 : grav) * e, 0);
    }
  }
  function feuilles(x0, y0, n, dir) {
    var e = G.A, i, c;
    for (i = 0; i < n; i++) {
      c = i % 5 === 0 ? [104, 68, 48] : (alea() > 0.45 ? [118, 182, 86] : [56, 128, 70]);
      ajouter(x0 + (alea() - 0.5) * 170 * e, y0 + (alea() - 0.5) * 120 * e,
        (dir * (50 + alea() * 230) + (alea() - 0.5) * 150) * e, (-50 - alea() * 230) * e,
        0.9 + alea() * 0.9, (4.5 + alea() * 6) * e, 2, c, 250 * e, (alea() - 0.5) * 14);
    }
  }
  function chevXApprox(t) {
    var e = G.A, d = Math.max(0, t - T.arbre);
    if (t < T.arbre) { return G.xChasse + 132 * e; }
    return G.xChasse + 132 * e + 170 * e * d + 2500 * e * d * d;
  }
  function jetFeu(dt, t) {
    var env = intensiteFeu(t);
    if (env <= 0.02) { return; }
    var pd = positionDragon(t), e = pd.e;
    var gx = pd.x + 100 * e, gy = pd.y - 36 * e;
    var sp, a;
    etat.feuAcc += dt * 135 * env;
    while (etat.feuAcc >= 1) {
      etat.feuAcc -= 1;
      sp = (240 + alea() * 330) * e;
      a = 0.52 + (alea() - 0.5) * 0.38;
      ajouter(gx + alea() * 10 * e, gy + (alea() - 0.5) * 10 * e,
        Math.cos(a) * sp, Math.sin(a) * sp, 0.3 + alea() * 0.36,
        (5 + alea() * 11) * e, 0, FEU_C[Math.floor(alea() * FEU_C.length)], -100 * e, 0);
    }
  }
  function evenements(t, dt) {
    var e = G.A, SOL = G.SOL, W = G.W, H = G.H, i, pd;
    var arbreImp = G.xChasse + G.decal;

    uneFois("porte", t, T.porte + 0.18, function () {
      etincelles(G.gateX, SOL - 24 * e, 10, ORC, 80, 0.5);
    });
    uneFois("dragon", t, T.dragon, function () {
      pd = positionDragon(t);
      for (i = 0; i < 14; i++) {
        ajouter(pd.x + (alea() - 0.5) * 70 * pd.e, pd.y + (alea() - 0.5) * 50 * pd.e,
          (alea() - 0.5) * 80 * pd.e, -(20 + alea() * 60) * pd.e, 0.6 + alea() * 0.6,
          (12 + alea() * 16) * pd.e, 1, FUMEE_C[i % 3], -30 * pd.e, 0);
      }
      etincelles(pd.x, pd.y, 16, FEU_C[2], 150, 0.5);
    });
    uneFois("atterri", t, T.atterri, function () {
      poussiere(G.calX + 16 * e, SOL - 76 * e, 7, 0.5, 0);
    });
    uneFois("depart", t, T.depart + 0.06, function () {
      poussiere(G.calX + 100 * e, SOL - 4 * e, 12, 0.9, -70);
    });
    uneFois("arbre", t, T.arbre, function () {
      feuilles(arbreImp - 40 * e, SOL - 250 * e, 38, -1);
      poussiere(arbreImp - 30 * e, SOL - 8 * e, 18, 1.3, -40);
      etincelles(arbreImp - 10 * e, SOL - 100 * e, 20, FEU_C[1], 190, 0.6);
    });
    uneFois("chuteSol", t, T.arbre + T.chute, function () {
      poussiere(G.xLecture, SOL - 6 * e, 18, 1.0, -30);
      etincelles(G.xLecture - 30 * e, SOL - 30 * e, 10, [255, 232, 140], 70, 0.8, 20);
    });
    uneFois("rouleau", t, T.rouleau, function () {
      etincelles(arbreImp - 88 * e, SOL - 158 * e, 12, ORC, 80, 0.5, 40);
      feuilles(arbreImp - 60 * e, SOL - 170 * e, 6, -1);
    });
    uneFois("solRoul", t, T.solRoul, function () {
      poussiere(G.xChasse + 12 * e, SOL - 6 * e, 8, 0.7, -20);
      etincelles(G.xChasse + 12 * e, SOL - 12 * e, 10, ORC, 90, 0.5, 80);
    });
    uneFois("pick", t, T.pick - 0.07, function () {
      etincelles(G.xRoul, SOL - 30 * e, 14, ORC, 120, 0.6, 20);
    });
    uneFois("lecture", t, T.lecture, function () {
      etincelles(G.xLecture, SOL - 82 * e, 18, [255, 226, 150], 100, 0.7, -10);
    });
    uneFois("leve", t, T.leve, function () {
      poussiere(G.xLecture, SOL - 4 * e, 12, 0.7, -20);
    });
    uneFois("bam", t, T.bam, function () {
      if (bamEl) { bamEl.hidden = false; }
      intro.classList.add("intro--bam");
      etincelles(W * 0.5, H * 0.47, 26, [255, 232, 160], 220, 0.7, 40);
    });

    /* émissions continues */
    if (t > T.depart + 0.12 && t < T.arbre + 0.45) {
      etat.pousAcc += dt * 24;
      while (etat.pousAcc >= 1) {
        etat.pousAcc -= 1;
        var cx = chevXApprox(t);
        ajouter(cx + (alea() - 0.6) * 60 * e, SOL - 2 * e,
          -(40 + alea() * 110) * e, -(14 + alea() * 46) * e,
          0.35 + alea() * 0.45, (4 + alea() * 6) * e, 1,
          POUSSIERE_C[Math.floor(alea() * 3)], -8 * e, 0);
      }
    }
    if (t >= T.solRoul && t < T.pick - 0.07) {
      var pr = posRoulade(t);
      etat.lumAcc += dt * 50;
      while (etat.lumAcc >= 1) {
        etat.lumAcc -= 1;
        ajouter(pr.x + (alea() - 0.5) * 26 * e, SOL - 6 * e,
          -(20 + alea() * 70) * e, -(20 + alea() * 70) * e,
          0.3 + alea() * 0.4, (1.4 + alea() * 2.4) * e, 0, ORC, -20 * e, 0);
      }
    }
    if (t >= T.lecture && t < T.zoom) {
      etat.lumAcc += dt * 18;
      while (etat.lumAcc >= 1) {
        etat.lumAcc -= 1;
        ajouter(G.xLecture + (alea() - 0.5) * 108 * e, SOL - 82 * e + (alea() - 0.5) * 60 * e,
          (alea() - 0.5) * 26 * e, -(36 + alea() * 70) * e,
          0.6 + alea() * 0.6, (1.2 + alea() * 2) * e, 0, [255, 226, 150], -24 * e, 0);
      }
    }
  }
  function maj(dt) {
    var t = etat.t;
    if (t > T.depart && t < T.arbre) { etat.phaseGalop += dt * 15.5; }
    else if (t >= T.arbre) { etat.phaseGalop += dt * 21; }
    majParticules(dt);
    jetFeu(dt, t);
    evenements(t, dt);
    majLegende(t);
  }

  /* --- 16. Cycle de vie : focus, inert, sortie, préférences ---------------- */
  var BRUT = [];
  var mqReduit = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function inerterPage() {
    var enfants = document.body.children, i, el;
    for (i = 0; i < enfants.length; i++) {
      el = enfants[i];
      if (el === intro || el.tagName === "SCRIPT" || el.tagName === "STYLE" || el.tagName === "LINK") { continue; }
      BRUT.push({ el: el, inert: el.inert, aria: el.getAttribute("aria-hidden") });
      try { el.inert = true; } catch (e) {}
      el.setAttribute("aria-hidden", "true");
    }
  }
  function libererPage() {
    var i, b;
    for (i = 0; i < BRUT.length; i++) {
      b = BRUT[i];
      try { b.el.inert = b.inert; } catch (e) {}
      if (b.aria === null) { b.el.removeAttribute("aria-hidden"); } else { b.el.setAttribute("aria-hidden", b.aria); }
    }
    BRUT = [];
  }
  function focusContenu() {
    var c = document.getElementById("contenu");
    if (!c) { return; }
    try { c.focus({ preventScroll: true }); } catch (e) { try { c.focus(); } catch (e2) {} }
  }
  function sortir() {
    if (etat.sorti) { return; }
    etat.sorti = true;
    intro.hidden = true;
    intro.classList.remove("intro--sortie");
    html.classList.remove("intro-en-cours");
    window.removeEventListener("resize", surRedim);
    document.removeEventListener("visibilitychange", surVisibilite);
    focusContenu();
    var annonce = document.getElementById("annonce");
    if (annonce) { annonce.textContent = "Introduction terminée. Bienvenue sur le CV d'Emilien DARNE."; }
  }
  function terminer(immediat) {
    if (etat.fini) { return; }
    etat.fini = true;
    try { sessionStorage.setItem("cv-intro-vue", "1"); } catch (e) {}
    try { window.cancelAnimationFrame(etat.raf); } catch (e) {}
    etat.raf = 0;
    libererPage();
    window.removeEventListener("keydown", surTouche, true);
    window.removeEventListener("cv:animations-reduites", surAnim);
    if (mqReduit) {
      if (mqReduit.removeEventListener) { mqReduit.removeEventListener("change", surPref); }
      else if (mqReduit.removeListener) { mqReduit.removeListener(surPref); }
    }
    if (immediat) { sortir(); return; }
    intro.classList.add("intro--sortie");
    window.setTimeout(sortir, 560);
  }
  function surTouche(e) {
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault();
      terminer(false);
    } else if (e.key === "Tab") {
      /* focus piégé sur le bouton « Passer l'intro » */
      e.preventDefault();
      try { btnPasser.focus({ preventScroll: true }); } catch (err) { try { btnPasser.focus(); } catch (err2) {} }
    }
  }
  function surRedim() {
    if (etat.sorti) { return; }
    mesurer();
    if (!etat.fini) { dessiner(etat.t); }
  }
  function surVisibilite() {
    etat.dernier = null;
  }
  function surPref() {
    if (mqReduit && mqReduit.matches && !html.classList.contains("anim-off")) { terminer(true); }
  }
  function surAnim(e) {
    if (e && e.detail) { terminer(true); }
  }
  window.__cvIntroArreter = function (immediat) { terminer(immediat !== false); };
  window.addEventListener("cv:animations-reduites", surAnim);
  function tic(maintenant) {
    if (etat.fini) { return; }
    if (etat.dernier === null) { etat.dernier = maintenant; }
    var dt = (maintenant - etat.dernier) / 1000;
    etat.dernier = maintenant;
    if (!(dt > 0)) { dt = 0; }
    if (dt > 0.05) { dt = 0.05; }
    if (!document.hidden) {
      etat.t = Math.min(etat.t + dt, T.fin);
      maj(dt);
    }
    dessiner(etat.t);
    if (etat.t >= T.fin - 0.0005) { terminer(false); return; }
    etat.raf = window.requestAnimationFrame(tic);
  }

  /* --- 17. Démarrage -------------------------------------------------------- */
  inerterPage();
  mesurer();
  etat.t = 0;
  etat.dernier = null;
  intro.classList.remove("intro--sortie");
  intro.classList.remove("intro--bam");
  if (bamEl) { bamEl.hidden = true; }
  btnPasser.addEventListener("click", function () { terminer(false); });
  window.addEventListener("keydown", surTouche, true);
  window.addEventListener("resize", surRedim);
  document.addEventListener("visibilitychange", surVisibilite);
  if (mqReduit) {
    if (mqReduit.addEventListener) { mqReduit.addEventListener("change", surPref); }
    else if (mqReduit.addListener) { mqReduit.addListener(surPref); }
  }
  if (mqReduit && mqReduit.matches && !html.classList.contains("anim-off")) { terminer(true); return; }

  try { btnPasser.focus({ preventScroll: true }); } catch (e) { try { btnPasser.focus(); } catch (e2) {} }
  majLegende(0);
  dessiner(0);
  etat.raf = window.requestAnimationFrame(tic);
})();
