/* Mesure de la seule page vidéo. Identifiant aléatoire en mémoire, jamais stocké
   dans le navigateur ; une visite = un chargement visible, pas une personne. */
(() => {
  'use strict';
  const video = document.querySelector('main > video');
  const lien = document.querySelector('[data-mesure-video]');
  if (!video || !lien) return;
  const url = new URL(location.href);
  const preference = navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === '1' || window.doNotTrack === '1';
  const desactiverTexte = () => {
    lien.textContent = 'Mesure désactivée pour cette visite';
    lien.removeAttribute('href');
    lien.removeAttribute('data-mesure-video');
  };
  if (preference || url.searchParams.get('mesure') === 'non' ||
      !window.crypto?.getRandomValues || !window.fetch) {
    desactiverTexte();
    return;
  }

  const session = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    n => n.toString(16).padStart(2, '0')).join('');
  const provenance = url.searchParams.get('utm_source');
  const source = ['waalaxy', 'linkedin'].includes(provenance) ? provenance : 'autre';
  // Le lien de désactivation reste valable après un rechargement de cette URL.
  const urlSansMesure = new URL(url);
  urlSansMesure.searchParams.set('mesure', 'non');
  lien.href = urlSansMesure.href;

  const debut = Date.now();
  const actif = () => !oppose && Date.now() - debut < 23 * 60 * 60 * 1000;
  let oppose = false;
  let visite = false;
  let stade = 0;
  let dernierEnvoi = -1;

  function envoyer(retrait = false) {
    if (!retrait && (!actif() || !visite)) return;
    // Un instantané monotone permet au serveur de traiter retries et
    // arrivées dans le désordre sans gonfler les compteurs.
    fetch('/api/video-analytics.php', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ session, source, stade, retrait })
    }).catch(() => { /* Aucun impact sur la lecture en cas d'indisponibilité. */ });
  }

  function enregistrer() {
    if (visite && actif() && stade > dernierEnvoi) {
      dernierEnvoi = stade;
      envoyer();
    }
  }

  function compterVisite() {
    if (!visite && actif() && document.visibilityState === 'visible' &&
        !document.prerendering) {
      visite = true;
      enregistrer();
    }
  }

  video.addEventListener('playing', () => {
    if (!actif()) return;
    stade = Math.max(stade, 1);
    compterVisite();
    enregistrer();
  });

  function progression() {
    if (!actif() || stade < 1 || !Number.isFinite(video.duration) || video.duration <= 0) return;
    // TimeRanges played contient les intervalles effectivement lus, pas la
    // position de la tête de lecture ; avancer au bout ne suffit donc pas.
    let lu = 0;
    for (let i = 0; i < video.played.length; i++) {
      lu += Math.max(0, video.played.end(i) - video.played.start(i));
    }
    const ratio = Math.min(1, lu / video.duration);
    const niveau = ratio >= .99 ? 5 : ratio >= .75 ? 4 :
      ratio >= .50 ? 3 : ratio >= .25 ? 2 : 1;
    stade = Math.max(stade, niveau);
    enregistrer();
  }

  ['timeupdate', 'pause', 'ended'].forEach(event => video.addEventListener(event, progression));
  document.addEventListener('visibilitychange', compterVisite);
  document.addEventListener('prerenderingchange', compterVisite);
  window.addEventListener('pagehide', () => {
    progression();
    envoyer(); // dernier instantané, dédupliqué côté serveur
  });

  lien.addEventListener('click', event => {
    event.preventDefault();
    if (oppose) return;
    oppose = true;
    if (visite) envoyer(true); // annule aussi les mesures déjà transmises
    // Sans cookie de préférence : conserver le choix dans l'URL de cette visite.
    try { history.replaceState(null, '', urlSansMesure.href); } catch { /* sans effet sur la vidéo */ }
    desactiverTexte();
  });
  compterVisite();
})();
