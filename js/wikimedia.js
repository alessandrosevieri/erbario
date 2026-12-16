// Ricerca di foto reali su Wikimedia Commons (API pubblica e gratuita, nessuna chiave).
// Chiamata deterministica: cerca file immagine nel namespace 6 (File:) usando il nome scientifico.
// Documentazione: https://commons.wikimedia.org/w/api.php

import { testoDaHtml } from './util.js';

const ENDPOINT = 'https://commons.wikimedia.org/w/api.php';
const memoria = new Map(); // cache in memoria per la sessione

/**
 * Restituisce un array di foto { miniatura, pagina, titolo, autore, licenza, urlLicenza }.
 * @param {string} nomeScientifico es. "Malva sylvestris"
 * @param {number} quante numero massimo di risultati
 */
export async function cercaFotoCommons(nomeScientifico, quante = 12) {
  const chiave = `${nomeScientifico}|${quante}`;
  if (memoria.has(chiave)) return memoria.get(chiave);

  const parametri = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',                       // necessario per le richieste CORS anonime
    generator: 'search',
    gsrsearch: `"${nomeScientifico}" filetype:bitmap`,
    gsrnamespace: '6',                 // solo file
    gsrlimit: String(quante),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime',
    iiurlwidth: '480',                 // miniatura leggera
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ObjectName',
  });

  const controllo = new AbortController();
  const scadenza = setTimeout(() => controllo.abort(), 12000);
  let risposta;
  try {
    risposta = await fetch(`${ENDPOINT}?${parametri}`, { signal: controllo.signal });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'Il server di Wikimedia non risponde (tempo scaduto).' : 'Connessione non disponibile.');
  } finally {
    clearTimeout(scadenza);
  }
  if (!risposta.ok) throw new Error(`Wikimedia Commons ha risposto con errore ${risposta.status}.`);

  const dati = await risposta.json();
  if (dati.error) throw new Error(dati.error.info || 'Errore dall\'API di Wikimedia.');

  const pagine = dati.query?.pages ?? [];
  const foto = pagine
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime)) return null;
      const meta = info.extmetadata ?? {};
      return {
        titolo: testoDaHtml(meta.ObjectName?.value) || p.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, ''),
        miniatura: info.thumburl || info.url,
        pagina: info.descriptionurl,
        autore: testoDaHtml(meta.Artist?.value) || 'Autore non indicato',
        licenza: meta.LicenseShortName?.value || 'Licenza: vedi pagina del file',
        urlLicenza: meta.LicenseUrl?.value || info.descriptionurl,
      };
    })
    .filter(Boolean);

  memoria.set(chiave, foto);
  return foto;
}
