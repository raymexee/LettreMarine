/* ==============================================================
   script.js — l'animation de la lettre
   Normalement, tu n'as pas besoin de toucher à ce fichier :
   le texte se change dans lettre.js.
   ============================================================== */


// ---------- 1. On récupère les éléments de la page ----------

const scene = document.getElementById("scene");
const sceau = document.getElementById("sceau");
const indice = document.getElementById("indice");
const texte = document.getElementById("texte");
const zoneSalutation = document.getElementById("salutation");
const zoneParagraphes = document.getElementById("paragraphes");
const zoneSignature = document.getElementById("signature");
const boutonRefermer = document.getElementById("refermer");
const enveloppe = document.querySelector(".enveloppe");
const feuille = document.querySelector(".feuille");
const coeur = document.getElementById("coeur");

// Si quelqu'un a activé « réduire les animations » sur son appareil,
// on respecte ce choix : tout s'affiche presque d'un coup.
const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Petite fonction pour « attendre » un certain temps (en millisecondes)
function attendre(ms) {
  return new Promise((suite) => setTimeout(suite, mouvementReduit ? 0 : ms));
}

// Le centre d'un élément à l'écran (pour savoir où lancer les étincelles)
function centreDe(element) {
  const r = element.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}


// ---------- 2. On place le texte de lettre.js dans la page ----------

// Si lettre.js contient une erreur, TEXTE n'existe pas : on le signale
// clairement au lieu d'avoir un sceau qui ne fait rien.
if (typeof TEXTE === "undefined") {
  indice.textContent = "Erreur dans lettre.js (un accent grave ` en trop ?)";
  throw new Error("lettre.js n'a pas pu être lu.");
}

document.getElementById("nom").textContent = DESTINATAIRE;
zoneSalutation.textContent = SALUTATION;
zoneSignature.textContent = SIGNATURE;

// Une ligne vide sépare deux paragraphes
const paragraphes = TEXTE.trim().split(/\n\s*\n/);

paragraphes.forEach((contenu) => {
  const p = document.createElement("p");
  decouperEnMots(p, contenu);
  zoneParagraphes.appendChild(p);
});

// Met chaque mot dans sa propre petite boîte (<span>),
// pour pouvoir les faire apparaître l'un après l'autre.
function decouperEnMots(p, contenu) {
  let numero = 0;
  const lignes = contenu.split("\n");

  lignes.forEach((ligne, n) => {
    if (n > 0) p.appendChild(document.createElement("br"));

    // Typographie française :
    // - apostrophe droite ' remplacée par la jolie apostrophe ’
    // - espace insécable avant ? ! : ; » et après « (sinon un « ? »
    //   pourrait se retrouver tout seul en début de ligne)
    ligne = ligne
      .trim()
      .replace(/'/g, "’")
      .replace(/ ([?!:;»])/g, "\u00A0$1")
      .replace(/« /g, "«\u00A0");

    ligne.split(/ +/).forEach((mot) => {
      if (mot === "") return;
      const span = document.createElement("span");
      span.className = "mot";
      span.textContent = mot;
      span.style.setProperty("--i", numero);
      numero = numero + 1;
      p.appendChild(span);
      p.appendChild(document.createTextNode(" "));
    });
  });
}


// ---------- 3. L'ouverture, étape par étape ----------
// Chaque étape ajoute une classe à .scene ; style.css (section 7)
// dit à quoi ressemble chaque étape. Les effets magiques viennent
// de effets.js (eclatMagique, fontaine, comete, constellationCoeur…).

// Avant l'ouverture, de petites étincelles brillent autour du sceau
const arreterScintillement = scintillerAutour(sceau);

sceau.addEventListener("click", ouvrirLaLettre);

async function ouvrirLaLettre() {
  sceau.disabled = true;
  arreterScintillement();

  const centreSceau = centreDe(sceau);
  scene.classList.add("sceau-brise");       // 1. le sceau se brise…
  eclatMagique(centreSceau.x, centreSceau.y); //  …dans une gerbe d'étincelles
  await attendre(700);

  scene.classList.add("rabat-ouvert");      // 2. le rabat s'ouvre,
  passerALaNuit();                          //    la nuit tombe,
  const env = enveloppe.getBoundingClientRect();
  fontaine(env.left + env.width * 0.2, env.right - env.width * 0.2, env.top, 2.4); // la magie s'échappe
  await attendre(900);

  scene.classList.add("rabat-derriere");
  scene.classList.add("lettre-sortie");     // 3. la feuille sort
  await attendre(1100);

  scene.classList.add("enveloppe-partie");  // 4. l'enveloppe s'en va,
  comete();                                 //    une comète traverse le ciel
  await attendre(550);

  scene.classList.add("lettre-centree");    // 5. la feuille se centre
  scene.classList.add("lettre-petite");     //    et rapetisse…
  await attendre(1000);

  // …pendant que les étoiles dessinent un cœur autour d'elle,
  // puis plongent dedans (on attend que ce soit fini)
  const centre = centreDe(feuille);
  const largeurCoeur = Math.min(window.innerWidth * 0.9, window.innerHeight * 0.9, 640);
  await constellationCoeur(centre.x, centre.y, largeurCoeur);

  scene.classList.remove("lettre-petite");  // la feuille reprend sa taille
  await attendre(800);

  scene.classList.add("depli-haut");        // 6. on déplie le haut…
  await attendre(650);

  scene.classList.add("depli-bas");         //    …puis le bas
  await attendre(1100);

  scene.classList.add("brille");            // un reflet traverse la feuille
  const pli = feuille.getBoundingClientRect(); // (= le panneau du milieu)
  aura(pli.left, pli.top - pli.height, pli.width, pli.height * 3);

  scene.classList.add("lecture");           // 7. on peut lire
  texte.focus({ preventScroll: true });     // (pour défiler au clavier)
  commencerEcriture();
}


// ---------- 4. L'écriture progressive ----------
// Chaque morceau de texte s'écrit quand il devient visible dans la feuille.
// Si plusieurs sont visibles en même temps, ils s'écrivent dans l'ordre.

let prochainDepart = 0;

function ecrire(element) {
  // Animations réduites : tout s'affiche directement
  if (mouvementReduit) {
    element.classList.add("ecrit");
    if (element === zoneSignature) coeur.classList.add("dessine");
    return;
  }

  const maintenant = performance.now();
  const depart = Math.max(maintenant, prochainDepart);

  // Durée d'écriture : environ 45 ms par mot, entre 1,2 s et 4 s
  const nombreDeMots = element.querySelectorAll(".mot").length;
  let duree = 1400; // pour la salutation, la signature et le bouton
  if (nombreDeMots > 0) {
    duree = Math.min(Math.max(nombreDeMots * 45, 1200), 4000);
    element.style.setProperty("--pas", duree / nombreDeMots + "ms");
  }

  // Le suivant commence un peu avant la fin de celui-ci
  prochainDepart = depart + Math.min(duree * 0.75, 2200);

  setTimeout(() => {
    element.classList.add("ecrit");
    // après la signature, on dessine le petit cœur
    if (element === zoneSignature) setTimeout(dessinerCoeur, 1300);
  }, depart - maintenant);
}

function dessinerCoeur() {
  coeur.classList.add("dessine");
  // quand le cœur est fini : une petite gerbe d'étincelles,
  // puis, pour finir, une pluie d'étoiles filantes
  setTimeout(() => {
    const c = centreDe(coeur);
    petiteGerbe(c.x, c.y, 16);
    pluieDEtoiles(7);
  }, 1300);
}

function commencerEcriture() {
  const observateur = new IntersectionObserver(
    (entrees) => {
      entrees.forEach((entree) => {
        if (entree.isIntersecting) {
          ecrire(entree.target);
          observateur.unobserve(entree.target); // une seule fois
        }
      });
    },
    // « visible » = son haut a dépassé 85 % de la hauteur de la feuille
    { root: texte, rootMargin: "0px 0px -15% 0px" }
  );

  observateur.observe(zoneSalutation);
  zoneParagraphes.querySelectorAll("p").forEach((p) => observateur.observe(p));
  observateur.observe(zoneSignature);
  observateur.observe(boutonRefermer);
}


// ---------- 5. Refermer = revenir à l'enveloppe fermée ----------

boutonRefermer.addEventListener("click", () => location.reload());
