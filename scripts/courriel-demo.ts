// Régénérer avec Node 24 : node scripts/courriel-demo.ts
// L’hébergement PHP ne nécessite ni Node ni fichiers de modèle supplémentaires.
import { readFileSync, writeFileSync } from 'node:fs'

const champs = [
  ['Contact', 'nom'],
  ['E-mail', 'email'],
  ['Téléphone', 'telephone'],
  ['Nombre de chambres', 'chambres']
] as const

const titre = 'Nouvelle demande de démonstration'
const suite = 'Répondez à cet e-mail pour proposer un créneau de démonstration.'
const texte = [
  titre, '{hotel}', 'Reçue le {quand}', '',
  ...champs.map(([label, cle]) => label + ' : {' + cle + '}'),
  '', suite, 'My Hotel Copilot · myhotelcopilot.com'
].join('\n')

// Styles intégrés pour les lecteurs de courrier sans feuille CSS externe.
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre}</title>
<style>@media screen and (max-width:440px){.coordonnees th,.coordonnees td{display:block;width:auto!important}.coordonnees th{padding:12px 0 2px!important}.coordonnees td{padding:0 0 12px!important;border:0!important}}</style></head>
<body style="margin:0;background:#eef2f6;color:#16242e;font:16px/1.55 Inter,Arial,sans-serif">
<div style="padding:24px 12px">
<table role="presentation" width="100%" align="center" cellspacing="0" cellpadding="0" style="max-width:560px;table-layout:fixed;margin:auto;text-align:left;overflow-wrap:anywhere">
<tr><td style="padding:0 4px 16px;font-size:19px;color:#22333f;font-weight:bold">My Hotel Copilot</td></tr>
<tr><td style="padding:24px;border:1px solid #d3e0e8;border-radius:16px;background:#fff">
<p style="margin:0 0 8px;color:#28567a;font-weight:bold">${titre}</p>
<h1 style="margin:0 0 8px;font-size:28px;line-height:1.2;letter-spacing:-0.8px">{hotel}</h1>
<p style="margin:0 0 20px;color:#4a6274;font-size:15px">Reçue le {quand}</p>
<table class="coordonnees" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;font-size:16px">
${champs.map(([label, cle]) => `<tr>
<th scope="row" align="left" width="40%" style="padding:10px 8px 10px 0;border-top:1px solid #d3e0e8;color:#4a6274;font-size:14px">${label}</th>
<td style="padding:14px 0;border-top:1px solid #d3e0e8;word-break:break-word;overflow-wrap:anywhere">{${cle}}</td>
</tr>`).join('\n')}
</table>
<p style="padding:16px;margin:12px 0 0;border-radius:12px;background:#e5edf3;color:#22333f">${suite}</p>
</td></tr></table></div></body></html>`

const fichier = new URL('../api/demandes-demo.php', import.meta.url)
const source = readFileSync(fichier, 'utf8')
const bloc = `// Début des modèles générés par scripts/courriel-demo.ts
const TEXTE_DEMO = <<<'TEXTE'
${texte}
TEXTE;
const HTML_DEMO = <<<'HTML'
${html}
HTML;
// Fin des modèles`
const marqueur = /\/\/ Début des modèles[^]*?\/\/ Fin des modèles/
if (!marqueur.test(source)) throw Error('Emplacement des modèles introuvable')
const resultat = source.replace(marqueur, () => bloc)
if (process.argv.includes('--check')) {
  if (resultat !== source) throw Error('Relancer node scripts/courriel-demo.ts')
} else {
  writeFileSync(fichier, resultat)
}
