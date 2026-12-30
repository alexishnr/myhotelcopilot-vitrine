import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
const js = readFileSync(new URL('../assets/video-analytics.js', import.meta.url), 'utf8');
function charge({visibilite = 'visible', href = 'https://myhotelcopilot.com/video/?utm_source=waalaxy', gpc = false, dnt = undefined} = {}) {
  const events = {};
  const ajoute = (prefix) => (name, fn) => { (events[prefix + name] ??= []).push(fn); };
  const emit = (prefix, name, event = {}) => (events[prefix + name] ?? []).forEach(fn => fn(event));
  const video = { duration:100, played:{ length:0 }, addEventListener:ajoute('v') };
  const lien = { textContent:'Désactiver la mesure', href:'?mesure=non', addEventListener:ajoute('a'), removeAttribute(name) { delete this[name]; } };
  const doc = { visibilityState:visibilite, prerendering:false, querySelector:s=>s==='main > video'?video:lien, addEventListener:ajoute('d') };
  const appels = []; const historique = [];
  const fetch = (path, opts) => { appels.push({path, ...opts, body:JSON.parse(opts.body)}); return Promise.resolve({ok:true}); };
  const win = {crypto:webcrypto,fetch,addEventListener:ajoute('w')};
  runInNewContext(js, {
    document:doc, window:win, URL, location:{href},
    navigator:{globalPrivacyControl:gpc,doNotTrack:dnt}, crypto:webcrypto,
    fetch, history:{replaceState(...args) { historique.push(args); }}, Uint8Array, Date
  });
  const progress = (ranges) => {
    video.played = { length:ranges.length, start:i=>ranges[i][0], end:i=>ranges[i][1] };
    emit('v','timeupdate');
  };
  return {appels, historique, lien, doc, emit, progress};
}
const a = charge();
assert.equal(a.appels.length,1);
assert.deepEqual(a.appels.map(x=>x.body.stade),[0]);
assert.equal(a.appels[0].body.source,'waalaxy');
assert.match(a.appels[0].body.session,/^[a-f0-9]{32}$/);
assert.equal(a.appels[0].credentials,'omit');
assert.equal(a.appels[0].referrerPolicy,'no-referrer');
a.emit('v','playing'); a.emit('v','playing');
a.progress([[0,1],[90,99]]); // avance manuelle : 10% réellement lu
assert.deepEqual(a.appels.map(x=>x.body.stade),[0,1]);
a.progress([[0,25]]); a.progress([[0,50]]); a.progress([[0,75]]); a.progress([[0,99]]);
assert.deepEqual(a.appels.map(x=>x.body.stade),[0,1,2,3,4,5]);
assert.equal(new Set(a.appels.map(x=>x.body.session)).size,1);
a.emit('w','pagehide');
assert.equal(a.appels.at(-1).body.stade,5);
a.emit('a','click',{preventDefault(){}});
assert.equal(a.appels.at(-1).body.retrait,true);
assert.match(a.historique[0][2],/mesure=non/);
const count=a.appels.length; a.emit('v','playing'); a.emit('w','pagehide');
assert.equal(a.appels.length,count);
const b=charge({visibilite:'hidden',href:'https://myhotelcopilot.com/video/?utm_source=nom-prive'});
assert.equal(b.appels.length,0);
b.doc.visibilityState='visible'; b.emit('d','visibilitychange');
assert.equal(b.appels.length,1);
assert.equal(b.appels[0].body.source,'autre');
for (const opts of [{gpc:true},{dnt:'1'},{href:'https://myhotelcopilot.com/video/?mesure=non'}]) {
  const denied=charge(opts); denied.emit('v','playing'); denied.emit('w','pagehide');
  assert.equal(denied.appels.length,0);
}
console.log('OK: visible/hidden, lecture réelle, quartiles sans seek, opposition, absence de cookies et provenance autorisée');
