/* ERINNERUNG AN DIE TAGESSERIE: verschickt Push-Nachrichten an alle, deren Tag heute noch nicht zählt.
   Läuft jede halbe Stunde über den Workflow .github/workflows/erinnerung.yml. Jedes Gerät bekommt höchstens eine Nachricht am Tag,
   frühestens ab der Uhrzeit, die unter „Konto“ gewählt ist, und nicht mehr nach SCHLUSS (Uhrzeit immer dort, wo das Gerät ist).
   Ein- und ausgeschaltet wird in app.js (Abschnitt ERINNERUNG AN DIE TAGESSERIE), dort steht auch, wie die Daten aussehen.
   Das Protokoll ist öffentlich: nie Namen, Kennungen oder Push-Adressen ausgeben. */
import { createECDH, hkdfSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Firestore, FieldPath, FieldValue } from '@google-cloud/firestore';
import { sendNotification } from 'web-push';

const SCHLUSS = 23, STUNDE = 19, GERAETE_MAX = 10;
const TAG_MS = 5 * 60000, TAG_RICHTIG = 10; // ab wann ein Tag zählt, muss zu app.js passen
/* Die Adressen tragen die Nutzer selbst ein, deshalb wird nur an die Push-Dienste der Browser geschickt: Chrome, Firefox, Safari, Edge */
const DIENSTE = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)+(push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com)\//;

/* Das Schlüsselpaar für Push wird aus dem Schlüssel des Dienstkontos berechnet, damit nur ein Secret nötig ist.
   Bekommt das Dienstkonto einen neuen Schlüssel, ändert sich auch der öffentliche Schlüssel: dann in app.js bei PUSH_SCHLUESSEL eintragen, die Geräte melden sich beim nächsten Öffnen von selbst neu an. */
export function pushSchluessel(privateKey){
  const geheim = Buffer.from(hkdfSync('sha256', privateKey, '', 'verbago-push', 32)), ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(geheim);
  return { publicKey:ecdh.getPublicKey('base64url'), privateKey:geheim.toString('base64url') };
}

export function ortszeit(jetzt, zone){
  const f = z => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone:z, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', hourCycle:'h23' }).formatToParts(jetzt).map(t => [t.type, t.value]));
  let t; try{ t = f(zone || 'Europe/Berlin'); }catch(e){ t = f('Europe/Berlin'); } // unbekannte Zeitzone
  return { tag:`${t.year}-${t.month}-${t.day}`, stunde:Number(t.hour) };
}

const zahl = x => Math.max(0, Number(x) || 0);
export function nachricht(data, tag){
  const en = data.sprache === 'en', heute = (data.heute || {}).tag === tag ? data.heute : {};
  const min = Math.ceil(Math.max(0, TAG_MS - zahl(heute.ms)) / 60000), n = Math.max(0, TAG_RICHTIG - Math.floor(zahl(heute.richtig)));
  const fehlt = en
    ? [min && `${min} ${min === 1 ? 'minute' : 'minutes'} of learning`, n && `${n} right ${n === 1 ? 'answer' : 'answers'}`]
    : [min && `${min} ${min === 1 ? 'Minute' : 'Minuten'} lernen`, n && `${n} richtige ${n === 1 ? 'Antwort' : 'Antworten'}`];
  const liste = fehlt.filter(Boolean).join(en ? ' and ' : ' und ');
  return en
    ? { sprache:'en', titel:'Keep your streak going', text:liste ? `Still to go today: ${liste}.` : 'Open VerbaGo so that today counts.' }
    : { sprache:'de', titel:'Denk an deine Tagesserie', text:liste ? `Heute fehlt noch: ${liste}.` : 'Öffne VerbaGo, damit der Tag zählt.' };
}

/* Alle Geräte eines Kontos, die jetzt eine Nachricht bekommen */
export function faellig({ erinnerung = {}, data = {} }, jetzt){
  const ab = Number.isInteger(erinnerung.stunde) ? erinnerung.stunde : STUNDE;
  return Object.entries(erinnerung.geraete || {}).slice(0, GERAETE_MAX).flatMap(([kennung, g]) => {
    if(!g || !/^[0-9a-f]{20}$/.test(kennung) || !DIENSTE.test(g.endpoint)) return [];
    const { tag, stunde } = ortszeit(jetzt, g.zone);
    if(stunde < ab || stunde >= SCHLUSS || g.zuletzt === tag || (data.lerntage || {})[tag]) return [];
    return [{ kennung, tag, abo:{ endpoint:g.endpoint, keys:{ p256dh:g.p256dh, auth:g.auth } }, nachricht:nachricht(data, tag) }];
  });
}

export async function laufe(db, sende, jetzt = new Date()){
  const zaehler = { verschickt:0, abgemeldet:0, fehler:0 };
  /* Es werden nur Konten mit Erinnerung gelesen und davon nur, was hier gebraucht wird (kein Name, keine E-Mail) */
  const konten = await db.collection('users').where('erinnerung.stunde', '>=', 0).select('erinnerung', 'data.lerntage', 'data.heute', 'data.sprache').get();
  for(const konto of konten.docs) for(const g of faellig(konto.data(), jetzt)){
    const feld = (...rest) => new FieldPath('erinnerung', 'geraete', g.kennung, ...rest);
    try{
      try{ await sende(g.abo, JSON.stringify(g.nachricht)); }
      catch(e){
        if(e.statusCode !== 404 && e.statusCode !== 410) throw e;
        await konto.ref.update(feld(), FieldValue.delete()); zaehler.abgemeldet++; continue; // das Gerät hat sich abgemeldet
      }
      zaehler.verschickt++;
      await konto.ref.update(feld('zuletzt'), g.tag);
    }catch(e){ zaehler.fehler++; console.error('Fehler:', e.statusCode || e.code || e.name); } // beim nächsten Lauf noch einmal
  }
  return zaehler;
}

if(import.meta.url === pathToFileURL(process.argv[1]).href){
  const konto = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT), vapid = pushSchluessel(konto.private_key);
  const inApp = /PUSH_SCHLUESSEL = '([^']*)'/.exec(readFileSync(new URL('../../app.js', import.meta.url), 'utf8'))[1];
  if(inApp !== vapid.publicKey) console.log(`::warning::In app.js muss bei PUSH_SCHLUESSEL dieser öffentliche Schlüssel stehen: ${vapid.publicKey}`);
  const db = new Firestore({ projectId:konto.project_id, credentials:{ client_email:konto.client_email, private_key:konto.private_key } });
  const optionen = { vapidDetails:{ subject:'https://github.com/Jupiter108x030/Portuguese-Vokab-revision', ...vapid }, TTL:2 * 3600, urgency:'high', topic:'tagesserie', timeout:20000 };
  const z = await laufe(db, (abo, text) => sendNotification(abo, text, optionen));
  console.log(`Verschickt: ${z.verschickt}, abgemeldete Geräte entfernt: ${z.abgemeldet}, Fehler: ${z.fehler}`);
  if(z.fehler && !z.verschickt) process.exitCode = 1; // ein einzelnes kaputtes Gerät soll keine Fehlermail auslösen
}
