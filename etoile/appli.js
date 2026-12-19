'use strict';
/* Les écrans de L'Étoile du Passeur : le menu, le tirage et sa lecture, les fiches, le journal, les réglages.
   Les règles sont dans regles.js, l'éventail dans eventail.js, les textes dans textes-fr.js et textes-en.js. */

// L'anglais attend sa relecture : le bouton de langue ne se montre que sur l'ordinateur d'essai. Mettre true pour l'ouvrir à tous.
const ANGLAIS_PRET = false;
const ANGLAIS = ANGLAIS_PRET || ['localhost', '127.0.0.1', ''].includes(location.hostname);

const page = document.getElementById('page');
const THEMES = ['AMOUR', 'TRAVAIL', 'ARGENT', 'CHEMIN'];
let T, E; // les textes de la langue, et parmi eux ceux des écrans

// ---- Ce que le navigateur garde ----
const garde = {
  possible: true,
  lire(cle, defaut) {
    try { return JSON.parse(localStorage.getItem('etoile.' + cle)) ?? defaut; } catch { return defaut; }
  },
  ecrire(cle, valeur) {
    try { localStorage.setItem('etoile.' + cle, JSON.stringify(valeur)); } catch { this.possible = false; }
  },
};
const reglages = { naissance: '', animation: true, musique: false, langue: '', ...garde.lire('reglages', {}) };
const regler = changement => { Object.assign(reglages, changement); garde.ecrire('reglages', reglages); };

/** Le journal, du plus récent au plus ancien ; mêmes noms que dans l'application. */
const journal = {
  tirages: garde.lire('journal', []).filter(bonTirage),
  ecrire() { garde.ecrire('journal', this.tirages); },
  trouver(date) { return this.tirages.find(t => t.date === date); },
  ajouter(t) { this.tirages.unshift(t); this.ecrire(); },
  noter(date, quoi) { const t = this.trouver(date); if (t) { Object.assign(t, quoi); this.ecrire(); } },
  supprimer(date) { this.tirages = this.tirages.filter(t => t.date !== date); this.ecrire(); },
};
/** Un tirage lisible ? Un fichier repris peut venir d'ailleurs. */
function bonTirage(t) {
  const texte = v => v === undefined || typeof v === 'string';
  return !!t && typeof t === 'object' && Number.isFinite(t.date) && Math.abs(t.date) < 8e15
    && Array.isArray(t.cartes) && [1, 3, 6].includes(t.cartes.length) && new Set(t.cartes).size === t.cartes.length
    && t.cartes.every(n => Number.isInteger(n) && n >= 1 && n <= 50)
    && (t.ombres === undefined || (Array.isArray(t.ombres) && t.ombres.every(Number.isInteger)))
    && [t.theme, t.question, t.notes, t.prenom].every(texte) && (!t.theme || THEMES.includes(t.theme))
    && (!t.naissance || bonneDate(t.naissance));
}
function bonneDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < '1900-01-01') return false;
  const jour = new Date(d + 'T12:00:00Z');
  return !isNaN(jour) && jour.toISOString().slice(0, 10) === d && jour <= new Date(Date.now() + 864e5);
}

// ---- De petits outils pour dessiner ----
/** el('p.centre', {onclick…}, enfants…) */
function el(quoi, options, ...enfants) {
  const [balise, ...classes] = quoi.split('.');
  const e = document.createElement(balise || 'div');
  e.className = classes.join(' ');
  for (const [k, v] of Object.entries(options || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'style') Object.assign(e.style, v);
    else if (k.startsWith('on') || k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  if (balise === 'button') e.type = 'button';
  e.append(...enfants.flat().filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const filet = () => el('div.filet');
const bouton = (texte, onclick) => el('button.bouton', { onclick }, texte);
const lien = (texte, onclick) => el('button.lien', { onclick }, texte);
const TRACES = {
  fleche: '<path d="M20,12 H4.5 M10,6.5 L4.5,12 L10,17.5"/>',
  livre: '<path d="M12,7.5 C10,5.8 7,5.2 2.5,5.2 V18 C7,18 10,18.6 12,20.3 C14,18.6 17,18 21.5,18 V13 M12,7.5 V20.3 M5,9 C6.8,9.1 8.3,9.4 9.6,10 M5,12.2 C6.8,12.3 8.3,12.6 9.6,13.2"/><path d="M14.2,15.5 C14.8,11.5 16.8,7.5 21.8,2.2 C22.4,7.2 19.8,11.6 15.6,11.9"/>',
  // icône « settings » de Material Design, licence Apache 2.0
  roue: '<path fill="#CDAF72" stroke="none" d="M19.14,12.94c0.04,-0.3 0.06,-0.61 0.06,-0.94c0,-0.32 -0.02,-0.64 -0.07,-0.94l2.03,-1.58c0.18,-0.14 0.23,-0.41 0.12,-0.61l-1.92,-3.32c-0.12,-0.22 -0.37,-0.29 -0.59,-0.22l-2.39,0.96c-0.5,-0.38 -1.03,-0.7 -1.62,-0.94L14.4,2.81c-0.04,-0.24 -0.24,-0.41 -0.48,-0.41h-3.84c-0.24,0 -0.43,0.17 -0.47,0.41L9.25,5.35C8.66,5.59 8.12,5.92 7.63,6.29L5.24,5.33c-0.22,-0.08 -0.47,0 -0.59,0.22L2.74,8.87C2.62,9.08 2.66,9.34 2.86,9.48l2.03,1.58C4.84,11.36 4.8,11.69 4.8,12s0.02,0.64 0.07,0.94l-2.03,1.58c-0.18,0.14 -0.23,0.41 -0.12,0.61l1.92,3.32c0.12,0.22 0.37,0.29 0.59,0.22l2.39,-0.96c0.5,0.38 1.03,0.7 1.62,0.94l0.36,2.54c0.05,0.24 0.24,0.41 0.48,0.41h3.84c0.24,0 0.44,-0.17 0.47,-0.41l0.36,-2.54c0.59,-0.24 1.13,-0.56 1.62,-0.94l2.39,0.96c0.22,0.08 0.47,0 0.59,-0.22l1.92,-3.32c0.12,-0.22 0.07,-0.47 -0.12,-0.61L19.14,12.94zM12,15.6c-1.98,0 -3.6,-1.62 -3.6,-3.6s1.62,-3.6 3.6,-3.6s3.6,1.62 3.6,3.6S13.98,15.6 12,15.6z"/>',
};
function icone(nom) {
  const s = el('span');
  s.innerHTML = `<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="#CDAF72" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACES[nom]}</svg>`;
  return s.firstChild;
}
const fleche = quoi => el('button.fleche', { 'aria-label': E.retour, onclick: quoi }, icone('fleche'));

const DOS = 'etoile/dos.webp';
const fichier = (carte, bande = '') => `etoile/${T.langue === 'fr' ? '' : T.langue + '/'}${bande}${String(carte.numero).padStart(2, '0')}.webp`;
/** Une carte (ou son dos, [carte] nulle). Côté [sombre], une bande passe derrière le titre. */
function imageCarte(balise, carte, { sombre = false, nom, ...options } = {}) {
  const alt = nom ?? (!carte ? E.dos : sombre ? Regles.dire(E.cote_ombre_de, carte.titre) : carte.titre);
  return el(balise + '.carte', options,
    el('img', { src: carte ? fichier(carte) : DOS, alt, draggable: 'false' }),
    carte && sombre && el('img.bande', { src: fichier(carte, 'bande_'), alt: '', draggable: 'false' }));
}
/** Charge d'avance une image, pour qu'elle soit là quand la carte se retourne. */
function precharger(...chemins) {
  return Promise.all(chemins.map(c => { const i = new Image(); i.src = c; return i.decode().catch(() => {}); }));
}

// ---- Passer d'un écran à l'autre. Le bouton retour du navigateur revient d'un pas, comme celui du téléphone. ----
const pile = []; // les écrans ouverts : {nom, donnees}
let nettoyer = null; // ce que l'écran doit arrêter en partant
let passage = 0;

const haut = () => pile.at(-1);
function ouvrir(nom, donnees = {}) {
  // Depuis le menu, un écran s'empile ; du choix de la personne jusqu'aux cartes, il remplace le précédent : le retour ramène au menu.
  const suite = ['pour_qui', 'personne', 'theme'].includes(haut()?.nom);
  if (suite) {
    pile[pile.length - 1] = { nom, donnees };
    history.replaceState({ n: pile.length }, '');
  } else {
    pile.push({ nom, donnees });
    history.pushState({ n: pile.length }, '');
  }
  afficher(['pour_qui', 'personne', 'theme', 'tirage'].includes(nom));
}
const retour = () => history.back();
const accueil = () => history.go(1 - pile.length);

addEventListener('popstate', e => {
  const n = e.state?.n ?? 1;
  if (n > pile.length) return history.go(pile.length - n); // « suivant » du navigateur : il n'y a rien devant
  fermerEnGrand();
  const fiches = document.querySelector('.fiches');
  const etaitFiche = haut().nom === 'fiches';
  pile.length = n;
  fiches?.remove();
  if (etaitFiche && n >= 1 && page.dataset.ecran === haut().nom) { // dessous, la lecture n'a pas bougé
    page.inert = false;
    return;
  }
  afficher();
});

function afficher(lent = false) {
  const ici = ++passage, { nom, donnees } = haut();
  if (nom === 'fiches') return ouvrirFiches(donnees);
  page.classList.toggle('lent', lent);
  page.classList.add('part');
  setTimeout(() => {
    if (ici !== passage) return;
    nettoyer?.();
    nettoyer = null;
    page.classList.remove('part', 'lent');
    page.inert = false;
    page.dataset.ecran = nom;
    const ecran = ECRANS[nom](donnees);
    ecran.classList.add('ecran');
    ecran.classList.toggle('lent', lent);
    page.replaceChildren(ecran);
    scrollTo(0, 0);
    page.focus({ preventScroll: true });
    musique.accorder();
  }, page.firstChild ? (lent ? 400 : 200) : 0);
}

// ---- La musique : très basse, en boucle ; elle se tait pendant le tirage et reprend à la lecture. ----
const musique = {
  voulue() {
    const enTirage = pile.some(p => p.nom === 'tirage') && !tirage?.toutVu;
    return reglages.musique && !enTirage && !document.hidden;
  },
  accorder() {
    const oui = this.voulue();
    if (oui && !this.son) {
      // Le volume passe par un « gain » : un iPhone n'obéit pas au réglage de volume d'une page.
      const Contexte = window.AudioContext || window.webkitAudioContext;
      if (!Contexte) return;
      this.son = el('audio', { src: 'etoile/musique.mp3', loop: true });
      this.contexte = new Contexte();
      this.gain = this.contexte.createGain();
      this.gain.gain.value = 0;
      this.contexte.createMediaElementSource(this.son).connect(this.gain).connect(this.contexte.destination);
    }
    if (!this.son || oui === this.joue) return;
    clearTimeout(this.pause);
    const fondre = (but, duree) => {
      const t = this.contexte.currentTime, g = this.gain.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(but, t, duree / 3);
    };
    if (oui) {
      // Refusé tant que la personne n'a pas touché la page : on réessaie à son premier geste.
      this.contexte.resume();
      this.son.play().then(() => { this.joue = true; fondre(0.15, 3); if (!this.voulue()) this.accorder(); }, () => {});
    } else {
      this.joue = false;
      const duree = document.hidden ? 0.4 : 2.5;
      fondre(0, duree);
      this.pause = setTimeout(() => this.son.pause(), duree * 1000);
    }
  },
};
addEventListener('pointerup', () => musique.accorder());
addEventListener('keyup', () => musique.accorder());
document.addEventListener('visibilitychange', () => musique.accorder());

// ---- Les écrans ----
let nombre = 3, personne = {}, tirage = null;
const ECRANS = {};

ECRANS.accueil = () => {
  const choix = (titre, pour, dos, n) => el('button.choix', { onclick: () => { nombre = n; ouvrir('pour_qui'); } },
    el('span.petit-eventail', {}, Array.from({ length: dos }, (_, k) =>
      el('img', { src: DOS, alt: '', style: { transform: `rotate(${dos === 1 ? 0 : -20 + 40 * k / (dos - 1)}deg)` } }))),
    el('span', {}, el('b', {}, titre), el('span', {}, pour)));
  return el('div.page', {},
    el('a.vers-site', { href: T.langue === 'fr' ? 'index.html' : 'en.html' }, '← ' + E.mes_applis),
    el('button.fleche.roue', { 'aria-label': E.reglages, onclick: () => ouvrir('reglages') }, icone('roue')),
    el('h1', {}, E.app_name), filet(),
    choix(E.une_carte, E.une_carte_pour, 1, 1),
    choix(E.trois_cartes, E.trois_cartes_pour, 3, 3),
    choix(E.six_cartes, E.six_cartes_pour, 7, Regles.SEPT),
    filet(),
    el('button.bouton.journal', { onclick: () => ouvrir('journal') }, icone('livre'), E.journal));
};

ECRANS.pour_qui = () => el('div.page', {}, fleche(retour),
  el('h2.titre', {}, E.pour_qui), filet(),
  el('button.grand-choix', { onclick: () => {
    personne = { prenom: '', naissance: reglages.naissance };
    // Pas encore de date dans les réglages : on la demande une fois, et on la garde.
    ouvrir(reglages.naissance ? 'theme' : 'personne', { moi: true });
  } }, E.pour_moi),
  el('button.grand-choix', { onclick: () => ouvrir('personne', { moi: false }) }, E.pour_autre),
  filet());

/** Le champ d'une date de naissance ; [changer] reçoit « 1962-09-26 », ou rien tant qu'elle n'est pas complète. */
function champDate(titre, valeur, changer) {
  const champ = el('input', { type: 'date', min: '1900-01-01', max: new Date().toISOString().slice(0, 10), value: valeur || '' });
  champ.addEventListener('input', () => changer(bonneDate(champ.value) ? champ.value : ''));
  return el('label.champ.etroit', {}, titre, champ);
}

ECRANS.personne = ({ moi }) => {
  let naissance = '';
  const prenom = el('input', { type: 'text', autocomplete: 'off', maxLength: 60 });
  const continuer = bouton(E.continuer, () => valider(naissance));
  continuer.hidden = true;
  function valider(date) {
    if (moi && date) regler({ naissance: date });
    personne = { prenom: prenom.value.trim(), naissance: date };
    ouvrir('theme');
  }
  return el('div.page', {}, fleche(retour),
    el('h2.titre', {}, moi ? E.votre_naissance : E.sa_naissance),
    el('p.etroit', { style: { marginTop: '12px' } }, E.naissance_pourquoi), filet(),
    !moi && el('label.champ.etroit', { style: { marginBottom: '16px' } }, E.prenom_facultatif, prenom),
    champDate(E.choisir_date, '', d => { naissance = d; continuer.hidden = !d; }), filet(),
    continuer, lien(E.passer, () => valider('')));
};

ECRANS.theme = () => {
  const question = el('input', { type: 'text', autocomplete: 'off', maxLength: 300, enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter') question.blur(); } });
  const tirer = theme => {
    tirage = new Regles.Tirage(T.cartes.length, nombre, theme, personne, question.value.trim());
    ouvrir('tirage');
  };
  return el('div.page', {}, fleche(retour),
    el('h2.titre', {}, E.quel_theme),
    el('label.champ.etroit', { style: { marginTop: '18px' } }, E.votre_question_facultatif, question), filet(),
    THEMES.map(t => el('button.grand-choix', { onclick: () => tirer(t) }, E[t.toLowerCase()])), filet(),
    lien(E.sans_theme, () => tirer(null)));
};

const nomsDeLEtape = () => (tirage.phase ? E.places_passe : tirage.aChoisir === 1 ? [E.votre_carte] : E.places);

/** Le tirage : choisir les cartes dans l'éventail, puis les retourner et lire. */
ECRANS.tirage = () => (tirage.complet ? ecranLecture() : ecranEventail());

function ecranEventail() {
  const noms = nomsDeLEtape(), n = tirage.aChoisir;
  const consigne = el('p.consigne', { 'aria-live': 'polite' });
  const vides = noms.map(() => el('div.place-vide'));
  const laisser = el('button.lien.laisser', { onclick: () => { table.classList.remove('prete'); eventail.laisserChoisir(); table.focus(); } }, E.laisser_choisir);
  // Une carte seule : pas de nom sous sa place, la consigne suffit.
  const places = vides.map((v, i) => el('div', {}, v, n > 1 && el('span.nom', {}, noms[i])));
  const table = el('div.table', { tabIndex: 0, 'aria-label': E.choisissez_trois },
    el('div.dessus', {}, el('div.rangee', {}, places), consigne),
    el('p.pensez', {}, E.pensez), laisser);
  function ecrire() {
    const reste = tirage.debutEtape + n - tirage.choisies.length;
    consigne.textContent = reste === 0 ? '' : reste === 3 ? E.choisissez_trois : reste === 2 ? E.touchez_deux : tirage.nombre === 1 ? E.choisissez_une : E.touchez_une;
    if (!reste) table.classList.remove('prete');
    // Les faces des cartes choisies arrivent pendant qu'on choisit les suivantes.
    tirage.choisies.forEach(r => precharger(fichier(T.cartes[r])));
  }
  const tailler = () => places.forEach(p => { p.style.width = largeurPlace(table.clientWidth, table.clientHeight, n) + 'px'; });
  let eventail = null;
  ecrire();
  table.setAttribute('aria-label', consigne.textContent);
  requestAnimationFrame(() => {
    if (!table.isConnected) return;
    tailler();
    eventail = installerEventail({
      parent: table, tirage, dos: DOS, placesVides: vides,
      animation: reglages.animation && !matchMedia('(prefers-reduced-motion: reduce)').matches,
      quandOuvert: () => table.classList.add('ouverte', 'prete'),
      quandChange: ecrire,
      fini: () => { if (table.isConnected) remplacer(ecranLecture); },
    });
    table.focus({ preventScroll: true });
  });
  addEventListener('resize', tailler);
  nettoyer = () => { eventail?.arreter(); removeEventListener('resize', tailler); };
  return el('div', {}, table);
}

/** Passe de l'éventail à la lecture, ou de la mise en phase à la question, sans changer d'écran. */
function remplacer(dessiner) {
  nettoyer?.();
  nettoyer = null;
  page.replaceChildren(dessiner());
  scrollTo(0, 0);
}

function ecranLecture() {
  const t = tirage, cartes = T.cartes, { sept, phase } = t;
  const rangee = !sept ? t.choisies.map((_, i) => i) : phase ? [0, 1, 2] : [3, 4, 5];
  const noms = nomsDeLEtape();
  const invite = el('p.invite'), textes = el('div.textes'), fin = el('div.lecture', { style: { padding: 0, width: '100%' } });
  const boites = new Map(), fleches = fleche(accueil);
  fleches.hidden = true;

  const boite = place => {
    const b = el('div', {}, carteDe(place));
    boites.set(place, b);
    return b;
  };
  function carteDe(place) {
    const vue = t.retournees.includes(place), carte = cartes[t.rangDe(place, cartes)];
    return imageCarte('button', vue ? carte : null, { sombre: vue && t.ombres.includes(place), onclick: () => toucher(place) });
  }
  function toucher(place) {
    if (t.retournees.includes(place)) return voirFiche(cartes[t.rangDe(place, cartes)]);
    t.retourner(place);
    const b = boites.get(place), depart = b.firstChild.getBoundingClientRect();
    const carte = cartes[t.rangDe(place, cartes)];
    if (t.toutVu && !t.garde) {
      // La dernière carte retournée, le tirage entre tout seul dans le journal.
      t.garde = t.debut;
      journal.ajouter({ date: t.debut, cartes: t.choisies.map(r => cartes[r].numero), ombres: t.ombres, theme: t.theme || '', question: t.question, notes: '', prenom: t.personne.prenom || '', naissance: t.personne.naissance || '' });
    }
    b.replaceChildren(carteDe(place));
    const posee = b.firstChild;
    posee.classList.add('cachee');
    ecrire();
    enGrand(carte, t.ombres.includes(place), depart, () => posee.getBoundingClientRect(), () => { posee.classList.remove('cachee'); posee.focus({ preventScroll: true }); });
    musique.accorder();
  }
  /** Les cartes qu'on peut feuilleter : seulement celles déjà retournées, puis la carte résultante. */
  function voirFiche(carte) {
    const vues = [...t.retournees].sort().map(p => cartes[t.rangDe(p, cartes)]);
    if (t.toutVu && !sept) vues.push(Regles.carteResultante(cartes, vues));
    ouvrir('fiches', { cartes: [...new Set(vues.filter(Boolean))], ici: carte });
  }
  const septieme = el('div.rangee', { hidden: true });

  function ecrire() {
    const vues = t.retournees, rien = !rangee.some(p => vues.includes(p));
    const septiemeVisible = sept && !phase && [3, 4, 5].every(p => vues.includes(p));
    if (septiemeVisible && septieme.hidden) {
      septieme.hidden = false;
      septieme.append(el('div', {}, boite(6), el('span.nom', {}, E.septieme_carte)));
      tailler();
    }
    const complet = phase ? t.phaseVue : t.toutVu;
    invite.textContent = t.nombre === 1 ? (complet ? E.ouvrir_fiche_une : E.retournez_une)
      : septiemeVisible && !vues.includes(6) ? E.retournez_septieme : complet ? E.ouvrir_fiche : E.retournez;
    fleches.hidden = t.nombre !== 1 || rien;
    if (rien) return;
    if (phase) {
      textes.replaceChildren(...textesPhase(t.choisies.slice(0, 3), vues));
      if (t.phaseVue) fin.replaceChildren(avis());
    } else {
      const debut = t.debutEtape;
      textes.replaceChildren(...dessinerLecture(Regles.lecture(T, {
        rangs: t.choisies.slice(debut), vues: vues.filter(p => p >= debut && p < 6).map(p => p - debut), theme: t.theme, personne: t.personne, quand: t.debut,
        passe: t.choisies.slice(0, debut), septiemeVue: !sept || vues.includes(6), prudence: t.avis === 'pas_vraiment', ombres: t.ombres.map(p => p - debut),
      }), voirFiche));
      if (t.toutVu) {
        fin.replaceChildren(el('div.marge', {}, champNotes(t.garde)), !garde.possible && el('p.marge', {}, E.pas_garde), bouton(E.retour_menu, accueil));
        tailler();
      }
    }
  }

  /** « Ce tirage vous parle-t-il ? » Après un « Non », un conseil et deux chemins. */
  function avis() {
    const donner = reponse => { t.avis = reponse; remplacer(ecranEventail); page.firstChild.classList.add('ecran'); };
    const boite = el('div.textes', { style: { alignItems: 'center', textAlign: 'center' } }, filet(),
      el('p.centre', {}, E.parle_question),
      el('div.choix-avis', {}, bouton(E.oui, () => donner('oui')), bouton(E.pas_vraiment, () => donner('pas_vraiment')), bouton(E.non, () => {
        t.avis = 'non';
        // Le conseil est tiré au hasard, mais reste le même pour ce tirage.
        const conseil = E.conseils_non[Math.floor(t.debut / 1000) % E.conseils_non.length];
        boite.replaceChildren(filet(), el('p', {}, `${E.non_entree} ${conseil}`), bouton(E.reformuler, accueil), bouton(E.quand_meme, () => donner('quand_meme')));
        boite.scrollIntoView({ block: 'end', behavior: 'smooth' });
      })));
    return boite;
  }

  const rang = el('div.rangee', {}, rangee.map((p, i) => el('div', {}, boite(p), el('span.nom', {}, noms[i]))));
  const ecran = el('div.lecture', {}, fleches,
    t.question && el('p.citation', {}, Regles.dire(E.citation, t.question)),
    sept && !phase && rappelPasse(t.choisies.slice(0, 3), voirFiche),
    rang, septieme, invite, textes, fin);
  // Une carte seule, encore de dos, se montre plus grande ; retournée, elle reprend sa place au-dessus du texte.
  function tailler() {
    const L = document.documentElement.clientWidth, H = innerHeight;
    const seule = rangee.length === 1 && !t.retournees.length;
    const l = seule ? Math.min(L * 0.8, H * 0.4) : largeurPlace(L, H, rangee.length);
    ecran.querySelectorAll('.rangee>div').forEach(b => { b.classList.toggle('seule', rangee.length === 1); b.style.width = l + 'px'; });
  }
  tailler();
  addEventListener('resize', tailler);
  nettoyer = () => removeEventListener('resize', tailler);
  ecrire();
  return ecran;
}

const textesPhase = (rangs, vues) => rangs.flatMap((r, place) => (!vues.includes(place) ? [] : [
  el('h2', { style: { color: T.cartes[r].couleur } }, `${E.places_passe[place]} — ${T.cartes[r].titre}`),
  el('p', {}, T.cartes[r].passe[place])]));

/** En haut de la réponse : les trois cartes du passé en petit, et leurs textes derrière un lien. */
function rappelPasse(rangs, voirFiche) {
  const textes = el('div.textes', { hidden: true }, textesPhase(rangs, [0, 1, 2]));
  const b = lien(E.revoir_phase, () => { textes.hidden = !textes.hidden; b.textContent = textes.hidden ? E.revoir_phase : E.cacher_phase; });
  return el('div.rappel', {}, el('span', {}, E.la_mise_en_phase),
    el('div.petites', {}, rangs.map(r => imageCarte('button', T.cartes[r], { onclick: () => voirFiche(T.cartes[r]) }))), b, textes);
}

/** Dessine les morceaux préparés par Regles.lecture. */
function dessinerLecture(morceaux, voirFiche) {
  const couleur = c => ({ style: { color: c } });
  return morceaux.flatMap(m => {
    switch (m.genre) {
      case 'prenom': return el('p.centre', {}, m.texte);
      case 'prudence': return el('p.centre.petit', {}, el('em', {}, m.texte));
      case 'maxime': return el('p.centre', couleur(m.couleur), m.texte);
      case 'maxime_resultante': return el('p.centre.petit', couleur(m.couleur), m.texte);
      case 'cote': return el('h2.or', { style: { textAlign: 'center' } }, m.texte);
      case 'nom': return el('h2', couleur(m.couleur), m.texte);
      case 'intertitre': return el('h2.or', {}, m.texte);
      case 'influence': case 'conseil': return el('p', {}, el('em', {}, m.texte));
      case 'mots': return el('p', {}, m.mots.map(x => (x.couleur ? el('em', couleur(x.couleur), x.texte) : x.texte)));
      case 'carte': return imageCarte('button', m.carte, { onclick: () => voirFiche(m.carte) });
      case 'question': return [filet(), el('p.centre.question', {}, m.texte)];
      case 'nombres': {
        const calculs = el('p.calculs', { hidden: true }, m.lignes.join('\n'));
        const b = lien(E.voir_nombres, () => { calculs.hidden = !calculs.hidden; b.textContent = calculs.hidden ? E.voir_nombres : E.cacher_nombres; });
        return [b, calculs];
      }
      default: return el('p', {}, m.texte);
    }
  });
}

/** La carte quitte sa place, grandit au milieu de l'écran en se retournant ; on la touche pour la reposer. */
let fermerEnGrand = () => {};
function enGrand(carte, sombre, depart, arrivee, fini) {
  const largeur = Math.min(innerWidth * 0.86, innerHeight * 0.8 * 2 / 3);
  const tourne = el('div.tourne', { style: { width: '100%' } }, imageCarte('div', null, { nom: '' }), imageCarte('div', carte, { sombre }));
  tourne.lastChild.classList.add('face');
  const boite = el('div', { style: { width: largeur + 'px' } }, tourne);
  const voile = el('div.en-grand', { tabIndex: -1, role: 'dialog', 'aria-label': carte.titre }, boite);
  const de = r => `translate(${r.left + r.width / 2 - innerWidth / 2}px,${r.top + r.height / 2 - innerHeight / 2}px) scale(${r.width / largeur})`;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anime = (e, images, duration) => e.animate(images, { duration: calme ? 1 : duration, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
  document.body.append(voile);
  page.inert = true;
  voile.focus();
  anime(voile, [{ background: 'rgba(0,0,0,0)' }, { background: 'rgba(0,0,0,.6)' }], 800);
  anime(boite, [{ transform: de(depart) }, { transform: 'none' }], 800);
  // La face est là avant que la carte ne tourne : sinon elle montrerait du vide.
  const retournement = anime(tourne, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], 1000);
  retournement.pause();
  Promise.race([precharger(fichier(carte)), new Promise(r => setTimeout(r, 4000))]).then(() => retournement.play());
  let repose = false;
  const finir = () => {
    if (!voile.isConnected) return;
    voile.remove();
    page.inert = false;
    fermerEnGrand = () => {};
    fini();
  };
  fermerEnGrand = finir;
  function reposer() {
    if (repose) return;
    repose = true;
    retournement.finish();
    anime(voile, [{ background: 'rgba(0,0,0,.6)' }, { background: 'rgba(0,0,0,0)' }], 450);
    anime(boite, [{ transform: 'none' }, { transform: de(arrivee()) }], 450).onfinish = finir;
  }
  voile.onclick = reposer;
  voile.onkeydown = e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); reposer(); } };
}

/** Les fiches : une carte par page, on glisse à gauche ou à droite. Un losange par carte dit où l'on en est. */
function ouvrirFiches({ cartes, ici }) {
  const pages = el('div.pages', {}, cartes.map(c => el('article.fiche', {},
    imageCarte('div', c),
    el('p.mots', {}, c.mots),
    el('p.maxime', { style: { color: c.couleur } }, c.message),
    c.rubriques.flatMap(r => [el('h2', { style: { color: c.couleur } }, r.titre), ...r.texte.split(/\n\s*\n/).map(p => el('p', {}, enGras(p)))]))));
  let n = cartes.indexOf(ici);
  const aller = (i, behavior = 'smooth') => pages.scrollTo({ left: i * pages.clientWidth, behavior });
  const reperes = el('nav.reperes', {}, cartes.length > 1 && cartes.map((c, i) => el('button', { 'aria-label': c.titre, onclick: () => aller(i) }, el('i'))));
  const gauche = el('button.cote.gauche', { 'aria-label': E.carte_precedente, onclick: () => aller(n - 1) }, icone('fleche'));
  const droite = el('button.cote.droite', { 'aria-label': E.carte_suivante, onclick: () => aller(n + 1) }, icone('fleche'));
  function marquer() {
    [...reperes.children].forEach((b, i) => b.setAttribute('aria-current', i === n));
    gauche.hidden = n === 0;
    droite.hidden = n === cartes.length - 1;
  }
  pages.addEventListener('scroll', () => {
    const i = Math.round(pages.scrollLeft / pages.clientWidth);
    if (i !== n) { n = i; marquer(); }
  }, { passive: true });
  const fiches = el('div.fiches', { tabIndex: -1, role: 'dialog', 'aria-label': ici.titre, onkeydown: e => {
    if (e.key === 'Escape') retour();
    else if (e.key === 'ArrowRight' && n < cartes.length - 1) aller(n + 1);
    else if (e.key === 'ArrowLeft' && n > 0) aller(n - 1);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') pages.children[n].scrollBy({ top: e.key === 'ArrowDown' ? 90 : -90 });
  } }, fleche(retour), pages, gauche, droite, reperes);
  document.body.append(fiches);
  page.inert = true;
  aller(n, 'instant');
  marquer();
  fiches.focus({ preventScroll: true });
}
/** Dans les textes, **les noms de cartes** en gras, *une remarque* en italique. */
const enGras = texte => texte.split('**').flatMap((bout, i) => {
  const mots = bout.split('*').map((m, j) => (j % 2 ? el('em', {}, m) : m));
  return i % 2 ? [el('b', {}, ...mots)] : mots;
});

// ---- Le journal ----
const enTete = t => {
  const quand = new Date(t.date).toLocaleString(localeDates(), { dateStyle: 'full', timeStyle: 'short' });
  return [t.prenom, t.theme && E[t.theme.toLowerCase()], quand].filter(Boolean).join(' · ');
};
/** Les dates à la façon du pays, si le navigateur est dans la langue du site. */
const localeDates = () => navigator.languages.find(l => l.startsWith(T.langue)) || T.langue;
const rangsDe = t => t.cartes.map(n => T.cartes.findIndex(c => c.numero === n));

ECRANS.journal = ({ message }) => {
  const fichierJournal = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const dire = texte => { haut().donnees.message = texte; afficher(); };
    try {
      const lus = JSON.parse(await fichierJournal.files[0].text());
      if (!Array.isArray(lus) || (lus.length && !lus.some(bonTirage))) throw 0;
      const nouveaux = lus.filter(bonTirage).filter(t => !journal.trouver(t.date));
      journal.tirages = [...journal.tirages, ...nouveaux].sort((a, b) => b.date - a.date);
      journal.ecrire();
      dire(Regles.dire(E.journal_repris, nouveaux.length));
    } catch { dire(E.journal_refuse); }
  } });
  function enregistrer() {
    const adresse = URL.createObjectURL(new Blob([JSON.stringify(journal.tirages, null, 1)], { type: 'application/json' }));
    el('a', { href: adresse, download: 'etoile-du-passeur-journal.json' }).click();
    setTimeout(() => URL.revokeObjectURL(adresse), 10000);
  }
  const vide = !journal.tirages.length;
  return el('div.page.haut', {}, fleche(retour), el('h1', {}, E.journal),
    message && el('p', { role: 'status', style: { marginTop: '10px', color: 'var(--or)' } }, message),
    vide && el('p', { style: { margin: '24px 0' } }, el('em', {}, E.journal_vide)),
    journal.tirages.map(t => {
      const cartes = rangsDe(t).map(r => T.cartes[r]), sombre = i => (t.ombres || []).includes(i);
      return el('button.ligne-journal', { onclick: () => ouvrir('garde', { date: t.date }) }, filet(),
        el('span.quand', {}, enTete(t)),
        el('span.images' + (cartes.length > 3 ? '.six' : ''), {}, cartes.map((c, i) => imageCarte('span', c, { sombre: sombre(i), nom: '' }))),
        t.question && el('b', {}, t.question),
        cartes.map((c, i) => (sombre(i) ? Regles.dire(E.ombre_entre, c.titre) : c.titre)).join(' · '));
    }),
    filet(),
    !vide && el('p.etroit', { style: { fontSize: '.88rem' } }, garde.possible ? E.journal_garde : E.pas_garde),
    !vide && lien(E.enregistrer_journal, enregistrer),
    lien(E.reprendre_journal, () => fichierJournal.click()), fichierJournal);
};

/** Un champ qui s'enregistre tout seul dans le tirage du journal, à chaque lettre. */
function champJournal(balise, titre, date, nom) {
  const champ = el(balise, { maxLength: 5000 });
  champ.value = journal.trouver(date)?.[nom] || '';
  champ.addEventListener('input', () => journal.noter(date, { [nom]: champ.value.trim() }));
  return el('label.champ', {}, titre, champ);
}
const champNotes = date => champJournal('textarea', E.vos_notes, date, 'notes');

/** Un tirage du journal : ses cartes, la lecture, la question et les observations. */
ECRANS.garde = ({ date }) => {
  const t = journal.trouver(date);
  const rangs = rangsDe(t), sept = rangs.length === Regles.SEPT, debut = sept ? 3 : 0, ombres = t.ombres || [];
  const cartes = rangs.map(r => T.cartes[r]);
  const toutes = [...new Set([...cartes, Regles.carteResultante(T.cartes, cartes)].filter(Boolean))];
  const voirFiche = carte => ouvrir('fiches', { cartes: toutes, ici: carte });
  const demande = el('dialog', {}, el('h2', {}, E.supprimer_question), el('p', {}, E.supprimer_detail),
    el('div', {}, lien(E.garder, () => demande.close()),
      el('button.lien.supprimer', { onclick: () => { demande.close(); journal.supprimer(date); retour(); } }, E.supprimer)));
  const l = largeurPlace(Math.min(document.documentElement.clientWidth, 480), innerHeight, rangs.length === 1 ? 1 : 3);
  return el('div.lecture', { style: { paddingTop: '60px' } }, fleche(retour),
    el('p.quand', { style: { textAlign: 'center', padding: '0 22px' } }, enTete(t)),
    sept && rappelPasse(rangs.slice(0, 3), voirFiche),
    el('div.rangee', {}, cartes.slice(debut).map((c, i) => el('div', { style: { width: l + 'px' } },
      imageCarte('button', c, { sombre: ombres.includes(i + debut), onclick: () => voirFiche(c) })))),
    el('div.textes', {}, dessinerLecture(Regles.lecture(T, {
      rangs: rangs.slice(debut), vues: rangs.slice(debut).map((_, i) => i), theme: t.theme || null, personne: { prenom: t.prenom, naissance: t.naissance },
      quand: t.date, passe: rangs.slice(0, debut), ombres: ombres.map(p => p - debut),
    }), voirFiche)),
    el('div.marge', {}, champJournal('input', E.votre_question, date, 'question')),
    el('div.marge', {}, champNotes(date)),
    el('button.lien.supprimer', { onclick: () => demande.showModal() }, E.supprimer_tirage), demande);
};

// ---- Les réglages ----
ECRANS.reglages = () => {
  const interrupteur = (nom, cle, apres) => {
    const b = el('button.reglage', { role: 'switch', 'aria-checked': String(reglages[cle]), onclick: () => {
      regler({ [cle]: !reglages[cle] });
      b.setAttribute('aria-checked', String(reglages[cle]));
      apres?.();
    } }, el('span', {}, nom), el('span.levier'));
    return b;
  };
  const effacer = lien(E.effacer_date, () => { regler({ naissance: '' }); champ.querySelector('input').value = ''; effacer.hidden = true; });
  effacer.hidden = !reglages.naissance;
  const champ = champDate(E.votre_naissance, reglages.naissance, d => { regler({ naissance: d }); effacer.hidden = !d; });
  return el('div.page', {}, fleche(retour), el('h1', {}, E.reglages), filet(),
    el('p.etroit', { style: { marginBottom: '14px' } }, E.naissance_pourquoi), champ, effacer, filet(),
    interrupteur(E.musique, 'musique', () => musique.accorder()),
    interrupteur(E.animation_melange, 'animation'),
    ANGLAIS && el('div.reglage', { role: 'radiogroup', 'aria-label': E.choix_langue }, el('span', {}, E.choix_langue),
      [['fr', 'Français'], ['en', 'English']].map(([code, nom]) =>
        el('button.langue', { role: 'radio', lang: code, 'aria-checked': String(T.langue === code), onclick: () => { regler({ langue: code }); parler(code).then(() => afficher()); } }, nom))),
    filet(), lien(E.a_propos, () => ouvrir('a_propos')));
};

ECRANS.a_propos = () => el('div.page', {}, fleche(retour), el('h1', {}, E.a_propos), filet(),
  el('h2.titre', {}, E.app_name),
  [E.a_propos_oracle, E.a_propos_runes, E.a_propos_donnees, E.a_propos_installer, E.a_propos_auteur].map(t => el('p.etroit', { style: { marginTop: '16px' } }, t)),
  filet(), el('a.lien', { href: T.langue === 'fr' ? 'index.html' : 'en.html' }, E.autres_applis));

// ---- La langue, et l'ouverture ----
const langues = {};
function parler(code) {
  langues[code] ??= new Promise((oui, non) => document.head.append(el('script', { src: `etoile/textes-${code}.js`, onload: () => oui(window.TEXTES), onerror: non })));
  return langues[code].then(textes => {
    T = textes;
    E = T.ecrans;
    document.documentElement.lang = T.langue;
    document.title = E.app_name;
    document.querySelector('meta[name=description]').content = E.description;
  });
}
const voulue = reglages.langue || (navigator.languages.some(l => l.startsWith('fr')) ? 'fr' : 'en');
garde.ecrire('reglages', reglages); // dit tout de suite si ce navigateur sait garder
parler(ANGLAIS ? voulue : 'fr').then(() => {
  pile.push({ nom: 'accueil', donnees: {} });
  history.replaceState({ n: 1 }, '');
  afficher();
  hors_ligne();
});

/** Sans Internet : la page se garde toute seule ; posée sur l'écran d'accueil, elle prend aussi toutes les images. */
async function hors_ligne() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  try {
    await navigator.serviceWorker.register('etoile-sw.js', { scope: './etoile.html' });
    if (!matchMedia('(display-mode: standalone)').matches && !navigator.standalone) return;
    await navigator.serviceWorker.ready;
    for (const c of T.cartes) for (const f of [fichier(c), fichier(c, 'bande_')]) await fetch(f).catch(() => {});
  } catch { /* sans ce service, le site marche, mais seulement avec Internet */ }
}
