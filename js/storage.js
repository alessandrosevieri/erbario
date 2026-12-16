// Persistenza locale (localStorage): disclaimer accettato e preferiti dell'erbario personale.
// Tutte le letture/scritture sono protette da try/catch: in modalità privata
// o con storage pieno l'app continua a funzionare (senza memoria).

const CHIAVE_DISCLAIMER = 'erbario.disclaimer.v1';
const CHIAVE_PREFERITI = 'erbario.preferiti.v1';

function leggi(chiave, predefinito) {
  try {
    const v = localStorage.getItem(chiave);
    return v === null ? predefinito : JSON.parse(v);
  } catch {
    return predefinito;
  }
}

function scrivi(chiave, valore) {
  try {
    localStorage.setItem(chiave, JSON.stringify(valore));
  } catch {
    /* storage non disponibile: ignoriamo */
  }
}

// ---- Disclaimer ----
export const disclaimerAccettato = () => Boolean(leggi(CHIAVE_DISCLAIMER, false));
export const accettaDisclaimer = () => scrivi(CHIAVE_DISCLAIMER, { accettato: true, data: new Date().toISOString() });

// ---- Preferiti ----
// Struttura: { piante: ["malva", ...], preparazioni: ["malva-infuso-fiori", ...] }
export function preferiti() {
  const p = leggi(CHIAVE_PREFERITI, null);
  return { piante: p?.piante ?? [], preparazioni: p?.preparazioni ?? [] };
}

export function ePreferito(tipo, id) {
  return preferiti()[tipo].includes(id);
}

/** Aggiunge o rimuove un preferito; restituisce il nuovo stato (true = salvato). */
export function alternaPreferito(tipo, id) {
  const p = preferiti();
  const lista = new Set(p[tipo]);
  const ora = !lista.has(id);
  ora ? lista.add(id) : lista.delete(id);
  p[tipo] = [...lista];
  scrivi(CHIAVE_PREFERITI, p);
  return ora;
}
