'use strict';
/* Les règles du tirage et de la lecture, sans rien dessiner. Elles suivent celles de l'application Android
   (Numerologie.kt, Tirage.kt, Lecture.kt) : un changement se fait des deux côtés. */
const Regles = (() => {
  const CHANCE_OMBRE = 0.2; // une carte de la question sur cinq est côté ombre
  const SEPT = 6; // le tirage à sept cartes : six cartes choisies, la septième naît d'elles

  // ---- La numérologie ----
  const chiffres = n => [...String(n)].map(Number);
  const somme = liste => liste.reduce((a, b) => a + b, 0);
  function etapes(n) {
    const liste = [n];
    while (liste.at(-1) > 9) liste.push(somme(chiffres(liste.at(-1))));
    return liste;
  }
  const reduire = n => etapes(n).at(-1);
  const suite = n => etapes(n).join(' → ');

  /** Une date « 1962-09-26 » → {a, m, j}. */
  function lireDate(texte) {
    const [a, m, j] = texte.split('-').map(Number);
    return { a, m, j };
  }
  const chiffresDeNaissance = n => [...`${String(n.j).padStart(2, '0')}${String(n.m).padStart(2, '0')}${n.a}`].map(Number);
  const cheminDeVie = n => reduire(somme(chiffresDeNaissance(n)));
  const sommeAnnee = (n, jour) => somme([...chiffres(n.j), ...chiffres(n.m), ...chiffres(jour.a)]);
  const anneePersonnelle = (n, jour) => reduire(sommeAnnee(n, jour));
  const moisPersonnel = (n, jour) => reduire(anneePersonnelle(n, jour) + jour.m);
  const chiffre = carte => reduire(carte.nombre);

  const paire = (a, b) => [a, b].sort((x, y) => x - y).join('-');
  const ACCORDS = new Set(['1-3', '1-4', '1-5', '1-8', '2-3', '2-4', '2-6', '2-7', '3-5', '3-6', '4-8', '5-9', '6-7', '7-9', '8-9']);
  const TENSIONS = new Set(['1-2', '1-7', '1-9', '2-5', '3-7', '4-5', '4-9', '5-6', '5-7', '7-8']);
  // Côté ombre, une tension est une aide ; pas pour ces couples (carte, mois).
  const MOIS_SANS_AIDE = new Set(['9-1', '5-2', '4-9', '5-6', '7-8']);
  // Cartes (numéros de rangement) dont le chiffre dit autre chose que leur texte.
  const SANS_MOIS_LUMIERE = new Set([20, 22, 34, 35, 42]);
  const SANS_MOIS_OMBRE = new Set([1, 2, 3, 7, 8, 12, 20, 31, 36, 37, 39]);
  const SANS_CHEMIN_OMBRE = new Set([1, 36]);
  const PLURIELS = new Set([15, 22, 36]); // les Jumeaux, les Corbeaux, les Dés

  function relation(carte, mois) {
    if (carte === mois) return 'miroir';
    if (ACCORDS.has(paire(carte, mois))) return 'accord';
    if (TENSIONS.has(paire(carte, mois))) return 'tension';
    return 'neutre';
  }

  // ---- Les phrases ----
  const remplacer = (texte, cle, valeur) => texte.split(cle).join(valeur);
  const majuscule = t => t.charAt(0).toUpperCase() + t.slice(1);
  /** « L'Aube » devient « l'Aube » au milieu d'une phrase, et « The Seer », « the Seer ». */
  const enMinuscule = titre => (/^(L'|La |Le |Les |The )/.test(titre) ? titre.charAt(0).toLowerCase() + titre.slice(1) : titre);
  /** {a|b} donne a au singulier, b au pluriel. */
  const tournure = (T, cle, pluriel = false) =>
    T.numerologie.tournures[cle][0].replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, a, b) => (pluriel ? b : a));

  function ligneChemin(T, chemin, sombre, pluriel, precedente) {
    if (precedente != null) return remplacer(tournure(T, 'chemin_reprise', pluriel), '{précédente}', precedente);
    return remplacer(tournure(T, 'chemin', pluriel), '{chemin}', T.numerologie[sombre ? 'cheminOmbre' : 'chemin'][chemin - 1]);
  }

  function ligneOmbre(T, carte, mois, chemin, pluriel, sansMois, precedente, precedenteMois) {
    if (carte === chemin) return ligneChemin(T, chemin, true, pluriel, precedente);
    const lien = relation(carte, mois);
    if (sansMois || lien === 'neutre') return null;
    if (precedenteMois != null) return remplacer(tournure(T, 'reprise_ombre', pluriel), '{précédente}', precedenteMois);
    const dit = lien === 'tension' && MOIS_SANS_AIDE.has(`${carte}-${mois}`) ? 'accord' : lien;
    return remplacer(tournure(T, 'ombre_' + dit, pluriel), '{garde}', T.numerologie.carteGarde[carte - 1]);
  }

  // ---- Les cartes entre elles ----
  /** La carte résultante : celle dont le nombre est la somme des cartes tirées, moins 50 autant qu'il faut ; rien pour une seule. */
  function carteResultante(cartes, tirees) {
    if (tirees.length < 2) return null;
    const nombre = ((somme(tirees.map(c => c.nombre)) - 1) % 50) + 1;
    return cartes.find(c => c.nombre === nombre);
  }

  function elementsDuTirage(T, elements) {
    if (elements.length !== 3) return [];
    const E = T.elements;
    const compte = new Map();
    elements.forEach(e => compte.set(e, (compte.get(e) || 0) + 1));
    const [premier, fois] = [...compte].reduce((a, b) => (b[1] > a[1] ? b : a));
    if (fois === 3) return [E.un[premier]];
    if (fois === 2) {
      const autre = [...compte.keys()].find(e => e !== premier);
      const deux = [premier, autre].sort().join(' ');
      const opposes = { 'Eau Feu': 'Feu et Eau', 'Air Terre': 'Air et Terre' }[deux];
      return [E.domine[premier], ...(opposes ? [E.opposes[opposes]] : [])];
    }
    return [E.manque[['Feu', 'Eau', 'Air', 'Terre'].find(e => !compte.has(e))]];
  }

  function resume(T, numeros, graine, ombres) {
    const [j, a, d] = numeros.map((n, place) => T.resume[ombres.includes(place) ? 'ombres' : 'cartes'][n]);
    let phrase = T.resume.tournures[graine % T.resume.tournures.length];
    phrase = remplacer(remplacer(phrase, '{Joue}', majuscule(j[0])), '{joue}', j[0]);
    phrase = remplacer(remplacer(phrase, '{Aide}', majuscule(a[1])), '{aide}', a[1]);
    return `${remplacer(phrase, '{dessine}', d[2])} ${d[3]}`;
  }

  // ---- Une carte ----
  const CLES_THEMES = { AMOUR: 'En amour', TRAVAIL: 'Au travail', ARGENT: 'Côté argent', CHEMIN: 'Chemin intérieur' };
  /** Une rubrique de la fiche, par son nom français (« cle » : il reste le même en anglais). */
  const rubrique = (carte, cle) => carte.rubriques.find(r => (r.cle || r.titre) === cle);
  const surLeTheme = (carte, theme, sombre) => (sombre && carte.ombresTheme[theme]) || rubrique(carte, CLES_THEMES[theme]).texte;
  const questionFinale = (carte, theme, sombre) =>
    (sombre && carte.ombresQuestions[theme || 'SANS']) || (theme && carte.questions[theme]) || rubrique(carte, 'Conseil').texte;

  /** Un texte à trous : « %1$s » et « %1$d » reçoivent les valeurs, dans l'ordre. */
  const dire = (texte, ...valeurs) => texte.replace(/%(?:(\d)\$)?[sd]/g, (_, n) => valeurs[(n || 1) - 1]);

  /** « Voir les nombres » : le détail des calculs. */
  function calculs(T, cartes, tirees, toutes, naissance, jour) {
    const E = T.ecrans, lignes = [];
    const mois = naissance && moisPersonnel(naissance, jour);
    const chemin = naissance && cheminDeVie(naissance);
    if (naissance) {
      const s = chiffresDeNaissance(naissance);
      lignes.push(`${E.chemin_de_vie}${E.deux_points}${s.join('+')} = ${suite(somme(s))}`);
      const groupes = [naissance.j, naissance.m, jour.a].map(n => chiffres(n).join('+')).join(' + ');
      lignes.push(`${dire(E.annee_personnelle, jour.a)}${E.deux_points}${groupes} = ${suite(sommeAnnee(naissance, jour))}`);
      const annee = anneePersonnelle(naissance, jour);
      const nomMois = new Date(jour.a, jour.m - 1, 1).toLocaleDateString(T.langue, { month: 'long' });
      lignes.push(`${dire(E.mois_personnel, nomMois)}${E.deux_points}${annee} + ${jour.m} = ${suite(annee + jour.m)}`);
    }
    for (const carte of tirees) {
      let ligne = `${carte.titre} ${suite(carte.nombre)}`;
      if (naissance) {
        ligne += ' · ' + dire(E.face_au_mois, mois, E[relation(chiffre(carte), mois)]);
        if (chiffre(carte) === chemin) ligne += ' · ' + E.echo;
      }
      lignes.push(ligne);
    }
    const f = carteResultante(cartes, toutes);
    if (f) {
      const s = somme(toutes.map(c => c.nombre));
      const retraits = s > 50 ? ' − 50'.repeat(Math.floor((s - 1) / 50)) + ` = ${f.nombre}` : '';
      lignes.push(`${E.carte_filigrane}${E.deux_points}${toutes.map(c => c.nombre).join(' + ')} = ${s}${retraits}${E.deux_points}${f.titre}`);
    }
    return lignes;
  }

  /**
   * La lecture d'un tirage, en morceaux à dessiner dans l'ordre : {genre, texte, couleur…}.
   * [rangs] : les cartes ; [vues] : les places déjà retournées ; [ombres] : celles côté ombre ; [quand] : le moment du tirage (ms) ;
   * [personne] : {prenom, naissance} ; [passe] : les trois cartes du passé d'un tirage à sept cartes ;
   * [septiemeVue] : la fin attend que la septième carte soit retournée ; [prudence] : la mise en phase n'a « pas vraiment » parlé.
   */
  function lecture(T, { rangs, vues, theme = null, personne = {}, quand, passe = [], septiemeVue = true, prudence = false, ombres = [] }) {
    const E = T.ecrans, cartes = T.cartes, morceaux = [];
    const mettre = (genre, reste) => morceaux.push({ genre, ...reste });
    const noms = rangs.length === 1 ? [E.votre_carte] : E.places;
    const d = new Date(quand), jour = { a: d.getFullYear(), m: d.getMonth() + 1 };
    const naissance = personne.naissance ? lireDate(personne.naissance) : null;
    const mois = naissance && moisPersonnel(naissance, jour);
    const chemin = naissance && cheminDeVie(naissance);
    const tirees = rangs.map(r => cartes[r]);
    const chiffresCartes = tirees.map(chiffre);
    const graine = Math.floor(quand / 1000) % 997;
    const toutVu = rangs.length > 0 && vues.length === rangs.length && septiemeVue;
    const places = rangs.map((_, i) => i);
    const sombre = p => ombres.includes(p);
    const sansMois = p => (sombre(p) ? SANS_MOIS_OMBRE : SANS_MOIS_LUMIERE).has(tirees[p].numero);
    const muette = p => sombre(p) && chiffresCartes[p] === chemin && SANS_CHEMIN_OMBRE.has(tirees[p].numero);
    const pluriel = p => PLURIELS.has(tirees[p].numero);

    // Les cartes côté lumière liées au mois, par relation : elles tiennent en une seule phrase.
    const auMois = { accord: [], miroir: [], tension: [], neutre: [] };
    if (naissance) places.filter(p => vues.includes(p) && !sombre(p) && !sansMois(p)).forEach(p => auMois[relation(chiffresCartes[p], mois)].push(p));
    // Les lignes à part : les cartes côté ombre, et celles qui rejoignent le chemin de vie.
    const lignes = places.map(p => {
      if (!naissance || !vues.includes(p) || muette(p)) return null;
      const c = chiffresCartes[p];
      const semblables = places.slice(0, p).filter(q => vues.includes(q) && !muette(q) && chiffresCartes[q] === c && sombre(q) === sombre(p));
      const nom = q => (q === undefined ? null : enMinuscule(tirees[q].titre));
      if (sombre(p)) return ligneOmbre(T, c, mois, chemin, pluriel(p), sansMois(p), nom(semblables[0]), nom(semblables.find(q => !sansMois(q))));
      return c === chemin ? ligneChemin(T, chemin, false, pluriel(p), nom(semblables[0])) : null;
    });

    if (personne.prenom) mettre('prenom', { texte: dire(E.tirage_de, personne.prenom) });
    if (prudence) mettre('prudence', { texte: E.prudence });
    places.filter(p => vues.includes(p)).forEach(p => {
      const carte = tirees[p], o = sombre(p);
      if (rangs.length === 1) {
        mettre('maxime', { texte: carte.message, couleur: carte.couleur });
        if (o) mettre('cote', { texte: E.cote_ombre });
        // Côté ombre, le texte de l'ombre reste même avec un thème : le passage du thème ne dit pas le piège de la carte.
        if (!theme || o) mettre('texte', { texte: rubrique(carte, o ? 'Ombre' : 'Lumière').texte });
      } else {
        mettre('nom', { texte: `${noms[p]} — ${o ? dire(E.cote_ombre_de, carte.titre) : carte.titre}`, couleur: carte.couleur });
        mettre('texte', { texte: (o ? carte.ombres : carte.places)[p] });
      }
      if (theme) mettre('mots', { mots: [{ texte: `${rubrique(carte, CLES_THEMES[theme]).titre}. `, couleur: carte.couleur }, { texte: surLeTheme(carte, theme, o) }] });
    });
    if (!toutVu) return morceaux;

    // Avec les cartes du passé, les rapprochements et la carte résultante comptent les six.
    const toutes = [...passe.map(r => cartes[r]), ...tirees];
    const numeros = new Set(toutes.map(c => c.numero));
    const deja = new Set();
    const ensemble = T.paires
      .filter(p => numeros.has(p.a) && numeros.has(p.b))
      // Une carte de la question au moins, et aucune côté ombre : les phrases sont écrites pour le côté lumière.
      .filter(p => tirees.some(c => c.numero === p.a || c.numero === p.b))
      .filter(p => !places.some(i => sombre(i) && (tirees[i].numero === p.a || tirees[i].numero === p.b)))
      .filter(p => !deja.has(paire(p.a, p.b)) && deja.add(paire(p.a, p.b)))
      .slice(0, passe.length ? 2 : undefined);
    const elements = elementsDuTirage(T, tirees.map(c => c.element));
    if (elements.length) {
      mettre('intertitre', { texte: E.les_elements });
      mettre('texte', { texte: elements.join(' ') });
    }
    const placeInfluence = rangs.length > 1 ? tirees.findIndex(c => c.influence.length) : -1;
    if (ensemble.length || placeInfluence >= 0) {
      mettre('intertitre', { texte: E.cartes_entre_elles });
      if (placeInfluence >= 0) mettre('influence', { texte: '✦ ' + tirees[placeInfluence].influence[sombre(placeInfluence) ? 1 : 0] });
      for (const p of ensemble) {
        const titre = n => toutes.find(c => c.numero === n).titre;
        mettre('texte', { texte: `${titre(p.a)} ${E.et} ${enMinuscule(titre(p.b))}${E.deux_points}${p.texte}` });
      }
    }
    const f = carteResultante(cartes, toutes);
    if (f) {
      const sept = passe.length > 0, dedans = toutes.includes(f);
      mettre('intertitre', { texte: E.carte_filigrane });
      mettre('carte', { carte: f });
      mettre('maxime_resultante', { texte: f.message, couleur: f.couleur });
      mettre('texte', { texte: dire(E[(sept ? 'septieme_' : 'filigrane_') + (dedans ? 'dedans' : 'cachee')], enMinuscule(f.titre)) });
      mettre('texte', { texte: sept ? f.septieme : f.filigrane });
      if (sept) mettre('conseil', { texte: rubrique(f, 'Conseil').texte });
    }
    if (naissance) {
      mettre('intertitre', { texte: E.numerologie });
      mettre('texte', { texte: `${T.numerologie.annees[anneePersonnelle(naissance, jour) - 1]} ${T.numerologie.mois[mois - 1]}` });
      const liens = ['accord', 'miroir', 'tension'].filter(r => auMois[r].length);
      if (liens.length) {
        const mots = [{ texte: '☾ ' + tournure(T, 'mois') }];
        liens.forEach((lien, i) => {
          if (i) mots.push({ texte: ', ' + tournure(T, lien === 'tension' ? 'mois_mais' : 'mois_et') });
          const ici = auMois[lien];
          ici.forEach((p, k) => {
            mots.push({ texte: k === 0 ? ' ' : k === ici.length - 1 ? ` ${E.et} ` : ', ' });
            mots.push({ texte: enMinuscule(tirees[p].titre), couleur: tirees[p].couleur });
          });
          mots.push({ texte: ' ' + tournure(T, 'mois_' + lien, ici.length > 1 || pluriel(ici[0])) });
        });
        mots.push({ texte: '.' });
        mettre('mots', { mots });
      }
      lignes.forEach((ligne, p) => {
        if (ligne == null) return;
        // Une carte côté ombre qui rejoint le chemin de vie : son texte dit déjà « par son côté ombre ».
        const o = sombre(p) && chiffresCartes[p] !== chemin;
        mettre('mots', { mots: [{ texte: '☾ ' }, { texte: tirees[p].titre, couleur: tirees[p].couleur }, { texte: (o ? E.cote_ombre_virgule : '') + ' ' + ligne }] });
      });
    }
    mettre('nombres', { lignes: calculs(T, cartes, tirees, toutes, naissance, jour) });
    if (rangs.length >= 3) {
      mettre('intertitre', { texte: E.en_resume });
      mettre('texte', { texte: resume(T, tirees.slice(-3).map(c => c.numero), graine, ombres) });
    }
    // La question finale est celle de la carte du milieu ; si son conseil vient d'être lu sous la septième carte, celle de la dernière.
    const milieu = Math.floor(rangs.length / 2);
    const conseilDejaLu = !theme && passe.length > 0 && tirees[milieu] === f;
    const finale = conseilDejaLu ? rangs.length - 1 : milieu;
    mettre('question', { texte: questionFinale(tirees[finale], theme, sombre(finale)) });
    return morceaux;
  }

  // ---- Le hasard ----
  function hasard(n) {
    // Le générateur du navigateur le plus sûr ; les valeurs en trop sont rejetées, pour que chaque carte ait la même chance.
    const t = new Uint32Array(1), limite = Math.floor(2 ** 32 / n) * n;
    do crypto.getRandomValues(t); while (t[0] >= limite);
    return t[0] % n;
  }
  function melanger(liste) {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i--) {
      const k = hasard(i + 1);
      [l[i], l[k]] = [l[k], l[i]];
    }
    return l;
  }

  /** Un tirage en cours. [nombre] : 1, 3 ou SEPT. Une étape choisit une ou trois cartes ; sept cartes en ont deux. */
  class Tirage {
    constructor(taille, nombre, theme, personne, question) {
      Object.assign(this, { nombre, theme, personne, question, debut: Date.now(), choisies: [], places: [], retournees: [], avis: '', garde: 0 });
      this.paquet = melanger(Array.from({ length: taille }, (_, i) => i));
      this.ombres = (this.sept ? [3, 4, 5] : Array.from({ length: nombre }, (_, i) => i)).filter(() => hasard(1000) < CHANCE_OMBRE * 1000);
    }
    get sept() { return this.nombre === SEPT; }
    get accepte() { return this.avis === 'oui' || this.avis === 'pas_vraiment' || this.avis === 'quand_meme'; }
    get phase() { return this.sept && !this.accepte; }
    get debutEtape() { return this.sept && this.accepte ? 3 : 0; }
    get aChoisir() { return this.sept ? 3 : this.nombre; }
    get complet() { return this.choisies.length === this.debutEtape + this.aChoisir; }
    get phaseVue() { return this.sept && [0, 1, 2].every(p => this.retournees.includes(p)); }
    get toutVu() { return this.retournees.length === (this.sept ? 7 : this.nombre); }
    /** La carte posée à [place] ; la place 6 est la septième, née des six autres. */
    rangDe(place, cartes) {
      return place < this.choisies.length ? this.choisies[place] : cartes.indexOf(carteResultante(cartes, this.choisies.map(r => cartes[r])));
    }
    libre(place) { return !this.places.includes(this.debutEtape + place); }
    placeDe(carte) {
      const i = this.choisies.indexOf(carte);
      return i < 0 ? -1 : this.places[i] - this.debutEtape;
    }
    /** Pose [carte] à [place] (comptée dans l'étape) si elle est libre, sinon à la première place libre. */
    choisir(carte, place = -1) {
      if (this.complet || this.choisies.includes(carte)) return;
      let p = 0;
      if (place >= 0 && this.libre(place)) p = place;
      else while (!this.libre(p)) p++;
      p += this.debutEtape;
      const i = this.places.filter(q => q < p).length;
      this.choisies.splice(i, 0, carte);
      this.places.splice(i, 0, p);
    }
    retourner(place) { if (!this.retournees.includes(place)) this.retournees.push(place); }
  }

  return { SEPT, Tirage, lecture, carteResultante, dire, hasard, melanger, rubrique };
})();
if (typeof module !== 'undefined') module.exports = Regles;
