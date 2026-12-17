// Caricamento del database locale (data/plants.json) e logica di ricerca/filtri.
// Nessuna IA: la ricerca è testuale e deterministica su un indice precalcolato.

import { normalizza } from './util.js';
import { analizzaDomanda, corrisponde, corrispondeAlcuno, alternativeDi, SINONIMI } from './ricerca.js';

/** Valori fissi dei filtri, nell'ordine in cui vengono mostrati. */
export const TIPI_PREPARAZIONE = [
  'Infuso', 'Decotto', 'Macerato a freddo', 'Oleolito',
  'Tintura/Alcolito', 'Impacco/Cataplasma', 'Miele/Enolito',
];
export const PARTI_PIANTA = ['Fiori', 'Foglie', 'Sommità', 'Radici', 'Corteccia', 'Semi/Bacche', 'Frutti', 'Gemme', 'Bulbi/Tuberi', 'Altro'];

/** Immagine predefinita per tipo di preparazione (se la preparazione non ne indica una). */
export const IMMAGINE_TIPO = {
  'Infuso': 'img/preparazioni/infuso-dorato.svg',
  'Decotto': 'img/preparazioni/decotto.svg',
  'Macerato a freddo': 'img/preparazioni/macerato.svg',
  'Oleolito': 'img/preparazioni/oleolito-giallo.svg',
  'Tintura/Alcolito': 'img/preparazioni/tintura.svg',
  'Impacco/Cataplasma': 'img/preparazioni/impacco.svg',
  'Miele/Enolito': 'img/preparazioni/miele.svg',
};
export const IMMAGINE_SEGNAPOSTO = 'img/piante/segnaposto.svg';

let cache = null;

/** Carica il JSON una sola volta. Il service worker lo rende disponibile offline. */
export async function caricaPiante() {
  if (cache) return cache;
  const risposta = await fetch('data/plants.json');
  if (!risposta.ok) throw new Error(`Impossibile leggere plants.json (${risposta.status})`);
  const json = await risposta.json();
  cache = json.piante.map(preparaPianta);
  return cache;
}

/** Arricchisce ogni pianta con un indice di ricerca e valori di comodo. */
function preparaPianta(p) {
  const tipi = [...new Set(p.preparazioni.map((x) => x.tipo))];
  const testoIndice = [
    p.nome_comune,
    p.nome_scientifico,
    p.famiglia,
    ...(p.nomi_dialettali ?? []).flatMap((d) => [d.nome, d.area]),
    ...(p.regioni ?? []),
    ...(p.usi_tradizionali ?? []),
    ...(p.contesto_culturale?.tradizioni_regionali ?? []).map((t) => t.regione),
    ...tipi,
    ...p.preparazioni.flatMap((x) => [x.titolo, ...(x.usi ?? [])]),
  ].join(' ');
  return {
    ...p,
    immagine: p.immagine || IMMAGINE_SEGNAPOSTO,
    _tipi: tipi,
    _indice: ` ${normalizza(testoIndice)} `, // spazi ai lati: servono al confronto per parole intere
    preparazioni: p.preparazioni.map((x) => ({
      ...x,
      _indice: ` ${normalizza([x.tipo, x.titolo, x.parte, x.solvente, ...(x.usi ?? [])].join(' '))} `,
    })),
  };
}

/** Elenco ordinato delle regioni presenti nel database (per i filtri). */
export function regioniDisponibili(piante) {
  const set = new Set(piante.flatMap((p) => p.regioni ?? []));
  return [...set].sort((a, b) => (a === 'Tutta Italia' ? -1 : b === 'Tutta Italia' ? 1 : a.localeCompare(b, 'it')));
}

/**
 * Filtra le piante.
 * - testo: interpretato da ricerca.js (frasi naturali, sinonimi dei disturbi);
 *   tutti i concetti devono comparire nella scheda (AND)
 * - all'interno di un gruppo di filtri basta una corrispondenza (OR),
 *   tra gruppi diversi devono valere tutti (AND).
 * Restituisce { piante, disturbi } dove ogni pianta ha _prepEvidenziate:
 * le preparazioni che corrispondono alla domanda (es. quelle per il mal di testa).
 */
export function filtraPiante(piante, { testo = '', tipi = [], regioni = [], parti = [], disturbi: scelti = [] } = {}) {
  let { concetti, concettiDisturbi, disturbi } = analizzaDomanda(testo);
  // disturbi scelti dalla lista: basta che la pianta ne tratti uno (OR nel gruppo)
  const gruppiScelti = SINONIMI.filter((g) => scelti.includes(g.etichetta));
  const alternativeScelte = gruppiScelti.flatMap(alternativeDi);
  if (alternativeScelte.length) {
    concetti.push(alternativeScelte);
    for (const g of gruppiScelti) if (!disturbi.includes(g.etichetta)) disturbi.push(g.etichetta);
  }
  const filtra = (c) => piante.filter((p) => {
    if (c.length && !corrisponde(p._indice, c)) return false;
    if (tipi.length && !tipi.some((t) => p._tipi.includes(t))) return false;
    if (regioni.length && !regioni.some((r) => p.regioni?.includes(r))) return false;
    if (parti.length && !parti.some((x) => p.parti_usate?.includes(x))) return false;
    return true;
  });
  let trovate = filtra(concetti);
  // Se la frase contiene un disturbo riconosciuto ma anche parole che non compaiono
  // in nessuna scheda (es. "mi sono tagliato un DITO"), riprova con i soli disturbi.
  const soloDisturbi = [...concettiDisturbi];
  if (alternativeScelte.length) soloDisturbi.push(alternativeScelte);
  if (!trovate.length && soloDisturbi.length && soloDisturbi.length < concetti.length) {
    concetti = soloDisturbi;
    trovate = filtra(concetti);
  }
  const risultati = trovate.map((p) => ({
    ...p,
    _prepEvidenziate: concetti.length
      ? p.preparazioni.filter((x) => corrispondeAlcuno(x._indice, concetti) && (!tipi.length || tipi.includes(x.tipo)))
      : [],
  }));
  return { piante: risultati, disturbi };
}

/** Disturbi della lista che hanno almeno una preparazione nell'archivio. */
export function disturbiDisponibili(piante) {
  return SINONIMI.filter((g) => {
    const alt = alternativeDi(g);
    return piante.some((p) => p.preparazioni.some((x) => alt.some((a) => x._indice.includes(a))));
  }).map((g) => g.etichetta);
}

/** Trova una preparazione dato il suo id, restituendo anche la pianta. */
export function trovaPreparazione(piante, idPrep) {
  for (const p of piante) {
    const prep = p.preparazioni.find((x) => x.id === idPrep);
    if (prep) return { pianta: p, prep };
  }
  return null;
}

/** Nome scientifico pulito per le ricerche online (senza autore). */
export function nomePerRicerca(p) {
  if (p.nome_scientifico_ricerca) return p.nome_scientifico_ricerca;
  const [genere, specie] = p.nome_scientifico.split(/\s+/);
  return `${genere} ${specie}`;
}
