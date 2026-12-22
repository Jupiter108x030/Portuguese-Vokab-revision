// Nur Vokabeln: 10 Stufen mit je genau 15 Vokabeln. Kein Design, kein Programmcode.
// pt_f = Form für weibliche Nutzerinnen (pt gilt für Männer).
// g = Geschlecht (m = maskulin, f = feminin), nur bei Wörtern, die eines haben.
// p = Person und Zahl, nur bei Personalpronomen (z. B. "1. P. Sg."). você/vocês stehen mit der Verbform der 3. Person.
// Aufbau: id (Stufe*100 + Nummer), pt = Portugiesisch, de = alle richtigen deutschen Übersetzungen (klein geschrieben).
const VOCAB_DATA = {
  stufen: [
    { name: "Stufe 1", vokabeln: [
      { id: 101, pt: "eu",        de: ["ich"], p: "1. P. Sg." },
      { id: 102, pt: "tu",        de: ["du"], p: "2. P. Sg." },
      { id: 103, pt: "ele",       de: ["er"], g: "m", p: "3. P. Sg." },
      { id: 104, pt: "ela",       de: ["sie"], g: "f", p: "3. P. Sg." },
      { id: 105, pt: "você",      de: ["du", "sie"], p: "3. P. Sg." },
      { id: 106, pt: "nós",       de: ["wir"], p: "1. P. Pl." },
      { id: 107, pt: "vós",       de: ["ihr"], p: "2. P. Pl." },
      { id: 108, pt: "vocês",     de: ["ihr", "sie"], p: "3. P. Pl." },
      { id: 109, pt: "eles",      de: ["sie"], g: "m", p: "3. P. Pl." },
      { id: 110, pt: "elas",      de: ["sie"], g: "f", p: "3. P. Pl." },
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
    { name: "Stufe 4", vokabeln: [
      { id: 401, pt: "avó",       de: ["großmutter"], g: "f" },
      { id: 402, pt: "cozinha",   de: ["küche"], g: "f" },
      { id: 403, pt: "mesa",      de: ["tisch"], g: "f" },
      { id: 404, pt: "cadeira",   de: ["stuhl"], g: "f" },
      { id: 405, pt: "prato",     de: ["teller"], g: "m" },
      { id: 406, pt: "copo",      de: ["glas", "becher"], g: "m" },
      { id: 407, pt: "faca",      de: ["messer"], g: "f" },
      { id: 408, pt: "garfo",     de: ["gabel"], g: "m" },
      { id: 409, pt: "colher",    de: ["löffel"], g: "f" },
      { id: 410, pt: "panela",    de: ["topf"], g: "f" },
      { id: 411, pt: "forno",     de: ["ofen"], g: "m" },
      { id: 412, pt: "leite",     de: ["milch"], g: "m" },
      { id: 413, pt: "sal",       de: ["salz"], g: "m" },
      { id: 414, pt: "açúcar",    de: ["zucker"], g: "m" },
      { id: 415, pt: "ovo",       de: ["ei"], g: "m" }
    ] },
    { name: "Stufe 5", vokabeln: [
      { id: 501, pt: "comida",    de: ["essen"], g: "f" },
      { id: 502, pt: "carne",     de: ["fleisch"], g: "f" },
      { id: 503, pt: "peixe",     de: ["fisch"], g: "m" },
      { id: 504, pt: "frango",    de: ["hähnchen"], g: "m" },
      { id: 505, pt: "arroz",     de: ["reis"], g: "m" },
      { id: 506, pt: "batata",    de: ["kartoffel"], g: "f" },
      { id: 507, pt: "queijo",    de: ["käse"], g: "m" },
      { id: 508, pt: "manteiga",  de: ["butter"], g: "f" },
      { id: 509, pt: "sopa",      de: ["suppe"], g: "f" },
      { id: 510, pt: "fruta",     de: ["obst"], g: "f" },
      { id: 511, pt: "maçã",      de: ["apfel"], g: "f" },
      { id: 512, pt: "tomate",    de: ["tomate"], g: "m" },
      { id: 513, pt: "cebola",    de: ["zwiebel"], g: "f" },
      { id: 514, pt: "cozinhar",  de: ["kochen"] },
      { id: 515, pt: "beber",     de: ["trinken"] }
    ] },
    { name: "Stufe 6",  vokabeln: [] },
    { name: "Stufe 7",  vokabeln: [] },
    { name: "Stufe 8",  vokabeln: [] },
    { name: "Stufe 9",  vokabeln: [] },
    { name: "Stufe 10", vokabeln: [] }
  ]
};
