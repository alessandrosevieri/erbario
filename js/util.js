// Funzioni di utilità condivise.

/** Escape HTML per inserire testi del JSON in modo sicuro nei template. */
export function esc(valore) {
  return String(valore ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Normalizza un testo per la ricerca: minuscolo, senza accenti né punteggiatura. */
export function normalizza(testo) {
  return String(testo ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Formatta secondi in mm:ss (o h:mm:ss). */
export function formattaTempo(secondi) {
  const s = Math.max(0, Math.ceil(secondi));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const due = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${due(m)}:${due(r)}` : `${due(m)}:${due(r)}`;
}

/** Converte un frammento HTML (es. il campo "Artist" di Wikimedia) in testo semplice. */
export function testoDaHtml(html) {
  const doc = new DOMParser().parseFromString(String(html ?? ''), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

/** Icone SVG riutilizzate nei template. */
export const icone = {
  cuore: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  timer: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
  cerca: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
};
