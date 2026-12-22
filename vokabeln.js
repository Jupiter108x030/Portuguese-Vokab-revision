// Nur Vokabeln: 10 Stufen mit je genau 15 Vokabeln. Kein Design, kein Programmcode.
// pt_f = Form für weibliche Nutzerinnen (pt gilt für Männer).
// g = Geschlecht (m = maskulin, f = feminin), nur bei Wörtern, die eines haben.
// Aufbau: id (Stufe*100 + Nummer), pt = Portugiesisch, de = alle richtigen deutschen Übersetzungen (klein geschrieben).
const VOCAB_DATA = {
  stufen: [
    { name: "Stufe 1", vokabeln: [
      { id: 101, pt: "eu",        de: ["ich"] },
      { id: 102, pt: "tu",        de: ["du"] },
      { id: 103, pt: "ele",       de: ["er"], g: "m" },
      { id: 104, pt: "ela",       de: ["sie"], g: "f" },
      { id: 105, pt: "você",      de: ["du", "sie"] },
      { id: 106, pt: "nós",       de: ["wir"] },
      { id: 107, pt: "vós",       de: ["ihr"] },
      { id: 108, pt: "vocês",     de: ["ihr", "sie"] },
      { id: 109, pt: "eles",      de: ["sie"], g: "m" },
      { id: 110, pt: "elas",      de: ["sie"], g: "f" },
      { id: 111, pt: "olá",       de: ["hallo"] },
      { id: 112, pt: "obrigado",  pt_f: "obrigada", de: ["danke"] },
      { id: 113, pt: "por favor", de: ["bitte"] },
      { id: 114, pt: "casa",      de: ["haus", "wohnung"], g: "f" },
      { id: 115, pt: "adeus",     de: ["auf wiedersehen", "tschüss"], g: "m" }
    ] },
    { name: "Stufe 2", vokabeln: [
      { id: 201, pt: "bom dia",   de: ["guten morgen", "guten tag"] },
      { id: 202, pt: "boa tarde", de: ["guten tag", "guten nachmittag"] },
      { id: 203, pt: "boa noite", de: ["gute nacht", "guten abend"] },
      { id: 204, pt: "sim",       de: ["ja"] },
      { id: 205, pt: "não",       de: ["nein"] },
      { id: 206, pt: "desculpa",  de: ["entschuldigung"] },
      { id: 207, pt: "de nada",   de: ["gerne"] },
      { id: 208, pt: "nome",      de: ["name"], g: "m" },
      { id: 209, pt: "água",      de: ["wasser"], g: "f" },
      { id: 210, pt: "pão",       de: ["brot"], g: "m" },
      { id: 211, pt: "café",      de: ["kaffee"], g: "m" },
      { id: 212, pt: "um",        de: ["eins", "ein"] },
      { id: 213, pt: "dois",      de: ["zwei"] },
      { id: 214, pt: "três",      de: ["drei"] },
      { id: 215, pt: "tudo bem",  de: ["alles gut"] }
    ] },
    { name: "Stufe 3", vokabeln: [
      { id: 301, pt: "mãe",       de: ["mutter"], g: "f" },
      { id: 302, pt: "pai",       de: ["vater"], g: "m" },
      { id: 303, pt: "irmão",     de: ["bruder"], g: "m" },
      { id: 304, pt: "irmã",      de: ["schwester"], g: "f" },
      { id: 305, pt: "filho",     de: ["sohn"], g: "m" },
      { id: 306, pt: "filha",     de: ["tochter"], g: "f" },
      { id: 307, pt: "amigo",     de: ["freund"], g: "m" },
      { id: 308, pt: "amiga",     de: ["freundin"], g: "f" },
      { id: 309, pt: "homem",     de: ["mann", "mensch"], g: "m" },
      { id: 310, pt: "mulher",    de: ["frau"], g: "f" },
      { id: 311, pt: "menino",    de: ["junge"], g: "m" },
      { id: 312, pt: "menina",    de: ["mädchen"], g: "f" },
      { id: 313, pt: "criança",   de: ["kind"], g: "f" },
      { id: 314, pt: "família",   de: ["familie"], g: "f" },
      { id: 315, pt: "avô",       de: ["großvater"], g: "m" }
    ] },
    { name: "Stufe 4",  vokabeln: [] },
    { name: "Stufe 5",  vokabeln: [] },
    { name: "Stufe 6",  vokabeln: [] },
    { name: "Stufe 7",  vokabeln: [] },
    { name: "Stufe 8",  vokabeln: [] },
    { name: "Stufe 9",  vokabeln: [] },
    { name: "Stufe 10", vokabeln: [] }
  ]
};
