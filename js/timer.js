// Timer integrato per infusioni, bolliture e pose.
// Si basa sull'orario di fine (non su contatori): resta preciso anche se lo
// schermo si spegne o la scheda va in background, e sopravvive a un ricaricamento.

import { esc, formattaTempo } from './util.js';

const CHIAVE = 'erbario.timer.v1';
let timers = carica();     // [{ id, etichetta, durata, fine, pausaResto, avvisato }]
let intervallo = null;
let contenitore = null;
let audio = null;

function carica() {
  try { return JSON.parse(localStorage.getItem(CHIAVE)) ?? []; } catch { return []; }
}
function salva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify(timers)); } catch { /* ignorato */ }
}

/** Collega la barra dei timer al DOM e riprende eventuali timer salvati. */
export function inizializzaTimer(elemento) {
  contenitore = elemento;
  contenitore.addEventListener('click', gestisciClick);
  aggiorna();
}

/** Avvia un nuovo timer. Max 3 contemporanei (es. infuso + decotto + impacco). */
export function avviaTimer(minuti, etichetta) {
  sbloccaAudio(); // i browser permettono l'audio solo dopo un gesto dell'utente
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
  const durata = Math.round(minuti * 60);
  timers.push({ id: Date.now().toString(36), etichetta, durata, fine: Date.now() + durata * 1000, pausaResto: null, avvisato: false });
  if (timers.length > 3) timers.shift();
  salva();
  aggiorna();
}

function restante(t) {
  return t.pausaResto ?? (t.fine - Date.now()) / 1000;
}

function gestisciClick(e) {
  const b = e.target.closest('button[data-t]');
  if (!b) return;
  const t = timers.find((x) => x.id === b.dataset.t);
  if (!t) return;
  switch (b.dataset.azione) {
    case 'pausa':
      if (t.pausaResto === null) t.pausaResto = restante(t);
      else { t.fine = Date.now() + t.pausaResto * 1000; t.pausaResto = null; }
      break;
    case 'piu':
      if (t.pausaResto !== null) t.pausaResto += 60; else t.fine = Math.max(t.fine, Date.now()) + 60000;
      t.durata += 60; t.avvisato = false;
      break;
    case 'chiudi':
      timers = timers.filter((x) => x !== t);
      break;
  }
  salva();
  aggiorna();
}

/** Ridisegna la barra e gestisce lo scadere dei timer. */
function aggiorna() {
  if (!contenitore) return;
  contenitore.hidden = timers.length === 0;
  if (!timers.length) { clearInterval(intervallo); intervallo = null; contenitore.innerHTML = ''; return; }
  if (!intervallo) intervallo = setInterval(aggiorna, 500);

  contenitore.innerHTML = timers.map((t) => {
    const r = restante(t);
    const finito = r <= 0;
    if (finito && !t.avvisato) { t.avvisato = true; salva(); avvisa(t); }
    const perc = Math.min(100, Math.max(0, (1 - r / t.durata) * 100));
    const inPausa = t.pausaResto !== null;
    return `<div class="timer${finito ? ' finito' : ''}" role="timer">
      <div>
        <div class="nome">${esc(t.etichetta)}${inPausa ? ' · in pausa' : ''}</div>
        <div class="tempo">${finito ? 'Pronto!' : formattaTempo(r)}</div>
      </div>
      <div class="comandi">
        ${finito ? '' : `<button data-t="${t.id}" data-azione="pausa" aria-label="${inPausa ? 'Riprendi' : 'Pausa'}">${inPausa ? '▶' : '❚❚'}</button>`}
        <button data-t="${t.id}" data-azione="piu" aria-label="Aggiungi un minuto">+1′</button>
        <button data-t="${t.id}" data-azione="chiudi" aria-label="Chiudi timer">✕</button>
      </div>
      <div class="barra"><i style="width:${perc}%"></i></div>
    </div>`;
  }).join('');
}

// ---- Avvisi: suono, vibrazione e notifica ----
function sbloccaAudio() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}

function suona() {
  if (!audio) return;
  const ora = audio.currentTime;
  [0, 0.35, 0.7].forEach((ritardo) => {
    const osc = audio.createOscillator();
    const vol = audio.createGain();
    osc.frequency.value = 880;
    vol.gain.setValueAtTime(0.0001, ora + ritardo);
    vol.gain.exponentialRampToValueAtTime(0.3, ora + ritardo + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.0001, ora + ritardo + 0.28);
    osc.connect(vol).connect(audio.destination);
    osc.start(ora + ritardo);
    osc.stop(ora + ritardo + 0.3);
  });
}

function avvisa(t) {
  suona();
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try { new Notification('Erbario — tempo scaduto', { body: t.etichetta, icon: 'img/icone/icona-192.png' }); } catch { /* alcuni browser mobili richiedono il SW */ }
  }
}
