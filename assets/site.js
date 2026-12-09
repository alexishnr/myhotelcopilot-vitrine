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
    const response = await fetch(app + '/api/demandes-demo', {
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
