// Nur Vokabeln: 10 Stufen mit je genau 15 Vokabeln. Kein Design, kein Programmcode.
// Aufbau: id (Stufe*100 + Nummer), pt = Portugiesisch, de = alle richtigen deutschen Übersetzungen (klein geschrieben).
const VOCAB_DATA = {
  stufen: [
    { name: "Stufe 1", vokabeln: [
      { id: 101, pt: "eu",        de: ["ich"] },
      { id: 102, pt: "tu",        de: ["du"] },
      { id: 103, pt: "ele",       de: ["er"] },
      { id: 104, pt: "ela",       de: ["sie"] },
      { id: 105, pt: "você",      de: ["du", "sie"] },
      { id: 106, pt: "nós",       de: ["wir"] },
      { id: 107, pt: "vós",       de: ["ihr"] },
      { id: 108, pt: "vocês",     de: ["ihr", "sie"] },
      { id: 109, pt: "eles",      de: ["sie"] },
      { id: 110, pt: "elas",      de: ["sie"] },
      { id: 111, pt: "olá",       de: ["hallo"] },
      { id: 112, pt: "obrigado",  de: ["danke"] },
      { id: 113, pt: "por favor", de: ["bitte"] },
      { id: 114, pt: "casa",      de: ["haus", "zuhause"] },
      { id: 115, pt: "adeus",     de: ["auf wiedersehen"] }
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
