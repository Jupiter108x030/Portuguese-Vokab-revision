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
      { id: 115, pt: "adeus",     de: ["auf wiedersehen"], g: "m" }
    ] },
    { name: "Stufe 2",  vokabeln: [] },
    { name: "Stufe 3",  vokabeln: [] },
    { name: "Stufe 4",  vokabeln: [] },
    { name: "Stufe 5",  vokabeln: [] },
    { name: "Stufe 6",  vokabeln: [] },
    { name: "Stufe 7",  vokabeln: [] },
    { name: "Stufe 8",  vokabeln: [] },
    { name: "Stufe 9",  vokabeln: [] },
    { name: "Stufe 10", vokabeln: [] }
  ]
};
