/* ==============================================================
   effets.js — la magie : étincelles, lumières, ciel étoilé
   --------------------------------------------------------------
   Deux « toiles » (des <canvas>) recouvrent tout l'écran :
     • #ciel  — derrière la lettre : étoiles, lucioles, étoiles filantes
     • #magie — devant la lettre  : les gerbes d'étincelles
   On redessine les deux environ 60 fois par seconde (section 7).

   Les fonctions que script.js utilise :
     eclatMagique(x, y)          grande gerbe quand le sceau se brise
     fontaine(x1, x2, y, duree)  étincelles qui montent de l'enveloppe
     aura(x, y, largeur, haut.)  étincelles autour de la feuille dépliée
     petiteGerbe(x, y, nombre)   petite gerbe (toucher l'écran, le cœur)
     passerALaNuit()             le fond devient un ciel étoilé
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


// ---------- 2. Les « halos » : des petits ronds de lumière tout prêts ----------
// On les dessine une seule fois, puis on les recopie (c'est bien plus rapide).

function creerHalo(rouge, vert, bleu) {
  const toile = document.createElement("canvas");
  toile.width = 64;
  toile.height = 64;
  const c = toile.getContext("2d");
  const degrade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  degrade.addColorStop(0, `rgba(${rouge}, ${vert}, ${bleu}, 1)`);
  degrade.addColorStop(0.22, `rgba(${rouge}, ${vert}, ${bleu}, 0.6)`);
  degrade.addColorStop(1, `rgba(${rouge}, ${vert}, ${bleu}, 0)`);
  c.fillStyle = degrade;
  c.fillRect(0, 0, 64, 64);
  return toile;
}

const HALOS = {
  or: creerHalo(255, 204, 118),
  rose: creerHalo(255, 150, 178),
  blanc: creerHalo(255, 249, 238),
};

// Dessine un halo centré en (x, y), de diamètre « taille »
function dessinerHalo(c, halo, x, y, taille, opacite) {
  c.globalAlpha = opacite;
  c.drawImage(halo, x - taille / 2, y - taille / 2, taille, taille);
  c.globalAlpha = 1;
}

// Dessine une étoile à 4 branches ✦ (la forme des étincelles)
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

function auHasard(min, max) {
  return min + Math.random() * (max - min);
}


// ---------- 3. Le ciel : jour → nuit ----------

let nuit = 0;        // 0 = jour, 1 = nuit complète (change en douceur)
let nuitVisee = 0;

function passerALaNuit() {
  nuitVisee = 1;
  document.body.classList.add("la-nuit");
  // la barre du navigateur sur téléphone prend aussi la couleur de la nuit
  document.querySelector('meta[name="theme-color"]').setAttribute("content", "#1C1430");
  if (effetsCalmes) {
    nuit = 1;
    dessinerCiel(0, 0); // une seule image, immobile
  }
}

// Les étoiles fixes, qui scintillent
let etoiles = [];
function creerEtoiles() {
  etoiles = [];
  const nombre = Math.round((largeur * hauteur) / 6500);
  for (let i = 0; i < nombre; i++) {
    etoiles.push({
      x: Math.random() * largeur,
      y: Math.random() * hauteur * 0.8,
      rayon: auHasard(0.4, 1.5),
      vitesse: auHasard(0.6, 2.4),
      phase: Math.random() * 6.3,
    });
  }
}

// Les lucioles : de jour, de petites lumières blanches ;
// la nuit, elles deviennent dorées
let lucioles = [];
function creerLucioles() {
  lucioles = [];
  const nombre = Math.round(Math.min(42, Math.max(16, (largeur * hauteur) / 22000)));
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

// Les étoiles filantes (seulement la nuit)
let filantes = [];
let attenteFilante = 2.5;

function dessinerCiel(temps, dt) {
  ciel.clearRect(0, 0, largeur, hauteur);

  // Étoiles
  if (nuit > 0.01) {
    ciel.fillStyle = "#FFF6EC";
    etoiles.forEach((e) => {
      const scintille = 0.5 + 0.5 * Math.sin(temps * e.vitesse + e.phase);
      const fonduEnBas = 1 - e.y / (hauteur * 0.85);
      ciel.globalAlpha = nuit * fonduEnBas * (0.25 + 0.75 * scintille);
      ciel.beginPath();
      ciel.arc(e.x, e.y, e.rayon, 0, Math.PI * 2);
      ciel.fill();
      if (e.rayon > 1.3) {
        dessinerHalo(ciel, HALOS.blanc, e.x, e.y, 10, nuit * fonduEnBas * scintille * 0.5);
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

  // Étoiles filantes
  if (nuit > 0.85) {
    attenteFilante -= dt;
    if (attenteFilante <= 0) {
      filantes.push({
        x: auHasard(largeur * 0.35, largeur * 1.05),
        y: auHasard(0, hauteur * 0.3),
        vx: -auHasard(520, 820),
        vy: auHasard(180, 320),
        age: 0,
        duree: auHasard(0.7, 1.1),
      });
      attenteFilante = auHasard(3.5, 8);
    }
  }
  filantes = filantes.filter((f) => f.age < f.duree);
  filantes.forEach((f) => {
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const eclat = Math.sin((Math.PI * f.age) / f.duree); // monte puis descend
    const queueX = f.x - f.vx * 0.16;
    const queueY = f.y - f.vy * 0.16;
    const degrade = ciel.createLinearGradient(f.x, f.y, queueX, queueY);
    degrade.addColorStop(0, `rgba(255, 246, 228, ${eclat})`);
    degrade.addColorStop(1, "rgba(255, 210, 160, 0)");
    ciel.strokeStyle = degrade;
    ciel.lineWidth = 1.6;
    ciel.lineCap = "round";
    ciel.beginPath();
    ciel.moveTo(f.x, f.y);
    ciel.lineTo(queueX, queueY);
    ciel.stroke();
    dessinerHalo(ciel, HALOS.blanc, f.x, f.y, 14, eclat);
  });
}


// ---------- 4. Les étincelles (devant la lettre) ----------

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

// Grande gerbe + onde de choc (quand le sceau se brise)
function eclatMagique(x, y) {
  if (effetsCalmes) return;
  anneaux.push({ x: x, y: y, age: 0, duree: 0.75, rayon: 150, flash: false });
  anneaux.push({ x: x, y: y, age: 0, duree: 0.5, rayon: 170, flash: true });
  gerbe(x, y, 70, 600, { dureeMin: 0.8, dureeMax: 1.8, taille: 1.7, gravite: 260, partEtoiles: 0.6 });
  // une deuxième vague, plus lente, qui flotte vers le haut
  gerbe(x, y, 26, 220, { dureeMin: 1.4, dureeMax: 2.4, taille: 1.1, gravite: -40, partEtoiles: 0.4 });
}

// Petite gerbe (toucher l'écran, le cœur de la signature)
function petiteGerbe(x, y, nombre) {
  if (effetsCalmes) return;
  gerbe(x, y, nombre || 12, 170, { dureeMin: 0.5, dureeMax: 1, taille: 0.9, gravite: 120, partEtoiles: 0.7 });
}

// Étincelles qui s'élèvent doucement depuis l'ouverture de l'enveloppe
function fontaine(x1, x2, y, duree) {
  if (effetsCalmes) return;
  sources.push({ x1: x1, x2: x2, y: y, reste: duree, reserve: 0 });
}

// Étincelles tout autour de la feuille dépliée
function aura(x, y, l, h) {
  if (effetsCalmes) return;
  const reglages = { dureeMin: 1.2, dureeMax: 2.4, taille: 1, gravite: -18, partEtoiles: 0.65 };
  for (let i = 0; i < 40; i++) {
    // un point au hasard sur le bord de la feuille
    const p = Math.random() * 2 * (l + h);
    let px, py, nx, ny;
    if (p < l) { px = x + p; py = y; nx = 0; ny = -1; }
    else if (p < l + h) { px = x + l; py = y + (p - l); nx = 1; ny = 0; }
    else if (p < 2 * l + h) { px = x + (p - l - h); py = y + h; nx = 0; ny = 1; }
    else { px = x; py = y + (p - 2 * l - h); nx = -1; ny = 0; }
    const vitesse = auHasard(15, 60);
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
    if (a.flash) {
      dessinerHalo(magie, HALOS.blanc, a.x, a.y, a.rayon * (0.6 + ouverture), Math.pow(1 - p, 2));
    } else {
      magie.strokeStyle = `rgba(255, 232, 186, ${(1 - p) * 0.9})`;
      magie.lineWidth = 3.5 * (1 - p) + 0.5;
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


// ---------- 5. Toucher l'écran = une petite gerbe ----------

document.addEventListener("click", (evenement) => {
  if (evenement.target.closest("button")) return; // pas sur les boutons
  petiteGerbe(evenement.clientX, evenement.clientY, 10);
});


// ---------- 6. Démarrage ----------

ajusterTaille();
creerEtoiles();
creerLucioles();

window.addEventListener("resize", () => {
  ajusterTaille();
  creerEtoiles();
  if (effetsCalmes) dessinerCiel(0, 0);
});


// ---------- 7. La boucle d'animation (≈ 60 fois par seconde) ----------

let instantPrecedent = performance.now();

function boucle(maintenant) {
  // dt = temps écoulé depuis l'image précédente, en secondes
  const dt = Math.min((maintenant - instantPrecedent) / 1000, 0.05);
  instantPrecedent = maintenant;

  nuit += (nuitVisee - nuit) * Math.min(1, dt * 0.8);

  dessinerCiel(maintenant / 1000, dt);
  dessinerMagie(dt);
  requestAnimationFrame(boucle);
}

if (effetsCalmes) {
  dessinerCiel(0, 0);
} else {
  requestAnimationFrame(boucle);
}
