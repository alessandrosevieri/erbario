// Punto d'ingresso dell'app: router a hash, rendering delle viste, eventi.
// Rotte:  #/  catalogo · #/pianta/<id> · #/metodi · #/erbario · #/info

import { esc, icone } from './util.js';
import {
  caricaPiante, filtraPiante, regioniDisponibili, disturbiDisponibili, trovaPreparazione, nomePerRicerca,
  TIPI_PREPARAZIONE, PARTI_PIANTA, IMMAGINE_TIPO, IMMAGINE_SEGNAPOSTO,
} from './dati.js';
import { cercaFotoCommons } from './wikimedia.js';
import { inizializzaTimer, avviaTimer } from './timer.js';
import { disclaimerAccettato, accettaDisclaimer, preferiti, ePreferito, alternaPreferito } from './storage.js';
import { METODI } from './metodi.js';

const main = document.getElementById('contenuto');
let PIANTE = [];

// Stato dei filtri del catalogo (resta in memoria tornando indietro dalla scheda)
const filtri = { testo: '', disturbi: [], tipi: [], regioni: [], parti: [] };

// ============================================================ Avvio
async function avvia() {
  inizializzaTimer(document.getElementById('barra-timer'));
  gestisciDisclaimer();
  aggiornaStatoRete();
  window.addEventListener('online', aggiornaStatoRete);
  window.addEventListener('offline', aggiornaStatoRete);

  try {
    PIANTE = await caricaPiante();
  } catch (e) {
    main.innerHTML = `<div class="vuoto"><h2>Archivio non disponibile</h2><p>${esc(e.message)}</p>
      <p>Avvia l'app tramite un server locale (vedi README), non aprendo il file direttamente.</p></div>`;
    return;
  }
  window.addEventListener('hashchange', instrada);
  document.addEventListener('click', gestisciClickGlobali);
  instrada();
  registraServiceWorker();
}

// ============================================================ Router
function instrada() {
  const [, rotta = '', param] = location.hash.replace(/^#/, '').split('/');
  const sezione = { '': 'catalogo', pianta: 'catalogo', metodi: 'metodi', erbario: 'erbario', info: 'info' }[rotta] ?? 'catalogo';
  document.querySelectorAll('[data-nav]').forEach((a) => a.dataset.nav === sezione ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));

  if (rotta === 'pianta' && param) vistaPianta(decodeURIComponent(param));
  else if (rotta === 'metodi') vistaMetodi();
  else if (rotta === 'erbario') vistaErbario();
  else if (rotta === 'info') vistaInfo();
  else vistaCatalogo();

  window.scrollTo(0, 0);
}

// ============================================================ Catalogo
function vistaCatalogo() {
  document.title = 'Erbario Popolare Italiano';
  const regioni = regioniDisponibili(PIANTE);
  const gruppo = (nome, chiave, valori) => `
    <details ${filtri[chiave].length ? 'open' : ''}>
      <summary>${nome}${filtri[chiave].length ? `<span class="conta">${filtri[chiave].length}</span>` : ''}</summary>
      <div class="gruppo-chip" role="group" aria-label="${esc(nome)}">
        ${valori.map((v) => `<button type="button" class="chip" data-filtro="${chiave}" data-valore="${esc(v)}"
            aria-pressed="${filtri[chiave].includes(v)}">${esc(v)}</button>`).join('')}
      </div>
    </details>`;

  main.innerHTML = `
    <section class="intro">
      <h1>L'archivio delle erbe di casa</h1>
      <p>Usi popolari, nomi dialettali e preparazioni tradizionali delle piante officinali italiane, da consultare anche in cucina o nei campi, senza connessione.</p>
    </section>
    <div class="ricerca">
      ${icone.cerca}
      <input id="campo-ricerca" type="search" inputmode="search" autocomplete="off"
        placeholder="Es. malva, ramerino, mal di gola, Puglia…" aria-label="Cerca nell'erbario" value="${esc(filtri.testo)}" />
      <button type="button" class="cancella" data-azione="cancella-ricerca" aria-label="Cancella ricerca" ${filtri.testo ? '' : 'hidden'}>✕</button>
    </div>
    <div class="filtri">
      ${gruppo('Disturbo (uso tradizionale) · piante per tutti quelli scelti', 'disturbi', disturbiDisponibili(PIANTE))}
      ${gruppo('Tipo di preparazione', 'tipi', TIPI_PREPARAZIONE)}
      ${gruppo('Regione / area della tradizione', 'regioni', regioni)}
      ${gruppo('Parte della pianta', 'parti', PARTI_PIANTA)}
    </div>
    <div class="riepilogo"><span id="conteggio" aria-live="polite"></span>
      <button type="button" class="bottone piccolo terra" data-azione="azzera-filtri" hidden>Azzera filtri</button></div>
    <p class="messaggio" id="avviso-disturbi" hidden></p>
    <div class="griglia" id="risultati"></div>`;

  const campo = document.getElementById('campo-ricerca');
  campo.addEventListener('input', () => {
    filtri.testo = campo.value;
    main.querySelector('.cancella').hidden = !campo.value;
    aggiornaRisultati();
  });
  aggiornaRisultati();
}

function aggiornaRisultati() {
  const { piante: risultati, disturbi } = filtraPiante(PIANTE, filtri);
  const avviso = document.getElementById('avviso-disturbi');
  avviso.hidden = !disturbi.length;
  avviso.innerHTML = disturbi.length ? `Usi tradizionali documentati per: <strong>${disturbi.map(esc).join(disturbi.length > 1 ? ' + ' : ', ')}</strong>.
    Sono testimonianze storiche, non indicazioni di cura: se il disturbo è intenso, frequente o insolito rivolgiti al medico.` : '';
  const attivi = filtri.disturbi.length + filtri.tipi.length + filtri.regioni.length + filtri.parti.length + (filtri.testo ? 1 : 0);
  document.getElementById('conteggio').textContent =
    `${risultati.length} ${risultati.length === 1 ? 'pianta' : 'piante'}${attivi ? (risultati.length === 1 ? ' trovata' : ' trovate') : ' in archivio'}`;
  main.querySelector('[data-azione="azzera-filtri"]').hidden = !attivi;
  document.getElementById('risultati').innerHTML = risultati.length
    ? risultati.map(cardPianta).join('')
    : disturbi.length > 1
      ? `<div class="vuoto" style="grid-column:1/-1"><h2>Nessuna pianta per tutti questi disturbi insieme</h2>
          <p>Nella tradizione raccolta nell'archivio nessuna pianta era usata contemporaneamente per: ${disturbi.map(esc).join(', ')}. Prova a togliere un disturbo.</p></div>`
      : `<div class="vuoto" style="grid-column:1/-1"><h2>Nessuna pianta trovata</h2><p>Prova con un altro nome o rimuovi qualche filtro.</p></div>`;
}

function cardPianta(p) {
  const pref = ePreferito('piante', p.id);
  const dialetti = (p.nomi_dialettali ?? []).slice(0, 2).map((d) => d.nome).join(' · ');
  return `<article class="scheda-card">
    <button type="button" class="cuore" data-preferito="piante" data-id="${esc(p.id)}" aria-pressed="${pref}"
      aria-label="${pref ? 'Rimuovi dal' : 'Aggiungi al'} mio erbario: ${esc(p.nome_comune)}">${icone.cuore}</button>
    <a href="#/pianta/${encodeURIComponent(p.id)}" style="text-decoration:none;color:inherit">
      <img src="${esc(p.immagine)}" alt="${esc(p.nome_comune)}" loading="lazy" onerror="this.onerror=null;this.src='${esc(p.illustrazione || IMMAGINE_SEGNAPOSTO)}'" />
      <div class="corpo">
        <h3>${esc(p.nome_comune)}</h3>
        <div class="latino">${esc(p.nome_scientifico)}</div>
        ${dialetti ? `<div class="dialetti">detta anche: ${esc(dialetti)}</div>` : ''}
        <div class="tags">${p._tipi.map((t) => `<span class="etichetta">${esc(t)}</span>`).join('')}</div>
      </div>
    </a>
    ${p._prepEvidenziate?.length ? `<ul class="prep-trovate" aria-label="Preparazioni tradizionali corrispondenti">
      ${p._prepEvidenziate.map((x) => `<li><a href="#/pianta/${encodeURIComponent(p.id)}" data-vai-prep="${esc(x.id)}">
        <span class="etichetta terra">${esc(x.tipo)}</span> ${esc(x.titolo)} →</a></li>`).join('')}</ul>` : ''}
  </article>`;
}

// ============================================================ Scheda pianta
function vistaPianta(id) {
  const p = PIANTE.find((x) => x.id === id);
  if (!p) {
    main.innerHTML = `<div class="vuoto"><h2>Pianta non trovata</h2><a class="bottone" href="#/">Torna al catalogo</a></div>`;
    return;
  }
  document.title = `${p.nome_comune} · Erbario Popolare`;
  const pref = ePreferito('piante', p.id);
  const h = p.habitat ?? {};
  const c = p.contesto_culturale ?? {};
  const a = p.avvertenze ?? {};

  main.innerHTML = `
    <a class="indietro" href="#/">← Catalogo</a>
    <section class="scheda-testa">
      <figure class="figura">
        <img src="${esc(p.immagine)}" alt="${esc(p.nome_comune)}" onerror="this.onerror=null;this.src='${esc(p.illustrazione || IMMAGINE_SEGNAPOSTO)}'" />
        ${p.immagine_credito ? `<figcaption>${esc(p.immagine_credito)}${p.immagine_fonte
          ? ` · <a href="${esc(p.immagine_fonte)}" target="_blank" rel="noopener">fonte</a>` : ''}</figcaption>` : ''}
      </figure>
      <div>
        <h1>${esc(p.nome_comune)}</h1>
        <div class="latino">${esc(p.nome_scientifico)}</div>
        <div class="famiglia">Famiglia: <strong>${esc(p.famiglia)}</strong></div>
        ${p.nomi_dialettali?.length ? `<ul class="dialetti-lista" aria-label="Nomi dialettali e regionali">
          ${p.nomi_dialettali.map((d) => `<li><em>${esc(d.nome)}</em><span>${esc(d.area)}</span></li>`).join('')}</ul>` : ''}
        <div class="azioni">
          <button type="button" class="bottone ${pref ? 'primario' : ''}" data-preferito="piante" data-id="${esc(p.id)}" aria-pressed="${pref}">
            ${pref ? '♥ Nel mio erbario' : '♡ Salva nel mio erbario'}</button>
          <button type="button" class="bottone terra" data-azione="foto-online" data-nome="${esc(nomePerRicerca(p))}">Cerca altre foto reali online</button>
        </div>
        <div class="galleria" id="galleria" aria-live="polite"></div>
      </div>
    </section>

    <nav class="indice" aria-label="Sezioni della scheda">
      <a class="chip" href="#preparazioni" data-ancora>Preparazioni</a>
      <a class="chip" href="#habitat" data-ancora>Habitat</a>
      <a class="chip" href="#cultura" data-ancora>Tradizioni</a>
      <a class="chip" href="#avvertenze" data-ancora>⚠ Avvertenze</a>
    </nav>

    <section class="sezione" id="preparazioni">
      <h2>Preparazioni tradizionali</h2>
      ${p.preparazioni.map((x) => bloccoPreparazione(x, p)).join('')}
    </section>

    <section class="sezione" id="habitat">
      <h2>Habitat e riconoscimento in Italia</h2>
      <dl class="dati-rapidi">
        <div class="dato"><dt>Dove cresce</dt><dd>${esc(h.dove)}</dd></div>
        <div class="dato"><dt>Periodo di raccolta tradizionale</dt><dd>${esc(h.periodo_raccolta)}</dd></div>
      </dl>
      ${h.riconoscimento?.length ? `<h3>Come riconoscerla</h3><ul class="elenco">${h.riconoscimento.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      <p style="margin-top:12px"><span class="etichetta">Parti usate</span> ${esc((p.parti_usate ?? []).join(', '))}</p>
    </section>

    <section class="sezione" id="cultura">
      <h2>Contesto culturale italiano</h2>
      ${c.testo ? `<p class="citazione">${esc(c.testo)}</p>` : ''}
      ${(c.tradizioni_regionali ?? []).map((t) => `<div class="tradizione"><strong>${esc(t.regione)}</strong><br>${esc(t.testo)}</div>`).join('')}
      ${c.curiosita?.length ? `<h3>Curiosità contadine</h3><ul class="elenco">${c.curiosita.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    </section>

    <section class="sezione avvertenze" id="avvertenze">
      <h2>Avvertenze e precauzioni</h2>
      ${a.tossicita ? `<h3>Tossicità nota</h3><p>${esc(a.tossicita)}</p>` : ''}
      ${a.controindicazioni?.length ? `<h3>Controindicazioni storiche e interazioni</h3><ul class="elenco">${a.controindicazioni.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${a.confusioni?.length ? `<h3>Rischi di confusione con piante simili</h3><ul class="elenco">${a.confusioni.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p style="margin-top:12px;font-size:.9rem">Le informazioni hanno valore storico-culturale. Per qualsiasi uso personale consultare il medico o il farmacista.</p>
    </section>`;
}

function bloccoPreparazione(x, p) {
  const pref = ePreferito('preparazioni', x.id);
  const img = x.immagine || IMMAGINE_TIPO[x.tipo] || IMMAGINE_SEGNAPOSTO;
  return `<article class="prep" id="prep-${esc(x.id)}">
    <header class="prep-testa">
      <img src="${esc(img)}" alt="Aspetto del risultato: ${esc(x.tipo)}" loading="lazy" />
      <div>
        <span class="etichetta terra">${esc(x.tipo)}</span>
        <h3>${esc(x.titolo)}</h3>
        <div class="sotto">${esc(x.parte)} · ${esc(x.stato)}</div>
      </div>
    </header>
    <div class="prep-corpo">
      <div class="dosi">
        <div class="dose"><div class="chi">Dose popolare</div><div class="quanto">${esc(x.dose_popolare)}</div></div>
        <div class="dose"><div class="chi">Equivalente indicativo</div><div class="quanto">${esc(x.dose_standard)}</div></div>
      </div>
      <div class="meta">
        <span><b>Solvente/base:</b> ${esc(x.solvente)}</span>
        ${x.temperatura ? `<span><b>Temperatura:</b> ${esc(x.temperatura)}</span>` : ''}
        ${x.tempo_totale ? `<span><b>Tempo totale:</b> ${esc(x.tempo_totale)}</span>` : ''}
      </div>
      <ol class="passi">
        ${x.procedimento.map((s) => `<li>${esc(s.testo)}
          ${s.timer_min ? `<div><button type="button" class="bottone-timer" data-timer="${s.timer_min}"
            data-etichetta="${esc(`${s.timer_label || 'Timer'} · ${p.nome_comune}`)}">${icone.timer} Avvia timer ${s.timer_min} min</button></div>` : ''}
        </li>`).join('')}
      </ol>
      ${x.conservazione ? `<div class="nota conserva"><strong>Conservazione tradizionale</strong>${esc(x.conservazione)}</div>` : ''}
      ${x.note_sicurezza ? `<div class="nota sicurezza"><strong>Note tecniche di sicurezza</strong>${esc(x.note_sicurezza)}</div>` : ''}
      <div class="prep-azioni">
        <button type="button" class="bottone piccolo ${pref ? 'primario' : ''}" data-preferito="preparazioni" data-id="${esc(x.id)}" aria-pressed="${pref}">
          ${pref ? '♥ Salvata' : '♡ Salva preparazione'}</button>
      </div>
    </div>
  </article>`;
}

// ---- Galleria Wikimedia Commons ----
async function mostraGalleria(bottone) {
  const box = document.getElementById('galleria');
  if (!navigator.onLine) {
    box.innerHTML = `<p class="messaggio">Sei offline: la ricerca di foto online richiede una connessione. Le schede restano consultabili.</p>`;
    return;
  }
  bottone.disabled = true;
  box.innerHTML = `<div class="caricamento">Cerco foto di <em>${esc(bottone.dataset.nome)}</em> su Wikimedia Commons…</div>`;
  try {
    const foto = await cercaFotoCommons(bottone.dataset.nome);
    box.innerHTML = foto.length ? `
      <h3 style="margin-top:8px">Foto da Wikimedia Commons</h3>
      <div class="galleria-griglia">${foto.map((f) => `
        <figure>
          <a href="${esc(f.pagina)}" target="_blank" rel="noopener"><img src="${esc(f.miniatura)}" alt="${esc(f.titolo)}" loading="lazy" /></a>
          <figcaption>${esc(f.autore)}<br><a href="${esc(f.urlLicenza)}" target="_blank" rel="noopener">${esc(f.licenza)}</a></figcaption>
        </figure>`).join('')}</div>
      <p style="font-size:.8rem;color:var(--grigio);margin-top:8px">Le foto sono dei rispettivi autori e soggette alle licenze indicate. L'identificazione nei file di Commons non è sempre verificata: non usarle come unica guida per la raccolta.</p>`
      : `<p class="messaggio">Nessuna foto trovata per questo nome.</p>`;
  } catch (e) {
    box.innerHTML = `<p class="messaggio">Impossibile caricare le foto: ${esc(e.message)}
      <button type="button" class="link" data-azione="foto-online" data-nome="${esc(bottone.dataset.nome)}">Riprova</button></p>`;
  } finally {
    bottone.disabled = false;
  }
}

// ============================================================ Guida ai metodi
function vistaMetodi() {
  document.title = 'Guida ai metodi · Erbario Popolare';
  main.innerHTML = `
    <section class="intro">
      <h1>Guida ai metodi base</h1>
      <p>Le tecniche della tradizione domestica italiana per estrarre le virtù delle piante: cosa cambia tra infuso, decotto, macerato, oleolito e le altre preparazioni.</p>
    </section>
    <div class="tabella-scorri">
      <table class="confronto">
        <thead><tr><th>Metodo</th><th>Parti adatte</th><th>Tempi</th><th>Solvente</th></tr></thead>
        <tbody>${METODI.map((m) => `<tr><td><strong>${esc(m.tipo)}</strong></td><td>${esc(m.parti)}</td><td>${esc(m.tempi)}</td><td>${esc(m.solvente)}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="metodi">
      ${METODI.map((m) => {
        const esempi = PIANTE.filter((p) => p._tipi.includes(m.tipo));
        return `<article class="metodo">
          <img src="${esc(m.immagine)}" alt="Illustrazione: ${esc(m.tipo)}" loading="lazy" />
          <div class="corpo">
            <h2>${esc(m.tipo)}</h2>
            <p><strong>${esc(m.sintesi)}</strong></p>
            <p>${esc(m.testo)}</p>
            <dl>
              <dt>Parti</dt><dd>${esc(m.parti)}</dd>
              <dt>Tempi</dt><dd>${esc(m.tempi)}</dd>
              <dt>Calore</dt><dd>${esc(m.temperatura)}</dd>
              <dt>Durata</dt><dd>${esc(m.durata)}</dd>
            </dl>
            ${esempi.length ? `<p style="font-size:.9rem">Nell'archivio: ${esempi.map((p) => `<a href="#/pianta/${p.id}">${esc(p.nome_comune)}</a>`).join(', ')}</p>` : ''}
          </div>
        </article>`;
      }).join('')}
    </div>`;
}

// ============================================================ Erbario personale
function vistaErbario() {
  document.title = 'Il mio erbario · Erbario Popolare';
  const pref = preferiti();
  const piante = PIANTE.filter((p) => pref.piante.includes(p.id));
  const preps = pref.preparazioni.map((id) => trovaPreparazione(PIANTE, id)).filter(Boolean);

  main.innerHTML = `
    <section class="intro"><h1>Il mio erbario</h1>
      <p>Le piante e le preparazioni che hai salvato. Restano su questo dispositivo, anche offline.</p></section>
    ${!piante.length && !preps.length ? `<div class="vuoto"><h2>Ancora vuoto</h2>
      <p>Tocca ♡ su una pianta o su una preparazione per ritrovarla qui.</p><a class="bottone primario" href="#/">Sfoglia il catalogo</a></div>` : ''}
    ${preps.length ? `<h2>Preparazioni salvate</h2><ul class="lista-prep">${preps.map(({ pianta, prep }) => `
      <li><a href="#/pianta/${pianta.id}" data-vai-prep="${esc(prep.id)}">
        <img src="${esc(prep.immagine || IMMAGINE_TIPO[prep.tipo])}" alt="" />
        <span><strong>${esc(prep.titolo)}</strong><small>${esc(pianta.nome_comune)} · ${esc(prep.tipo)}</small></span>
      </a></li>`).join('')}</ul>` : ''}
    ${piante.length ? `<h2 style="margin-top:26px">Piante salvate</h2><div class="griglia">${piante.map(cardPianta).join('')}</div>` : ''}`;
}

// ============================================================ Info
function vistaInfo() {
  document.title = 'Informazioni · Erbario Popolare';
  main.innerHTML = `
    <section class="prosa">
      <h1>Informazioni</h1>
      <p>L'<strong>Erbario Popolare Italiano</strong> è un archivio culturale ed etnobotanico: raccoglie nomi, usi e preparazioni delle piante officinali così come sono stati tramandati nella tradizione popolare italiana.</p>
      <h2>Avvertenza</h2>
      <p>I contenuti hanno scopo esclusivamente storico, culturale ed etnobotanico e <strong>non sostituiscono il parere del medico o del farmacista</strong>. Molte piante interagiscono con i farmaci o sono controindicate in gravidanza, allattamento e nell'infanzia.</p>
      <p>Nella raccolta spontanea il riconoscimento botanico richiede grande cautela: molte specie hanno sosia tossici. Raccogli solo ciò che conosci con certezza, lontano da strade e coltivazioni trattate, nel rispetto delle specie protette e dei regolamenti regionali.</p>
      <p><button type="button" class="bottone" data-azione="apri-disclaimer">Rileggi l'avvertenza iniziale</button></p>
      <h2>Come funziona</h2>
      <p>Tutti i testi e le illustrazioni sono salvati sul dispositivo e consultabili offline. Nessuna intelligenza artificiale genera i contenuti: provengono da un database strutturato (<code>data/plants.json</code>). Solo il pulsante «Cerca altre foto reali online» interroga l'API pubblica di Wikimedia Commons; le foto restano di proprietà dei rispettivi autori secondo le licenze indicate.</p>
      <p>Le illustrazioni presenti sono segnaposto stilizzati, sostituibili con fotografie reali.</p>
      <p style="color:var(--grigio);font-size:.9rem">Database versione <span id="versione-db">1.0</span> · ${PIANTE.length} piante · ${PIANTE.reduce((n, p) => n + p.preparazioni.length, 0)} preparazioni</p>
    </section>`;
}

// ============================================================ Eventi globali (delegati)
function gestisciClickGlobali(e) {
  const el = e.target.closest('button, a');
  if (!el) return;

  // Filtri a chip
  if (el.dataset.filtro) {
    const lista = filtri[el.dataset.filtro];
    const v = el.dataset.valore;
    const i = lista.indexOf(v);
    i >= 0 ? lista.splice(i, 1) : lista.push(v);
    el.setAttribute('aria-pressed', i < 0);
    const summary = el.closest('details').querySelector('summary');
    summary.innerHTML = summary.firstChild.textContent + (lista.length ? `<span class="conta">${lista.length}</span>` : '');
    aggiornaRisultati();
    return;
  }
  // Preferiti
  if (el.dataset.preferito) {
    e.preventDefault();
    const ora = alternaPreferito(el.dataset.preferito, el.dataset.id);
    el.setAttribute('aria-pressed', ora);
    if (el.classList.contains('bottone')) {
      el.classList.toggle('primario', ora);
      el.textContent = el.dataset.preferito === 'piante'
        ? (ora ? '♥ Nel mio erbario' : '♡ Salva nel mio erbario')
        : (ora ? '♥ Salvata' : '♡ Salva preparazione');
    }
    if (location.hash.startsWith('#/erbario')) vistaErbario();
    return;
  }
  // Timer
  if (el.dataset.timer) {
    avviaTimer(Number(el.dataset.timer), el.dataset.etichetta);
    return;
  }
  // Ancore interne alla scheda (non devono cambiare rotta)
  if (el.hasAttribute('data-ancora')) {
    e.preventDefault();
    document.querySelector(el.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  // Link a una preparazione salvata: apre la scheda e scorre alla preparazione
  if (el.dataset.vaiPrep) {
    const id = el.dataset.vaiPrep;
    setTimeout(() => document.getElementById(`prep-${id}`)?.scrollIntoView({ behavior: 'smooth' }), 80);
    return;
  }
  switch (el.dataset.azione) {
    case 'foto-online': mostraGalleria(el.closest('#galleria') ? document.querySelector('.azioni [data-azione="foto-online"]') : el); break;
    case 'apri-disclaimer': apriDisclaimer(); break;
    case 'cancella-ricerca': {
      filtri.testo = '';
      const c = document.getElementById('campo-ricerca');
      c.value = ''; c.focus(); el.hidden = true;
      aggiornaRisultati();
      break;
    }
    case 'azzera-filtri':
      Object.assign(filtri, { testo: '', disturbi: [], tipi: [], regioni: [], parti: [] });
      vistaCatalogo();
      break;
  }
}

// ============================================================ Disclaimer
function gestisciDisclaimer() {
  const dlg = document.getElementById('disclaimer');
  const spunta = document.getElementById('disclaimer-ok');
  const conferma = document.getElementById('disclaimer-conferma');
  spunta.addEventListener('change', () => { conferma.disabled = !spunta.checked; });
  dlg.addEventListener('close', () => { if (dlg.returnValue === 'ok') accettaDisclaimer(); });
  // Al primo avvio non si può chiudere con Esc senza accettare
  dlg.addEventListener('cancel', (e) => { if (!disclaimerAccettato()) e.preventDefault(); });
  if (!disclaimerAccettato()) apriDisclaimer();
}

function apriDisclaimer() {
  const dlg = document.getElementById('disclaimer');
  const gia = disclaimerAccettato();
  document.getElementById('disclaimer-ok').checked = gia;
  document.getElementById('disclaimer-conferma').disabled = !gia;
  if (!dlg.open) dlg.showModal();
}

// ============================================================ Rete e service worker
function aggiornaStatoRete() {
  document.getElementById('stato-rete').hidden = navigator.onLine;
}

function registraServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker non registrato:', err));
  }
}

avvia();
