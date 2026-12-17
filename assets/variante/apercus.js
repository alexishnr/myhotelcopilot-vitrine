/* Cette page de test lit les extraits muets uniquement lorsqu’ils sont visibles. */
(() => {
  const dialogue = document.querySelector('#film-detail');
  const grand = dialogue.querySelector('video');
  const reduire = matchMedia('(prefers-reduced-motion: reduce)');
  const extraits = [...document.querySelectorAll('.extrait')];
  const lecteurs = new Map();
  const actualiser = () => lecteurs.forEach(fn => fn());

  for (const bloc of extraits) {
    const lien = bloc.querySelector('a');
    const video = bloc.querySelector('video');
    const bouton = bloc.querySelector('.extrait-lire');
    let choix = null;
    let visible = false;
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
      if (!video.src) video.src = lien.href;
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
      grand.src = lien.href;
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
  const principal = document.querySelector('#presentation');
  new MutationObserver(actualiser).observe(principal, { attributes: true, attributeFilter: ['open'] });
})();
