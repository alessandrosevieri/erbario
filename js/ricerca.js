// Ricerca in linguaggio naturale, deterministica (nessuna IA).
// Trasforma frasi come "ho il mal di testa, come si preparava?" in "concetti":
//   1. riconosce i disturbi tramite un dizionario di sinonimi (SINONIMI)
//   2. scarta le parole di contorno (PAROLE_VUOTE)
//   3. le parole rimaste diventano concetti singoli, con una tolleranza
//      sulla desinenza (scottatura/scottature, foglia/foglie).
// Una pianta corrisponde se contiene TUTTI i concetti.
//
// Per insegnare all'app nuovi modi di dire basta aggiungere voci a SINONIMI:
// "etichetta" è ciò che viene mostrato, "frasi" ciò che l'utente può scrivere,
// "cerca" le parole che devono comparire nelle schede (usi_tradizionali / usi).

import { normalizza } from './util.js';

/** Alternative di un disturbo come parole intere (con spazi ai lati): "vene" non trova "Veneto". */
export const alternativeDi = (g) => g.cerca.map((c) => ` ${normalizza(c)} `);

export const SINONIMI = [
  { etichetta: 'mal di testa', frasi: ['mal di testa', 'mal di capo', 'dolore alla testa', 'testa che fa male', 'cefalea', 'emicrania'], cerca: ['mal di testa', 'cefalea'] },
  { etichetta: 'mal di gola', frasi: ['mal di gola', 'gola irritata', 'gola infiammata', 'faringite', 'raucedine', 'abbassamento di voce', 'gola'], cerca: ['gola'] },
  { etichetta: 'tosse', frasi: ['tosse secca', 'tosse grassa', 'tosse', 'catarro', 'bronchite'], cerca: ['tosse'] },
  { etichetta: 'raffreddore e influenza', frasi: ['raffreddore', 'raffreddato', 'influenza', 'naso chiuso', 'naso che cola', 'sinusite', 'naso'], cerca: ['raffreddore', 'naso chiuso'] },
  { etichetta: 'febbre', frasi: ['febbre', 'febbricola', 'brividi', 'sudare'], cerca: ['febbre'] },
  { etichetta: 'sonno', frasi: ['insonnia', 'non riesco a dormire', 'non dormo', 'dormire', 'dormo male', 'sonno'], cerca: ['sonno'] },
  { etichetta: 'nervosismo', frasi: ['ansia', 'agitazione', 'agitato', 'nervosismo', 'nervoso', 'stress', 'calmante', 'rilassarsi', 'rilassante'], cerca: ['calmante', 'nervosismo'] },
  { etichetta: 'malinconia', frasi: ['malinconia', 'tristezza', 'umore', 'giu di morale'], cerca: ['malinconia'] },
  { etichetta: 'digestione', frasi: ['mal di stomaco', 'pesantezza di stomaco', 'indigestione', 'digestione', 'digerire', 'digestivo', 'dopo pranzo', 'stomaco'], cerca: ['digestione'] },
  { etichetta: 'pancia gonfia e coliche', frasi: ['mal di pancia', 'pancia gonfia', 'gonfiore di pancia', 'aria nella pancia', 'meteorismo', 'coliche', 'colica', 'gonfiore', 'pancia'], cerca: ['gonfiore', 'coliche', 'intestino'] },
  { etichetta: 'nausea', frasi: ['nausea', 'vomito', 'mal d auto', 'mal di mare', 'voltastomaco'], cerca: ['nausea'] },
  { etichetta: 'stitichezza', frasi: ['stitichezza', 'stitico', 'stitica', 'stipsi', 'intestino pigro', 'non vado in bagno'], cerca: ['stitichezza'] },
  { etichetta: 'poco appetito', frasi: ['inappetenza', 'poco appetito', 'non ho fame', 'appetito', 'aperitivo'], cerca: ['appetito'] },
  { etichetta: 'diarrea', frasi: ['diarrea', 'dissenteria', 'scariche', 'intestino irritato', 'mal di pancia con diarrea'], cerca: ['diarrea'] },
  { etichetta: 'vie urinarie', frasi: ['cistite', 'bruciore a urinare', 'bruciore urinario', 'vie urinarie', 'vescica', 'urinare', 'pipi che brucia', 'calcoli renali', 'reni'], cerca: ['vie urinarie'] },
  { etichetta: 'gambe pesanti e vene', frasi: ['gambe pesanti', 'gambe gonfie', 'vene varicose', 'varici', 'capillari', 'circolazione', 'vene'], cerca: ['gambe pesanti', 'vene'] },
  { etichetta: 'verruche', frasi: ['verruche', 'verruca', 'porri sulla pelle'], cerca: ['verruche'] },
  { etichetta: 'foruncoli e brufoli', frasi: ['foruncoli', 'foruncolo', 'brufoli', 'brufolo', 'acne', 'ascesso', 'pelle impura'], cerca: ['foruncoli', 'brufoli'] },
  { etichetta: 'piedi sudati', frasi: ['piedi sudati', 'sudore dei piedi', 'piedi che puzzano', 'sudorazione dei piedi'], cerca: ['piedi sudati'] },
  { etichetta: 'dolori mestruali', frasi: ['dolori mestruali', 'mestruazioni', 'ciclo doloroso', 'ciclo'], cerca: ['dolori mestruali'] },
  { etichetta: 'scottature', frasi: ['scottature', 'scottatura', 'scottato', 'scottata', 'bruciature', 'bruciatura', 'ustione', 'eritema solare'], cerca: ['scottature'] },
  { etichetta: 'punture di insetto', frasi: ['punture di insetto', 'puntura di zanzara', 'punture di zanzara', 'puntura di vespa', 'puntura di ape', 'zanzare', 'zanzara', 'vespa', 'puntura', 'punture'], cerca: ['punture'] },
  { etichetta: 'piccoli tagli', frasi: ['taglio', 'tagli', 'tagliato', 'ferita', 'ferite', 'graffio', 'graffi', 'escoriazione', 'sbucciatura'], cerca: ['tagli', 'ferite'] },
  { etichetta: 'pelle arrossata o secca', frasi: ['pelle arrossata', 'pelle secca', 'pelle screpolata', 'screpolature', 'mani screpolate', 'labbra screpolate', 'geloni', 'arrossamento', 'irritazione', 'prurito', 'pelle'], cerca: ['pelle', 'screpolature'] },
  { etichetta: 'dolori muscolari e articolari', frasi: ['dolori muscolari', 'dolori articolari', 'mal di schiena', 'torcicollo', 'reumatismi', 'artrosi', 'contusione', 'contusioni', 'botta', 'botte', 'lividi', 'livido', 'storta', 'distorsione', 'dolori', 'dolore', 'muscoli', 'articolazioni'], cerca: ['dolori muscolari', 'dolori articolari', 'contusioni', 'lividi'] },
  { etichetta: 'stanchezza', frasi: ['stanchezza', 'stanco', 'stanca', 'spossatezza', 'debolezza', 'convalescenza', 'ricostituente'], cerca: ['stanchezza', 'ricostituente'] },
  { etichetta: 'bocca, gengive e alito', frasi: ['gengive', 'mal di denti', 'denti', 'alito cattivo', 'alito', 'afte', 'bocca'], cerca: ['gengive', 'denti', 'alito', 'afte'] },
  { etichetta: 'capelli', frasi: ['caduta dei capelli', 'capelli', 'forfora'], cerca: ['capelli'] },
  { etichetta: 'unghie fragili', frasi: ['unghie fragili', 'unghie'], cerca: ['unghie'] },
  { etichetta: 'depurativo', frasi: ['depurare', 'depurativo', 'disintossicare', 'fegato', 'cura di primavera'], cerca: ['depurativo', 'fegato'] },
  { etichetta: 'diuretico', frasi: ['diuretico', 'ritenzione', 'gonfiore alle gambe', 'fare pipi'], cerca: ['diuretico'] },
  { etichetta: 'cuore', frasi: ['cuore', 'palpitazioni', 'batticuore'], cerca: ['cuore'] },
  { etichetta: 'occhi stanchi', frasi: ['occhi stanchi', 'occhi gonfi', 'borse sotto gli occhi', 'occhi', 'palpebre'], cerca: ['occhi'] },
];

// Parole di contorno da ignorare nelle domande
const PAROLE_VUOTE = new Set(`
  a ad al alla alle allo ai agli anche avere avevo c ce che chi ci come con contro cosa cose cura curare curava
  da dal dalla dei del della delle di do dove e ed era erano essere fa fare faceva facevano gli ha hai ho
  i il in io la le li lo ma me mi mia mio molto nei nel nella ne no non o oppure per perche piu poi qual quale
  quali qualcosa quando questo questa rimedi rimedio rimediare se si sono sento soffro su sul sulla ti tipo
  tradizionale tradizionali tradizione tra un una uno usa usare usato usati usava usavano uso usi vorrei
  metodi metodo preparare preparava preparavano preparazione preparazioni prepara pianta piante erba erbe
  aiuta aiutare serve servono buono buona adatto contro nonna nonni nonne casa popolare popolari antico antichi
  sempre spesso ogni volta oggi ieri forte leggero po poco tanto troppo giorni giorno notte sera mattina
  dito dita mano mani piede piedi braccio braccia gamba gambe collo faccia viso fronte pancia schiena petto
  bambino bambina bambini figlio figlia marito moglie mamma papa nonno nonna anziano anziana
`.split(/\s+/).filter(Boolean));

/**
 * Analizza il testo dell'utente.
 * @returns {{ concetti: string[][], concettiDisturbi: string[][], disturbi: string[] }}
 *   concetti: per ognuno, un elenco di alternative (basta che una compaia)
 *   disturbi: etichette dei disturbi riconosciuti (per l'interfaccia)
 */
export function analizzaDomanda(testo) {
  let q = ` ${normalizza(testo)} `;
  const concetti = [];
  const concettiDisturbi = [];
  const disturbi = [];

  // Frasi più lunghe prima ("mal di testa" prima di "testa")
  const voci = SINONIMI.flatMap((g) => g.frasi.map((f) => ({ g, f: normalizza(f) })))
    .sort((a, b) => b.f.length - a.f.length);
  for (const { g, f } of voci) {
    if (q.includes(` ${f} `)) {
      q = q.replaceAll(` ${f} `, ' ');
      if (!disturbi.includes(g.etichetta)) {
        disturbi.push(g.etichetta);
        concetti.push(alternativeDi(g));
        concettiDisturbi.push(alternativeDi(g));
      }
    }
  }

  for (const parola of q.split(' ')) {
    if (!parola || PAROLE_VUOTE.has(parola) || parola.length < 2) continue;
    // tolleranza sulla desinenza: "scottatura" trova "scottature"
    // parola libera: deve INIZIARE una parola della scheda ("sardegn" trova "sardegna")
    concetti.push([` ${parola.length > 4 ? parola.slice(0, -1) : parola}`]);
  }
  return { concetti, concettiDisturbi, disturbi };
}

/** true se il testo indicizzato (con spazi ai lati) contiene tutti i concetti. */
export function corrisponde(indice, concetti) {
  return concetti.every((alternative) => alternative.some((a) => indice.includes(a)));
}

/** true se il testo contiene almeno uno dei concetti (per evidenziare le preparazioni). */
export function corrispondeAlcuno(indice, concetti) {
  return concetti.some((alternative) => alternative.some((a) => indice.includes(a)));
}
