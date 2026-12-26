import test from 'node:test';
import assert from 'node:assert/strict';
import { faellig, nachricht, ortszeit, pushSchluessel } from './senden.mjs';

const geraet = { endpoint:'https://fcm.googleapis.com/fcm/send/x', p256dh:'p', auth:'a', zone:'Europe/Berlin' };
const konto = (g = {}, data = {}, stunde = 19) => ({ erinnerung:{ stunde, geraete:{ '0123456789abcdef0123':{ ...geraet, ...g } } }, data });
const um = utc => new Date(`2026-12-26T${utc}:00Z`); // Berlin ist eine Stunde weiter

test('erst ab der gewählten Stunde und nicht mehr nach 23 Uhr', () => {
  assert.equal(faellig(konto(), um('17:59')).length, 0);
  assert.equal(faellig(konto(), um('18:00')).length, 1);
  assert.equal(faellig(konto(), um('21:59')).length, 1);
  assert.equal(faellig(konto(), um('22:00')).length, 0);
  assert.equal(faellig(konto({}, {}, 21), um('19:30')).length, 0);
});
test('nicht, wenn der Tag schon zählt oder schon erinnert wurde', () => {
  assert.equal(faellig(konto({}, { lerntage:{ '2026-12-26':true } }), um('19:00')).length, 0);
  assert.equal(faellig(konto({}, { lerntage:{ '2026-12-25':true } }), um('19:00')).length, 1);
  assert.equal(faellig(konto({ zuletzt:'2026-12-26' }), um('19:00')).length, 0);
  assert.equal(faellig(konto({ zuletzt:'2026-12-25' }), um('19:00')).length, 1);
});
test('Ortszeit des Geräts, auch bei Sommerzeit und unbekannter Zone', () => {
  assert.deepEqual(ortszeit(um('23:30'), 'Europe/Berlin'), { tag:'2026-12-27', stunde:0 });
  assert.deepEqual(ortszeit(um('23:30'), 'America/Sao_Paulo'), { tag:'2026-12-26', stunde:20 });
  assert.deepEqual(ortszeit(new Date('2026-07-01T17:00:00Z'), 'Europe/Berlin'), { tag:'2026-07-01', stunde:19 });
  assert.deepEqual(ortszeit(um('18:00'), 'Unsinn'), { tag:'2026-12-26', stunde:19 });
});
test('nur an echte Push-Dienste', () => {
  for(const endpoint of ['https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-am3p.notify.windows.com/w/?token=x'])
    assert.equal(faellig(konto({ endpoint }), um('19:00')).length, 1, endpoint);
  for(const endpoint of ['http://fcm.googleapis.com/x', 'https://example.com/fcm.googleapis.com/', 'https://fcm.googleapis.com.example.com/', 'https://boese-push.apple.com.example.com/', undefined, 5])
    assert.equal(faellig(konto({ endpoint }), um('19:00')).length, 0, String(endpoint));
});
test('Text sagt, was noch fehlt', () => {
  const tag = '2026-12-26';
  assert.equal(nachricht({}, tag).text, 'Heute fehlt noch: 5 Minuten lernen und 10 richtige Antworten.');
  assert.equal(nachricht({ heute:{ tag, ms:4 * 60000, richtig:9 } }, tag).text, 'Heute fehlt noch: 1 Minute lernen und 1 richtige Antwort.');
  assert.equal(nachricht({ heute:{ tag:'2026-12-25', ms:9e9, richtig:99 }, sprache:'en' }, tag).text, 'Still to go today: 5 minutes of learning and 10 right answers.');
  assert.equal(nachricht({ heute:{ tag, ms:9e9, richtig:3 } }, tag).text, 'Heute fehlt noch: 7 richtige Antworten.');
});
test('Push-Schlüssel ist immer derselbe und hat die richtige Länge', () => {
  const a = pushSchluessel('geheim');
  assert.deepEqual(a, pushSchluessel('geheim'));
  assert.notEqual(a.publicKey, pushSchluessel('anders').publicKey);
  assert.equal(Buffer.from(a.publicKey, 'base64url').length, 65);
});
