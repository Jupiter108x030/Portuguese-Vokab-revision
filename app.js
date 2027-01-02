/* Programm des Vokabeltrainers. Wird von index.html nach vokabeln.js geladen. */
/* =====================================================================
   EINSTELLUNG: Firebase (echte Konten, E-Mail zum Zurücksetzen, Speicherung online)
   Trage hier die Daten aus der Firebase-Konsole ein (Projekteinstellungen > Web-App):
   const FIREBASE_CONFIG = { apiKey:"...", authDomain:"...", projectId:"...", appId:"..." };
   Solange hier null steht, läuft die Seite im Testmodus: Konten nur in diesem Browser, kein E-Mail-Versand.
   ===================================================================== */
const FIREBASE_CONFIG = { 
  apiKey: "AIzaSyB6CQH3VL1xItg1oRYriVC2b1NFd_QQZpM",
  authDomain: "portuguese-vokab.firebaseapp.com",
  projectId: "portuguese-vokab",
  storageBucket: "portuguese-vokab.firebasestorage.app",
  messagingSenderId: "568642010295",
  appId: "1:568642010295:web:26e69acf3f3a97dc4be132"
};
/* FEEDBACK: Nachrichten aus dem Feedback-Formular gehen über Web3Forms an das Postfach, das dort zu diesem Schlüssel gehört.
   Der Schlüssel ist kein Geheimnis und darf hier stehen. Die E-Mail-Adresse selbst steht absichtlich nicht im Code. */
const FEEDBACK_URL = 'https://api.web3forms.com/submit';
const FEEDBACK_KEY = 'e2bb48e6-c078-4245-8513-916150aa3262';
const FEEDBACK_MAX = 3000; // so viele Zeichen darf eine Nachricht haben
/* ERINNERUNG: öffentlicher Schlüssel für Push-Nachrichten (kein Geheimnis). Er gehört zum Dienstkonto im GitHub-Secret FIREBASE_SERVICE_ACCOUNT
   und steht im Protokoll des Workflows „Erinnerung an die Tagesserie“. Solange hier nichts steht, ist die Erinnerung unter „Konto“ nicht zu sehen. */
const PUSH_SCHLUESSEL = '';
const USE_FB = !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey);
const FB_VERSION = '10.12.2';

/* ---------- SPRACHE (Deutsch oder Englisch, Auswahl unter „Konto“) ----------
   Jeder sichtbare Text steht als T('deutsch', 'englisch') direkt an seiner Stelle, neue Texte bitte genauso schreiben.
   Die Sprache steht im Konto (d.sprache) und gilt auf jedem Gerät. Zusätzlich merkt sich der Browser die letzte (pv_sprache),
   damit auch Anmeldung und Ladetext passen. Gespeicherte Daten benutzen immer die deutschen Namen (z. B. "Stufe 1"),
   deshalb bleibt der Lernfortschritt beim Umschalten gleich.
   Beim ersten Besuch ist die Anmeldeseite englisch, beim Registrieren wählt man die Sprache. Konten ohne gespeicherte Sprache sind deutsch. */
let SPRACHE = 'en';
const T = (de, en) => SPRACHE === 'en' ? en : de;
function setzeSprache(s, merken = true){
  SPRACHE = s === 'en' ? 'en' : 'de'; if(merken) save('pv_sprache', SPRACHE);
  document.documentElement.lang = SPRACHE;
  document.title = 'VerbaGo';
}
const stufenName = st => T(st.name, st.name.replace('Stufe', 'Level'));

/* ---------- Vokabeln: kommen aus der Datei vokabeln.js (nur Vokabeln, Stufen mit je 15, neue Stufen dürfen noch leer sein) ---------- */
const STUFEN = (typeof VOCAB_DATA !== 'undefined') ? VOCAB_DATA.stufen : [];
const VOCAB = STUFEN.flatMap(st => st.vokabeln);
/* Übersetzungen einer Vokabel in der gewählten Sprache. Jeder Eintrag ist eine Liste: zuerst das angezeigte Wort, danach Varianten, die auch zählen */
const uebersetzungen = v => T(v.de, v.en || v.de).map(w => w.split('|'));
const woerter = v => uebersetzungen(v).map(w => w[0]);
/* In Frage und Lösung stehen Nomen groß („Pente“, „Kamm“), alles andere bleibt klein. Nomen = hat ein Geschlecht (g), ist aber kein Pronomen (p) und nicht keinNomen.
   In GROSS stehen Übersetzungen, bei denen nicht einfach der erste Buchstabe groß wird. */
const GROSS = { 'guten morgen':'guten Morgen', 'guten tag':'guten Tag', 'guten nachmittag':'guten Nachmittag', 'gute nacht':'gute Nacht', 'guten abend':'guten Abend',
  'auf wiedersehen':'auf Wiedersehen', 'entschuldigung':'Entschuldigung', 'bemaltes bild':'bemaltes Bild', 'hno-arzt':'HNO-Arzt', 'u-bahn':'U-Bahn', 'ent doctor':'ENT doctor' };
const istNomen = v => (!!v.g || !!v.nomen) && !v.p && !v.keinNomen;
const gross = (wort, v) => istNomen(v) ? wort[0].toUpperCase() + wort.slice(1) : wort;
const deGross = (w, v) => (v.schreib || [])[v.de.indexOf(w)] || GROSS[w] || gross(w, v); // schreib = eigene Vokabeln, siehe dort
const anzeigeDe = v => woerter(v).map(w => deGross(w, v)).join(', ');
const anzeigePt = v => gross(ptBeide(v), v);
/* Das Geschlecht steht bei einer Übersetzung nur, wenn man es zum Unterscheiden braucht: bei Pronomen und z. B. bei „friend“ (amigo, amiga) */
const zeigtG = v => !!v.p || VOCAB.some(x => x.g && v.g && x.g !== v.g && woerter(x).join() === woerter(v).join());
/* ---------- BEISPIELSÄTZE (Liste „saetze“ in vokabeln.js) ----------
   In jedem Satz werden die Vokabeln gesucht, genau so geschrieben wie in der Liste. Längere zuerst, damit „casa de banho“ nicht auch als „casa“ zählt. */
const SATZ_RE = new RegExp('(' + VOCAB.filter(v => !v.gruppe).map(v => v.pt).sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}-])|[\\p{L}-]+', 'giu'); // Vokabel (Gruppe 1) oder irgendein anderes ganzes Wort
/* Präpositionen stehen in fast jedem Satz. Für sie gelten nur die Sätze, die in vokabeln.js mit „fuer“ für sie geschrieben sind */
const NUR_EIGENE_SAETZE = new Set(STUFEN.filter(st => st.eigeneSaetze).flatMap(st => st.vokabeln.map(v => v.id)));
const SAETZE = ((typeof VOCAB_DATA !== 'undefined' && VOCAB_DATA.saetze) || []).map(s => {
  const drin = new Set([...s.pt.matchAll(SATZ_RE)].map(m => (m[1] || '').toLowerCase()));
  const vokabeln = VOCAB.filter(v => drin.has(v.pt.toLowerCase()) && (!NUR_EIGENE_SAETZE.has(v.id) || s.fuer === v.pt));
  return { ...s, ids:vokabeln.map(v => v.id), stufe:Math.max(0, ...vokabeln.map(v => STUFEN.findIndex(st => st.vokabeln.includes(v)))) };
});
/* Zufälliger Satz zu einer Vokabel, möglichst nur mit Vokabeln aus Stufen, die schon frei sind */
function waehleSatz(v){
  const alle = SAETZE.filter(s => s.ids.includes(v.id)), bekannt = alle.filter(s => s.stufe <= data().level), pool = bekannt.length ? bekannt : alle;
  return pool[Math.floor(Math.random() * pool.length)] || null;
}
/* Der portugiesische Satz, die abgefragte Vokabel ist hervorgehoben */
const satzPt = (s, v) => esc(s.pt).replace(SATZ_RE, (wort, vokabel) => {
  const x = vokabel && VOCAB.find(y => y.pt.toLowerCase() === vokabel.toLowerCase());
  if(!x) return wort;
  const form = ptOf(x), neu = form === x.pt ? wort : wort[0] === wort[0].toUpperCase() ? form[0].toUpperCase() + form.slice(1) : form;
  return x === v ? `<b>${esc(neu)}</b>` : esc(neu);
});
const satzFeld = (s, v) => s ? `<div class="satz"><p class="eyebrow">${T('Beispielsatz', 'Example sentence')}</p><div class="mitlaut"><p class="satzpt" lang="pt">${satzPt(s, v)}</p>${lautKnopf(satzPt(s))}</div><p class="muted">${esc(T(s.de, s.en))}</p></div>` : '';
/* ---------- LÜCKENSÄTZE (Liste „lueckensaetze“ in vokabeln.js) ----------
   Eine andere Art, eine Vokabel abzufragen: ein portugiesischer Satz mit Lücke, die Übersetzung kommt erst nach dem Prüfen.
   Gezählt wird die Vokabel, nie der Satz. Das Ergebnis gilt wie bei jeder anderen Frage. Wann die Vokabel drankommt, entscheiden nur die LERNREGELN.
   Nur beim Lernen und nur bei Vokabeln, die mindestens 4-mal in Folge richtig waren (LUECKE_AB),
   dann ist es von je 4 Abfragen derselben Vokabel genau eine, zufällig ausgelost (siehe ABFRAGERICHTUNG).
   Im Gold-Test ist die dritte Frage zu jeder Vokabel ein Lückensatz (siehe Stufentest). Im Silber-Test und beim Fehlerüben gibt es keine. */
const LUECKE_AB = ['richtig4', 'richtig5'];
const LUECKEN = {}; // LUECKEN[id] = alle Sätze zu dieser Vokabel, aufgeteilt in den Text vor und nach der Lücke
((typeof VOCAB_DATA !== 'undefined' && VOCAB_DATA.lueckensaetze) || []).forEach(s => {
  const [, vor, wort, nach] = /^(.*)\[(.+)\](.*)$/.exec(s.pt), v = VOCAB.find(x => x.pt.toLowerCase() === wort.toLowerCase());
  if(v) (LUECKEN[v.id] = LUECKEN[v.id] || []).push({ ...s, vor, wort, nach });
});
/* Zufälliger Satz, aber erst wieder derselbe, wenn alle anderen dieser Vokabel dran waren */
const lueckenRest = {};
const lueckeErlaubt = id => S.mode === 'learn' && !!LUECKEN[id] && LUECKE_AB.includes(eintrag(data(), id).status);
function waehleLuecke(v){
  const verb = v.gruppe && naechstesVerb(v), nr = verb ? `${v.id} ${verb.pt}` : v.id;
  if(!(lueckenRest[nr] || []).length) lueckenRest[nr] = mischen(verb ? LUECKEN[v.id].filter(s => s.verb === verb) : LUECKEN[v.id]);
  return lueckenRest[nr].pop();
}
/* Verb-Endungen: Die Verben einer Gruppe (-ar, -er, -ir) kommen reihum in zufälliger Reihenfolge, über alle Pronomen hinweg und nie zweimal direkt nacheinander.
   Präsens und Vergangenheit haben getrennte Reihen */
const gleicheReihe = (x, v) => x.gruppe === v.gruppe && x.zeit === v.zeit;
const verbRest = {}, letztesVerb = {};
function naechstesVerb(v){
  const reihe = `${v.gruppe} ${v.zeit || ''}`;
  if(!(verbRest[reihe] || []).length){
    const liste = mischen([...new Set(VOCAB.filter(x => gleicheReihe(x, v)).flatMap(x => LUECKEN[x.id] || []).map(s => s.verb))]);
    if(liste.length > 1 && liste[liste.length - 1] === letztesVerb[reihe]) liste.unshift(liste.pop());
    verbRest[reihe] = liste;
  }
  return letztesVerb[reihe] = verbRest[reihe].pop();
}
/* Der ganze Satz mit eingesetztem Wort. Mit v ist das Wort aus der Lücke hervorgehoben, und nur dieses */
const lueckeGanz = (s, v) => { const [vor, wort, nach] = [s.vor, s.wort, s.nach].map(pt => satzPt({ pt })); return vor + (v ? `<b>${wort}</b>` : wort) + nach; };
/* In Stufe 17 sind die Wörter zu schwer zum Schreiben. Dort wählt man das fehlende Wort aus allen Vokabeln der Stufe aus */
const wahlWoerter = (v, s) => v.gruppe ? s.unregelmaessig && alleFormen(v, s.verb) : NUR_AUS_PT.has(v.id) ? STUFEN.find(st => st.vokabeln.some(x => x.id === v.id)).vokabeln.map(ptOf).sort((a, b) => a.localeCompare(b, 'pt')) : null;
function evaluateLuecke(answer){
  const v = S.item, n = norm(answer), auch = (S.luecke.auch || []).map(w => VOCAB.find(x => x.pt === w)).filter(Boolean);
  if(!n) return false;
  if(v.gruppe) return formStimmt(n, [S.form.form, `${S.form.pron} ${S.form.form}`], v); // Verb in der passenden Form, auch mit Pronomen davor
  if(v.auchPt && n === v.auchPt[0]){ S.hinweis = auchPtHinweis(v, n); return true; }
  const moeglich = [v, ...auch], treffer = moeglich.find(x => norm(ptOf(x)) === n);
  if(!treffer){
    if(v.w && [v.w, (v.auchPt || [])[1]].includes(n)){ S.hinweis = T(`„${n}“ ist die weibliche Form. In diesen Satz passt die männliche.`, `“${n}” is the feminine form. This sentence needs the masculine one.`); return false; }
    const fast = moeglich.find(x => ohneAkzent(norm(ptOf(x))) === ohneAkzent(n));
    if(fast) S.hinweis = T('Nur die Akzente stimmen nicht.', 'Only the accents are wrong.');
    return false;
  }
  if(treffer !== v) S.hinweis = T(`Gesucht war „${ptOf(v)}“, „${ptOf(treffer)}“ passt hier aber auch.`, `We were looking for “${ptOf(v)}”, but “${ptOf(treffer)}” fits here too.`);
  return true;
}
/* ---------- VERB-ENDUNGEN (Präsens: Stufe 12 Einzahl, Stufe 13 Mehrzahl. Vergangenheit: Stufe 31 Einzahl, Stufe 32 Mehrzahl. Einträge mit „gruppe“ in vokabeln.js) ----------
   Abgefragt wird die Endung im Präsens, z. B. „nós fal…“ → „amos“. Abstände, Fehler-Speicher und Tests gelten wie bei Vokabeln.
   Jedes Pronomen ist mit jeder Gruppe (-ar, -er, -ir) ein eigener Eintrag. Das Verb wird bei jeder Frage neu ausgelost, damit man die Regel lernt und nicht einzelne Wörter. Aus dem Deutschen wird nicht gefragt.
   Lückensätze gibt es auch: Dort fehlt das ganze Verb, z. B. „Todas as noites, eu ____ (falar) ao telemóvel com a avó.“ → „falo“. Gezählt wird wieder die Endung.
   Vergangenheit = Pretérito perfeito simples (eu falei). Diese Einträge haben zeit:"perfeito", alles andere läuft gleich. */
const VERBEN = (typeof VOCAB_DATA !== 'undefined' && VOCAB_DATA.verben) || [];
/* Unregelmäßige Verben kommen nur in Lückensätzen vor. Passt die gesuchte Form nicht zur Regel (eu sou, ele faz, auch eu durmo),
   wählt man sie aus den Formen des Verbs aus. Passt sie (tu fazes, nós temos), schreibt man sie wie sonst. */
const VERBEN_UNREGELMAESSIG = (typeof VOCAB_DATA !== 'undefined' && VOCAB_DATA.verbenUnregelmaessig) || [];
const PERSONEN = [['eu'], ['tu'], ['ele', 'ela', 'você'], ['nós'], ['vós'], ['eles', 'elas', 'vocês']]; // Reihenfolge von „praesens“
/* Pronomen: [deutsch, englisch, Nummer der deutschen Form] */
const PRONOMEN = {
  eu:['ich', 'I', 0], tu:['du', 'you', 1], ele:['er', 'he', 2], ela:['sie', 'she', 2], 'você':['Sie', 'you', 5],
  'nós':['wir', 'we', 3], 'vós':['ihr', 'you', 4], eles:['sie', 'they', 5], elas:['sie', 'they', 5], 'vocês':['Sie', 'you', 5]
};
const endungVon = v => v.de[0].slice(1); // ohne den Strich
const zeitName = v => v.zeit ? T('Vergangenheit', 'Past tense') : T('Präsens', 'Present tense');
/* Verben, nach deren Endung gefragt wird. Manche gibt es nur in der Vergangenheit, sie waren vor Stufe 12 noch nicht dran */
const verbenFuer = v => VERBEN.filter(x => x.pt.endsWith(v.gruppe) && (v.zeit || !x.nurVergangenheit));
const zufall = liste => liste[Math.floor(Math.random() * liste.length)];
/* Das Verb passend zum Eintrag gebeugt: [Pronomen, Verb] auf Deutsch und Englisch, dazu Stamm und ganze Form auf Portugiesisch */
function beuge(v, verb){
  const [de, en, nr] = PRONOMEN[v.pron], ich = v.pron === 'eu', basis = verb.pt.slice(0, -2);
  const [stammEu, formen, deutsch, englisch] = v.zeit ? [verb.stammEuPerfeito, verb.perfeito, verb.vergangen, verb.enVergangen] : [verb.stammEu, verb.praesens, verb.formen, verb.en];
  const stamm = (ich && stammEu) || basis, form = formen ? formen[PERSONEN.findIndex(p => p.includes(v.pron))] : stamm + endungVon(v);
  return { stamm, form, unregelmaessig:form !== basis + endungVon(v), de:[de, deutsch[nr]], en:[en, ich && englisch[2] || ['he', 'she'].includes(en) && englisch[1] || englisch[0]] };
}
/* Alle Formen eines Verbs in derselben Zeit zum Auswählen, nach dem Alphabet, damit die Reihenfolge nichts verrät */
const alleFormen = (v, verb) => [...new Set(VOCAB.filter(x => gleicheReihe(x, v)).map(x => beuge(x, verb).form))].sort((a, b) => a.localeCompare(b, 'pt'));
function waehleForm(v, festes){ // ohne festes Verb möglichst nicht zweimal hintereinander dasselbe
  const passend = verbenFuer(v), andere = passend.filter(x => !S.form || x !== S.form.verb);
  const verb = festes || zufall(andere.length ? andere : passend), { stamm, form, de, en } = beuge(v, verb), [teilDe, teilEn] = verb.teil || [];
  const deutsch = de.join(' '), englisch = [...en, teilEn].filter(Boolean).join(' ');
  const sinn = T([deutsch, teilDe].filter(Boolean).join(' '), englisch);
  if(festes) return { verb, pron:v.pron, stamm, form, sinn }; // im Lückensatz steht schon ein ganzer Satz
  const [ptEnde, deEnde, enEnde] = zufall(verb.ergaenzungen), gross = s => s[0].toUpperCase() + s.slice(1);
  /* In der Vergangenheit beginnt der Satz mit „ontem“, sonst wäre z. B. „nós bebemos“ nicht vom Präsens zu unterscheiden */
  if(v.zeit) return { verb, pron:v.pron, stamm, form, sinn,
    satz:{ anfang:`Ontem, ${v.pron}`, ende:ptEnde, de:['Gestern', de[1], de[0], deEnde, teilDe].filter(Boolean).join(' ') + '.', en:`Yesterday, ${englisch} ${enEnde}.` } };
  return { verb, pron:v.pron, stamm, form, sinn,
    satz:{ anfang:gross(v.pron), ende:ptEnde, de:gross([deutsch, deEnde, teilDe].filter(Boolean).join(' ')) + '.', en:gross(`${englisch} ${enEnde}`) + '.' } };
}
/* Lückensätze für die Endungen: aus jedem Satz in „lueckenVerben“ (Präsens) und „lueckenVerbenPerfeito“ (Vergangenheit) wird für jedes Pronomen ein eigener */
[['lueckenVerben', ''], ['lueckenVerbenPerfeito', 'perfeito']].forEach(([liste, zeit]) => ((typeof VOCAB_DATA !== 'undefined' && VOCAB_DATA[liste]) || []).forEach(s => {
  const verb = [...VERBEN, ...VERBEN_UNREGELMAESSIG].find(x => x.pt === s.verb), setze = (text, [pron, form]) => text.replace('{p}', pron).replace('{v}', form);
  if(verb) VOCAB.filter(v => v.gruppe && (v.zeit || '') === zeit && verb.pt.endsWith(v.gruppe)).forEach(v => {
    const { form, unregelmaessig, de, en } = beuge(v, verb), [vor, nach] = s.pt.replace('{p}', v.pron).split('{v}');
    (LUECKEN[v.id] = LUECKEN[v.id] || []).push({ verb, unregelmaessig, vor, wort:form, nach, de:setze(s.de, de), en:setze(s.en, en) });
  });
}));
/* ---------- WÖRTERHILFE (Liste „woerterhilfe“ in vokabeln.js) ----------
   In Lückensätzen bis Stufe HILFE_BIS sind Wörter, die noch nicht dran waren, gepunktet unterstrichen. Antippen zeigt die Übersetzung.
   Dran waren: alle Vokabeln bis zur Stufe des Satzes oder bis zur eigenen Stufe, wenn man schon weiter ist, auch in der Mehrzahl,
   dazu die Formen der regelmäßigen Verben ab den Stufen mit Endungen. */
const HILFE_BIS = 14;
const HILFE = new Map(); // Wort oder Ausdruck → Einträge, die mit „nur“ zuerst
((typeof VOCAB_DATA !== 'undefined' && VOCAB_DATA.woerterhilfe) || []).forEach(h => {
  const liste = HILFE.get(h.pt) || []; HILFE.set(h.pt, h.nur ? [h, ...liste] : [...liste, h]);
});
const HILFE_RE = new RegExp('(?:' + [...HILFE.keys(), ...VOCAB.filter(v => !v.gruppe).map(v => v.pt)].sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}-])|[\\p{L}-]+', 'giu');
const stufeVon = v => STUFEN.findIndex(st => st.vokabeln.some(x => x.id === v.id)); // ab 0 gezählt
function bekannteWoerter(stufe){
  const w = new Set();
  STUFEN.slice(0, stufe + 1).flatMap(st => st.vokabeln).forEach(v => {
    if(v.gruppe) verbenFuer(v).forEach(x => w.add(beuge(v, x).form));
    else [v.pt, ...(v.g && !v.p ? [v.pt + 's', v.pt + 'es'] : [])].forEach(x => w.add(x.toLowerCase()));
  });
  return w;
}
/* Übersetzung eines Wortes aus dem Satz oder '' (schon dran gewesen oder ein Name) */
function hilfeZu(wort, satz, bekannt, v){
  const w = wort.toLowerCase(), liste = HILFE.get(w) || [], genau = liste.find(h => h.nur && satz.includes(h.nur));
  const text = h => h.form && v.p ? T(`Form von „${h.form[0]}“`, `form of “${h.form[1]}”`) : T(h.de, h.en);
  if(genau) return text(genau);
  if(bekannt.has(w)) return '';
  const h = liste.find(x => !x.nur), x = !h && VOCAB.find(y => !y.gruppe && y.pt.toLowerCase() === w);
  return h ? text(h) : x ? anzeigeDe(x) : '';
}
/* Text vor und nach der Lücke, neue Wörter zum Antippen */
function lueckenTeile(s, v, level = data().level){
  const stufe = stufeVon(v);
  if(stufe >= HILFE_BIS) return [s.vor, s.nach].map(pt => satzPt({ pt }));
  const bekannt = bekannteWoerter(Math.max(stufe, level)), satz = `${s.vor}[${s.wort}]${s.nach}`;
  return [s.vor, s.nach].map(text => {
    let html = '', ab = 0;
    for(const m of text.matchAll(HILFE_RE)){
      const hilfe = hilfeZu(m[0], satz, bekannt, v);
      html += esc(text.slice(ab, m.index)) + (hilfe ? `<span class="hilfe" role="button" tabindex="0" data-act="hilfe" data-text="${esc(hilfe)}">${esc(m[0])}</span>` : satzPt({ pt:m[0] }));
      ab = m.index + m[0].length;
    }
    return html + esc(text.slice(ab));
  });
}
/* Kleine Blase mit der Übersetzung über dem Wort. Ohne render(), damit die angefangene Antwort stehen bleibt */
function hilfeWeg(){
  document.querySelectorAll('.hilfeblase').forEach(b => b.remove());
  document.querySelectorAll('.hilfe[aria-expanded]').forEach(w => w.removeAttribute('aria-expanded'));
}
function zeigeHilfe(wort){
  const offen = wort.hasAttribute('aria-expanded');
  hilfeWeg(); if(offen) return;
  const satz = wort.closest('.lueckensatz,.geschichtentext'), blase = document.createElement('span');
  blase.className = 'hilfeblase'; blase.lang = SPRACHE; blase.setAttribute('role', 'status'); blase.textContent = wort.dataset.text;
  satz.append(blase); wort.setAttribute('aria-expanded', 'true');
  const w = wort.getClientRects()[0], r = satz.getBoundingClientRect();
  blase.style.left = Math.max(0, Math.min(r.width - blase.offsetWidth, w.left - r.left + w.width / 2 - blase.offsetWidth / 2)) + 'px';
  blase.style.top = w.top - r.top - blase.offsetHeight - 4 + 'px';
}
/* Richtig ist die Endung allein, auch mit Strich, oder die ganze Form */
function endungStimmt(answer, v){
  const n = norm(answer).replace(/^[-–…]\s*/, ''), f = S.form;
  return formStimmt(n, [endungVon(v), f.form, `${f.pron} ${f.form}`], v);
}
/* Akzente müssen stimmen. Bei „nós falámos“ ist er der einzige Unterschied zum Präsens („nós falamos“), das sagt der Hinweis */
function formStimmt(n, richtig, v){
  if(richtig.includes(n)) return true;
  if(n && richtig.some(w => ohneAkzent(w) === ohneAkzent(n))) S.hinweis = v.zeit && v.pron === 'nós' && v.gruppe === 'ar'
    ? T('Ohne den Akzent auf dem a ist es das Präsens.', 'Without the accent on the a it is the present tense.') : T('Nur die Akzente stimmen nicht.', 'Only the accents are wrong.');
  return false;
}
/* Beispielsatz zur abgefragten Form, erst nach dem Prüfen und nicht in Tests */
const formSatz = ({ satz, form }) => `<div class="satz"><p class="eyebrow">${T('Beispielsatz', 'Example sentence')}</p><div class="mitlaut"><p class="satzpt" lang="pt">${esc(satz.anfang)} <b>${esc(form)}</b> ${esc(satz.ende)}.</p>${lautKnopf(esc(`${satz.anfang} ${form} ${satz.ende}.`))}</div><p class="muted">${esc(T(satz.de, satz.en))}</p></div>`;
/* „Vokabel“ oder „Endung“ in Texten zu einer Stufe */
const nomen = (st, mehrere) => st.vokabeln.some(v => v.gruppe) ? mehrere ? T('Endungen', 'endings') : T('Endung', 'ending') : mehrere ? T('Vokabeln', 'words') : T('Vokabel', 'word');
const nomenVon = v => nomen({ vokabeln:[v] });

/* ---------- LERNREGELN ----------
   Status jeder Vokabel im Vokabel-Ordner und Abstand bis zur nächsten Abfrage:
   [3,5] heißt: Die Vokabel ist die 3. bis 5. Frage nach ihrer letzten Abfrage. "richtig" zählt in Folge, ein Fehler setzt auf "falsch". */
const REGELN = {
  falsch:   [3,5],    // im Fehler-Speicher, danach noch 0-mal richtig
  falsch1:  [7,12],   // im Fehler-Speicher, danach 1-mal richtig
  richtig1: [10,15],
  richtig2: [10,17],
  richtig3: [15,20],
  richtig4: [22,30],
  richtig5: [40,Infinity] // 5-mal oder öfter richtig: frühestens nach 40 Fragen, nach oben kein Limit
};
/* WIEDERHOLEN NACH TAGEN: Wörter, die sitzen, kommen zusätzlich spätestens so viele Tage nach ihrer letzten Abfrage wieder, auch wenn ihr Abstand in Fragen noch nicht erreicht ist.
   Gezählt werden Kalendertage ab der letzten Abfrage, egal ob beim Lernen, beim Fehlerüben oder im Test.
   Damit die Frist eingehalten wird, sind sie schon TAGE_VORHER Tage vor deren Ende dran. Überfällige bleiben dran, bis sie abgefragt wurden.
   Ab 5-mal richtig bleibt der Status "richtig5" (gleiche REGELN in Fragen), nur die Frist wird länger: e.mehr zählt, wie oft die Vokabel danach noch in Folge richtig war (höchstens MEHR_MAX).
   stand(e) macht daraus richtig6, richtig7 und richtig8 (8-mal oder öfter), nur für die Frist und den Text. Ein Fehler setzt alles zurück. */
const TAGE_FRIST = { richtig3:3, richtig4:5, richtig5:7, richtig6:14, richtig7:30, richtig8:45 };
const MEHR_MAX = 3;
/* SCHWER ODER LEICHT: entscheidet die App für jede Vokabel einzeln aus deren letzten VERLAUF_MAX Antworten (e.verlauf, z. B. "rrfr", die neueste hinten).
   schwer = mindestens SCHWER_FEHLER davon falsch und zugleich mindestens SCHWER_ANTEIL aller davon
   leicht = keine davon falsch, bei mindestens LEICHT_AB Antworten
   mittel = alle anderen, für sie gilt TAGE_FRIST.
   Weil nur die letzten Antworten zählen, wird eine schwere Vokabel mit der Zeit wieder mittel, wenn sie sitzt.
   Schwere kommen spätestens nach TAGE_SCHWER, leichte sind einen Schritt weiter (TAGE_LEICHT). Die Abstände in Fragen (REGELN) bleiben für alle gleich.
   Hat gerade keine Vokabel eine Frist, kommen schwere ab 5-mal richtig außerdem so früh, als hätten sie schon SCHWER_VORRANG Fragen länger gewartet. */
const TAGE_SCHWER = { richtig3:2, richtig4:3, richtig5:4, richtig6:7, richtig7:14, richtig8:21 };
const TAGE_LEICHT = { richtig3:3, richtig4:5, richtig5:14, richtig6:30, richtig7:45, richtig8:45 };
const VERLAUF_MAX = 20, SCHWER_FEHLER = 3, SCHWER_ANTEIL = 0.25, LEICHT_AB = 5, SCHWER_VORRANG = 40;
function schwierigkeit(e){
  const n = e.verlauf.length, fehler = e.verlauf.split('f').length - 1;
  return fehler >= SCHWER_FEHLER && fehler >= SCHWER_ANTEIL * n ? 'schwer' : !fehler && n >= LEICHT_AB ? 'leicht' : 'mittel';
}
/* Frist in Tagen, undefined = keine */
const fristTage = e => ({ schwer:TAGE_SCHWER, mittel:TAGE_FRIST, leicht:TAGE_LEICHT })[schwierigkeit(e)][stand(e)];
const stand = e => e.status === 'richtig5' ? 'richtig' + (5 + e.mehr) : e.status;
const TAGE_VORHER = 1;
const STATUS_TEXT = { neu:'noch nicht gelernt', falsch:'falsch', falsch1:'falsch, dann 1× richtig', richtig1:'1× richtig', richtig2:'2× richtig', richtig3:'3× richtig', richtig4:'4× richtig', richtig5:'5× richtig', richtig6:'6× richtig', richtig7:'7× richtig', richtig8:'8× oder öfter richtig' };
const STATUS_TEXT_EN = { neu:'not learned yet', falsch:'wrong', falsch1:'wrong, then 1× right', richtig1:'1× right', richtig2:'2× right', richtig3:'3× right', richtig4:'4× right', richtig5:'5× right', richtig6:'6× right', richtig7:'7× right', richtig8:'8× or more right' };
const statusText = s => T(STATUS_TEXT, STATUS_TEXT_EN)[s];
/* Status mit Schwierigkeit, z. B. „6× richtig · schwer“. Mittel steht nicht extra da */
const standText = e => statusText(stand(e)) + ({ schwer:T(' · schwer für dich', ' · hard for you'), leicht:T(' · leicht für dich', ' · easy for you') }[schwierigkeit(e)] || '');
/* PRIORITÄTEN: Wollen mehrere gleichzeitig drankommen, gewinnt die kleinere Zahl */
const PRIO = { falsch:0, falsch1:0, richtig1:1, richtig2:1, neu:2, richtig3:3, richtig4:4, richtig5:5 };
/* ZWEITE PRIORITÄT (Stufe): Bei gleich wichtigem Status haben höhere Stufen Vorrang vor niedrigeren.
   Wird es eng, zählt jede höhere Stufe so, als wäre die Vokabel STUFEN_VORRANG Fragen früher fällig.
   So kommen niedrige Stufen später, aber nie gar nicht mehr dran. */
const STUFEN_VORRANG = 5;
/* Nächster Status nach einer Antwort. Nach falsch + 2-mal richtig verlässt die Vokabel den Fehler-Speicher mit "2-mal richtig". */
const NACH_RICHTIG = { neu:'richtig1', falsch:'falsch1', falsch1:'richtig2', richtig1:'richtig2', richtig2:'richtig3', richtig3:'richtig4', richtig4:'richtig5', richtig5:'richtig5' };
/* Neue Vokabel alle 5 bis 10 Fragen: 5 ohne Fehlervokabeln, jede Fehlervokabel schiebt sie um 1 nach hinten */
const NEU_AB = 5, NEU_BIS = 10, NEU_PRO_FEHLER = 1;
/* ABFRAGERICHTUNG: Welche Vokabel drankommt, entscheiden nur die Regeln oben. Erst danach wird die Richtung gewählt.
   Das zählt für jede Vokabel einzeln: Von je RICHTUNG_BLOCK Abfragen derselben Vokabel geht genau eine, zufällig ausgeloste,
   vom Deutschen ins Portugiesische, die anderen vom Portugiesischen ins Deutsche.
   Beim allerersten Mal wird eine neue Vokabel immer vom Portugiesischen ins Deutsche abgefragt, das zählt im ersten Block mit. Der Abstand zwischen den Abfragen ist egal.
   Ausnahme: Steht bei der Stufe nurAusPt (Stufe 17), wird nie aus dem Deutschen gefragt, ebenso bei den Verb-Endungen (Stufe 12, 13, 31 und 32).
   Ab 4-mal richtig ist zusätzlich eine zufällige der je RICHTUNG_BLOCK Abfragen ein Lückensatz, wenn es für die Vokabel welche gibt.
   Von 4 Abfragen sind das dann 1 Lückensatz, 1 aus dem Deutschen und 2 aus dem Portugiesischen. In Stufe 12, 13, 17, 31 und 32 sind es 1 Lückensatz und 3 normale Fragen.
   Das gilt beim Lernen und beim Fehlerüben, die Tests haben feste Richtungen (siehe Stufentest) und zählen hier nicht mit. */
const RICHTUNG_BLOCK = 4;
const NUR_AUS_PT = new Set(STUFEN.flatMap(st => st.vokabeln.filter(v => st.nurAusPt || v.gruppe).map(v => v.id)));
const SONDERZEICHEN = ['á','â','ã','à','é','ê','í','ó','ô','õ','ú','ç'];
const STUFEN_PRO_SEITE = 10;  // so viele Stufen zeigt die Übersicht auf einmal
const SEGMENTE = 15;          // Teile des Rings um jede Stufe
const NEEDED = 2; // so oft hintereinander richtig, bis eine Fehlervokabel verschwindet
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- Hilfen ---------- */
const mem = {};
function load(k){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : (mem[k] ?? null); }catch(e){ return mem[k] ?? null; } }
function save(k,v){ mem[k]=v; try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function hex(buf){ return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join(''); }
async function hashPw(pw, salt){
  try{
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt:enc.encode(salt), iterations:100000, hash:'SHA-256'}, key, 256);
    return hex(bits);
  }catch(e){
    let h = 5381; const s = salt + pw;
    for(let i=0;i<s.length;i++){ h = ((h<<5)+h) ^ s.charCodeAt(i); }
    return 'x' + (h>>>0).toString(16);
  }
}
function newSalt(){ const a = new Uint8Array(16); (crypto.getRandomValues ? crypto.getRandomValues(a) : a.forEach((_,i)=>a[i]=Math.random()*256)); return hex(a); }
const gen = v => v.w ? ` <span class="gen" title="${T('maskulin/feminin', 'masculine/feminine')}">m/f</span>` : v.g ? ` <span class="gen" title="${v.g==='m'?T('maskulin', 'masculine'):T('feminin', 'feminine')}">${v.g}</span>` : '';
const ptLoesung = v => esc(anzeigePt(v)) + gen(v) + (v.auchPt ? ` ${T('und', 'and')} ${esc(v.auchPt.join(', '))}${gen(v)}` : ''); // bei „rot“ beide Wörter
const personText = p => T(p, p.replace(/^(\d)\. P\. /, (_, n) => ['1st', '2nd', '3rd'][n - 1] + ' p. ').replace('Sg.', 'sg.').replace('Pl.', 'pl.'));
const person = v => [v.p && personText(v.p), v.hoeflich && T('Höflichkeitsform', 'polite form'), v.zeit && zeitName(v)].filter(Boolean).map(t => ` <span class="gen person">${esc(t)}</span>`).join(''); // nur Personalpronomen, z. B. 1. P. Sg., bei „você“ und „vocês“ auch Höflichkeitsform. Bei Verb-Endungen in der Vergangenheit steht die Zeit
const ptOf = v => (v.pt_f && S.data && S.data.sex === 'f') ? v.pt_f : v.pt;
const ptBeide = v => v.w ? `${v.pt}, ${v.w}` : ptOf(v); // Eigenschaftswörter mit beiden Formen, z. B. „vermelho, vermelha“
/* Beim Tippen zählt eine der beiden Formen oder beide zusammen, egal in welcher Reihenfolge und ob mit Komma, Schrägstrich oder Leerzeichen */
const paare = ([m, w]) => [m, w, `${m} ${w}`, `${w} ${m}`];
const ptFormen = v => v.w ? paare([v.pt, v.w]) : [ptOf(v)];
/* Hinweis im Lückensatz, wenn ein anderes Wort getippt wurde, das auch zählt (auchPt), z. B. „encarnado“ statt „vermelho“ */
const auchPtHinweis = (v, n) => v.auchPt && v.auchPt.some(w => n.includes(w)) ? T(`Gesucht war „${v.pt}“, „${v.auchPt[0]}“ bedeutet aber dasselbe.`, `We were looking for “${v.pt}”, but “${v.auchPt[0]}” means the same.`) : '';
const passtPt = (x, n, form = s => s) => { const t = x.w ? n.replace(/\s*[,/]\s*/g, ' ') : n; return ptFormen(x).some(w => form(norm(w)) === form(t)); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- Vorlesen ----------
   Der Lautsprecher liest mit der Stimme des Geräts vor, auf europäischem Portugiesisch. Das gilt automatisch für jede Vokabel und jeden Beispielsatz in vokabeln.js, auch für neue. */
/* Knopf, der „text“ vorliest. Der Text muss schon durch esc() gelaufen sein */
const lautKnopf = (text, klein) => `<button type="button" class="laut${klein ? ' klein' : ''}" data-act="laut" data-text="${text}" aria-label="${T(`„${text}“ vorlesen`, `Read “${text}” aloud`)}" title="${T('Vorlesen', 'Read aloud')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg></button>`;
const hoerText = v => v.gruppe ? `${S.form.pron} ${S.form.form}` : ptBeide(v); // bei Endungen die ganze Form, z. B. „nós falamos“
const laut = (v, klein) => v.gruppe && (klein || !S.form) ? '' : lautKnopf(esc(hoerText(v)), klein);
const TON = window.speechSynthesis;
if(TON) TON.getVoices(); // stößt das Laden der Stimmen an, manche Browser liefern sie erst beim zweiten Mal
let tonAktuell = null, tonTimer = 0; // die laufende Ausgabe muss festgehalten werden, sonst bricht Chrome sie manchmal ab
function tonHinweis(text){
  const el = document.getElementById('tonhinweis'); el.textContent = text;
  clearTimeout(tonTimer); if(text) tonTimer = setTimeout(() => { el.textContent = ''; }, 7000);
}
/* Hat das Gerät mehrere Stimmen, gewinnt zuerst die Aussprache aus Portugal, dann der natürlichste Klang (erkennbar nur am Namen). Bei Gleichstand gilt die Reihenfolge des Geräts */
const sprache = s => s.lang.toLowerCase().replace('_', '-');
const klang = s => /natural|neural|premium/i.test(s.name) ? 3 : /enhanced|erweitert|online|google/i.test(s.name) ? 2 : /espeak|compact/i.test(s.name + ' ' + s.voiceURI) ? 0 : 1;
const besteStimme = stimmen => stimmen.filter(s => /^pt\b/.test(sprache(s))).sort((a, b) => (sprache(b) === 'pt-pt') - (sprache(a) === 'pt-pt') || klang(b) - klang(a))[0];
function vorlesen(text, knopf){
  if(!TON || !window.SpeechSynthesisUtterance) return tonHinweis(T('Hier ist Vorlesen nicht möglich. Öffne die Seite direkt in einem Browser, zum Beispiel in Chrome.', 'Reading aloud is not possible here. Open the page directly in a browser, for example Chrome.'));
  const stimmen = TON.getVoices(), stimme = besteStimme(stimmen);
  if(stimmen.length && !stimme) return tonHinweis(T('Auf diesem Gerät fehlt eine portugiesische Stimme. Du kannst sie in den Einstellungen bei „Sprachausgabe“ installieren.', 'This device has no Portuguese voice. You can install one in the settings under “Text-to-speech”.'));
  tonHinweis(stimme && sprache(stimme) !== 'pt-pt' ? T('Dieses Gerät hat keine Stimme aus Portugal, du hörst eine andere portugiesische Aussprache.', 'This device has no voice from Portugal, so you hear a different Portuguese pronunciation.') : '');
  if(TON.speaking || TON.pending) TON.cancel();
  const u = tonAktuell = new SpeechSynthesisUtterance(text);
  u.lang = 'pt-PT'; if(stimme){ u.voice = stimme; u.lang = stimme.lang.replace('_', '-'); }
  u.rate = 0.95; // fast normales Tempo: langsamer klingt schnell künstlich
  document.querySelectorAll('.laut.spricht').forEach(b => b.classList.remove('spricht'));
  u.onstart = () => { if(tonAktuell === u) knopf.classList.add('spricht'); };
  u.onend = () => knopf.classList.remove('spricht');
  u.onerror = e => { knopf.classList.remove('spricht'); if(!['canceled', 'interrupted'].includes(e.error)) tonHinweis(T('Das Vorlesen hat nicht geklappt. Versuch es noch einmal.', 'Reading aloud did not work. Please try again.')); };
  TON.speak(u);
}
const norm = s => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
const ohneAkzent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const rnd = (a,b) => a + Math.floor(Math.random()*(b-a+1));
function blankData(){ return { ...fixData(null), sprache:SPRACHE, tutorialOffen:true }; } // ein neues Konto behält die Sprache, in der es erstellt wurde, und zeigt einmal das Tutorial
function fixData(d){
  d = d || {};
  const eigene = setzeEigene(d.eigene); // zuerst, denn alles andere geht die Vokabeln durch
  const gold = {}; Object.keys(d.gold || {}).forEach(k => { if(d.gold[k] && Number(k) < (d.passed || 0)) gold[k] = true; });
  const passed = Math.max(0, Math.min(STUFEN.length, Math.floor(Number(d.passed)) || 0));
  return { gold, eigene, tutorialOffen:d.tutorialOffen === true, right:d.right||0, miss:d.miss||0, lernzeit:Math.max(0, Number(d.lernzeit) || 0), heute:{ tag:String((d.heute || {}).tag || ''), ms:Math.max(0, Number((d.heute || {}).ms) || 0), richtig:Math.max(0, Number((d.heute || {}).richtig) || 0), falsch:Math.max(0, Number((d.heute || {}).falsch) || 0) }, lernzeiten:baueLernzeiten(d), antworten:baueAntworten(d), rueckblick:baueRueckblick(d), rekorde:baueRekorde(d), geschichten:baueGeschichten(d), lerntage:baueTage(d.lerntage), doppeltage:baueTage(d.doppeltage), ...baueKasse(d), ohneFehler:baueOhneFehler(d), eselsbruecken:baueEselsbruecken(d), verwechselt:baueVerwechselt(d), wort:baueWort(d), mehrzahl:baueMehrzahl(d), rang:Math.max(0, Math.floor(Number(d.rang)) || 0), pokal:bauePokal(d), passed, einstufung:baueEinstufung(d, passed), zeiten:baueZeiten(d, passed), level:0, frage:d.frage||0, letzteNeu:d.letzteNeu||0, stufen:baueOrdner(d), sex:(d.sex==='f'?'f':'m'), sprache:(d.sprache==='en'?'en':'de') };
}
/* ---------- ESELSBRÜCKEN (pro Nutzer) ----------
   d.eselsbruecken[Vokabel-id] = eigener Text zu dieser Vokabel, '' = gelöscht.
   Gelöschtes bleibt als '' stehen, weil Firebase beim Speichern nur ergänzt (merge): Ein fehlender Eintrag käme beim nächsten Anmelden wieder. */
const ESEL_NACH = 5, ESEL_MAX = 200; // nach so vielen Fehlern insgesamt gibt es bei jedem weiteren Fehler das Feld; längster Text
function baueEselsbruecken(d){
  const alt = d.eselsbruecken || {}, neu = {};
  VOCAB.forEach(v => { if(typeof alt[v.id] === 'string') neu[v.id] = alt[v.id].slice(0, ESEL_MAX); });
  return neu;
}
/* ---------- VERWECHSLUNGEN (pro Nutzer) ----------
   Eine Verwechslung ist: Die Antwort ist falsch, aber genau die richtige Antwort zu einer anderen Vokabel, die schon abgefragt wurde (siehe findeVerwechslung).
     d.verwechselt["12-45"] = { n, gut }   Schlüssel = beide ids, die kleinere zuerst
     n     wie oft die zwei schon verwechselt wurden, egal in welcher Richtung. Ab VERWECHSELT_AB werden sie trainiert
     gut   wie oft seit der letzten Verwechslung beide direkt nacheinander richtig waren. Bei VERWECHSELT_GUT ist das Training geschafft, dann steht beides wieder auf 0
   Erledigte bleiben mit 0 stehen, weil Firebase beim Speichern nur ergänzt (merge).
   TRAINING, nur beim normalen Lernen: Kommt eine der beiden nach den LERNREGELN dran, ist die andere gleich die nächste Frage, auch vor ihrem Abstand.
   War sie eigentlich noch nicht dran, ändert eine richtige Antwort ihren Status und ihre Frist nicht, denn so kurz danach ist es leichter. Eine falsche zählt wie immer. */
const VERWECHSELT_AB = 2, VERWECHSELT_GUT = 3;
const VERWECHSELT_PAUSE = REGELN.falsch[0]; // nach dem Training kommt dieselbe Vokabel frühestens so viele Fragen später wieder
const verwKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
function baueVerwechselt(d){
  const da = new Set(VOCAB.filter(v => !v.gruppe).map(v => v.id)), neu = {}, zahl = x => Math.max(0, Math.floor(Number(x)) || 0);
  Object.entries(d.verwechselt || {}).forEach(([k, p]) => {
    const [a, b] = k.split('-').map(Number);
    if(da.has(a) && da.has(b) && a < b && p) neu[verwKey(a, b)] = { n:zahl(p.n), gut:zahl(p.gut) };
  });
  return neu;
}
/* Paare im Training: [{ key, ids:[a, b], n, gut }], die am häufigsten verwechselten zuerst */
const verwPaare = d => Object.entries(d.verwechselt).filter(([, p]) => p.n >= VERWECHSELT_AB).map(([key, p]) => ({ key, ids:key.split('-').map(Number), ...p })).sort((a, b) => b.n - a.n || a.gut - b.gut);
/* ---------- VOKABEL-ORDNER (pro Nutzer, wird nach jeder Antwort gespeichert) ----------
   d.stufen["Stufe 1"] = Liste mit einem Eintrag pro Vokabel:
     status        neu | falsch | falsch1 | richtig1 | richtig2 | richtig3 | richtig4 | richtig5
     mehr          0 bis 3: wie oft nach 5-mal richtig noch in Folge richtig, siehe TAGE_FRIST
     erst          Datum, an dem sie zum ersten Mal beantwortet wurde ('' = noch nie oder vor dem Wochenrückblick), siehe WOCHENRÜCKBLICK
     verlauf       die letzten Antworten, r = richtig, f = falsch, die neueste hinten, siehe SCHWER ODER LEICHT
     zuletzt       Nummer der Frage, bei der sie zuletzt dran war
     tag           Datum, an dem sie zuletzt dran war, z. B. 2026-12-29 ('' = noch nie), siehe TAGE_FRIST
     ab, bis       bei welcher Frage-Nummer sie frühestens und spätestens wieder drankommt
     richtig, falsch   wie oft insgesamt richtig und falsch
     ausPt, ausDe, ausLuecke  wie oft aus dem Portugiesischen, aus dem Deutschen und als Lückensatz abgefragt (ohne Tests)
     lueckeBlock   im wievielten Viererblock der letzte Lückensatz war (0 = noch keiner)
     paare         wie oft sie beim Paare finden schon richtig zugeordnet wurde
   d.frage = Nummer der letzten Frage beim Lernen, d.letzteNeu = Frage mit der letzten neuen Vokabel.
   Nur aus diesem Ordner entscheidet das System, welche Vokabel als Nächstes kommt. */
const neuerEintrag = v => ({ id:v.id, pt:v.pt, de:v.de, status:'neu', mehr:0, verlauf:'', zuletzt:0, erst:'', tag:'', ab:0, bis:0, richtig:0, falsch:0, ausPt:0, ausDe:0, ausLuecke:0, lueckeBlock:0, paare:0 });
function baueOrdner(d){
  const alt = {}; Object.values(d.stufen || {}).forEach(l => (l || []).forEach(e => { if(e && e.status in NACH_RICHTIG) alt[e.id] = e; }));
  const ordner = {}, frage = d.frage || 0;
  STUFEN.forEach(st => { ordner[st.name] = st.vokabeln.map(v => {
    const a = alt[v.id];
    if(a){
      const e = { id:v.id, pt:v.pt, de:v.de, status:a.status, mehr:baueMehr(a), verlauf:baueVerlauf(a), zuletzt:a.zuletzt||0, erst:tagOk(a.erst), tag:tagOk(a.tag), ab:0, bis:0, richtig:a.richtig||0, falsch:a.falsch||0, ausPt:a.ausPt||0, ausDe:a.ausDe||0, ausLuecke:a.ausLuecke||0, lueckeBlock:a.lueckeBlock||0, paare:a.paare||0 };
      if(e.status !== 'neu') planen(e, e.zuletzt); // Abstände immer nach den aktuellen REGELN
      return e;
    }
    const e = neuerEintrag(v);
    if((d.done || []).includes(v.id)){ // Fortschritt aus der früheren Version übernehmen
      const w = (d.wrong || {})[v.id];
      e.status = w != null ? (w > 0 ? 'falsch1' : 'falsch') : 'richtig' + Math.max(1, Math.min(5, (d.streak || {})[v.id] || 1));
      planen(e, frage - rnd(0, REGELN[e.status][0] - 1));
    }
    return e;
  }); });
  verteileTage(Object.values(ordner).flat());
  return ordner;
}
/* Fortschritt von früher hat noch kein „mehr“. War die Vokabel nie falsch, ist die Zahl der richtigen Antworten zugleich die Zahl in Folge, sonst zählt es ab 5-mal */
function baueMehr(a){
  if(a.status !== 'richtig5') return 0;
  return Math.max(0, Math.min(MEHR_MAX, Math.floor(Number(a.mehr ?? (a.falsch ? 0 : a.richtig - 5))) || 0));
}
/* Fortschritt von früher hat noch keinen Verlauf. Er wird aus den gespeicherten Zahlen geschätzt: gleicher Anteil Fehler, die Fehler zuerst */
function baueVerlauf(a){
  if(typeof a.verlauf === 'string' && /^[rf]+$/.test(a.verlauf)) return a.verlauf.slice(-VERLAUF_MAX);
  const falsch = Math.max(0, Math.floor(Number(a.falsch)) || 0), alle = falsch + Math.max(0, Math.floor(Number(a.richtig)) || 0), n = Math.min(VERLAUF_MAX, alle);
  const f = falsch ? Math.max(1, Math.round(falsch / alle * n)) : 0;
  return 'f'.repeat(f) + 'r'.repeat(n - f);
}
/* Gespeichertes Datum prüfen. Liegt es in der Zukunft (Uhr war verstellt), gilt heute, sonst käme die Vokabel zu lange nicht dran */
function tagOk(tag){ const heute = heutigerTag(); return /^\d{4}-\d\d-\d\d$/.test(tag || '') && !isNaN(Date.parse(tag)) ? (tag > heute ? heute : tag) : ''; }
/* Fortschritt von früher hat noch kein Datum. Damit nicht alle Vokabeln am selben Tag fällig werden, verteilen sie sich einmalig auf die Tage ihrer Frist:
   Die am längsten nicht abgefragten sind sofort dran, die zuletzt abgefragten am spätesten */
function verteileTage(liste){
  new Set(liste.map(fristTage)).forEach(tage => {
    const ohne = !tage ? [] : liste.filter(e => fristTage(e) === tage && !e.tag).sort((a,b) => a.zuletzt - b.zuletzt);
    ohne.forEach((e, i) => { e.tag = heutigerTag(tage - TAGE_VORHER - Math.floor(i * tage / ohne.length)); });
  });
}
/* Tage bis zum Ende der Frist: 0 = heute ist der letzte Tag, negativ = überfällig, Infinity = keine Frist */
const tageRest = e => fristTage(e) && e.tag ? fristTage(e) - Math.round((Date.parse(heutigerTag()) - Date.parse(e.tag)) / 86400000) : Infinity;
const tagFaellig = e => tageRest(e) <= TAGE_VORHER;
/* ---------- ZEITEN-ORDNER (pro Nutzer, wird mit dem Vokabel-Ordner gespeichert) ----------
   d.zeiten hat einen Ordner für jede Stufe:
     d.zeiten["Stufe 1"].silber = genauer Zeitpunkt (UTC, ISO-Format), zu dem der Silber-Test bestanden wurde, sonst null
   Daraus wird berechnet, ob der Gold-Test schon erlaubt ist. */
const GOLD_WARTEZEIT = 24 * 60 * 60 * 1000; // 24 Stunden in Millisekunden
function baueZeiten(d, passed){
  const zeiten = {};
  STUFEN.forEach((st, i) => {
    const alt = ((d.zeiten || {})[st.name] || {}).silber;
    /* Silber aus der Version ohne Zeiten-Ordner: Zeitpunkt unbekannt, die 24 Stunden zählen ab jetzt */
    zeiten[st.name] = { silber: i >= passed ? null : (alt && !isNaN(Date.parse(alt))) ? alt : new Date().toISOString() };
  });
  return zeiten;
}
/* ---------- LERNTAGE-ORDNER (pro Nutzer, wird beim Lernen gespeichert) ----------
   Ein Tag zählt, wenn an ihm mindestens TAG_MS gelernt UND mindestens TAG_RICHTIG Fragen richtig beantwortet wurden (Lernen, Fehler üben, Tests).
   d.lerntage hat einen Eintrag für jeden Tag, der zählt:
     d.lerntage["2026-12-23"] = true   (Datum nach der Uhr des Geräts, neuer Tag ab Mitternacht)
   Daraus werden die Lerntage insgesamt (Anzeige unter "Konto") und die Tagesserie (Übersicht) berechnet. Weil jeder Tag einzeln drinsteht,
   ergänzen sich mehrere Geräte online, statt sich zu überschreiben.

   RETTUNGSFLAMMEN: Wer an einem Tag FLAMME_MS lernt UND FLAMME_RICHTIG Fragen richtig beantwortet, bekommt eine Rettungsflamme (höchstens FLAMMEN_MAX auf Lager).
   Gespeichert wird nur der Tag, genau wie oben:
     d.doppeltage["2026-12-23"] = true
   Fehlt später ein Lerntag, wird automatisch eine Flamme verbraucht und die Serie bleibt so lang wie am Tag davor.
   Rettungsflammen kann man auch mit Pastéis kaufen (d.flammenkauf, siehe PASTÉIS-KASSE), sie zählen ab dem Tag des Kaufs.
   Vorrat und Serie werden immer neu aus diesen Ordnern berechnet, deshalb wird das Verbrauchen nirgends gespeichert. */
const TAG_RE = /^\d{4}-\d{2}-\d{2}$/;
const TAG_MS = 5 * 60000, TAG_RICHTIG = 10;
const FLAMME_MS = 2 * TAG_MS, FLAMME_RICHTIG = 2 * TAG_RICHTIG, FLAMMEN_MAX = 3;
function baueTage(alt){
  const tage = {};
  Object.keys(alt || {}).forEach(t => { if(TAG_RE.test(t) && alt[t]) tage[t] = true; });
  return tage;
}
const anzahlLerntage = d => Object.keys(d.lerntage).length;
function pruefeLerntag(d){ // nach jeder richtigen Antwort und jeder Sekunde Lernzeit
  const tag = heutigerTag(), ms = heuteMs(d), richtig = heuteRichtig(d);
  const neuerTag = !d.lerntage[tag] && ms >= TAG_MS && richtig >= TAG_RICHTIG;
  const neueFlamme = !d.doppeltage[tag] && ms >= FLAMME_MS && richtig >= FLAMME_RICHTIG;
  if(neuerTag){
    const vorher = kistenOffen(d); d.lerntage[tag] = true;
    if(kistenOffen(d) > vorher) zeigePopups([{ kiste:true }]);
  }
  if(neueFlamme) d.doppeltage[tag] = true;
  if(neuerTag || neueFlamme) persist();
}
/* Was heute noch fehlt, z. B. „3 Minuten lernen und 4 richtige Antworten“ (Anzeige unter "Konto") */
function tagFehlt(d){
  const min = Math.ceil(Math.max(0, TAG_MS - heuteMs(d)) / 60000), n = Math.max(0, TAG_RICHTIG - heuteRichtig(d));
  return [min ? T(`${min} ${min === 1 ? 'Minute' : 'Minuten'} lernen`, `${min} ${min === 1 ? 'minute' : 'minutes'} of learning`) : '', n ? T(`${n} richtige ${n === 1 ? 'Antwort' : 'Antworten'}`, `${n} right ${n === 1 ? 'answer' : 'answers'}`) : ''].filter(Boolean).join(T(' und ', ' and '));
}
const heuteGelernt = d => !!d.lerntage[heutigerTag()];
/* Geht alle Tage vom ersten Lerntag (oder Flammenkauf) bis heute durch und gibt { tage, flammen, rekord, gerettet, kisten, pokale, gerissen } zurück: Länge der Serie, Rettungsflammen auf Lager, die längste Serie bisher, die Tage, an denen eine Flamme verbraucht wurde, und so viele Glückskisten gab es bisher (siehe GLÜCKSKISTE), und die Monate mit Pokal und die, in denen eine Serie gerissen ist (siehe MONATSPOKALE).
   Zählt heute noch nicht, passiert für heute nichts: Eine Flamme wird erst um Mitternacht verbraucht, und erst dann reißt die Serie */
function tagesserie(d){
  const heute = heutigerTag(), erster = [...Object.keys(d.lerntage), ...Object.keys(d.flammenkauf)].sort()[0];
  const gerettet = new Set(), geschenkt = kistenFlammen(d), pokale = [], gerissen = new Set();
  let tage = 0, flammen = 0, rekord = 0, kisten = 0, vor = 0;
  if(!erster) return { tage, flammen, rekord, gerettet, kisten, pokale, gerissen };
  while(heutigerTag(vor) > erster) vor++;
  for(let tag = heutigerTag(vor), morgen; vor >= 0; vor--, tag = morgen){
    morgen = heutigerTag(vor - 1);
    flammen = Math.min(FLAMMEN_MAX, flammen + (d.flammenkauf[tag] || 0) + (geschenkt[tag] || 0)); // zuerst, damit eine heute gekaufte Flamme schon den heutigen Tag retten kann
    if(d.lerntage[tag]){ tage++; rekord = Math.max(rekord, tage); if(tage % KISTE_TAGE === 0) kisten++; if(d.doppeltage[tag]) flammen = Math.min(FLAMMEN_MAX, flammen + 1); }
    else if(tag === heute) break;
    else if(!tage) continue; // keine Serie, die gerettet werden müsste: Gekaufte Flammen bleiben auf Lager
    else if(flammen){ flammen--; gerettet.add(tag); } // gerettet: Die Serie wächst nicht und schrumpft nicht
    else { tage = 0; gerissen.add(tag.slice(0, 7)); }
    const monat = tag.slice(0, 7);
    if(tage >= POKAL_TAGE && morgen.slice(0, 7) !== monat && !gerissen.has(monat)) pokale.push(monat); // letzter Tag des Monats geschafft oder gerettet
  }
  return { tage, flammen, rekord, gerettet, kisten, pokale, gerissen };
}
/* ---------- MONATSPOKALE (pro Nutzer, Jupiters Wunsch) ----------
   Für jeden Monat, in dem keine Tagesserie gerissen ist und an dessen Ende sie mindestens POKAL_TAGE Tage lang ist, gibt es einen Pokal. Tage aus dem Vormonat zählen zur Länge mit:
     - Die Serie lief schon vor dem Monat und hält bis zum Ende: Pokal
     - Zu Beginn lief keine, man fängt im Monat eine an und die hält bis zum Ende: Pokal, wenn sie dann lang genug ist
     - Im Monat reißt eine Serie: kein Pokal, auch wenn danach eine neue beginnt und bis zum Ende hält
   Ein mit einer Rettungsflamme geretteter Tag lässt die Serie nicht reißen, auch nicht am letzten Tag.
   Den Pokal gibt es, sobald der letzte Tag des Monats zählt, oder um Mitternacht danach, wenn eine Flamme ihn rettet.
   Die Pokale werden immer aus den Lerntagen berechnet (pokale in tagesserie), deshalb gelten sie auch rückwirkend. Gespeichert wird nur, was schon gemeldet wurde:
     d.pokal = "2026-12"   (Monat des neuesten Pokals, für den es das Pop-up schon gab, '' = noch keins) */
const POKAL_TAGE = 14;
const bauePokal = d => /^\d{4}-\d\d$/.test(d.pokal || '') && d.pokal <= heutigerTag().slice(0, 7) ? d.pokal : '';
const monatText = (monat, teile = { month:'long', year:'numeric' }) => new Date(monat + '-01T12:00').toLocaleDateString(T('de-DE', 'en-GB'), teile);
/* ---------- GLÜCKSKISTE (pro Nutzer, Jupiters Wunsch) ----------
   Nach je KISTE_TAGE Lerntagen am Stück gibt es eine Kiste mit einer Überraschung aus KISTE_INHALT (Zahlen = Chance in Prozent, zusammen 100).
   Ein geretteter Tag unterbricht die Serie nicht, zählt aber auch nicht mit. Reißt die Serie, beginnt es wieder bei 0, verdiente Kisten bleiben.
   Wie viele Kisten es schon gab, wird aus den Lerntagen berechnet (kisten in tagesserie). Gespeichert wird nur, was in den geöffneten war:
     d.kisten["1"] = { tag:"2026-12-31", ware:"pasteis" oder "flamme", zahl:10 }   (1 = die erste geöffnete Kiste)
   Pastéis daraus zählen zum Guthaben (pasteisVerdient), Flammen kommen am Tag des Öffnens ins Lager (tagesserie).
   Sind schon FLAMMEN_MAX Rettungsflammen auf Lager, sind statt der Flamme KISTE_ERSATZ Pastéis drin. */
const KISTE_TAGE = 7, KISTE_ERSATZ = 20;
const KISTE_INHALT = [{ ware:'pasteis', zahl:10, chance:45 }, { ware:'pasteis', zahl:20, chance:20 }, { ware:'pasteis', zahl:40, chance:10 }, { ware:'flamme', zahl:1, chance:25 }];
function baueKisten(alt){
  const kisten = {};
  Object.entries(alt || {}).forEach(([nr, k]) => {
    const zahl = Math.floor(Number((k || {}).zahl)) || 0;
    if(/^[1-9]\d*$/.test(nr) && zahl > 0 && TAG_RE.test(k.tag) && ['pasteis', 'flamme'].includes(k.ware)) kisten[nr] = { tag:k.tag, ware:k.ware, zahl };
  });
  return kisten;
}
const kistenPasteis = d => Object.values(d.kisten).reduce((n, k) => n + (k.ware === 'pasteis' ? k.zahl : 0), 0);
function kistenFlammen(d){ // { Tag: so viele Rettungsflammen kamen an diesem Tag aus Kisten }
  const tage = {};
  Object.values(d.kisten).forEach(k => { if(k.ware === 'flamme') tage[k.tag] = (tage[k.tag] || 0) + k.zahl; });
  return tage;
}
const kistenOffen = d => Math.max(0, tagesserie(d).kisten - Object.keys(d.kisten).length);
function oeffneKiste(){ // gibt den Inhalt zurück, er ist sofort gespeichert: Neu laden ändert nichts mehr daran
  const d = data(); if(!kistenOffen(d)) return null;
  let los = Math.random() * 100, k = KISTE_INHALT.find(x => (los -= x.chance) < 0) || KISTE_INHALT[0];
  if(k.ware === 'flamme' && tagesserie(d).flammen >= FLAMMEN_MAX) k = { ware:'pasteis', zahl:KISTE_ERSATZ };
  let nr = 1; while(d.kisten[nr]) nr++;
  d.kisten[nr] = { tag:heutigerTag(), ware:k.ware, zahl:k.zahl };
  persist(); return d.kisten[nr];
}
/* ---------- PASTÉIS-KASSE (pro Nutzer) ----------
   Pastéis de Nata sind die Währung der App. Man bekommt sie so (Lernen, Fehler üben und Tests zählen alle):
     - für 10 richtige Antworten hintereinander 1, bei 20 noch 2 dazu, bei 30 noch 3 dazu und immer so weiter. Ein Fehler setzt die Reihe auf 0
     - für je PASTEL_FRAGEN beantwortete Fragen 1, egal ob richtig oder falsch
     - für jeden bestandenen Silber-Test PASTEL_SILBER und für jeden bestandenen Gold-Test PASTEL_GOLD (jeden Test kann man nur einmal bestehen, im Einstufungstest übersprungene Stufen bringen nichts)
     - manchmal aus der Glückskiste (siehe GLÜCKSKISTE)
     - in der Blitzrunde für je PASTEL_BLITZ richtige Wörter einer Runde 1, sobald die Zeit um ist (Jupiters Wunsch). Der Rest verfällt, abgebrochene Runden bringen nichts
   Gespeichert wird nur, was sich nicht aus den anderen Zahlen berechnen lässt:
     d.richtigFolge              so viele Antworten waren zuletzt hintereinander richtig
     d.folgePasteis              alle Pastéis aus solchen Reihen und aus Blitzrunden zusammen
     d.flammenkauf["2026-12-24"] = so viele Rettungsflammen wurden an diesem Tag gekauft
     d.flammenkosten["2026-12-24"] = so viele Pastéis wurden an diesem Tag dafür bezahlt
     d.kaeufe["lissabon"]        = Preis, der für dieses Hintergrundbild bezahlt wurde (gilt für Handy und PC)
     d.kaeufe["stufe11"]         = Preis, der für diese Stufe bezahlt wurde (siehe STUFEN_PREIS)
     d.kaeufe["lisboeta"]        = Preis, der für diesen Rang bezahlt wurde (siehe RANG_PREIS)
     d.stufenfrei                = so viele Tests waren schon bestanden, als die Stufen-Preise dazukamen. Was damit schon erreicht war, bleibt ohne Bezahlen offen
   Das Guthaben wird immer neu berechnet: alles Verdiente minus alles Ausgegebene. */
const PASTEL_FOLGE = 10, PASTEL_FRAGEN = 50, PASTEL_SILBER = 2, PASTEL_GOLD = 5, PASTEL_BLITZ = 20;
/* Neue Preise gelten nur für neue Käufe. Käufe ohne Eintrag in d.flammenkosten stammen aus der Zeit, als eine Flamme FLAMME_PREIS_FRUEHER kostete */
const FLAMME_PREIS = 35, FLAMME_PREIS_FRUEHER = 10, BILD_PREIS = { seide:20, saturn:25, lissabon:75, azulejo:150 };
/* Diese Stufen kosten einmal Pastéis, zusätzlich zum Test der Stufe davor. index zählt ab 0 (10 = Stufe 11).
   Ist es die erste Stufe einer Seite der Übersicht, kommt man ohne Bezahlen auch nicht auf diese Seite */
const STUFEN_PREIS = { stufe11:{ index:10, preis:15 }, stufe15:{ index:14, preis:20 }, stufe21:{ index:20, preis:25 }, stufe31:{ index:30, preis:25 } };
/* Dieser Rang kostet zum Schluss einmal Pastéis. Bezahlen kann man unter „Konto“, wenn alle anderen Bedingungen geschafft sind (siehe RÄNGE) */
const RANG_PREIS = { lisboeta:250 };
const stufenWare = i => Object.keys(STUFEN_PREIS).find(w => STUFEN_PREIS[w].index === i);
const stufeBezahlt = (d, i) => { const w = stufenWare(i); return !w || !!d.kaeufe[w] || d.stufenfrei >= i || d.passed > i; };
function baueKasse(d){
  const zahl = x => Math.max(0, Math.floor(Number(x)) || 0), flammenkauf = {}, flammenkosten = {}, kaeufe = {};
  Object.entries(d.flammenkauf || {}).forEach(([tag, n]) => { if(TAG_RE.test(tag) && zahl(n)){ flammenkauf[tag] = zahl(n); flammenkosten[tag] = zahl((d.flammenkosten || {})[tag]) || zahl(n) * FLAMME_PREIS_FRUEHER; } });
  [...Object.keys(BILD_PREIS), ...Object.keys(STUFEN_PREIS), ...Object.keys(RANG_PREIS)].forEach(k => { if(zahl((d.kaeufe || {})[k])) kaeufe[k] = zahl(d.kaeufe[k]); });
  return { richtigFolge:zahl(d.richtigFolge), folgePasteis:zahl(d.folgePasteis), flammenkauf, flammenkosten, kaeufe, kisten:baueKisten(d.kisten), stufenfrei:zahl(d.stufenfrei ?? d.passed) };
}
const summe = o => Object.values(o).reduce((a, b) => a + b, 0);
const pasteisVerdient = d => d.folgePasteis + kistenPasteis(d) + Math.floor((d.right + d.miss) / PASTEL_FRAGEN) + PASTEL_SILBER * (d.passed - d.einstufung.zahl) + PASTEL_GOLD * Object.keys(d.gold).length;
const pasteis = d => Math.max(0, pasteisVerdient(d) - summe(d.flammenkosten) - summe(d.kaeufe));
const pastelText = n => n === 1 ? '1 Pastel de Nata' : `${n} Pastéis de Nata`;
/* Nach jeder Antwort, wenn d.right und d.miss schon erhöht sind. Gibt zurück, wofür es gerade Pastéis gab: [[Anzahl, Grund], …] */
function zaehlePasteis(d, correct){
  const neu = [];
  d.richtigFolge = correct ? d.richtigFolge + 1 : 0;
  if(correct && d.richtigFolge % PASTEL_FOLGE === 0){
    const n = d.richtigFolge / PASTEL_FOLGE;
    d.folgePasteis += n; neu.push([n, T(`${d.richtigFolge} richtige Antworten hintereinander`, `${d.richtigFolge} right answers in a row`)]);
  }
  const fragen = d.right + d.miss;
  if(fragen % PASTEL_FRAGEN === 0) neu.push([1, T(`${fragen} Fragen beantwortet`, `${fragen} questions answered`)]);
  return neu;
}
/* Was gekauft werden kann: 'flamme' oder ein Name aus STUFEN_PREIS, BILD_PREIS oder RANG_PREIS. kaufSperre sagt, warum es gerade nicht geht ('' = geht) */
const preisVon = ware => ware === 'flamme' ? FLAMME_PREIS : STUFEN_PREIS[ware] ? STUFEN_PREIS[ware].preis : RANG_PREIS[ware] || BILD_PREIS[ware];
function kaufSperre(d, ware){
  const { flammen, rekord } = tagesserie(d), fehlt = preisVon(ware) - pasteis(d), st = STUFEN_PREIS[ware];
  if(st && d.passed < st.index - 1) return T(`Du musst zuerst Stufe ${st.index} erreichen.`, `You need to reach level ${st.index} first.`);
  if(ware === 'flamme' && flammen >= FLAMMEN_MAX) return T(`Du hast schon ${FLAMMEN_MAX} Rettungsflammen, mehr passen nicht auf Lager.`, `You already have ${FLAMMEN_MAX} rescue flames, that is the maximum.`);
  if(BILD_PREIS[ware] && rekord < VORLAGE_TAGE[ware]) return T(`Du brauchst zuerst eine Tagesserie von ${VORLAGE_TAGE[ware]} Tagen. Deine längste: ${rekord}.`, `You need a ${VORLAGE_TAGE[ware]}-day streak first. Your longest: ${rekord}.`);
  const rang = RAENGE.find(r => r.ware === ware);
  if(rang && rangBedingungen(d, rang).some(b => !b.kauf && b.anteil < 1)) return T('Bezahlen kannst du, sobald du alles andere geschafft hast.', 'You can pay once you have done everything else.');
  return fehlt > 0 ? T(`Dir fehlen noch ${pastelText(fehlt)}.`, `You need ${pastelText(fehlt)} more.`) : '';
}
function kaufe(ware){
  const d = data();
  if(!preisVon(ware) || d.kaeufe[ware] || kaufSperre(d, ware)) return false;
  if(ware === 'flamme'){ const tag = heutigerTag(); d.flammenkauf[tag] = (d.flammenkauf[tag] || 0) + 1; d.flammenkosten[tag] = (d.flammenkosten[tag] || 0) + FLAMME_PREIS; }
  else d.kaeufe[ware] = preisVon(ware);
  checkAufstieg(d); // eine bezahlte Stufe geht sofort auf
  persist(); return true;
}
/* ---------- ABZEICHEN (pro Nutzer, Sammlung unter „Konto“, beim Verdienen kurz als Pop-up, siehe POP-UP) ----------
   Jedes Abzeichen hat einen Namen, darunter klein, wofür es das gibt, und eine Prüfung (da), ob man es schon hat.
   Fast alles wird aus den anderen Zahlen berechnet. Gespeichert wird nur, was sonst nirgends steht:
     d.ohneFehler.silber / d.ohneFehler.gold = true, sobald ein solcher Test ohne einen einzigen Fehler bestanden wurde
   Bei Tests vor dem Einbau der Abzeichen wurden die Fehler nicht gespeichert, sie zählen dafür deshalb nicht.
   Kommt ein neues vorbereitetes Hintergrundbild dazu, gehört es automatisch zu „Voll im Bilde“. */
function baueOhneFehler(d){
  const alt = d.ohneFehler || {}, neu = {};
  ['silber', 'gold'].forEach(k => { if(alt[k]) neu[k] = true; });
  return neu;
}
const beantwortet = d => d.right + d.miss;
const freieVorlagen = d => { const { rekord } = tagesserie(d); return Object.keys(VORLAGEN).filter(k => rekord >= VORLAGE_TAGE[k] && (!BILD_PREIS[k] || !!d.kaeufe[k])).length; };
const alleBilderFrei = d => tagesserie(d).rekord >= GALERIE_TAGE && freieVorlagen(d) === Object.keys(VORLAGEN).length;
const STUFE_ELF = STUFEN.findIndex(st => st.name === 'Stufe 11');
/* farbe = Klasse in index.html, bild = Zeichnung in der Medaille (24 × 24), text = stattdessen eine Zahl */
const ABZEICHEN = [
  { farbe:'bronze', text:() => T('1.000', '1,000'), name:['Warmgelaufen', 'Warmed up'], info:['1.000 Fragen beantwortet', '1,000 questions answered'], da:d => beantwortet(d) >= 1000 },
  { farbe:'silber', text:() => T('100.000', '100,000'), name:['Nicht zu bremsen', 'Unstoppable'], info:['100.000 Fragen beantwortet', '100,000 questions answered'], da:d => beantwortet(d) >= 100000 },
  { farbe:'diamant', text:() => T('1 Mio.', '1M'), name:['Lebende Legende', 'Living legend'], info:['1.000.000 Fragen beantwortet', '1,000,000 questions answered'], da:d => beantwortet(d) >= 1000000 },
  { farbe:'silber', bild:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', name:['Silber ohne Kratzer', 'Not a scratch'], info:['Einen Silber-Test ohne Fehler bestanden', 'Passed a silver test without a mistake'], da:d => !!d.ohneFehler.silber },
  { farbe:'gold', bild:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.900-.8z"/>', name:['Pures Gold', 'Pure gold'], info:['Einen Gold-Test ohne Fehler bestanden', 'Passed a gold test without a mistake'], da:d => !!d.ohneFehler.gold },
  { farbe:'gold', bild:'<path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5h-3c0 3 1 4.5 3.300 5M16.5 5.5h3c0 3-1 4.5-3.300 5M12 14v4M8 20h8M9.5 20c0-1.300 1-2 2.5-2s2.5.7 2.5 2"/>', name:['Goldrausch', 'Gold rush'], info:['Den ersten Gold-Test bestanden', 'Passed your first gold test'], da:d => Object.keys(d.gold).length > 0 },
  { farbe:'blau', bild:'<path d="M3 15.5h18l-2.5 4.5h-13zM11.5 15.5V3M11.5 4c4 1.5 6 4.5 6.5 8.5h-6.5M9 6.5c-.5 2.5-1.800 4.5-4 6h4z"/>', name:['Auf zu neuen Ufern', 'On to new shores'], info:['Stufe 11 erreicht', 'Reached level 11'], da:d => STUFE_ELF > 0 && d.passed >= STUFE_ELF && stufeBezahlt(d, STUFE_ELF) },
  { farbe:'bunt', bild:'<path d="M3.5 5h17v14h-17zM4 16.5l5-5.5 4 4.5 2.5-2.5 4.5 4.5"/><circle cx="15.5" cy="9" r="1.5"/>', name:['Voll im Bilde', 'The full picture'], info:['Alle Hintergrundbilder und eigene Bilder freigeschaltet', 'Unlocked all background pictures and your own pictures'], da:alleBilderFrei },
  /* Das letzte gibt es nur, wenn man ALLE anderen hat. Neue Abzeichen oben einfügen, dann zählen sie hier automatisch mit */
  { farbe:'krone', bild:'<path d="M4 17.5L3 7.5l5 4 4-7 4 7 5-4-1 10zM4.5 20.5h15"/>', name:['Die Krönung', 'Crowning glory'], info:['Alle anderen Abzeichen geschafft', 'Earned all the other badges'], da:d => ABZEICHEN.every(a => a.farbe === 'krone' || a.da(d)) }
];
/* ---------- RÄNGE (pro Nutzer, zu sehen unter „Konto“, beim Aufstieg kurz als Pop-up, siehe POP-UP) ----------
   Man hat den höchsten Rang, dessen Bedingungen ALLE erfüllt sind. Die Namen sind portugiesisch und in beiden Sprachen gleich.
   stunden = gesamte Lernzeit, gold = Stufen mit bestandenem Gold-Test, bilder = so viele vorbereitete Hintergrundbilder (true = alle, Schwarz zählt nicht, weil es von Anfang an frei ist),
   eigene = eigene Bilder aus der Galerie, abzeichen = alle Abzeichen, ware = Name in RANG_PREIS: so viele Pastéis muss man zum Schluss bezahlen.
   Gespeichert wird nur d.rang = Nummer des höchsten Rangs bisher: Kommen später Bilder oder Abzeichen dazu, behält man seinen Rang. */
const RAENGE = [
  { name:'Turista', bild:'<path d="M4 8h16v12H4zM9 8V4.5h6V8M8 8v12M16 8v12"/>' },
  { name:'Viajante', stunden:1, gold:3, bild:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>' },
  { name:'Estudante', stunden:2, gold:6, bilder:3, bild:'<path d="M2 9.5L12 5l10 4.5L12 14zM6 11.5V17c3.5 2.5 8.5 2.5 12 0v-5.5M22 9.5V15"/>' },
  { name:'Residente', stunden:5, gold:10, bilder:5, bild:'<path d="M3 11.5L12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6"/>' },
  { name:'Lisboeta', stunden:50, gold:20, bilder:true, eigene:true, abzeichen:true, ware:'lisboeta', bild:'<path d="M5 7h14v11H5zM5 13h14M12 7v6M9 3.5h6M12 3.5V7M7.5 18v2.5M16.5 18v2.5"/>' }
];
/* Bedingungen eines Rangs mit Stand: [{ text, stand, anteil }], anteil 1 = erfüllt. kauf = muss bezahlt werden, genug Pastéis zu haben reicht nicht */
function rangBedingungen(d, r){
  const von = (n, ziel) => ({ stand:T(`${Math.min(n, ziel)} von ${ziel}`, `${Math.min(n, ziel)} of ${ziel}`), anteil:Math.min(1, n / ziel) }), liste = [];
  if(r.stunden) liste.push({ text:T(`${r.stunden} ${r.stunden === 1 ? 'Stunde' : 'Stunden'} gelernt`, `${r.stunden} ${r.stunden === 1 ? 'hour' : 'hours'} of learning`), stand:lernzeitText(d.lernzeit), anteil:Math.min(1, d.lernzeit / (r.stunden * 3600000)) });
  if(r.gold) liste.push({ text:T(`${r.gold} Gold-Stufen`, `${r.gold} gold levels`), ...von(Object.keys(d.gold).length, r.gold) });
  if(r.bilder) liste.push({ text:r.bilder === true ? T('Alle vorbereiteten Hintergrundbilder', 'All ready-made background pictures') : T(`${r.bilder} vorbereitete Hintergrundbilder`, `${r.bilder} ready-made background pictures`), ...von(freieVorlagen(d), r.bilder === true ? Object.keys(VORLAGEN).length : r.bilder) });
  if(r.eigene){ const x = von(tagesserie(d).rekord, GALERIE_TAGE); liste.push({ text:T('Eigene Hintergrundbilder freigeschaltet', 'Your own background pictures unlocked'), ...x, stand:T(`Serie: ${x.stand} Tagen`, `Streak: ${x.stand} days`) }); }
  if(r.abzeichen) liste.push({ text:T('Alle Abzeichen', 'All badges'), ...von(ABZEICHEN.filter(a => a.da(d)).length, ABZEICHEN.length) });
  if(r.ware){ const preis = RANG_PREIS[r.ware], x = von(pasteis(d), preis), da = !!d.kaeufe[r.ware]; liste.push({ kauf:true, text:T(`${pastelText(preis)} bezahlen`, `Pay ${pastelText(preis)}`), stand:x.stand, anteil:da ? 1 : Math.min(.99, x.anteil) }); }
  return liste;
}
const rangVon = d => Math.max(Math.min(d.rang, RAENGE.length - 1), RAENGE.map(r => rangBedingungen(d, r).every(b => b.anteil === 1)).lastIndexOf(true));

const goldAb = (d, l) => Date.parse(d.zeiten[STUFEN[l].name].silber) + GOLD_WARTEZEIT;
const goldErlaubt = (d, l) => Date.now() >= goldAb(d, l);
const zeitText = ms => new Date(ms).toLocaleString(T('de-DE', 'en-GB'), { day:'2-digit', month:T('2-digit', 'short'), year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit' }) + T(' Uhr', '');
function restText(ms){ const min = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(min / 60), m = min % 60; return [h ? `${h} ${T('Std.', 'hr')}` : '', m ? `${m} ${T('Min.', 'min')}` : ''].filter(Boolean).join(' '); }
function planen(e, frage){ const [lo, hi] = REGELN[e.status]; e.zuletzt = frage; e.ab = frage + lo; e.bis = frage + hi; }
const eintraege = d => Object.values(d.stufen).flat();
const eintrag = (d, id) => eintraege(d).find(e => e.id === id);
const istNeu = (d, id) => eintrag(d, id).status === 'neu';
const istFehler = e => e.status === 'falsch' || e.status === 'falsch1';

/* ---------- Speicher A: Testmodus (nur in diesem Browser) ---------- */
let users = load('pv_users') || {};
const saveUsers = () => save('pv_users', users);
const Local = {
  profile(key){ const u = users[key]; u.data = fixData(u.data); return { id:key, name:u.name, email:u.email || key, seit:u.seit || '', data:u.data, erinnerung:u.erinnerung || {} }; },
  async init(){ const key = load('pv_session'); return (key && users[key]) ? this.profile(key) : null; },
  async register(name, email, pw){
    const key = email.toLowerCase();
    if(users[key]) throw {code:'exists'};
    const salt = newSalt();
    users[key] = { name, email, salt, hash: await hashPw(pw, salt), seit:tagVon(new Date()), data: blankData() };
    saveUsers(); save('pv_session', key); return this.profile(key);
  },
  async login(email, pw){
    const key = email.trim().toLowerCase(), u = users[key];
    if(!u || u.hash !== await hashPw(pw, u.salt)) throw {code:'bad'};
    save('pv_session', key); return this.profile(key);
  },
  async logout(){ save('pv_session', null); },
  async reset(){ throw {code:'nomail'}; },
  async saveData(id, data){ if(users[id]){ users[id].data = data; saveUsers(); } },
  async saveErinnerung(id, teil){
    const u = users[id]; if(!u) return;
    const alt = u.erinnerung || {}, geraete = { ...alt.geraete, ...teil.geraete };
    Object.keys(geraete).forEach(k => { if(!geraete[k]) delete geraete[k]; });
    u.erinnerung = { ...alt, ...teil, geraete }; saveUsers();
  },
  async remove(id, pw){
    const u = users[id];
    if(!u || u.hash !== await hashPw(pw, u.salt)) throw {code:'bad'};
    delete users[id]; saveUsers(); save('pv_session', null);
  }
};

/* ---------- Speicher B: Firebase (Konten und Daten online) ---------- */
function loadScript(src){ return new Promise((res,rej)=>{ const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej({code:'network'}); document.head.appendChild(s); }); }
const FB = {
  async init(){
    if(!window.firebase){
      const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
      await loadScript(base + 'firebase-app-compat.js');
      await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
    }
    firebase.initializeApp(FIREBASE_CONFIG);
    this.auth = firebase.auth(); this.db = firebase.firestore();
    const user = await new Promise(res => { const off = this.auth.onAuthStateChanged(u => { off(); res(u); }); });
    return user ? this.load(user) : null;
  },
  seit(user){ const t = new Date((user.metadata || {}).creationTime); return isNaN(t) ? '' : tagVon(t); }, // Tag, an dem das Konto erstellt wurde
  ref(id){ return this.db.collection('users').doc(id); },
  async load(user){
    const snap = await this.ref(user.uid).get();
    const data = fixData(snap.exists ? snap.data().data : null);
    const name = user.displayName || (snap.exists && snap.data().name) || user.email.split('@')[0];
    if(!snap.exists) await this.ref(user.uid).set({ name, email:user.email, data });
    return { id:user.uid, name, email:user.email, seit:this.seit(user), data, erinnerung:(snap.exists && snap.data().erinnerung) || {} };
  },
  async register(name, email, pw){
    const c = await this.auth.createUserWithEmailAndPassword(email, pw);
    try{ await c.user.updateProfile({ displayName:name }); }catch(e){}
    const data = blankData();
    await this.ref(c.user.uid).set({ name, email, data });
    return { id:c.user.uid, name, email, seit:this.seit(c.user), data, erinnerung:{} };
  },
  async login(email, pw){ const c = await this.auth.signInWithEmailAndPassword(email.trim(), pw); return this.load(c.user); },
  async logout(){ await this.auth.signOut(); },
  async reset(email){ this.auth.languageCode = SPRACHE; await this.auth.sendPasswordResetEmail(email.trim()); },
  async saveData(id, data){ await this.ref(id).set({ data }, { merge:true }); },
  async saveErinnerung(id, teil){ // ein Gerät mit null wird gelöscht
    const geraete = Object.fromEntries(Object.entries(teil.geraete || {}).map(([k, g]) => [k, g || firebase.firestore.FieldValue.delete()]));
    await this.ref(id).set({ erinnerung:{ ...teil, ...(teil.geraete && { geraete }) } }, { merge:true });
  },
  async remove(id, pw){
    const u = this.auth.currentUser;
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw));
    await this.ref(id).delete();
    await u.delete();
  }
};
const B = USE_FB ? FB : Local;

function errText(e){
  const c = (e && e.code) || '';
  const map = {
    exists:T('Zu dieser E-Mail-Adresse gibt es schon ein Konto. Melde dich an oder setze das Passwort zurück.', 'There is already an account for this email address. Log in or reset your password.'),
    bad:T('E-Mail oder Passwort stimmt nicht.', 'Email or password is wrong.'),
    'auth/email-already-in-use':T('Zu dieser E-Mail-Adresse gibt es schon ein Konto. Melde dich an oder setze das Passwort zurück.', 'There is already an account for this email address. Log in or reset your password.'),
    'auth/invalid-credential':T('E-Mail oder Passwort stimmt nicht.', 'Email or password is wrong.'),
    'auth/wrong-password':T('E-Mail oder Passwort stimmt nicht.', 'Email or password is wrong.'),
    'auth/user-not-found':T('E-Mail oder Passwort stimmt nicht.', 'Email or password is wrong.'),
    'auth/invalid-email':T('Das ist keine gültige E-Mail-Adresse.', 'This is not a valid email address.'),
    'auth/weak-password':T('Das Passwort ist zu schwach. Nimm mindestens 6 Zeichen.', 'The password is too weak. Use at least 6 characters.'),
    'auth/too-many-requests':T('Zu viele Versuche. Warte einen Moment und versuche es dann noch einmal.', 'Too many attempts. Wait a moment and then try again.'),
    'auth/network-request-failed':T('Keine Verbindung. Prüfe dein Internet und versuche es noch einmal.', 'No connection. Check your internet and try again.'),
    unavailable:T('Keine Verbindung. Prüfe dein Internet und lade die Seite neu.', 'No connection. Check your internet and reload the page.'),
    network:T('Der Online-Dienst konnte nicht geladen werden. Prüfe dein Internet und lade die Seite neu.', 'The online service could not be loaded. Check your internet and reload the page.'),
    'auth/requires-recent-login':T('Aus Sicherheitsgründen musst du dich neu anmelden und es dann noch einmal versuchen.', 'For security reasons you need to log in again and then retry.'),
    'permission-denied':T('Der Speicher hat den Zugriff abgelehnt. Prüfe die Firestore-Regeln.', 'The storage denied access. Check the Firestore rules.'),
    feedback:T('Das Feedback konnte nicht verschickt werden. Versuche es später noch einmal.', 'Your feedback could not be sent. Try again later.'),
    'feedback-limit':T('Gerade kommen zu viele Nachrichten an. Warte einen Moment und versuche es dann noch einmal.', 'Too many messages are coming in right now. Wait a moment and then try again.'),
    'feedback-netz':T('Das Feedback konnte nicht verschickt werden. Prüfe dein Internet und versuche es noch einmal.', 'Your feedback could not be sent. Check your internet and try again.'),
    nomail:T('Im Testmodus kann die Seite keine E-Mails verschicken. Das geht, sobald Firebase eingerichtet ist.', 'In test mode the page cannot send emails. This works once Firebase is set up.')
  };
  return map[c] || T('Etwas ist schiefgegangen. Versuche es noch einmal.', 'Something went wrong. Please try again.');
}

/* ---------- Zustand ---------- */
const S = { eigen:null, einstufung:null, partner:null, training:null, verwechselt:null, paare:null, karte:false, form:null, luecke:null, seite:0, nurStufe:false, test:null, choice:null, fade:null, view:'auth', tab:'login', level:null, profile:null, data:null, mode:null, item:null, richtung:'pt', hinweis:'', satz:null, neuePasteis:[], kiste:null, kauf:'', monat:'', checked:false, lastId:null, esel:{ neu:false, offen:false, geloescht:'' }, msg:'', err:'', info:'', busy:false, confirmDelete:false, bildMenue:'', suche:'', wortTippt:'', sucheAus:'de', saveErr:false };
const $app = document.getElementById('app');
const data = () => S.data;
function pwField(id, name, ac, label){
  return `<div class="field"><label for="${id}">${label}</label><div class="pw"><input class="bar" id="${id}" name="${name}" type="password" autocomplete="${ac}"><button class="pwtoggle" type="button" data-act="togglepw" data-target="${id}" aria-pressed="false" aria-label="${T('Passwort anzeigen', 'Show password')}">${T('Anzeigen', 'Show')}</button></div></div>`;
}
function persist(){
  if(!S.profile) return;
  pruefeRang();
  pruefeAbzeichen();
  pruefePokal();
  pruefeRekorde(S.data);
  Promise.resolve(B.saveData(S.profile.id, S.data)).then(() => { S.saveErr = false; }).catch(e => { console.error(e); S.saveErr = true; });
}
function enter(profile){ S.profile = profile; S.data = profile.data; setzeSprache(S.data.sprache); checkAufstieg(S.data); abzeichenAnfang(); S.seite = seiteVon(S.data.level); const erstesMal = S.data.tutorialOffen; S.data.tutorialOffen = false; persist(); S.view = 'home'; S.err = ''; S.info = ''; S.confirmDelete = false; schliesseTutorial(); zeigeBild(); render(); if(erstesMal) starteTutorial(true); frischeErinnerungAuf(); }

/* ---------- POP-UP: NEUES ABZEICHEN, NEUER RANG, NEUER REKORD, NEUER POKAL ----------
   Wer ein Abzeichen bekommt, im Rang aufsteigt oder einen Rekord bricht (siehe REKORDE), sieht es kurz oben in der Mitte, egal auf welcher Seite der App. Geprüft wird bei jedem Speichern (persist).
   Abzeichen, die man beim Anmelden schon hat, werden nicht gemeldet. Ein Rang wird gemeldet, sobald er höher ist als der gespeicherte (d.rang).
   Mehrere auf einmal kommen nacheinander, der Rang zuerst, Rekorde zuletzt, Antippen schließt.
   Das Pop-up liegt außerhalb von #app, damit es ein render() übersteht, und nimmt dem Eingabefeld nicht den Fokus. */
const POPUP_ZEIT = 5000, POPUP_ZEIT_RANG = 7000, POPUP_ZEIT_REKORD = 3000, POPUP_WEG = 300; // Millisekunden: so lange sichtbar (Abzeichen, Rang, Rekord), so lange dauert das Ausblenden (wie in index.html)
const $popup = document.getElementById('abzeichenPopup');
let abzeichenDa = new Set(), popupListe = [], popupTimer = 0;
const meineAbzeichen = () => ABZEICHEN.filter(a => a.da(S.data));
function abzeichenAnfang(){ popupLeeren(); abzeichenDa = new Set(meineAbzeichen()); }
function pruefeAbzeichen(){
  const neu = meineAbzeichen().filter(a => !abzeichenDa.has(a));
  neu.forEach(a => abzeichenDa.add(a));
  zeigePopups(neu);
}
function pruefeRang(){
  const n = rangVon(S.data), neu = n > S.data.rang;
  S.data.rang = n;
  if(neu) zeigePopups([RAENGE[n]]);
}
function pruefePokal(){ // auch beim Anmelden: Hat eine Flamme den letzten Tag gerettet, gibt es den Pokal erst am Tag danach
  const monat = tagesserie(S.data).pokale.at(-1);
  if(!monat || monat <= S.data.pokal) return;
  S.data.pokal = monat; zeigePopups([{ pokal:monat }]);
}
function zeigePopups(neu){ // Einträge aus ABZEICHEN oder RAENGE, für Rekorde { rekord:Eintrag aus REKORDE, neu, alt }, für eine neue Glückskiste { kiste:true }, für einen Monatspokal { pokal:Monat }
  popupListe.push(...neu);
  if(neu.length && !popupTimer) naechstesPopup();
}
function naechstesPopup(){
  const a = popupListe.shift(), rang = RAENGE.includes(a);
  popupTimer = 0; $popup.innerHTML = '';
  if(!a) return;
  $popup.innerHTML = `<div class="popupkarte">${a.kiste
    ? `${kistenBild()}<div><small>${T('Neue Glückskiste', 'New lucky chest')}</small><b>${T(`${KISTE_TAGE} Tage am Stück!`, `${KISTE_TAGE} days in a row!`)}</b><span>${T('Auf der Übersicht kannst du sie öffnen.', 'You can open it on the overview.')}</span></div>`
    : a.pokal
    ? `${pokalBild()}<div><small>${T('Neuer Pokal', 'New trophy')}</small><b>${monatText(a.pokal)}</b><span>${T('Deine Tagesserie hat bis zum Ende des Monats gehalten.', 'Your streak lasted until the end of the month.')}</span></div>`
    : a.rekord
    ? `${rekordZeichen(a.rekord)}<div><small>${T('Neuer Rekord', 'New record')}</small><b>${T(...a.rekord.name)}</b><span>${T(`${a.rekord.text(a.neu)} an einem Tag, bisher ${a.rekord.text(a.alt)}`, `${a.rekord.text(a.neu)} in one day, previously ${a.rekord.text(a.alt)}`)}</span></div>`
    : rang
    ? `${rangZeichen(a)}<div><small>${T('Neuer Rang', 'New rank')}</small><b lang="pt">${a.name}</b><span>${T('Glückwunsch, du bist aufgestiegen!', 'Congratulations, you have moved up!')}</span></div>`
    : `${medaille(a)}<div><small>${T('Neues Abzeichen', 'New badge')}</small><b>${T(...a.name)}</b><span>${T(...a.info)}</span></div>`}</div>`;
  popupTimer = setTimeout(popupWeg, a.rekord ? POPUP_ZEIT_REKORD : rang ? POPUP_ZEIT_RANG : POPUP_ZEIT);
}
function popupWeg(){
  clearTimeout(popupTimer);
  $popup.firstElementChild.classList.add('weg');
  popupTimer = setTimeout(naechstesPopup, POPUP_WEG);
}
function popupLeeren(){ clearTimeout(popupTimer); popupTimer = 0; popupListe = []; $popup.innerHTML = ''; }
$popup.addEventListener('click', () => { if($popup.querySelector('.popupkarte:not(.weg)')) popupWeg(); });

/* ---------- HINTERGRUNDBILD (pro Konto, nur auf diesem Gerät) ----------
   Gespeichert ist entweder ein eigenes Bild (data:-Adresse) oder der Name eines vorbereiteten, z. B. "vorlage:saturn-quer" oder "vorlage:schwarz".
   Ein eigenes Bild wird verkleinert und nur im Speicher dieses Browsers abgelegt. Es wird nie hochgeladen und steht nicht in S.data,
   deshalb muss man es auf jedem Gerät neu auswählen. Ohne Anmeldung ist es nicht zu sehen. */
const BILD_SEITE = 1600;       // längste Seite in Pixeln
const BILD_ZEICHEN = 1000000;  // so groß darf das gespeicherte Bild höchstens sein, der Browser hat nur wenige MB Platz
const bildKey = id => 'pv_bild_' + id;
const $bild = document.getElementById('hintergrund');
const meinBild = () => S.profile ? load(bildKey(S.profile.id)) : null;
/* Vorbereitete Bilder: im Ordner bilder/ je einmal hochkant (-hoch, Handy) und quer (-quer, PC), dazu kleine Fassungen für die Auswahl (-klein) */
const VORLAGEN = { seide:['Blaue Seide', 'Blue silk'], jupiter:['Jupiter', 'Jupiter'], erde:['Erde', 'Earth'], saturn:['Saturn', 'Saturn'], lissabon:['Lissabon bei Nacht', 'Lisbon at night'], azulejo:['Blaues Azulejo', 'Blue azulejo'] }; // Name deutsch, englisch
/* FREISCHALTEN: So viele Tage muss die Tagesserie einmal lang gewesen sein. Schwarz ist immer frei.
   Es zählt die längste Serie bisher, deshalb bleibt Freigeschaltetes frei, auch wenn die Serie später reißt. Gespeichert wird dafür nichts.
   Bilder in BILD_PREIS muss man danach zusätzlich mit Pastéis kaufen (einmal, für Handy und PC zusammen).
   Gesperrt ist nur das Auswählen: Ein Bild, das schon vorher ausgewählt war, bleibt, bis man es ändert oder entfernt */
const VORLAGE_TAGE = { seide:3, jupiter:5, erde:9, saturn:12, lissabon:20, azulejo:32 }, GALERIE_TAGE = 50;
const bildFrei = tage => tagesserie(S.data).rekord >= tage;
const FORMATE = { handy:'hoch', pc:'quer' };
const VORLAGE_RE = new RegExp(`^vorlage:((?:${Object.keys(VORLAGEN).join('|')})-(?:hoch|quer))$`);
const vorlageName = bild => { const m = VORLAGE_RE.exec(bild); return m ? m[1].split('-')[0] : ''; };
const vorlageFrei = bild => { const k = vorlageName(bild); return !k || (bildFrei(VORLAGE_TAGE[k]) && (!BILD_PREIS[k] || !!S.data.kaeufe[k])); };
const SCHLOSS = '<svg class="schloss" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z"/></svg>';
/* Adresse des Bildes. Leer bei Schwarz: Dann bleibt nur die schwarze Fläche */
function bildAdresse(bild, klein){ const m = VORLAGE_RE.exec(bild); return m ? `bilder/${m[1]}${klein ? '-klein' : ''}.jpg` : bild.startsWith('data:image/') ? bild : ''; }
function zeigeBild(){
  const bild = meinBild();
  const adresse = bild ? bildAdresse(bild) : '';
  $bild.style.backgroundImage = adresse ? `url("${adresse}")` : '';
  $bild.classList.toggle('nurschwarz', !adresse); // die schwarze Fläche wird nicht zusätzlich abgedunkelt
  $bild.hidden = !bild;
  document.body.classList.toggle('mitbild', !!bild);
}
function loescheBild(id){ delete mem[bildKey(id)]; try{ localStorage.removeItem(bildKey(id)); }catch(e){} }
/* Mini-Leiste auf der Übersicht: weist darauf hin, dass man das Hintergrundbild unter „Konto“ ändern kann.
   Nach dem Schließen (×) bleibt sie auf diesem Gerät weg. Die Spitze zeigt immer auf den Knopf „Konto“, deshalb wird ihre Stelle gemessen */
const hinweisKey = id => 'pv_bildhinweis_' + id;
function bildHinweis(){
  if(tut || load(hinweisKey(S.profile.id))) return ''; // im Tutorial kommt das Hintergrundbild selbst vor
  return `<div class="hinweis" id="bildHinweis"><i aria-hidden="true"></i><span>${T('Tipp: Unter „Konto“ kannst du dein Hintergrundbild ändern.', 'Tip: You can change your background picture under “Account”.')}</span><button class="hinweisweg" type="button" data-act="hinweisweg" aria-label="${T('Hinweis schließen', 'Close tip')}">×</button></div>`;
}
function richteHinweis(){
  const el = document.getElementById('bildHinweis'); if(!el) return;
  const k = $app.querySelector('[data-act=account]').getBoundingClientRect();
  el.style.setProperty('--pfeil', k.left + k.width/2 - el.getBoundingClientRect().left - el.clientLeft + 'px');
}
addEventListener('resize', richteHinweis);
if(document.fonts) document.fonts.ready.then(richteHinweis); // mit der richtigen Schrift ist der Knopf etwas breiter
/* Liest die gewählte Datei und gibt sie verkleinert als JPEG zurück (data:-Adresse, die erlaubt die Schutzregel in index.html) */
async function verkleinereBild(datei){
  const roh = await new Promise((res, rej) => { const l = new FileReader(); l.onload = () => res(l.result); l.onerror = rej; l.readAsDataURL(datei); });
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = roh; });
  let seite = BILD_SEITE;
  for(;;){
    const f = Math.min(1, seite/Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth*f)); c.height = Math.max(1, Math.round(img.naturalHeight*f));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    for(const q of [.82, .7, .55]){
      const url = c.toDataURL('image/jpeg', q);
      if(!url.startsWith('data:image/jpeg')) throw new Error('Bild nicht lesbar');
      if(url.length <= BILD_ZEICHEN) return url;
    }
    seite *= .75;
  }
}
/* S.bildMenue: '' = Galerie oder vorbereitet, 'format' = Handy oder PC, 'handy' / 'pc' = die Bilder zum Antippen */
function vorlagenFeld(){
  const m = S.bildMenue, art = FORMATE[m], jetzt = meinBild(), { rekord } = tagesserie(S.data);
  const kachel = (wert, name, bild, tage = 0) => {
    const zu = jetzt !== wert && !vorlageFrei(wert), preis = BILD_PREIS[vorlageName(wert)], kaufbar = zu && bildFrei(tage); // kaufbar: Die Tage sind geschafft, der Klick führt zu den Pastéis
    const wofuer = [kaufbar ? '' : T(`ab ${tage} Tagen`, `from ${tage} days`), preis ? `<span class="preis" title="${pastelText(preis)}">${kaufbar ? '' : '+ '}${preis} ${PASTEL}</span>` : ''].filter(Boolean).join(' ');
    return `<button class="vorlage" type="button" data-act="vorlage" data-bild="${wert}" aria-pressed="${jetzt === wert}"${zu && !kaufbar ? ' disabled' : ''}><span class="vorlagebild${zu ? ' zu' : ''}">${bild}${zu ? SCHLOSS : ''}</span><span>${name}</span>${zu ? `<small>${wofuer}</small>` : ''}</button>`;
  };
  return `<p class="small muted">${T('Für welches Gerät soll das Bild passen?', 'Which device should the picture fit?')}</p>
      <div class="tabs" role="tablist" aria-label="${T('Gerät', 'Device')}"><button class="tab" role="tab" type="button" data-act="bildmenue" data-menue="handy" aria-selected="${m === 'handy'}">${T('Handy', 'Phone')}</button><button class="tab" role="tab" type="button" data-act="bildmenue" data-menue="pc" aria-selected="${m === 'pc'}">PC</button></div>
      ${art ? `<p class="small muted">${T('Mit deiner Tagesserie schaltest du Bilder frei. Sie bleiben frei, auch wenn die Serie reißt.', 'Your streak unlocks pictures. They stay unlocked even if the streak breaks.')} ${T('Blaue Seide, Saturn, Lissabon bei Nacht und Blaues Azulejo kosten zusätzlich Pastéis.', 'Blue silk, Saturn, Lisbon at night and Blue azulejo also cost pastéis.')} ${T(`Deine längste Serie: ${rekord} ${rekord === 1 ? 'Tag' : 'Tage'}.`, `Your longest streak: ${rekord} ${rekord === 1 ? 'day' : 'days'}.`)}</p>
      <div class="vorlagen ${art}">${kachel('vorlage:schwarz', T('Schwarz', 'Black'), '<i></i>')}${Object.entries(VORLAGEN).map(([k, namen]) => kachel(`vorlage:${k}-${art}`, T(...namen), `<img src="bilder/${k}-${art}-klein.jpg" alt="">`, VORLAGE_TAGE[k])).join('')}</div>
      <p class="note">${T('Planetenkarten, bearbeitet: Jupiter und Saturn von', 'Planet maps, edited: Jupiter and Saturn by')} <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.${SPRACHE}" target="_blank" rel="noopener">CC BY 4.0</a>. ${T('Erde', 'Earth')}: NASA Blue Marble.</p>` : ''}
      <button class="btn ghost" type="button" data-act="bildmenue" data-menue="">${T('Zurück zur Auswahl', 'Back to selection')}</button>`;
}
function bildFeld(info = '', err = ''){
  const bild = meinBild(), adresse = bild ? bildAdresse(bild, true) : '', galerie = bildFrei(GALERIE_TAGE);
  return `<div class="field" id="bildFeld">
      <h3>${T('Hintergrundbild', 'Background picture')}</h3>
      ${S.bildMenue ? vorlagenFeld() : `<p class="small muted">${T('Deine Auswahl gilt nur auf diesem Gerät. Eigene Bilder werden nicht hochgeladen.', 'Your choice only applies to this device. Your own pictures are not uploaded.')}</p>
      ${!bild ? '' : adresse ? `<img class="bildvorschau" src="${esc(adresse)}" alt="${T('Dein Hintergrundbild', 'Your background picture')}">` : `<div class="bildvorschau" role="img" aria-label="${T('Schwarzer Hintergrund', 'Black background')}"></div>`}
      <input type="file" id="bildDatei" accept="image/*" hidden>
      <button class="btn ghost" type="button" data-act="bildwahl"${galerie ? '' : ' disabled'}>${galerie ? '' : SCHLOSS}${T('Bild aus der Galerie', 'Picture from the gallery')}</button>
      ${galerie ? '' : `<p class="note">${T(`Eigene Bilder aus der Galerie schaltest du mit einer Tagesserie von ${GALERIE_TAGE} Tagen frei.`, `You unlock your own pictures from the gallery with a ${GALERIE_TAGE}-day streak.`)}</p>`}
      <button class="btn ghost" type="button" data-act="bildmenue" data-menue="format">${T('Vorbereitete Hintergrundbilder', 'Ready-made background pictures')}</button>`}
      ${bild ? `<button class="linkbtn" type="button" data-act="bildweg">${T('Hintergrundbild entfernen', 'Remove background picture')}</button>` : ''}
      ${err ? `<div class="err" role="alert">${esc(err)}</div>` : ''}${info ? `<p class="small muted" role="status">${esc(info)}</p>` : ''}
    </div>`;
}
/* Nur diesen Teil der Konto-Seite erneuern, damit z. B. ein halb getipptes Passwort stehen bleibt. fokus = Knopf, der danach ausgewählt ist */
function erneuereBildFeld(info, err, fokus = S.bildMenue ? '.tab' : '[data-act=bildwahl]:enabled, [data-menue=format]'){
  const el = document.getElementById('bildFeld'); if(!el) return;
  el.outerHTML = bildFeld(info, err);
  document.getElementById('bildFeld').querySelector(fokus).focus({ preventScroll:true });
}
/* Merkt sich das Bild auf diesem Gerät und zeigt es sofort. Gibt einen Hinweis zurück, wenn der Browser es nicht dauerhaft speichern konnte */
function merkeBild(bild){
  const key = bildKey(S.profile.id);
  loescheBild(S.profile.id); save(key, bild); zeigeBild();
  let bleibt = false; try{ bleibt = localStorage.getItem(key) !== null; }catch(e){}
  return bleibt ? '' : T('Das Bild konnte nicht gespeichert werden und ist nach dem Schließen der Seite wieder weg.', 'The picture could not be saved and will be gone after you close the page.');
}
async function nimmBild(datei){
  if(!bildFrei(GALERIE_TAGE)) return;
  const id = S.profile.id, knopf = $app.querySelector('[data-act=bildwahl]');
  knopf.disabled = true; knopf.textContent = T('Bild wird geladen …', 'Loading picture …');
  let bild;
  try{ bild = await verkleinereBild(datei); }
  catch(e){ console.error(e); erneuereBildFeld('', T('Dieses Bild kann die Seite nicht öffnen. Nimm ein anderes, zum Beispiel ein JPG oder PNG.', 'The page cannot open this picture. Use another one, for example a JPG or PNG.')); return; }
  if(!S.profile || S.profile.id !== id) return; // inzwischen abgemeldet
  erneuereBildFeld(merkeBild(bild));
}

/* ---------- LERNZEIT (pro Konto) ----------
   d.lernzeit = gesamte Lernzeit in Millisekunden (Anzeige unter "Konto").
   d.heute = { tag, ms, richtig, falsch } = Lernzeit und Antworten des Tages (Anzeige auf der Übersicht), beginnt um Mitternacht Ortszeit bei 0.
   d.lernzeiten["2026-12-29"] = Lernzeit dieses Tages in Millisekunden (Anzeige im Kalender), ein Eintrag pro Tag, an dem gelernt wurde.
   Gezählt wird nur, solange eine Frage oder ihr Ergebnis offen ist
   (Lernen, Fehler üben, Tests, Blitzrunde, Mini-Geschichten, Mehrzahl, Buchstabensalat), die Seite sichtbar ist und in der letzten Minute etwas getippt oder geklickt wurde. */
const PAUSE_NACH = 60000, ZEIT_SPEICHERN = 30000;
let zeitZuletzt = Date.now(), zeitAktiv = 0, zeitOffen = 0;
const tagVon = t => { const z = n => String(n).padStart(2, '0'); return `${t.getFullYear()}-${z(t.getMonth()+1)}-${z(t.getDate())}`; };
/* Datum nach der Uhr des Geräts, auf Wunsch einige Tage vorher (12 Uhr mittags, damit die Zeitumstellung keinen Tag verschluckt) */
function heutigerTag(tageVorher = 0){ const t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - tageVorher); return tagVon(t); }
/* Lernzeit pro Tag prüfen. d.heute kommt dazu, damit der letzte Lerntag aus der Zeit vor dem Kalender nicht fehlt */
function baueLernzeiten(d){
  const zeiten = {}, dazu = (tag, ms) => { if(TAG_RE.test(tag) && !isNaN(Date.parse(tag)) && Number(ms) > 0) zeiten[tag] = Math.max(zeiten[tag] || 0, Number(ms)); };
  Object.entries(d.lernzeiten || {}).forEach(([tag, ms]) => dazu(tag, ms));
  if(d.heute) dazu(d.heute.tag, d.heute.ms);
  return zeiten;
}
/* ---------- WOCHENRÜCKBLICK (pro Konto, Jupiters Wunsch) ----------
   Jeden Sonntag erscheint auf der Übersicht ein Balken zum Rückblick auf die Woche von Montag bis Sonntag. Er bleibt, bis man ihn öffnet oder der nächste Sonntag da ist.
   In einer Woche ohne Lernen kommt keiner. Unter „Konto“ kann man den letzten Rückblick jederzeit noch einmal ansehen.
   Gespeichert wird dafür:
     d.antworten["2027-01-03"] = { richtig, falsch }   Antworten dieses Tages, ein Eintrag pro Tag mit Antworten
     erst bei jeder Vokabel (siehe VOKABEL-ORDNER)     daraus werden die neuen Wörter der Woche
     d.rueckblick = { ab, gesehen }                    ab = seit diesem Tag wird gezählt, gesehen = Sonntag des zuletzt geöffneten Rückblicks
   Im Einstufungstest übersprungene Vokabeln und Stufen sind nicht neu gelernt und fehlen deshalb. Schwere Wörter sind die von SCHWER ODER LEICHT, immer nach dem jetzigen Stand. */
function baueAntworten(d){
  const neu = {}, zahl = n => Math.max(0, Math.floor(Number(n)) || 0);
  Object.entries({ ...d.antworten, ...(d.heute && { [d.heute.tag]:d.heute }) }).forEach(([tag, a]) => {
    if(TAG_RE.test(tag) && a && zahl(a.richtig) + zahl(a.falsch)) neu[tag] = { richtig:zahl(a.richtig), falsch:zahl(a.falsch) };
  });
  return neu;
}
function baueRueckblick(d){
  const { ab, gesehen } = d.rueckblick || {};
  return { ab:tagOk(ab) || heutigerTag(), gesehen:tagOk(gesehen) };
}
/* Die sieben Tage der Woche, Montag zuerst. Sonntags ist es die laufende Woche, sonst die vorige. vorher = so viele Wochen davor */
function rueckblickWoche(vorher = 0){
  const seitSonntag = new Date(heutigerTag() + 'T12:00').getDay() + 7 * vorher;
  return Array.from({ length:7 }, (_, i) => heutigerTag(seitSonntag + 6 - i));
}
const gelerntAm = (d, tage) => tage.some(t => d.lernzeiten[t] || d.antworten[t]);
/* Gibt es schon einen Rückblick? Der erste kommt am ersten Sonntag, seit gezählt wird */
const rueckblickDa = d => rueckblickWoche()[6] >= d.rueckblick.ab;
function rueckblickNeu(d){ const w = rueckblickWoche(); return rueckblickDa(d) && d.rueckblick.gesehen < w[6] && gelerntAm(d, w); }

/* ---------- REKORDE (pro Konto, zu sehen unter „Konto“) ----------
   Die besten Werte an einem einzelnen Tag. Jeder Rekord zählt für sich, sie können also von verschiedenen Tagen stammen.
     d.rekorde.zeit = { wert:100, tag:"2026-12-29" }   ebenso fragen, richtig, falsch. Kein Eintrag = noch kein Rekord.
   zeit (ganze Minuten), fragen und richtig: der höchste Wert, er wächst am selben Tag laufend mit.
   falsch: der niedrigste Wert. Er steht erst fest, wenn der Tag vorbei ist, und es gelten nur Tage, die als Lerntag zählen (d.lerntage),
   sonst wäre ein Tag mit einer einzigen Frage und 0 Fehlern für immer der Rekord.
   tag wird nicht angezeigt. Damit meldet das Pop-up jeden Rekord nur einmal am Tag, beim allerersten Wert kommt keins. */
const REKORDE = [
  { id:'zeit', name:['Längste Lernzeit', 'Longest learning time'], text:n => T(`${n} Min.`, `${n} min`), wert:h => Math.floor(h.ms / 60000), bild:'<circle cx="12" cy="13" r="8"/><path d="M12 8.5V13l3 2M9.5 2.5h5"/>' },
  { id:'fragen', name:['Meiste Fragen beantwortet', 'Most questions answered'], text:String, wert:h => h.richtig + h.falsch, bild:'<path d="M4 4.5h16v12h-9l-4.5 4v-4H4zM8 9h8M8 12.5h5"/>' },
  { id:'richtig', name:['Meiste richtige Antworten', 'Most right answers'], text:String, wert:h => h.richtig, bild:'<path d="M5 12.5l4.5 4.5L19 7.5"/>' },
  { id:'falsch', name:['Wenigste falsche Antworten', 'Fewest wrong answers'], text:String, wert:h => h.falsch, wenig:true, bild:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>' }
];
/* Der Rekord der Blitzrunde gilt für eine einzelne Runde, nicht für einen Tag. Deshalb steht er nicht in REKORDE und wird in blitzEnde geprüft (d.rekorde.blitz) */
const BLITZ_BILD = '<path d="M13 2.5 5.5 13.5H11l-1 8 7.5-11H12z"/>';
const BLITZ_REKORD = { id:'blitz', name:['Meiste Wörter in einer Blitzrunde', 'Most words in one lightning round'], text:String, bild:BLITZ_BILD };
function baueRekorde(d){
  const rekorde = {};
  [...REKORDE, BLITZ_REKORD].forEach(({ id }) => {
    const r = (d.rekorde || {})[id];
    if(r && TAG_RE.test(r.tag) && Number.isInteger(r.wert) && r.wert >= 0) rekorde[id] = { wert:r.wert, tag:r.tag };
  });
  Object.entries(baueLernzeiten(d)).forEach(([tag, ms]) => { // Tage, die schon im Kalender stehen
    const min = Math.floor(ms / 60000);
    if(min > (rekorde.zeit ? rekorde.zeit.wert : 0)) rekorde.zeit = { wert:min, tag };
  });
  return rekorde;
}
/* Vergleicht den zuletzt gelernten Tag (d.heute) mit den Rekorden. Muss laufen, bevor d.heute um Mitternacht neu beginnt. Gibt true zurück, wenn ein Pop-up kommt */
function pruefeRekorde(d){
  const { tag } = d.heute, neu = [];
  if(!tag) return false;
  REKORDE.forEach(x => {
    const alt = d.rekorde[x.id], wert = x.wert(d.heute);
    if(x.wenig ? !(tag < heutigerTag() && d.lerntage[tag]) || (alt && wert >= alt.wert) : wert <= (alt ? alt.wert : 0)) return;
    d.rekorde[x.id] = { wert, tag };
    if(alt && alt.tag !== tag) neu.push({ rekord:x, neu:wert, alt:alt.wert });
  });
  zeigePopups(neu);
  return neu.length > 0;
}
const heuteStand = d => d.heute.tag === heutigerTag() ? d.heute : { tag:heutigerTag(), ms:0, richtig:0, falsch:0 };
const heuteMs = d => heuteStand(d).ms;
const heuteRichtig = d => heuteStand(d).richtig;
function zeitTick(){
  const jetzt = Date.now(), dauer = Math.max(0, Math.min(2000, jetzt - zeitZuletzt)); zeitZuletzt = jetzt; // höchstens 2 Sekunden pro Schritt, z. B. nach dem Ruhezustand
  const lernt = S.data && ((S.view === 'quiz' && S.item) || blitzLaeuft() || geschichteLaeuft() || mehrzahlLaeuft() || salatLaeuft()) && !document.hidden && jetzt - zeitAktiv < PAUSE_NACH;
  if(S.data && !document.hidden && pruefeRekorde(S.data)) persist(); // vor dem Weiterzählen, damit um Mitternacht erst der alte Tag gewertet wird
  if(lernt){ S.data.lernzeit += dauer; S.data.heute = { ...heuteStand(S.data), ms:heuteMs(S.data) + dauer }; S.data.lernzeiten[S.data.heute.tag] = S.data.heute.ms; zeitOffen += dauer; pruefeLerntag(S.data); }
  if(zeitOffen >= ZEIT_SPEICHERN || (zeitOffen && !lernt)) zeitSpeichern();
}
function zeitSpeichern(){ if(zeitOffen && S.data){ zeitOffen = 0; persist(); } }
setInterval(zeitTick, 1000);
['keydown','pointerdown'].forEach(t => document.addEventListener(t, () => { zeitAktiv = Date.now(); }, true));
document.addEventListener('visibilitychange', () => { if(document.hidden) zeitSpeichern(); else zeitZuletzt = Date.now(); });
window.addEventListener('pagehide', zeitSpeichern);
function lernzeitText(ms){ const min = Math.floor(ms / 60000), h = Math.floor(min / 60); return h ? T(`${h} Std. ${min % 60} Min.`, `${h} hr ${min % 60} min`) : min ? T(`${min} Min.`, `${min} min`) : ms ? T('unter 1 Min.', 'under 1 min') : T('0 Min.', '0 min'); }

/* ---------- Lernlogik ---------- */
/* Gekonnt = richtig beantwortet und nicht im Fehler-Speicher (zählt genauso wie der Ring um die Stufe) */
const knownIn = (st, d) => (d.stufen[st.name] || []).filter(e => e.status.startsWith('richtig')).length;
/* AUFSTIEG: d.passed = Anzahl bestandener Stufentests, d.level = erreichte Stufe (0 = Stufe 1).
   Eine bestandene Stufe bleibt bestanden. Ist die nächste Stufe noch leer, bleibt man, bis sie Vokabeln hat.
   Kostet sie Pastéis, bleibt man, bis sie bezahlt ist. */
function checkAufstieg(d){ d.level = Math.max(0, Math.min(d.passed, LETZTE_STUFE) - (wartetAufKauf(d) ? 1 : 0)); }
/* Die letzte Stufe vor der ersten leeren. Stufen mit eigenen Vokabeln zählen nie als leer, sonst käme man nicht hin, um sie zu füllen */
const LETZTE_STUFE = STUFEN.findIndex((st, i) => !STUFEN[i + 1] || !(STUFEN[i + 1].vokabeln.length || STUFEN[i + 1].eigene));
/* Die Stufe, die als Nächstes dran wäre, aber noch nicht bezahlt ist: ihr Name in STUFEN_PREIS, sonst '' */
const wartetAufKauf = d => STUFEN[d.passed] && STUFEN[d.passed].vokabeln.length && !stufeBezahlt(d, d.passed) ? stufenWare(d.passed) : '';
/* Der Test ist nur frei, wenn der Ring um die erreichte Stufe ganz voll ist */
function testReady(d){ const st = STUFEN[d.level]; return d.passed <= d.level && stufeVoll(st) && knownIn(st, d) === st.vokabeln.length; }
const vocabUpTo = level => STUFEN.slice(0, level + 1).flatMap(st => st.vokabeln);
/* Vokabeln, mit denen gerade gelernt wird: die eigene Stufe und alle vorherigen, nie höhere.
   S.level = angeklickte frühere Stufe, null = erreichte Stufe.
   S.nurStufe = true: eine silberne oder goldene Stufe wurde angeklickt, dann kommen nur ihre eigenen Vokabeln */
const activeLevel = () => S.level === null ? data().level : Math.min(S.level, data().level);
function scopeVocab(){ return S.nurStufe ? STUFEN[activeLevel()].vokabeln : vocabUpTo(activeLevel()); }
/* Fehlervokabeln bis zur erreichten Stufe */
function wrongIds(d){ const ok = new Set(vocabUpTo(d.level).map(v => v.id)); return eintraege(d).filter(e => istFehler(e) && ok.has(e.id)).map(e => e.id); }
/* Abstand zur nächsten neuen Vokabel: je mehr Fehlervokabeln, desto später (5 bis 10) */
const neuAbstand = fehler => Math.min(NEU_BIS, NEU_AB + NEU_PRO_FEHLER*fehler);
/* Welche Vokabel kommt als Nächstes?
   1. Erlaubt sind alle, deren Abstand schon erreicht ist (ab), und eine neue, wenn ihr Abstand erreicht ist.
   2. Die Prioritäten (PRIO) werden von oben nach unten durchgegangen: Es bleiben nur Vokabeln übrig, bei denen
      alle anderen dieser und der höheren Prioritäten ihren spätesten Zeitpunkt (bis) noch schaffen.
      Davon kommt die mit dem wichtigsten Status, bei gleich wichtigem Status die aus der höchsten Stufe, bei Gleichstand zufällig.
   3. Klappt das ab einer Priorität nicht mehr, kommt sofort deren dringendste Vokabel (Frist und Stufe zusammen, siehe STUFEN_VORRANG), die niedrigeren warten.
   Ausnahme: Nach 10 Fragen ohne neue Vokabel kommt garantiert eine neue, noch vor allen anderen.
   5-mal richtige haben keine Frist in Fragen: Sie kommen frühestens nach 40 Fragen und nur, wenn gerade nichts Wichtigeres erlaubt ist.
   Nach Tagen fällige (TAGE_FRIST) sind immer erlaubt. 3- und 4-mal richtige gelten dann auch nach Fragen als fällig.
      5-mal richtige kommen, sobald alle anderen Fristen trotzdem zu schaffen sind, also vor neuen (außer der garantierten) und vor allen, die noch Zeit haben.
      Zuerst die, deren Frist am frühesten endet oder am längsten vorbei ist, bei Gleichstand schwere zuerst.
   4. Ist gar keine erlaubt, kommt als Ausnahme eine neue, auch vor ihrem Abstand. Nur wenn es keine neue mehr gibt,
      kommt die, deren Abstand am weitesten ist. */
function nextLearn(){
  const d = data(), n = d.frage + 1, inScope = new Set(scopeVocab().map(v => v.id));
  const alle = eintraege(d).filter(e => inScope.has(e.id)), bekannt = alle.filter(e => e.status !== 'neu');
  const stufeVon = {}; STUFEN.forEach((st, i) => st.vokabeln.forEach(v => { stufeVon[v.id] = i; }));
  const stufe = e => stufeVon[e.id];
  const frisch = alle.filter(e => e.status === 'neu').reduce((a,b) => !a || stufe(b) > stufe(a) ? b : a, null); // neue zuerst aus der höchsten Stufe
  const wort = e => VOCAB.find(v => v.id === e.id);
  if(!bekannt.length) return frisch ? wort(frisch) : null;
  if(frisch && n >= d.letzteNeu + NEU_BIS) return wort(frisch); // Garantie: spätestens die 10. Frage nach der letzten neuen ist wieder eine neue
  const jobs = bekannt.map(e => ({ e, ab:tagFaellig(e) ? 0 : e.ab, bis:tagFaellig(e) && e.bis !== Infinity ? Math.min(e.bis, n) : e.bis, prio:PRIO[e.status] }));
  if(frisch) jobs.push({ e:frisch, ab:d.letzteNeu + neuAbstand(bekannt.filter(istFehler).length), bis:d.letzteNeu + NEU_BIS, prio:PRIO.neu });
  const erlaubt = jobs.filter(j => j.ab <= n);
  if(!erlaubt.length){
    if(frisch) return wort(frisch); // Ausnahme: lieber eine neue als eine bekannte zu früh
    const weite = e => (n - e.zuletzt) / REGELN[e.status][0];
    const pool = bekannt.filter(e => e.id !== S.lastId), ruhig = pool.filter(e => !istFehler(e));
    return wort((ruhig.length ? ruhig : pool.length ? pool : bekannt).reduce((a,b) => weite(b) > weite(a) ? b : a));
  }
  /* Schaffen es alle anderen noch rechtzeitig, wenn x jetzt drankommt? */
  const passt = (x, liste) => {
    const fristen = liste.filter(j => j !== x && j.bis !== Infinity).map(j => j.bis).sort((a,b) => a-b);
    return fristen.every((f,i) => f >= n + 1 + i);
  };
  const zieh = liste => { // zufällig, näher an der Frist = wahrscheinlicher
    const g = liste.map(j => 1 / (1 + Math.max(0, j.bis - n)) + Math.max(0, n - j.bis)); let z = Math.random() * g.reduce((a,b) => a+b, 0);
    return liste.find((j,i) => (z -= g[i]) < 0) || liste[liste.length-1];
  };
  const dringend = j => (j.bis === Infinity ? j.ab - (schwierigkeit(j.e) === 'schwer' ? SCHWER_VORRANG : 0) : j.bis) - STUFEN_VORRANG * stufe(j.e); // kleiner = kommt früher, ohne Frist zählt die Wartezeit
  let gut = erlaubt;
  for(let p = 0; p <= 5; p++){
    const liste = jobs.filter(j => j.prio <= p || j.e === frisch), // der Platz für die garantierte neue ist immer eingeplant
      weiter = gut.filter(x => passt(x, liste));
    if(!weiter.length){
      gut.sort((a,b) => (a.prio === p ? 0 : 1)-(b.prio === p ? 0 : 1) || a.prio-b.prio || dringend(a)-dringend(b));
      return wort(gut[0].e);
    }
    gut = weiter;
  }
  const faellig = mischen(gut.filter(j => tagFaellig(j.e))).sort((a,b) => (schwierigkeit(b.e) === 'schwer') - (schwierigkeit(a.e) === 'schwer')); // alles mit einer Frist in Fragen schafft es noch: Jetzt sind die nach Tagen fälligen dran, bei gleicher Frist schwere zuerst, sonst zufällig
  if(faellig.length) return wort(faellig.reduce((a,b) => tageRest(b.e) < tageRest(a.e) ? b : a).e);
  const besterStatus = Math.min(...gut.map(j => j.prio)); // Priorität 1: Status
  gut = gut.filter(j => j.prio === besterStatus);
  /* Ohne Frist (5-mal richtig): am längsten wartende zuerst, höhere Stufen mit Vorsprung. So bleibt keine niedrige Stufe für immer liegen */
  if(gut[0].bis === Infinity) return wort(gut.reduce((a,b) => dringend(b) < dringend(a) ? b : a).e);
  const hoechsteStufe = Math.max(...gut.map(j => stufe(j.e))); // Priorität 2: Stufe
  gut = gut.filter(j => stufe(j.e) === hoechsteStufe);
  return wort(zieh(gut).e);
}
function nextWrong(){
  const ids = wrongIds(data()); // gezieltes Üben: zufällig aus dem Fehler-Speicher
  if(!ids.length) return null;
  const pool = ids.length > 1 ? ids.filter(i => i !== S.lastId) : ids;
  const pickId = pool[Math.floor(Math.random()*pool.length)];
  return VOCAB.find(v => v.id === pickId) || null;
}
function startQuiz(mode){
  S.mode = mode; S.view='quiz'; S.msg=''; S.partner = null;
  pickNext();
}
/* ---------- Stufentest ----------
   Jede Vokabel der Stufe kommt TEST_RUNDEN-mal in zufälliger Reihenfolge.
   Gold-Test (nur für silberne Stufen): gleiche Regeln, aber GOLD_RUNDEN-mal pro Vokabel.
   Richtung: Jede Vokabel kommt einmal pro Richtung dran, beim Gold-Test ist die dritte Frage ein Lückensatz.
   Gibt es zu einer Vokabel keine Lückensätze, wird die Richtung der dritten Frage 50/50 ausgelost.
   Welche Richtung zuerst kommt, ist zufällig, aber immer bei der Hälfte der Vokabeln anders herum, also nie bei allen gleich.
   Ab Stufe 11 fragt der Silber-Test zusätzlich die Stufe TEST_DAZU weiter unten ab (11 → 1, 12 → 2 … 21 → 11), jede ihrer Vokabeln einmal von Deutsch nach Portugiesisch.
   Ausnahme: Steht bei der Stufe nurAusPt (Stufe 17), gehen alle Fragen zu ihren Vokabeln vom Portugiesischen ins Deutsche, auch die Extrafragen. Nur die dritte im Gold-Test ist auch dort ein Lückensatz. Bei den Verb-Endungen (Stufe 12 und 13) ist es genauso. Die Stufe weiter unten wird im Silber-Test wie sonst abgefragt.
   1. Fehler: Die Vokabel kommt TEST_EXTRA-mal zusätzlich dran, wieder einmal pro Richtung.
   2. Fehler im Test, egal bei welcher Vokabel: Der Test wird sofort abgebrochen. */
const TEST_RUNDEN = 2, GOLD_RUNDEN = 3, TEST_EXTRA = 2, TEST_MAX_FEHLER = 2;
const TEST_DAZU = 10; // Silber-Test: so viele Stufen weiter unten liegt die zusätzlich abgefragte Stufe
const goldReady = (d, l) => l < d.passed && !d.gold[l] && !!STUFEN[l] && stufeVoll(STUFEN[l]);
const mischen = liste => { const l = [...liste]; for(let i = l.length - 1; i > 0; i--){ const j = rnd(0, i); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/* Richtungen für n Fragen zu einer Vokabel im Test: abwechselnd ab der ersten. Eine überzählige letzte (nur im Gold-Test) ist ein Lückensatz oder wird 50/50 ausgelost */
function testRichtungen(id, n, erste){
  const zweite = erste === 'de' ? 'pt' : 'de';
  return Array.from({ length:n }, (_, i) => i === n - 1 && n % 2 && LUECKEN[id] ? 'luecke' : NUR_AUS_PT.has(id) ? 'pt' : i === n - 1 && n % 2 ? (Math.random() < 0.5 ? 'de' : 'pt') : i % 2 ? zweite : erste);
}
function startTest(goldLevel){
  const d = data(), gold = goldLevel != null, level = gold ? goldLevel : d.level;
  if(gold && goldReady(d, level) && !goldErlaubt(d, level)){ render(); return; } // 24 Stunden noch nicht um
  if(gold ? !goldReady(d, level) : !testReady(d)) return;
  const left = {}, start = rnd(0, 1); // left[id] = Richtungen der Fragen, die zu dieser Vokabel noch kommen
  mischen(STUFEN[level].vokabeln).forEach((v, i) => { left[v.id] = testRichtungen(v.id, gold ? GOLD_RUNDEN : TEST_RUNDEN, (i + start) % 2 ? 'de' : 'pt'); });
  const dazu = !gold && STUFEN[level - TEST_DAZU]; // bei Stufe 1 bis 10 gibt es keine
  if(dazu) dazu.vokabeln.forEach(v => { left[v.id] = ['de']; });
  S.test = { level, gold, left, errors:0, over:false, passed:false };
  S.mode = 'test'; S.level = null; S.nurStufe = false; S.view = 'quiz'; S.answers = []; S.lastId = null;
  pickNext();
}
const testLeft = () => Object.values(S.test.left).reduce((a,b) => a + b.length, 0);
/* Zufällig, aber möglichst nie dieselbe Vokabel zweimal direkt nacheinander */
function nextTest(){
  const left = S.test.left, total = testLeft();
  const ids = Object.keys(left).map(Number).filter(id => left[id].length);
  let pool = ids.filter(id => id !== S.lastId); if(!pool.length) pool = ids;
  const must = pool.find(id => left[id].length*2 > total);
  const id = must !== undefined ? must : pool[Math.floor(Math.random()*pool.length)];
  return VOCAB.find(v => v.id === id) || null;
}
function applyTest(correct){
  const t = S.test, d = data(), id = S.item.id;
  t.left[id].shift();
  if(!correct){
    t.errors++;
    if(t.errors >= TEST_MAX_FEHLER){ t.over = true; return; }
    t.left[id].push(...testRichtungen(id, TEST_EXTRA, rnd(0, 1) ? 'de' : 'pt'));
    S.msg = T(`Diese ${nomenVon(S.item)} kommt jetzt ${TEST_EXTRA}× extra dran. Noch ein Fehler, egal bei welcher Frage, und der Test ist vorbei.`, `This ${nomenVon(S.item)} will now come up ${TEST_EXTRA} extra times. One more mistake, on any question, and the test is over.`);
  }
  if(testLeft() === 0){ t.over = true; t.passed = true; if(!t.errors) d.ohneFehler[t.gold ? 'gold' : 'silber'] = true; if(t.gold) d.gold[t.level] = true; else { d.passed = t.level + 1; d.zeiten[STUFEN[t.level].name].silber = new Date().toISOString(); } S.fade = t.level; }
}
/* ---------- EINSTUFUNGSTEST ----------
   Die Seite öffnet sich bei neuen Konten von selbst nach dem Tutorial, auch nach „Überspringen“ (Jupiters Wunsch).
   Für alle, die schon etwas Portugiesisch können: Der Test beginnt bei Stufe 1 und geht Stufe für Stufe nach oben. Er ist freiwillig und nur möglich, solange noch kein Silber-Test bestanden ist,
   sonst wäre er eine Abkürzung um die Silber-Tests herum.
   Pro Stufe kommen höchstens EINSTUFUNG_FRAGEN zufällige Vokabeln, EINSTUFUNG_AUS_DE davon aus dem Deutschen. Mit EINSTUFUNG_RICHTIG richtigen gilt die Stufe als gekonnt, sobald das nicht mehr geht, ist der Test zu Ende.
   Gibt es mehrere Übersetzungen, reicht eine: Wer neu ist, kann nicht wissen, welche hier alle verlangt werden.
   Höchstens EINSTUFUNG_BIS Stufen lassen sich überspringen, man fängt also spätestens bei Stufe 20 an (Jupiters Wunsch). In Stufe 12 und 13 kommen Verb-Endungen.
   Stufen, die Pastéis kosten, sind bis zur Anfangsstufe frei (d.stufenfrei), sonst stünde man dort ohne Pastéis fest. Spätere kosten wie immer.
   Der Test kann lang werden. Mit „Beenden“ kommt man deshalb zum Ergebnis, sobald eine Stufe geschafft ist.
   Die Antworten zählen nicht als beantwortete Fragen: keine Pastéis und keine Rekorde. Nur die Lernzeit läuft mit.
   Gespeichert wird erst, wenn man am Ende zustimmt (nimmEinstufung). Übersprungene Stufen sind dann silber, ihre Vokabeln gelten als gekonnt (5-mal richtig oder öfter) und kommen
   zur Kontrolle wieder dran: verteilt auf mindestens EINSTUFUNG_TAGE Tage und höchstens EINSTUFUNG_PRO_TAG am Tag, zuerst die, die der Test nicht gefragt hat. Was im Test falsch war, liegt im Fehler-Speicher.
     d.einstufung.zahl = so viele Stufen wurden übersprungen (für sie gibt es keine Pastéis)
     d.einstufung.weg  = true: nicht mehr auf der Übersicht anbieten, nur noch unter „Konto“
   S.einstufung = { level, reihe:[{ id, richtung }], richtig, falsch, antworten:{ id:true oder false }, zahl, over } */
const EINSTUFUNG_FRAGEN = 5, EINSTUFUNG_RICHTIG = 4, EINSTUFUNG_AUS_DE = 2, EINSTUFUNG_BIS = 19, EINSTUFUNG_PRO_TAG = 15, EINSTUFUNG_TAGE = 7;
const baueEinstufung = (d, passed) => { const e = d.einstufung || {}; return { zahl:Math.max(0, Math.min(EINSTUFUNG_BIS, passed, Math.floor(Number(e.zahl)) || 0)), weg:e.weg === true }; };
const einstufungFrei = d => d.passed === 0;
function einstufungReihe(level){
  return mischen(mischen(STUFEN[level].vokabeln).slice(0, EINSTUFUNG_FRAGEN).map((v, i) => ({ id:v.id, richtung:i < EINSTUFUNG_AUS_DE && !NUR_AUS_PT.has(v.id) ? 'de' : 'pt' })));
}
function startEinstufung(){
  if(!einstufungFrei(data())) return;
  S.einstufung = { level:0, reihe:einstufungReihe(0), richtig:0, falsch:0, antworten:{}, zahl:0, over:false };
  S.mode = 'einstufung'; S.test = null; S.level = null; S.nurStufe = false; S.view = 'quiz'; S.answers = []; S.lastId = null; S.partner = null;
  pickNext();
}
function applyEinstufung(correct){
  const E = S.einstufung;
  E.antworten[S.item.id] = correct; E.reihe.shift(); E[correct ? 'richtig' : 'falsch']++;
  S.msg = ''; S.neuePasteis = []; S.lastId = S.item.id;
  if(E.falsch > EINSTUFUNG_FRAGEN - EINSTUFUNG_RICHTIG) E.over = true;
  else if(E.richtig >= EINSTUFUNG_RICHTIG){
    E.zahl = ++E.level; E.richtig = E.falsch = 0;
    if(E.zahl >= EINSTUFUNG_BIS) E.over = true; else E.reihe = einstufungReihe(E.level);
  }
}
/* Ergebnis übernehmen: die geschafften Stufen werden silber. Was man vorher schon gelernt hat, behält seinen Stand */
function nimmEinstufung(){
  const d = data(), E = S.einstufung; if(!E || !E.over || !E.zahl || !einstufungFrei(d)) return;
  const nie = [], gefragt = [];
  STUFEN.slice(0, E.zahl).forEach(st => {
    d.zeiten[st.name].silber = new Date().toISOString();
    d.stufen[st.name].forEach(e => {
      const a = E.antworten[e.id];
      if(a === false){ e.status = 'falsch'; e.mehr = 0; planen(e, d.frage); e.tag = heutigerTag(); }
      else if(e.status === 'neu') (a ? gefragt : nie).push(e);
    });
  });
  const liste = [...mischen(nie), ...mischen(gefragt)], tage = Math.max(EINSTUFUNG_TAGE, Math.ceil(liste.length / EINSTUFUNG_PRO_TAG));
  liste.forEach((e, i) => {
    const inTagen = Math.floor(i * tage / liste.length); // in so vielen Tagen ist sie dran. Dafür die kürzeste Frist, die lang genug ist
    e.status = 'richtig5'; e.mehr = 0;
    while(fristTage(e) - TAGE_VORHER < inTagen && e.mehr < MEHR_MAX) e.mehr++;
    planen(e, d.frage); e.tag = heutigerTag(Math.max(0, fristTage(e) - TAGE_VORHER - inTagen));
  });
  d.stufenfrei = Math.max(d.stufenfrei, E.zahl); // auch eine Stufe, die sonst Pastéis kostet, ist als Anfang frei
  d.passed = E.zahl; d.einstufung = { zahl:E.zahl, weg:true };
  S.einstufung = null; S.mode = null; S.item = null;
  checkAufstieg(d); persist(); S.seite = seiteVon(d.level); S.view = 'home'; render(); scrollTo(0, 0);
}
function viewEinstufung(){
  return `${topbar()}
  <div class="card">
    <div><h2>${T('Einstufungstest', 'Placement test')}</h2><p class="muted">${T('Kannst du schon etwas Portugiesisch? Dann überspringe die Stufen, die zu leicht für dich sind.', 'Do you already know some Portuguese? Then skip the levels that are too easy for you.')}</p></div>
    <h3>${T('Das passiert im Test', 'What happens in the test')}</h3>
    <ul class="regelliste">
      <li>${T(`Du fängst bei Stufe 1 an und übersetzt in jeder Stufe höchstens ${EINSTUFUNG_FRAGEN} Wörter, mal ins Deutsche, mal ins Portugiesische. In Stufe 12 und 13 ergänzt du Verb-Endungen.`, `You start at level 1 and translate up to ${EINSTUFUNG_FRAGEN} words per level, some into English, some into Portuguese. In levels 12 and 13 you fill in verb endings.`)}</li>
      <li>${T(`Mit ${EINSTUFUNG_RICHTIG} richtigen Antworten kommst du eine Stufe weiter. Beim 2. Fehler in einer Stufe ist der Test zu Ende.`, `${EINSTUFUNG_RICHTIG} right answers take you to the next level. The 2nd mistake in a level ends the test.`)}</li>
      <li>${T('Hat ein Wort mehrere Übersetzungen, reicht eine davon. Die Akzente müssen stimmen.', 'If a word has several translations, one of them is enough. Accents must be right.')}</li>
      <li>${T(`Du kannst bis Stufe ${EINSTUFUNG_BIS + 1} kommen, das sind etwa ${EINSTUFUNG_BIS * EINSTUFUNG_RICHTIG} bis ${EINSTUFUNG_BIS * EINSTUFUNG_FRAGEN} Fragen. Mit „Beenden“ hörst du früher auf, geschaffte Stufen zählen trotzdem.`, `You can get up to level ${EINSTUFUNG_BIS + 1}, which takes about ${EINSTUFUNG_BIS * EINSTUFUNG_RICHTIG} to ${EINSTUFUNG_BIS * EINSTUFUNG_FRAGEN} questions. Use “Quit” to stop earlier, the levels you have finished still count.`)}</li>
    </ul>
    <h3>${T('Das passiert danach', 'What happens afterwards')}</h3>
    <ul class="regelliste">
      <li>${T('Du siehst dein Ergebnis und entscheidest, ob du dort oder doch bei Stufe 1 anfängst.', 'You see your result and decide whether to start there or at level 1 after all.')}</li>
      <li>${T(`Übersprungene Stufen werden silber. Pastéis gibt es dafür nicht, den Gold-Test kannst du nach ${GOLD_WARTEZEIT / 3600000} Stunden machen.`, `Skipped levels turn silver. You get no pastéis for them, and you can take their gold tests after ${GOLD_WARTEZEIT / 3600000} hours.`)}</li>
      <li>${T('Ihre Wörter kommen in den nächsten Tagen und Wochen nach und nach zur Kontrolle dran. Falsche daraus liegen gleich im Fehler-Speicher.', 'Their words come up bit by bit over the next days and weeks as a check. Any you got wrong go straight into your mistake list.')}</li>
    </ul>
    <div class="actions">
      <button class="btn" type="button" data-act="einstufunglos">${T('Test starten', 'Start the test')}</button>
      <button class="btn ghost" type="button" data-act="einstufungweg">${T('Beenden', 'Quit')}</button>
    </div>
    <p class="note">${T('Der Test ist freiwillig. Mit „Beenden“ fängst du bei Stufe 1 an. Unter „Konto“ findest du ihn wieder, bis du deinen ersten Silber-Test bestanden hast.', 'The test is optional. “Quit” takes you to level 1. You can find it again under “Account” until you pass your first silver test.')}</p>
  </div>`;
}
function viewEinstufungEnde(){
  const { zahl, antworten } = S.einstufung, n = Object.keys(antworten).length, gut = Object.values(antworten).filter(Boolean).length, fehler = STUFEN.slice(0, zahl).flatMap(st => st.vokabeln).filter(v => antworten[v.id] === false).length;
  const stand = T(`${gut} von ${n} Antworten waren richtig.`, `${gut} of ${n} answers were right.`), stufen = zahl === 1 ? T('Stufe 1', 'level 1') : T(`Stufe 1 bis ${zahl}`, `levels 1 to ${zahl}`);
  if(!zahl) return `${topbar()}
  <div class="card">
    <div><h2>${T('Du startest bei Stufe 1', 'You start at level 1')}</h2><p class="muted">${stand}</p></div>
    <div class="result ok">${T('Hier lernst du die Grundlagen von Anfang an. An deinem Lernstand hat sich nichts geändert.', 'Here you learn the basics from the beginning. Your progress has not changed.')}</div>
    <button class="btn" id="nextBtn" type="button" data-act="einstufungweg">${T('Zur Übersicht', 'To the overview')}</button>
  </div>`;
  return `${topbar()}
  <div class="card">
    <div><h2>${T(`Du kannst bei Stufe ${zahl + 1} anfangen`, `You can start at level ${zahl + 1}`)}</h2><p class="muted">${stand}</p></div>
    <div class="result ok">${T(`Du kannst ${stufen} überspringen.`, `You can skip ${stufen}.`)}<small>${T('Die Vokabeln daraus kommen in der nächsten Zeit nach und nach zur Kontrolle dran.', 'Their words will come up bit by bit over the next while as a check.')}${fehler ? ' ' + T(`${fehler === 1 ? 'Eine falsche Vokabel kommt' : `${fehler} falsche Vokabeln kommen`} in deinen Fehler-Speicher.`, `${fehler === 1 ? '1 wrong word goes' : `${fehler} wrong words go`} into your mistake list.`) : ''}</small></div>
    <div class="actions">
      <button class="btn" id="nextBtn" type="button" data-act="einstufungja">${T(`Bei Stufe ${zahl + 1} anfangen`, `Start at level ${zahl + 1}`)}</button>
      <button class="btn ghost" type="button" data-act="einstufungweg">${T('Lieber bei Stufe 1 anfangen', 'Start at level 1 instead')}</button>
    </div>
  </div>`;
}
/* Richtung der nächsten Frage zu einer Vokabel: 'de' = Deutsch → Portugiesisch, 'pt' = Portugiesisch → Deutsch, 'luecke' = Lückensatz.
   Was im laufenden Block noch fehlt (einmal aus dem Deutschen, ab 4-mal richtig ein Lückensatz), wird auf die übrigen Abfragen ausgelost.
   Ist nur noch eine übrig und fehlt beides, geht das Deutsche vor. */
const abfragen = e => e.ausPt + e.ausDe + e.ausLuecke;
const blockNr = e => Math.floor(abfragen(e) / RICHTUNG_BLOCK) + 1;
function waehleRichtung(id){
  const e = eintrag(data(), id);
  if(e.status === 'neu') return 'pt'; // zum ersten Mal
  const fehlt = [];
  if(!NUR_AUS_PT.has(id) && e.ausDe < blockNr(e)) fehlt.push('de');
  if(lueckeErlaubt(id) && e.lueckeBlock < blockNr(e)) fehlt.push('luecke');
  return fehlt[rnd(0, RICHTUNG_BLOCK - 1 - abfragen(e) % RICHTUNG_BLOCK)] || 'pt';
}
/* ---------- PAARE FINDEN ----------
   Kleine Abwechslung beim normalen Lernen: nach je PAARE_NACH Fragen kommt eine Runde mit PAARE_ZAHL Paaren (links Portugiesisch, rechts die Übersetzung).
   Erkennen ist leichter als Tippen, deshalb zählt die Runde nicht als Frage: Status, Abstände, Fehler-Speicher und Pastéis bleiben, wie sie sind. Nur die Lernzeit läuft weiter.
   Es kommen nur Wörter, die schon abgefragt wurden und in den nächsten PAARE_RUHE Fragen nicht dran sind, sonst würde die Runde die Lösung verraten.
   Zuerst kommen die, die noch nie zugeordnet wurden (paare im Vokabel-Ordner), so ist nach und nach jede gelernte Vokabel dabei. Danach am liebsten die, die gerade erst dran waren. Gibt es nicht genug davon, fällt die Runde aus. Nicht beim Fehlerüben und nicht in Tests, Verb-Endungen sind nicht dabei.
   S.paare = { links:[ids], rechts:[ids], fertig:Set mit ids, wahl:{ seite, id } oder null, fehler } */
const PAARE_NACH = 15, PAARE_ZAHL = 5, PAARE_RUHE = 3, PAARE_AUSWAHL = 12;
const vokabel = id => VOCAB.find(v => v.id === id);
/* Zwei Wörter dürfen nicht zusammen vorkommen, wenn eine Übersetzung zu beiden passt, z. B. „ser“ und „estar“ (beide „sein“) */
function verwechselbar(a, b){
  const de = v => uebersetzungen(v).flat().map(norm), pt = v => [v.pt, v.pt_f, v.w, ...(v.auchPt || [])].filter(Boolean).map(norm);
  return de(a).some(w => de(b).includes(w)) || pt(a).some(w => pt(b).includes(w));
}
function neuePaare(){
  const d = data(), inScope = new Set(scopeVocab().filter(v => !v.gruppe).map(v => v.id));
  const ruhig = eintraege(d).filter(e => inScope.has(e.id) && e.status !== 'neu' && !tagFaellig(e) && e.ab > d.frage + PAARE_RUHE).sort((a, b) => b.zuletzt - a.zuletzt);
  const wahl = [];
  const nie = ruhig.filter(e => !e.paare), schon = ruhig.filter(e => e.paare);
  [...mischen(nie), ...mischen(schon.slice(0, PAARE_AUSWAHL)), ...schon.slice(PAARE_AUSWAHL)].forEach(e => {
    const v = vokabel(e.id);
    if(wahl.length < PAARE_ZAHL && !wahl.some(x => verwechselbar(x, v))) wahl.push(v);
  });
  if(wahl.length < PAARE_ZAHL) return null;
  const ids = wahl.map(v => v.id);
  return { links:mischen(ids), rechts:mischen(ids), fertig:new Set(), wahl:null, fehler:0 };
}
/* Nach „Weiter“: alle PAARE_NACH Fragen erst eine Runde Paare, sonst direkt die nächste Frage. Zwei Fragen vom Verwechslungstraining trennt sie nicht, dann kommt sie danach */
function weiter(){
  S.answers = [];
  if(S.mode === 'learn' && !S.partner && [0, S.training ? 1 : 0].includes(data().frage % PAARE_NACH) && (S.paare = neuePaare())){ if(TON) TON.cancel(); render(); return; }
  pickNext();
}
const paarKnopf = (seite, id) => $app.querySelector(`.paar[data-seite="${seite}"][data-id="${id}"]`);
/* Ein Tipp auf ein Wort. Die Knöpfe werden einzeln umgefärbt statt neu gezeichnet, damit der Fokus bleibt. Man darf links oder rechts anfangen */
function tippePaar(knopf){
  const p = S.paare, seite = knopf.dataset.seite, id = Number(knopf.dataset.id);
  if(!p || p.fertig.has(id)) return;
  $app.querySelectorAll('.paar.bad').forEach(b => b.classList.remove('bad'));
  const melde = text => { document.getElementById('paarStand').textContent = text; };
  const alt = p.wahl, altKnopf = alt && paarKnopf(alt.seite, alt.id);
  if(altKnopf) altKnopf.setAttribute('aria-pressed', 'false');
  p.wahl = null;
  if(!alt || alt.seite === seite){ // erstes Wort, anderes Wort derselben Seite oder dasselbe noch einmal (hebt die Auswahl auf)
    if(!alt || alt.id !== id){ p.wahl = { seite, id }; knopf.setAttribute('aria-pressed', 'true'); }
    return;
  }
  if(alt.id !== id){
    p.fehler++;
    [knopf, altKnopf].forEach(b => { void b.offsetWidth; b.classList.add('bad'); }); // offsetWidth: das Wackeln beginnt auch beim zweiten Mal von vorn
    melde(T('Das passt nicht zusammen. Versuch es noch einmal.', 'These do not match. Try again.'));
    return;
  }
  p.fertig.add(id); eintrag(data(), id).paare++;
  if(p.fertig.size === p.links.length){ persist(); render(); return; }
  [knopf, altKnopf].forEach(b => { b.classList.add('ok'); b.setAttribute('aria-disabled', 'true'); });
  melde(paarStand(p));
}
const paarStand = p => T(`${p.fertig.size} von ${p.links.length} Paaren gefunden.`, `${p.fertig.size} of ${p.links.length} pairs found.`);
function viewPaare(){
  const p = S.paare, alle = p.fertig.size === p.links.length;
  const knopf = (seite, id) => { const v = vokabel(id), da = p.fertig.has(id); return `<button type="button" class="paar${da ? ' ok' : ''}" data-act="paar" data-seite="${seite}" data-id="${id}" aria-pressed="false"${da ? ' aria-disabled="true"' : ''}${seite === 'pt' ? ' lang="pt"' : ''}>${esc(seite === 'pt' ? anzeigePt(v) : anzeigeDe(v))}</button>`; };
  const spalte = (seite, ids, name) => `<div class="paarspalte" role="group" aria-label="${name}">${ids.map(id => knopf(seite, id)).join('')}</div>`;
  return `<div><p class="eyebrow">${T('Paare finden', 'Find the pairs')}</p><p class="muted">${T('Tippe auf ein portugiesisches Wort und dann auf seine Übersetzung.', 'Tap a Portuguese word and then its translation.')}</p></div>
    <div class="paare">${spalte('pt', p.links, T('Portugiesisch', 'Portuguese'))}${spalte('de', p.rechts, T('Deutsch', 'English'))}</div>
    ${alle ? `<div class="result ok">${T('Alle Paare gefunden!', 'All pairs found!')}<small>${p.fehler ? T(`${p.fehler}× danebengetippt.`, `${p.fehler} wrong ${p.fehler === 1 ? 'try' : 'tries'}.`) : T('Ohne einen Fehler.', 'Without a single mistake.')}</small></div>
    <button class="btn" id="nextBtn" data-act="paareweg">${T('Weiter', 'Next')}</button>` : `<p class="small muted" id="paarStand" role="status">${paarStand(p)}</p>
    <button class="btn ghost" data-act="paareweg">${T('Überspringen', 'Skip')}</button>`}
    <p class="note">${T('Nur zum Üben: Diese Runde zählt nicht als Frage.', 'Just for practice: this round does not count as a question.')}</p>`;
}
function pickNext(){
  S.paare = null;
  if(TON) TON.cancel(); // ein noch laufender Satz soll nicht in die nächste Frage hineinreden
  if(S.mode === 'test' && S.test.over){ S.view = 'testend'; render(); return; }
  if(S.mode === 'einstufung' && S.einstufung.over){ S.view = 'einstufungende'; render(); return; }
  S.training = S.mode === 'learn' ? S.partner : null; S.partner = null; S.verwechselt = null;
  S.item = S.training ? vokabel(S.training.id) : S.mode === 'test' ? nextTest() : S.mode === 'einstufung' ? vokabel(S.einstufung.reihe[0].id) : S.mode === 'learn' ? nextLearn() : nextWrong();
  if(S.item) S.richtung = S.mode === 'test' ? S.test.left[S.item.id][0] : S.mode === 'einstufung' ? S.einstufung.reihe[0].richtung : waehleRichtung(S.item.id);
  S.luecke = S.item && S.richtung === 'luecke' ? waehleLuecke(S.item) : null;
  if(S.item && S.item.gruppe){
    if(!S.luecke) S.richtung = 'pt'; // Endungen gibt es nur in dieser Richtung
    S.form = waehleForm(S.item, S.luecke && S.luecke.verb);
  }
  /* NEUE WÖRTER: Beim Lernen kommt vor der allerersten Abfrage eine Karte mit Übersetzung und Beispielsatz, danach sofort die Frage.
     Die Karte zählt nicht als Frage. Erst die Antwort ändert Status und Abstände, wer vorher beendet, sieht die Karte beim nächsten Mal wieder. */
  S.karte = !!S.item && S.mode === 'learn' && istNeu(data(), S.item.id);
  S.satz = S.karte && !S.item.gruppe ? waehleSatz(S.item) : null;
  S.checked = false; S.msg=''; S.hinweis=''; S.wahl=''; S.artikel=''; render();
}
/* ---------- VERWECHSLUNGEN ERKENNEN (Regeln bei baueVerwechselt) ----------
   Gibt die andere Vokabel zurück oder null. Nicht bei Verb-Endungen und Lückensätzen (dort rät man oft ein Wort, das auch in den Satz passen könnte),
   nicht bei Wörtern mit gleicher Übersetzung (ser und estar) und nicht, wenn beim eigenen Wort nur Akzente oder Umlautpunkte fehlen. */
function findeVerwechslung(v){
  if(v.gruppe || S.luecke) return null;
  const d = data(), ausPt = S.richtung !== 'de', bekannt = new Map(eintraege(d).filter(e => e.status !== 'neu').map(e => [e.id, e]));
  const trifft = (x, a, form = s => s) => ausPt ? uebersetzungen(x).flat().some(w => form(ohneE(w)) === form(ohneE(a))) : passtPt(x, norm(a), form);
  const andere = VOCAB.filter(x => x !== v && !x.gruppe && bekannt.has(x.id)), oft = x => (d.verwechselt[verwKey(v.id, x.id)] || { n:0 }).n;
  for(const a of S.answers.filter((a, i) => !S.flags[i] && norm(a))){
    const fast = trifft(v, a, ohneAkzent); // „avó“ statt „avô“ ist trotzdem ein anderes Wort
    if(fast && (ausPt || trifft(v, a))) continue;
    const suche = form => andere.filter(x => trifft(x, a, form) && !verwechselbar(x, v)), genau = suche(), treffer = genau.length || fast ? genau : suche(ohneAkzent);
    if(treffer.length) return treffer.reduce((p, x) => oft(x) > oft(p) || (oft(x) === oft(p) && bekannt.get(x.id).zuletzt > bekannt.get(p.id).zuletzt) ? x : p);
  }
  return null;
}
/* Nach dem Prüfen, vor applyResult: Verwechslung merken oder Fortschritt im Training zählen */
function pruefeVerwechslung(v){
  const d = data(), x = S.correct ? null : findeVerwechslung(v), t = S.training;
  S.verwechselt = null;
  if(x){
    const key = verwKey(v.id, x.id), p = d.verwechselt[key] || { n:0 };
    d.verwechselt[key] = { n:p.n + 1, gut:0 };
    S.verwechselt = { id:x.id, dran:p.n + 1 >= VERWECHSELT_AB };
  }else if(t && t.gut && S.flags.every(Boolean)){ // hier zählt nur das Wort, eine falsche Box daneben ist keine Verwechslung
    const p = d.verwechselt[verwKey(v.id, t.von)];
    p.gut++; t.stand = p.gut;
    if(p.gut >= VERWECHSELT_GUT) p.n = p.gut = 0;
  }
}
/* Nach applyResult: Ist die Vokabel in einem Paar im Training, kommt die andere als nächste Frage. Nicht direkt nach einer Verwechslung der beiden (die Lösung steht dann schon da)
   und nicht, wenn als Nächstes die garantierte neue Vokabel dran ist, dann beim nächsten Mal */
function planePartner(v){
  S.partner = null;
  const d = data(), scope = scopeVocab(), da = new Set(scope.map(x => x.id));
  if(S.mode !== 'learn' || S.training || (d.frage + 1 >= d.letzteNeu + NEU_BIS && scope.some(x => istNeu(d, x.id)))) return;
  const p = verwPaare(d).find(p => p.ids.includes(v.id) && p.ids.every(id => da.has(id) && !istNeu(d, id) && id !== (S.verwechselt || {}).id));
  if(p) S.partner = { id:p.ids.find(id => id !== v.id), von:v.id, gut:S.flags.every(Boolean) };
}
/* Kleine Zeile unter dem Ergebnis. Im Test nicht, sie würde die Lösung einer anderen Frage verraten */
function verwechseltText(){
  if(S.mode === 'test') return '';
  const t = S.training, x = S.verwechselt && vokabel(S.verwechselt.id);
  if(x){
    const pt = `<b lang="pt">${esc(anzeigePt(x))}</b>`, de = `<b>${esc(anzeigeDe(x))}</b>`, [a, b] = S.richtung === 'de' ? [pt, de] : [de, pt];
    return `<small>${T(`Verwechselt: ${a} heißt ${b}.`, `Mixed up: ${a} is ${b}.`)}${S.verwechselt.dran ? ' ' + T(`Die beiden kommen jetzt öfter direkt nacheinander, bis du sie ${VERWECHSELT_GUT}× auseinandergehalten hast.`, `These two will now often come one right after the other, until you have told them apart ${VERWECHSELT_GUT} times.`) : ''}</small>`;
  }
  if(!t || !t.stand) return '';
  return `<small>${t.stand >= VERWECHSELT_GUT ? T('Geschafft: Diese beiden Wörter verwechselst du nicht mehr.', 'Done: you no longer mix up these two words.') : T(`Auseinandergehalten: ${t.stand} von ${VERWECHSELT_GUT}.`, `Told apart: ${t.stand} of ${VERWECHSELT_GUT}.`)}</small>`;
}
/* Von der Karte zur Frage. Bei Endungen möglichst mit einem anderen Verb als auf der Karte, damit man die Regel anwendet und nicht abschreibt */
function karteFertig(){
  if(TON) TON.cancel();
  S.karte = false;
  if(S.item.gruppe) S.form = waehleForm(S.item);
  render();
}
/* Deutsch → Portugiesisch: Richtig ist die gesuchte Vokabel und jede andere, auf die alles Angezeigte auch zutrifft (z. B. „estar“ bei „sein“).
   Alle Akzente müssen stimmen, sonst ist die Antwort falsch. Lag es nur daran, sagt das der Hinweis. */
/* „rot“ hat zwei Felder: „vermelho“ und „encarnado“ (auchPt) müssen beide genannt werden, die Reihenfolge ist egal. Zweimal dasselbe Wort zählt nur einmal */
let letztesFeld = 'a0'; // Sonderzeichen kommen in das Feld, in dem man zuletzt war
document.addEventListener('focusin', e => { if(e.target.matches('#bars .bar')) letztesFeld = e.target.id; });
function evaluateBeidePt(v, answers){
  const wort = ([m, w]) => ({ pt:m, w }), offen = [wort([v.pt, v.w]), wort(v.auchPt)];
  return answers.map(a => {
    const n = norm(a), i = n ? offen.findIndex(x => passtPt(x, n)) : -1;
    if(i >= 0){ offen.splice(i, 1); return true; }
    const fast = n && offen.find(x => passtPt(x, n, ohneAkzent));
    if(fast) S.hinweis = T('Nur die Akzente stimmen nicht.', 'Only the accents are wrong.');
    return false;
  });
}
const auchMoeglich = v => [v, ...VOCAB.filter(x => x !== v && x.p === v.p && (!v.hoeflich || x.hoeflich) && (!zeigtG(v) || x.g === v.g || !x.g || !v.g) && woerter(v).every(w => woerter(x).includes(w)))];
function evaluatePt(answer){
  const v = VOCAB.find(x => x.id === S.item.id), n = norm(answer);
  if(!n) return false;
  const moeglich = auchMoeglich(v), treffer = moeglich.find(x => passtPt(x, n));
  if(!treffer){
    const fast = moeglich.find(x => passtPt(x, n, ohneAkzent));
    if(fast) S.hinweis = T('Nur die Akzente stimmen nicht.', 'Only the accents are wrong.');
    return false;
  }
  if(treffer !== v) S.hinweis = T(`Gesucht war „${anzeigePt(v)}“, „${anzeigePt(treffer)}“ passt hier aber auch.`, `We were looking for “${anzeigePt(v)}”, but “${anzeigePt(treffer)}” fits here too.`);
  return true;
}
/* Übersetzung vergleichen: „café“ zählt wie „cafe“, Umlaute bleiben Pflicht. Auf Englisch geht ein Verb auch ohne „to“, und das Apostroph der Handy-Tastatur zählt mit */
const ohneE = s => { const w = norm(s).replace(/é/g, 'e'); return T(w, w.replace(/[’‘`´]/g, "'").replace(/^to /, '')); };
function evaluate(answers){
  if(S.luecke) return answers.map(evaluateLuecke);
  if(S.item.gruppe) return answers.map(a => endungStimmt(a, S.item));
  if(S.richtung === 'de') return S.item.auchPt ? evaluateBeidePt(S.item, answers) : answers.map(evaluatePt);
  const targets = uebersetzungen(VOCAB.find(v => v.id === S.item.id)).map(l => l.map(ohneE));
  const used = new Set();
  return answers.map(a => {
    const n = ohneE(a);
    const idx = n ? targets.findIndex((t,i) => t.includes(n) && !used.has(i)) : -1;
    if(idx >= 0){ used.add(idx); return true; }
    return false;
  });
}
/* FALSCHE BUCHSTABEN MARKIEREN: Nach einer falschen Antwort stehen Getipptes und Lösung untereinander, die Unterschiede sind markiert.
   Das ist nur Anzeige, gewertet wird in evaluate. Bei einem ganz anderen Wort wird nichts markiert, sonst wäre fast alles bunt:
   MARKIEREN_BIS = so viel vom Wort darf höchstens abweichen. Ein falscher Akzent zählt dabei weniger als ein falscher Buchstabe. */
const MARKIEREN_BIS = 0.4, AKZENT_KOSTEN = 0.3;
/* Kleinster Unterschied zweier Wörter: { kosten, a, b }, in a und b stehen die Stellen der falschen, überzähligen oder fehlenden Buchstaben */
function unterschied(getippt, loesung, gleich){
  const A = [...getippt], B = [...loesung], k = A.map(() => []); k.push([]);
  const tausch = (x, y) => gleich(x) === gleich(y) ? 0 : ohneAkzent(gleich(x)) === ohneAkzent(gleich(y)) ? AKZENT_KOSTEN : 1;
  for(let i = 0; i <= A.length; i++) for(let j = 0; j <= B.length; j++)
    k[i][j] = !i ? j : !j ? i : Math.min(k[i-1][j-1] + tausch(A[i-1], B[j-1]), k[i-1][j] + 1, k[i][j-1] + 1);
  const a = new Set(), b = new Set();
  for(let i = A.length, j = B.length; i || j;){
    if(i && j && k[i][j] === k[i-1][j-1] + tausch(A[i-1], B[j-1])){ i--; j--; if(tausch(A[i], B[j])){ a.add(i); b.add(j); } }
    else if(i && k[i][j] === k[i-1][j] + 1) a.add(--i);
    else b.add(--j);
  }
  return { kosten:k[A.length][B.length], a, b };
}
/* Alle Lösungen der Frage: eine Liste pro gesuchtem Wort, darin jede Schreibweise, die zählt */
function loesungsFormen(v){
  const f = S.form, verb = f && [f.form, `${f.pron} ${f.form}`], formen = x => ptFormen(x).map(w => gross(w, x));
  if(S.luecke) return wahlWoerter(v, S.luecke) ? [] : [v.gruppe ? verb : [ptOf(v), ...(v.auchPt || []).slice(0, 1), ...(S.luecke.auch || [])]];
  if(v.gruppe) return [[endungVon(v), ...verb]];
  if(S.richtung === 'de') return v.auchPt ? [formen(v), paare(v.auchPt)] : [auchMoeglich(v).flatMap(formen)];
  return uebersetzungen(v).map(l => l.flatMap(w => { const x = deGross(w, v); return T([x], [x, x.replace(/^to /, '')]); }));
}
/* Zu jeder falschen Antwort die ähnlichste Lösung, die noch in keinem anderen Feld steht: [[Getipptes, Lösung, Unterschied], …] */
function vergleiche(v){
  const ausPt = S.richtung !== 'de' && !S.luecke && !v.gruppe;
  const gleich = z => { const k = z.toLowerCase(); return ausPt ? k.replace('é', 'e').replace(/[’‘`´]/, "'") : k; }; // wie in evaluate
  const sauber = a => { const t = a.normalize('NFC').trim().replace(/\s+/g, ' '); return v.gruppe ? t.replace(/^[-–…]\s*/, '') : v.w && S.richtung === 'de' ? t.replace(/\s*[,/]\s*/g, ' ') : t; };
  const offen = loesungsFormen(v), paar = [];
  const texte = (S.answers || []).map(sauber), passt = (t, l) => l.some(w => unterschied(t, w, gleich).kosten === 0);
  const falsch = texte.map((t, i) => ({ t, i })).filter(({ t, i }) => {
    if(!t || t.length > 80) return false;
    const da = offen.findIndex(l => passt(t, l)); if(da >= 0) offen.splice(da, 1);
    return !S.flags[i] && da < 0;
  }).filter(({ t }) => !loesungsFormen(v).some(l => passt(t, l))); // dasselbe Wort zweimal getippt: kein Schreibfehler
  for(;;){
    let beste = null;
    falsch.forEach(x => offen.forEach(l => l.forEach(w => {
      const u = unterschied(x.t, w, gleich);
      if(u.kosten <= MARKIEREN_BIS * Math.max(x.t.length, w.length) && (!beste || u.kosten < beste.u.kosten)) beste = { x, l, w, u };
    })));
    if(!beste) return paar.sort((p, q) => p[3] - q[3]);
    falsch.splice(falsch.indexOf(beste.x), 1); offen.splice(offen.indexOf(beste.l), 1);
    paar.push([beste.x.t, beste.w, beste.u, beste.x.i]);
  }
}
const markiert = (text, stellen) => [...text].map((z, i) => stellen.has(i) ? `<mark>${esc(z)}</mark>` : esc(z)).join('').replace(/<\/mark><mark>/g, '');
function vergleichFeld(v){
  const lang = S.richtung !== 'de' && !S.luecke && !v.gruppe ? SPRACHE : 'pt';
  return vergleiche(v).map(([getippt, loesung, u]) => `<dl class="vergleich"><dt>${T('Du', 'You')}</dt><dd lang="${lang}">${markiert(getippt, u.a)}</dd><dt>${T('Richtig', 'Correct')}</dt><dd lang="${lang}">${markiert(loesung, u.b)}</dd></dl>`).join('');
}
/* Auswahlbox bei Vokabeln mit "frage" (ser: Wer oder was?, estar: Wo oder wie?): Die Antwort zählt nur, wenn auch die Box stimmt. Eine vergessene Box ist ein Fehler.
   Bei Deutsch → Portugiesisch muss die Box zum eingetippten Verb passen, denn dort sind beide Verben richtig. */
const FRAGEN = [...new Set(VOCAB.map(v => v.frage).filter(Boolean))];
const wahlZiel = v => (v.frage && S.richtung === 'de' && VOCAB.find(x => x.frage && norm(ptOf(x)) === norm((S.answers||[])[0] || ''))) || v;
const wahlStimmt = v => !v.frage || !!S.luecke || // im Lückensatz gibt es keine Box
  S.wahl === wahlZiel(v).frage;
const FRAGEN_EN = { 'Wer oder was?':'Who or what?', 'Wo oder wie?':'Where or how?' };
const frageText = f => T(f, FRAGEN_EN[f] || f);
/* ---------- ARTIKEL ÜBEN ----------
   Von Deutsch nach Portugiesisch gehört bei jedem Nomen der Artikel dazu: „o“ oder „a“, bei Wörtern nur in der Mehrzahl (mz) „os“ oder „as“. Beim Lernen, beim Fehlerüben und in Tests.
   Ein falscher oder vergessener Artikel ist ein Fehler, wie bei der Auswahlbox. Er muss zum getippten Wort passen, falls mehrere Wörter richtig sind.
   Man tippt auf einen der Knöpfe links oder schreibt den Artikel mit ins Feld („o pente“). Sind beide verschieden, gilt der Knopf.
   Keine Knöpfe gibt es bei Pronomen, bei „adeus“ und bei eigenen Vokabeln, zu denen das Wörterbuch kein Geschlecht kennt.
   S.artikel = gewählter Artikel oder '' */
const hatArtikel = v => istNomen(v) && !!v.g;
const MEHRZAHL = new Set(VOCAB.filter(v => v.mz).map(v => v.pt));
const artikelWahl = v => MEHRZAHL.has(norm(v.pt).split(' ')[0]) ? ['os', 'as'] : ['o', 'a']; // auch „óculos de sol“ als eigene Vokabel
const artikelVon = v => artikelWahl(v)[v.g === 'f' ? 1 : 0];
const artikelFrage = v => hatArtikel(v) && S.richtung === 'de' && !S.luecke && !v.gruppe;
const artikelZiel = v => auchMoeglich(v).find(x => passtPt(x, norm((S.answers || [])[0] || ''))) || v;
function artikelStimmt(v){
  if(!artikelFrage(v)) return true;
  const z = artikelZiel(v);
  if(!hatArtikel(z)) return true;
  return S.artikel === artikelVon(z) || (!!z.beide && SPRACHE === 'en' && artikelWahl(z).includes(S.artikel)); // „dentist“ kann beides sein, „Zahnarzt“ nur „o“
}
/* Artikel, der mit ins Feld geschrieben wurde, abtrennen */
function trenneArtikel(v){
  const m = artikelFrage(v) && /^\s*(os?|as?)\s+(\S.*)$/i.exec(S.answers[0] || '');
  if(m && artikelWahl(v).includes(m[1].toLowerCase())){ S.answers[0] = m[2]; S.artikel = S.artikel || m[1].toLowerCase(); }
}
const mitArtikel = v => artikelFrage(v) && hatArtikel(v) ? `${artikelVon(v)} ${esc(anzeigePt(v))}` : '';
const artikelFeld = v => `<div class="artikel" role="group" aria-label="${T('Artikel', 'Article')}">${artikelWahl(v).map(a => `<button type="button" data-act="artikel" data-a="${a}" lang="pt" aria-pressed="${S.artikel === a}" ${S.checked ? 'disabled' : ''}${S.checked && S.artikel === a ? ` class="${artikelStimmt(v) ? 'ok' : 'bad'}"` : ''}>${a}</button>`).join('')}</div>`;
function waehleArtikel(a){
  S.artikel = a;
  $app.querySelectorAll('[data-act=artikel]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.a === a)));
  document.getElementById('a0').focus();
}
const mitFrage = (text, v) => v.frage ? `${text} (${esc(frageText(v.frage))})` : text;
function applyResult(correct){
  const d = data(), id = S.item.id;
  const e = eintrag(d, id), learn = S.mode === 'learn', warFehler = istFehler(e);
  if(e.status === 'neu') e.erst = heutigerTag();
  const zuFrueh = !!S.training && correct && e.ab > d.frage + 1 && !tagFaellig(e); // Verwechslungstraining vor dem eigenen Abstand: Status und Frist bleiben
  if(S.luecke && S.mode !== 'test') e.lueckeBlock = blockNr(e);
  if(S.mode !== 'test') e[S.luecke ? 'ausLuecke' : S.richtung === 'de' ? 'ausDe' : 'ausPt']++;
  if(learn){
    d.frage++; // nur beim normalen Lernen läuft der Fragen-Zähler weiter
    if(e.status === 'neu') d.letzteNeu = d.frage;
    /* Wird nur eine frühere Stufe geübt, bleiben die Abstände der übrigen Vokabeln stehen */
    const inScope = new Set(scopeVocab().map(v => v.id));
    eintraege(d).forEach(x => { if(x.status !== 'neu' && !inScope.has(x.id)){ x.zuletzt++; x.ab++; x.bis++; } });
    if(S.level !== null && S.level < d.level) d.letzteNeu++;
  }
  pruefeRekorde(d); // der Tag davor, falls gerade ein neuer beginnt
  d.heute = { ...heuteStand(d) };
  if(!zuFrueh) e.verlauf = (e.verlauf + (correct ? 'r' : 'f')).slice(-VERLAUF_MAX);
  if(correct){
    d.heute.richtig++; pruefeLerntag(d);
    d.right++; e.richtig++;
    if(!zuFrueh){ if(e.status === 'richtig5') e.mehr = Math.min(MEHR_MAX, e.mehr + 1); e.status = NACH_RICHTIG[e.status]; }
    if(warFehler && !zuFrueh) S.msg = istFehler(e) ? T('Noch 1× in Folge richtig, dann ist sie aus dem Fehler-Speicher.', 'Get it right 1 more time in a row and it leaves the mistake list.') : T(`Geschafft: Die ${nomenVon(S.item)} ist aus dem Fehler-Speicher entfernt.`, `Done: the ${nomenVon(S.item)} has been removed from the mistake list.`);
  }else{
    d.heute.falsch++; d.miss++; e.falsch++; e.status = 'falsch'; e.mehr = 0;
    S.msg = T(`Sie liegt im Fehler-Speicher. Du brauchst ${NEEDED}× in Folge richtig.`, `It is in the mistake list. You need to get it right ${NEEDED}× in a row.`);
  }
  d.antworten[d.heute.tag] = { richtig:d.heute.richtig, falsch:d.heute.falsch };
  if(zuFrueh){ e.ab = Math.max(e.ab, d.frage + VERWECHSELT_PAUSE); e.bis = Math.max(e.bis, e.ab); }
  else{ planen(e, d.frage); e.tag = heutigerTag(); }
  S.neuePasteis = zaehlePasteis(d, correct);
  if(S.mode === 'test') applyTest(correct);
  S.lastId = id; checkAufstieg(d); persist();
}

/* ---------- FELD FÜR DIE ESELSBRÜCKE (unter dem Ergebnis, auch in Tests) ----------
   Gibt es schon eine, steht sie nach jeder Antwort da, egal ob richtig oder falsch, mit „Ändern“ und „Löschen“. Vor dem Prüfen nie, sie könnte die Lösung verraten.
   Gibt es noch keine, kommt das Eingabefeld nur nach einem Fehler, und nur wenn die Vokabel davor schon ESEL_NACH-mal falsch war.
   S.esel: neu = Eingabefeld ohne vorhandene Eselsbrücke zeigen, offen = vorhandene wird gerade geändert, geloescht = eben gelöschter Text für „Rückgängig“ */
const eselText = () => data().eselsbruecken[S.item.id] || '';
function eselFeld(){
  const text = eselText(), { neu, offen, geloescht } = S.esel, v = S.item;
  if(!text && !neu) return '';
  const wort = v.gruppe ? `-${esc(endungVon(v))}` : esc(gross(ptBeide(v), v)), knopf = (act, name, art = 'ghost') => `<button class="btn ${art} small" type="button" data-act="${act}">${name}</button>`;
  if(text && !offen) return `<div class="esel" id="esel"><p class="eyebrow">${T('Deine Eselsbrücke', 'Your memory aid')}</p><p class="eseltext">${esc(text)}</p><div class="eselknoepfe">${knopf('eselauf', T('Ändern', 'Change'))}${knopf('eselweg', T('Löschen', 'Delete'))}</div></div>`;
  return `<div class="esel" id="esel"><label for="eselInput">${text ? T('Eselsbrücke ändern', 'Change memory aid') : T(`Eselsbrücke zu „<span lang="pt">${wort}</span>“`, `Memory aid for “<span lang="pt">${wort}</span>”`)}</label>
    <div class="eselzeile"><input class="bar" id="eselInput" type="text" maxlength="${ESEL_MAX}" autocomplete="off" enterkeyhint="done" placeholder="${T('Was hilft dir beim Merken?', 'What helps you remember?')}" value="${esc(text)}">${knopf('eselok', T('Speichern', 'Save'), '')}</div>
    ${text ? `<div class="eselknoepfe">${knopf('eselzu', T('Abbrechen', 'Cancel'))}</div>` : geloescht ? `<div class="eselknoepfe"><span class="small muted" role="status">${T('Gelöscht.', 'Deleted.')}</span>${knopf('eselzurueck', T('Rückgängig', 'Undo'))}</div>` : ''}</div>`;
}
/* Nur dieses Feld neu zeichnen, der Rest der Seite bleibt stehen */
function erneuereEsel(fokus){
  document.getElementById('esel').outerHTML = eselFeld();
  const f = document.querySelector(fokus); f.focus(); if(f.id === 'eselInput') f.setSelectionRange(f.value.length, f.value.length);
}
function setzeEsel(text){ data().eselsbruecken[S.item.id] = text.replace(/\s+/g, ' ').trim().slice(0, ESEL_MAX); persist(); }
function loescheEsel(){ const alt = eselText(); setzeEsel(''); S.esel = { neu:true, offen:false, geloescht:alt }; erneuereEsel('[data-act=eselzurueck]'); }
/* „Speichern“ oder Enter. Ein leeres Feld löscht eine vorhandene Eselsbrücke */
function speichereEsel(){
  const text = document.getElementById('eselInput').value;
  if(!text.trim()){ if(eselText()) loescheEsel(); else document.getElementById('eselInput').focus(); return; }
  setzeEsel(text); S.esel = { neu:true, offen:false, geloescht:'' }; erneuereEsel('#nextBtn');
}
/* Wer etwas getippt hat und gleich weitergeht, verliert es nicht */
function rettEsel(){ const f = document.getElementById('eselInput'); if(f && f.value.trim() && f.value !== eselText()) setzeEsel(f.value); }

/* ---------- Ansichten ---------- */
const marke = () => '<div class="brand"><img src="symbole/logo-klein.svg" alt="" width="36" height="36">VerbaGo</div>';
function topbar(){
  return `<div class="topbar">${marke()}
    <div class="who"><span class="muted small" title="${esc(S.profile.name)}">${esc(S.profile.name)}</span>
    <button class="btn ghost small" data-act="account">${T('Konto', 'Account')}</button>
    <button class="btn ghost small" data-act="logout">${T('Abmelden', 'Log out')}</button></div></div>`;
}

/* Auswahl Deutsch oder Englisch, beim Registrieren und unter „Konto“ */
function sprachFeld(){
  return `<div class="field"><h3>${T('Sprache', 'Language')}</h3><div class="tabs" role="tablist" aria-label="${T('Sprache', 'Language')}">${[['de', 'Deutsch', 'German'], ['en', 'Englisch', 'English']].map(([s, de, en]) => `<button class="tab" role="tab" type="button" data-act="sprache" data-sprache="${s}" aria-selected="${SPRACHE === s}">${T(de, en)}</button>`).join('')}</div></div>`;
}
function sexField(id, val){
  return `<div class="field"><label for="${id}">${T('Ich bin', 'I am')}</label><select class="bar" id="${id}" name="sex"><option value="m" ${val==='m'?'selected':''}>${T('männlich', 'male')}</option><option value="f" ${val==='f'?'selected':''}>${T('weiblich', 'female')}</option></select></div>`;
}
function viewAuth(){
  const reg = S.tab === 'register';
  return `<div class="topbar">${marke()}</div>
  <div class="card">
    <img class="logogross" src="symbole/logo.svg" alt="" width="150" height="150">
    <div><h1>${T('Português lernen', 'Learn Portuguese')}</h1><p class="muted">${T('Melde dich an, damit dein Fortschritt und deine Fehler gespeichert bleiben.', 'Log in so that your progress and your mistakes stay saved.')}</p></div>
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" aria-selected="${!reg}" data-act="tab" data-tab="login">${T('Anmelden', 'Log in')}</button>
      <button class="tab" role="tab" aria-selected="${reg}" data-act="tab" data-tab="register">${T('Registrieren', 'Sign up')}</button>
    </div>
    <form id="authForm" class="bars" autocomplete="on" novalidate>
      ${reg ? sprachFeld() : ''}
      ${reg ? `<div class="field"><label for="n">Name</label><input class="bar" id="n" name="name" autocomplete="nickname" placeholder="${T('So soll dich die Seite nennen', 'What the page should call you')}"></div>` : ''}
      <div class="field"><label for="e">${T('E-Mail-Adresse', 'Email address')}</label><input class="bar" id="e" name="email" type="text" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"></div>
      ${reg ? sexField('sex', 'm') : ''}
      ${pwField('p', 'password', reg ? 'new-password' : 'current-password', T('Passwort', 'Password'))}
      ${reg ? pwField('p2', 'password2', 'new-password', T('Passwort wiederholen', 'Repeat password')) : ''}
      <div class="err" id="authErr" role="alert">${esc(S.err)}</div>
      <button class="btn" type="submit" ${S.busy?'disabled':''}>${reg ? T('Konto erstellen', 'Create account') : T('Anmelden', 'Log in')}</button>
      ${reg ? '' : `<button class="linkbtn" type="button" data-act="forgot">${T('Passwort vergessen?', 'Forgot your password?')}</button>`}
    </form>
    <p class="note">${USE_FB ? T('Dein Konto und dein Fortschritt werden online gespeichert und gelten auf jedem Gerät.', 'Your account and your progress are saved online and work on every device.') : T('Testmodus: Konten gelten nur in diesem Browser, und es werden keine E-Mails verschickt.', 'Test mode: accounts only work in this browser, and no emails are sent.')}</p>
  </div>`;
}

function viewForgot(){
  return `<div class="topbar">${marke()}</div>
  <div class="card">
    <div><h2>${T('Passwort vergessen', 'Forgot your password')}</h2><p class="muted">${T('Gib die E-Mail-Adresse deines Kontos ein. Wir schicken dir eine Mail, mit der du ein neues Passwort festlegst.', 'Enter the email address of your account. We will send you an email that lets you set a new password.')}</p></div>
    <form id="forgotForm" class="bars" novalidate>
      <div class="field"><label for="fe">${T('E-Mail-Adresse', 'Email address')}</label><input class="bar" id="fe" name="email" type="text" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"></div>
      <div class="err" id="forgotErr" role="alert">${esc(S.err)}</div>
      ${S.info ? `<div class="info" role="status">${esc(S.info)}</div>` : ''}
      <button class="btn" type="submit" ${S.busy?'disabled':''}>${T('Mail senden', 'Send email')}</button>
      <button class="btn ghost" type="button" data-act="backlogin">${T('Zurück zur Anmeldung', 'Back to login')}</button>
    </form>
  </div>`;
}

/* Zustand einer Stufe: gesperrt (noch leer oder noch nicht erreicht), aktuell (erreichte Stufe, blau), silber (Test bestanden), gold (Gold-Test bestanden) */
/* Ring aus 15 Teilen: nur die gefüllten Teile werden gezeichnet (blau), leere sind unsichtbar (weiß wie der Hintergrund).
   Die Teile füllen sich am Stück auf, beginnend oben, gegen den Uhrzeigersinn. Jede neue richtige Vokabel kommt ans Ende der Füllung,
   egal wo sie in der Vokabeldatei steht. Soll es im Uhrzeigersinn gehen, hier RING_RICHTUNG auf 1 setzen. */
const RING_RICHTUNG = -1; // -1 = gegen den Uhrzeigersinn, 1 = im Uhrzeigersinn
function ringSvg(filled){
  const cx = 50, cy = 50, ro = 45.5, ri = 36.5, gap = 1.5, step = 360 / SEGMENTE, dir = RING_RICHTUNG;
  const P = (r, a) => [(cx + r*Math.cos(a)).toFixed(2), (cy + r*Math.sin(a)).toFixed(2)];
  const sweepOuter = dir > 0 ? 1 : 0, sweepInner = dir > 0 ? 0 : 1;
  let out = `<circle class="under" cx="50" cy="50" r="${ro+0.4}"/>`;
  for(let k = 0; k < Math.min(filled, SEGMENTE); k++){
    const s = (-90 + dir*(k*step + gap/2)) * Math.PI/180, e = (-90 + dir*((k+1)*step - gap/2)) * Math.PI/180;
    const [x0,y0] = P(ro,s), [x1,y1] = P(ro,e), [x2,y2] = P(ri,e), [x3,y3] = P(ri,s);
    out += `<path class="seg" d="M${x0} ${y0}A${ro} ${ro} 0 0 ${sweepOuter} ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 0 ${sweepInner} ${x3} ${y3}Z"/>`;
  }
  return `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
}
function pathNode(i, d){
  const st = STUFEN[i], n = i + 1;
  const rightN = knownIn(st, d);
  const empty = !st.vokabeln.length, silver = i < d.passed && !empty, fade = silver && S.fade === i, gold = silver && !!d.gold[i], kaufbar = wartetAufKauf(d) && i === d.passed;
  const state = gold ? 'gold' + (fade ? ' vergoldet' : '') : silver ? 'silber' + (fade ? ' verblasst' : '') : empty || i > d.level ? 'gesperrt' : 'aktuell';
  const label = gold ? 'Gold' : silver ? i < d.einstufung.zahl ? T('Silber, übersprungen', 'Silver, skipped') : T('Silber, Test bestanden', 'Silver, test passed') : empty ? T('noch leer', 'still empty') : kaufbar ? T(`für ${pastelText(preisVon(stufenWare(i)))} freischalten`, `unlock for ${pastelText(preisVon(stufenWare(i)))}`) : i > d.level ? T('noch nicht erreicht', 'not reached yet') : T(`${rightN} von ${SEGMENTE} richtig, einzeln übbar ab Silber`, `${rightN} of ${SEGMENTE} right, can be practised separately from silver on`);
  if(st.eigene && !silver){ // hier trägt man selbst ein, auch schon bevor die Stufe erreicht ist
    const text = `${esc(stufenName(st))}: ${T(`eigene Vokabeln, ${st.vokabeln.length} von ${EIGEN_ZAHL} eingetragen`, `your own words, ${st.vokabeln.length} of ${EIGEN_ZAHL} added`)}`;
    return `<button class="node ${i === d.level ? 'aktuell' : 'gesperrt'} eigen" type="button" data-act="eigene" data-level="${i}" title="${text}" aria-label="${text}">${ringSvg(rightN)}<span class="core">${n}</span><i class="plus" aria-hidden="true">+</i></button>`;
  }
  return `<button class="node ${state}" type="button" ${kaufbar ? 'data-act="pasteis"' : !silver ? 'disabled' : /* nur silberne und goldene Stufen sind anklickbar */ `data-act="learnlevel" data-level="${i}"`} title="${esc(stufenName(st))}: ${label}" aria-label="${esc(stufenName(st))}: ${label}">${ringSvg(silver ? (fade && !gold ? SEGMENTE : 0) : rightN)}<span class="core">${n}</span></button>`;
}
/* ---------- Bildchen aus Portugal um die Stufen ----------
   Jedes Bildchen ist ein Umriss auf einer Fläche von 48 × 48. Klasse l = nur Linie, p = ausgefüllter Punkt. */
const BILDCHEN = {
  nata:'<path d="M6.6 22.4c.6 3.2 2 5.2 2.6 8.2.6 3.4 2 6.6 5.6 8.4 5.4 2.6 13 2.6 18.4 0 3.6-1.8 5-5 5.6-8.4.6-3 2-5 2.6-8.2Z"/><path class="l" d="M11 30.5c3.6 2.4 8 3.4 12.6 3.4M37 31.5c-2 1.3-4.4 2.1-6.8 2.5"/><path d="M2 18.4C2.4 12 11.6 7.4 22.6 7c1 0 1.4.4 2.4.4 8.6 0 16 2.8 19 6.6 1.6 2 2.6 4 1.8 6.6-.6 2-2.4 2.6-3.4 4-3.4 3.6-10 5.4-17.4 5.4-1.6 0-2.2-.6-3.8-.8-8.4-.6-15.2-3.4-17.8-7.4C2.4 20.4 2 19.6 2 18.4Z"/><ellipse class="l" cx="24" cy="18" rx="16.5" ry="7.6"/><ellipse class="p" cx="16" cy="17.5" rx="2.9" ry="1.6"/><ellipse class="p" cx="27" cy="14.2" rx="2.8" ry="1.3"/><ellipse class="p" cx="32" cy="19.5" rx="2.7" ry="1.5"/><ellipse class="p" cx="22.5" cy="21.8" rx="2.2" ry="1.2"/>',
  bola:'<path d="M5 26C5 14 13 8 24 8s19 6 19 18c0 9-8 14-19 14S5 35 5 26Z"/><path d="M5.5 23c4 3 6-1 10 2s6 0 9 2 6-2 9 0 6-1 9-4c1 5-1 8-4 8s-4 3-8 2-6 2-9 1-6 1-9-2-7-2-7-9Z"/><circle class="p" cx="17" cy="16" r="1.2"/><circle class="p" cx="24" cy="13" r="1.2"/><circle class="p" cx="31" cy="16.5" r="1.2"/><circle class="p" cx="24" cy="19.5" r="1.2"/>',
  bica:'<path class="l" d="M33 20h3.5a5 5 0 0 1 0 10H32"/><path d="M9 17h25v8c0 8-5 12-12.5 12S9 33 9 25Z"/><path d="M4 39h35c-2 4-6 5-10 5H14c-4 0-8-1-10-5Z"/><path class="l" d="M17 12c-3-3 2-5 0-8M26 12c-3-3 2-5 0-8"/>',
  galao:'<path class="l" d="M29 10l5-8"/><path d="M13 9h22l-3 30H16Z"/><path class="l" d="M13.8 17c3 2 5-1 8 .5s5-1 7 0 4 .5 5.3-.5"/><path d="M8 39h32c-1 3-4 5-7 5H15c-3 0-6-2-7-5Z"/>',
  porto:'<path d="M15 5h18c3 11 0 20-9 20S12 16 15 5Z"/><path class="l" d="M13.8 13c4-2 6 2 10 0s6 1 10.4 0M24 25v15"/><path d="M14 43c2-4 18-4 20 0Z"/>',
  garrafa:'<path d="M20 3h8v12c0 4 6 5 6 11v16a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V26c0-6 6-7 6-11Z"/><path class="l" d="M20 9h8M14 27h20M14 39h20"/><circle class="p" cx="22" cy="31.5" r="1.5"/><circle class="p" cx="26" cy="31.5" r="1.5"/><circle class="p" cx="24" cy="35" r="1.5"/>',
  ginja:'<path class="l" d="M23 24c0-9 3-15 10-19M30 26c1-8 2-14 3-21"/><path d="M11 18h26l-4 23a3 3 0 0 1-3 2.5H18a3 3 0 0 1-3-2.5Z"/><path class="l" d="M12.5 25h23"/><circle cx="20.5" cy="33" r="4.5"/><circle cx="28.5" cy="35" r="4"/>',
  boloRei:'<path d="M24 5c5-2 8 1 10 3 4 0 7 4 7 8 3 3 3 8 1 11 0 5-3 8-7 9-2 4-7 6-11 5-4 1-9-1-11-5-4-1-7-4-7-9-2-3-2-8 1-11 0-4 3-8 7-8 2-2 5-5 10-3Z"/><circle cx="24" cy="23" r="6.5"/><circle cx="13" cy="17" r="2.3"/><path class="l" d="M22 11l4 1M34 15l2 4M35 27l-3 4M20 35l5 1M10 26l3 4"/><circle cx="30" cy="12.5" r="1.8"/><circle cx="29" cy="34.5" r="1.8"/>',
  travesseiro:'<path d="M7 17c10-5 24-5 34 0 4 5 4 11 0 16-10 4-24 4-34 0-4-5-4-11 0-16Z"/><path class="l" d="M12 15c-3 6-3 14 0 20M36 15c3 6 3 14 0 20M18 21l5 8M25 20l5 8"/><circle class="p" cx="19" cy="29" r="1.1"/><circle class="p" cx="30" cy="21" r="1.1"/>',
  sardinha:'<path d="M3 24c7-10 22-12 33-3l9-7c-2 7-2 13 0 20l-9-7C25 36 10 34 3 24Z"/><path class="l" d="M14 17.5c3 4 3 9 0 13M21 20c2 2.5 2 5.5 0 8M27 20.5c1.5 2 1.5 5 0 7"/><circle class="p" cx="9.5" cy="22.5" r="1.6"/>',
  galo:'<path d="M14 11c-3-4 1-6 3-3 0-5 5-5 5-1 4-1 4 3 1 5Z"/><path d="M13 14l-6 2.5 6 2.5Z"/><path class="l" d="M22 35v8M28 35v8M15 44h19"/><path d="M13 15c0-6 10-7 11 0 1 5 3 7 7 6 0-8 4-14 11-14-2 3-1 4-2 6 3 0 4 1 4 3-2 0-2 1-2 3-1 11-8 18-17 18-8 0-14-6-13-13 0-3 1-5 1-9Z"/><path d="M23 32c-5-3-5-7-2.5-7.5 1.5 0 2.5 1.5 2.5 1.5s1-1.5 2.5-1.5C28 25 28 29 23 32Z"/><circle class="p" cx="17.5" cy="14.5" r="1.4"/>',
  azulejo:'<rect x="6" y="6" width="36" height="36" rx="2"/><path class="l" d="M6 15a9 9 0 0 0 9-9M33 6a9 9 0 0 0 9 9M42 33a9 9 0 0 0-9 9M15 42a9 9 0 0 0-9-9M24 24c-5-4-5-8 0-12 5 4 5 8 0 12ZM24 24c4-5 8-5 12 0-4 5-8 5-12 0ZM24 24c5 4 5 8 0 12-5-4-5-8 0-12ZM24 24c-4 5-8 5-12 0 4-5 8-5 12 0Z"/>',
  electrico:'<path class="l" d="M24 10l8-7M17 3h20"/><circle cx="15" cy="39" r="4"/><circle cx="33" cy="39" r="4"/><path d="M8 10h32l3 5v20a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V15Z"/><path class="l" d="M5 15h38M5 28h38"/><path class="l" d="M10 19h7v6h-7ZM20.5 19h7v6h-7ZM31 19h7v6h-7Z"/><circle class="p" cx="10" cy="33" r="1.6"/><circle class="p" cx="38" cy="33" r="1.6"/>',
  guitarra:'<path d="M24 17c-9 2-14 8-14 15 0 8 6 13 14 13s14-5 14-13c0-7-5-13-14-15Z"/><path d="M22 7h4v18h-4Z"/><path d="M17 5c3-4 11-4 14 0l-4 4h-6Z"/><circle cx="24" cy="29" r="4.5"/><path class="l" d="M18 38h12"/>',
  azeitona:'<path class="l" d="M6 8c12 1 24 5 36 15"/><path d="M20 10c2-6 8-8 14-6-1 6-7 9-14 6ZM31 15c4-5 9-5 14-1-3 5-9 5-14 1Z"/><path class="l" d="M15 10v8M28 14v9"/><ellipse cx="14" cy="26" rx="6.5" ry="8.5"/><ellipse cx="28" cy="32" rx="6.5" ry="8.5"/><circle class="p" cx="14" cy="31" r="1.5"/><circle class="p" cx="28" cy="37" r="1.5"/>',
  coracao:'<path d="M24 14c-2-6 1-10 6-11-1 3 1 4 3 4-1 4-5 6-9 7Z"/><path d="M24 44C10 35 5 28 5 21c0-6 4-9 9-9s8 3 10 6c2-3 5-6 10-6s9 3 9 9c0 7-5 14-19 23Z"/><path class="l" d="M24 37c-8-6-12-10-12-15 0-5 7-5 7 0 0 3-4 3-4 0M24 37c8-6 12-10 12-15 0-5-7-5-7 0 0 3 4 3 4 0M24 24v6"/>'
};
/* Kurze Info zu jedem Bildchen: [Name, ein bis zwei kurze Sätze] */
const BILDINFO = {
  nata:['Pastel de Nata','Puddingtörtchen nach einem Klosterrezept. In Belém seit 1837 verkauft.'],
  bola:['Bola de Berlim','Berliner mit Eiercreme. Kam im Zweiten Weltkrieg mit einer jüdischen Familie aus Deutschland.'],
  bica:['Bica','So heißt der Espresso in Lissabon. Das Wort bedeutet auch „Quelle“.'],
  galao:['Galão','Milchkaffee im hohen Glas: ein Viertel Espresso, drei Viertel geschäumte Milch.'],
  porto:['Portwein','Branntwein stoppt die Gärung. Deshalb bleibt der Wein süß.'],
  garrafa:['Portwein','Benannt nach der Stadt Porto. Das Anbaugebiet am Douro ist seit 1756 festgelegt.'],
  ginja:['Ginjinha','Likör aus Sauerkirschen. In Lissabon seit 1840 ausgeschenkt, oft mit Kirsche im Glas.'],
  boloRei:['Bolo Rei','„Königskuchen“ zur Weihnachtszeit. Das Rezept kam im 19. Jahrhundert aus Frankreich.'],
  travesseiro:['Travesseiro','„Kissen“ aus Blätterteig mit Mandeln und Ei. Entstand im Zweiten Weltkrieg in Sintra.'],
  sardinha:['Sardinha','Gegrillte Sardinen gehören in Lissabon zum Fest des heiligen Antonius am 12. und 13. Juni.'],
  galo:['Galo de Barcelos','Der Legende nach krähte ein gebratener Hahn und rettete so einen Unschuldigen.'],
  azulejo:['Azulejo','Bemalte Fliese. König Manuel I. brachte die Technik nach 1503 aus Sevilla mit.'],
  electrico:['Elétrico','Lissabons Straßenbahn fährt seit 1901 elektrisch. Berühmt ist die Linie 28.'],
  guitarra:['Guitarra portuguesa','Zwölf Saiten. Seit dem 19. Jahrhundert begleitet sie den Fado.'],
  azeitona:['Azeitonas','Oliven haben im Alentejo Tradition: Schon die Römer schätzten das Öl von dort.'],
  coracao:['Coração de Viana','Herz aus feinem Golddraht, seit dem 18. Jahrhundert. Erst religiös, heute ein Zeichen der Liebe.']
};
const BILDINFO_EN = {
  nata:['Pastel de Nata','Custard tart from a monastery recipe. Sold in Belém since 1837.'],
  bola:['Bola de Berlim','Doughnut with egg cream. Came from Germany with a Jewish family during the Second World War.'],
  bica:['Bica','This is what an espresso is called in Lisbon. The word also means “spring”.'],
  galao:['Galão','Milky coffee in a tall glass: one quarter espresso, three quarters foamed milk.'],
  porto:['Port wine','Brandy stops the fermentation. That is why the wine stays sweet.'],
  garrafa:['Port wine','Named after the city of Porto. The growing region on the Douro has been defined since 1756.'],
  ginja:['Ginjinha','Sour cherry liqueur. Served in Lisbon since 1840, often with a cherry in the glass.'],
  boloRei:['Bolo Rei','“King cake” for the Christmas season. The recipe came from France in the 19th century.'],
  travesseiro:['Travesseiro','Puff pastry “pillow” with almonds and egg. Created in Sintra during the Second World War.'],
  sardinha:['Sardinha','In Lisbon, grilled sardines are part of the feast of Saint Anthony on 12 and 13 June.'],
  galo:['Galo de Barcelos','According to legend, a roasted rooster crowed and so saved an innocent man.'],
  azulejo:['Azulejo','Painted tile. King Manuel I brought the technique from Seville after 1503.'],
  electrico:['Elétrico','Lisbon’s trams have run on electricity since 1901. Line 28 is the famous one.'],
  guitarra:['Guitarra portuguesa','Twelve strings. It has accompanied fado since the 19th century.'],
  azeitona:['Azeitonas','Olives have a long tradition in the Alentejo: even the Romans valued the oil from there.'],
  coracao:['Coração de Viana','Heart made of fine gold wire, since the 18th century. First religious, today a symbol of love.']
};
/* Plätze der Bildchen: [Name, Seite, Höhe, Versatz, Drehung, Größe]
   Seite l/r = linke/rechte Reihe: Höhe 0 = Mitte der obersten Stufe, 3 = Mitte der untersten, Versatz neben die Pfadlinie: 0 = auf der Linie, 1 = ganz außen (--va), -1 = ganz innen an der Karte (--vi).
   Seite u = untere Reihe: Höhe 0/1/2 = vor, zwischen und nach den beiden Stufen, Versatz ebenso (plus = nach unten). "aussen" = nur auf breiten Bildschirmen */
const BILDCHEN_PLAETZE = [
  ['nata','l',.36,.9,-10], ['bica','l',.65,-.8,8],
  ['galo','l',1.35,-.9,-4,1.05], ['bola','l',1.62,.55,10],
  ['porto','l',2.36,.3,-10], ['azulejo','l',2.66,-1,9,.9],
  ['travesseiro','u',0,-.6,-8], ['electrico','u',1,.35,0], ['ginja','u',2,-.45,8],
  ['garrafa','r',.35,-.95,10,1.05], ['boloRei','r',.62,.7,0],
  ['sardinha','r',1.38,.95,-14,1.05], ['galao','r',1.65,-.6,8],
  ['coracao','r',2.34,-.9,-6], ['azeitona','r',2.63,.8,6],
  ['guitarra','l',.12,2.9,-24,1.25,'aussen'], ['sardinha','l',.95,2.6,12,1.1,'aussen'], ['boloRei','l',1.85,3,0,1.1,'aussen'], ['garrafa','l',2.75,2.6,-14,1.2,'aussen'],
  ['bica','r',.15,2.7,10,1.15,'aussen'], ['nata','r',1.05,2.9,-8,1.2,'aussen'], ['porto','r',1.9,2.6,12,1.15,'aussen'], ['galo','r',2.75,2.9,0,1.25,'aussen']
];
const DEKO = `<div class="deko" aria-hidden="true">${BILDCHEN_PLAETZE.map(([name, seite, h, v, dreh, gr = 1, kl = '']) => {
  const rand = `var(--n)/2 - var(${v < 0 ? '--vi' : '--va'})*${v}`; // Abstand vom äußeren Rand des Pfads
  const x = seite === 'l' ? `calc(${rand})` : seite === 'r' ? `calc(100% - (${rand}))` : `calc(50% + (100% - var(--n)*4 - var(--g)*2)*${((h - 1)/3).toFixed(3)} + var(--n)*${h - 1})`;
  const y = seite === 'u' ? `calc(100% - (${rand}))` : `calc(var(--n)/2 + (100% - var(--n))*${(h/3).toFixed(3)})`;
  return `<svg class="${kl}" data-bild="${name}" viewBox="0 0 48 48" style="--x:${x};--y:${y};--d:${dreh}deg;--s:${gr}">${BILDCHEN[name]}</svg>`;
}).join('')}</div>`;
/* Info über dem Bildchen zeigen. Ist oben kein Platz, steht sie darunter. Auf dem Handy öffnet Antippen, ein Tipp daneben schließt */
const $info = document.createElement('div');
$info.className = 'bildinfo'; $info.hidden = true; $info.setAttribute('aria-hidden', 'true');
document.body.append($info);
const infoWeg = () => { $info.hidden = true; };
document.addEventListener('pointerover', e => {
  const bild = e.target.closest('.deko svg');
  if(!bild) return infoWeg();
  const [name, text] = T(BILDINFO, BILDINFO_EN)[bild.dataset.bild];
  $info.innerHTML = `<b>${name}</b>${text}<i></i>`;
  $info.style.left = $info.style.top = '0'; $info.hidden = false;
  const r = bild.getBoundingClientRect(), b = $info.offsetWidth, h = $info.offsetHeight, mitte = r.left + r.width/2;
  const links = Math.max(8, Math.min(mitte - b/2, document.documentElement.clientWidth - b - 8)), unten = r.top - h - 9 < 0;
  $info.classList.toggle('unten', unten);
  $info.style.setProperty('--pfeil', Math.max(14, Math.min(mitte - links, b - 14)) + 'px');
  $info.style.left = links + scrollX + 'px';
  $info.style.top = (unten ? r.bottom + 9 : r.top - h - 9) + scrollY + 'px';
});
document.documentElement.addEventListener('mouseleave', infoWeg);
document.addEventListener('keydown', e => { if(e.key === 'Escape'){ infoWeg(); hilfeWeg(); } });
/* ---------- Seiten der Übersicht ----------
   Seite 0 = Stufe 1–10, Seite 1 = Stufe 11–20, Seite 2 = Stufe 21–30, Seite 3 = Stufe 31–40. Die nächste Seite ist offen, sobald die letzte Stufe der Seite davor erreicht ist (Stufe 10, Stufe 20, Stufe 30)
   und ihre erste Stufe bezahlt ist (STUFEN_PREIS). Fehlt nur das Bezahlen, steht dort ein Pfeil mit Schloss und Preis (kaufSeite). */
const seiteVon = stufe => Math.floor(stufe / STUFEN_PRO_SEITE);
const erreichteSeite = d => Math.min(seiteVon(STUFEN.length - 1), seiteVon(d.level + 1));
const seiteBezahlt = (d, seite) => stufeBezahlt(d, seite * STUFEN_PRO_SEITE);
const letzteSeite = d => { let p = erreichteSeite(d); while(p > 0 && !seiteBezahlt(d, p)) p--; return p; };
const kaufSeite = d => letzteSeite(d) < erreichteSeite(d) ? letzteSeite(d) + 1 : 0;
const seitenText = p => `${p*STUFEN_PRO_SEITE + 1}–${(p + 1)*STUFEN_PRO_SEITE}`;
function pfeil(nach, vor){
  const spitze = `<i><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${vor ? 'M6 2.5 11.5 8 6 13.5' : 'M10 2.5 4.5 8l5.5 5.5'}"/></svg></i>`;
  const text = `<span>${T('Stufe', 'Level')} ${seitenText(nach)}</span>`;
  return `<button class="pfeil ${vor ? 'vor' : 'zurueck'}" type="button" data-act="seite" data-seite="${nach}">${vor ? text + spitze : spitze + text}</button>`;
}
function kaufPfeil(seite){
  const preis = preisVon(stufenWare(seite * STUFEN_PRO_SEITE)), text = `${T('Stufe', 'Level')} ${seitenText(seite)}`;
  return `<button class="pfeil vor" type="button" data-act="pasteis" aria-label="${text}: ${T(`für ${pastelText(preis)} freischalten`, `unlock for ${pastelText(preis)}`)}"><span>${text}</span><span class="preis">${preis} ${PASTEL}</span><i>${SCHLOSS}</i></button>`;
}
function viewHome(){
  return `${topbar()}${bildHinweis()}
  <div class="seiten${letzteSeite(data()) ? ' wischbar' : ''}">${homeSeite(S.seite)}</div>`;
}
/* Tagesserie auf der Übersicht: oben Flamme und Zahl, darunter die Plätze für die Rettungsflammen, von links nach rechts gefüllt. Was heute noch fehlt, steht unter „Konto“ */
const FLAMMENFORM = 'M12 2c.6 3.6 5.8 6.4 5.8 12a5.8 5.8 0 0 1-11.6 0c0-2.3 1-4 2.3-5.3.2 1.6.9 2.5 1.9 2.9C10.1 8.2 10.4 4.7 12 2z';
const FLAMME = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FLAMMENFORM}"/></svg>`;
/* FARBE DER GROSSEN FLAMME: richtet sich nach der Serie, die gerade läuft. Reißt sie, ist die Flamme wieder blau. Rettungsflammen bleiben immer blau.
   Jede Farbe: ab wie vielen Tagen, Farbverlauf von oben nach unten, Rand (damit auch helle Flammen auf Weiß gut zu sehen sind), was innen dazukommt */
const KERN = farbe => `<path transform="translate(12 18.9) scale(.54) translate(-12 -19.8)" fill="${farbe}" d="${FLAMMENFORM}"/>`;
const SCHLIFF = '<g clip-path="url(#flammenclip)" stroke="#fff" stroke-width=".35" stroke-linejoin="round"><path fill="#e9fbff" d="M12 2 8.8 11.5 12 9.5z"/><path fill="#9fe3f7" d="M12 2v7.5l3.4 2z"/><path fill="#c3f0fb" d="M12 2l3.4 9.5L19 10z"/><path fill="#8ed6f2" d="M8.8 11.5 5 8v7z"/><path fill="#fff" d="M12 9.5l-3.2 2L12 15.5l3.4-4z"/><path fill="#6fc3ea" d="M19 10l-3.6 1.5L19 16z"/><path fill="#bcebfa" d="M8.8 11.5 5 15l3 6 4-5.5z"/><path fill="#7fcdf0" d="M15.4 11.5 12 15.5l4 5.5 3-5z"/><path fill="#a9e2f8" d="M12 15.5 8 21h8z"/></g>';
const FUNKELN = '<path fill="#5fb9e6" d="M19.6 2.4l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7zM4.2 4.6l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>';
const FLAMMENFARBEN = [
  { ab:365, verlauf:['#d5f6ff', '#7fcdf0'], rand:'#4aa3d6', innen:SCHLIFF + FUNKELN }, // Diamant
  { ab:100, verlauf:['#ffe37a', '#f2b91d', '#c98a06'], rand:'#b27a05', innen:KERN('#fff0ad') }, // Gold
  { ab:32, verlauf:['#eef4fb', '#b4c6dc', '#8199b8'], rand:'#6d87a8', innen:KERN('#e6eff9') }, // Silber, leicht bläulich
  { ab:14, verlauf:['#e02d1b', '#f2561d', '#ff8a1f'], rand:'#d92c17', innen:KERN('#ffd23b') }, // Rot und Gelb wie echtes Feuer
  { ab:7, verlauf:['#1fc4bd', '#12a8a6'], rand:'#0f9c9b', innen:'' } // Türkis
];
function serienFlamme(tage){
  const f = FLAMMENFARBEN.find(x => tage >= x.ab);
  if(!f) return FLAMME; // die ersten Tage: blau
  const stufen = f.verlauf.map((farbe, i) => `<stop offset="${i / (f.verlauf.length - 1)}" stop-color="${farbe}"/>`).join('');
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="flammenverlauf" x1="0" y1="0" x2="0" y2="1">${stufen}</linearGradient><clipPath id="flammenclip"><path d="${FLAMMENFORM}"/></clipPath></defs><path fill="url(#flammenverlauf)" d="${FLAMMENFORM}"/>${f.innen}<path fill="none" stroke="${f.rand}" stroke-width=".7" stroke-linejoin="round" d="${FLAMMENFORM}"/></svg>`;
}
function serieFeld(d){
  const { tage, flammen } = tagesserie(d);
  const text = T(`Tagesserie: ${tage} ${tage === 1 ? 'Tag' : 'Tage'}, ${flammen} von ${FLAMMEN_MAX} Rettungsflammen`, `Streak: ${tage} ${tage === 1 ? 'day' : 'days'}, ${flammen} of ${FLAMMEN_MAX} rescue flames`);
  const plaetze = Array.from({ length:FLAMMEN_MAX }, (_, i) => `<span${i < flammen ? ' class="voll"' : ''}>${FLAMME}</span>`).join('');
  return `<div class="serie" role="img" aria-label="${text}" title="${text}"><div class="serienzahl${tage > 99 ? ' lang' : ''}">${serienFlamme(tage)}<b>${tage}</b></div><div class="rettung">${plaetze}</div></div>`;
}
/* Zahlen von heute auf der Übersicht (die gesamten stehen unter „Konto“): zugeklappt nur eine Zeile, aufgeklappt alle vier.
   Ob es offen ist, merkt sich das Gerät */
const HEUTE_OFFEN = 'pv_heute_offen';
function heuteFeld(d){
  const h = heuteStand(d), n = h.richtig + h.falsch, zeit = lernzeitText(heuteMs(d));
  const zeile = (name, wert) => `<div><dt>${name}</dt><dd>${wert}</dd></div>`;
  return `<details class="heutefeld"${load(HEUTE_OFFEN) ? ' open' : ''}><summary><b>${T('Heute', 'Today')}</b><span>${zeit}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5.5 8 11l5.5-5.5"/></svg></summary>
      <dl>${zeile(T('Gelernt', 'Learned'), zeit)}${zeile(T('Beantwortet', 'Answered'), n)}${zeile(T('Richtig', 'Right'), h.richtig)}${zeile(T('Falsch', 'Wrong'), h.falsch)}</dl></details>`;
}
$app.addEventListener('toggle', e => { if(e.target.matches('.heutefeld')) save(HEUTE_OFFEN, e.target.open); }, true); // toggle steigt nicht auf, deshalb true
/* Eine Seite der Übersicht: Die Karte in der Mitte ist überall gleich, nur die Stufen sind andere */
function homeSeite(seite){
  const d = data(), total = VOCAB.length, done = eintraege(d).filter(e => e.status !== 'neu').length, wrongN = wrongIds(d).length;
  const cur = STUFEN[d.level], known = knownIn(cur, d), curTotal = stufenZiel(cur);
  const pct = Math.round(known/curTotal*100);
  const finished = done >= total;
  const nd = i => pathNode(seite*STUFEN_PRO_SEITE + i, d), letzte = letzteSeite(d), zuKaufen = seite === letzte ? kaufSeite(d) : 0, wartet = wartetAufKauf(d);
  return `<div class="seite">
  ${letzte || zuKaufen ? `<div class="blaettern">${seite > 0 ? pfeil(seite - 1, false) : ''}${seite < letzte ? pfeil(seite + 1, true) : zuKaufen ? kaufPfeil(zuKaufen) : ''}</div>` : ''}
  <div class="stage" role="group" aria-label="${T('Pfad mit Stufe', 'Path with level')} ${seitenText(seite)}">
  <div class="trail" aria-hidden="true"></div>
  ${DEKO}
  <div class="col left">${nd(0)}${nd(1)}${nd(2)}${nd(3)}</div>
  <div class="card">
    <div><h2>${T('Hallo', 'Hello')}, ${esc(S.profile.name)}</h2>${finished ? `<p class="muted">${T('Du hast alle Vokabeln einmal durch.', 'You have gone through all the words once.')}</p>` : ''}</div>
    <div class="field">
      <div class="stand"><b>${esc(stufenName(cur))}</b><button class="linkbtn" type="button" data-act="progress" style="text-align:left" title="${T('Zeigt, welche Vokabeln du schon gelernt hast und welche noch fehlen', 'Shows which words you have already learned and which are still missing')}">${T(`${known} von ${curTotal} ${nomen(cur, true)}`, `${known} of ${curTotal} ${nomen(cur, true)}`)} ›</button></div>
      <div class="progress" role="progressbar" aria-label="${T('Fortschritt', 'Progress')} ${esc(stufenName(cur))}" aria-valuenow="${known}" aria-valuemin="0" aria-valuemax="${curTotal}"><i style="width:${pct}%"></i></div>
    </div>
    ${einstufungFrei(d) && !d.einstufung.weg ? `<button class="testbar" type="button" data-act="einstufung"><span>${T('Du kannst schon etwas Portugiesisch?', 'Already know some Portuguese?')}<small>${T('Mach den Einstufungstest und überspringe leichte Stufen.', 'Take the placement test and skip easy levels.')}</small></span><span aria-hidden="true">›</span></button>` : ''}
    ${testReady(d) ? `<button class="testbar" type="button" data-act="test"><span>${T(`Test für ${esc(cur.name)} starten`, `Start the test for ${esc(stufenName(cur))}`)}<small>${T('Bestehe ihn, um diese Stufe abzuschließen.', 'Pass it to complete this level.')}</small></span><span aria-hidden="true">›</span></button>` : ''}
    ${cur.eigene && !stufeVoll(cur) ? `<button class="testbar" type="button" data-act="eigene" data-level="${d.level}"><span>${T('Eigene Vokabeln eintragen', 'Add your own words')}<small>${T(`${cur.vokabeln.length} von ${EIGEN_ZAHL} eingetragen. Mit allen ${EIGEN_ZAHL} gibt es den Test.`, `${cur.vokabeln.length} of ${EIGEN_ZAHL} added. The test needs all ${EIGEN_ZAHL}.`)}</small></span><span aria-hidden="true">›</span></button>` : ''}
    ${wartet ? `<button class="testbar" type="button" data-act="pasteis"><span>${T(`Stufe ${d.passed + 1} freischalten`, `Unlock level ${d.passed + 1}`)}<small>${T(`Kostet einmal ${pastelText(preisVon(wartet))}.`, `Costs ${pastelText(preisVon(wartet))} once.`)}</small></span><span aria-hidden="true">›</span></button>` : ''}
    ${kistenOffen(d) ? `<button class="testbar kistenbar" type="button" data-act="kiste">${kistenBild()}<span>${T('Glückskiste öffnen', 'Open lucky chest')}<small>${T(`Für ${KISTE_TAGE} Lerntage am Stück. Was wohl drin ist?`, `For ${KISTE_TAGE} days of learning in a row. What could be inside?`)}</small></span><span aria-hidden="true">›</span></button>` : ''}
    ${rueckblickNeu(d) ? `<button class="testbar rueckblickbar" type="button" data-act="rueckblick">${RUECKBLICK_BILD}<span>${T('Wochen\u00adrückblick', 'Week in review')}<small>${T('Sieh dir an, was neu dazukam und was noch schwer ist.', 'See what was new and what is still hard.')}</small></span><span aria-hidden="true">›</span></button>` : ''}
    <div class="actions">
      <button class="btn" data-act="learn">${finished ? T('Weiter wiederholen', 'Keep reviewing') : (done ? T('Weiterlernen', 'Keep learning') : T('Lernen starten', 'Start learning'))}</button>
      <button class="btn ghost flach" data-act="wrongquiz" ${wrongN?'':'disabled'}>${T('Nur falsche Vokabeln lernen', 'Only learn wrong words')} (${wrongN})</button>
      <button class="linkbtn mittig" type="button" data-act="wronglist">${T('Fehler-Speicher ansehen', 'View mistake list')} ›</button>
    </div>
    <div class="serienreihe">
      ${serieFeld(d)}
      <button class="kachel kasse${pasteis(d) > 999 ? ' lang' : ''}" type="button" data-act="pasteis" aria-label="${pastelText(pasteis(d))}" title="${T('Pastéis verdienen und ausgeben', 'Earn and spend pastéis')}"><span>${PASTEL}<b>${pasteis(d)}</b></span><span>${pasteis(d) === 1 ? 'Pastel' : 'Pastéis'}</span></button>
      <button class="kachel" type="button" data-act="feedback" aria-label="Feedback" title="${T('Feedback geben', 'Give feedback')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 12.5h5"/></svg><span>Feedback</span></button>
    </div>
    <div class="spielreihe">
      ${wortFeld(d)}
      ${blitzKnopf(d)}
      ${geschichtenKnopf(d)}
      ${mehrzahlKnopf(d)}
      ${salatKnopf(d)}
    </div>
    ${heuteFeld(d)}
    ${S.saveErr ? `<p class="err">${T('Dein Fortschritt konnte nicht gespeichert werden. Prüfe deine Verbindung.', 'Your progress could not be saved. Check your connection.')}</p>` : ''}
  </div>
  <div class="bottom">${nd(4)}${nd(5)}</div>
  <div class="col right">${nd(9)}${nd(8)}${nd(7)}${nd(6)}</div>
  </div></div>`;
}
/* ---------- Wischen zwischen den Seiten ----------
   Finger nach links = nächste Seite, nach rechts = zurück. Die Seite folgt dem Finger und gleitet beim Loslassen fertig.
   Der Pfeil und das Wischen mit zwei Fingern auf dem Touchpad zeigen dieselbe Bewegung. */
let wisch = null; // laufende Bewegung: { box, neu, nach, richtung, breite, dx }
function wischStart(nach){
  if(wisch || S.view !== 'home' || nach < 0 || nach > letzteSeite(data())) return false;
  infoWeg();
  const box = $app.querySelector('.seiten'), breite = document.documentElement.clientWidth, richtung = nach > S.seite ? 1 : -1;
  box.insertAdjacentHTML('beforeend', homeSeite(nach));
  const neu = box.lastElementChild;
  neu.classList.add('daneben'); neu.inert = true; neu.style.left = richtung*breite + 'px';
  document.body.classList.add('wischt');
  wisch = { box, neu, nach, richtung, breite, dx:0 };
  return true;
}
function wischZiehen(dx){
  wisch.dx = wisch.richtung > 0 ? Math.max(-wisch.breite, Math.min(0, dx)) : Math.min(wisch.breite, Math.max(0, dx));
  wisch.box.style.transform = `translateX(${wisch.dx}px)`;
}
async function wischEnde(umblaettern){
  const w = wisch, ziel = umblaettern ? -w.richtung*w.breite : 0;
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  w.box.inert = true; // während die Seite gleitet, ist nichts anklickbar
  if(umblaettern) S.seite = w.nach;
  const dauer = ruhig ? 0 : 200 + 300*Math.abs(ziel - w.dx)/w.breite;
  try{ await w.box.animate([{ transform:`translateX(${w.dx}px)` }, { transform:`translateX(${ziel}px)` }], { duration:dauer, easing:'cubic-bezier(.25,.8,.3,1)', fill:'forwards' }).finished; }catch(e){}
  if(umblaettern){ w.neu.previousElementSibling.remove(); w.neu.classList.remove('daneben'); w.neu.style.left = ''; w.neu.inert = false; }
  else w.neu.remove();
  w.box.getAnimations().forEach(a => a.cancel());
  w.box.style.transform = ''; w.box.inert = false;
  document.body.classList.remove('wischt');
  wisch = null;
}
async function blaettern(nach){
  if(!wischStart(nach)) return;
  const { box, richtung } = wisch;
  await wischEnde(true);
  const p = box.querySelector(richtung > 0 ? '.pfeil.vor' : '.pfeil.zurueck') || box.querySelector('.pfeil');
  if(p) p.focus({ preventScroll:true });
}
/* Finger oder Stift. Senkrecht scrollt weiter der Browser (touch-action) */
let finger = null; // { id, x, y, zeit, zieht }
$app.addEventListener('pointerdown', e => {
  if(e.pointerType === 'mouse' || !e.isPrimary || wisch || !e.target.closest('.wischbar')) return;
  finger = { id:e.pointerId, x:e.clientX, y:e.clientY, zeit:e.timeStamp, zieht:false };
});
document.addEventListener('pointermove', e => {
  if(!finger || e.pointerId !== finger.id) return;
  const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
  if(!finger.zieht){
    if(Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
    if(!wischStart(S.seite + (dx < 0 ? 1 : -1))){ finger = null; return; }
    finger.zieht = true;
  }
  wischZiehen(dx);
});
['pointerup','pointercancel'].forEach(t => document.addEventListener(t, e => {
  if(!finger || e.pointerId !== finger.id) return;
  const f = finger; finger = null;
  if(!f.zieht) return;
  const weg = Math.abs(wisch.dx), schnell = weg > 30 && weg/(e.timeStamp - f.zeit) > .4;
  wischEnde(t === 'pointerup' && (schnell || weg > wisch.breite*.25));
}));
/* Touchpad: Eine Wischbewegung blättert genau einmal, auch wenn sie noch nachrollt */
let rad = { summe:0, zeit:0, fertig:false };
$app.addEventListener('wheel', e => {
  if(e.ctrlKey || !e.target.closest('.wischbar')) return;
  if(e.timeStamp - rad.zeit > 200) rad = { summe:0, zeit:0, fertig:false };
  rad.zeit = e.timeStamp;
  if(Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault(); // sonst springt der Browser zur vorherigen Webseite
  rad.summe += e.deltaX;
  if(rad.fertig || Math.abs(rad.summe) < 50) return;
  rad.fertig = true;
  if(wischStart(S.seite + (rad.summe > 0 ? 1 : -1))) wischEnde(true);
}, { passive:false });

/* ---------- WÖRTERSUCHE (oben bei „Deine Vokabeln“) ----------
   Sucht über alle Stufen, außer den Verb-Endungen. S.sucheAus ist die Sprache, in der man tippt:
   'de' (auf Englisch: Englisch) zeigt die portugiesischen Wörter, immer. Weitere Übersetzungen desselben Worts stehen nur bei Gold-Stufen dabei.
   'pt' zeigt das Wort mit Stufe und Stand, die Übersetzung aber nur bei Gold-Stufen.
   Akzente, Umlaute und groß/klein sind beim Suchen egal. */
const suchform = s => norm(s).replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'");
/* Umlaute gehen auch als ae, oe, ue */
const suchformen = s => [suchform(s), suchform(norm(s).replace(/[äöü]/g, c => ({ 'ä':'ae', 'ö':'oe', 'ü':'ue' })[c]))];
/* Wie gut passt das Wort? 0 = genau, 1 = Anfang, 2 = Anfang eines späteren Worts („casa de banho“), 3 = mittendrin (erst ab 2 Buchstaben), 9 = gar nicht */
const passtSuche = (wort, n) => Math.min(...suchformen(wort).map(w => w === n ? 0 : w.startsWith(n) ? 1 : w.includes(' ' + n) ? 2 : n.length > 1 && w.includes(n) ? 3 : 9));
function sucheWoerter(text, aus){
  const n = suchform(text); if(!n) return [];
  return STUFEN.flatMap((st, stufe) => st.vokabeln.filter(v => !v.gruppe).map(v => {
    const de = aus === 'de' ? uebersetzungen(v).map(l => ({ wort:l[0], rang:Math.min(...l.map(w => passtSuche(w, n))) })).filter(x => x.rang < 9) : [];
    const rang = aus === 'de' ? Math.min(9, ...de.map(x => x.rang)) : Math.min(...[v.pt, v.pt_f, v.w, ...(v.auchPt || [])].filter(Boolean).map(w => passtSuche(w, n)));
    return { v, stufe, rang, passend:de.map(x => x.wort) };
  })).filter(x => x.rang < 9).sort((a, b) => a.rang - b.rang || a.stufe - b.stufe);
}
function sucheTreffer(){
  const d = data(), liste = sucheWoerter(S.suche, S.sucheAus), ausDe = S.sucheAus === 'de';
  if(!liste.length) return `<p class="empty">${ausDe
    ? T('Kein Wort gefunden. Ist es ein portugiesisches Wort? Dann tippe auf „Portugiesisch“.', 'No word found. Is it a Portuguese word? Then tap “Portuguese”.')
    : T('Kein Wort gefunden. Ist es ein deutsches Wort? Dann tippe auf „Deutsch“.', 'No word found. Is it an English word? Then tap “English”.')}</p>`;
  return `<p class="small muted">${liste.length === 1 ? T('1 Wort gefunden', '1 word found') : T(`${liste.length} Wörter gefunden`, `${liste.length} words found`)}</p><div class="treffer">${liste.map(({ v, stufe, passend }) => {
    const e = eintrag(d, v.id), gold = !!d.gold[stufe], de = gold ? woerter(v) : passend;
    return `<div class="fund${gold ? ' goldlvl' : ''}">
      <div class="fundkopf"><span><b lang="pt">${esc(ptBeide(v))}</b>${gen(v)}${person(v)}${v.auchPt ? ` <span class="small">${T('oder', 'or')} <b lang="pt">${esc(v.auchPt.join(', '))}</b></span>` : ''}</span>${laut(v, true)}</div>
      ${de.length ? `<p>${esc(de.join(', '))}${gold && v.frage ? ` <span class="small muted">(${esc(frageText(v.frage))})</span>` : ''}</p>` : `<p class="small muted">${T(`Übersetzung ab Gold in ${stufenName(STUFEN[stufe])}`, `Translation once ${stufenName(STUFEN[stufe])} is gold`)}</p>`}
      <p class="small muted">${esc(stufenName(STUFEN[stufe]))} · <span class="${istFehler(e) ? 'st bad' : 'st'}">${standText(e)}</span></p>
    </div>`;
  }).join('')}</div>`;
}
const LUPE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
function sucheLeiste(){
  const knopf = (aus, text) => `<button class="tab" type="button" data-act="sucheaus" data-aus="${aus}" aria-pressed="${S.sucheAus === aus}">${text}</button>`;
  return `<div class="suche" role="search">
    <div class="suchfeld"><label for="suche" title="${T('Suchen', 'Search')}">${LUPE}</label><input class="bar" id="suche" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="${T('Suche nach Wörtern', 'Search for words')}" aria-label="${T('Suche nach Wörtern', 'Search for words')}" value="${esc(S.suche)}"><button class="sucheweg" type="button" data-act="sucheweg" aria-label="${T('Suche leeren', 'Clear search')}"${S.suche ? '' : ' hidden'}>×</button></div>
    <div class="suchsprache" role="group" aria-label="${T('In welcher Sprache suchst du?', 'Which language are you searching in?')}">${knopf('de', T('Deutsch', 'English'))}${knopf('pt', T('Portugiesisch', 'Portuguese'))}</div>
  </div>`;
}
/* Nur Treffer und Liste erneuern, nicht das Suchfeld: sonst ginge beim Tippen die Handy-Tastatur zu */
function erneuereSuche(){
  const sucht = !!S.suche.trim();
  document.getElementById('sucheTreffer').innerHTML = sucht ? sucheTreffer() : '';
  document.getElementById('alleVokabeln').hidden = sucht;
  document.querySelector('.sucheweg').hidden = !S.suche;
  document.querySelectorAll('[data-act=sucheaus]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.aus === S.sucheAus)));
}

/* Übersicht: pro Stufe (Stufe 1 oben) welche Vokabeln schon beantwortet wurden (gelernt) und welche noch fehlen.
   Übersetzungen stehen nur bei Stufen mit bestandenem Gold-Test, egal wie weit man insgesamt ist */
function viewProgress(){
  const d = data();
  const eigene = eigeneOffen(d), levels = STUFEN.filter((st, i) => st.vokabeln.length || eigene.includes(i));
  const chips = (list, got, gold) => list.length
    ? `<div class="chips">${list.map(v => got
        ? `<span class="chip got"><b>${esc(ptBeide(v))}</b>${gen(v)}${person(v)} ${gold ? esc(woerter(v).join(', ')) + ' ' : ''}<small class="${istFehler(eintrag(d, v.id)) ? 'st bad' : 'st'}">${standText(eintrag(d, v.id))}</small> ${laut(v, true)}</span>`
        : `<span class="chip miss"><b>${esc(ptBeide(v))}</b>${gen(v)}${person(v)} <small>${statusText('neu')}</small> ${laut(v, true)}</span>`).join('')}</div>`
    : `<p class="small muted">${got ? T('Hier ist noch nichts.', 'Nothing here yet.') : T('Nichts mehr offen. Alles gelernt.', 'Nothing left. Everything learned.')}</p>`;
  const sections = levels.map(st => {
    const got = st.vokabeln.filter(v => !istNeu(d, v.id)), miss = st.vokabeln.filter(v => istNeu(d, v.id)), gold = !!d.gold[STUFEN.indexOf(st)];
    return `<section class="lvl${gold ? ' goldlvl' : ''}">
      <div class="lvlhead"><h3>${esc(stufenName(st))}</h3><span class="small muted">${T(`${knownIn(st, d)} von ${stufenZiel(st)} richtig`, `${knownIn(st, d)} of ${stufenZiel(st)} right`)}</span></div>
      ${st.eigene && eigene.includes(STUFEN.indexOf(st)) ? `<button class="linkbtn" type="button" data-act="eigene" data-level="${STUFEN.indexOf(st)}">${T(`Eigene Vokabeln: ${st.vokabeln.length} von ${EIGEN_ZAHL} eingetragen`, `Your own words: ${st.vokabeln.length} of ${EIGEN_ZAHL} added`)} ›</button>` : ''}
      ${gold ? '' : `<p class="small muted">${T('Die Übersetzungen siehst du hier, sobald diese Stufe Gold ist.', 'You will see the translations here once this level is gold.')}</p>`}
      <p class="eyebrow">${T('Gelernt', 'Learned')}</p>${chips(got, true, gold)}
      <p class="eyebrow">${T('Noch offen', 'Still to learn')}</p>${chips(miss, false)}
    </section>`;
  }).join('');
  return `${topbar()}
  <div class="card">
    <button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>
    <div><h2>${T('Deine Vokabeln', 'Your words')}</h2><p class="muted">${T('Gelernt ist jede Vokabel, die du schon einmal beantwortet hast. Stufe 1 steht oben.', 'A word counts as learned once you have answered it. Level 1 is at the top.')}</p></div>
    ${sucheLeiste()}
    <div id="sucheTreffer" aria-live="polite">${S.suche.trim() ? sucheTreffer() : ''}</div>
    <div id="alleVokabeln"${S.suche.trim() ? ' hidden' : ''}>${sections || `<p class="empty">${T('Noch keine Vokabeln vorhanden.', 'No words yet.')}</p>`}</div>
  </div>`;
}

/* ---------- EIGENE VOKABELN (Stufe 39 und 40) ----------
   Stufen mit „eigene: true“ in vokabeln.js sind leer, jeder Nutzer trägt dort selbst bis zu 15 Vokabeln ein:
     d.eigene["Stufe 39"] = [{ id, pt, g, schreib }]   schreib = Übersetzungen, so geschrieben wie eingetippt (höchstens EIGEN_MAX_DE), g = Geschlecht, immer aus dem Wörterbuch ('' = steht dort nicht), nie von Hand (Jupiters Wunsch)
   id = Stufe*100 + Platz (1 bis 15). setzeEigene legt sie beim Anmelden in STUFEN und VOCAB, danach sind sie Vokabeln wie alle anderen:
   Lernen, Abstände, Fehler-Speicher, Silber und Gold. Es gibt zu ihnen nur keine Beispiel- und Lückensätze.
   Den Stufentest gibt es erst mit allen 15 (stufeVoll). Eintragen kann man, sobald die Seite der Stufe offen ist, abgefragt wird ab der erreichten Stufe. */
const EIGEN_ZAHL = 15, EIGEN_MAX_DE = 3, EIGEN_LAENGE = 40;
const WORT_OK = /^\p{L}+(?:[ '-]\p{L}+)*$/u;
const wortSauber = s => String(s).normalize('NFC').replace(/[’‘`´]/g, "'").replace(/[‐‑–]/g, '-').trim().replace(/\s+/g, ' ');
const wortGut = s => s.length <= EIGEN_LAENGE && WORT_OK.test(s);
const stufeVoll = st => st.vokabeln.length >= (st.eigene ? EIGEN_ZAHL : 1);
const stufenZiel = st => st.eigene ? EIGEN_ZAHL : st.vokabeln.length;
const eigeneOffen = d => STUFEN.map((_, i) => i).filter(i => STUFEN[i].eigene && letzteSeite(d) >= seiteVon(i));
const grossW = w => w[0] !== w[0].toLowerCase(); // im Deutschen ein Nomen
const alsVokabel = e => ({ id:e.id, pt:e.pt, de:e.schreib.map(norm), schreib:e.schreib, ...(e.g && { g:e.g }), ...(e.schreib.some(grossW) && { nomen:true }) });
/* Prüft das Gespeicherte, füllt die eigenen Stufen damit und gibt es sauber zurück */
function setzeEigene(alt){
  const neu = {};
  STUFEN.forEach((st, i) => {
    if(!st.eigene) return;
    const liste = Array.isArray((alt || {})[st.name]) ? alt[st.name] : [], da = new Set();
    neu[st.name] = liste.map(e => ({ id:Number((e || {}).id), pt:wortSauber((e || {}).pt || ''), g:['m', 'f'].includes((e || {}).g) ? e.g : '', schreib:(Array.isArray((e || {}).schreib) ? e.schreib : []).map(wortSauber).filter(wortGut).slice(0, EIGEN_MAX_DE) }))
      .filter(e => e.id > (i + 1) * 100 && e.id <= (i + 1) * 100 + EIGEN_ZAHL && wortGut(e.pt) && e.schreib.length && !da.has(e.id) && da.add(e.id));
    st.vokabeln = neu[st.name].map(alsVokabel);
  });
  VOCAB.splice(0, VOCAB.length, ...STUFEN.flatMap(st => st.vokabeln));
  return neu;
}
/* Nach jeder Änderung: Vokabeln neu legen und den Lernstand anpassen. Neue Wörter beginnen bei „neu“, gelöschte verlieren ihren Stand */
function eigeneGeaendert(st){
  const d = data(), alt = d.stufen[st.name];
  d.eigene = setzeEigene(d.eigene);
  d.stufen[st.name] = st.vokabeln.map(v => ({ ...(alt.find(e => e.id === v.id) || neuerEintrag(v)), pt:v.pt, de:v.de }));
  Object.entries(d.verwechselt).forEach(([k, p]) => { if(k.split('-').some(id => !vokabel(Number(id)))) p.n = p.gut = 0; }); // die id bekommt vielleicht bald ein anderes Wort
  checkAufstieg(d); persist();
}
/* WÖRTERBUCH: liegt in woerterbuch.js (Deutsch) und woerterbuch-en.js (Englisch) und wird erst hier geladen. Gesucht wird auf dem Gerät, es geht nichts an einen fremden Dienst.
   Jeder Eintrag: { pt, g, worte:[{ w, guete, n }] }, n = Suchformen. Güte 0 ist am besten */
const WB_NUMMER = 2; // erhöhen, wenn sich eine der beiden Dateien ändert
const WB = {}; // je Sprache: fertige Liste, 'laedt' oder 'fehler'
function ladeWoerterbuch(){
  const s = SPRACHE; if(Array.isArray(WB[s]) || WB[s] === 'laedt') return;
  WB[s] = 'laedt';
  loadScript(`woerterbuch${s === 'en' ? '-en' : ''}.js?v=${WB_NUMMER}`).then(() => {
    const name = 'WOERTERBUCH_' + s.toUpperCase(), alle = new Map();
    window[name].split('\n').forEach(z => {
      const [pt, g, rest] = z.split('|'), x = alle.get(pt + '|' + g) || { pt, g, n:[suchform(pt)], worte:[] };
      rest.split(';').forEach(t => t.slice(1).split(',').forEach(w => x.worte.push({ w, guete:Number(t[0]), n:[...new Set(suchformen(w))].map(n => n.replace(/^to /, '')) })));
      alle.set(pt + '|' + g, x);
    });
    WB[s] = [...alle.values()]; delete window[name];
  }).catch(e => { console.error(e); WB[s] = 'fehler'; }).then(() => { if(S.view === 'eigene' && SPRACHE === s){ erneuereEigenSuche(); if(S.eigen.form) eigenAbgleich(); } });
}
/* Sucht in beiden Richtungen zugleich, man muss die Sprache nicht wählen. Genaue Treffer zuerst, sonst Wörter, die so anfangen */
function sucheImWoerterbuch(text){
  const formen = suchformen(text).map(n => T(n, n.replace(/^to (?=.)/, ''))), rang = liste => liste.some(n => formen.includes(n)) ? 0 : liste.some(n => formen.some(f => f.length > 1 && n.startsWith(f))) ? 1 : 9;
  const treffer = [];
  WB[SPRACHE].forEach(x => {
    const pt = rang(x.n), de = x.worte.map((y, i) => ({ ...y, i, r:rang(y.n) })).filter(y => y.r < 9).sort((a, b) => a.r - b.r || a.guete - b.guete || a.i - b.i);
    if(pt === 9 && !de.length) return;
    const ausPt = !de.length || pt <= de[0].r, b = ausPt ? x.worte[0] : de[0];
    treffer.push({ pt:x.pt, g:x.g, worte:[...new Set([...(ausPt ? [] : de.map(y => y.w)), ...x.worte.map(y => y.w)])], r:Math.min(pt, de.length ? de[0].r : 9), guete:b.guete, i:ausPt ? 0 : b.i });
  });
  treffer.sort((a, b) => a.r - b.r || a.guete - b.guete || a.i - b.i || a.pt.length - b.pt.length);
  return treffer.slice(0, Math.max(8, Math.min(16, treffer.filter(t => !t.r).length)));
}
/* Gibt es das portugiesische Wort schon? Keine Vokabel soll doppelt vorkommen */
function schonDa(pt, id){
  const n = norm(pt), v = VOCAB.find(x => !x.gruppe && x.id !== id && [x.pt, x.pt_f, x.w, ...(x.auchPt || [])].some(w => w && norm(w) === n));
  return v ? stufenName(STUFEN[stufeVon(v)]) : '';
}
const zeigeEigene = i => { S.eigen = { i, such:'', form:null, treffer:[], err:'', info:'', loesch:0 }; S.view = 'eigene'; S.err = ''; render(); scrollTo(0, 0); };
const eigenListe = () => data().eigene[STUFEN[S.eigen.i].name];
/* GESCHLECHT: wird immer im Wörterbuch nachgeschlagen, nie gefragt und nie geraten. Zuerst der Eintrag, in dem auch die gewählte Übersetzung steht (o jantar, jantar).
   Fehlt ein Ausdruck wie „pato de borracha“, gilt das Geschlecht des ersten Worts. Steht gar nichts da, bleibt es leer und die Vokabel hat kein m/f.
   Nomen erkennt man im Deutschen am großen Anfangsbuchstaben, im Englischen ist alles mit „to“ ein Verb. */
function findeG(pt, worte){
  if(!pt || !worte.length || !Array.isArray(WB[SPRACHE]) || (SPRACHE === 'en' ? worte.every(w => /^to /i.test(w)) : !worte.some(grossW))) return '';
  const genau = WB[SPRACHE].filter(x => norm(x.pt) === norm(pt)), passt = genau.find(x => x.worte.some(y => worte.some(w => norm(w) === norm(y.w))));
  if(genau.length) return ((SPRACHE === 'en' && passt) || (passt && passt.g ? passt : genau.find(x => x.g)) || { g:'' }).g;
  const kopf = /^(\S+) (?:de|do|da|dos|das|com|para|em) /i.exec(pt), x = kopf && WB[SPRACHE].find(y => y.g && norm(y.pt) === norm(kopf[1]));
  return x ? x.g : '';
}
function gText(pt, worte){
  if(!pt || !worte.length || !Array.isArray(WB[SPRACHE])) return '';
  const g = findeG(pt, worte);
  return g ? T(`Geschlecht laut Wörterbuch: ${g === 'f' ? 'feminin' : 'maskulin'}`, `Gender according to the dictionary: ${g === 'f' ? 'feminine' : 'masculine'}`)
    : SPRACHE === 'de' && worte.some(grossW) ? 'Zu diesem Nomen kennt das Wörterbuch kein Geschlecht. Es wird ohne m/f eingetragen.' : '';
}
function eigenTreffer(){
  const E = S.eigen, stand = WB[SPRACHE], selbst = `<button class="btn ghost" type="button" data-act="eigenselbst">${T('Selbst eintragen, ohne Wörterbuch', 'Enter it yourself, without the dictionary')}</button>`;
  E.treffer = [];
  if(!E.such.trim()) return '';
  if(stand === 'fehler') return `<p class="err">${T('Das Wörterbuch konnte nicht geladen werden. Prüfe dein Internet oder trage beides selbst ein.', 'The dictionary could not be loaded. Check your internet or enter both words yourself.')}</p>${selbst}`;
  if(!Array.isArray(stand)) return `<p class="empty">${T('Wörterbuch wird geladen …', 'Loading the dictionary …')}</p>`;
  E.treffer = sucheImWoerterbuch(E.such);
  if(!E.treffer.length) return `<p class="empty">${T('Dieses Wort steht nicht im Wörterbuch. Du kannst es mit deiner eigenen Übersetzung eintragen.', 'This word is not in the dictionary. You can enter it with your own translation.')}</p>${selbst}`;
  return `<div class="treffer">${E.treffer.map((t, i) => { const da = schonDa(t.pt); return `<div class="fund eigenfund">
      <div class="fundkopf"><span><b lang="pt">${esc(t.pt)}</b>${gen(t)}</span>${lautKnopf(esc(t.pt), true)}</div>
      <p>${esc(t.worte.slice(0, 8).join(', '))}</p>
      ${da ? `<p class="small muted">${T(`Gibt es schon in ${esc(da)}.`, `Already in ${esc(da)}.`)}</p>` : `<button class="btn small" type="button" data-act="eigenwahl" data-nr="${i}" aria-label="${T(`„${esc(t.pt)}“ auswählen`, `Choose “${esc(t.pt)}”`)}">${T('Auswählen', 'Choose')}</button>`}
    </div>`; }).join('')}</div>${selbst}`;
}
function erneuereEigenSuche(){
  const feld = document.getElementById('eigenTreffer'); if(!feld) return;
  feld.innerHTML = eigenTreffer();
  document.querySelector('.sucheweg').hidden = !S.eigen.such;
}
function eigenFormular(f){
  return `<form id="eigenForm" class="bars eigenform" novalidate>
      <h3>${f.id ? T('Vokabel ändern', 'Change word') : T('Vokabel eintragen', 'Add word')}</h3>
      <div class="field"><label for="ePt">${T('Portugiesisch', 'Portuguese')}</label><input class="bar" id="ePt" name="pt" lang="pt" maxlength="${EIGEN_LAENGE}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(f.pt)}"></div>
      <div class="zeichen" role="group" aria-label="${T('Sonderzeichen einfügen', 'Insert special characters')}">${SONDERZEICHEN.map(z => `<button type="button" data-act="zeichen" data-z="${z}">${z}</button>`).join('')}</div>
      <div class="field"><label for="eDe">${T('Deutsch', 'English')}</label><input class="bar" id="eDe" name="de" maxlength="${EIGEN_MAX_DE * (EIGEN_LAENGE + 2)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(f.de)}">
        <p class="small muted">${T(`Höchstens ${EIGEN_MAX_DE}, mit Komma getrennt. Bei der Abfrage musst du jede davon wissen. Nomen bitte groß schreiben.`, `At most ${EIGEN_MAX_DE}, separated by commas. You will need to know every one of them.`)}</p></div>
      ${f.worte.length ? `<div class="field"><p class="small muted">${T('Vorschläge zum Antippen:', 'Tap a suggestion:')}</p><div class="chips">${f.worte.map(w => `<button class="chip wortwahl" type="button" data-act="eigenwort" data-wort="${esc(w)}" aria-pressed="false">${esc(w)}</button>`).join('')}</div></div>` : ''}
      <p class="small muted" id="eG" aria-live="polite"></p>
      <div class="err" id="eigenErr" role="alert"></div>
      <button class="btn" type="submit">${f.id ? T('Speichern', 'Save') : T('Eintragen', 'Add')}</button>
      <button class="btn ghost" type="button" data-act="eigenzu">${T('Abbrechen', 'Cancel')}</button>
    </form>`;
}
function viewEigene(){
  const d = data(), E = S.eigen, st = STUFEN[E.i], liste = eigenListe(), voll = liste.length >= EIGEN_ZAHL, offen = eigeneOffen(d), name = esc(stufenName(st));
  const zeilen = liste.map(e => { const v = st.vokabeln.find(x => x.id === e.id), s = eintrag(d, e.id); return `<div class="fund">
      <div class="fundkopf"><span><b lang="pt">${esc(v.pt)}</b>${gen(v)}</span>${laut(v, true)}</div>
      <p>${esc(e.schreib.join(', '))}</p>
      <p class="small muted"><span class="${istFehler(s) ? 'st bad' : 'st'}">${standText(s)}</span></p>
      ${E.loesch === e.id ? `<p class="small">${T('Wirklich löschen? Auch der Lernstand dieser Vokabel geht verloren.', 'Really delete it? The learning progress of this word will be lost too.')}</p><div class="row"><button class="btn danger solid small" type="button" data-act="eigenweg" data-id="${e.id}">${T('Löschen', 'Delete')}</button><button class="btn ghost small" type="button" data-act="eigenwegnein" data-id="${e.id}">${T('Abbrechen', 'Cancel')}</button></div>`
        : `<div class="row"><button class="btn ghost small" type="button" data-act="eigenaendern" data-id="${e.id}" aria-label="${T(`„${esc(v.pt)}“ ändern`, `Change “${esc(v.pt)}”`)}">${T('Ändern', 'Change')}</button><button class="btn ghost small" type="button" data-act="eigenfrage" data-id="${e.id}" aria-label="${T(`„${esc(v.pt)}“ löschen`, `Delete “${esc(v.pt)}”`)}">${T('Löschen', 'Delete')}</button></div>`}
    </div>`; }).join('');
  const suche = voll ? `<p class="result ok">${T(`Alle ${EIGEN_ZAHL} Plätze sind belegt.`, `All ${EIGEN_ZAHL} places are taken.`)}</p>` : `<div class="field"><label for="eigenSuche">${T('Wort auf Deutsch oder Portugiesisch', 'Word in English or Portuguese')}</label>
      <div class="suchfeld"><label for="eigenSuche" aria-hidden="true">${LUPE}</label><input class="bar" id="eigenSuche" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="${EIGEN_LAENGE}" placeholder="${T('z. B. Schraube oder parafuso', 'e.g. screw or parafuso')}" value="${esc(E.such)}"><button class="sucheweg" type="button" data-act="eigensucheweg" aria-label="${T('Suche leeren', 'Clear search')}"${E.such ? '' : ' hidden'}>×</button></div></div>
      <div id="eigenTreffer" aria-live="polite">${eigenTreffer()}</div>`;
  return `${topbar()}
  <div class="card">
    <button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>
    <div><h2>${T('Eigene Vokabeln', 'Your own words')}</h2><p class="muted">${T(`Hier füllst du ${name} selbst. Gib ein Wort ein, die passende Übersetzung wird für dich gesucht.`, `You fill ${name} yourself. Enter a word and the matching translation is looked up for you.`)}</p></div>
    ${offen.length > 1 ? `<div class="tabs" role="tablist" aria-label="${T('Stufe', 'Level')}">${offen.map(i => `<button class="tab" role="tab" type="button" data-act="eigene" data-level="${i}" aria-selected="${i === E.i}">${esc(stufenName(STUFEN[i]))}</button>`).join('')}</div>` : ''}
    <p><b>${T(`${liste.length} von ${EIGEN_ZAHL} eingetragen`, `${liste.length} of ${EIGEN_ZAHL} added`)}</b><span class="small muted" style="display:block">${E.i > d.level ? T(`Abgefragt werden sie, sobald du ${name} erreicht hast.`, `They will come up once you reach ${name}.`) : voll ? T('Den Stufentest gibt es, sobald du alle richtig beantwortet hast.', 'The level test opens once you have answered all of them correctly.') : T(`Du kannst sofort damit lernen. Den Stufentest gibt es erst mit allen ${EIGEN_ZAHL}.`, `You can start learning them right away. The level test needs all ${EIGEN_ZAHL}.`)}</span></p>
    ${E.info ? `<p class="info" role="status">${esc(E.info)}</p>` : ''}
    ${E.form ? eigenFormular(E.form) : suche}
    ${E.form || !liste.length ? '' : `<h3>${T('Eingetragen', 'Added')}</h3><div class="treffer">${zeilen}</div>`}
    <p class="note">${T('Wörterbuch: FreeDict, ergänzt für VerbaGo. Es kennt nicht jedes Wort und kann Fehler enthalten.', 'Dictionary: FreeDict, extended for VerbaGo. It does not know every word and may contain mistakes.')}</p>
  </div>`;
}
const deWorte = text => { const da = new Set(); return text.split(/[,;]/).map(wortSauber).filter(w => w && !da.has(norm(w)) && da.add(norm(w))); };
function oeffneEigenForm(form){ S.eigen.form = { id:0, worte:[], ...form }; S.eigen.info = ''; S.eigen.loesch = 0; render(); eigenAbgleich(); document.getElementById('eigenForm').scrollIntoView({ block:'nearest' }); }
/* Angetippte Vorschläge und das Geschlecht passen immer zu dem, was in den Feldern steht */
function eigenAbgleich(){
  const f = document.getElementById('eigenForm'), da = deWorte(f.de.value);
  $app.querySelectorAll('.wortwahl').forEach(b => b.setAttribute('aria-pressed', String(da.some(w => norm(w) === norm(b.dataset.wort)))));
  document.getElementById('eG').textContent = gText(wortSauber(f.pt.value), da);
}
function eigenKlick(act, t){
  const E = S.eigen, st = STUFEN[E.i], id = Number(t.dataset.id);
  if(act === 'eigenwahl'){
    const x = E.treffer[Number(t.dataset.nr)], formen = suchformen(E.such), genau = x.worte.find(w => formen.includes(suchform(w))) || x.worte[0];
    oeffneEigenForm({ pt:x.pt, de:genau, worte:x.worte.slice(0, 12) });
  }
  else if(act === 'eigenselbst'){
    // das Getippte mitnehmen: groß oder mit Umlaut ist es wohl Deutsch, das andere Feld bekommt den Cursor
    const w = wortSauber(E.such), de = !!w && T(w[0] !== w[0].toLowerCase() || /[äöüß]/i.test(w), !/[áâãàéêíóôõúç]/i.test(w));
    oeffneEigenForm({ pt:de ? '' : w, de:de ? w : '' }); document.getElementById(de ? 'ePt' : 'eDe').focus();
  }
  else if(act === 'eigenwort'){
    const feld = document.getElementById('eDe'), w = t.dataset.wort, da = deWorte(feld.value), ohne = da.filter(x => norm(x) !== norm(w));
    if(ohne.length === da.length && da.length >= EIGEN_MAX_DE) return showErr('eigenErr', T(`Höchstens ${EIGEN_MAX_DE} Übersetzungen. Tippe zuerst eine andere weg.`, `At most ${EIGEN_MAX_DE} translations. Remove another one first.`));
    feld.value = (ohne.length < da.length ? ohne : [...da, w]).join(', '); showErr('eigenErr', ''); eigenAbgleich();
  }
  else if(act === 'eigenzu'){ E.form = null; render(); }
  else if(act === 'eigensucheweg'){ E.such = ''; const f = document.getElementById('eigenSuche'); f.value = ''; erneuereEigenSuche(); f.focus(); }
  else if(act === 'eigenaendern'){ const e = eigenListe().find(x => x.id === id); oeffneEigenForm({ id, pt:e.pt, de:e.schreib.join(', ') }); }
  else if(act === 'eigenfrage' || act === 'eigenwegnein'){ E.loesch = act === 'eigenfrage' ? id : 0; E.info = ''; render(); $app.querySelector(`[data-act=${E.loesch ? 'eigenwegnein' : 'eigenfrage'}][data-id="${id}"]`).focus(); }
  else if(act === 'eigenweg'){
    const d = data(), e = eigenListe().find(x => x.id === id);
    d.eigene[st.name] = eigenListe().filter(x => x.id !== id); if(d.eselsbruecken[id]) d.eselsbruecken[id] = '';
    eigeneGeaendert(st); E.loesch = 0; E.info = T(`„${e.pt}“ ist gelöscht.`, `“${e.pt}” has been deleted.`); render();
  }
}
function speichereEigene(f){
  const d = data(), E = S.eigen, st = STUFEN[E.i], F = E.form, pt = wortSauber(f.pt.value), schreib = deWorte(f.de.value), falsch = [pt, ...schreib].find(w => w && !wortGut(w));
  const err = text => showErr('eigenErr', text);
  if(!pt) return err(T('Trage das portugiesische Wort ein.', 'Enter the Portuguese word.'));
  if(!schreib.length) return err(T('Trage mindestens eine Übersetzung ein.', 'Enter at least one translation.'));
  if(schreib.length > EIGEN_MAX_DE) return err(T(`Höchstens ${EIGEN_MAX_DE} Übersetzungen.`, `At most ${EIGEN_MAX_DE} translations.`));
  if(falsch) return err(T(`„${falsch}“ geht nicht. Erlaubt sind Buchstaben, Leerzeichen, Bindestrich und Apostroph, höchstens ${EIGEN_LAENGE} Zeichen.`, `“${falsch}” does not work. Letters, spaces, hyphens and apostrophes are allowed, at most ${EIGEN_LAENGE} characters.`));
  const da = schonDa(pt, F.id); if(da) return err(T(`„${pt}“ gibt es schon in ${da}.`, `“${pt}” is already in ${da}.`));
  const liste = eigenListe(), alt = liste.find(x => x.id === F.id);
  /* Ohne geladenes Wörterbuch bleibt beim Ändern das bisherige Geschlecht, solange das portugiesische Wort gleich ist */
  const e = { id:F.id, pt, g:!Array.isArray(WB[SPRACHE]) && alt && norm(alt.pt) === norm(pt) ? alt.g : findeG(pt, schreib), schreib };
  if(F.id) d.eigene[st.name] = liste.map(x => x.id === F.id ? e : x);
  else{
    if(liste.length >= EIGEN_ZAHL) return err(T('Diese Stufe ist voll.', 'This level is full.'));
    for(e.id = (E.i + 1) * 100 + 1; liste.some(x => x.id === e.id);) e.id++;
    d.eigene[st.name] = [...liste, e];
  }
  eigeneGeaendert(st); E.form = null; E.such = ''; E.info = F.id ? T(`„${pt}“ ist gespeichert.`, `“${pt}” has been saved.`) : T(`„${pt}“ ist eingetragen.`, `“${pt}” has been added.`);
  render(); const s = document.getElementById('eigenSuche'); if(s && !F.id) s.focus();
}

/* ---------- WORT DES TAGES ----------
   Jeden Tag ein schon gelerntes portugiesisches Wort zum Erraten, Buchstabe für Buchstabe (Kachel auf der Übersicht).
     d.wort = { tag, id, versuche:["casar", …], tipp:true, alt:[ids der letzten Tage] }
   Zur Auswahl stehen Vokabeln, die schon abgefragt wurden und aus einem einzigen Wort mit WORT_MIN bis WORT_MAX Buchstaben bestehen. Pronomen, Endungen und eigene Vokabeln
   (die kann man mitten am Tag ändern) kommen nicht vor. Welche es ist, ergibt sich aus Datum und id, damit Handy und PC möglichst dasselbe Wort haben.
   Akzente und ç muss man nicht tippen, in den aufgedeckten Feldern stehen sie richtig da. Jede Buchstabenfolge zählt als Versuch, es muss kein echtes Wort sein.
   Das Spiel zählt nicht als Frage: Status, Abstände, Fehler-Speicher, Lernzeit und Pastéis bleiben, wie sie sind. */
const WORT_MIN = 4, WORT_MAX = 8, WORT_VERSUCHE = 6, WORT_TIPP_NACH = 3, WORT_AB = 5; // WORT_TIPP_NACH = nach so vielen Versuchen gibt es den Tipp, WORT_AB = so viele passende Wörter braucht es mindestens
const WORT_RE = new RegExp(`^\\p{L}{${WORT_MIN},${WORT_MAX}}$`, 'u'), WORT_ALT = 60; // so viele frühere Wörter merkt sich das Konto
const grundform = s => ohneAkzent(s.toLowerCase());
function baueWort(d){
  const w = d.wort || {}, liste = x => Array.isArray(x) ? x : [];
  return { tag:TAG_RE.test(w.tag) ? w.tag : '', id:Number(w.id) || 0, versuche:liste(w.versuche).filter(x => /^[a-z]+$/.test(x)).slice(0, WORT_VERSUCHE), tipp:w.tipp === true, alt:liste(w.alt).filter(Number.isInteger).slice(-WORT_ALT) };
}
const wortVon = w => VOCAB.find(v => v.id === w.id);
const wortZeichen = w => [...ptOf(wortVon(w)).toLowerCase().normalize('NFC')];
const wortGeloest = w => w.versuche.includes(grundform(ptOf(wortVon(w))));
const wortFertig = w => wortGeloest(w) || w.versuche.length >= WORT_VERSUCHE;
/* Fester Zufallswert aus einem Text */
function streuwert(text){
  let h = 2166136261;
  for(const z of text) h = Math.imul(h ^ z.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
  return (h ^ h >>> 16) >>> 0;
}
/* Der Stand für heute: das angefangene Wort oder ein neues (noch nicht gespeichert). null = noch zu wenige passende Wörter gelernt */
function wortHeute(d){
  const tag = heutigerTag(), v = wortVon(d.wort);
  if(d.wort.tag === tag && v && d.wort.versuche.every(x => x.length === ptOf(v).length)) return d.wort;
  const pool = STUFEN.filter(st => !st.eigene).flatMap(st => st.vokabeln).filter(x => !x.gruppe && !x.p && WORT_RE.test(ptOf(x)) && !istNeu(d, x.id));
  if(pool.length < WORT_AB) return null;
  const alt = new Set(d.wort.alt.slice(-Math.floor(pool.length / 2))); // höchstens die Hälfte fällt weg, dann kommen die ältesten wieder
  const wert = x => streuwert(tag + ':' + x.id), neu = pool.filter(x => !alt.has(x.id)).reduce((a, b) => wert(b) < wert(a) ? b : a);
  return { tag, id:neu.id, versuche:[], tipp:false, alt:[...d.wort.alt.filter(id => id !== neu.id), neu.id].slice(-WORT_ALT) };
}
/* Vergleicht einen Versuch mit dem Wort: 'da' = richtige Stelle, 'woanders' = kommt an anderer Stelle vor, 'nicht' = kommt nicht (noch einmal) vor */
function wortFarben(versuch, loesung){
  const a = [...versuch], b = [...loesung], rest = b.filter((z, i) => a[i] !== z);
  return a.map((z, i) => {
    if(z === b[i]) return 'da';
    const k = rest.indexOf(z); if(k < 0) return 'nicht';
    rest.splice(k, 1); return 'woanders';
  });
}
function wortFeld(d){ // Kachel auf der Übersicht
  const w = wortHeute(d), n = w ? w.versuche.length : 0;
  const stand = !w ? T('Lerne erst noch ein paar Wörter', 'Learn a few more words first') : wortGeloest(w) ? T('Heute erraten', 'Solved today') : wortFertig(w) ? T('Morgen gibt es ein neues', 'A new one tomorrow') : n ? T(`${n} von ${WORT_VERSUCHE} Versuchen`, `${n} of ${WORT_VERSUCHE} tries`) : T('Heute noch offen', 'Still to solve today');
  return `<button class="spiel" type="button" data-act="wort"${w ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="8" height="7" rx="1.6"/><rect x="13.5" y="4" width="8" height="7" rx="1.6"/><rect class="voll" x="2.5" y="13.5" width="8" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="8" height="7" rx="1.6"/></svg><span><b>${T('Wort des Tages', 'Word of the day')}</b><small>${stand}</small></span></button>`;
}
function zeigeWort(){
  const w = wortHeute(S.data); if(!w) return;
  if(w !== S.data.wort){ S.data.wort = w; persist(); }
  S.wortTippt = ''; S.view = 'wort'; render(); scrollTo(0, 0);
  const k = $app.querySelector('.wortkarte'); if(k.getBoundingClientRect().bottom > innerHeight) k.scrollIntoView(); // am Handy passen Gitter und Tasten so zusammen ins Bild
}
const WORT_ART = { da:['richtige Stelle', 'right place'], woanders:['andere Stelle', 'different place'], nicht:['kommt nicht vor', 'not in the word'] };
function wortGitter(){
  const w = S.data.wort, zeichen = wortZeichen(w), loesung = grundform(zeichen.join(''));
  return Array.from({ length:WORT_VERSUCHE }, (_, r) => {
    const versuch = w.versuche[r];
    if(versuch){
      const farben = wortFarben(versuch, loesung);
      return `<div class="wortzeile" role="img" aria-label="${T('Versuch', 'Try')} ${r + 1}: ${[...versuch].map((z, i) => `${z.toUpperCase()} ${T(...WORT_ART[farben[i]])}`).join(', ')}">${[...versuch].map((z, i) => `<span class="${farben[i]}">${esc(farben[i] === 'da' ? zeichen[i] : z)}</span>`).join('')}</div>`;
    }
    const jetzt = r === w.versuche.length && !wortFertig(w), text = jetzt ? S.wortTippt : '';
    return `<div class="wortzeile${jetzt ? ' jetzt' : ''}"${jetzt ? ` role="img" aria-label="${T('Deine Eingabe', 'Your input')}: ${text.toUpperCase() || T('leer', 'empty')}"` : ' aria-hidden="true"'}>${zeichen.map((_, i) => `<span${text[i] ? ' class="getippt"' : ''}>${text[i] || ''}</span>`).join('')}</div>`;
  }).join('');
}
/* Eigene Tastatur, damit am Handy nichts aufklappt. Jede Taste trägt die beste Farbe, die ihr Buchstabe bisher hatte */
function wortTasten(){
  const w = S.data.wort, loesung = grundform(ptOf(wortVon(w))), art = {};
  w.versuche.forEach(x => wortFarben(x, loesung).forEach((f, i) => { if(f === 'da' || !art[x[i]] || (f === 'woanders' && art[x[i]] === 'nicht')) art[x[i]] = f; }));
  const taste = z => `<button type="button" data-act="worttaste" data-z="${z}" class="${art[z] || ''}" aria-label="${z.toUpperCase()}${art[z] ? ', ' + T(...WORT_ART[art[z]]) : ''}">${z}</button>`;
  return T('qwertzuiop asdfghjkl yxcvbnm', 'qwertyuiop asdfghjkl zxcvbnm').split(' ').map((reihe, i) => `<div>${i === 2 ? `<button type="button" class="breit" data-act="wortok">${T('Prüfen', 'Check')}</button>` : ''}${[...reihe].map(taste).join('')}${i === 2 ? `<button type="button" class="breit" data-act="wortweg" aria-label="${T('Letzten Buchstaben löschen', 'Delete last letter')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg></button>` : ''}</div>`).join('');
}
/* Die Übersetzung. Bei Wörtern mit zwei Formen (vermelho, vermelha) ist immer die männliche gesucht */
const wortSinn = v => esc(anzeigeDe(v)) + (v.w ? ` <span class="muted">${T('(männliche Form)', '(masculine form)')}</span>` : '');
function wortTipp(){
  const w = S.data.wort, fehlt = WORT_TIPP_NACH - w.versuche.length;
  return w.tipp ? `<p class="worttipp"><b>${T('Tipp', 'Hint')}:</b> ${wortSinn(wortVon(w))}</p>`
    : fehlt > 0 ? `<p class="small muted">${T(`Nach ${WORT_TIPP_NACH} Versuchen kannst du dir die Übersetzung als Tipp zeigen lassen.`, `After ${WORT_TIPP_NACH} tries you can see the translation as a hint.`)}</p>`
    : `<button class="btn ghost flach" type="button" data-act="worttipp">${T('Tipp: Übersetzung zeigen', 'Hint: show the translation')}</button>`;
}
function wortEnde(){
  const w = S.data.wort, v = wortVon(w), n = w.versuche.length, s = waehleSatz(v);
  return `<div class="result ${wortGeloest(w) ? 'ok' : 'bad'}" id="wortEnde" tabindex="-1">${wortGeloest(w) ? T(`Erraten im ${n}. Versuch!`, `Solved on try ${n}!`) : T('Diesmal nicht erraten.', 'Not this time.')}</div>
    <div class="mitlaut"><div><div class="word" lang="pt">${ptLoesung(v)}</div><p class="bedeutung">${esc(anzeigeDe(v))}</p></div>${laut(v)}</div>
    ${satzFeld(s, v)}
    <p class="muted">${T('Morgen gibt es ein neues Wort.', 'There will be a new word tomorrow.')}</p>
    <button class="btn" type="button" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>`;
}
function viewWort(){
  const w = S.data.wort, fertig = wortFertig(w), probe = (art, text) => `<span><i class="${art}"></i>${text}</span>`;
  return `${topbar()}
  <div class="card wortkarte">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2>${T('Wort des Tages', 'Word of the day')}</h2>${fertig ? '' : `<button class="btn ghost small" type="button" data-act="home" style="flex:none">${T('Beenden', 'Quit')}</button>`}</div>
    ${fertig ? '' : `<p class="muted small">${T(`Errate ein gelerntes portugiesisches Wort mit ${wortZeichen(w).length} Buchstaben. Akzente musst du nicht tippen.`, `Guess a Portuguese word you have learned. It has ${wortZeichen(w).length} letters, no need to type accents.`)}</p>`}
    <div class="wortgitter" id="wortGitter" style="--l:${wortZeichen(w).length}">${wortGitter()}</div>
    ${fertig ? wortEnde() : `<p class="wortlegende small muted">${probe('da', T('richtige Stelle', 'right place'))}${probe('woanders', T('andere Stelle', 'different place'))}${probe('nicht', T('kommt nicht vor', 'not in the word'))}</p>
    <div id="wortTipp">${wortTipp()}</div>
    <p class="wortmeldung small" id="wortMeldung" role="status"></p>
    <div class="worttasten" id="wortTasten" role="group" aria-label="${T('Buchstaben', 'Letters')}">${wortTasten()}</div>`}
  </div>`;
}
/* Eingabe, von den Tasten auf dem Bildschirm oder einer echten Tastatur. Es wird nur das Gitter erneuert, damit der Fokus auf den Tasten bleibt */
function wortTippe(z){
  const n = wortZeichen(S.data.wort).length;
  S.wortTippt = z ? (S.wortTippt + z).slice(0, n) : S.wortTippt.slice(0, -1);
  document.getElementById('wortGitter').innerHTML = wortGitter(); document.getElementById('wortMeldung').textContent = '';
}
function wortPruefe(){
  const w = S.data.wort, x = S.wortTippt, n = wortZeichen(w).length, melde = text => { document.getElementById('wortMeldung').textContent = text; };
  if(x.length < n) return melde(T(`Das Wort hat ${n} Buchstaben.`, `The word has ${n} letters.`));
  if(w.versuche.includes(x)) return melde(T('Das hast du schon probiert.', 'You have already tried that.'));
  w.versuche.push(x); S.wortTippt = ''; persist();
  if(wortFertig(w)){ render(); document.getElementById('wortEnde').focus({ preventScroll:true }); return; }
  const aktiv = document.activeElement, wahl = aktiv && aktiv.closest('#wortTasten') ? `[data-act=${aktiv.dataset.act}]` : '';
  document.getElementById('wortGitter').innerHTML = wortGitter(); document.getElementById('wortTasten').innerHTML = wortTasten(); document.getElementById('wortTipp').innerHTML = wortTipp();
  if(wahl) $app.querySelector(wahl).focus({ preventScroll:true });
  const farben = wortFarben(x, grundform(ptOf(wortVon(w)))), zahl = f => farben.filter(y => y === f).length, rest = WORT_VERSUCHE - w.versuche.length;
  melde(T(`${zahl('da')} an der richtigen Stelle, ${zahl('woanders')} an anderer Stelle. Noch ${rest} ${rest === 1 ? 'Versuch' : 'Versuche'}.`, `${zahl('da')} in the right place, ${zahl('woanders')} in a different place. ${rest} ${rest === 1 ? 'try' : 'tries'} left.`));
}
document.addEventListener('keydown', e => {
  if(S.view !== 'wort' || !document.getElementById('wortTasten') || $app.inert || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if(e.key === 'Backspace'){ e.preventDefault(); wortTippe(''); }
  else if(e.key === 'Enter'){ if(e.target.closest('button') || e.repeat) return; e.preventDefault(); wortPruefe(); } // auf einem ausgewählten Knopf drückt Enter diesen Knopf
  else if([...e.key].length === 1 && /^[a-z]$/.test(grundform(e.key))) wortTippe(grundform(e.key));
});

/* ---------- ALS APP INSTALLIEREN ----------
   Chrome, Edge und Android melden selbst, dass die Seite installiert werden kann (beforeinstallprompt), dann gibt es einen Knopf.
   Alle anderen, vor allem das iPhone, können das nur über das Menü des Browsers, dann steht hier der Weg. */
let installieren = null;
const alsApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const istApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function appFeld(){
  if(alsApp()) return '';
  return `<div class="field" id="appFeld"><h3>${T('VerbaGo als App', 'VerbaGo as an app')}</h3>${installieren
    ? `<p class="small muted">${T('Mit eigenem Symbol auf dem Startbildschirm, ohne Browserleiste.', 'With its own icon on your home screen, without the browser bar.')}</p><button class="btn ghost" type="button" data-act="installieren">${T('App installieren', 'Install app')}</button>`
    : `<p class="small muted">${istApple()
      ? T('Tippe im Browser auf „Teilen“ und dann auf „Zum Home-Bildschirm“.', 'Tap “Share” in your browser and then “Add to Home Screen”.')
      : T('Öffne das Menü deines Browsers und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.', 'Open your browser’s menu and choose “Install app” or “Add to home screen”.')}</p>`}</div>`;
}
function erneuereAppFeld(){ const f = document.getElementById('appFeld'); if(f) f.outerHTML = appFeld(); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installieren = e; erneuereAppFeld(); });
addEventListener('appinstalled', () => { installieren = null; const f = document.getElementById('appFeld'); if(f) f.remove(); });
async function appInstallieren(){
  const frage = installieren; if(!frage) return;
  installieren = null; // der Browser erlaubt jede Frage nur einmal
  try{ await frage.prompt(); await frage.userChoice; }catch(e){ console.error(e); }
  erneuereAppFeld();
}
/* Der Service Worker (sw.js) hält die Dateien der App bereit. In Vorschauen ist er nicht erlaubt, dort läuft die Seite ohne ihn */
try{ if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache:'none' }).catch(e => console.warn('Ohne Service Worker:', e.message)); }catch(e){}

/* ---------- ERINNERUNG AN DIE TAGESSERIE (Push-Nachricht am Abend) ----------
   Hier wird nur ein- und ausgeschaltet. Verschickt wird von GitHub aus (.github/erinnerung/senden.mjs), auch wenn die Seite zu ist, und nur wenn der Tag noch nicht zählt.
   Im Konto steht neben „data“ der Ordner „erinnerung“:
     stunde               ab dieser Uhrzeit wird erinnert (gilt für alle Geräte)
     geraete[Kennung]     = { endpoint, p256dh, auth, zone, zuletzt }: Push-Adresse eines Geräts, seine Zeitzone und der Tag der letzten Erinnerung (trägt der Versand ein)
   Der Browser merkt sich pro Konto die Kennung seines Geräts (pv_erinnerung_…). Beim Abmelden wird die Push-Adresse ungültig, beim nächsten Anmelden kommt eine neue dazu. */
const ERINNERUNG_STUNDEN = [17, 18, 19, 20, 21], ERINNERUNG_STUNDE = 19;
const erinnerungKey = id => 'pv_erinnerung_' + id;
const pushMoeglich = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const erinnerungAn = () => !!load(erinnerungKey(S.profile.id)) && pushMoeglich() && Notification.permission === 'granted';
const erinnerungStunde = () => { const h = Number(S.profile.erinnerung.stunde); return ERINNERUNG_STUNDEN.includes(h) ? h : ERINNERUNG_STUNDE; };
const stundeText = h => T(`${h} Uhr`, `${h - 12} pm`);
function erinnerungFeld(fehler = ''){
  if(!PUSH_SCHLUESSEL) return '';
  const an = pushMoeglich() && erinnerungAn();
  return `<div class="field" id="erinnerungFeld"><h3>${T('Erinnerung am Abend', 'Evening reminder')}</h3>
    <p class="small muted">${T('Hast du abends noch nicht genug gelernt, bekommst du eine Nachricht auf dieses Gerät, damit deine Tagesserie nicht reißt.', 'If you have not learned enough by the evening, you get a notification on this device so you do not lose your streak.')}</p>
    ${!pushMoeglich() ? `<p class="note">${istApple() && !alsApp()
      ? T('Auf iPhone und iPad geht das nur in der App: Lege VerbaGo zuerst auf den Home-Bildschirm und öffne es von dort.', 'On iPhone and iPad this only works in the app: add VerbaGo to your home screen first and open it from there.')
      : T('Dieser Browser kann keine Nachrichten anzeigen.', 'This browser cannot show notifications.')}</p>`
    : an ? `<label for="erinnerungStunde">${T('Uhrzeit (ungefähr)', 'Time (approximate)')}</label><select class="bar" id="erinnerungStunde">${ERINNERUNG_STUNDEN.map(h => `<option value="${h}"${h === erinnerungStunde() ? ' selected' : ''}>${stundeText(h)}</option>`).join('')}</select>
    <button class="btn ghost" type="button" data-act="erinnerungaus">${T('Erinnerung ausschalten', 'Turn reminder off')}</button>`
    : `<button class="btn ghost" type="button" data-act="erinnerungan">${T('Erinnerung einschalten', 'Turn reminder on')}</button>`}
    <div class="err" role="alert">${esc(fehler)}</div></div>`;
}
function erneuereErinnerungFeld(fehler, fokus){
  const f = document.getElementById('erinnerungFeld'); if(!f) return;
  f.outerHTML = erinnerungFeld(fehler);
  if(fokus) document.querySelector('#erinnerungFeld [data-act]').focus({ preventScroll:true });
}
/* Meldet dieses Gerät beim Push-Dienst des Browsers an und trägt es im Konto ein */
async function meldeGeraetAn(id){
  if(!await navigator.serviceWorker.getRegistration()) throw new Error('kein Service Worker');
  const push = (await navigator.serviceWorker.ready).pushManager, geraete = S.profile.erinnerung.geraete || {}, bekannt = load(erinnerungKey(id));
  let abo = await push.getSubscription();
  const schluessel = Uint8Array.from(atob(PUSH_SCHLUESSEL.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const andererSchluessel = abo && hex(abo.options.applicationServerKey || []) !== hex(schluessel);
  if(abo && (andererSchluessel || (bekannt && !geraete[bekannt]))){ await abo.unsubscribe(); abo = null; } // der Versand hat die Adresse gelöscht, weil sie nicht mehr ging
  abo = abo || await push.subscribe({ userVisibleOnly:true, applicationServerKey:schluessel });
  const { endpoint, keys } = abo.toJSON(), zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin';
  const kennung = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))).slice(0, 20);
  if(!S.profile || S.profile.id !== id) return; // inzwischen abgemeldet
  if(!geraete[kennung] || geraete[kennung].zone !== zone){
    const neu = { [kennung]:{ endpoint, p256dh:keys.p256dh, auth:keys.auth, zone } };
    if(bekannt && bekannt !== kennung && geraete[bekannt]) neu[bekannt] = null;
    await speichereErinnerung(id, { stunde:erinnerungStunde(), geraete:neu });
  }
  save(erinnerungKey(id), kennung);
}
async function speichereErinnerung(id, teil){
  await B.saveErinnerung(id, teil);
  if(!S.profile || S.profile.id !== id) return;
  const alt = S.profile.erinnerung, geraete = { ...alt.geraete, ...teil.geraete };
  Object.keys(geraete).forEach(k => { if(!geraete[k]) delete geraete[k]; });
  S.profile.erinnerung = { ...alt, ...teil, geraete };
}
async function schalteErinnerungAn(knopf){
  const id = S.profile.id;
  knopf.disabled = true;
  try{
    if(await Notification.requestPermission() !== 'granted') return erneuereErinnerungFeld(T('Dein Browser hat Nachrichten für VerbaGo gesperrt. Erlaube sie in den Einstellungen dieser Website und versuche es dann noch einmal.', 'Your browser is blocking notifications for VerbaGo. Allow them in the settings for this website and then try again.'), true);
    await meldeGeraetAn(id);
    erneuereErinnerungFeld('', true);
  }catch(e){ console.error(e); erneuereErinnerungFeld(T('Das hat nicht geklappt. Prüfe dein Internet und versuche es noch einmal.', 'That did not work. Check your internet and try again.'), true); }
}
async function schalteErinnerungAus(){
  const id = S.profile.id, kennung = load(erinnerungKey(id));
  save(erinnerungKey(id), null); erneuereErinnerungFeld('', true);
  await loescheAbo();
  try{ await speichereErinnerung(id, { geraete:{ [kennung]:null } }); }catch(e){ console.error(e); } // klappt das nicht, räumt der Versand auf
}
/* Ab jetzt kommt auf diesem Gerät nichts mehr an */
async function loescheAbo(){
  try{
    const reg = pushMoeglich() && await navigator.serviceWorker.getRegistration(), abo = reg && await reg.pushManager.getSubscription();
    if(abo) await abo.unsubscribe();
  }catch(e){ console.error(e); }
}
/* Nach jedem Anmelden: Push-Adressen können sich ändern, und auf Reisen ändert sich die Zeitzone */
function frischeErinnerungAuf(){
  if(!PUSH_SCHLUESSEL || !erinnerungAn()) return;
  meldeGeraetAn(S.profile.id).catch(e => console.warn('Erinnerung:', e.message));
}

const rangZeichen = x => `<span class="rangbild" aria-hidden="true"><svg viewBox="0 0 24 24">${x.bild}</svg></span>`;
/* Kostet der nächste Rang Pastéis, steht hier der Knopf zum Bezahlen. Der erste Klick fragt nach (S.kauf), erst der zweite bezahlt */
function rangKaufFeld(r){
  const sperre = kaufSperre(S.data, r.ware), preis = RANG_PREIS[r.ware];
  return `<div class="ware" data-ware="${r.ware}">
        <div class="warentext"><b>${T(`${r.name} werden`, `Become a ${r.name}`)}</b><p class="small muted">${sperre || T(`Du hast alles geschafft. Bezahl einmal ${pastelText(preis)}, dann steigst du auf.`, `You have done everything. Pay ${pastelText(preis)} once to move up.`)}</p></div>
        ${S.kauf === r.ware && !sperre
          ? `<div class="row nachfrage"><button class="btn small" type="button" data-act="kaufen" data-ware="${r.ware}">${T(`${pastelText(preis)} bezahlen`, `Pay ${pastelText(preis)}`)}</button><button class="btn ghost small" type="button" data-act="kaufweg">${T('Abbrechen', 'Cancel')}</button></div>`
          : `<button class="btn ghost small preisknopf" type="button" data-act="kauf" data-ware="${r.ware}" aria-label="${r.name}: ${pastelText(preis)}"${sperre ? ' disabled' : ''}>${preis} ${PASTEL}</button>`}
      </div>`;
}
/* Rang: oben der eigene, darunter was bis zum nächsten fehlt, aufklappbar alle Ränge */
function rangFeld(){
  const d = S.data, n = rangVon(d), r = RAENGE[n], naechster = RAENGE[n + 1];
  return `<div class="field" id="rangFeld">
      <div class="rang">${rangZeichen(r)}<div><span class="small muted">${T('Dein Rang', 'Your rank')}</span><h3 lang="pt">${r.name}</h3></div></div>
      ${naechster ? `<p class="small muted">${T('Für den nächsten Rang', 'To reach the next rank,')} <b lang="pt">${naechster.name}</b>${T(' brauchst du:', ', you need:')}</p>
      <ul class="rangziele">${rangBedingungen(d, naechster).map(b => `<li class="${b.anteil === 1 ? 'da' : ''}"><span>${b.text}</span><span>${b.anteil === 1 ? T('Geschafft', 'Done') : b.stand}</span><i aria-hidden="true"><i style="width:${Math.floor(b.anteil * 100)}%"></i></i></li>`).join('')}</ul>
      ${naechster.ware ? rangKaufFeld(naechster) : ''}`
      : `<p class="small muted">${T('Du hast den höchsten Rang erreicht.', 'You have reached the highest rank.')}</p>`}
      <details class="raenge"><summary>${T('Alle Ränge', 'All ranks')}</summary>
      <ol>${RAENGE.map((x, i) => `<li class="${i > n ? 'zu' : ''}"${i === n ? ' aria-current="true"' : ''}>${rangZeichen(x)}<div><b lang="pt">${x.name}</b><small>${rangBedingungen(d, x).map(b => b.text).join(' · ') || T('Von Anfang an', 'From the start')}</small></div></li>`).join('')}</ol></details>
    </div>`;
}
const medaille = (a, zusatz = '') => `<span class="medaille ${a.farbe}" aria-hidden="true"><i></i><span>${a.text ? `<b>${a.text()}</b>` : `<svg viewBox="0 0 24 24">${a.bild}</svg>`}</span>${zusatz}</span>`;
/* Abzeichen: Was man noch nicht hat, ist blass und hat ein Schloss */
function abzeichenFeld(){
  const liste = ABZEICHEN.map(a => ({ ...a, hat:a.da(S.data) }));
  return `<div class="field" id="abzeichenFeld">
      <h3>${T('Abzeichen', 'Badges')}</h3>
      <p class="small muted">${T(`${liste.filter(a => a.hat).length} von ${liste.length} geschafft`, `${liste.filter(a => a.hat).length} of ${liste.length} earned`)}</p>
      <ul class="abzeichen">${liste.map(a => `<li class="${a.farbe === 'krone' ? 'kroenung' : ''}${a.hat ? '' : ' zu'}">
        ${medaille(a, a.hat ? '' : SCHLOSS)}
        <b>${T(...a.name)}</b><small>${T(...a.info)}</small>${a.hat ? '' : `<span class="nurvorlesen">${T('Noch nicht geschafft', 'Not earned yet')}</span>`}</li>`).join('')}</ul>
    </div>`;
}
/* Monatspokale (Regeln siehe MONATSPOKALE oben): zuerst der Stand für diesen Monat, darunter alle bisherigen, der neueste zuerst */
const pokalBild = () => `<svg class="pokal" viewBox="0 0 64 64" aria-hidden="true"><path class="henkel" d="M18 13H7c0 12 5 18 14 20M46 13h11c0 12-5 18-14 20"/><path class="fuss" d="M28 40h8v8h-8zM22 47h20v5H22z"/><path class="sockel" d="M16 52h32v8H16z"/><path class="kelch" d="M16 7h32v15c0 11-7 19-16 19s-16-8-16-19z"/><path class="glanz" d="M21 12v11c0 5 2 9 5 11.500"/><path class="stern" d="M32 13l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100-5.400-3-5.400 3 1.100-6.100-4.500-4.200 6.100-.8z"/></svg>`;
function pokalFeld(){
  const { tage, pokale, gerissen } = tagesserie(S.data), monat = heutigerTag().slice(0, 7), name = monatText(monat, { month:'long' }), hat = pokale.includes(monat);
  const [j, m] = monat.split('-').map(Number), ende = new Date(j, m, 0, 12).toLocaleDateString(T('de-DE', 'en-GB'), { day:'numeric', month:'long' }), danach = monatText(monatPlus(monat, 1), { month:'long' });
  const moeglich = tage + new Date(j, m, 0, 12).getDate() - Number(heutigerTag().slice(8)) + (heuteGelernt(S.data) ? 0 : 1); // so lang kann die Serie am Monatsende höchstens sein
  const stand = hat ? T(`Geschafft! Der Pokal für ${name} gehört dir.`, `Done! The trophy for ${name} is yours.`)
    : gerissen.has(monat) ? T(`Im ${name} ist deine Serie gerissen. Die nächste Chance auf einen Pokal hast du im ${danach}.`, `Your streak broke in ${name}. Your next chance to win a trophy is in ${danach}.`)
    : moeglich < POKAL_TAGE ? T(`Für ${name} reicht es nicht mehr, denn am ${ende} muss deine Serie mindestens ${POKAL_TAGE} Tage lang sein. Lern weiter, die Tage zählen schon für den Pokal im ${danach}.`, `There is not enough time left for ${name}, because your streak has to be at least ${POKAL_TAGE} days long on ${ende}. Keep learning, the days already count towards the trophy for ${danach}.`)
    : tage >= POKAL_TAGE ? T(`Deine Serie ist schon lang genug. Hält sie bis zum ${ende}, bekommst du den Pokal.`, `Your streak is already long enough. Keep it going until ${ende} to win the trophy.`)
    : tage ? T(`Deine Serie läuft. Hält sie bis zum ${ende} und ist dann mindestens ${POKAL_TAGE} Tage lang, bekommst du den Pokal.`, `Your streak is running. Keep it going until ${ende} and reach at least ${POKAL_TAGE} days by then to win the trophy.`)
    : T(`Fang eine Serie an. Ist sie am ${ende} mindestens ${POKAL_TAGE} Tage lang, bekommst du den Pokal.`, `Start a streak. If it is at least ${POKAL_TAGE} days long on ${ende}, you win the trophy.`);
  return `<div class="field" id="pokalFeld">
      <h3>${T('Monatspokale', 'Monthly trophies')}</h3>
      <div class="pokalstand${hat ? '' : ' offen'}">${pokalBild()}<div><b>${monatText(monat)}</b><p class="small">${stand}</p></div></div>
      ${pokale.length ? `<ul class="pokale" aria-label="${T('Deine Pokale', 'Your trophies')}">${[...pokale].reverse().map(x => `<li>${pokalBild()}<b>${monatText(x, { month:'long' })}</b><small>${x.slice(0, 4)}</small></li>`).join('')}</ul>` : ''}
      <p class="small muted">${T(`Am Ende des Monats muss deine Serie mindestens ${POKAL_TAGE} Tage lang sein, Tage aus dem Monat davor zählen mit. Reißt sie, gibt es für diesen Monat keinen Pokal mehr, auch wenn du danach eine neue anfängst. Tage, die eine Rettungsflamme rettet, lassen sie nicht reißen, machen sie aber auch nicht länger.`, `At the end of the month your streak has to be at least ${POKAL_TAGE} days long, and days from the month before count too. If it breaks, there is no trophy for that month any more, even if you start a new one afterwards. Days saved by a rescue flame do not break it, but they do not make it longer either.`)}</p>
    </div>`;
}
const rekordZeichen = x => `<span class="rangbild" aria-hidden="true"><svg viewBox="0 0 24 24">${x.bild}</svg></span>`;
function rekordFeld(){
  return `<div class="field" id="rekordFeld">
      <h3>${T('Deine Rekorde', 'Your records')}</h3>
      <p class="small muted">${T('Deine besten Werte an einem Tag und in der Blitzrunde.', 'Your best results in one day and in the lightning round.')}</p>
      <ul class="rekorde">${[...REKORDE, BLITZ_REKORD].map(x => { const r = S.data.rekorde[x.id]; return `<li${x === BLITZ_REKORD ? ' class="ganz"' : ''}>${rekordZeichen(x)}<b>${r ? x.text(r.wert) : `<span aria-hidden="true">–</span><span class="nurvorlesen">${T('Noch kein Rekord', 'No record yet')}</span>`}</b><small>${T(...x.name)}</small></li>`; }).join('')}</ul>
      <p class="small muted">${T(`Bei den falschen Antworten gelten nur Tage mit mindestens ${TAG_MS / 60000} Minuten und ${TAG_RICHTIG} richtigen Antworten, und erst, wenn der Tag vorbei ist.`, `For wrong answers, only days with at least ${TAG_MS / 60000} minutes and ${TAG_RICHTIG} right answers count, and only once the day is over.`)}</p>
    </div>`;
}
function viewAccount(){
  return `${topbar()}
  <div class="card">
    <h2>${T('Konto', 'Account')}</h2>
    ${rangFeld()}
    <dl class="kv"><dt>Name</dt><dd>${esc(S.profile.name)}</dd><dt>${T('E-Mail', 'Email')}</dt><dd>${esc(S.profile.email)}</dd><dt>${T('Gesamte Lernzeit', 'Total learning time')}</dt><dd>${lernzeitText(S.data.lernzeit)}</dd><dt>${T('Fragen beantwortet', 'Questions answered')}</dt><dd>${S.data.right + S.data.miss}</dd><dt>${T('Davon richtig', 'Of these right')}</dt><dd>${S.data.right}</dd><dt>${T('Davon falsch', 'Of these wrong')}</dt><dd>${S.data.miss}</dd><dt>${T('Lerntage insgesamt', 'Learning days in total')}</dt><dd>${anzahlLerntage(S.data)}<div class="heute">${heuteGelernt(S.data) ? T('Geschafft, der Tag zählt', 'Done, today counts') : tagFehlt(S.data)}</div></dd></dl>
    <p class="small muted">${T(`Ein Tag verlängert deine Serie, wenn du mindestens ${TAG_MS / 60000} Minuten lernst und mindestens ${TAG_RICHTIG} Fragen richtig beantwortest.`, `A day extends your streak if you learn for at least ${TAG_MS / 60000} minutes and answer at least ${TAG_RICHTIG} questions correctly.`)} ${T(`Ab ${FLAMME_MS / 60000} Minuten und ${FLAMME_RICHTIG} richtigen Antworten an einem Tag bekommst du zusätzlich eine Rettungsflamme. Sie rettet deine Serie automatisch, wenn du einen Tag auslässt. Du kannst höchstens ${FLAMMEN_MAX} sammeln.`, `With at least ${FLAMME_MS / 60000} minutes and ${FLAMME_RICHTIG} right answers in one day you also get a rescue flame. It saves your streak automatically if you miss a day. You can collect up to ${FLAMMEN_MAX}.`)}</p>
    <button class="btn ghost kalenderknopf" type="button" data-act="kalender">${KALENDERBILD}${T('Kalender ansehen', 'Open calendar')}</button>
    <button class="btn ghost kalenderknopf" type="button" data-act="rueckblick">${RUECKBLICK_BILD}${T('Wochenrückblick ansehen', 'Open week in review')}</button>
    ${rekordFeld()}
    ${pokalFeld()}
    ${abzeichenFeld()}
    ${erinnerungFeld()}
    ${sprachFeld()}
    <div class="field"><label for="sexSel">${T('Ich bin', 'I am')}</label><select class="bar" id="sexSel" name="sex"><option value="m" ${S.data.sex!=='f'?'selected':''}>${T('männlich', 'male')}</option><option value="f" ${S.data.sex==='f'?'selected':''}>${T('weiblich', 'female')}</option></select>
    <p class="small muted">${T('Das bestimmt, ob du „obrigado“ (Mann) oder „obrigada“ (Frau) lernst.', 'This decides whether you learn “obrigado” (man) or “obrigada” (woman).')}</p></div>
    ${bildFeld()}
    ${appFeld()}
    ${einstufungFrei(S.data) ? `<div class="field"><h3>${T('Einstufungstest', 'Placement test')}</h3><button class="btn ghost" type="button" data-act="einstufung">${T('Leichte Stufen überspringen', 'Skip easy levels')}</button></div>` : ''}
    <div class="field"><h3>Tutorial</h3><button class="btn ghost" type="button" data-act="tutorial">${T('Tutorial noch einmal ansehen', 'Watch the tutorial again')}</button></div>
    <p class="note">${T('Dein Passwort kann hier nicht angezeigt werden, weil es nirgends im Klartext gespeichert ist. Wenn du es vergisst, nutze „Passwort vergessen“ bei der Anmeldung.', 'Your password cannot be shown here because it is not stored in readable form anywhere. If you forget it, use “Forgot your password?” on the login page.')}</p>
    <div class="danger-zone">
      <h3>${T('Konto löschen', 'Delete account')}</h3>
      <p class="small muted">${T('Dabei werden dein Konto, dein Fortschritt und dein Fehler-Speicher endgültig gelöscht. Das kann nicht rückgängig gemacht werden.', 'This permanently deletes your account, your progress and your mistake list. It cannot be undone.')}</p>
      ${S.confirmDelete ? `
      <form id="deleteForm" class="bars" novalidate>
        ${pwField('dp', 'password', 'current-password', T('Passwort zur Bestätigung', 'Password to confirm'))}
        <div class="err" id="deleteErr" role="alert">${esc(S.err)}</div>
        <div class="row">
          <button class="btn danger solid" type="submit" ${S.busy?'disabled':''}>${T('Endgültig löschen', 'Delete permanently')}</button>
          <button class="btn ghost" type="button" data-act="canceldelete">${T('Abbrechen', 'Cancel')}</button>
        </div>
      </form>` : `<button class="btn danger" data-act="askdelete">${T('Konto löschen …', 'Delete account …')}</button>`}
    </div>
    <button class="btn ghost" data-act="home">${T('Zurück', 'Back')}</button>
  </div>`;
}

/* Seite „Wochenrückblick“, Regeln siehe oben bei WOCHENRÜCKBLICK */
const RUECKBLICK_WOERTER = 12; // so viele Wörter stehen gleich da, der Rest klappt auf
const RUECKBLICK_BILD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5h17M6 17v-4M10 17V8M14 17v-6M18 17V4"/></svg>';
function zeigeRueckblick(){
  const d = data();
  if(rueckblickNeu(d)){ d.rueckblick.gesehen = rueckblickWoche()[6]; persist(); }
  S.view = 'rueckblick'; render(); scrollTo(0, 0); $app.querySelector('#rueckblickTitel').focus({ preventScroll:true });
}
function viewRueckblick(){
  const d = data(), tage = rueckblickWoche(), [montag, sonntag] = [tage[0], tage[6]];
  const datum = (tag, teile = { day:'numeric', month:'long' }) => new Date(tag + 'T12:00').toLocaleDateString(T('de-DE', 'en-GB'), teile);
  const kopf = `<h2 id="rueckblickTitel" tabindex="-1">${T('Dein Wochenrückblick', 'Your week in review')}</h2>`;
  const knoepfe = `<div class="actions"><button class="btn" data-act="learn">${T('Weiterlernen', 'Keep learning')}</button><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>`;
  if(!rueckblickDa(d)){
    const tag = datum(heutigerTag(new Date(heutigerTag() + 'T12:00').getDay() - 7), { weekday:'long', day:'numeric', month:'long' });
    return `${topbar()}
  <div class="card rueckblick">${kopf}
    <p>${T(`Deinen ersten Rückblick gibt es am ${tag}. Danach kommt jeden Sonntag ein neuer.`, `You get your first review on ${tag}. After that there is a new one every Sunday.`)}</p>
    ${knoepfe}
  </div>`;
  }
  const ms = liste => liste.reduce((n, t) => n + kalenderTag(d, t).ms, 0), in_ = tag => tag >= montag && tag <= sonntag;
  const antworten = tage.map(t => d.antworten[t]).filter(Boolean), richtig = antworten.reduce((n, a) => n + a.richtig, 0), alle = antworten.reduce((n, a) => n + a.richtig + a.falsch, 0);
  const vorher = rueckblickWoche(1), zeit = ms(tage), zeitVorher = ms(vorher), lerntage = tage.filter(t => d.lerntage[t]).length;
  const { gerettet } = tagesserie(d), da = eintraege(d).filter(e => vokabel(e.id));
  const neu = da.filter(e => in_(e.erst)).sort((a, b) => a.erst < b.erst ? -1 : a.erst > b.erst ? 1 : 0);
  const fehler = e => e.verlauf.split('f').length - 1;
  const schwer = da.filter(e => schwierigkeit(e) === 'schwer').sort((a, b) => fehler(b) / b.verlauf.length - fehler(a) / a.verlauf.length || fehler(b) - fehler(a));
  const silber = STUFEN.filter((st, i) => i >= d.einstufung.zahl && d.zeiten[st.name].silber && in_(tagVon(new Date(d.zeiten[st.name].silber))));
  const istGold = id => !!d.gold[stufeVon(vokabel(id))];
  const chip = (e, stand) => { const v = vokabel(e.id); return `<span class="chip ${stand ? 'miss' : 'got'}"><b>${esc(ptBeide(v))}</b>${gen(v)}${person(v)} ${istGold(e.id) ? esc(woerter(v).join(', ')) + ' ' : ''}${stand ? `<small>${stand}</small> ` : ''}${laut(v, true)}</span>`; };
  const woerterFeld = (liste, stand = () => '') => {
    const chips = l => `<div class="chips">${l.map(e => chip(e, stand(e))).join('')}</div>`, rest = liste.slice(RUECKBLICK_WOERTER);
    return chips(liste.slice(0, RUECKBLICK_WOERTER)) + (rest.length ? `<details><summary>${T(`${rest.length} weitere ansehen`, `See ${rest.length} more`)}</summary>${chips(rest)}</details>` : '');
  };
  const zahl = (wert, name) => `<li><b>${wert}</b><small>${name}</small></li>`;
  return `${topbar()}
  <div class="card rueckblick">
    <div>${kopf}<p class="muted">${datum(montag)} ${T('bis', 'to')} ${datum(sonntag, { day:'numeric', month:'long', year:'numeric' })}</p></div>
    ${gelerntAm(d, tage) ? '' : `<p>${T('In dieser Woche hast du nicht gelernt.', 'You did not learn in this week.')}</p>`}
    <div class="kalender">${wochentage()}<ol>${tage.map(t => kalenderKasten(d, t, gerettet.has(t)).html).join('')}</ol></div>
    <ul class="rekorde">
      ${zahl(lernzeitText(zeit), zeitVorher ? T(`gelernt, in der Woche davor ${lernzeitText(zeitVorher)}`, `learned, ${lernzeitText(zeitVorher)} the week before`) : T('gelernt', 'learned'))}
      ${zahl(T(`${lerntage} von 7`, `${lerntage} of 7`), T('Lerntage geschafft', 'learning days done'))}
      ${zahl(alle, alle === 1 ? T('Frage beantwortet', 'question answered') : T('Fragen beantwortet', 'questions answered'))}
      ${zahl(alle ? `${Math.floor(richtig / alle * 100)} %` : '–', T('davon richtig', 'of these right'))}
    </ul>
    ${d.rueckblick.ab > montag && !(S.profile.seit >= d.rueckblick.ab) ? `<p class="small muted">${T(`Fragen und neue Wörter werden erst seit dem ${datum(d.rueckblick.ab)} für den Rückblick gezählt. Ab nächster Woche ist er vollständig.`, `Questions and new words have only been counted for the review since ${datum(d.rueckblick.ab)}. From next week it will be complete.`)}</p>` : ''}
    ${silber.length ? `<p class="geschafft">${T('Silber-Test bestanden', 'Silver test passed')}: <b>${silber.map(st => esc(stufenName(st))).join(', ')}</b></p>` : ''}
    <section><h3>${T('Neu dazugekommen', 'New this week')}${neu.length ? ` (${neu.length})` : ''}</h3>
      ${neu.length ? woerterFeld(neu) : `<p class="muted">${T('In dieser Woche kamen keine neuen Wörter dazu.', 'There were no new words this week.')}</p>`}</section>
    <section><h3>${T('Noch schwer für dich', 'Still hard for you')}${schwer.length ? ` (${schwer.length})` : ''}</h3>
      ${schwer.length ? `<p class="small muted">${T('Diese Wörter waren zuletzt oft falsch. Beim Lernen kommen sie von selbst öfter dran.', 'You often got these words wrong lately. They come up more often by themselves while you learn.')}</p>${woerterFeld(schwer, e => T(`${fehler(e)} von ${e.verlauf.length} falsch`, `${fehler(e)} of ${e.verlauf.length} wrong`))}` : `<p class="muted">${T('Zurzeit ist kein Wort schwer für dich. Stark!', 'No word is hard for you right now. Great!')}</p>`}</section>
    ${[...neu, ...schwer].every(e => istGold(e.id)) ? '' : `<p class="small muted">${T('Die Übersetzung steht dabei, sobald die Stufe eines Worts Gold ist.', 'The translation is shown once the level of a word is gold.')}</p>`}
    ${knoepfe}
  </div>`;
}

/* ---------- KALENDER ----------
   Zeigt immer einen Monat und an jedem Tag die Lernzeit in Minuten (d.lernzeiten). Je länger, desto kräftiger das Blau, ab KALENDER_VOLL so stark wie möglich.
   Der erste Monat ist der, in dem das Konto erstellt wurde, der letzte der aktuelle. In die Zukunft kann man nicht blättern.
   S.monat = angezeigter Monat, z. B. "2026-12".
   Vor dem Kalender wurde nur gespeichert, ob ein Tag zählt (d.lerntage) und ob es eine Rettungsflamme gab (d.doppeltage). Solche Tage zeigen „5+“ oder „10+“.
   Tage, an denen eine Rettungsflamme die Serie gerettet hat, zeigen die Flamme. Wurde an so einem Tag etwas gelernt, aber zu wenig, stehen auch die Minuten da. */
const KALENDERBILD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 2.5V7M16 2.5V7"/></svg>';
const KALENDER_VOLL = 200 * 60000, KALENDER_HELL = [226, 238, 252], KALENDER_STARK = [0, 58, 214];
/* Hintergrund und Schrift eines Tages. Der Exponent unter 1 macht auch kurze Zeiten (20 oder 40 Minuten) gut unterscheidbar */
function kalenderFarbe(ms){
  const t = Math.pow(Math.min(1, ms / KALENDER_VOLL), .65), farbe = KALENDER_HELL.map((h, i) => Math.round(h + (KALENDER_STARK[i] - h) * t));
  const [r, g, b] = farbe.map(x => { x /= 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
  return `background:rgb(${farbe.join(',')});color:${.2126 * r + .7152 * g + .0722 * b < .183 ? '#fff' : '#000'}`; // die Schrift, die besser zu lesen ist
}
/* { ms, genau } für einen Tag, genau = false bei Tagen aus der Zeit vor dem Kalender */
function kalenderTag(d, tag){
  if(d.lernzeiten[tag]) return { ms:d.lernzeiten[tag], genau:true };
  return { ms:d.doppeltage[tag] ? FLAMME_MS : d.lerntage[tag] ? TAG_MS : 0, genau:false };
}
const RETTFLAMME = `<i class="rettflamme">${FLAMME}</i>`;
/* Das Feld eines Tages, im Kalender und im Wochenrückblick. platz = zusätzliches CSS */
function kalenderKasten(d, tag, flammenTag, platz = ''){
  const { ms, genau } = kalenderTag(d, tag), min = Math.floor(ms / 60000), heute = tag === heutigerTag();
  const name = new Date(tag + 'T12:00').toLocaleDateString(T('de-DE', 'en-GB'), { weekday:'long', day:'numeric', month:'long' });
  const text = `${name}: ${!ms ? T('nichts gelernt', 'no learning') : genau ? lernzeitText(ms) : T(`mindestens ${min} Min.`, `at least ${min} min`)}${flammenTag ? T(', Rettungsflamme eingesetzt', ', rescue flame used') : ''}`;
  const html = `<li class="${heute ? 'heutetag' : ''}" style="${platz}${ms ? kalenderFarbe(ms) : ''}" title="${text}"${heute ? ' aria-current="date"' : ''}><span class="nurvorlesen">${text}</span><b aria-hidden="true">${Number(tag.slice(8))}</b>${ms ? `<span${flammenTag ? ' class="mitmin"' : ''} aria-hidden="true">${genau ? min || '&lt;1' : min + '+'}${flammenTag ? RETTFLAMME : `<small>${T('Min.', 'min')}</small>`}</span>` : flammenTag ? `<span aria-hidden="true">${RETTFLAMME}</span>` : ''}</li>`;
  return { html, ungenau:!!ms && !genau };
}
const wochentage = () => `<div class="wochentage" aria-hidden="true">${T('Mo Di Mi Do Fr Sa So', 'Mon Tue Wed Thu Fri Sat Sun').split(' ').map(x => `<span>${x}</span>`).join('')}</div>`;
/* Erster Tag im Kalender: Tag der Kontoerstellung. Ist der unbekannt, der erste Tag mit Lernzeit */
const kalenderStart = d => [S.profile.seit, ...Object.keys(d.lernzeiten), ...Object.keys(d.lerntage), heutigerTag()].filter(Boolean).sort()[0];
const monatPlus = (monat, n) => { const [j, m] = monat.split('-').map(Number); return tagVon(new Date(j, m - 1 + n, 1, 12)).slice(0, 7); };
function viewKalender(){
  const d = data(), heute = heutigerTag(), start = kalenderStart(d), erster = start.slice(0, 7), letzter = heute.slice(0, 7);
  const monat = S.monat = !S.monat || S.monat > letzter ? letzter : S.monat < erster ? erster : S.monat;
  const [j, m] = monat.split('-').map(Number), ort = T('de-DE', 'en-GB');
  const leer = (new Date(j, m - 1, 1, 12).getDay() + 6) % 7, anzahl = new Date(j, m, 0, 12).getDate(); // leer = freie Plätze vor dem 1., die Woche beginnt am Montag
  const { gerettet } = tagesserie(d);
  let ungenau = false, mitFlamme = false;
  const tage = Array.from({ length:anzahl }, (_, i) => {
    const tag = `${monat}-${String(i + 1).padStart(2, '0')}`, platz = i ? '' : `grid-column-start:${leer + 1};`;
    if(tag < start || tag > heute) return `<li class="aus" style="${platz}" aria-hidden="true"><b>${i + 1}</b></li>`;
    const k = kalenderKasten(d, tag, gerettet.has(tag), platz);
    if(k.ungenau) ungenau = true;
    if(gerettet.has(tag)) mitFlamme = true;
    return k.html;
  }).join('');
  const knopf = (n, text, weg) => `<button class="pfeil" type="button" data-act="monat" data-plus="${n}" aria-label="${text}"${weg ? ' disabled' : ''}><i><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${n > 0 ? 'M6 2.5 11.5 8 6 13.5' : 'M10 2.5 4.5 8l5.5 5.5'}"/></svg></i></button>`;
  return `${topbar()}
  <div class="card">
    <h2>${T('Kalender', 'Calendar')}</h2>
    <div class="monatswahl">${knopf(-1, T('Vorheriger Monat', 'Previous month'), monat === erster)}<h3 aria-live="polite">${new Date(j, m - 1, 1, 12).toLocaleDateString(ort, { month:'long', year:'numeric' })}</h3>${knopf(1, T('Nächster Monat', 'Next month'), monat === letzter)}</div>
    <div class="kalender">
      ${wochentage()}
      <ol>${tage}</ol>
    </div>
    <div class="farbskala small muted"><span>${T('Minuten', 'Minutes')}</span>${[5, 20, 60, 120, 200].map(x => `<i style="${kalenderFarbe(x * 60000)}">${x}${x === 200 ? '+' : ''}</i>`).join('')}</div>
    ${mitFlamme ? `<p class="small muted flammentext">${RETTFLAMME}<span>${T('An diesem Tag hat eine Rettungsflamme deine Serie gerettet.', 'A rescue flame saved your streak on this day.')}</span></p>` : ''}
    ${ungenau ? `<p class="small muted">${T('Früher wurden die Minuten pro Tag noch nicht gespeichert. „5+“ und „10+“ heißen: An diesem Tag waren es mindestens so viele Minuten.', 'Minutes per day were not saved at first. “5+” and “10+” mean you learned for at least that many minutes on that day.')}</p>` : ''}
    <button class="btn ghost" data-act="account">${T('Zurück', 'Back')}</button>
  </div>`;
}

/* ---------- PASTÉIS: Anzeige und Laden ---------- */
const PASTEL = '<svg class="pastel" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" stroke="#2a5fae" stroke-width="1.3" stroke-linejoin="round" d="M3.3 11.2c.3 1.6 1 2.6 1.3 4.1.3 1.7 1 3.3 2.8 4.2 2.7 1.3 6.5 1.3 9.2 0 1.8-.9 2.5-2.5 2.8-4.2.3-1.5 1-2.5 1.3-4.1z"/><path fill="none" stroke="#3f7fcf" stroke-width=".9" stroke-linecap="round" d="M5.3 15.2c1.8 1.2 4 1.7 6.3 1.7M18.4 16.1c-1 .6-2.2 1-3.4 1.2M8.2 18.9c2.3.7 5 .7 7.2.1"/><path fill="#fff" stroke="#2a5fae" stroke-width="1.3" stroke-linejoin="round" d="M1 9.2C1.2 6 5.8 3.7 11.3 3.5c.5 0 .7.2 1.2.2 4.3 0 8 1.4 9.5 3.3.8 1 1.3 2 .9 3.3-.3 1-1.2 1.3-1.7 2-1.7 1.8-5 2.7-8.7 2.7-.8 0-1.1-.3-1.9-.4-4.2-.3-7.6-1.7-8.9-3.7C1.2 10.2 1 9.8 1 9.2z"/><ellipse cx="12" cy="9" rx="8.3" ry="3.9" fill="#fff" stroke="#2a5fae" stroke-width="1"/><path fill="#3f7fcf" d="M6.1 8.6c.5-1 2.3-1.5 3.1-.9.6.5-.1 1.5-1.2 1.8-1.1.3-2.3-.1-1.9-.9zM12.2 6.6c1.1-.5 3-.3 3.3.4.2.7-1.3 1.1-2.4.9-1-.2-1.7-.9-.9-1.3zM14.2 9.7c.8-.8 2.9-1 3.4-.2.4.8-.9 1.7-2.2 1.7-1.1 0-1.9-.8-1.2-1.5zM9.3 10.9c.7-.5 2.2-.4 2.3.2.1.6-.9.9-1.7.8-.8-.1-1.2-.6-.6-1z"/></svg>';
/* liste = [[Anzahl, Grund], …], leer = nichts */
const neuePasteisFeld = liste => liste.map(([n, grund]) => `<div class="pastelplus" role="status">${PASTEL}<div><b>+${pastelText(n)}</b><small>${grund}</small></div></div>`).join('');
function zeigePasteis(){ S.view = 'pasteis'; S.kauf = ''; S.info = ''; render(); scrollTo(0, 0); }
const oeffnetSeite = ware => !!STUFEN_PREIS[ware] && STUFEN_PREIS[ware].index % STUFEN_PRO_SEITE === 0; // erste Stufe einer Seite, z. B. Stufe 11
const warenName = ware => ware === 'flamme' ? T('Rettungsflamme', 'Rescue flame') : oeffnetSeite(ware) ? T(`Stufe ${STUFEN_PREIS[ware].index + 1} bis ${STUFEN_PREIS[ware].index + STUFEN_PRO_SEITE}`, `Levels ${STUFEN_PREIS[ware].index + 1} to ${STUFEN_PREIS[ware].index + STUFEN_PRO_SEITE}`) : STUFEN_PREIS[ware] ? T(`Stufe ${STUFEN_PREIS[ware].index + 1}`, `Level ${STUFEN_PREIS[ware].index + 1}`) : RANG_PREIS[ware] ? RAENGE.find(r => r.ware === ware).name : T(...VORLAGEN[ware]);
/* Eine Ware im Laden. Der erste Klick auf den Preis fragt nach (S.kauf), erst der zweite kauft */
function wareFeld(ware){
  const d = data(), preis = preisVon(ware), name = warenName(ware), da = !!d.kaeufe[ware], sperre = da ? '' : kaufSperre(d, ware);
  const st = STUFEN_PREIS[ware], vorher = st && st.index; // vorher = Nummer der Stufe davor
  const text = da && st ? (d.passed < st.index ? T(`Gekauft. Geht auf, sobald du den Test von Stufe ${vorher} bestanden hast.`, `Bought. Opens once you pass the test of level ${vorher}.`) : T('Gekauft und offen.', 'Bought and open.'))
    : !sperre && st ? (oeffnetSeite(ware) ? T('Öffnet die nächste Seite der Übersicht.', 'Opens the next page of the overview.') + ' ' : '') + (d.passed < st.index ? T(`Für Stufe ${st.index + 1} musst du außerdem den Test von Stufe ${vorher} bestehen.`, `For level ${st.index + 1} you also need to pass the test of level ${vorher}.`) : T('Danach kannst du sofort weiterlernen.', 'You can carry on learning right away.'))
    : da ? T('Gekauft. Du kannst es unter „Konto“ als Hintergrundbild auswählen.', 'Bought. You can choose it as your background picture under “Account”.')
    : sperre || (ware === 'flamme' ? T(`Auf Lager: ${tagesserie(d).flammen} von ${FLAMMEN_MAX}. Rettet deine Serie, wenn du danach einen Tag auslässt.`, `In stock: ${tagesserie(d).flammen} of ${FLAMMEN_MAX}. Saves your streak if you miss a day afterwards.`) : T('Hintergrundbild für Handy und PC.', 'Background picture for phone and PC.'));
  return `<div class="ware" data-ware="${ware}">
      ${ware === 'flamme' ? `<span class="warenbild">${FLAMME}</span>` : st ? `<span class="warenbild nummer" aria-hidden="true">${st.index + 1}</span>` : `<img class="warenbild" src="bilder/${ware}-quer-klein.jpg" alt="">`}
      <div class="warentext"><b>${name}</b><p class="small muted">${text}</p></div>
      ${da ? '' : S.kauf === ware && !sperre
        ? `<div class="row nachfrage"><button class="btn small" type="button" data-act="kaufen" data-ware="${ware}">${T(`Für ${pastelText(preis)} kaufen`, `Buy for ${pastelText(preis)}`)}</button><button class="btn ghost small" type="button" data-act="kaufweg">${T('Abbrechen', 'Cancel')}</button></div>`
        : `<button class="btn ghost small preisknopf" type="button" data-act="kauf" data-ware="${ware}" aria-label="${name}: ${pastelText(preis)}"${sperre ? ' disabled' : ''}>${preis} ${PASTEL}</button>`}
    </div>`;
}
function viewPasteis(){
  const d = data(), folge = d.richtigFolge, stufe = Math.floor(folge / PASTEL_FOLGE) + 1, rest = stufe * PASTEL_FOLGE - folge, fragen = PASTEL_FRAGEN - (d.right + d.miss) % PASTEL_FRAGEN;
  const zeile = (n, was, stand) => `<li><span class="lohn">+${n} ${PASTEL}</span><div>${was}${stand ? `<small>${stand}</small>` : ''}</div></li>`;
  return `${topbar()}
  <div class="card">
    <h2>Pastéis de Nata</h2>
    <div class="guthaben">${PASTEL}<b>${pasteis(d)}</b></div>
    ${S.info ? `<p class="info" role="status">${esc(S.info)}</p>` : ''}
    ${kistenZeile(d)}
    <h3>${T('Ausgeben', 'Spend')}</h3>
    ${['flamme', ...Object.keys(STUFEN_PREIS).filter(w => d.kaeufe[w] || !stufeBezahlt(d, STUFEN_PREIS[w].index)), ...Object.keys(BILD_PREIS)].map(wareFeld).join('')}
    <h3>${T('Verdienen', 'Earn')}</h3>
    <ul class="verdienen">
      ${zeile(stufe, T(`${stufe * PASTEL_FOLGE} richtige Antworten hintereinander`, `${stufe * PASTEL_FOLGE} right answers in a row`), T(`Gerade ${folge} hintereinander, noch ${rest}. Alle ${PASTEL_FOLGE} gibt es einen Pastel mehr als beim Mal davor. Nach einem Fehler geht es wieder bei 0 los.`, `Currently ${folge} in a row, ${rest} to go. Every ${PASTEL_FOLGE} you get one more than the time before. A mistake takes you back to 0.`))}
      ${zeile(1, T(`Je ${PASTEL_FRAGEN} beantwortete Fragen`, `Every ${PASTEL_FRAGEN} questions answered`), T(`Noch ${fragen} bis zum nächsten.`, `${fragen} to go until the next one.`))}
      ${zeile(1, T(`Je ${PASTEL_BLITZ} richtige Wörter in einer Blitzrunde`, `Every ${PASTEL_BLITZ} right words in one lightning round`), T(`Zum Beispiel ${pastelText(3)} für 65 Wörter.`, `For example ${pastelText(3)} for 65 words.`))}
      ${zeile(PASTEL_SILBER, T('Silber-Test bestanden', 'Pass a silver test'))}
      ${zeile(PASTEL_GOLD, T('Gold-Test bestanden', 'Pass a gold test'))}
    </ul>
    <button class="btn ghost" data-act="home">${T('Zurück', 'Back')}</button>
  </div>`;
}

/* ---------- GLÜCKSKISTE: Anzeige (Regeln siehe GLÜCKSKISTE oben) ----------
   S.kiste = Inhalt der eben geöffneten Kiste, null = noch zu */
const kistenBild = (offen = false) => `<svg class="kiste${offen ? ' offen' : ''}" viewBox="0 0 64 64" aria-hidden="true">${offen
  ? '<g class="strahlen" fill="none" stroke="#e6bd6c" stroke-width="2.6" stroke-linecap="round"><path d="M32 3v7M17 6l3 6M47 6l-3 6M6 15l6 4M58 15l-6 4"/></g><path fill="#1d437f" stroke="#1d437f" stroke-width="2" stroke-linejoin="round" d="M10 34l4-14h36l4 14z"/><path fill="#ffe9ae" d="M14 34l3-11h30l3 11z"/>'
  : '<path fill="#3f7fcf" stroke="#1d437f" stroke-width="2" stroke-linejoin="round" d="M8 32v-6c0-8 6-13 13-13h22c7 0 13 5 13 13v6z"/><path fill="#e6bd6c" stroke="#8a6415" stroke-width="1.4" d="M16 14.2h6V32h-6zM42 14.2h6V32h-6z"/>'}<path fill="#2a5fae" stroke="#1d437f" stroke-width="2" stroke-linejoin="round" d="M8 33h48v20a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"/><path fill="#e6bd6c" stroke="#8a6415" stroke-width="1.4" d="M16 33h6v23h-6zM42 33h6v23h-6zM7 31h50v5H7z"/><rect x="26" y="29" width="12" height="14" rx="3" fill="#ffe9ae" stroke="#8a6415" stroke-width="1.6"/><path fill="#5f3d08" d="M32 33a2 2 0 0 1 1 3.700V40h-2v-3.300A2 2 0 0 1 32 33z"/></svg>`;
const kistenText = k => k.ware === 'pasteis' ? pastelText(k.zahl) : T('1 Rettungsflamme', '1 rescue flame');
const tageText = n => n === 1 ? T('1 Lerntag', '1 day of learning') : T(`${n} Lerntage`, `${n} days of learning`);
const bisKiste = d => KISTE_TAGE - tagesserie(d).tage % KISTE_TAGE; // so viele Lerntage fehlen bis zur nächsten
function kistenZeile(d){ // auf der Seite „Pastéis de Nata“
  const n = kistenOffen(d);
  return `<div class="ware"><span class="warenbild">${kistenBild()}</span><div class="warentext"><b>${T('Glückskiste', 'Lucky chest')}</b><p class="small muted">${n ? T(n === 1 ? 'Eine Kiste wartet auf dich.' : `${n} Kisten warten auf dich.`, n === 1 ? 'One chest is waiting for you.' : `${n} chests are waiting for you.`) : T(`Noch ${tageText(bisKiste(d))} am Stück.`, `${tageText(bisKiste(d))} in a row to go.`)}</p></div><button class="btn ghost small preisknopf" type="button" data-act="kiste">${n ? T('Öffnen', 'Open') : T('Ansehen', 'View')}</button></div>`;
}
function zeigeKiste(){ S.view = 'kiste'; S.kiste = null; render(); scrollTo(0, 0); $app.querySelector('#kisteTitel').focus({ preventScroll:true }); }
function viewKiste(){
  const d = data(), k = S.kiste, n = kistenOffen(d), fehlt = bisKiste(d), voll = KISTE_TAGE - fehlt;
  const zurueck = `<button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>`;
  if(k) return `${topbar()}
  <div class="card kistenseite">
    <h2 id="kisteTitel" tabindex="-1">${T('In der Kiste war:', 'Inside the chest:')}</h2>
    ${kistenBild(true)}
    <div class="gewinn" role="status">${k.ware === 'pasteis' ? PASTEL : `<span class="gewinnflamme">${FLAMME}</span>`}<b>${kistenText(k)}</b></div>
    <p class="muted">${k.ware === 'pasteis' ? T(`Du hast jetzt ${pastelText(pasteis(d))}.`, `You now have ${pastelText(pasteis(d))}.`) : T(`Sie rettet deine Serie, wenn du einen Tag auslässt. Auf Lager: ${tagesserie(d).flammen} von ${FLAMMEN_MAX}.`, `It saves your streak if you miss a day. In stock: ${tagesserie(d).flammen} of ${FLAMMEN_MAX}.`)}</p>
    ${n ? `<button class="btn" data-act="kiste">${T('Nächste Kiste', 'Next chest')}</button>` : `<p class="small muted">${T(`Die nächste Kiste gibt es nach ${tageText(fehlt)} am Stück.`, `You get the next chest after ${tageText(fehlt)} in a row.`)}</p>`}
    ${zurueck}
  </div>`;
  return `${topbar()}
  <div class="card kistenseite">
    <h2 id="kisteTitel" tabindex="-1">${T('Glückskiste', 'Lucky chest')}</h2>
    ${n ? `<button class="kistenknopf" type="button" data-act="kisteauf" aria-label="${T('Kiste öffnen', 'Open chest')}">${kistenBild()}</button>
    <button class="btn" data-act="kisteauf">${T('Kiste öffnen', 'Open chest')}</button>`
      : `${kistenBild()}
    <div class="kistentage" role="img" aria-label="${T(`${voll} von ${KISTE_TAGE} Tagen geschafft`, `${voll} of ${KISTE_TAGE} days done`)}">${Array.from({ length:KISTE_TAGE }, (_, i) => `<i${i < voll ? ' class="voll"' : ''}></i>`).join('')}</div>
    <p>${T(`Noch ${tageText(fehlt)} am Stück, dann darfst du sie öffnen.`, `${tageText(fehlt)} in a row to go, then you can open it.`)}</p>`}
    <div class="kisteninfo"><h3>${T('Das kann drin sein', 'What could be inside')}</h3>
      <ul>${KISTE_INHALT.map(x => `<li><span>${x.ware === 'pasteis' ? PASTEL : `<span class="gewinnflamme">${FLAMME}</span>`} ${kistenText(x)}</span><span>${x.chance} %</span></li>`).join('')}</ul>
      <p class="small muted">${T(`Nach je ${KISTE_TAGE} Lerntagen am Stück gibt es eine Kiste. Hast du schon ${FLAMMEN_MAX} Rettungsflammen, bekommst du statt einer Flamme ${pastelText(KISTE_ERSATZ)}.`, `You get a chest after every ${KISTE_TAGE} days of learning in a row. If you already have ${FLAMMEN_MAX} rescue flames, you get ${pastelText(KISTE_ERSATZ)} instead of a flame.`)}</p></div>
    ${zurueck}
  </div>`;
}

/* Feedback: ohne Häkchen gehen Name und E-Mail-Adresse nicht mit */
function viewFeedback(){
  if(S.info) return `${topbar()}
  <div class="card">
    <h2>Feedback</h2>
    <div class="result ok" role="status">${esc(S.info)}</div>
    <button class="btn" id="nextBtn" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>
  </div>`;
  return `${topbar()}
  <div class="card">
    <div><h2>Feedback</h2><p class="muted">${T('Was gefällt dir, was fehlt, was funktioniert nicht? Schreib es hier hinein.', 'What do you like, what is missing, what does not work? Write it here.')}</p></div>
    <form id="feedbackForm" class="bars" novalidate>
      <div class="field"><label for="fb">${T('Deine Nachricht', 'Your message')}</label><textarea class="bar" id="fb" name="nachricht" maxlength="${FEEDBACK_MAX}"></textarea></div>
      <label class="check"><input type="checkbox" name="kontakt"><span>${T('Name und E-Mail-Adresse mitschicken, damit ich eine Antwort bekommen kann', 'Include my name and email address so that I can get a reply')}<small class="small muted" style="display:block">${esc(S.profile.name)}, ${esc(S.profile.email)}</small></span></label>
      <input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
      <div class="err" id="feedbackErr" role="alert"></div>
      <button class="btn" type="submit" ${S.busy?'disabled':''}>${T('Absenden', 'Send')}</button>
      <button class="btn ghost" type="button" data-act="home">${T('Zurück', 'Back')}</button>
    </form>
    <p class="note">${T('Deine Nachricht wird über den Dienst Web3Forms per E-Mail verschickt und dort gespeichert. Ohne Häkchen werden dein Name und deine E-Mail-Adresse nicht mitgeschickt.', 'Your message is sent by email through the service Web3Forms and stored there. If you do not tick the box, your name and email address are not included.')}</p>
  </div>`;
}
async function sendFeedback(nachricht, kontakt){
  const inhalt = { access_key:FEEDBACK_KEY, subject:'Feedback zu VerbaGo', Nachricht:nachricht };
  if(kontakt){ inhalt.name = S.profile.name; inhalt.email = S.profile.email; } // an "email" geht die Antwort
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 20000);
  try{
    const res = await fetch(FEEDBACK_URL, { method:'POST', headers:{ 'Content-Type':'application/json', Accept:'application/json' }, body:JSON.stringify(inhalt), signal:stopp.signal });
    const antwort = await res.json().catch(() => ({}));
    if(!res.ok || !antwort.success) throw {code: res.status === 429 ? 'feedback-limit' : 'feedback'};
  }catch(e){ throw e && String(e.code).startsWith('feedback') ? e : {code:'feedback-netz'}; }
  finally{ clearTimeout(uhr); }
}

/* „Noch 5 neue Vokabeln.“ In Stufen mit Endungen können noch neue Endungen und ältere neue Vokabeln offen sein, deshalb dort allgemein „neue Aufgaben“ */
const neuText = n => scopeVocab().some(v => v.gruppe && istNeu(data(), v.id))
  ? T(`Noch ${n} neue ${n === 1 ? 'Aufgabe' : 'Aufgaben'}.`, `${n} new ${n === 1 ? 'question' : 'questions'} left.`)
  : T(`Noch ${n} neue ${n === 1 ? 'Vokabel' : 'Vokabeln'}.`, `${n} new ${n === 1 ? 'word' : 'words'} left.`);
function viewKarte(v){
  const f = v.gruppe ? S.form : null, auch = v.auchPt && v.auchPt.join(', ');
  return `<div><p class="eyebrow">${f ? T('Neue Endung', 'New ending') : T('Neue Vokabel', 'New word')}</p><div class="mitlaut"><div class="word" lang="pt">${f ? `${esc(f.pron)} …${esc(endungVon(v))}` : esc(anzeigePt(v)) + gen(v) + person(v)}</div>${laut(v)}</div>
      ${f ? `<p class="muted">${zeitName(v)} · ${T('Verben auf', 'verbs ending in')} -${v.gruppe}</p>` : `<p class="bedeutung">${mitFrage(esc(anzeigeDe(v)), v)}${zeigtG(v) ? gen(v) : ''}</p>${auch ? `<p class="muted">${T('Dasselbe bedeutet auch:', 'This means the same:')} <b lang="pt">${esc(auch)}</b></p>` : ''}`}</div>
    ${f ? `<p>${esc(f.verb.pt)}: <b lang="pt">${esc(hoerText(v))}</b> = ${esc(f.sinn)}</p>${formSatz(f)}` : satzFeld(S.satz, v)}
    <button class="btn" id="nextBtn" data-act="karteweg">${T('Weiter zur Frage', 'On to the question')}</button>`;
}
/* Wie viele richtige Antworten in dieser Stufe noch fehlen. Nach dem Prüfen steht da, wie es weitergeht */
function einstufungNote(){
  const E = S.einstufung, fehlt = EINSTUFUNG_RICHTIG - E.richtig;
  if(S.checked && E.over) return T('Der Test ist zu Ende. Tippe auf „Weiter“ für dein Ergebnis.', 'The test is over. Tap “Next” for your result.');
  if(S.checked && stufeVon(S.item) < E.level) return T(`Stufe ${E.level} geschafft! Jetzt kommt Stufe ${E.level + 1}.`, `Level ${E.level} done! Next is level ${E.level + 1}.`);
  return T(`Noch ${fehlt} richtige ${fehlt === 1 ? 'Antwort' : 'Antworten'}, dann ist diese Stufe geschafft.`, `${fehlt} more right ${fehlt === 1 ? 'answer' : 'answers'} to finish this level.`) + (E.falsch ? T(' Beim nächsten Fehler ist der Test zu Ende.', ' The next mistake ends the test.') : '');
}
function viewQuiz(){
  const modeName = S.mode === 'test' ? (S.test.gold ? T('Gold-Test', 'Gold test') : 'Test') : S.mode === 'einstufung' ? T('Einstufungstest', 'Placement test') : S.mode === 'learn' ? T('Lernen', 'Learn') : T('Fehler üben', 'Practise mistakes');
  if(!S.item){
    const text = S.mode === 'learn' ? T('Du hast alle Vokabeln durch. Im Fehler-Speicher bleiben nur die falschen.', 'You have gone through all the words. Only the wrong ones stay in the mistake list.') : T('Dein Fehler-Speicher ist leer. Stark!', 'Your mistake list is empty. Great!');
    return `${topbar()}<div class="card"><h2>${modeName}</h2><p class="empty">${text}</p><button class="btn" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>`;
  }
  const einstufung = S.mode === 'einstufung', v = VOCAB.find(x => x.id === S.item.id), n = woerter(v).length, ausDe = S.richtung === 'de';
  const bars = ausDe ? (v.auchPt ? [0, 1] : [0]).map(i => `<input class="bar" id="a${i}" data-i="${i}" lang="pt" placeholder="${v.frage || artikelFrage(v) ? T('Portugiesisch', 'Portuguese') : T('Auf Portugiesisch', 'In Portuguese')}${v.auchPt ? ` ${i+1}` : ''}" aria-label="${T('Auf Portugiesisch', 'In Portuguese')}${v.auchPt ? ` ${i+1}` : ''}" autocomplete="off" autocapitalize="off" spellcheck="false" ${S.checked?'disabled':''} value="${esc((S.answers||[])[i]||'')}">`).join('') : woerter(v).slice(0, einstufung ? 1 : n).map((_,i) => `<input class="bar" id="a${i}" data-i="${i}" placeholder="${T('Übersetzung', 'Translation')}${v.frage || einstufung ? '' : ' ' + (i+1)}" autocomplete="off" autocapitalize="off" spellcheck="false" ${S.checked?'disabled':''} value="${esc((S.answers||[])[i]||'')}">`).join('');
  const wahl = v.frage ? `<select class="wahl${S.checked ? (wahlStimmt(v) ? ' ok' : ' bad') : ''}" id="wahl" aria-label="${FRAGEN.map(f => esc(frageText(f))).join(T(' oder ', ' or '))}" ${S.checked?'disabled':''}><option value="">${T('Wähle …', 'Choose …')}</option>${FRAGEN.map(f => `<option value="${esc(f)}" ${S.wahl === f ? 'selected' : ''}>${esc(frageText(f))}</option>`).join('')}</select>` : '';
  const f = v.gruppe ? S.form : null;
  const luecke = f && `<div class="luecke"><span lang="pt">${esc(f.pron)} <b>${esc(f.stamm)}</b></span><input class="bar" id="a0" data-i="0" lang="pt" placeholder="${T('Endung', 'Ending')}" aria-label="${T('Endung', 'Ending')}" autocomplete="off" autocapitalize="off" spellcheck="false" ${S.checked?'disabled':''} value="${esc((S.answers||[])[0]||'')}"></div>`;
  const s = S.luecke, auswahl = s && wahlWoerter(v, s), antwort = (S.answers||[])[0] || '', fehlt = T('Fehlendes Wort', 'Missing word');
  const lueckenFeld = auswahl
    ? `<select class="bar" id="a0" data-i="0" lang="pt" aria-label="${fehlt}" ${S.checked?'disabled':''}><option value="">${T('Wähle …', 'Choose …')}</option>${auswahl.map(w => `<option ${w === antwort ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>`
    : `<input class="bar" id="a0" data-i="0" lang="pt" aria-label="${fehlt}" autocomplete="off" autocapitalize="off" spellcheck="false" ${S.checked?'disabled':''} value="${esc(antwort)}">`;
  const [vor, nach] = s ? lueckenTeile(s, v) : [], mitHilfe = s && (vor + nach).includes('class="hilfe"');
  const lueckenText = s && `<p class="lueckensatz" lang="pt">${vor}${lueckenFeld}${s.verb ? ` <span class="muted">(${esc(s.verb.pt)}${s.unregelmaessig ? T(', unregelmäßig', ', irregular') : ''})</span>` : ''}${nach}</p>`;
  let result = '';
  if(S.checked){
    result = S.correct
      ? `<div class="result ok">${T('Richtig!', 'Correct!')}${f ? `<small>${esc(hoerText(v))} = ${esc(f.sinn)}</small>` : ''}${S.hinweis ? `<small>${esc(S.hinweis)}</small>` : ''}${verwechseltText()}</div>`
      : `<div class="result bad">${T('Nicht ganz. Richtig wäre:', 'Not quite. The right answer is:')} ${f ? `${esc(s ? f.form : v.de[0])}<small>${esc(hoerText(v))} = ${esc(f.sinn)}</small>` : s ? esc(ptOf(v)) : mitFrage(ausDe ? mitArtikel(artikelZiel(v)) || ptLoesung(wahlZiel(v)) : esc(anzeigeDe(v)), wahlZiel(v))}${vergleichFeld(v)}${S.hinweis ? `<small>${esc(S.hinweis)}</small>` : ''}${verwechseltText()}<small>${esc(S.msg)}</small></div>`;
  }
  // Aus dem Deutschen gibt es den Lautsprecher erst nach dem Prüfen, vorher würde er die Lösung verraten
  const d = data(), left = S.mode==='learn' ? scopeVocab().filter(v => istNeu(d, v.id)).length : wrongIds(d).length;
  return `${topbar()}
  <div class="card">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span class="eyebrow">${modeName}${S.mode === 'test' ? ' · ' + esc(stufenName(STUFEN[S.test.level])) : einstufung ? ' · ' + esc(stufenName(STUFEN[stufeVon(v)])) : S.mode === 'learn' ? ' · ' + (S.nurStufe ? T('nur ', 'only ') : '') + esc(stufenName(STUFEN[activeLevel()])) : ''}</span><button class="btn ghost small" data-act="${einstufung && S.einstufung.zahl ? 'einstufungstopp' : 'home'}" style="flex:none">${T('Beenden', 'Quit')}</button></div>
    ${S.training && !S.paare ? `<p class="small muted">${T('<b>Verwechslungstraining:</b> Dieses Wort und das letzte hast du öfter verwechselt.', '<b>Mix-up training:</b> you have often mixed up this word and the last one.')}</p>` : ''}
    ${S.paare ? viewPaare() : S.karte ? viewKarte(v) : `${s ? `<div><p class="eyebrow">${T('Lückensatz', 'Fill in the gap')}</p><p class="muted">${f && auswahl ? T('Welche Form des Verbs passt?', 'Which form of the verb fits?') : f ? T('Setze das Verb in der richtigen Form ein.', 'Put the verb in the right form.') : auswahl ? T('Welches Wort passt in diesen Satz?', 'Which word fits in this sentence?') : T('Was fehlt in diesem Satz?', 'What is missing in this sentence?')}${mitHilfe && !S.checked ? ' ' + T('Tippe auf gepunktete Wörter, um die Übersetzung zu sehen.', 'Tap a dotted word to see its translation.') : ''}</p></div>` : f ? `<div><p class="eyebrow">${zeitName(v)} · ${T('Verben auf', 'verbs ending in')} -${v.gruppe}</p><div class="mitlaut"><div class="word" lang="pt">${esc(f.verb.pt)}</div>${S.checked ? laut(v) : ''}</div><p class="muted">${esc(T(f.verb.de, ['to', f.verb.en[0], (f.verb.teil || [])[1]].filter(Boolean).join(' ')))}. ${v.zeit ? T('Welche Endung fehlt in der <b>Vergangenheit</b>?', 'Which ending is missing in the <b>past tense</b>?') : T('Welche Endung fehlt?', 'Which ending is missing?')}</p></div>` : `<div><p class="eyebrow">${ausDe ? T('Deutsch → Portugiesisch', 'English → Portuguese') : T('Portugiesisch → Deutsch', 'Portuguese → English')}</p><div class="mitlaut"><div class="word">${ausDe ? esc(anzeigeDe(v)) + (zeigtG(v) ? gen(v) : '') : esc(anzeigePt(v)) + gen(v)}${person(v)}</div>${ausDe && !S.checked ? '' : laut(wahlZiel(v))}</div><p class="muted">${ausDe && v.auchPt ? T('Dafür gibt es zwei Wörter. Schreibe in jedes Feld eins.', 'There are two words for this. Write one in each field.') : ausDe ? artikelFrage(v) ? T(`Wie heißt das auf Portugiesisch? Wähle auch „${artikelWahl(v).join('“ oder „')}“.`, `What is this in Portuguese? Also choose “${artikelWahl(v).join('” or “')}”.`) : T('Wie heißt das auf Portugiesisch?', 'What is this in Portuguese?') : einstufung ? T('Was heißt das auf Deutsch? Eine Übersetzung reicht.', 'What does this mean in English? One translation is enough.') : n === 1 ? T('Es gibt 1 Übersetzung.', 'There is 1 translation.') : T(`Es gibt ${n} Übersetzungen. Trage jede in ein eigenes Feld ein.`, `There are ${n} translations. Enter each one in its own field.`)}</p></div>`}
    <div class="bars" id="bars">${s ? lueckenText : f ? luecke : wahl ? `<div class="mitwahl">${bars}${wahl}</div>` : artikelFrage(v) ? `<div class="mitwahl">${artikelFeld(v)}${bars}</div>` : bars}</div>
    ${(ausDe || (s && !auswahl && !f) || (v.zeit && !auswahl)) && !S.checked ? `<div class="zeichen" role="group" aria-label="${T('Sonderzeichen einfügen', 'Insert special characters')}">${SONDERZEICHEN.map(z => `<button type="button" data-act="zeichen" data-z="${z}">${z}</button>`).join('')}</div>` : ''}
    ${result}
    ${S.checked && !einstufung ? eselFeld() : ''}
    ${S.checked ? neuePasteisFeld(S.neuePasteis) : ''}
    ${!S.checked || (s && S.mode === 'test') ? '' : s ? `<div class="satz"><div class="mitlaut"><p class="satzpt" lang="pt">${lueckeGanz(s, v)}</p>${lautKnopf(lueckeGanz(s))}</div><p class="muted">${esc(T(s.de, s.en))}</p></div>` : !f ? satzFeld(S.satz, wahlZiel(v)) : S.mode === 'test' ? '' : formSatz(f)}
    ${S.checked ? `<button class="btn" id="nextBtn" data-act="next">${T('Weiter', 'Next')}</button>` : `<button class="btn" data-act="check">${T('Prüfen', 'Check')}</button>${einstufung ? `<button class="btn ghost" type="button" data-act="weissnicht">${T('Weiß ich nicht', 'I don’t know')}</button>` : ''}`}`}
    ${S.paare ? '' : `<p class="note">${einstufung ? einstufungNote() : S.mode==='test' ? (testLeft() === 1 ? T('Noch 1 Frage im Test.', '1 question left in the test.') : T(`Noch ${testLeft()} Fragen im Test.`, `${testLeft()} questions left in the test.`)) : S.mode==='learn' ? (testReady(d) ? T(`Der Test für ${esc(STUFEN[d.level].name)} ist frei. Du findest ihn auf der Übersicht.`, `The test for ${esc(stufenName(STUFEN[d.level]))} is open. You can find it on the overview.`) : left > 0 ? neuText(left) : T('Alle neuen Vokabeln gesehen. Jetzt kommen die Wiederholungen.', 'You have seen all the new words. Now it is time to review.')) : T(`Noch ${left} Vokabeln im Fehler-Speicher.`, `${left} ${left === 1 ? 'word' : 'words'} left in the mistake list.`)}</p>`}
  </div>`;
}

/* Auswahl nach Klick auf eine silberne Stufe */
function viewChoice(){
  const l = S.choice, name = esc(stufenName(STUFEN[l])), d = data(), frei = goldErlaubt(d, l), ab = goldAb(d, l);
  return `${topbar()}
  <div class="card">
    <div><h2>${name}</h2><p class="muted">${T('Diese Stufe ist silber. Was möchtest du machen?', 'This level is silver. What would you like to do?')}</p><p class="small muted">${l < d.einstufung.zahl ? T('Im Einstufungstest übersprungen am', 'Skipped in the placement test on') : T('Silber-Test bestanden am', 'Silver test passed on')} ${zeitText(ab - GOLD_WARTEZEIT)}</p></div>
    <div class="actions">
      <button class="testbar" type="button" data-act="learnstufe" data-level="${l}"><span>${T('Nur diese Stufe lernen', 'Only learn this level')}<small>${T(`Üben ohne Test, nur mit den ${nomen(STUFEN[l], true)} dieser Stufe.`, `Practise without a test, only with the ${nomen(STUFEN[l], true)} of this level.`)}</small></span><span aria-hidden="true">›</span></button>
      <button class="testbar goldbar" type="button" data-act="goldtest" data-level="${l}" ${frei ? '' : 'disabled'}><span>${T('Stufe „Gold“ freischalten', 'Unlock “Gold” level')}<small>${frei ? T(`Test: jede ${nomen(STUFEN[l])} ${GOLD_RUNDEN}×, beim ${TEST_MAX_FEHLER}. Fehler ist er vorbei.`, `Test: each ${nomen(STUFEN[l])} ${GOLD_RUNDEN}×. It ends after ${TEST_MAX_FEHLER} mistakes.`) : T(`Erst 24 Stunden nach dem Silber-Test möglich. Frei ab ${zeitText(ab)} (noch ${restText(ab - Date.now())})`, `Only possible 24 hours after the silver test. Opens on ${zeitText(ab)} (${restText(ab - Date.now())} left)`)}</small></span>${frei ? '<span aria-hidden="true">›</span>' : ''}</button>
      ${STUFEN[l].eigene ? `<button class="btn ghost" type="button" data-act="eigene" data-level="${l}">${T('Eigene Vokabeln ansehen und ändern', 'View and change your own words')}</button>` : ''}
    </div>
    <button class="btn ghost" data-act="home">${T('Zurück', 'Back')}</button>
  </div>`;
}
function viewTestEnd(){
  const t = S.test, name = esc(stufenName(STUFEN[t.level])), next = STUFEN[t.level + 1];
  if(t.passed && t.gold) return `${topbar()}
  <div class="card">
    <div><h2>Gold!</h2><p class="muted">${T(`Du hast den Gold-Test für ${name} geschafft.`, `You passed the gold test for ${name}.`)}</p></div>
    <div class="result ok">${T(`${name} ist jetzt eine Gold-Stufe.`, `${name} is now a gold level.`)}</div>
    ${neuePasteisFeld([[PASTEL_GOLD, T('Gold-Test bestanden', 'Gold test passed')]])}
    <button class="btn" id="nextBtn" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>
  </div>`;
  if(t.passed) return `${topbar()}
  <div class="card">
    <div><h2>${T('Bestanden!', 'Passed!')}</h2><p class="muted">${T(`Du hast den Test für ${name} geschafft.`, `You passed the test for ${name}.`)}</p></div>
    <div class="result ok">${wartetAufKauf(data()) ? T(`${esc(next.name)} kannst du jetzt für ${pastelText(preisVon(wartetAufKauf(data())))} freischalten.`, `You can now unlock ${esc(stufenName(next))} for ${pastelText(preisVon(wartetAufKauf(data())))}.`) : next && next.eigene ? T(`${esc(next.name)} ist jetzt frei. Dort trägst du deine eigenen Vokabeln ein.`, `${esc(stufenName(next))} is now open. You add your own words there.`) : next && next.vokabeln.length ? T(`${esc(next.name)} ist jetzt frei.`, `${esc(stufenName(next))} is now open.`) : T('Das war die letzte Stufe, die es bisher gibt.', 'That was the last level available so far.')}</div>
    ${neuePasteisFeld([[PASTEL_SILBER, T('Silber-Test bestanden', 'Silver test passed')]])}
    <button class="btn" id="nextBtn" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>
  </div>`;
  const v = S.item;
  return `${topbar()}
  <div class="card">
    <div><h2>${T('Nicht bestanden', 'Not passed')}</h2><p class="muted">${T(`Du hattest zwei Fehler, deshalb ist der ${t.gold ? 'Gold-Test' : 'Test'} für ${name} vorbei.`, `You made two mistakes, so the ${t.gold ? 'gold test' : 'test'} for ${name} is over.`)}</p></div>
    <div class="result bad mitlaut"><div>${S.luecke ? lueckeGanz(S.luecke, v) : v.gruppe ? `${esc(S.form.pron)} (${esc(S.form.verb.pt)}): ${esc(S.form.form)}` : S.richtung === 'de' ? `${esc(anzeigeDe(v))}${!v.p && zeigtG(v) ? gen(v) : ''}${person(v)}: ${mitFrage(v.w ? ptLoesung(v) : mitArtikel(artikelZiel(v)) || esc(anzeigePt(wahlZiel(v))), wahlZiel(v))}` : `${esc(anzeigePt(v))}${v.w ? gen(v) : ''}${person(v)}: ${mitFrage(esc(anzeigeDe(v)), v)}`}<small>${T('Deine Antwort:', 'Your answer:')} ${esc([S.artikel ? `${S.artikel} ${S.answers[0].trim() || '…'}` : S.answers[0], ...S.answers.slice(1), S.wahl && frageText(S.wahl)].filter(a => a.trim()).join(', ') || T('leer', 'empty'))}</small>${vergleichFeld(v)}</div>${S.luecke ? lautKnopf(lueckeGanz(S.luecke)) : laut(wahlZiel(v))}</div>
    ${eselFeld()}
    ${neuePasteisFeld(S.neuePasteis)}
    <p class="muted">${t.gold ? T(`${name} bleibt silber. Übe am besten erst die Vokabeln im Fehler-Speicher und versuche es dann noch einmal.`, `${name} stays silver. It is best to practise the words in the mistake list first and then try again.`) : testReady(data()) ? T('Übe am besten erst die Vokabeln im Fehler-Speicher und starte den Test dann neu.', 'It is best to practise the words in the mistake list first and then restart the test.') : T(`Übe die Vokabeln im Fehler-Speicher. Sobald der Ring um ${name} wieder voll ist, kannst du den Test neu starten.`, `Practise the words in the mistake list. Once the ring around ${name} is full again, you can restart the test.`)}</p>
    <div class="actions"><button class="btn" id="nextBtn" data-act="wrongquiz">${T('Fehler jetzt üben', 'Practise mistakes now')}</button><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
  </div>`;
}

/* Übersetzungen stehen auch hier nur bei Vokabeln aus Gold-Stufen */
function viewWrongs(){
  const d = data();
  const ids = wrongIds(d);
  const istGold = id => !!d.gold[STUFEN.findIndex(st => st.vokabeln.some(x => x.id === id))];
  const punkte = (an, von, titel) => `<div class="pips" title="${titel}">${Array.from({ length:von }, (_, i) => `<span class="pip ${i < an ? 'on' : ''}"></span>`).join('')}</div>`;
  const wortZeile = v => `<div class="pt">${esc(ptBeide(v))}${gen(v)}${person(v)} ${laut(v, true)}</div>${istGold(v.id) ? `<div class="small muted">${esc(woerter(v).join(', '))}</div>` : ''}`;
  const verwechselte = verwPaare(d).map(p => `<div class="item"><div>${p.ids.map(id => wortZeile(vokabel(id))).join('')}</div>
      ${punkte(p.gut, VERWECHSELT_GUT, T(`${p.gut} von ${VERWECHSELT_GUT} auseinandergehalten`, `Told apart ${p.gut} of ${VERWECHSELT_GUT} times`))}</div>`).join('');
  const items = ids.map(id => {
    const v = VOCAB.find(x=>x.id===id), s = eintrag(d, id).status === 'falsch1' ? 1 : 0;
    return `<div class="item"><div>${wortZeile(v)}</div>
      ${punkte(s, NEEDED, T(`${s} von ${NEEDED} richtig in Folge`, `${s} of ${NEEDED} right in a row`))}</div>`;
  }).join('');
  return `${topbar()}
  <div class="card">
    <div><h2>${T('Fehler-Speicher', 'Mistake list')}</h2><p class="muted">${T(`Eine Vokabel verschwindet, wenn du sie ${NEEDED}× direkt nacheinander richtig hast. Ein Fehler setzt die Punkte auf null.`, `A word disappears once you get it right ${NEEDED}× in a row. A mistake resets the dots to zero.`)}</p>${ids.every(istGold) ? '' : `<p class="small muted">${T('Die Übersetzung siehst du hier, sobald die Stufe der Vokabel Gold ist.', 'You will see the translation here once the level of the word is gold.')}</p>`}</div>
    <div class="list">${items || `<p class="empty">${T('Keine falschen Vokabeln. Alles sitzt.', 'No wrong words. You know them all.')}</p>`}</div>
    <div class="actions">
      <button class="btn" data-act="wrongquiz" ${ids.length?'':'disabled'}>${T('Diese Vokabeln jetzt üben', 'Practise these words now')}</button>
    </div>
    ${verwechselte ? `<div><h3>${T('Verwechselte Wörter', 'Mixed-up words')}</h3><p class="muted">${T(`Diese Wörter hast du öfter miteinander verwechselt. Beim Lernen kommen sie direkt nacheinander, bis du sie ${VERWECHSELT_GUT}× auseinandergehalten hast.`, `You have often mixed up these words with each other. While learning they come one right after the other, until you have told them apart ${VERWECHSELT_GUT} times.`)}</p></div><div class="list">${verwechselte}</div>` : ''}
    <div class="actions">
      <button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button>
    </div>
  </div>`;
}

function render(){
  const views = { auth:viewAuth, forgot:viewForgot, home:viewHome, account:viewAccount, kalender:viewKalender, rueckblick:viewRueckblick, pasteis:viewPasteis, kiste:viewKiste, feedback:viewFeedback, quiz:viewQuiz, wrongs:viewWrongs, progress:viewProgress, testend:viewTestEnd, einstufung:viewEinstufung, einstufungende:viewEinstufungEnde, choice:viewChoice, eigene:viewEigene, wort:viewWort, blitz:viewBlitz, geschichten:viewGeschichten, geschichte:viewGeschichte, mehrzahl:viewMehrzahl, salat:viewSalat };
  if(S.view === 'home' && S.fade !== null) S.seite = seiteVon(S.fade); // nach einem Test die Seite dieser Stufe zeigen
  $app.classList.toggle('wide', S.view === 'home');
  if(S.view === 'eigene') ladeWoerterbuch();
  $app.innerHTML = views[S.view]();
  richteHinweis();
  if(S.view === 'home') S.fade = null; // Verblassen nur einmal zeigen
  if(S.view === 'salat'){ const el = $app.querySelector('#salatWeiter,#salatTitel,#salatKacheln button'); el.focus({ preventScroll:el.id !== 'salatWeiter' }); }
  if(S.view === 'blitz'){ const el = $app.querySelector('#blitzFeld,#blitzTitel,[data-act=blitzlos]'); el.focus({ preventScroll:true }); }
  if(S.view === 'mehrzahl'){ const el = $app.querySelector('#nextBtn,#mehrzahlTitel,#a0:enabled') || $app.querySelector('[data-act=mehrzahllos]'); el.focus({ preventScroll:el.id !== 'nextBtn' }); }
  if(S.view === 'testend' || S.view === 'einstufungende' || (S.view === 'feedback' && S.info)) document.getElementById('nextBtn').focus();
  if(S.view==='quiz'){
    if(S.paare){ const b = document.getElementById('nextBtn') || $app.querySelector('.paar'); b.focus({ preventScroll:!b.id }); }
    else if(S.karte) document.getElementById('nextBtn').focus({ preventScroll:true });
    else if(S.checked){
      document.querySelectorAll('#bars .bar').forEach((el,i)=> el.classList.add(S.flags[i] ? 'ok':'bad'));
      const b = document.getElementById('nextBtn'); if(b) b.focus();
    }else{ const f = document.getElementById('a0'); if(f) f.focus(); }
  }
}

/* ---------- BLITZRUNDE ----------
   So viele Übersetzungen eintippen wie möglich, immer Portugiesisch → Deutsch. Hat ein Wort mehrere Übersetzungen, reicht eine davon.
   Nach jeder Antwort kommt sofort das nächste Wort, die Lösung des letzten steht klein darunter.
   Zeit (Jupiters Wunsch): Start mit BLITZ_ZEIT, richtig bringt BLITZ_PLUS dazu, falsch und „Weiß ich nicht“ kosten BLITZ_MINUS. Nach BLITZ_MAX ist spätestens Schluss.
   Es kommen nur schon abgefragte Wörter aus den Stufen bis zur erreichten, ohne Verb-Endungen, und jedes erst dann zum zweiten Mal, wenn alle dran waren.
   Zuerst die, die beim Lernen nicht gleich dran sind, sonst würde die Runde dort die Lösung verraten.
   Die Runde zählt nicht als Frage: Status, Abstände und Fehler-Speicher bleiben, wie sie sind. Nur die Lernzeit läuft weiter, und am Ende gibt es Pastéis (PASTEL_BLITZ).
   Der Rekord steht in d.rekorde.blitz. Wer vorher beendet oder die Seite wechselt, bricht die Runde ab, sie zählt dann nicht.
   blitz = { phase:'start' | 'laeuft' | 'ende', stapel:[ids], id, bis:Uhrzeit des Endes, spaetestens:Uhrzeit, zu der BLITZ_MAX um ist, richtig, offen:[{ id, antwort }] = falsch oder übersprungen, alt:Rekord davor, neu, pasteis:Verdienst dieser Runde } */
const BLITZ_ZEIT = 60000, BLITZ_PLUS = 2000, BLITZ_MINUS = 3000, BLITZ_MAX = 5 * 60000, BLITZ_MIN = 10, BLITZ_KNAPP = 10, BLITZ_SPERRE = 800; // Knapp = letzte Sekunden in Rot; Sperre: so lange startet nach dem Ende kein versehentlicher Tipp die nächste Runde
let blitz = null, blitzTimer = 0;
const blitzLaeuft = () => !!blitz && blitz.phase === 'laeuft' && S.view === 'blitz';
const blitzRekord = d => d.rekorde.blitz ? d.rekorde.blitz.wert : 0;
function blitzWoerter(d){ const da = new Set(vocabUpTo(d.level).filter(v => !v.gruppe).map(v => v.id)); return eintraege(d).filter(e => e.status !== 'neu' && da.has(e.id)); }
const blitzSymbol = `<svg class="blitzbild" viewBox="0 0 24 24" aria-hidden="true">${BLITZ_BILD}</svg>`;
function blitzKnopf(d){
  const frei = blitzWoerter(d).length >= BLITZ_MIN, rekord = blitzRekord(d);
  return `<button class="spiel" type="button" data-act="blitz" ${frei ? '' : 'disabled'}>${blitzSymbol}<span><b>${T('Blitzrunde', 'Lightning round')}</b><small>${!frei ? T(`ab ${BLITZ_MIN} gelernten Vokabeln`, `from ${BLITZ_MIN} learned words`) : rekord ? T(`Rekord: ${rekord}`, `Record: ${rekord}`) : T(`${BLITZ_ZEIT / 1000} Sekunden`, `${BLITZ_ZEIT / 1000} seconds`)}</small></span></button>`;
}
function zeigeBlitz(){
  if(blitzWoerter(data()).length < BLITZ_MIN) return;
  clearInterval(blitzTimer); blitz = { phase:'start' }; S.view = 'blitz'; render(); scrollTo(0, 0);
}
/* Gemischt, aber bald fällige Wörter zuletzt, sonst würde das Spiel beim Lernen die Lösung verraten */
function spielStapel(d, eintraege){
  const ruhig = e => !tagFaellig(e) && e.ab > d.frage + PAARE_RUHE, alle = mischen(eintraege);
  return [...alle.filter(ruhig), ...alle.filter(e => !ruhig(e))].map(e => e.id);
}
const blitzStapel = ohne => { const d = data(); return spielStapel(d, blitzWoerter(d).filter(e => e.id !== ohne)); };
function blitzLos(){
  if(!blitz || blitz.phase === 'laeuft' || (blitz.phase === 'ende' && Date.now() - blitz.bis < BLITZ_SPERRE)) return;
  if(TON) TON.cancel();
  blitz = { phase:'laeuft', stapel:blitzStapel(), id:null, bis:Date.now() + BLITZ_ZEIT, spaetestens:Date.now() + BLITZ_MAX, richtig:0, offen:[] };
  blitz.id = blitz.stapel.shift();
  render(); // das Feld bekommt den Fokus noch im Klick, sonst ginge die Handy-Tastatur nicht auf
  $app.querySelector('.card').scrollIntoView();
  clearInterval(blitzTimer); blitzTimer = setInterval(blitzUhr, 100);
}
function blitzUhr(){
  if(!blitzLaeuft()){ clearInterval(blitzTimer); blitz = null; return; } // Seite verlassen
  const rest = Math.max(0, blitz.bis - Date.now());
  if(!rest) return blitzEnde();
  const s = Math.ceil(rest / 1000), uhr = document.getElementById('blitzUhr');
  if(uhr.textContent !== String(s)) uhr.textContent = s;
  uhr.parentElement.classList.toggle('knapp', s <= BLITZ_KNAPP);
  document.getElementById('blitzBalken').style.width = Math.min(1, rest / BLITZ_ZEIT) * 100 + '%';
}
const blitzStimmt = antwort => { const n = ohneE(antwort); return !!n && uebersetzungen(vokabel(blitz.id)).flat().some(w => ohneE(w) === n); };
/* Das Eingabefeld bleibt dasselbe und nur die Texte wechseln, damit die Handy-Tastatur offen bleibt */
function blitzAntwort(weg = false){
  if(!blitzLaeuft()) return;
  if(Date.now() >= blitz.bis) return blitzEnde();
  const feld = document.getElementById('blitzFeld'), antwort = weg ? '' : feld.value.trim();
  if(!antwort && !weg){ feld.focus(); return; }
  const v = vokabel(blitz.id), gut = !weg && blitzStimmt(antwort), letzte = document.getElementById('blitzLetzte');
  if(gut) blitz.richtig++; else blitz.offen.push({ id:v.id, antwort });
  const vorher = blitz.bis;
  blitz.bis = Math.max(Date.now(), Math.min(blitz.spaetestens, blitz.bis + (gut ? BLITZ_PLUS : -BLITZ_MINUS)));
  const zeit = !gut ? ` (−${BLITZ_MINUS / 1000} ${T('Sek.', 'sec')})` : blitz.bis - vorher === BLITZ_PLUS ? ` (+${BLITZ_PLUS / 1000} ${T('Sek.', 'sec')})` : ''; // kurz vor BLITZ_MAX kommt nichts mehr dazu
  letzte.className = `blitzletzte ${gut ? 'ok' : 'bad'}`;
  letzte.innerHTML = `${gut ? T('Richtig', 'Right') : weg ? T('Übersprungen', 'Skipped') : T('Falsch', 'Wrong')}${zeit}: <b lang="pt">${esc(anzeigePt(v))}</b> = ${esc(anzeigeDe(v))}`;
  if(!blitz.stapel.length) blitz.stapel = blitzStapel(v.id);
  blitz.id = blitz.stapel.shift();
  document.getElementById('blitzZahl').textContent = blitz.richtig;
  document.getElementById('blitzWort').innerHTML = blitzWort();
  feld.value = ''; feld.focus();
  blitzUhr(); // die neue Zeit sofort zeigen, vielleicht ist sie jetzt um
}
function blitzEnde(){
  clearInterval(blitzTimer);
  if(blitzStimmt(document.getElementById('blitzFeld').value)) blitz.richtig++; // beim Abpfiff schon richtig getippt
  const d = data(), alt = blitzRekord(d);
  Object.assign(blitz, { phase:'ende', alt, neu:blitz.richtig > alt, pasteis:Math.floor(blitz.richtig / PASTEL_BLITZ) });
  d.folgePasteis += blitz.pasteis;
  if(blitz.neu) d.rekorde.blitz = { wert:blitz.richtig, tag:heutigerTag() };
  persist(); render(); scrollTo(0, 0);
}
const blitzWort = () => { const v = vokabel(blitz.id); return esc(anzeigePt(v)) + gen(v) + person(v); };
function viewBlitz(){
  const n = blitz.richtig, rekord = blitzRekord(data());
  if(blitz.phase === 'laeuft') return `${topbar()}
  <div class="card blitz">
    <div class="blitzkopf"><span class="blitzzeit" role="timer" aria-label="${T('Sekunden übrig', 'Seconds left')}"><b id="blitzUhr">${BLITZ_ZEIT / 1000}</b><small>${T('Sek.', 'sec')}</small></span><span class="blitzstand"><b id="blitzZahl">${n}</b><small>${T('richtig', 'right')}</small></span><button class="btn ghost small" data-act="home">${T('Beenden', 'Quit')}</button></div>
    <div class="progress" aria-hidden="true"><i id="blitzBalken" style="width:100%"></i></div>
    <div class="word" id="blitzWort" lang="pt" aria-live="polite">${blitzWort()}</div>
    <form id="blitzForm" class="bars" novalidate>
      <input class="bar" id="blitzFeld" type="text" lang="${SPRACHE}" placeholder="${T('Übersetzung', 'Translation')}" aria-label="${T('Übersetzung', 'Translation')}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next">
      <div class="blitzknoepfe"><button class="btn" type="submit">${T('Prüfen', 'Check')}</button><button class="btn ghost" type="button" data-act="blitzweg">${T('Weiß ich nicht', 'Don’t know')}</button></div>
    </form>
    <p class="blitzletzte" id="blitzLetzte" role="status">${T('Eine Übersetzung reicht.', 'One translation is enough.')}</p>
  </div>`;
  if(blitz.phase === 'ende') return `${topbar()}
  <div class="card">
    <h2 id="blitzTitel" tabindex="-1">${T('Zeit um!', 'Time’s up!')}</h2>
    <p class="blitzergebnis"><b>${n}</b><span>${n === 1 ? T('Übersetzung geschafft', 'translation done') : T('Übersetzungen geschafft', 'translations done')}</span></p>
    ${blitz.neu ? `<div class="result ok">${blitz.alt ? T('Neuer Rekord!', 'New record!') : T('Dein erster Rekord!', 'Your first record!')}${blitz.alt ? `<small>${T(`Bisher waren es ${blitz.alt}.`, `It was ${blitz.alt} before.`)}</small>` : ''}</div>`
      : n ? `<p class="muted">${n === blitz.alt ? T(`Genau so viele wie bei deinem Rekord (${blitz.alt}).`, `Exactly as many as your record (${blitz.alt}).`) : T(`Dein Rekord: ${blitz.alt}`, `Your record: ${blitz.alt}`)}</p>`
      : `<p class="muted">${T('Diesmal hat es nicht geklappt. Versuch es gleich noch einmal!', 'It did not work out this time. Try again!')}</p>`}
    ${blitz.pasteis ? neuePasteisFeld([[blitz.pasteis, T(`${blitz.pasteis * PASTEL_BLITZ} richtige Wörter in einer Blitzrunde`, `${blitz.pasteis * PASTEL_BLITZ} right words in one lightning round`)]]) : ''}
    ${blitz.offen.length ? `<div class="field"><h3>${T('Das war noch offen', 'Still to practise')}</h3><div class="list">${blitz.offen.map(({ id, antwort }) => { const v = vokabel(id); return `<div class="item"><div><div class="pt">${esc(anzeigePt(v))}${gen(v)}${person(v)} ${laut(v, true)}</div><div class="small">${esc(anzeigeDe(v))}</div>${antwort ? `<div class="small muted">${T('Deine Antwort:', 'Your answer:')} ${esc(antwort)}</div>` : ''}</div></div>`; }).join('')}</div></div>` : ''}
    <div class="actions"><button class="btn" data-act="blitzlos">${T('Noch einmal', 'Play again')}</button><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
    <p class="note">${T('Die Blitzrunde ändert nichts an deinem Lernstand.', 'The lightning round does not change your learning progress.')}</p>
  </div>`;
  return `${topbar()}
  <div class="card">
    <div><h2>${T('Blitzrunde', 'Lightning round')}</h2><p class="muted">${T(`Du startest mit ${BLITZ_ZEIT / 1000} Sekunden. Tippe so viele Übersetzungen ein, wie du schaffst.`, `You start with ${BLITZ_ZEIT / 1000} seconds. Type in as many translations as you can.`)}</p></div>
    <p class="blitzergebnis">${blitzSymbol}<b>${rekord || '–'}</b><span>${rekord ? T('Dein Rekord', 'Your record') : T('Noch kein Rekord', 'No record yet')}</span></p>
    <ul class="blitzregeln"><li>${T(`Richtig: ${BLITZ_PLUS / 1000} Sekunden dazu.`, `Right: ${BLITZ_PLUS / 1000} extra seconds.`)}</li><li>${T(`Falsch oder „Weiß ich nicht“: ${BLITZ_MINUS / 1000} Sekunden weniger.`, `Wrong or “Don’t know”: ${BLITZ_MINUS / 1000} seconds less.`)}</li><li>${T(`Je ${PASTEL_BLITZ} richtige Wörter bekommst du am Ende ${pastelText(1)}.`, `For every ${PASTEL_BLITZ} right words you get ${pastelText(1)} at the end.`)}</li><li>${T(`Nach ${BLITZ_MAX / 60000} Minuten ist spätestens Schluss.`, `The round ends after ${BLITZ_MAX / 60000} minutes at the latest.`)}</li><li>${T('Es kommen nur Vokabeln, die du schon gelernt hast.', 'Only words you have already learned come up.')}</li><li>${T('Hat ein Wort mehrere Übersetzungen, reicht eine.', 'If a word has several translations, one is enough.')}</li><li>${T('An deinem Lernstand ändert die Runde nichts.', 'The round does not change your learning progress.')}</li></ul>
    <div class="actions"><button class="btn" data-act="blitzlos">${T('Los geht’s', 'Let’s go')}</button><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
  </div>`;
}

/* ---------- MINI-GESCHICHTEN (Texte in geschichten.js) ----------
   Kurze portugiesische Texte aus Wörtern, die man schon kennt, mit drei Fragen dazu. Jede wird ab einer bestimmten Stufe frei (ab), und zwar sobald man diese Stufe erreicht hat.
   Wörter, die noch nicht dran waren, sind gepunktet unterstrichen, Antippen zeigt die Übersetzung (wie bei den Lückensätzen, hier auf jeder Stufe).
   Die Übersetzung der ganzen Geschichte gibt es erst nach der letzten Frage, sonst würde sie die Antworten verraten.
   Die Fragen ändern nichts an Status, Abständen, Fehler-Speicher und Pastéis. Nur die Lernzeit läuft weiter, bis alle Fragen beantwortet sind.
   d.geschichten[id] = so viele Antworten waren beim besten Mal richtig (0 bis 3). Kein Eintrag = noch nicht geschafft.
   geschichte = { g:Geschichte, reihen:[gemischte Reihenfolge der Antworten je Frage], antworten:[gewählte Antwort oder null] } */
const ALLE_GESCHICHTEN = typeof GESCHICHTEN !== 'undefined' ? GESCHICHTEN : [];
let geschichte = null;
function baueGeschichten(d){
  const alt = d.geschichten || {}, neu = {};
  ALLE_GESCHICHTEN.forEach(g => { const n = Number(alt[g.id]); if(alt[g.id] != null && Number.isInteger(n) && n >= 0) neu[g.id] = Math.min(n, g.fragen.length); });
  return neu;
}
/* In Geschichten nach Stufe HILFE_BIS sind diese kleinen Wörter nicht mehr unterstrichen, sonst wäre fast jedes zweite Wort markiert */
const KLEINE_WOERTER = new Set('o a os as um uma e é está estão tem com mas de do da dos das em no na nos nas ao num numa'.split(' '));
const geschichteFrei = (d, g) => d.level >= g.ab - 1;
const geschichteFertig = () => geschichte.antworten.every(a => a !== null);
const geschichteLaeuft = () => S.view === 'geschichte' && !!geschichte && !geschichteFertig();
const GESCHICHTE_BILD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.2C10 4.7 7 4.3 3 4.6v13.6c4-.3 7 .1 9 1.6 2-1.5 5-1.9 9-1.6V4.6c-4-.3-7 .1-9 1.6zM12 6.2v13.6M6 8.6c1.3 0 2.3.1 3.3.4M6 12c1.3 0 2.3.1 3.3.4M18 8.6c-1.3 0-2.3.1-3.3.4M18 12c-1.3 0-2.3.1-3.3.4"/></svg>';
function geschichtenKnopf(d){
  const frei = ALLE_GESCHICHTEN.filter(g => geschichteFrei(d, g)), neu = frei.filter(g => !(g.id in d.geschichten)).length, gesamt = ALLE_GESCHICHTEN.length;
  if(!gesamt) return '';
  const stand = !frei.length ? T(`ab Stufe ${ALLE_GESCHICHTEN[0].ab}`, `from level ${ALLE_GESCHICHTEN[0].ab}`) : neu ? T(neu === 1 ? '1 neue zum Lesen' : `${neu} neue zum Lesen`, `${neu} new to read`) : T(`${frei.length} von ${gesamt} gelesen`, `${frei.length} of ${gesamt} read`);
  return `<button class="spiel" type="button" data-act="geschichten">${GESCHICHTE_BILD}<span><b>${T('Mini-Geschichten', 'Mini stories')}</b><small>${stand}</small></span></button>`;
}
function zeigeGeschichten(){ geschichte = null; S.view = 'geschichten'; render(); scrollTo(0, 0); document.getElementById('geschichtenTitel').focus({ preventScroll:true }); }
function zeigeGeschichte(id){
  const g = ALLE_GESCHICHTEN.find(x => x.id === id);
  if(!g || !geschichteFrei(data(), g)) return;
  geschichte = { g, reihen:g.fragen.map(f => mischen(f.a.map((_, i) => i))), antworten:g.fragen.map(() => null) };
  S.view = 'geschichte'; render(); scrollTo(0, 0); document.getElementById('geschichteTitel').focus({ preventScroll:true });
}
function viewGeschichten(){
  const d = data();
  return `${topbar()}
  <div class="card">
    <div><h2 id="geschichtenTitel" tabindex="-1">${T('Mini-Geschichten', 'Mini stories')}</h2><p class="muted">${T('Kurze Texte aus Wörtern, die du schon kennst. Mit jeder höheren Stufe kommen neue dazu.', 'Short texts made of words you already know. Higher levels unlock more of them.')}</p></div>
    <div class="list">${ALLE_GESCHICHTEN.map(g => {
      const frei = geschichteFrei(d, g), n = d.geschichten[g.id], titel = frei ? `<b lang="pt">${esc(g.titel[0])}</b>` : `<b>${T(`Ab Stufe ${g.ab}`, `From level ${g.ab}`)}</b>`;
      const stand = !frei ? T('Noch gesperrt', 'Still locked') : n === undefined ? T('Neu', 'New') : T(`${n} von ${g.fragen.length} richtig`, `${n} of ${g.fragen.length} right`);
      return `<button class="geschichtenzeile${n === undefined ? '' : ' gelesen'}" type="button" data-act="geschichte" data-id="${g.id}"${frei ? '' : ' disabled'}>${frei ? GESCHICHTE_BILD : SCHLOSS}<span>${titel}<small>${stand}</small></span>${frei ? '<i aria-hidden="true">›</i>' : ''}</button>`;
    }).join('')}</div>
    <div class="actions"><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
  </div>`;
}
/* Ein Absatz, neue Wörter zum Antippen. Bekannt sind alle Vokabeln aus den Stufen vor „ab“ und vor der eigenen Stufe */
function geschichtenText(pt, g){
  const stufe = Math.max(g.ab - 2, data().level - 1), bekannt = bekannteWoerter(stufe), hilfen = new Map(Object.entries(g.hilfe || {}));
  STUFEN.slice(0, stufe + 1).forEach(st => st.vokabeln.forEach(v => { if(v.w) [v.w, v.pt + 's', v.w + 's'].forEach(x => bekannt.add(x)); }));
  const re = new RegExp('(?:' + [...hilfen.keys()].sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}-])|' + HILFE_RE.source, 'giu');
  let html = '', ab = 0;
  for(const m of pt.matchAll(re)){
    const w = m[0].toLowerCase(), eigen = hilfen.get(w), hilfe = bekannt.has(w) || (!eigen && g.ab > HILFE_BIS && KLEINE_WOERTER.has(w)) ? '' : eigen ? T(...eigen) : hilfeZu(m[0], pt, bekannt, {});
    html += esc(pt.slice(ab, m.index)) + (hilfe ? `<span class="hilfe" role="button" tabindex="0" data-act="hilfe" data-text="${esc(hilfe)}">${esc(m[0])}</span>` : esc(m[0]));
    ab = m.index + m[0].length;
  }
  return (html + esc(pt.slice(ab))).replace(/\n/g, '<br>');
}
/* Alles unter dem Text. Wird nach jeder Antwort allein erneuert, damit die Seite nicht springt */
function geschichtenFragen(){
  const { g, reihen, antworten } = geschichte, fertig = geschichteFertig(), richtig = antworten.filter(a => a === 0).length;
  const naechste = ALLE_GESCHICHTEN.find(x => x !== g && geschichteFrei(data(), x) && !(x.id in data().geschichten));
  return `<h3>${T('Hast du alles verstanden?', 'Did you understand everything?')}</h3>
    ${g.fragen.map((f, i) => `<div class="geschichtenfrage" role="group" aria-labelledby="gf${i}"><p id="gf${i}"><b>${i + 1}. ${esc(T(...f.f))}</b></p>${reihen[i].map(a => {
      const da = antworten[i] !== null, art = !da ? '' : a === 0 ? ' ok' : a === antworten[i] ? ' bad' : '';
      return `<button class="antwort${art}" type="button" data-act="geschichteantwort" data-frage="${i}" data-a="${a}"${da ? ' disabled' : ''}>${esc(T(...f.a[a]))}${art === ' ok' ? `<span aria-label="${T('richtig', 'right')}">✓</span>` : art ? `<span aria-label="${T('falsch', 'wrong')}">✗</span>` : ''}</button>`;
    }).join('')}</div>`).join('')}
    ${fertig ? `<div class="result ${richtig === g.fragen.length ? 'ok' : 'neutral'}" id="geschichteErgebnis" tabindex="-1">${richtig === g.fragen.length ? T('Super, alles richtig!', 'Great, all right!') : T(`${richtig} von ${g.fragen.length} richtig`, `${richtig} of ${g.fragen.length} right`)}</div>
    <details class="uebersetzung"><summary>${T('Übersetzung ansehen', 'See the translation')}</summary>${g.text.map(a => `<p>${esc(T(a[1], a[2]))}</p>`).join('')}</details>` : ''}
    <div class="actions">${fertig && naechste ? `<button class="btn" data-act="geschichte" data-id="${naechste.id}">${T('Nächste Geschichte', 'Next story')}</button>` : ''}<button class="btn ghost" data-act="geschichten">${T('Alle Geschichten', 'All stories')}</button></div>`;
}
function viewGeschichte(){
  const { g } = geschichte;
  return `${topbar()}
  <div class="card">
    <div><p class="eyebrow">${T('Mini-Geschichte', 'Mini story')}</p><h2 id="geschichteTitel" lang="pt" tabindex="-1">${esc(g.titel[0])}</h2><p class="muted">${esc(T(g.titel[1], g.titel[2]))}</p></div>
    <p class="small muted">${T('Tippe auf ein gepunktetes Wort, dann siehst du die Übersetzung.', 'Tap a dotted word to see its translation.')}</p>
    ${g.text.map(a => `<div class="mitlaut geschichtenabsatz"><p class="geschichtentext" lang="pt">${geschichtenText(a[0], g)}</p>${lautKnopf(esc(a[0].replace(/– ?/g, '').replace(/\n/g, ' ')), true)}</div>`).join('')}
    <div class="geschichtenfragen" id="geschichtenFragen">${geschichtenFragen()}</div>
  </div>`;
}
function geschichteAntwort(frage, a){
  if(!geschichteLaeuft() || geschichte.antworten[frage] !== null) return;
  geschichte.antworten[frage] = a;
  const fertig = geschichteFertig();
  if(fertig){ const d = data(), { g, antworten } = geschichte; d.geschichten[g.id] = Math.max(d.geschichten[g.id] || 0, antworten.filter(x => x === 0).length); persist(); }
  const feld = document.getElementById('geschichtenFragen'); feld.innerHTML = geschichtenFragen();
  (fertig ? document.getElementById('geschichteErgebnis') : feld.querySelector('.antwort:enabled')).focus({ preventScroll:!fertig });
}

/* „Mehrzahl üben“ und der Buchstabensalat sind erst ab Stufe UEBUNG_STUFE frei, vorher kennt man zu wenige Wörter (Jupiters Wunsch). Danach gelten zusätzlich MEHRZAHL_MIN und SALAT_AB */
const UEBUNG_STUFE = 2, uebungFrei = d => d.level + 1 >= UEBUNG_STUFE, uebungAb = () => T(`ab Stufe ${UEBUNG_STUFE}`, `from level ${UEBUNG_STUFE}`);
/* ---------- MEHRZAHL ÜBEN ----------
   Eigene Übung auf der Übersicht (Jupiters Wunsch): Aus „o pão“ wird „os pães“. Der Artikel steht schon da, getippt wird nur das Wort („os pães“ zählt auch).
   Eine Runde hat MEHRZAHL_RUNDE Nomen, nur schon abgefragte aus den Stufen bis zur erreichten, und nur solche mit pl in vokabeln.js.
   Zuerst kommen die, die zuletzt falsch waren (höchstens MEHRZAHL_FALSCH), dann bis MEHRZAHL_KNIFFLIG knifflige (nicht einfach ein -s dran), der Rest sind einfache.
   Alle Akzente müssen stimmen, wie beim Lernen. Nach jeder Antwort steht die passende Regel da.
   Die Übung zählt nicht als Frage: Status, Abstände, Fehler-Speicher und Pastéis bleiben, wie sie sind. Nur die Lernzeit läuft weiter.
   d.mehrzahl = [ids], deren Mehrzahl zuletzt falsch war. Ist sie wieder richtig, fällt die id heraus.
   mehrzahl = { phase:'start' | 'laeuft' | 'ende', stapel:[ids], nr, richtig, antwort, geprueft, gut, offen:[{ id, antwort }] } */
const MEHRZAHL_RUNDE = 10, MEHRZAHL_MIN = 10, MEHRZAHL_FALSCH = 5, MEHRZAHL_KNIFFLIG = 7;
let mehrzahl = null;
const mehrzahlLaeuft = () => !!mehrzahl && mehrzahl.phase === 'laeuft' && S.view === 'mehrzahl';
function baueMehrzahl(d){ return Array.isArray(d.mehrzahl) ? [...new Set(d.mehrzahl)].filter(id => VOCAB.some(v => v.id === id && v.pl)) : []; }
const plFormen = v => v.pl.split('|');
const plArtikel = v => v.g === 'f' ? 'as' : 'os';
const plKnifflig = v => plFormen(v)[0] !== v.pt + 's';
/* Regeln: erste passende gilt. passt(Einzahl, Mehrzahl) bekommt das Wort, das sich verändert, bei „casa de banho“ also „casa“ und „casas“ */
const PL_REGELN = [
  { passt:(e, m) => e === m, bsp:['o lápis', 'os lápis'], text:['Endet ein Wort auf ein unbetontes -s, bleibt es gleich.', 'If a word ends in an unstressed -s, it stays the same.'] },
  { passt:(e, m) => e.endsWith('ão') && m.endsWith('ões'), bsp:['o avião', 'os aviões'], text:['Die meisten Wörter auf -ão bekommen -ões.', 'Most words in -ão change to -ões.'] },
  { passt:(e, m) => e.endsWith('ão') && m.endsWith('ães'), bsp:['o pão', 'os pães'], text:['Nur wenige Wörter auf -ão bekommen -ães. Die muss man sich merken.', 'Only a few words in -ão change to -ães. You have to memorise them.'] },
  { passt:(e, m) => e.endsWith('ão') && m.endsWith('ãos'), bsp:['a mão', 'as mãos'], text:['Einige Wörter auf -ão bekommen nur ein -s. Die muss man sich merken.', 'Some words in -ão only take an -s. You have to memorise them.'] },
  { passt:e => e.endsWith('m'), bsp:['o homem', 'os homens'], text:['Aus -m am Ende wird -ns.', 'A final -m changes to -ns.'] },
  { passt:e => e.endsWith('l'), bsp:['o jornal', 'os jornais'], text:['Aus -l am Ende wird -is: -al wird zu -ais, -el zu -éis oder -eis, -ol zu -óis.', 'A final -l changes to -is: -al becomes -ais, -el becomes -éis or -eis, -ol becomes -óis.'] },
  { passt:e => /[rzs]$/.test(e), bsp:['a flor', 'as flores'], text:['Nach -r, -z und betontem -s am Ende kommt -es dazu.', 'After a final -r, -z or stressed -s, add -es.'] },
  { passt:() => true, bsp:['a casa', 'as casas'], text:['Endet ein Wort auf einen Vokal, kommt meistens nur ein -s dazu.', 'If a word ends in a vowel, you usually just add -s.'] }
];
/* Zusätze zu einzelnen Wörtern, bei denen die Regel allein nicht reicht */
const PL_EXTRA = {
  'avô':['„os avôs“ sind die Großväter. „os avós“ zählt auch, das heißt meistens „die Großeltern“.', '“os avôs” are the grandfathers. “os avós” counts too, it usually means “the grandparents”.'],
  'avó':['„as avós“ sind die Großmütter, „os avós“ die Großeltern.', '“as avós” are the grandmothers, “os avós” the grandparents.'],
  'pai':['„os pais“ heißt meistens „die Eltern“.', '“os pais” usually means “the parents”.'],
  'mês':['Der Akzent fällt dabei weg.', 'The accent is dropped.'],
  'raiz':['Dabei kommt ein Akzent auf das i.', 'The i gets an accent.'],
  'verão':['„verãos“ kommt seltener vor und zählt auch.', '“verãos” is less common and counts too.'],
  'pôr do sol':['Nur „pôr“ verändert sich und verliert dabei den Akzent.', 'Only “pôr” changes, and it loses its accent.'],
  'guarda-chuva':['„guarda“ bleibt gleich, denn es kommt vom Verb „guardar“.', '“guarda” stays the same because it comes from the verb “guardar”.']
};
function plRegel(v){
  const e = v.pt.split(/[ -]/), m = plFormen(v)[0].split(/[ -]/), anders = e.map((w, i) => i).filter(i => e[i] !== m[i]), i = anders[0] ?? 0;
  const regel = PL_REGELN.find(r => r.passt(e[i], m[i])), extra = PL_EXTRA[v.pt];
  const teile = extra || e.length < 2 || !anders.length ? '' : anders.length > 1 ? T('Hier stehen beide Wörter in der Mehrzahl.', 'Both words take the plural here.') : T(`Nur „${e[i]}“ steht in der Mehrzahl, der Rest bleibt gleich.`, `Only “${e[i]}” takes the plural, the rest stays the same.`);
  return [T(...regel.text), teile, extra && T(...extra)].filter(Boolean).join(' ');
}
function mehrzahlWoerter(d){ const da = new Set(vocabUpTo(d.level).filter(v => v.pl).map(v => v.id)); return eintraege(d).filter(e => e.status !== 'neu' && da.has(e.id)).map(e => vokabel(e.id)); }
const MEHRZAHL_BILD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 8.5V5.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3M5.5 8.5h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM9.5 11.7v5.6M6.7 14.5h5.6"/></svg>';
function mehrzahlKnopf(d){
  const frei = uebungFrei(d) && mehrzahlWoerter(d).length >= MEHRZAHL_MIN, n = d.mehrzahl.length;
  return `<button class="spiel" type="button" data-act="mehrzahl" ${frei ? '' : 'disabled'}>${MEHRZAHL_BILD}<span><b>${T('Mehrzahl üben', 'Practise plurals')}</b><small>${!uebungFrei(d) ? uebungAb() : !frei ? T(`ab ${MEHRZAHL_MIN} gelernten Nomen`, `from ${MEHRZAHL_MIN} learned nouns`) : n ? T(`${n} noch einmal üben`, `${n} to practise again`) : 'o pão, os pães'}</small></span></button>`;
}
function zeigeMehrzahl(){
  if(!uebungFrei(data()) || mehrzahlWoerter(data()).length < MEHRZAHL_MIN) return;
  mehrzahl = { phase:'start' }; S.view = 'mehrzahl'; render(); scrollTo(0, 0);
}
/* Wörter, die beim Lernen gleich dran sind, kommen zuletzt, sonst würde die Übung dort die Lösung verraten */
function mehrzahlStapel(){
  const d = data(), ruhig = v => { const e = eintrag(d, v.id); return !tagFaellig(e) && e.ab > d.frage + PAARE_RUHE; };
  const gemischt = mischen(mehrzahlWoerter(d)), alle = [...gemischt.filter(ruhig), ...gemischt.filter(v => !ruhig(v))], runde = [];
  const nimm = (passt, bis) => alle.forEach(v => { if(runde.length < bis && !runde.includes(v) && passt(v)) runde.push(v); });
  nimm(v => d.mehrzahl.includes(v.id), MEHRZAHL_FALSCH);
  nimm(plKnifflig, MEHRZAHL_KNIFFLIG);
  nimm(v => !plKnifflig(v), MEHRZAHL_RUNDE);
  nimm(() => true, MEHRZAHL_RUNDE);
  return mischen(runde).map(v => v.id);
}
function mehrzahlLos(){
  if(!mehrzahl || mehrzahl.phase === 'laeuft') return;
  mehrzahl = { phase:'laeuft', stapel:mehrzahlStapel(), nr:0, richtig:0, antwort:'', geprueft:false, gut:false, offen:[] };
  render(); $app.querySelector('.card').scrollIntoView(); // das Feld bekommt den Fokus noch im Klick, sonst ginge die Handy-Tastatur nicht auf
}
function mehrzahlPruefe(weg = false){
  if(!mehrzahlLaeuft() || mehrzahl.geprueft) return;
  const feld = document.getElementById('a0'), v = vokabel(mehrzahl.stapel[mehrzahl.nr]), d = data();
  const antwort = weg ? '' : feld.value.trim().replace(new RegExp(`^${plArtikel(v)}\\s+(?=\\S)`, 'i'), '');
  if(!antwort && !weg){ feld.focus(); return; }
  const gut = plFormen(v).includes(norm(antwort));
  Object.assign(mehrzahl, { antwort, gut, geprueft:true });
  if(gut) mehrzahl.richtig++; else mehrzahl.offen.push({ id:v.id, antwort });
  d.mehrzahl = d.mehrzahl.filter(id => id !== v.id); if(!gut) d.mehrzahl.push(v.id);
  persist(); render();
}
function mehrzahlWeiter(){
  if(!mehrzahlLaeuft() || !mehrzahl.geprueft) return;
  Object.assign(mehrzahl, { nr:mehrzahl.nr + 1, antwort:'', geprueft:false, gut:false });
  if(mehrzahl.nr >= mehrzahl.stapel.length){ mehrzahl.phase = 'ende'; render(); scrollTo(0, 0); } else render();
}
const plGross = (v, form = plFormen(v)[0]) => gross(form, v);
const plPaar = v => `<span lang="pt">${artikelVon(v)} ${esc(anzeigePt(v))} → <b>${plArtikel(v)} ${esc(plGross(v))}</b></span>`;
function mehrzahlErgebnis(v){
  const m = mehrzahl, regel = `<small>${esc(plRegel(v))}</small>`, sinn = `<small><span lang="pt">${esc(anzeigePt(v))}</span> = ${esc(anzeigeDe(v))}</small>`;
  if(m.gut) return `<div class="result ok">${T('Richtig!', 'Correct!')} ${plPaar(v)}${sinn}${regel}</div>`;
  const gleich = z => z.toLowerCase(), loesung = plGross(v), u = m.antwort && m.antwort.length <= 80 ? unterschied(m.antwort, loesung, gleich) : null;
  const vergleich = u && u.kosten <= MARKIEREN_BIS * Math.max(m.antwort.length, loesung.length)
    ? `<dl class="vergleich"><dt>${T('Du', 'You')}</dt><dd lang="pt">${markiert(m.antwort, u.a)}</dd><dt>${T('Richtig', 'Correct')}</dt><dd lang="pt">${markiert(loesung, u.b)}</dd></dl>` : '';
  const akzent = m.antwort && plFormen(v).some(f => ohneAkzent(f) === ohneAkzent(norm(m.antwort))) ? `<small>${T('Nur die Akzente stimmen nicht.', 'Only the accents are wrong.')}</small>` : '';
  return `<div class="result bad">${T('Nicht ganz. Richtig wäre:', 'Not quite. The right answer is:')} ${plPaar(v)}${vergleich}${akzent}${sinn}${regel}</div>`;
}
function viewMehrzahl(){
  const m = mehrzahl;
  if(m.phase === 'laeuft'){
    const v = vokabel(m.stapel[m.nr]), zahl = m.stapel.length;
    return `${topbar()}
  <div class="card">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span class="eyebrow">${T('Mehrzahl üben', 'Practise plurals')} · ${m.nr + 1}/${zahl}</span><button class="btn ghost small" data-act="home" style="flex:none">${T('Beenden', 'Quit')}</button></div>
    <div class="progress" aria-hidden="true"><i style="width:${Math.round((m.nr + (m.geprueft ? 1 : 0)) / zahl * 100)}%"></i></div>
    <div><p class="muted">${T('Wie heißt die Mehrzahl?', 'What is the plural?')}</p><div class="mitlaut"><div class="word" lang="pt">${artikelVon(v)} ${esc(anzeigePt(v))}</div>${m.geprueft ? lautKnopf(esc(`${plArtikel(v)} ${plFormen(v)[0]}`)) : ''}</div></div>
    <form id="mehrzahlForm" class="bars" novalidate>
      <div class="plzeile"><span lang="pt" aria-hidden="true">${plArtikel(v)}</span><input class="bar${m.geprueft ? m.gut ? ' ok' : ' bad' : ''}" id="a0" type="text" lang="pt" aria-label="${T(`Mehrzahl, nach dem Artikel „${plArtikel(v)}“`, `Plural, after the article “${plArtikel(v)}”`)}" placeholder="${T('Mehrzahl', 'Plural')}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" value="${esc(m.antwort)}" ${m.geprueft ? 'disabled' : ''}></div>
      ${m.geprueft ? '' : `<div class="zeichen" role="group" aria-label="${T('Sonderzeichen einfügen', 'Insert special characters')}">${SONDERZEICHEN.map(z => `<button type="button" data-act="zeichen" data-z="${z}">${z}</button>`).join('')}</div>
      <button class="btn" type="submit">${T('Prüfen', 'Check')}</button><button class="btn ghost" type="button" data-act="mehrzahlweg">${T('Weiß ich nicht', 'I don’t know')}</button>`}
    </form>
    ${m.geprueft ? `<div role="status">${mehrzahlErgebnis(v)}</div>
    <button class="btn" id="nextBtn" type="button" data-act="mehrzahlweiter">${m.nr + 1 < zahl ? T('Weiter', 'Next') : T('Zum Ergebnis', 'See result')}</button>` : ''}
  </div>`;
  }
  if(m.phase === 'ende') return `${topbar()}
  <div class="card">
    <h2 id="mehrzahlTitel" tabindex="-1">${m.offen.length ? T('Runde geschafft!', 'Round finished!') : T('Alles richtig!', 'All correct!')}</h2>
    <p class="blitzergebnis"><b>${m.richtig}</b><span>${T(`von ${m.stapel.length} richtig`, `of ${m.stapel.length} correct`)}</span></p>
    ${m.offen.length ? `<div class="field"><h3>${T('Das kommt in der nächsten Runde wieder', 'These come back in the next round')}</h3><div class="list">${m.offen.slice(0, MEHRZAHL_FALSCH).map(mehrzahlZeile).join('')}</div>
      ${m.offen.length > MEHRZAHL_FALSCH ? `<h3>${T('Das kommt später wieder', 'These come back later')}</h3><div class="list">${m.offen.slice(MEHRZAHL_FALSCH).map(mehrzahlZeile).join('')}</div>` : ''}</div>` : ''}
    <div class="actions"><button class="btn" data-act="mehrzahllos">${T('Noch eine Runde', 'Another round')}</button><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
  </div>`;
  return `${topbar()}
  <div class="card">
    <div><h2>${T('Mehrzahl üben', 'Practise plurals')}</h2><p class="muted">${T(`Du siehst ein Nomen in der Einzahl und tippst die Mehrzahl ein. Eine Runde hat ${MEHRZAHL_RUNDE} Nomen, die du schon gelernt hast. Was falsch war, kommt später wieder.`, `You see a noun in the singular and type in its plural. A round has ${MEHRZAHL_RUNDE} nouns you have already learned. Wrong ones come back later.`)}</p></div>
    <div class="actions"><button class="btn" data-act="mehrzahllos">${T('Los geht’s', 'Let’s go')}</button><button class="btn ghost" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
    <div class="field"><h3>${T('Die Regeln', 'The rules')}</h3><ul class="plregeln">${[...PL_REGELN].reverse().map(r => `<li><b lang="pt">${r.bsp[0]} → ${r.bsp[1]}</b><span>${T(...r.text)}</span></li>`).join('')}</ul></div>
    <p class="note">${T('An deinem Lernstand ändert die Übung nichts.', 'This exercise does not change your learning progress.')}</p>
  </div>`;
}
const mehrzahlZeile = ({ id, antwort }) => { const v = vokabel(id); return `<div class="item"><div><div class="pt">${plPaar(v)}</div>${antwort ? `<div class="small muted">${T('Deine Antwort:', 'Your answer:')} ${esc(antwort)}</div>` : ''}</div>${lautKnopf(esc(`${plArtikel(v)} ${plFormen(v)[0]}`), true)}</div>`; };

/* ---------- BUCHSTABENSALAT ----------
   Man sieht die Übersetzung und die durcheinandergewürfelten Buchstaben und tippt das portugiesische Wort zusammen („a c s a“ → „casa“).
   Eine Runde hat SALAT_RUNDE Wörter. Es kommen nur schon abgefragte Wörter (wie bei der Blitzrunde), die aus einem einzigen Wort bestehen, ohne Pronomen.
   Akzente und ç stehen auf den Buchstaben. Liegt das Wort falsch da, darf man weiter umlegen. „Tipp“ legt den nächsten richtigen Buchstaben fest hin.
   „Ohne Hilfe“ zählt ein Wort, das ohne Tipp und beim ersten Mal richtig dalag.
   Die Runde zählt nicht als Frage: Status, Abstände, Fehler-Speicher und Pastéis bleiben, wie sie sind. Nur die Lernzeit läuft weiter. Gespeichert wird nichts.
   salat = { ids, nr, kacheln:[Buchstaben], felder:[Nummer der Kachel oder null], fest:Set der Felder mit Tipp, hilfe, art:'' | 'allein' | 'hilfe' | 'offen' (leer = noch nicht gelöst), ergebnis:[{ id, art }], ende } */
const SALAT_MIN = 3, SALAT_MAX = 12, SALAT_RUNDE = 10, SALAT_AB = 5; // SALAT_AB = so viele passende Wörter braucht es mindestens
const SALAT_RE = new RegExp(`^\\p{L}{${SALAT_MIN},${SALAT_MAX}}$`, 'u');
let salat = null;
const salatLaeuft = () => !!salat && !salat.ende && S.view === 'salat';
const salatWoerter = d => blitzWoerter(d).filter(e => { const v = vokabel(e.id); return !v.p && SALAT_RE.test(ptOf(v).normalize('NFC')); });
const salatZeichen = id => [...ptOf(vokabel(id)).toLowerCase().normalize('NFC')];
function salatKnopf(d){
  const frei = uebungFrei(d) && salatWoerter(d).length >= SALAT_AB;
  return `<button class="spiel" type="button" data-act="salat"${frei ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="3.5" width="8" height="8" rx="1.8" transform="rotate(-12 6.5 7.5)"/><rect class="voll" x="13" y="5" width="8" height="8" rx="1.8" transform="rotate(14 17 9)"/><rect x="7.5" y="13.5" width="8" height="8" rx="1.8" transform="rotate(6 11.5 17.5)"/></svg><span><b>${T('Buchstabensalat', 'Word scramble')}</b><small>${!uebungFrei(d) ? uebungAb() : frei ? T('Wörter zusammensetzen', 'Put words together') : T('Lerne erst noch ein paar Wörter', 'Learn a few more words first')}</small></span></button>`;
}
function zeigeSalat(){
  const d = data(), alle = salatWoerter(d); if(!uebungFrei(d) || alle.length < SALAT_AB) return;
  if(TON) TON.cancel();
  const vorher = new Set(salat ? salat.ids : []), neu = spielStapel(d, alle); // bei „Noch einmal“ möglichst andere Wörter
  salat = { ids:[...neu.filter(id => !vorher.has(id)), ...neu.filter(id => vorher.has(id))].slice(0, SALAT_RUNDE), nr:0, ergebnis:[], ende:false };
  S.view = 'salat'; salatNeu(); render(); $app.scrollIntoView();
}
function salatNeu(){
  const wort = salatZeichen(salat.ids[salat.nr]); let k;
  do k = mischen(wort); while(k.join('') === wort.join('') && new Set(wort).size > 1); // nie schon fertig sortiert
  Object.assign(salat, { kacheln:k, felder:wort.map(() => null), fest:new Set(), hilfe:false, art:'' });
}
const salatFalsch = () => !salat.art && !salat.felder.includes(null);
function salatFelder(){
  const falsch = salatFalsch();
  return salat.felder.map((k, i) => {
    const z = k === null ? '' : esc(salat.kacheln[k]), fest = salat.fest.has(i);
    return z && !fest && !salat.art ? `<button type="button" class="${falsch ? 'falsch' : ''}" data-act="salatweg" data-i="${i}" aria-label="${T(`${z.toUpperCase()} zurücklegen`, `Take back ${z.toUpperCase()}`)}">${z}</button>`
      : `<span class="${!z ? '' : salat.art && salat.art !== 'offen' ? 'richtig' : 'fest'}"${z ? '' : ` role="img" aria-label="${T('leeres Feld', 'empty space')}"`}>${z}</span>`;
  }).join('');
}
const salatKacheln = () => salat.kacheln.map((z, k) => `<button type="button" data-act="salatleg" data-k="${k}"${salat.felder.includes(k) ? ' disabled' : ''}>${esc(z)}</button>`).join('');
/* Nach jedem Tippen nur die Buchstaben erneuern. Der Fokus bleibt auf derselben Stelle oder geht auf den nächsten freien Buchstaben */
function salatZeige(){
  const a = document.activeElement, war = a && a.closest('#salatFelder,#salatKacheln') ? `[data-act=${a.dataset.act}]${a.dataset.k ? `[data-k="${a.dataset.k}"]` : `[data-i="${a.dataset.i}"]`}:not(:disabled)` : '';
  document.getElementById('salatFelder').innerHTML = salatFelder(); document.getElementById('salatKacheln').innerHTML = salatKacheln();
  document.getElementById('salatMeldung').textContent = salatFalsch() ? T('Noch nicht richtig. Tippe oben auf Buchstaben, um sie zurückzulegen.', 'Not right yet. Tap letters at the top to take them back.') : '';
  if(war){ const el = $app.querySelector(war) || $app.querySelector('#salatKacheln button:not(:disabled),#salatFelder button'); if(el) el.focus({ preventScroll:true }); }
}
function salatPruefe(){
  const wort = salatZeichen(salat.ids[salat.nr]).join('');
  if(salat.felder.includes(null)) return salatZeige();
  if(salat.felder.map(k => salat.kacheln[k]).join('') === wort) return salatFertig(salat.hilfe ? 'hilfe' : 'allein');
  salat.hilfe = true; salatZeige();
}
function salatLege(k){
  const i = salat.felder.indexOf(null); if(salat.art || i < 0 || salat.felder.includes(k)) return;
  salat.felder[i] = k; salatPruefe();
}
function salatNimm(i){ if(salat.art || salat.fest.has(i)) return; salat.felder[i] = null; salatZeige(); }
function salatTipp(){
  if(salat.art) return;
  const wort = salatZeichen(salat.ids[salat.nr]), stimmt = i => salat.felder[i] !== null && salat.kacheln[salat.felder[i]] === wort[i];
  const i = wort.findIndex((_, n) => !stimmt(n));
  const passt = salat.kacheln.map((_, k) => k).filter(k => salat.kacheln[k] === wort[i] && !salat.felder.some((f, n) => f === k && stimmt(n))); // Buchstaben, die schon richtig liegen, bleiben dort
  const k = passt.find(x => !salat.felder.includes(x)) ?? passt[0], alt = salat.felder.indexOf(k);
  if(alt >= 0) salat.felder[alt] = null;
  salat.felder[i] = k; salat.fest.add(i); salat.hilfe = true; salatPruefe();
}
function salatFertig(art){
  salat.art = art; salat.ergebnis.push({ id:salat.ids[salat.nr], art });
  if(art === 'offen'){ // die Lösung hinlegen
    const frei = new Set(salat.kacheln.keys());
    salat.felder = salatZeichen(salat.ids[salat.nr]).map(z => { const k = [...frei].find(x => salat.kacheln[x] === z); frei.delete(k); return k; });
  }
  render();
}
function salatWeiter(){
  if(!salat.art) return;
  if(++salat.nr < salat.ids.length) salatNeu(); else salat.ende = true;
  render(); $app.scrollIntoView();
}
function viewSalat(){
  const s = salat;
  if(s.ende){
    const allein = s.ergebnis.filter(e => e.art === 'allein').length, rest = s.ergebnis.filter(e => e.art !== 'allein');
    return `${topbar()}
  <div class="card">
    <h2 id="salatTitel" tabindex="-1">${rest.length ? T('Runde geschafft!', 'Round finished!') : T('Alles ohne Hilfe, super!', 'All without help, great!')}</h2>
    <p class="blitzergebnis"><b>${allein} ${T('von', 'of')} ${s.ids.length}</b><span>${T('beim ersten Mal und ohne Hilfe', 'on the first try and without help')}</span></p>
    ${rest.length ? `<div class="field"><h3>${T('Diese Wörter waren schwerer', 'These words were harder')}</h3><div class="list">${rest.map(({ id, art }) => { const v = vokabel(id); return `<div class="item"><div><div class="pt">${esc(anzeigePt(v))}${gen(v)} ${laut(v, true)}</div><div class="small">${esc(anzeigeDe(v))}</div><div class="small muted">${art === 'offen' ? T('Nicht gelöst', 'Not solved') : T('Mit Tipp oder nach mehreren Versuchen', 'With a hint or after several tries')}</div></div></div>`; }).join('')}</div></div>` : ''}
    <div class="actions"><button class="btn" type="button" data-act="salat">${T('Noch eine Runde', 'Play another round')}</button><button class="btn ghost" type="button" data-act="home">${T('Zur Übersicht', 'To the overview')}</button></div>
    <p class="note">${T('Der Buchstabensalat ändert nichts an deinem Lernstand.', 'The word scramble does not change your learning progress.')}</p>
  </div>`;
  }
  const v = vokabel(s.ids[s.nr]);
  return `${topbar()}
  <div class="card salatkarte">
    <div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2>${T('Buchstabensalat', 'Word scramble')}</h2><button class="btn ghost small" type="button" data-act="home" style="flex:none">${T('Beenden', 'Quit')}</button></div>
    <p class="small muted">${T(`Wort ${s.nr + 1} von ${s.ids.length}. Bring die Buchstaben in die richtige Reihenfolge.`, `Word ${s.nr + 1} of ${s.ids.length}. Put the letters in the right order.`)}</p>
    <div class="word">${wortSinn(v)}</div>
    <div class="salatfelder" id="salatFelder" lang="pt" style="--l:${s.felder.length}">${salatFelder()}</div>
    ${s.art ? `<div class="result ${s.art === 'offen' ? 'bad' : 'ok'}" role="status">${s.art === 'allein' ? T('Richtig!', 'Right!') : s.art === 'hilfe' ? T('Geschafft!', 'You got it!') : T('Das war die Lösung.', 'This was the answer.')}</div>
    <div class="mitlaut"><div class="word" lang="pt">${ptLoesung(v)}</div>${laut(v)}</div>
    ${satzFeld(waehleSatz(v), v)}
    <button class="btn" type="button" id="salatWeiter" data-act="salatweiter">${s.nr + 1 < s.ids.length ? T('Nächstes Wort', 'Next word') : T('Zum Ergebnis', 'See your result')}</button>`
    : `<div class="salatkacheln" id="salatKacheln" lang="pt" role="group" aria-label="${T('Buchstaben', 'Letters')}">${salatKacheln()}</div>
    <p class="wortmeldung small" id="salatMeldung" role="status"></p>
    <div class="salatknoepfe"><button class="btn ghost" type="button" data-act="salattipp">${T('Tipp', 'Hint')}</button><button class="btn ghost" type="button" data-act="salatleer">${T('Alle zurück', 'Clear')}</button><button class="btn ghost" type="button" data-act="salatauf">${T('Weiß ich nicht', 'Don’t know')}</button></div>`}
  </div>`;
}
/* Mit echter Tastatur: Buchstaben tippen (Akzente darf man weglassen), Rücktaste nimmt den letzten zurück */
document.addEventListener('keydown', e => {
  if(!salatLaeuft() || salat.art || $app.inert || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
  if(e.key === 'Backspace'){ e.preventDefault(); const i = salat.felder.findLastIndex((k, n) => k !== null && !salat.fest.has(n)); if(i >= 0) salatNimm(i); }
  else if([...e.key].length === 1){
    const z = e.key.toLowerCase(), frei = salat.kacheln.map((_, k) => k).filter(k => !salat.felder.includes(k));
    const k = frei.find(x => salat.kacheln[x] === z) ?? frei.find(x => grundform(salat.kacheln[x]) === z);
    if(k !== undefined) salatLege(k);
  }
});

/* ---------- TUTORIAL ----------
   Startet genau einmal von selbst: wenn ein neues Konto das allererste Mal auf der Übersicht ist (d.tutorialOffen = true, Jupiters Wunsch).
   Es gilt schon beim Start als gezeigt, auch wenn man mittendrin schließt. Unter „Konto“ lässt es sich noch einmal ansehen.
   Die ganze Seite wird grau, nur der erklärte Teil bleibt hell. Das Grau ist der riesige Schatten von .tutloch, das genau über diesem Teil liegt.
   Die Ebene liegt außerhalb von #app und scrollt mit der Seite, sie übersteht deshalb auch ein render().
   ansicht = Seite, auf der der Schritt spielt; ziel = die hellen Elemente (keine Angabe = alles grau, Kasten in der Mitte).
   tippen = es gibt kein „Weiter“, man muss selbst auf den hellen Knopf tippen. Schritte, deren Ziel es gerade nicht gibt, fallen weg.
   „Überspringen“ beendet das ganze Tutorial (Jupiters Wunsch).
   stufenbild = kleine Stufe neben der Überschrift, silber oder gold.
   luecke = Lückensatz als Beispiel im Kasten, seine gepunkteten Wörter kann man antippen.
   karte = Steckbrief einer Vokabel als Beispiel im Kasten.
   suche = Suchleiste mit einem Treffer als Beispiel im Kasten.
   paare = Runde „Paare finden“ als Beispiel im Kasten.
   esel = Eselsbrücke zu einer Vokabel als Beispiel im Kasten. */
const feldMit = wahl => { const el = $app.querySelector(wahl); return el ? [el.closest('.field')] : []; };
const alle = wahl => [...$app.querySelectorAll(wahl)];
/* Die Stufe, bei der man gerade ist. Wartet die nächste noch auf ihren Kauf, die letzte geschaffte */
const eigeneStufe = () => { const da = alle('.node.aktuell'); return da.length ? da.slice(0, 1) : alle('.node[data-act=learnlevel]').sort((a, b) => a.dataset.level - b.dataset.level).slice(-1); };
/* Beispiel für den Lückensatz: ein echter Satz zu „casa“ aus Stufe 1, immer so wie am Anfang (Level 0), damit auch beim zweiten Ansehen neue Wörter darin sind */
function tutLuecke(){
  const v = STUFEN[0].vokabeln.find(x => x.pt === 'casa'), s = LUECKEN[v.id].find(x => x.vor === 'Vocês compram uma ') || LUECKEN[v.id][0], [vor, nach] = lueckenTeile(s, v, 0);
  return `<p class="lueckensatz tutsatz" lang="pt">${vor}<span class="tutfeld" role="img" aria-label="${T('Lücke', 'Gap')}"></span>${nach}</p><p class="small muted">${T(`In die Lücke gehört hier „${s.wort}“ (${anzeigeDe(v)}).`, `The missing word here is “${s.wort}” (${anzeigeDe(v)}).`)}</p>`;
}
/* Beispiel für den Steckbrief, den man vor der ersten Frage zu einer neuen Vokabel sieht (viewKarte). Der Lautsprecher ist hier nur ein Bild */
function tutKarte(){
  const v = STUFEN[0].vokabeln.find(x => x.pt === 'casa'), s = SAETZE.find(x => x.pt === 'A casa é bonita.');
  const ton = lautKnopf('').replace(/^<button[^>]*>/, '<span class="laut" aria-hidden="true">').replace('</button>', '</span>');
  return `<div class="tutkarte"><p class="eyebrow">${T('Neue Vokabel', 'New word')}</p><div class="mitlaut"><div class="word" lang="pt">${esc(anzeigePt(v)) + gen(v)}</div>${ton}</div><p class="bedeutung">${esc(anzeigeDe(v))}</p>
    <div class="satz"><p class="satzpt" lang="pt">${satzPt(s, v)}</p><p class="muted">${esc(T(s.de, s.en))}</p></div></div>`;
}
/* Beispiel für die Wörtersuche (viewProgress), hier nur ein Bild: Suchleiste mit „Haus“ und dem Treffer „casa“ */
function tutSuche(){
  const v = STUFEN[0].vokabeln.find(x => x.pt === 'casa');
  return `<div class="tutsuche" role="img" aria-label="${T('Beispiel: Die Suche nach „Haus“ findet „casa“', 'Example: searching for “house” finds “casa”')}"><div class="suche" aria-hidden="true"><div class="suchfeld"><label>${LUPE}</label><span class="bar">${T('Haus', 'House')}</span></div><div class="suchsprache"><span class="tab" aria-pressed="true">${T('Deutsch', 'English')}</span><span class="tab">${T('Portugiesisch', 'Portuguese')}</span></div></div>
    <div class="fund" aria-hidden="true"><div class="fundkopf"><span><b lang="pt">${esc(v.pt)}</b>${gen(v)}</span></div><p>${esc(woerter(v)[0])}</p><p class="small muted">${esc(stufenName(STUFEN[0]))}</p></div></div>`;
}
/* Beispiel für „Paare finden“ (viewPaare), hier nur ein Bild: „casa“ ist schon zugeordnet, „obrigado/a“ gerade angetippt */
function tutPaare(){
  const [casa, danke, hallo] = ['casa', 'obrigado', 'olá'].map(pt => STUFEN[0].vokabeln.find(x => x.pt === pt));
  const feld = (v, seite, art = '') => `<span class="paar${art === 'ok' ? ' ok' : ''}"${art === 'wahl' ? ' aria-pressed="true"' : ''}${seite === 'pt' ? ' lang="pt"' : ''}>${esc(seite === 'pt' ? anzeigePt(v) : anzeigeDe(v))}</span>`;
  return `<div role="img" aria-label="${T('Beispiel: „casa“ und „Haus“ sind schon als Paar gefunden', 'Example: “casa” and “house” are already matched')}"><div class="paare tutpaare" aria-hidden="true"><div class="paarspalte">${feld(danke, 'pt', 'wahl') + feld(casa, 'pt', 'ok') + feld(hallo, 'pt')}</div><div class="paarspalte">${feld(casa, 'de', 'ok') + feld(hallo, 'de') + feld(danke, 'de')}</div></div></div>`;
}
/* Beispiel für eine eigene Eselsbrücke (eselFeld), ohne die Knöpfe */
function tutEsel(){
  const v = VOCAB.find(x => x.pt === 'cozinha');
  return `<div class="esel tutesel"><p><b lang="pt">${esc(anzeigePt(v))}</b> = ${esc(anzeigeDe(v))}</p><p class="eyebrow">${T('Deine Eselsbrücke', 'Your memory aid')}</p><p class="eseltext">${T('In der COZINHA steht der Koch und kocht.', 'My COUSIN is cooking in the COZINHA.')}</p></div>`;
}
const TUTORIAL = [
  { ansicht:'home', titel:['Willkommen bei VerbaGo!', 'Welcome to VerbaGo!'], text:['Ich zeige dir kurz, was du hier alles machen kannst. Der helle Teil ist immer der, um den es gerade geht.', 'Here is a quick tour of everything you can do. The bright part is always the one being explained.'] },
  { ansicht:'home', ziel:() => alle('[data-act=learn]'), titel:['Hier lernst du', 'Learn here'], text:['Du siehst ein Wort und tippst die Übersetzung ein. Nach der ersten Runde steht hier „Weiterlernen“, dann machst du da weiter, wo du aufgehört hast.', 'You see a word and type in the translation. After your first round this button says “Keep learning” and you carry on where you left off.'] },
  { ansicht:'home', ziel:() => alle('[data-act=einstufung]'), titel:['Du kannst schon etwas?', 'Already know some words?'], text:[`Dann mach zuerst den Einstufungstest. Kannst du die Wörter einer Stufe schon, überspringst du sie. So kannst du bis zu Stufe ${EINSTUFUNG_BIS + 1} kommen. Fängst du gerade erst an, lass ihn einfach aus.`, `Then take the placement test first. If you already know the words of a level, you skip it. This can take you up to level ${EINSTUFUNG_BIS + 1}. If you are just starting out, simply leave it.`] },
  { ansicht:'home', karte:true, titel:['Steckbrief für neue Vokabeln', 'A profile for each new word'], text:['Kommt eine Vokabel zum ersten Mal, siehst du zuerst ihren Steckbrief: das Wort zum Anhören, die Übersetzung und einen Beispielsatz. Erst danach kommt die Frage dazu.', 'When a word comes up for the first time, you see its profile first: the word with audio, its translation and an example sentence. The question comes after that.'] },
  { ansicht:'home', titel:['Hilfen beim Lernen', 'Help while you learn'], text:['Der Lautsprecher liest dir die portugiesischen Wörter vor. Nach jeder Antwort siehst du außerdem einen Beispielsatz mit Übersetzung.', 'The speaker button reads the Portuguese words out loud. After each answer you also see an example sentence with its translation.'] },
  { ansicht:'home', luecke:true, titel:['Lückensätze', 'Gap sentences'], text:[`Kannst du eine Vokabel schon gut, fehlt sie manchmal in einem portugiesischen Satz und du setzt sie ein. Bis Stufe ${HILFE_BIS} sind Wörter, die du noch nicht hattest, gepunktet unterstrichen. Probier es aus: Tippe auf ein gepunktetes Wort, dann siehst du die Übersetzung.`, `Once you know a word well, it is sometimes missing from a Portuguese sentence and you fill it in. Up to level ${HILFE_BIS}, words you have not had yet have a dotted underline. Try it: tap a dotted word to see its translation.`] },
  { ansicht:'home', paare:true, titel:['Paare finden', 'Find the pairs'], text:[`Zur Abwechslung kommt beim Lernen nach je ${PAARE_NACH} Fragen eine kleine Runde, sobald du genug Vokabeln kennst: Du tippst auf ein portugiesisches Wort und dann auf seine Übersetzung. Das ist nur zum Üben und zählt nicht als Frage.`, `For a change, there is a short round after every ${PAARE_NACH} questions once you know enough words: tap a Portuguese word and then its translation. It is just for practice and does not count as a question.`] },
  { ansicht:'home', esel:true, titel:['Eigene Eselsbrücken', 'Your own memory aids'], text:[`War eine Vokabel schon ${ESEL_NACH}-mal falsch, kannst du dir beim nächsten Fehler eine Eselsbrücke dazu aufschreiben. Danach siehst du sie nach jeder Antwort zu dieser Vokabel und kannst sie dort ändern oder löschen.`, `If you have got a word wrong ${ESEL_NACH} times, you can write down a memory aid for it at the next mistake. From then on you see it after every answer to that word, and you can change or delete it there.`] },
  { ansicht:'home', ziel:() => alle('[data-act=progress]'), titel:['Alle Vokabeln ansehen', 'See all words'], text:['Tippst du später hier drauf, siehst du alle Vokabeln: welche du schon gelernt hast und welche noch fehlen.', 'Tap here later to see all words: which ones you have learned and which are still missing.'] },
  { ansicht:'home', suche:true, titel:['Wörter suchen', 'Search for words'], text:['Über den Vokabeln ist eine Suchleiste. Tippe daneben auf „Deutsch“, dann findest du die portugiesischen Wörter. Mit „Portugiesisch“ siehst du alles zu einem portugiesischen Wort, die Übersetzung aber erst, wenn seine Stufe Gold ist.', 'Above the words there is a search bar. Tap “English” next to it to find the Portuguese words. With “Portuguese” you see everything about a Portuguese word, but its translation only once its level is gold.'] },
  { ansicht:'home', ziel:eigeneStufe, rund:true, titel:['Deine Stufe', 'Your level'], text:['Der Ring füllt sich mit jeder Vokabel, die du kannst. Ist er voll, erscheint auf der Übersicht ein Knopf für den Silber-Test.', 'The ring fills up with every word you know. Once it is full, a button for the silver test appears on the overview.'] },
  { ansicht:'home', ziel:eigeneStufe, rund:true, stufenbild:'silber', titel:['Der Silber-Test', 'The silver test'], text:[`Jede Vokabel der Stufe kommt ${TEST_RUNDEN}× dran. Ein Fehler ist erlaubt, beim ${TEST_MAX_FEHLER}. ist der Test vorbei, du kannst ihn aber wiederholen. Bestehst du, wird die Stufe silber, du bekommst ${pastelText(PASTEL_SILBER)} und kannst zur nächsten Stufe.`, `Each word of the level comes up ${TEST_RUNDEN}×. One mistake is allowed, a second one ends the test, but you can try again. If you pass, the level turns silver, you get ${pastelText(PASTEL_SILBER)} and can move on to the next level.`] },
  { ansicht:'home', ziel:eigeneStufe, rund:true, stufenbild:'gold', titel:['Der Gold-Test', 'The gold test'], text:[`Er geht erst ${GOLD_WARTEZEIT / 3600000} Stunden nach dem Silber-Test. So zeigst du, dass du dir die Vokabeln wirklich gemerkt hast. Jede kommt ${GOLD_RUNDEN}× dran, einmal davon in einem Lückensatz, und wieder ist nur ein Fehler erlaubt. Zum Starten tippst du auf die silberne Stufe.`, `It opens ${GOLD_WARTEZEIT / 3600000} hours after the silver test. This way you show that you really remember the words. Each one comes up ${GOLD_RUNDEN}×, one of them in a gap sentence, and again only one mistake is allowed. Tap the silver level to start it.`] },
  { ansicht:'home', ziel:eigeneStufe, rund:true, stufenbild:'gold', titel:['Das Besondere an Gold', 'What makes gold special'], text:[`Bei Gold-Stufen siehst du in der Vokabelliste, in der Suche und im Fehler-Speicher auch die Übersetzungen. Du bekommst ${pastelText(PASTEL_GOLD)}, und für höhere Ränge brauchst du Gold-Stufen.`, `For gold levels, the word list, the search and the mistake list also show the translations. You get ${pastelText(PASTEL_GOLD)}, and you need gold levels to reach higher ranks.`] },
  { ansicht:'home', ziel:eigeneStufe, rund:true, stufenbild:'silber', titel:['Nur eine Stufe lernen', 'Learn just one level'], text:['Tippe auf eine Stufe, die schon silber oder gold ist. Dann kannst du nur die Vokabeln aus dieser Stufe üben. „Weiterlernen“ mischt dagegen alle deine Stufen.', 'Tap a level that is already silver or gold. Then you can practise only the words of that level. “Keep learning” mixes all your levels instead.'] },
  { ansicht:'home', ziel:() => alle('[data-act=wrongquiz],[data-act=wronglist]'), titel:['Deine Fehler', 'Your mistakes'], text:['Falsche Vokabeln landen im Fehler-Speicher. Mit dem Knopf übst du nur diese, darunter kannst du sie als Liste ansehen.', 'Words you get wrong go into your mistake list. The button practises only those, and below it you can view them as a list.'] },
  { ansicht:'home', ziel:() => alle('[data-act=blitz]'), titel:['Die Blitzrunde', 'The lightning round'], text:[`Kennst du ${BLITZ_MIN} Vokabeln, kannst du hier gegen die Uhr spielen: Du startest mit ${BLITZ_ZEIT / 1000} Sekunden und tippst so viele Übersetzungen ein, wie du schaffst. Richtige Antworten bringen Zeit, falsche kosten Zeit. Knacke deinen Rekord! Je ${PASTEL_BLITZ} richtige Wörter gibt es ${pastelText(1)}. An deinem Lernstand ändert das nichts.`, `Once you know ${BLITZ_MIN} words you can play against the clock here: you start with ${BLITZ_ZEIT / 1000} seconds and type in as many translations as you can. Right answers give you time, wrong ones cost time. Beat your record! Every ${PASTEL_BLITZ} right words earn you ${pastelText(1)}. It does not change your learning progress.`] },
  { ansicht:'home', ziel:() => alle('[data-act=geschichten]'), titel:['Mini-Geschichten', 'Mini stories'], text:[`Hier liest du kurze Geschichten auf Portugiesisch und beantwortest Fragen dazu. Die erste ist ab Stufe ${(ALLE_GESCHICHTEN[0] || {}).ab} frei, mit höheren Stufen kommen weitere dazu.`, `Read short stories in Portuguese here and answer questions about them. The first one opens at level ${(ALLE_GESCHICHTEN[0] || {}).ab}, and higher levels unlock more.`] },
  { ansicht:'home', ziel:() => alle('[data-act=mehrzahl]'), titel:['Die Mehrzahl', 'Plurals'], text:[`Ab Stufe ${UEBUNG_STUFE} und mit ${MEHRZAHL_MIN} gelernten Nomen kannst du hier ihre Mehrzahl üben: Aus „o pão“ wird „os pães“. Nach jeder Antwort siehst du die Regel dazu. An deinem Lernstand ändert das nichts.`, `From level ${UEBUNG_STUFE}, once you know ${MEHRZAHL_MIN} nouns, you can practise their plurals here: “o pão” becomes “os pães”. After every answer you see the rule. It does not change your learning progress.`] },
  { ansicht:'home', ziel:() => alle('[data-act=salat]'), titel:['Der Buchstabensalat', 'The word scramble'], text:['Ab Stufe 2 findest du hier ein Spiel: Die Buchstaben eines gelernten Worts sind durcheinandergeraten. Aus „a c s a“ machst du „casa“. Die Übersetzung steht dabei, und ein Tipp legt dir den nächsten Buchstaben hin. An deinem Lernstand ändert das nichts.', 'From level 2 there is a game here: the letters of a word you have learned are mixed up. You turn “a c s a” into “casa”. The translation is shown, and a hint places the next letter for you. It does not change your learning progress.'] },
  { ansicht:'home', ziel:() => alle('.serie'), titel:['Deine Tagesserie', 'Your streak'], text:[`Die Flamme zählt, wie viele Tage hintereinander du gelernt hast. Ein Tag zählt ab ${TAG_MS / 60000} Minuten und ${TAG_RICHTIG} richtigen Antworten. Die kleinen Flammen darunter retten deine Serie, wenn du mal einen Tag auslässt. Nach je ${KISTE_TAGE} Tagen am Stück bekommst du eine Glückskiste mit einer Überraschung.`, `The flame counts how many days in a row you have learned. A day counts from ${TAG_MS / 60000} minutes and ${TAG_RICHTIG} right answers. The small flames below save your streak if you miss a day. After every ${KISTE_TAGE} days in a row you get a lucky chest with a surprise.`] },
  { ansicht:'home', ziel:() => alle('.kasse'), titel:['Pastéis de Nata', 'Pastéis de Nata'], text:['Das ist die Währung hier. Du verdienst sie beim Lernen und tauschst sie gegen Rettungsflammen, Hintergrundbilder und neue Stufen ein.', 'This is the currency here. You earn them by learning and spend them on rescue flames, background pictures and new levels.'] },
  { ansicht:'home', ziel:() => alle('[data-act=feedback]'), titel:['Feedback', 'Feedback'], text:['Dir ist etwas aufgefallen oder du hast eine Idee? Hier kannst du uns schreiben.', 'Noticed something or have an idea? You can write to us here.'] },
  { ansicht:'home', ziel:() => alle('[data-act=wort]'), titel:['Wort des Tages', 'Word of the day'], text:[`Jeden Tag errätst du hier ein portugiesisches Wort, das du schon gelernt hast. Du hast ${WORT_VERSUCHE} Versuche, die Farben zeigen dir, welche Buchstaben stimmen. Es geht los, sobald du ein paar Wörter kennst.`, `Every day you guess a Portuguese word you have already learned. You have ${WORT_VERSUCHE} tries, and the colours show you which letters are right. It starts as soon as you know a few words.`] },
  { ansicht:'home', ziel:() => alle('.heutefeld'), titel:['Dein Tag heute', 'Your day today'], text:['Hier steht, wie lange du heute schon gelernt hast. Tippst du später auf „Heute“, klappt die Leiste auf. Dann siehst du auch deine beantworteten, richtigen und falschen Fragen von heute. Noch ein Tipp klappt sie zu.', 'This shows how long you have learned today. Tap “Today” later and the bar opens. Then you also see how many questions you answered today, and how many were right or wrong. Tap again to close it.'] },
  { ansicht:'home', ziel:() => alle('[data-act=account]'), tippen:true, titel:['Jetzt zu deinem Konto', 'Now to your account'], text:['Dort gibt es noch mehr zu entdecken. Tippe oben auf „Konto“.', 'There is more to discover there. Tap “Account” at the top.'] },
  { ansicht:'account', ziel:() => alle('#rangFeld'), titel:['Dein Rang', 'Your rank'], text:['Du fängst als Turista an und kannst bis zum Lisboeta aufsteigen. Hier steht, was dir für den nächsten Rang noch fehlt.', 'You start as a Turista and can climb all the way to Lisboeta. This shows what you still need for the next rank.'] },
  { ansicht:'account', ziel:() => alle('.kv'), titel:['Deine Zahlen', 'Your numbers'], text:['Wie lange du insgesamt gelernt hast, wie viele Fragen richtig waren und an wie vielen Tagen du gelernt hast.', 'How long you have learned in total, how many questions you got right and on how many days you learned.'] },
  { ansicht:'account', ziel:() => alle('[data-act=kalender]'), titel:['Dein Kalender', 'Your calendar'], text:['Hier siehst du für jeden Tag, wie lange du gelernt hast. Je länger, desto kräftiger ist das Blau.', 'See how long you learned on each day. The longer you learned, the stronger the blue.'] },
  { ansicht:'account', ziel:() => alle('[data-act=rueckblick]'), titel:['Dein Wochenrückblick', 'Your week in review'], text:['Jeden Sonntag siehst du auf der Übersicht, wie deine Woche war: wie lange du gelernt hast, welche Wörter neu sind und welche noch schwer sind. Hier findest du den letzten Rückblick wieder.', 'Every Sunday the overview shows you how your week went: how long you learned, which words are new and which are still hard. You can find the latest review here again.'] },
  { ansicht:'account', ziel:() => alle('#rekordFeld'), titel:['Deine Rekorde', 'Your records'], text:['Hier stehen deine besten Werte an einem Tag und in der Blitzrunde. Brichst du einen Rekord, siehst du das kurz oben auf der Seite.', 'These are your best results in one day and in the lightning round. When you break a record, you briefly see it at the top of the page.'] },
  { ansicht:'account', ziel:() => alle('#pokalFeld'), titel:['Monatspokale', 'Monthly trophies'], text:[`Reißt deine Tagesserie in einem Monat nicht und ist sie am letzten Tag mindestens ${POKAL_TAGE} Tage lang, bekommst du einen Pokal. Du kannst sie auch erst im Monat anfangen.`, `If your streak does not break during a month and is at least ${POKAL_TAGE} days long on the last day, you win a trophy. You can also start it during the month.`] },
  { ansicht:'account', ziel:() => alle('#abzeichenFeld'), titel:['Abzeichen', 'Badges'], text:['Für besondere Erfolge bekommst du Abzeichen. Was du noch nicht geschafft hast, ist blass und hat ein Schloss.', 'You earn badges for special achievements. The ones you do not have yet are pale and have a lock.'] },
  { ansicht:'account', ziel:() => alle('#erinnerungFeld'), titel:['Erinnerung am Abend', 'Evening reminder'], text:['Schalte sie ein, dann bekommst du abends eine Nachricht, wenn der Tag noch nicht zählt.', 'Turn it on and you get a notification in the evening if the day does not count yet.'] },
  { ansicht:'account', ziel:() => feldMit('[data-sprache]'), titel:['Sprache', 'Language'], text:['Hier stellst du die ganze Seite auf Deutsch oder Englisch.', 'Switch the whole site between German and English here.'] },
  { ansicht:'account', ziel:() => feldMit('#sexSel'), titel:['Männlich oder weiblich', 'Male or female'], text:['Im Portugiesischen sagen Männer „obrigado“ und Frauen „obrigada“. Hier stellst du ein, was du lernst.', 'In Portuguese, men say “obrigado” and women say “obrigada”. Choose here which one you learn.'] },
  { ansicht:'account', ziel:() => alle('#bildFeld'), titel:['Hintergrundbild', 'Background picture'], text:['Hier änderst du den Hintergrund der Seite. Weitere Bilder schaltest du mit deiner Tagesserie frei.', 'Change the background of the site here. Your streak unlocks more pictures.'] },
  { ansicht:'account', ziel:() => alle('#appFeld'), titel:['VerbaGo als App', 'VerbaGo as an app'], text:['So legst du dir VerbaGo wie eine App auf den Startbildschirm.', 'This is how you put VerbaGo on your home screen like an app.'] },
  { ansicht:'account', titel:['Das war’s!', 'That’s it!'], text:['Jetzt kannst du loslegen. Das Tutorial findest du unter „Konto“, falls du es noch einmal ansehen möchtest.', 'You are ready to go. You can find this tutorial under “Account” if you want to see it again.'] }
];
const $tut = document.createElement('div');
$tut.className = 'tutorial'; $tut.hidden = true;
document.body.append($tut);
let tut = null; // laufendes Tutorial: { nr, vonSelbst }, vonSelbst = bei einem neuen Konto von allein gestartet
const tutZiel = s => s.ziel ? s.ziel() : [];
function starteTutorial(vonSelbst = false){ $tut.innerHTML = '<button class="tutloch" type="button" data-tut="weiter"></button><svg class="tutpfeil" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V4M5 11l7-7 7 7"/></svg><div class="tutkasten" role="dialog" aria-modal="true" aria-labelledby="tutTitel" aria-describedby="tutText"></div>'; tut = { nr:0, vonSelbst }; $tut.hidden = false; $app.inert = true; const tipp = document.getElementById('bildHinweis'); if(tipp) tipp.remove(); zeigeSchritt(0, 1); }
function schliesseTutorial(){ tut = null; $tut.hidden = true; $tut.innerHTML = ''; $app.inert = false; }
function beendeTutorial(ganz){ // ganz = bis zum Schluss angesehen
  const zumTest = tut.vonSelbst && einstufungFrei(data()) && !data().einstufung.weg;
  schliesseTutorial();
  if(ganz) save(hinweisKey(S.profile.id), true); // der Tipp zum Hintergrundbild ist damit auch erledigt
  S.view = zumTest ? 'einstufung' : 'home'; render(); scrollTo(0, 0); // neue Konten sehen danach gleich den Einstufungstest (Jupiters Wunsch)
  $app.querySelector(zumTest ? '[data-act=einstufunglos]' : '[data-act=learn]').focus({ preventScroll:true });
}
/* Zeigt Schritt nr. Gibt es sein Ziel gerade nicht, geht es in derselben Richtung (1 oder -1) einen weiter */
function zeigeSchritt(nr, richtung){
  const s = TUTORIAL[nr];
  tut.nr = nr;
  if(S.view !== s.ansicht){
    S.view = s.ansicht; S.bildMenue = ''; S.confirmDelete = false; S.err = '';
    render();
  }
  if(s.ziel && !tutZiel(s).length) return zeigeSchritt(nr + richtung, richtung);
  const letzter = nr === TUTORIAL.length - 1;
  const kasten = $tut.querySelector('.tutkasten'), loch = $tut.querySelector('.tutloch');
  kasten.innerHTML = `<div class="tutkopf"><span class="small muted">${nr ? T(`${nr} von ${TUTORIAL.length - 1}`, `${nr} of ${TUTORIAL.length - 1}`) : ''}</span>${letzter ? '' : `<button class="linkbtn" type="button" data-tut="ende">${T('Überspringen', 'Skip')}</button>`}</div>
    <div class="tuttitel">${s.stufenbild ? `<span class="node ${s.stufenbild}" aria-hidden="true"><span class="core">${S.data.level + 1}</span></span>` : ''}<h2 id="tutTitel">${T(...s.titel)}</h2></div><p id="tutText">${T(...s.text)}</p>${s.luecke ? tutLuecke() : ''}${s.karte ? tutKarte() : ''}${s.suche ? tutSuche() : ''}${s.paare ? tutPaare() : ''}${s.esel ? tutEsel() : ''}
    <div class="row">${nr ? `<button class="btn ghost" type="button" data-tut="zurueck">${T('Zurück', 'Back')}</button>` : ''}${s.tippen ? '' : `<button class="btn" type="button" data-tut="weiter">${letzter ? T('Fertig', 'Done') : nr ? T('Weiter', 'Next') : T('Los geht’s', 'Let’s go')}</button>`}</div>`;
  loch.disabled = !s.tippen; // nur bei „Konto“ reagiert der helle Teil, sonst passiert nur bei den Knöpfen im Kasten etwas (Jupiters Wunsch)
  loch.setAttribute('aria-label', T('Konto öffnen', 'Open account')); loch.ariaHidden = String(!s.tippen);
  loch.classList.toggle('tippen', !!s.tippen);
  richteTutorial(true);
  (s.tippen ? loch : kasten.querySelector('.btn:not(.ghost)')).focus({ preventScroll:true });
}
/* Legt Loch, Pfeil und Kasten an die richtige Stelle, alles gerechnet ab dem Anfang der Seite. scrollen = Ziel und Kasten zusammen ins Bild holen */
function richteTutorial(scrollen){
  if(!tut) return;
  const s = TUTORIAL[tut.nr], els = tutZiel(s);
  const loch = $tut.querySelector('.tutloch'), pfeilEl = $tut.querySelector('.tutpfeil'), kasten = $tut.querySelector('.tutkasten');
  const breite = document.documentElement.clientWidth, sicht = innerHeight, h = kasten.offsetHeight, kb = kasten.offsetWidth;
  let seite = Math.max(sicht, document.documentElement.getBoundingClientRect().bottom + scrollY);
  const setze = (el, l, t, b, ho) => { el.style.left = l + 'px'; el.style.top = t + 'px'; if(b !== undefined){ el.style.width = b + 'px'; el.style.height = ho + 'px'; } };
  pfeilEl.style.display = els.length ? '' : 'none';
  loch.classList.toggle('leer', !els.length);
  if(!els.length){
    const start = Math.max(0, Math.min($app.getBoundingClientRect().top + scrollY - 24, seite - sicht)); // Anfang der App
    if(scrollen) scrollTo(0, start);
    const oben = start + Math.max(16, (sicht - h) / 2);
    setze(loch, breite / 2, oben + h / 2, 0, 0);
    setze(kasten, (breite - kb) / 2, oben);
    $tut.style.height = Math.max(seite, oben + h + 16) + 'px';
    return;
  }
  const rs = els.map(el => el.getBoundingClientRect()), rand = s.rund ? 6 : 8, abstand = 60; // abstand = Platz für den Pfeil
  const l = Math.max(4, Math.min(...rs.map(r => r.left)) - rand), r = Math.min(breite - 4, Math.max(...rs.map(x => x.right)) + rand);
  const o = Math.max(4, Math.min(...rs.map(x => x.top)) + scrollY - rand), u = Math.max(...rs.map(x => x.bottom)) + scrollY + rand;
  setze(loch, l, o, r - l, u - o);
  loch.style.borderRadius = s.rund ? '50%' : '';
  // Hohe Ziele: Kasten darüber, damit man ihn und den Anfang des Ziels zusammen sieht. Sonst darunter, wenn dort Platz ist
  const hoch = u - o + abstand + h > sicht - 24, passtOben = o - abstand - h >= 8;
  const drueber = passtOben && (hoch || u + abstand + h > seite - 8);
  const mitte = (l + r) / 2, kt = drueber ? o - abstand - h : u + abstand;
  setze(kasten, Math.max(12, Math.min(breite - 12 - kb, mitte - kb / 2)), kt);
  setze(pfeilEl, mitte - 22, drueber ? o - 52 : u + 8);
  pfeilEl.classList.toggle('runter', drueber);
  seite = Math.max(seite, kt + h + 16);
  $tut.style.height = seite + 'px';
  if(scrollen){
    const von = Math.min(o, kt), bis = Math.max(u, kt + h), frei = sicht - (bis - von);
    // passt beides nicht ganz ins Bild, ist der Kasten wichtiger
    scrollTo({ top:frei >= 0 ? von - frei / 2 : drueber ? von - 12 : bis + 12 - sicht, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
}
$tut.addEventListener('keydown', e => {
  if(e.target.classList.contains('hilfe') && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); zeigeHilfe(e.target); }
});
$tut.addEventListener('click', e => {
  const wort = e.target.closest('.hilfe'); if(wort) return zeigeHilfe(wort);
  const b = e.target.closest('[data-tut]'); if(!b || !tut) return;
  const was = b.dataset.tut, letzter = tut.nr === TUTORIAL.length - 1;
  if(was === 'ende') beendeTutorial(false);
  else if(was === 'zurueck') zeigeSchritt(tut.nr - 1, -1);
  else if(letzter) beendeTutorial(true);
  else zeigeSchritt(tut.nr + 1, 1);
});
addEventListener('resize', () => richteTutorial());
if(window.ResizeObserver) new ResizeObserver(() => richteTutorial()).observe($app); // z. B. wenn die Schrift später lädt

/* ---------- Ereignisse ---------- */
function doCheck(){
  const inputs = [...document.querySelectorAll('#bars .bar')];
  const v = VOCAB.find(x => x.id === S.item.id), box = document.getElementById('wahl');
  S.answers = inputs.map(i=>i.value);
  S.wahl = box ? box.value : '';
  trenneArtikel(v);
  S.flags = evaluate(S.answers);
  S.correct = S.flags.every(Boolean) && wahlStimmt(v) && artikelStimmt(v);
  if(S.flags.every(Boolean) && !artikelStimmt(v)) S.hinweis = S.artikel ? T('Das Wort stimmt, nur der Artikel nicht.', 'The word is right, only the article is not.') : T('Das Wort stimmt, aber du hast keinen Artikel gewählt.', 'The word is right, but you did not choose an article.');
  else if(S.flags.every(Boolean) && !S.correct) S.hinweis = S.wahl ? T('Die Übersetzung stimmt, nur die Auswahl rechts nicht.', 'The translation is right, only the choice on the right is not.') : T('Die Übersetzung stimmt, aber du hast rechts nichts ausgewählt.', 'The translation is right, but you did not choose anything on the right.');
  S.satz = S.mode === 'test' || S.luecke ? null : waehleSatz(wahlZiel(v)); // im Test keine Sätze, sie würden Lösungen für andere Fragen verraten
  if(S.mode === 'einstufung'){ S.satz = null; applyEinstufung(S.correct); S.esel = { neu:false, offen:false, geloescht:'' }; S.checked = true; render(); return; } // zählt nicht als Frage
  pruefeVerwechslung(v); applyResult(S.correct); planePartner(v);
  S.esel = { neu:!S.correct && eintrag(data(), v.id).falsch > ESEL_NACH, offen:false, geloescht:'' };
  if(S.mode === 'test' && S.test.over && !S.test.passed) S.view = 'testend'; // sofort abbrechen
  S.checked = true; render();
}
/* Umschalten unter „Konto“ oder beim Registrieren (dann bleibt stehen, was schon im Formular getippt ist) */
function waehleSprache(s){
  const getippt = S.profile ? [] : [...document.querySelectorAll('#authForm input, #authForm select')].map(f => [f.id, f.value]);
  setzeSprache(s); tonHinweis(''); S.err = '';
  if(S.profile){ S.data.sprache = SPRACHE; persist(); }
  render();
  getippt.forEach(([id, wert]) => { document.getElementById(id).value = wert; });
  $app.querySelector(`[data-sprache=${SPRACHE}]`).focus({ preventScroll:true });
}
async function logout(){
  zeitSpeichern();
  await loescheAbo(); // sonst käme hier weiter die Erinnerung für dieses Konto an
  try{ await B.logout(); }catch(e){ console.error(e); }
  popupLeeren();
  S.profile = null; S.data = null; S.view = 'auth'; S.tab = 'login'; S.err = ''; S.info = ''; zeigeBild(); render();
}
$app.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if(!t) return;
  const act = t.dataset.act;
  if(['next','home','wrongquiz'].includes(act)) rettEsel();
  if(act==='togglepw'){
    const inp = document.getElementById(t.dataset.target), show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    t.textContent = show ? T('Verbergen', 'Hide') : T('Anzeigen', 'Show');
    t.setAttribute('aria-pressed', String(show));
    t.setAttribute('aria-label', show ? T('Passwort verbergen', 'Hide password') : T('Passwort anzeigen', 'Show password'));
  }
  else if(act==='tab'){ S.tab = t.dataset.tab; S.err=''; render(); }
  else if(act==='forgot'){ S.view='forgot'; S.err=''; S.info=''; render(); }
  else if(act==='backlogin'){ S.view='auth'; S.tab='login'; S.err=''; S.info=''; render(); }
  else if(act==='logout') logout();
  else if(act==='account'){ S.view='account'; S.kauf=''; S.bildMenue=''; S.confirmDelete=false; S.err=''; render(); }
  else if(act==='kalender'){ S.view = 'kalender'; S.monat = ''; render(); scrollTo(0, 0); }
  else if(act==='rueckblick') zeigeRueckblick();
  else if(act==='monat'){
    const n = Number(t.dataset.plus); S.monat = monatPlus(S.monat, n); render();
    ($app.querySelector(`[data-plus="${n}"]:enabled`) || $app.querySelector('[data-act=monat]:enabled') || $app).focus({ preventScroll:true });
  }
  else if(act==='tutorial'){ S.seite = seiteVon(S.data.level); starteTutorial(); }
  else if(act==='sprache') waehleSprache(t.dataset.sprache);
  else if(act==='bildwahl') document.getElementById('bildDatei').click();
  else if(act==='bildmenue'){ S.bildMenue = t.dataset.menue; erneuereBildFeld('', '', S.bildMenue in FORMATE ? `[data-menue=${S.bildMenue}]` : undefined); }
  else if(act==='vorlage'){ if(!vorlageFrei(t.dataset.bild)) zeigePasteis(); else erneuereBildFeld(merkeBild(t.dataset.bild), '', `[data-bild="${t.dataset.bild}"]`); }
  else if(act==='bildweg'){ loescheBild(S.profile.id); zeigeBild(); erneuereBildFeld(); }
  else if(act==='pasteis') zeigePasteis();
  else if(act==='kiste') zeigeKiste();
  else if(act==='kisteauf'){ S.kiste = oeffneKiste(); render(); scrollTo(0, 0); $app.querySelector('#kisteTitel').focus({ preventScroll:true }); }
  else if(act==='kauf'){ S.kauf = t.dataset.ware; S.info = ''; render(); $app.querySelector('[data-act=kaufen]').focus(); }
  else if(act==='kaufweg'){ const w = S.kauf; S.kauf = ''; render(); $app.querySelector(`[data-act=kauf][data-ware=${w}]`).focus(); }
  else if(act==='kaufen'){
    const w = t.dataset.ware; S.kauf = '';
    S.info = kaufe(w) ? T(`${warenName(w)} gekauft.`, `${warenName(w)} bought.`) : '';
    render(); const k = $app.querySelector(`[data-ware=${w}] button:enabled`) || $app.querySelector('.card [data-act=home]'); k.focus({ preventScroll:true });
  }
  else if(act==='hinweisweg'){ save(hinweisKey(S.profile.id), true); document.getElementById('bildHinweis').remove(); }
  else if(act==='installieren') appInstallieren();
  else if(act==='erinnerungan') schalteErinnerungAn(t);
  else if(act==='erinnerungaus') schalteErinnerungAus();
  else if(act==='feedback'){ S.view='feedback'; S.info=''; render(); document.getElementById('fb').focus(); }
  else if(act==='askdelete'){ S.confirmDelete=true; S.err=''; render(); const f = document.getElementById('dp'); if(f) f.focus(); }
  else if(act==='canceldelete'){ S.confirmDelete=false; S.err=''; render(); }
  else if(act==='home'){ S.view='home'; render(); }
  else if(act==='seite') blaettern(Number(t.dataset.seite));
  else if(act==='learn'){ S.level = null; S.nurStufe = false; S.answers=[]; startQuiz('learn'); }
  else if(act==='eigene') zeigeEigene(Number(t.dataset.level));
  else if(act.startsWith('eigen')) eigenKlick(act, t);
  else if(act==='learnlevel' && STUFEN[t.dataset.level].eigene && !stufeVoll(STUFEN[t.dataset.level])) zeigeEigene(Number(t.dataset.level)); // seit dem Test wurde etwas gelöscht
  else if(act==='learnlevel' && goldReady(S.data, Number(t.dataset.level))){ S.choice = Number(t.dataset.level); S.view = 'choice'; render(); }
  else if(act==='goldtest') startTest(Number(t.dataset.level));
  else if(act==='learnlevel' || act==='learnstufe'){ const l = Number(t.dataset.level); if(!(l < S.data.passed)) return; S.level = l < S.data.level ? l : null; S.nurStufe = true; S.answers=[]; startQuiz('learn'); }
  else if(act==='wrongquiz'){ S.level = null; S.nurStufe = false; S.answers=[]; startQuiz('wrong'); }
  else if(act==='test') startTest();
  else if(act==='wronglist'){ S.view='wrongs'; render(); }
  else if(act==='progress'){ S.view='progress'; S.suche=''; render(); }
  else if(act==='sucheaus'){ S.sucheAus = t.dataset.aus; erneuereSuche(); }
  else if(act==='sucheweg'){ const f = document.getElementById('suche'); S.suche = f.value = ''; erneuereSuche(); f.focus(); }
  else if(act==='hilfe') zeigeHilfe(t);
  else if(act==='wort') zeigeWort();
  else if(act==='worttaste') wortTippe(t.dataset.z);
  else if(act==='wortweg') wortTippe('');
  else if(act==='wortok') wortPruefe();
  else if(act==='worttipp'){ S.data.wort.tipp = true; persist(); document.getElementById('wortTipp').innerHTML = wortTipp(); }
  else if(act==='zeichen'){ const f = document.getElementById(S.view === 'eigene' ? 'ePt' : letztesFeld) || document.getElementById('a0'); f.setRangeText(t.dataset.z, f.selectionStart, f.selectionEnd, 'end'); f.focus(); }
  else if(act==='laut') vorlesen(t.dataset.text, t);
  else if(act==='eselok') speichereEsel();
  else if(act==='eselauf'){ S.esel.offen = true; erneuereEsel('#eselInput'); }
  else if(act==='eselzu'){ S.esel.offen = false; erneuereEsel('[data-act=eselauf]'); }
  else if(act==='eselweg') loescheEsel();
  else if(act==='eselzurueck'){ setzeEsel(S.esel.geloescht); S.esel.geloescht = ''; erneuereEsel('[data-act=eselauf]'); }
  else if(act==='artikel') waehleArtikel(t.dataset.a);
  else if(act==='check') doCheck();
  else if(act==='karteweg') karteFertig();
  else if(act==='weissnicht'){ document.querySelectorAll('#bars .bar, #wahl').forEach(f => { f.value = ''; }); S.artikel = ''; doCheck(); }
  else if(act==='einstufung'){ S.view = 'einstufung'; render(); scrollTo(0, 0); }
  else if(act==='einstufunglos'){ startEinstufung(); scrollTo(0, 0); }
  else if(act==='einstufungstopp'){ S.einstufung.over = true; pickNext(); }
  else if(act==='einstufungja') nimmEinstufung();
  else if(act==='einstufungweg'){ S.data.einstufung.weg = true; S.einstufung = null; S.mode = null; S.item = null; persist(); S.view = 'home'; render(); scrollTo(0, 0); }
  else if(act==='next') weiter();
  else if(act==='paar') tippePaar(t);
  else if(act==='paareweg') pickNext();
  else if(act==='geschichten') zeigeGeschichten();
  else if(act==='geschichte') zeigeGeschichte(Number(t.dataset.id));
  else if(act==='geschichteantwort') geschichteAntwort(Number(t.dataset.frage), Number(t.dataset.a));
  else if(act==='blitz') zeigeBlitz();
  else if(act==='blitzlos') blitzLos();
  else if(act==='blitzweg') blitzAntwort(true);
  else if(act==='mehrzahl') zeigeMehrzahl();
  else if(act==='mehrzahllos') mehrzahlLos();
  else if(act==='mehrzahlweg') mehrzahlPruefe(true);
  else if(act==='mehrzahlweiter') mehrzahlWeiter();
  else if(act==='salat') zeigeSalat();
  else if(act==='salatleg') salatLege(Number(t.dataset.k));
  else if(act==='salatweg') salatNimm(Number(t.dataset.i));
  else if(act==='salattipp') salatTipp();
  else if(act==='salatleer'){ salat.felder = salat.felder.map((k, i) => salat.fest.has(i) ? k : null); salatZeige(); }
  else if(act==='salatauf') salatFertig('offen');
  else if(act==='salatweiter') salatWeiter();
});
/* Sonderzeichen-Tasten, Lautsprecher und Wörterhilfe nehmen dem Eingabefeld nicht den Fokus, damit die Handy-Tastatur offen bleibt */
$app.addEventListener('mousedown', e => { if(e.target.closest('#blitzForm button,#wortTasten,[data-act=worttipp],[data-act=zeichen],[data-act=laut],[data-act=hilfe],[data-act=sucheaus],[data-act=sucheweg],[data-act=eigensucheweg]')) e.preventDefault(); });
$app.addEventListener('input', e => { if(e.target.id === 'suche'){ S.suche = e.target.value; erneuereSuche(); }
  else if(e.target.id === 'eigenSuche'){ S.eigen.such = e.target.value; erneuereEigenSuche(); }
  else if(e.target.id === 'ePt' || e.target.id === 'eDe') eigenAbgleich();
});
document.addEventListener('click', e => { if(!e.target.closest('.hilfe')) hilfeWeg(); });
$app.addEventListener('keydown', e => {
  if(e.target.id === 'eselInput'){ if(e.key === 'Enter' && !e.isComposing){ e.preventDefault(); speichereEsel(); } return; }
  if(['suche', 'eigenSuche'].includes(e.target.id) && e.key === 'Enter' && !e.isComposing){ e.target.blur(); return; } // Handy-Tastatur zu, damit man die Treffer sieht
  if(e.target.classList.contains('hilfe') && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); zeigeHilfe(e.target); return; }
  if(e.target.tagName === 'SELECT' && e.key === 'Enter' && S.view === 'quiz'){ // Enter in der geschlossenen Box prüft
    if(!e.target.value || S.checked) return;
    let offen = false; try{ offen = e.target.matches(':open'); }catch(err){ /* älterer Browser */ }
    if(!offen){ e.preventDefault(); doCheck(); }
    return;
  }
  if(e.target.dataset.act === 'artikel' && ['o', 'a'].includes(e.key.toLowerCase())){ e.preventDefault(); waehleArtikel([...$app.querySelectorAll('[data-act=artikel]')].find(b => b.dataset.a[0] === e.key.toLowerCase()).dataset.a); return; } // Taste „o“ oder „a“ statt Klick
  if(!e.target.classList.contains('bar') || S.view!=='quiz') return;
  const i = Number(e.target.dataset.i), nxt = document.getElementById('a'+(i+1));
  /* Pfeil nach rechts: ins nächste Feld, sobald der Cursor am Ende des Textes steht (sonst bewegt er nur den Cursor) */
  if(e.key === 'ArrowRight'){
    const t = e.target;
    if(nxt && t.selectionStart === t.value.length && t.selectionEnd === t.value.length){ e.preventDefault(); nxt.focus(); nxt.setSelectionRange(0, 0); }
    return;
  }
  /* Pfeil nach links: ins vorherige Feld, sobald der Cursor ganz am Anfang des Textes steht */
  if(e.key === 'ArrowLeft'){
    const t = e.target, prev = document.getElementById('a'+(i-1));
    if(prev && t.selectionStart === 0 && t.selectionEnd === 0){ e.preventDefault(); prev.focus(); prev.setSelectionRange(prev.value.length, prev.value.length); }
    return;
  }
  if(e.key !== 'Enter') return;
  e.preventDefault();
  const box = document.getElementById('wahl');
  if(nxt) nxt.focus(); else if(box && !box.value && e.target.value.trim()) box.focus();
  else if(!S.checked && !S.artikel && e.target.value.trim() && !/^\s*(os?|as?)\s+\S/i.test(e.target.value) && $app.querySelector('[data-act=artikel]')) $app.querySelector('[data-act=artikel]').focus(); // erst der Artikel, dann prüfen
  else if(!S.checked) doCheck();
});
function setBusy(on){ S.busy = on; document.querySelectorAll('form button[type=submit]').forEach(b => b.disabled = on); }
function showErr(id, text){ S.err = text; const el = document.getElementById(id); if(el) el.textContent = text; }
$app.addEventListener('change', e => {
  if(e.target.id === 'sexSel'){ S.data.sex = e.target.value === 'f' ? 'f' : 'm'; persist(); }
  if(e.target.id === 'erinnerungStunde') speichereErinnerung(S.profile.id, { stunde:Number(e.target.value) }).catch(err => { console.error(err); erneuereErinnerungFeld(T('Die Uhrzeit konnte nicht gespeichert werden. Versuche es noch einmal.', 'The time could not be saved. Please try again.')); });
  if(e.target.id === 'bildDatei' && e.target.files[0]) nimmBild(e.target.files[0]);
});
$app.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if(S.busy) return;
  if(f.id === 'blitzForm') return blitzAntwort();
  if(f.id === 'mehrzahlForm') return mehrzahlPruefe();
  if(f.id === 'eigenForm') return speichereEigene(f);
  if(f.id === 'authForm'){
    const email = f.email.value.trim(), pw = f.password.value;
    if(!EMAIL_RE.test(email)) return showErr('authErr', T('Gib eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de.', 'Enter a valid email address, for example name@example.com.'));
    if(S.tab === 'register'){
      const name = f.name.value.trim() || email.split('@')[0];
      if(pw.length < 6) return showErr('authErr', T('Das Passwort braucht mindestens 6 Zeichen.', 'The password needs at least 6 characters.'));
      if(pw !== f.password2.value) return showErr('authErr', T('Die beiden Passwörter sind nicht gleich.', 'The two passwords are not the same.'));
      setBusy(true);
      try{ const ses = await B.register(name, email, pw); enter(ses); S.data.sex = f.sex.value === 'f' ? 'f' : 'm'; persist(); }catch(err){ setBusy(false); showErr('authErr', errText(err)); }
    }else{
      if(!pw) return showErr('authErr', T('Gib dein Passwort ein.', 'Enter your password.'));
      setBusy(true);
      try{ enter(await B.login(email, pw)); }catch(err){ setBusy(false); showErr('authErr', errText(err)); }
    }
    setBusy(false);
  }
  else if(f.id === 'forgotForm'){
    const email = f.email.value.trim();
    if(!EMAIL_RE.test(email)) return showErr('forgotErr', T('Gib eine gültige E-Mail-Adresse ein.', 'Enter a valid email address.'));
    setBusy(true); S.info = '';
    try{
      await B.reset(email);
      S.err = ''; S.info = T('Wenn es zu dieser Adresse ein Konto gibt, haben wir dir eine Mail geschickt. Schau auch im Spam-Ordner nach.', 'If there is an account for this address, we have sent you an email. Check your spam folder too.'); render();
    }catch(err){ showErr('forgotErr', errText(err)); }
    setBusy(false);
  }
  else if(f.id === 'feedbackForm'){
    const text = f.nachricht.value.trim();
    if(!text) return showErr('feedbackErr', T('Schreib zuerst eine Nachricht.', 'Write a message first.'));
    if(f.botcheck.checked) return; // nur Bots kreuzen das unsichtbare Feld an
    showErr('feedbackErr', ''); setBusy(true);
    let fehler = null;
    try{ await sendFeedback(text, f.kontakt.checked); }catch(err){ fehler = err; }
    setBusy(false);
    if(!f.isConnected) return; // Formular inzwischen verlassen
    if(fehler) showErr('feedbackErr', errText(fehler)); // der Text bleibt im Feld stehen
    else{ S.info = T('Danke! Dein Feedback ist verschickt.', 'Thank you! Your feedback has been sent.'); render(); }
  }
  else if(f.id === 'deleteForm'){
    const pw = f.password.value;
    if(!pw) return showErr('deleteErr', T('Gib dein Passwort zur Bestätigung ein.', 'Enter your password to confirm.'));
    setBusy(true);
    try{
      await B.remove(S.profile.id, pw); loescheBild(S.profile.id); save(erinnerungKey(S.profile.id), null); await loescheAbo();
      popupLeeren();
      S.profile = null; S.data = null; S.view = 'auth'; S.tab = 'login'; S.err = ''; S.confirmDelete = false; S.busy = false;
      S.info = ''; zeigeBild(); render();
      const el = document.getElementById('authErr'); if(el){ el.style.color = 'var(--ok)'; el.textContent = T('Dein Konto wurde gelöscht.', 'Your account has been deleted.'); }
    }catch(err){
      setBusy(false);
      const wrongPw = ['bad','auth/invalid-credential','auth/wrong-password'].includes(err && err.code);
      showErr('deleteErr', wrongPw ? T('Das Passwort stimmt nicht.', 'The password is wrong.') : errText(err));
    }
  }
});

/* Auswahl offen: Restzeit bis Gold alle 15 Sekunden erneuern, solange noch gesperrt */
setInterval(() => { if(S.view === 'choice' && S.data && document.querySelector('.goldbar:disabled')) render(); }, 15000);

/* ---------- Start ---------- */
setzeSprache(load('pv_sprache') || 'en', false);
$app.firstElementChild.textContent = T('Lade …', 'Loading …');
(async function init(){
  try{
    const profile = await B.init();
    if(profile){ enter(profile); return; }
  }catch(err){ console.error(err); S.err = errText(err); }
  render();
})();
