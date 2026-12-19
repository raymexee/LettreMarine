/* ==============================================================
   effets.js — la magie : étincelles, ciel étoilé, comète, constellation
   --------------------------------------------------------------
   Deux « toiles » (des <canvas>) recouvrent tout l'écran :
     • #ciel  — DERRIÈRE la lettre : étoiles, lucioles, bokeh, comète,
                étoiles filantes, constellation en forme de cœur
     • #magie — DEVANT la lettre  : les gerbes d'étincelles
   Les deux sont effacées puis redessinées ≈ 60 fois par seconde
   (voir la boucle tout en bas, section 9).

   Les fonctions que script.js utilise :
     eclatMagique(x, y)              grande gerbe + flash
     scintillerAutour(element)       petites étincelles autour du sceau
     fontaine(x1, x2, y, duree)      étincelles qui montent de l'enveloppe
     comete()                        la grande étoile filante dorée
     constellationCoeur(x, y, larg)  un cœur dessiné en étoiles
     aura(x, y, largeur, hauteur)    étincelles autour de la feuille
     petiteGerbe(x, y, nombre)       petite gerbe (toucher, cœur)
     pluieDEtoiles(duree)            pluie d'étoiles filantes (le final)
     passerALaNuit()                 le fond devient un ciel de nuit
   ============================================================== */


// ---------- 1. Préparation des deux toiles ----------

const toileCiel = document.getElementById("ciel");
const toileMagie = document.getElementById("magie");
const ciel = toileCiel.getContext("2d");
const magie = toileMagie.getContext("2d");

// « Réduire les animations » activé sur l'appareil → pas d'effets qui bougent
const effetsCalmes = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let largeur = 0;
let hauteur = 0;

// Les toiles doivent avoir la taille de l'écran (×2 sur les écrans nets)
function ajusterTaille() {
  const densite = Math.min(window.devicePixelRatio || 1, 2);
  largeur = window.innerWidth;
  hauteur = window.innerHeight;
  [toileCiel, toileMagie].forEach((toile) => {
    toile.width = largeur * densite;
    toile.height = hauteur * densite;
  });
  ciel.setTransform(densite, 0, 0, densite, 0, 0);
  magie.setTransform(densite, 0, 0, densite, 0, 0);
}

function auHasard(min, max) {
  return min + Math.random() * (max - min);
}

// Ramène un nombre entre 0 et 1
function entre0et1(valeur) {
  return Math.min(1, Math.max(0, valeur));
}


// ---------- 2. Les « halos » : des ronds de lumière dessinés une fois ----------
// On les prépare au début, puis on les recopie (c'est bien plus rapide).

function creerHalo(rouge, vert, bleu, doux) {
  const toile = document.createElement("canvas");
  toile.width = 64;
  toile.height = 64;
  const c = toile.getContext("2d");
  const degrade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (doux) {
    // disque flou (pour le bokeh)
    degrade.addColorStop(0, `rgba(${rouge}, ${vert}, ${bleu}, 1)`);
    degrade.addColorStop(0.6, `rgba(${rouge}, ${vert}, ${bleu}, 0.8)`);
    degrade.addColorStop(1, `rgba(${rouge}, ${vert}, ${bleu}, 0)`);
  } else {
    // point lumineux (centre fort, bord très doux)
    degrade.addColorStop(0, `rgba(${rouge}, ${vert}, ${bleu}, 1)`);
    degrade.addColorStop(0.22, `rgba(${rouge}, ${vert}, ${bleu}, 0.6)`);
    degrade.addColorStop(1, `rgba(${rouge}, ${vert}, ${bleu}, 0)`);
  }
  c.fillStyle = degrade;
  c.fillRect(0, 0, 64, 64);
  return toile;
}

const HALOS = {
  or: creerHalo(255, 204, 118),
  rose: creerHalo(255, 150, 178),
  blanc: creerHalo(255, 249, 238),
  discoRose: creerHalo(255, 170, 200, true),
  discoOr: creerHalo(255, 214, 150, true),
};

// Dessine un halo centré en (x, y), de diamètre « taille »
function dessinerHalo(c, halo, x, y, taille, opacite) {
  if (opacite <= 0.003) return;
  c.globalAlpha = Math.min(1, opacite);
  c.drawImage(halo, x - taille / 2, y - taille / 2, taille, taille);
  c.globalAlpha = 1;
}

// Dessine une étoile à 4 branches ✦
function dessinerEtoile(c, x, y, rayon, rotation) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.beginPath();
  c.moveTo(0, -rayon);
  c.quadraticCurveTo(0, 0, rayon, 0);
  c.quadraticCurveTo(0, 0, 0, rayon);
  c.quadraticCurveTo(0, 0, -rayon, 0);
  c.quadraticCurveTo(0, 0, 0, -rayon);
  c.fill();
  c.restore();
}


// ---------- 3. Le jour et la nuit ----------

let nuit = 0;        // 0 = jour, 1 = nuit complète (change en douceur)
let nuitVisee = 0;

function passerALaNuit() {
  nuitVisee = 1;
  document.body.classList.add("la-nuit");
  // la barre du navigateur sur téléphone prend la couleur de la nuit
  document.querySelector('meta[name="theme-color"]').setAttribute("content", "#1C1430");
  if (effetsCalmes) {
    nuit = 1;
    dessinerCiel(0, 0); // une seule image, immobile
  }
}


// ---------- 4. Ce qui vit dans le ciel (toile de derrière) ----------

// 4a. Les étoiles fixes, qui scintillent
let etoiles = [];
function creerEtoiles() {
  etoiles = [];
  const nombre = Math.round((largeur * hauteur) / 6000);
  for (let i = 0; i < nombre; i++) {
    etoiles.push({
      x: Math.random() * largeur,
      y: Math.random() * hauteur * 0.85,
      rayon: auHasard(0.4, 1.6),
      vitesse: auHasard(0.6, 2.4),
      phase: Math.random() * 6.3,
    });
  }
}

// 4b. Les lucioles : blanches le jour, dorées la nuit
let lucioles = [];
function creerLucioles() {
  lucioles = [];
  const nombre = Math.round(Math.min(46, Math.max(18, (largeur * hauteur) / 20000)));
  for (let i = 0; i < nombre; i++) {
    lucioles.push({
      x: Math.random() * largeur,
      y: Math.random() * hauteur,
      montee: auHasard(6, 20),          // vitesse vers le haut (pixels/seconde)
      amplitude: auHasard(10, 34),      // largeur du balancement
      frequence: auHasard(0.15, 0.5),
      phase: Math.random() * 6.3,
      taille: auHasard(8, 20),
    });
  }
}

// 4c. Le bokeh : de grands ronds flous, comme sur une photo de nuit
let bokeh = [];
function creerBokeh() {
  bokeh = [];
  for (let i = 0; i < 7; i++) {
    bokeh.push({
      x: Math.random() * largeur,
      y: Math.random() * hauteur,
      vx: auHasard(-8, 8),
      vy: auHasard(-6, 2),
      taille: auHasard(60, 170),
      rose: Math.random() < 0.5,
      phase: Math.random() * 6.3,
    });
  }
}

// 4d. Étoiles filantes, comète, poussière dorée, pluie finale
let filantes = [];
let attenteFilante = 2.5;
let cometes = [];
let poussieres = [];
let pluie = 0;          // secondes de « pluie d'étoiles » restantes

function comete() {
  if (effetsCalmes) return;
  cometes.push({
    depart: { x: largeur * 1.1, y: hauteur * 0.02 },
    controle: { x: largeur * 0.55, y: hauteur * -0.04 },
    arrivee: { x: largeur * -0.15, y: hauteur * 0.5 },
    age: 0,
    duree: 2.1,
    trace: [],
  });
}

function pluieDEtoiles(duree) {
  if (effetsCalmes) return;
  pluie = duree;
  attenteFilante = 0;
}

function lancerFilante(grande) {
  filantes.push({
    x: auHasard(largeur * 0.2, largeur * 1.15),
    y: auHasard(-hauteur * 0.05, hauteur * 0.35),
    vx: -auHasard(520, 900),
    vy: auHasard(200, 360),
    age: 0,
    duree: auHasard(0.6, 1.1),
    epaisseur: grande ? auHasard(1.6, 2.6) : 1.5,
  });
}


// ---------- 5. La constellation en forme de cœur ----------

let constellation = null;

// Un point de la courbe « cœur » (formule classique), t entre 0 et 2π
function pointCoeur(t) {
  return {
    x: 16 * Math.pow(Math.sin(t), 3),
    y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
  };
}

// Dessine un cœur en étoiles autour de (x, y), puis les étoiles
// plongent vers le centre. Renvoie une « promesse » : script.js
// peut attendre (await) que ce soit fini.
function constellationCoeur(x, y, largeurCoeur) {
  return new Promise((quandCestFini) => {
    if (effetsCalmes) {
      quandCestFini();
      return;
    }
    // Le cœur se dessine des deux côtés à la fois, de la pointe vers le haut
    const ETAGES = 9;
    const etages = [];
    for (let k = 0; k <= ETAGES; k++) {
      const cotes = [Math.PI - (k * Math.PI) / ETAGES, Math.PI + (k * Math.PI) / ETAGES];
      const points = cotes.map((t) => {
        const p = pointCoeur(t);
        // un petit décalage au hasard : les vraies constellations ne sont pas parfaites
        if (k > 0 && k < ETAGES) {
          p.x += auHasard(-0.45, 0.45);
          p.y += auHasard(-0.45, 0.45);
        }
        p.taille = auHasard(0.8, 1.3);
        return p;
      });
      etages.push(points);
    }
    constellation = {
      x: x,
      y: y,
      echelle: largeurCoeur / 32, // la formule fait 32 unités de large
      etages: etages,
      age: 0,
      termine: false,
      quandCestFini: quandCestFini,
    };
  });
}

// Le déroulé de la constellation (en secondes)
const PAS_ETOILE = 0.14;   // une nouvelle paire d'étoiles toutes les 0,14 s
const DEBUT_ECLAT = 1.45;  // le cœur complet s'illumine…
const DEBUT_PLONGEE = 2.3; // …puis les étoiles plongent vers la lettre
const FIN_PLONGEE = 2.95;

function dessinerConstellation(dt) {
  const c = constellation;
  c.age += dt;
  const a = c.age;

  // position à l'écran d'un point du cœur (la lettre est un peu au-dessus du milieu du cœur)
  const versEcran = (p) => ({ x: c.x + p.x * c.echelle, y: c.y + (p.y - 1) * c.echelle });

  // l'illumination : une seule montée douce de lumière, puis retour
  const illumination = 1 + 0.9 * Math.sin(Math.PI * entre0et1((a - DEBUT_ECLAT) / 0.85));

  // la plongée : 0 → 1, lente au début puis de plus en plus rapide
  const q = entre0et1((a - DEBUT_PLONGEE) / (FIN_PLONGEE - DEBUT_PLONGEE));
  const plongee = q * q * q;
  const opaciteTraits = 1 - entre0et1((a - DEBUT_PLONGEE) / 0.3);

  // Position actuelle de chaque étoile (elle glisse vers le centre pendant la plongée)
  const positions = c.etages.map((points) =>
    points.map((p) => {
      const e = versEcran(p);
      return { x: e.x + (c.x - e.x) * plongee, y: e.y + (c.y - e.y) * plongee, taille: p.taille };
    })
  );

  // 1) Les traits entre les étoiles
  if (opaciteTraits > 0) {
    ciel.lineCap = "round";
    for (let k = 1; k < positions.length; k++) {
      const avancee = entre0et1((a - (k - 1) * PAS_ETOILE) / PAS_ETOILE);
      if (avancee <= 0) continue;
      for (let cote = 0; cote < 2; cote++) {
        const de = positions[k - 1][cote];
        const vers = positions[k][cote];
        const finX = de.x + (vers.x - de.x) * avancee;
        const finY = de.y + (vers.y - de.y) * avancee;
        // un trait large et pâle (la lueur), puis un trait fin et vif
        ciel.strokeStyle = `rgba(255, 205, 140, ${0.16 * opaciteTraits * illumination})`;
        ciel.lineWidth = 6;
        ciel.beginPath();
        ciel.moveTo(de.x, de.y);
        ciel.lineTo(finX, finY);
        ciel.stroke();
        ciel.strokeStyle = `rgba(255, 236, 200, ${0.75 * opaciteTraits})`;
        ciel.lineWidth = 1.2;
        ciel.beginPath();
        ciel.moveTo(de.x, de.y);
        ciel.lineTo(finX, finY);
        ciel.stroke();
      }
    }
  }

  // 2) Les étoiles
  positions.forEach((points, k) => {
    const apparition = a - k * PAS_ETOILE;
    if (apparition < 0) return;
    const eclosion = 1 + 1.6 * Math.exp(-apparition * 9); // grosse en apparaissant, puis normale
    const reduction = 1 - plongee * 0.6;
    points.forEach((p) => {
      const t = p.taille * eclosion * reduction;
      dessinerHalo(ciel, HALOS.or, p.x, p.y, 34 * t * illumination, 0.85);
      dessinerHalo(ciel, HALOS.blanc, p.x, p.y, 12 * t, 1);
      ciel.fillStyle = "#FFFFFF";
      dessinerEtoile(ciel, p.x, p.y, 6.5 * t, apparition * 0.8);
    });
  });

  // 3) Fin : les étoiles ont rejoint la lettre → grand éclat
  if (a >= FIN_PLONGEE && !c.termine) {
    c.termine = true;
    eclatMagique(c.x, c.y);
    c.quandCestFini();
    constellation = null;
  }
}


// ---------- 6. Dessiner le ciel (toile de derrière) ----------

function dessinerCiel(temps, dt) {
  ciel.clearRect(0, 0, largeur, hauteur);

  // Bokeh (très léger)
  bokeh.forEach((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -b.taille) b.x = largeur + b.taille;
    if (b.x > largeur + b.taille) b.x = -b.taille;
    if (b.y < -b.taille) b.y = hauteur + b.taille;
    if (b.y > hauteur + b.taille) b.y = -b.taille;
    const respire = 0.75 + 0.25 * Math.sin(temps * 0.4 + b.phase);
    dessinerHalo(ciel, b.rose ? HALOS.discoRose : HALOS.discoOr, b.x, b.y, b.taille,
      (0.05 + 0.07 * nuit) * respire);
  });

  // Étoiles
  if (nuit > 0.01) {
    ciel.fillStyle = "#FFF6EC";
    etoiles.forEach((e) => {
      const scintille = 0.5 + 0.5 * Math.sin(temps * e.vitesse + e.phase);
      const fonduEnBas = 1 - e.y / (hauteur * 0.92);
      ciel.globalAlpha = nuit * fonduEnBas * (0.25 + 0.75 * scintille);
      ciel.beginPath();
      ciel.arc(e.x, e.y, e.rayon, 0, Math.PI * 2);
      ciel.fill();
      if (e.rayon > 1.3) {
        dessinerHalo(ciel, HALOS.blanc, e.x, e.y, 12, nuit * fonduEnBas * scintille * 0.55);
      }
    });
    ciel.globalAlpha = 1;
  }

  // Lucioles
  lucioles.forEach((l) => {
    l.y -= l.montee * dt;
    if (l.y < -30) {
      l.y = hauteur + 30;
      l.x = Math.random() * largeur;
    }
    const x = l.x + Math.sin(temps * l.frequence + l.phase) * l.amplitude;
    const scintille = 0.55 + 0.45 * Math.sin(temps * 1.7 + l.phase * 3);
    const taille = l.taille * (1 + nuit * 0.5);
    dessinerHalo(ciel, HALOS.blanc, x, l.y, taille, scintille * 0.55 * (1 - nuit));
    dessinerHalo(ciel, HALOS.or, x, l.y, taille, scintille * 0.9 * nuit);
  });

  // Étoiles filantes : de temps en temps la nuit, en rafale pendant la « pluie »
  if (nuit > 0.85) {
    attenteFilante -= dt;
    if (attenteFilante <= 0) {
      lancerFilante(pluie > 0);
      attenteFilante = pluie > 0 ? auHasard(0.05, 0.18) : auHasard(3.5, 8);
    }
  }
  if (pluie > 0) {
    pluie -= dt;
    // de la poussière dorée qui tombe doucement du ciel
    if (Math.random() < dt * 22) {
      poussieres.push({ x: Math.random() * largeur, y: -10, vx: auHasard(-10, 10), vy: auHasard(25, 60),
        age: 0, duree: auHasard(4, 7), taille: auHasard(6, 14), phase: Math.random() * 6 });
    }
  }
  filantes = filantes.filter((f) => f.age < f.duree);
  filantes.forEach((f) => {
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const eclat = Math.sin((Math.PI * f.age) / f.duree); // s'allume puis s'éteint
    const queueX = f.x - f.vx * 0.17;
    const queueY = f.y - f.vy * 0.17;
    const degrade = ciel.createLinearGradient(f.x, f.y, queueX, queueY);
    degrade.addColorStop(0, `rgba(255, 246, 228, ${eclat})`);
    degrade.addColorStop(1, "rgba(255, 200, 160, 0)");
    ciel.strokeStyle = degrade;
    ciel.lineWidth = f.epaisseur;
    ciel.lineCap = "round";
    ciel.beginPath();
    ciel.moveTo(f.x, f.y);
    ciel.lineTo(queueX, queueY);
    ciel.stroke();
    dessinerHalo(ciel, HALOS.blanc, f.x, f.y, 16, eclat);
  });

  // La grande comète dorée
  cometes = cometes.filter((co) => co.age < co.duree + 0.8);
  cometes.forEach((co) => {
    co.age += dt;
    const p = entre0et1(co.age / co.duree);
    const t = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // douce au début et à la fin
    // position sur une courbe (courbe de Bézier : départ → contrôle → arrivée)
    const u = 1 - t;
    const x = u * u * co.depart.x + 2 * u * t * co.controle.x + t * t * co.arrivee.x;
    const y = u * u * co.depart.y + 2 * u * t * co.controle.y + t * t * co.arrivee.y;
    if (p < 1) {
      co.trace.unshift({ x: x, y: y });
      // elle sème de la poussière dorée
      for (let i = 0; i < 2; i++) {
        poussieres.push({ x: x, y: y, vx: auHasard(-25, 25), vy: auHasard(-10, 40),
          age: 0, duree: auHasard(0.8, 1.8), taille: auHasard(5, 12), phase: Math.random() * 6 });
      }
    }
    if (co.trace.length > 34 || (p >= 1 && co.trace.length > 0)) co.trace.pop();

    // la queue : des segments de plus en plus fins et transparents
    for (let i = 1; i < co.trace.length; i++) {
      const f = 1 - i / co.trace.length;
      ciel.strokeStyle = `rgba(255, ${Math.round(200 + 40 * f)}, ${Math.round(140 + 80 * f)}, ${f * 0.9})`;
      ciel.lineWidth = 7 * f + 0.5;
      ciel.lineCap = "round";
      ciel.beginPath();
      ciel.moveTo(co.trace[i - 1].x, co.trace[i - 1].y);
      ciel.lineTo(co.trace[i].x, co.trace[i].y);
      ciel.stroke();
    }
    // la tête
    if (p < 1) {
      dessinerHalo(ciel, HALOS.or, x, y, 90, 0.9);
      dessinerHalo(ciel, HALOS.blanc, x, y, 34, 1);
      ciel.fillStyle = "#FFFFFF";
      dessinerEtoile(ciel, x, y, 16, co.age * 3);
    }
  });

  // Poussière dorée (de la comète et de la pluie finale)
  poussieres = poussieres.filter((d) => d.age < d.duree);
  poussieres.forEach((d) => {
    d.age += dt;
    d.x += (d.vx + Math.sin(temps * 2 + d.phase) * 8) * dt;
    d.y += d.vy * dt;
    const vie = d.age / d.duree;
    const scintille = 0.6 + 0.4 * Math.sin(d.age * 9 + d.phase);
    dessinerHalo(ciel, HALOS.or, d.x, d.y, d.taille * scintille, (1 - vie) * Math.min(1, d.age * 5));
  });

  // Le cœur en étoiles
  if (constellation) dessinerConstellation(dt);
}


// ---------- 7. Les étincelles (toile de devant) ----------

let particules = [];  // les étincelles ✦ et les points lumineux
let anneaux = [];     // les ondes de choc et les flashs
let sources = [];     // les « fontaines » qui produisent des étincelles

const COULEURS_MAGIE = [
  { halo: "or", coeur: "#FFF3D6" },
  { halo: "or", coeur: "#FFE2A0" },
  { halo: "rose", coeur: "#FFE4EA" },
  { halo: "blanc", coeur: "#FFFFFF" },
];

// Ajoute UNE étincelle
function ajouterParticule(x, y, vx, vy, reglages) {
  particules.push({
    x: x,
    y: y,
    vx: vx,
    vy: vy,
    age: 0,
    duree: auHasard(reglages.dureeMin, reglages.dureeMax),
    taille: auHasard(2, 5) * reglages.taille,
    rotation: Math.random() * Math.PI,
    tourne: auHasard(-3, 3),
    gravite: reglages.gravite,
    couleur: COULEURS_MAGIE[Math.floor(Math.random() * COULEURS_MAGIE.length)],
    etoile: Math.random() < reglages.partEtoiles, // ✦ ou simple point
  });
}

// Une gerbe : des étincelles qui partent dans toutes les directions
function gerbe(x, y, nombre, force, reglages) {
  for (let i = 0; i < nombre; i++) {
    const angle = Math.random() * Math.PI * 2;
    const vitesse = force * auHasard(0.3, 1);
    ajouterParticule(x, y, Math.cos(angle) * vitesse, Math.sin(angle) * vitesse - force * 0.2, reglages);
  }
}

// Grande gerbe + ondes de choc + flash sur tout l'écran
function eclatMagique(x, y) {
  if (effetsCalmes) return;
  anneaux.push({ x: x, y: y, age: 0, duree: 0.8, rayon: 170, type: "onde" });
  anneaux.push({ x: x, y: y, age: 0, duree: 1.1, rayon: 300, type: "onde", fine: true });
  anneaux.push({ x: x, y: y, age: 0, duree: 0.5, rayon: 180, type: "flash" });
  anneaux.push({ x: x, y: y, age: 0, duree: 0.9, rayon: Math.max(largeur, hauteur) * 1.6, type: "flash", force: 0.45 });
  gerbe(x, y, 70, 600, { dureeMin: 0.8, dureeMax: 1.8, taille: 1.7, gravite: 260, partEtoiles: 0.6 });
  // une deuxième vague, plus lente, qui flotte vers le haut
  gerbe(x, y, 26, 220, { dureeMin: 1.4, dureeMax: 2.4, taille: 1.1, gravite: -40, partEtoiles: 0.4 });
}

// Petite gerbe (toucher l'écran, le cœur de la signature)
function petiteGerbe(x, y, nombre) {
  if (effetsCalmes) return;
  gerbe(x, y, nombre || 12, 170, { dureeMin: 0.5, dureeMax: 1, taille: 0.9, gravite: 120, partEtoiles: 0.7 });
}

// Petites étincelles qui apparaissent autour d'un élément (le sceau),
// jusqu'à ce qu'on appelle la fonction renvoyée, qui les arrête.
function scintillerAutour(element) {
  if (effetsCalmes) return () => {};
  const minuteur = setInterval(() => {
    const r = element.getBoundingClientRect();
    const angle = Math.random() * Math.PI * 2;
    const distance = r.width * auHasard(0.5, 0.95);
    ajouterParticule(
      r.left + r.width / 2 + Math.cos(angle) * distance,
      r.top + r.height / 2 + Math.sin(angle) * distance,
      0, -auHasard(8, 26),
      { dureeMin: 0.8, dureeMax: 1.4, taille: 0.75, gravite: -6, partEtoiles: 0.9 }
    );
  }, 240);
  return () => clearInterval(minuteur);
}

// Étincelles qui s'élèvent depuis l'ouverture de l'enveloppe
function fontaine(x1, x2, y, duree) {
  if (effetsCalmes) return;
  sources.push({ x1: x1, x2: x2, y: y, reste: duree, reserve: 0 });
}

// Étincelles tout autour de la feuille dépliée
function aura(x, y, l, h) {
  if (effetsCalmes) return;
  const reglages = { dureeMin: 1.2, dureeMax: 2.6, taille: 1.05, gravite: -18, partEtoiles: 0.65 };
  for (let i = 0; i < 54; i++) {
    // un point au hasard sur le bord de la feuille
    const p = Math.random() * 2 * (l + h);
    let px, py, nx, ny;
    if (p < l) { px = x + p; py = y; nx = 0; ny = -1; }
    else if (p < l + h) { px = x + l; py = y + (p - l); nx = 1; ny = 0; }
    else if (p < 2 * l + h) { px = x + (p - l - h); py = y + h; nx = 0; ny = 1; }
    else { px = x; py = y + (p - 2 * l - h); nx = -1; ny = 0; }
    const vitesse = auHasard(15, 70);
    ajouterParticule(px, py, nx * vitesse, ny * vitesse, reglages);
  }
}

function dessinerMagie(dt) {
  magie.clearRect(0, 0, largeur, hauteur);

  // Les fontaines produisent environ 45 étincelles par seconde
  sources.forEach((s) => {
    s.reste -= dt;
    s.reserve += dt * 45;
    while (s.reserve >= 1) {
      s.reserve -= 1;
      ajouterParticule(auHasard(s.x1, s.x2), s.y, auHasard(-20, 20), -auHasard(50, 150),
        { dureeMin: 0.9, dureeMax: 1.8, taille: 0.9, gravite: -25, partEtoiles: 0.5 });
    }
  });
  sources = sources.filter((s) => s.reste > 0);

  // Ondes de choc et flashs
  anneaux = anneaux.filter((a) => a.age < a.duree);
  anneaux.forEach((a) => {
    a.age += dt;
    const p = Math.min(a.age / a.duree, 1);
    const ouverture = 1 - Math.pow(1 - p, 3); // démarre vite, ralentit
    if (a.type === "flash") {
      dessinerHalo(magie, HALOS.blanc, a.x, a.y, a.rayon * (0.6 + ouverture),
        Math.pow(1 - p, 2) * (a.force || 1));
    } else {
      magie.strokeStyle = `rgba(255, 232, 186, ${(1 - p) * (a.fine ? 0.5 : 0.9)})`;
      magie.lineWidth = (a.fine ? 1.5 : 3.5) * (1 - p) + 0.5;
      magie.beginPath();
      magie.arc(a.x, a.y, a.rayon * ouverture, 0, Math.PI * 2);
      magie.stroke();
    }
  });

  // Étincelles
  particules = particules.filter((p) => p.age < p.duree);
  particules.forEach((p) => {
    p.age += dt;
    const frein = Math.pow(0.15, dt); // l'air les ralentit
    p.vx *= frein;
    p.vy = p.vy * frein + p.gravite * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.tourne * dt;

    const vie = p.age / p.duree;
    const opacite = Math.min(1, p.age * 12) * (1 - vie * vie); // apparaît vite, s'éteint doucement
    const scintille = 0.75 + 0.25 * Math.sin(p.age * 22 + p.rotation * 5);
    const taille = p.taille * scintille;

    dessinerHalo(magie, HALOS[p.couleur.halo], p.x, p.y, taille * 5, opacite * 0.7);
    magie.globalAlpha = opacite;
    magie.fillStyle = p.couleur.coeur;
    if (p.etoile) {
      dessinerEtoile(magie, p.x, p.y, taille * 1.6, p.rotation);
    } else {
      magie.beginPath();
      magie.arc(p.x, p.y, taille * 0.35, 0, Math.PI * 2);
      magie.fill();
    }
    magie.globalAlpha = 1;
  });
}


// ---------- 8. Toucher l'écran = une petite gerbe ----------

document.addEventListener("click", (evenement) => {
  if (evenement.target.closest("button")) return; // pas sur les boutons
  petiteGerbe(evenement.clientX, evenement.clientY, 10);
});


// ---------- 9. Démarrage et boucle d'animation ----------

ajusterTaille();
creerEtoiles();
creerLucioles();
creerBokeh();

window.addEventListener("resize", () => {
  ajusterTaille();
  creerEtoiles();
  if (effetsCalmes) dessinerCiel(0, 0);
});

let instantPrecedent = performance.now();

function boucle(maintenant) {
  // dt = temps écoulé depuis l'image précédente, en secondes
  const dt = Math.min((maintenant - instantPrecedent) / 1000, 0.05);
  instantPrecedent = maintenant;

  nuit += (nuitVisee - nuit) * Math.min(1, dt * 0.8);

  dessinerCiel(maintenant / 1000, dt);
  dessinerMagie(dt);
  requestAnimationFrame(boucle); // « redessine-moi à la prochaine image »
}

if (effetsCalmes) {
  dessinerCiel(0, 0);
} else {
  requestAnimationFrame(boucle);
}
