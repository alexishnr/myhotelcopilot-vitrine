const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
const app = local ? 'http://app.localhost:5194' : 'https://app.myhotelcopilot.com';
if (local) {
  document.querySelectorAll('a[href="https://app.myhotelcopilot.com/connexion"]').forEach(link => {
    link.href = app + '/connexion';
  });
}
document.querySelector('.vitrine-menu nav').addEventListener('click', event => {
  if (event.target.closest('a')) event.currentTarget.closest('details').open = false;
});
const form = document.querySelector('#demo form');
const status = document.getElementById('reponse');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = 'Envoi en cours…';
  status.hidden = true;
  try {
    const response = await fetch('/api/demandes-demo.php', {
      method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))), signal: AbortSignal.timeout(15000)
    });
    const data = await response.json();
    if (!response.ok || typeof data.dejaRecue !== 'boolean') throw new Error(data.message || 'Impossible de valider la demande.');
    status.className = 'vitrine-succes';
    status.textContent = data.dejaRecue ? 'Une demande pour cet hôtel a déjà été reçue.' : 'Votre demande a bien été enregistrée. Nous vous contacterons par e-mail pour convenir d’un créneau.';
    form.reset();
  } catch (error) {
    status.className = 'vitrine-erreur';
    status.textContent = error instanceof TypeError || error.name === 'TimeoutError' || error instanceof SyntaxError
      ? 'L’envoi est momentanément indisponible. Réessayez dans quelques instants.' : error.message;
  } finally {
    status.hidden = false;
    button.disabled = false;
    button.textContent = 'Envoyer ma demande';
  }
});


/* ===== Effets de scroll (vitrine) ===== */
const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/*1. Revelation mot a mot — progressive enhancement :
   le texte reste lisible si le JS ne s execute pas. */
const paraProbleme = document.querySelector('.vitrine-probleme p');
if (paraProbleme && !mouvementReduit) {
  const mots = paraProbleme.textContent.trim().split(/\s+/);
  paraProbleme.textContent = '';
  paraProbleme.setAttribute('data-mots', '');
  mots.forEach((mot, i) => {
    const span = document.createElement('span');
    span.className = 'vitrine-mot';
    span.textContent = mot;
    paraProbleme.append(span);
    if (i < mots.length - 1) paraProbleme.append(' ');
  });
}

/*2. Sommaire : section active = derniere dont le haut a depasse40 % de l ecran. */
const liensSommaire = Array.from(document.querySelectorAll('.vitrine-sommaire a'));
const sectionsSommaire = liensSommaire
  .map(a => document.querySelector(a.getAttribute('href')))
  .filter(Boolean);

let enAttente = false;
const majMots = (para, cible) => {
  const r = cible.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const progression = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.75)));
  const liste = para.querySelectorAll('.vitrine-mot');
  const visibles = Math.round(progression * liste.length);
  liste.forEach((mot, i) => {
    if (i < visibles) mot.setAttribute('data-vu', '');
    else mot.removeAttribute('data-vu');
  });
};
const majSommaire = () => {
  if (!sectionsSommaire.length) return;
  const seuil = (window.innerHeight || 1) * 0.4;
  let actif = sectionsSommaire[0];
  sectionsSommaire.forEach(section => {
    if (section.getBoundingClientRect().top <= seuil) actif = section;
  });
  liensSommaire.forEach(a => {
    const cible = document.querySelector(a.getAttribute('href'));
    if (cible && cible === actif) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
};
const peindre = () => {
  enAttente = false;
  if (paraProbleme && !mouvementReduit && paraProbleme.hasAttribute('data-mots')) {
    majMots(paraProbleme, paraProbleme.closest('.vitrine-probleme'));
  }
  majSommaire();
};
const demanderPeinture = () => {
  if (enAttente) return;
  enAttente = true;
  requestAnimationFrame(peindre);
};
window.addEventListener('scroll', demanderPeinture, { passive: true });
window.addEventListener('resize', demanderPeinture, { passive: true });
demanderPeinture();

/*3. Apparition des blocs au fil du scroll (desktop et mobile).
   Les classes ne sont posees que si le JS tourne : sans JS, tout reste lisible. */
if (!mouvementReduit && 'IntersectionObserver' in window) {
  const blocs = document.querySelectorAll([
    '.vitrine-titre',
    '.vitrine-modules > article',
    '.vitrine-copilote',
    '#equipes .vitrine-equipes > div',
    '#equipes dl > div',
    '.vitrine-jour li',
    '.vitrine-fondateur',
    '#tarifs table',
    '.vitrine-faq details',
    '.vitrine-demo-grille > div'
  ].join(', '));
  const observateur = new IntersectionObserver(entrees => {
    entrees.forEach(entree => {
      if (!entree.isIntersecting) return;
      entree.target.classList.add('vitrine-anime-vu');
      observateur.unobserve(entree.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  blocs.forEach((bloc, i) => {
    bloc.classList.add('vitrine-anime');
    bloc.style.transitionDelay = ((i % 4) * 70) + 'ms';
    observateur.observe(bloc);
  });
}

/* L’aperçu reste silencieux. Le film n’est chargé qu’à la demande. */
const film = document.querySelector('.film');
const presentation = document.getElementById('presentation');
if (film && presentation && typeof presentation.showModal === 'function') {
  const ouvrir = film.querySelector('.film-ouvrir');
  const apercu = film.querySelector('video');
  const pause = film.querySelector('button');
  const video = presentation.querySelector('video');
  const mouvement = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let suspendu = false;
  ouvrir.setAttribute('aria-haspopup', 'dialog');
  ouvrir.setAttribute('aria-controls', presentation.id);

  function actualiserApercu() {
    if (!visible || suspendu || document.hidden || presentation.open ||
        mouvement.matches || navigator.connection?.saveData) {
      apercu.pause();
      return;
    }
    if (!apercu.src) {
      const av1 = apercu.dataset.av1;
      apercu.src = av1 && apercu.canPlayType('video/mp4; codecs="av01.0.04M.08"') === 'probably'
        ? av1 : apercu.dataset.src;
    }
    apercu.play().catch(() => { /* La vignette reste cliquable. */ });
  }
  apercu.addEventListener('error', () => {
    if (apercu.dataset.av1 && apercu.src === new URL(apercu.dataset.av1, document.baseURI).href) {
      apercu.src = apercu.dataset.src;
      actualiserApercu();
    }
  });
  apercu.addEventListener('playing', () => { pause.hidden = false; });
  pause.addEventListener('click', () => {
    suspendu = !suspendu;
    pause.classList.toggle('en-pause', suspendu);
    pause.setAttribute('aria-label', suspendu ? 'Reprendre l’aperçu' : 'Mettre l’aperçu en pause');
    actualiserApercu();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entree]) => {
      visible = entree.isIntersecting;
      actualiserApercu();
    }).observe(film);
  }
  document.addEventListener('visibilitychange', actualiserApercu);
  mouvement.addEventListener('change', () => {
    pause.hidden = mouvement.matches || !apercu.src;
    actualiserApercu();
  });

  ouvrir.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Le format est choisi une fois à l’ouverture pour garder la lecture en cas de rotation.
    const telephone = Math.min(screen.width, screen.height) < 600 &&
      (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches);
    const portrait = telephone && Boolean(ouvrir.dataset.portrait);
    const source = portrait ? ouvrir.dataset.portrait : ouvrir.href;
    presentation.classList.toggle('portrait', portrait);
    presentation.querySelector('p a').href = source;
    presentation.showModal();
    presentation.focus({ preventScroll: true });
    actualiserApercu();
    presentation.querySelector('p').hidden = true;
    video.src = source;
    video.play().catch(() => { /* Les commandes natives restent accessibles. */ });
  });
  video.addEventListener('error', () => { presentation.querySelector('p').hidden = false; });
  presentation.addEventListener('click', event => {
    if (event.target === presentation) presentation.close();
  });
  presentation.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    ouvrir.focus({ preventScroll: true });
    actualiserApercu();
  });
}

/* Les liens restent utilisables sans le lecteur de captures. */
const detail = document.getElementById('capture-detail');
if (detail && typeof detail.showModal === 'function') {
  const cadre = detail.querySelector('div');
  const image = new Image();
  cadre.append(image);
  const zoom = detail.querySelector('[aria-pressed]');
  function taille(agrandie) {
    cadre.classList.toggle('agrandie', agrandie);
    zoom.setAttribute('aria-pressed', String(agrandie));
    zoom.textContent = agrandie ? 'Zoom −' : 'Zoom +';
    cadre.scrollTo(0, 0);
  }
  document.querySelectorAll('a.capture').forEach(lien => {
    lien.setAttribute('aria-haspopup', 'dialog');
    lien.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      image.src = lien.href;
      image.alt = lien.querySelector('img').alt;
      taille(false);
      detail.showModal();
    });
  });
  zoom.addEventListener('click', () => taille(!cadre.classList.contains('agrandie')));
  image.addEventListener('click', () => zoom.click());
  detail.addEventListener('click', event => {
    if (event.target === cadre || event.target === detail) detail.close();
  });
}

/* Lire les extraits muets uniquement lorsqu’ils sont visibles. */
(() => {
  const dialogue = document.querySelector('#film-detail');
  if (!dialogue) return;
  const grand = dialogue.querySelector('video');
  const reduire = matchMedia('(prefers-reduced-motion: reduce)');
  const extraits = [...document.querySelectorAll('.extrait')];
  const lecteurs = new Map();
  const actualiser = () => lecteurs.forEach(fn => fn());

  for (const bloc of extraits) {
    const lien = bloc.querySelector('.extrait-ouvrir');
    const video = bloc.querySelector('video');
    const bouton = bloc.querySelector('.extrait-lire');
    let choix = null;
    let visible = false;
    // Le même fichier court alimente l’aperçu et le lecteur agrandi.
    let attente;
    let nouvelleTentative = 0;
    async function charger() {
      if (video.src || attente || Date.now() < nouvelleTentative) return;
      attente = true;
      try {
        const reponse = await fetch(lien.href);
        if (!reponse.ok) {
          if (reponse.status === 429) {
            const delai = reponse.headers.get('Retry-After');
            const attenteMs = Number(delai) * 1000 || Date.parse(delai) - Date.now() || 15000;
            nouvelleTentative = Date.now() + Math.max(15000, attenteMs);
          }
          throw new Error('Vidéo indisponible');
        }
        video.src = URL.createObjectURL(await reponse.blob());
        lire();
      } catch {
        afficherImage();
        if (nouvelleTentative && !bloc.dataset.reessai) {
          bloc.dataset.reessai = '1';
          setTimeout(() => lire(), Math.max(0, nouvelleTentative - Date.now()) + 100);
        }
      } finally {
        attente = false;
      }
    }
    function afficherImage() {
      if (!video.poster) video.poster = video.dataset.poster;
    }
    const auto = () => !reduire.matches && !navigator.connection?.saveData;
    const etat = () => {
      bloc.classList.toggle('en-lecture', !video.paused);
      bouton.setAttribute('aria-label', video.paused ? 'Lire la vidéo' : 'Mettre en pause');
    };
    function lire(demande) {
      if (demande !== undefined) visible = demande;
      if (visible && !(choix ?? auto()) && !video.src) afficherImage();
      if (!(choix ?? auto()) || !visible || document.hidden || document.querySelector('dialog[open]')) {
        video.pause();
        return;
      }
      if (!video.src) { charger(); return; }
      video.muted = true;
      video.play().catch(etat);
    }
    lecteurs.set(bloc, lire);
    video.addEventListener('error', () => {
      choix = false;
      afficherImage();
      etat();
    });
    video.addEventListener('playing', etat);
    video.addEventListener('pause', etat);
    bouton.addEventListener('click', () => {
      choix = video.paused || Boolean(video.error);
      if (video.error) video.removeAttribute('src');
      lire(true);
    });
    function agrandir() {
      if (!dialogue.showModal) { location.href = lien.href; return; }
      grand.src = video.src || lien.href;
      if (video.poster) grand.poster = video.poster;
      else grand.removeAttribute('poster');
      grand.setAttribute('aria-label', video.getAttribute('aria-label'));
      dialogue.showModal();
      actualiser();
      grand.play().catch(() => { /* Commandes du navigateur disponibles. */ });
    }
    lien.setAttribute('aria-haspopup','dialog');
    lien.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      agrandir();
    });
    bloc.querySelector('.extrait-grand').addEventListener('click', agrandir);
    bloc.querySelector('.extrait-actions').hidden = false;
  }
  if ('IntersectionObserver' in window) {
    const observation = new IntersectionObserver(entrees => {
      for (const e of entrees) lecteurs.get(e.target)(e.intersectionRatio >= .24);
    }, { threshold: [0, .24] });
    extraits.forEach(bloc => observation.observe(bloc));
  } else {
    document.querySelectorAll('video[data-poster]').forEach(v => { v.poster = v.dataset.poster; });
  }
  document.addEventListener('visibilitychange', actualiser);
  reduire.addEventListener('change', actualiser);
  dialogue.addEventListener('click', e => { if (e.target === dialogue) dialogue.close(); });
  dialogue.addEventListener('close', () => {
    grand.pause();
    grand.removeAttribute('src');
    grand.load();
    actualiser();
  });
  const observationDialogues = new MutationObserver(actualiser);
  for (const modal of document.querySelectorAll('#presentation, #capture-detail')) {
    observationDialogues.observe(modal, { attributes: true, attributeFilter: ['open'] });
  }
})();
