'use strict';
/* La ronde, puis l'éventail où l'on choisit ses cartes : les mêmes mouvements que dans l'application (Eventail.kt, Brassage.kt).
   Tout est en pixels, depuis le coin en haut à gauche de la table. */

// ---- Les réglages de l'animation, en millièmes de seconde. ----
const APPARITION = 400;
const DEBUT_MELANGE = APPARITION + 700;
const OUVRIR_RONDE = 2100;
const ENTRE_CARTES = 12;
const DEBUT_RENTREE = 3300;
const ENTRE_PAQUETS = 240;
const RENTRER = 1150;
const PAQUETS = 10;
const DEBUT_PASSAGE = 400; // un petit paquet en route passe dessus ou dessous…
const PASSAGE = 280; // … en fondu, pour ne pas sauter d'une image à l'autre
const DUREE_RONDE = DEBUT_RENTREE + (PAQUETS - 1) * ENTRE_PAQUETS + RENTRER;
const TOUR_RONDE = 75; // degrés
const RAYON_RONDE = 0.8; // en largeurs de carte
const DUREE_MELANGE = DEBUT_MELANGE + DUREE_RONDE + 300;
const TAILLE_MELANGE = 1.75;
const DUREE_OUVERTURE = 2200;
const DUREE_VOL = 700;
const DUREE_PRISE = 200;
const ENTRE_CHOIX = 500;
const DEMI_ANGLE = 28 * Math.PI / 180;
const MARGE = 14, ECART = 10, LIEN = 48;

const entre = (a, b, f) => a + (b - a) * f;
const borner = (x, a, b) => Math.min(b, Math.max(a, x));
/** Un mouvement qui démarre et s'arrête en douceur, sans s'élancer au milieu. */
const doux = (temps, duree) => (1 - Math.cos(Math.PI * borner(temps / duree, 0, 1))) / 2;
/** Part vite, se pose doucement (la courbe d'Android, cubic-bezier .4 0 .2 1). */
function pose(x) {
  let bas = 0, haut = 1, t = x;
  for (let i = 0; i < 20; i++) {
    const ici = 3 * (1 - t) * (1 - t) * t * 0.4 + 3 * (1 - t) * t * t * 0.2 + t * t * t;
    if (ici < x) bas = t; else haut = t;
    t = (bas + haut) / 2;
  }
  return 3 * (1 - t) * t * t + t * t * t;
}

/** Une valeur qui glisse vers une autre. */
class Glisse {
  constructor(valeur) { this.de = this.a = valeur; this.depart = 0; this.duree = 0; this.courbe = pose; }
  vers(a, duree, courbe = pose) {
    const t = performance.now();
    Object.assign(this, { de: this.lire(t), a, depart: t, duree, courbe });
  }
  poser(a) { this.de = this.a = a; this.duree = 0; }
  lire(t) {
    const f = this.duree ? (t - this.depart) / this.duree : 1;
    return f >= 1 ? this.a : entre(this.de, this.a, this.courbe(Math.max(0, f)));
  }
  finie(t) { return !this.duree || t - this.depart >= this.duree; }
}

/** La largeur d'une carte tirée : une seule se montre grande, plusieurs se partagent l'écran. */
function largeurPlace(largeur, hauteur, nombre) {
  const part = nombre === 1 ? largeur * 0.58 : (Math.min(largeur, 620) - MARGE * 2 - ECART * (nombre - 1)) / nombre;
  return Math.min(part, hauteur * 0.42 * 2 / 3);
}

/** L'ordre du mélange : le jeu s'ouvre en ronde, puis rentre par petits paquets, un dessous, un dessus. */
function brasser(total) {
  const paquet = [], rang = [];
  const numeros = [...Array(PAQUETS).keys()];
  const ordre = [...numeros.filter(n => n % 2 === 0).reverse(), ...numeros.filter(n => n % 2 === 1)];
  const depart = Regles.hasard(PAQUETS);
  const debut = n => Math.floor(n * total / PAQUETS);
  for (const p of ordre) {
    const endroit = (depart + p * 3) % PAQUETS; // ceux qui se suivent partent d'endroits éloignés
    for (let r = debut(endroit); r < debut(endroit + 1); r++) {
      paquet.push(p);
      rang.push(r);
    }
  }
  return { paquet, rang };
}

/**
 * Installe la table dans [parent]. [tirage] reçoit les cartes choisies ; [quandChange] redessine les consignes ; [fini] : toutes sont à leur place.
 * [placesVides] : les cadres d'or, pour les faire briller. Rend {arreter, laisserChoisir}.
 */
function installerEventail({ parent, tirage, animation, dos, nomCarte, placesVides, quandOuvert, quandChange, fini }) {
  const paquet = tirage.paquet.filter(c => !tirage.choisies.slice(0, tirage.debutEtape).includes(c));
  const total = paquet.length, nombre = tirage.aChoisir;
  const { paquet: petits, rang: rangs } = brasser(total);
  const cartes = paquet.map(() => {
    const img = document.createElement('img');
    img.src = dos;
    img.alt = '';
    img.draggable = false;
    img.className = 'carte-eventail';
    parent.append(img);
    return img;
  });
  // Le double de chaque petit paquet, montré seulement pendant qu'il passe dessus ou dessous.
  const doubles = Array.from({ length: PAQUETS }, (_, p) => {
    const boite = document.createElement('div');
    boite.className = 'double-paquet';
    boite.hidden = true;
    const images = new Map();
    petits.forEach((q, i) => { if (q === p) { const img = cartes[i].cloneNode(); images.set(i, img); boite.append(img); } });
    parent.append(boite);
    // Tout le paquet se redresse dans le même sens, choisi à son départ.
    const milieu = [...images.keys()].reduce((a, i) => a + rangs[i], 0) / images.size;
    const depart = 360 * milieu / total + TOUR_RONDE * doux(DEBUT_RENTREE + p * ENTRE_PAQUETS, DUREE_RONDE);
    return { boite, images, tours: 360 * Math.round(depart / 360) };
  });
  const vol = paquet.map(() => new Glisse(0)), lever = paquet.map(() => new Glisse(0));
  const temps = new Glisse(0), ouverture = new Glisse(0), prise = new Glisse(0), efface = new Glisse(1);
  const lachees = new Map();
  const droite = t => t;
  let soulevee = -1, tenue = null, enMain = -1, dernierDoigt = { x: 0, y: 0 }, placeVisee = -1, auto = false;
  let ouvert = false, image = 0, vivante = true, g;
  const minuteries = [];
  const plusTard = (quoi, duree) => minuteries.push(setTimeout(quoi, duree));

  function mesurer() {
    const W = parent.clientWidth, H = parent.clientHeight;
    const large = W >= 900 && H >= 860; // un grand écran : cartes et éventail un peu plus grands
    const carteL = large ? 118 : 98, carteH = carteL * 1.5;
    const largeur = Math.min(W, large ? 820 : 620);
    const placeL = largeurPlace(W, H, nombre);
    const bas = H - LIEN - 60;
    const debord = carteL / 2 * Math.cos(DEMI_ANGLE) + carteH / 2 * Math.sin(DEMI_ANGLE);
    const rayon = (largeur / 2 - debord - MARGE / 2) / Math.sin(DEMI_ANGLE);
    const sommetY = bas - MARGE - carteH / 2 * Math.cos(DEMI_ANGLE) - carteL / 2 * Math.sin(DEMI_ANGLE) - rayon * (1 - Math.cos(DEMI_ANGLE));
    const tailleRonde = Math.min(Math.min(largeur, H) * 0.495 / (carteL * RAYON_RONDE + carteH / 2), TAILLE_MELANGE);
    // Le navigateur agrandit l'image déjà dessinée, et elle devient floue : les cartes sont donc dessinées en grand, puis réduites.
    // Pas plus de 400 points de large : au-delà, cinquante cartes pèseraient trop sur un téléphone.
    const net = borner(400 / (carteL * devicePixelRatio), 1, TAILLE_MELANGE);
    parent.style.setProperty('--net', net);
    g = { W, H, net, carteL, carteH, placeL, rayon, sommetY, tailleRonde, centreX: W / 2, centreY: H / 2, soulevement: 34 };
    [...cartes, ...doubles.flatMap(d => [...d.images.values()])].forEach(c => { c.style.width = carteL * net + 'px'; c.style.height = carteH * net + 'px'; });
  }

  const rentree = (p, t) => doux(t - DEBUT_MELANGE - DEBUT_RENTREE - p * ENTRE_PAQUETS, RENTRER);
  const versPosition = (a, b, f) => ({ x: entre(a.x, b.x, f), y: entre(a.y, b.y, f), angle: entre(a.angle, b.angle, f), echelle: entre(a.echelle, b.echelle, f) });
  /** La carte emportée : droite, un peu au-dessus du doigt pour qu'il ne la cache pas. */
  const sousLeDoigt = o => ({ x: o.x, y: o.y - g.carteH * 0.3, angle: 0, echelle: 1 });

  function position(i, place, t, ouv, lev, v, lachee) {
    const a = (total === 1 ? 0 : DEMI_ANGLE * (2 * i / (total - 1) - 1)) * ouv;
    const r = g.rayon + g.soulevement * lev;
    let p = { x: g.centreX + r * Math.sin(a), y: g.sommetY + g.rayon - r * Math.cos(a), angle: a * 180 / Math.PI, echelle: entre(TAILLE_MELANGE, 1, ouv) };
    if (ouv < 1) {
      const depuis = t - DEBUT_MELANGE, rang = rangs[i];
      const sortie = doux(depuis - rang * ENTRE_CARTES, OUVRIR_RONDE), retour = rentree(petits[i], t);
      const ecartee = sortie * (1 - retour);
      const tourne = (360 * rang / total + TOUR_RONDE * doux(depuis, DUREE_RONDE)) * sortie;
      const ar = tourne * Math.PI / 180, rr = ecartee * g.carteL * RAYON_RONDE * g.tailleRonde;
      const mx = g.centreX + Math.sin(ar) * rr;
      const my = g.centreY - g.carteH * 0.1 - Math.cos(ar) * rr - entre(rang, i, retour) * 0.6 * (1 - ecartee);
      p.x = entre(mx, p.x, ouv);
      p.y = entre(my, p.y, ouv);
      // En rentrant, la carte se redresse, dans le même sens que tout son paquet.
      p.angle += (1 - ouv) * (retour === 0 ? tourne : (tourne - doubles[petits[i]].tours) * (1 - retour));
      p.echelle = entre(p.echelle, g.tailleRonde, ecartee);
    }
    if (lachee) p = sousLeDoigt(lachee);
    if (v > 0) {
      const n = Math.max(0, place);
      p = versPosition(p, { x: g.centreX + (n - (nombre - 1) / 2) * (g.placeL + ECART), y: MARGE + g.placeL * 0.75, angle: 0, echelle: g.placeL / g.carteL }, v);
    }
    return p;
  }

  function dessiner() {
    image = 0;
    if (!vivante) return;
    const t = performance.now();
    const tt = temps.lire(t), ouv = ouverture.lire(t), pr = prise.lire(t), ef = efface.lire(t);
    parent.style.opacity = Math.min(1, tt / APPARITION);
    let bouge = ![temps, ouverture, prise, efface].every(x => x.finie(t));
    // 0 : le paquet est encore à sa hauteur dans la ronde ; 1 : il est passé dessus ou dessous.
    const passages = doubles.map((d, p) => {
      const f = doux(tt - DEBUT_MELANGE - DEBUT_RENTREE - p * ENTRE_PAQUETS - DEBUT_PASSAGE, PASSAGE);
      d.boite.hidden = f <= 0 || f >= 1;
      return f;
    });
    paquet.forEach((carte, i) => {
      const place = tirage.placeDe(carte), emportee = enMain === i;
      let p = position(i, place, tt, ouv, lever[i].lire(t), vol[i].lire(t), lachees.get(carte));
      if (emportee) p = versPosition(p, sousLeDoigt(dernierDoigt), pr);
      const s = cartes[i].style;
      s.transform = `translate(${(p.x - g.carteL * g.net / 2).toFixed(2)}px,${(p.y - g.carteH * g.net / 2).toFixed(2)}px) rotate(${p.angle.toFixed(3)}deg) scale(${(p.echelle / g.net).toFixed(4)})`;
      // Dessus ou dessous : les cartes choisies passent sous l'éventail, celle du doigt par-dessus tout.
      const f = passages[petits[i]], dessous = petits[i] % 2 === 0;
      const avant = 10 + rangs[i] + 1000, apres = 10 + (dessous ? i : i + 2000);
      // Pendant le passage, la carte est à la plus basse des deux hauteurs ; son double, à la plus haute, apparaît ou s'efface.
      s.zIndex = emportee ? 6000 : place >= 0 ? 1 + place : f <= 0 ? avant : f >= 1 ? apres : Math.min(avant, apres);
      if (f > 0 && f < 1) {
        const { boite, images } = doubles[petits[i]], d = images.get(i).style;
        d.transform = s.transform;
        d.zIndex = i;
        boite.style.zIndex = Math.max(avant, apres);
        boite.style.opacity = dessous ? 1 - f : f;
      }
      s.willChange = place >= 0 ? 'auto' : ''; // choisie, elle est redessinée à sa vraie taille
      s.opacity = place >= 0 ? 1 : ef;
      if (!vol[i].finie(t) || !lever[i].finie(t)) bouge = true;
    });
    if (!ouvert && ouv === 1) {
      ouvert = true;
      quandOuvert();
    }
    if (bouge) reveiller();
  }
  function reveiller() { if (!image && vivante) image = requestAnimationFrame(dessiner); }

  const distance = o => Math.hypot(o.x - g.centreX, g.sommetY + g.rayon - o.y);
  const angleDe = o => Math.atan2(o.x - g.centreX, g.sommetY + g.rayon - o.y);
  const borde = () => DEMI_ANGLE + g.carteL / g.rayon;
  const libres = () => paquet.map((_, i) => i).filter(i => !tirage.choisies.includes(paquet[i]));

  /** La carte libre de l'éventail la plus proche du doigt, ou -1 s'il n'est pas dessus. */
  function carteSous(o) {
    const d = distance(o), a = angleDe(o);
    if (d < g.rayon - g.carteH * 0.75 || d > g.rayon + g.carteH * 0.5 + g.soulevement * 1.5 || Math.abs(a) > borde()) return -1;
    const visee = Math.round((a / DEMI_ANGLE + 1) / 2 * (total - 1));
    return libres().reduce((m, i) => (m < 0 || Math.abs(i - visee) < Math.abs(m - visee) ? i : m), -1);
  }
  function placeSous(o) {
    if (o.y > MARGE + g.placeL * 2) return -1;
    const n = Math.round((o.x - g.centreX) / (g.placeL + ECART) + (nombre - 1) / 2);
    const milieu = g.centreX + (n - (nombre - 1) / 2) * (g.placeL + ECART);
    return n >= 0 && n < nombre && Math.abs(o.x - milieu) <= (g.placeL + ECART) / 2 ? n : -1;
  }

  function soulever(i) {
    if (i === soulevee) return;
    if (soulevee >= 0 && tirage.placeDe(paquet[soulevee]) < 0) lever[soulevee].vers(0, 160);
    soulevee = i;
    if (i >= 0) lever[i].vers(1, 160);
    reveiller();
  }
  function viserPlace(n) {
    if (n === placeVisee) return;
    placeVisee = n;
    placesVides.forEach((p, i) => p.classList.toggle('visee', i === n));
  }
  function choisir(i, place = -1) {
    if (tirage.complet) return;
    tirage.choisir(paquet[i], place);
    lever[i].vers(1, 160);
    vol[i].vers(1, DUREE_VOL);
    if (soulevee === i) soulevee = -1;
    if (tirage.complet) {
      // La dernière carte choisie, l'éventail s'efface.
      efface.vers(0, DUREE_VOL);
      plusTard(fini, 900);
    }
    quandChange();
    reveiller();
  }

  // Le doigt (ou la souris) soulève la carte qu'il survole, et la choisit en se levant. Monté au-dessus de l'éventail, il emporte la carte :
  // lâchée sur une place libre, elle s'y pose ; ailleurs, à la première libre. Ramenée dans l'éventail, elle y retourne.
  let doigt = null, niveau = 0;
  const ici = e => { const r = parent.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const pret = () => ouvert && !tirage.complet && !auto;
  parent.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || doigt !== null || e.button > 0) return;
    if (!ouvert) return abreger();
    if (!pret()) return;
    doigt = e.pointerId;
    parent.setPointerCapture(doigt);
    const o = ici(e);
    soulever(carteSous(o));
    niveau = distance(o);
  });
  parent.addEventListener('pointermove', e => {
    if (!pret()) return;
    const o = ici(e), visee = carteSous(o);
    if (doigt === null) { // la souris passe sans appuyer
      if (e.pointerType === 'mouse') soulever(visee);
      return;
    }
    if (e.pointerId !== doigt) return;
    if (!tenue && soulevee >= 0 && distance(o) > niveau + g.carteH * 0.25 && Math.abs(angleDe(o)) <= borde()) {
      tenue = o;
      enMain = soulevee;
      prise.vers(1, DUREE_PRISE);
    }
    if (tenue && visee >= 0 && distance(o) < niveau) {
      tenue = null;
      viserPlace(-1);
      const revient = enMain;
      prise.vers(0, DUREE_PRISE);
      plusTard(() => { if (enMain === revient && !tenue) { enMain = -1; reveiller(); } }, DUREE_PRISE);
    }
    if (tenue) {
      tenue = dernierDoigt = o;
      const place = placeSous(o);
      viserPlace(place >= 0 && tirage.libre(place) ? place : -1);
    } else if (visee !== soulevee) {
      soulever(visee);
      niveau = distance(o);
    }
    reveiller();
  });
  function relever(e, choisit) {
    if (e.pointerId !== doigt) return;
    doigt = null;
    const o = ici(e);
    if (choisit && pret()) {
      if (tenue) {
        lachees.set(paquet[enMain], o); // son envol part de sous le doigt
        const i = enMain;
        enMain = -1;
        prise.poser(0);
        choisir(i, placeVisee);
      } else {
        const i = carteSous(o);
        if (i >= 0) choisir(i);
      }
    } else if (tenue) {
      enMain = -1;
      prise.poser(0);
    }
    tenue = null;
    viserPlace(-1);
    soulever(-1);
    reveiller();
  }
  parent.addEventListener('pointerup', e => relever(e, true));
  parent.addEventListener('pointercancel', e => relever(e, false));
  parent.addEventListener('pointerleave', () => { if (doigt === null) soulever(-1); });
  // Au clavier : les flèches passent d'une carte à l'autre, Entrée choisit.
  parent.addEventListener('keydown', e => {
    if (!pret() || e.target !== parent) return;
    const l = libres(), k = l.indexOf(soulevee);
    if (e.key === 'ArrowRight') soulever(l[(k + 1) % l.length]);
    else if (e.key === 'ArrowLeft') soulever(l[(k < 0 ? 0 : k - 1 + l.length) % l.length]);
    else if ((e.key === 'Enter' || e.key === ' ') && soulevee >= 0) choisir(soulevee);
    else return;
    e.preventDefault();
  });

  /** Toucher pendant l'animation l'abrège. */
  function abreger() {
    if (ouverture.a === 1 && ouverture.duree <= DUREE_OUVERTURE / 2) return;
    minuteries.splice(0).forEach(clearTimeout);
    temps.poser(DUREE_MELANGE);
    ouverture.vers(1, DUREE_OUVERTURE / 2);
    reveiller();
  }

  const taille = new ResizeObserver(() => { mesurer(); reveiller(); });
  mesurer();
  taille.observe(parent);
  if (animation) {
    temps.vers(DUREE_MELANGE, DUREE_MELANGE, droite);
    plusTard(() => { ouverture.vers(1, DUREE_OUVERTURE); reveiller(); }, DUREE_MELANGE);
  } else {
    // Le paquet apparaît seulement ; la ronde est sautée.
    temps.vers(DEBUT_MELANGE, DEBUT_MELANGE, droite);
    plusTard(() => { temps.poser(DUREE_MELANGE); ouverture.vers(1, DUREE_OUVERTURE); reveiller(); }, DEBUT_MELANGE);
  }
  reveiller();

  return {
    /** Les cartes qui manquent sont tirées au hasard dans l'éventail, une par une. */
    laisserChoisir() {
      auto = true;
      (function suivante() {
        if (tirage.complet || !vivante) return;
        const l = libres();
        choisir(l[Regles.hasard(l.length)]);
        plusTard(suivante, ENTRE_CHOIX);
      })();
    },
    arreter() {
      vivante = false;
      minuteries.forEach(clearTimeout);
      cancelAnimationFrame(image);
      taille.disconnect();
    },
  };
}
