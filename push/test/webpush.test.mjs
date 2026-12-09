// node push/test/webpush.test.mjs
//
// The encryption is checked against the worked example in RFC 8291 Appendix A,
// value by value, and then round-tripped through an independent decryptor
// written on node:crypto — so a mistake would have to be made twice, the same
// way, in two different APIs, to get through.
import crypto from 'node:crypto';
import { b64u, encrypt, vapidAuth, generateVapidKeys, p256Jwk, sendPush, MAX_PLAINTEXT } from '../src/webpush.js';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  — ${detail}` : ''}`);
};
const same = (a, b) => b64u.enc(a) === (typeof b === 'string' ? b : b64u.enc(b));

// ---- RFC 8291 Appendix A
const A = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  ecdh: 'kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs',
  ikm: 'S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg',
  cek: 'oIhVW04MRdy2XN9CiKLxTg',
  nonce: '4h_95klXJ5E_qnoN',
  header: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  ciphertext: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
};
const trace = {};
const body = await encrypt({ p256dh: A.uaPublic, auth: A.auth }, b64u.dec(A.plaintext),
  { asPrivate: A.asPrivate, asPublic: A.asPublic, salt: A.salt, trace });
check('RFC 8291: ECDH shared secret', same(trace.ecdhSecret, A.ecdh));
check('RFC 8291: IKM', same(trace.ikm, A.ikm));
check('RFC 8291: content encryption key', same(trace.cek, A.cek));
check('RFC 8291: nonce', same(trace.nonce, A.nonce));
check('RFC 8291: header', same(trace.header, A.header));
check('RFC 8291: ciphertext', same(trace.ciphertext, A.ciphertext), b64u.enc(trace.ciphertext));
check('RFC 8291: body is header + ciphertext', body.length === trace.header.length + trace.ciphertext.length);

// ---- an independent decryptor on node:crypto
function decrypt(bodyBytes, uaPrivateD, uaPublicRaw, authSecret) {
  const buf = Buffer.from(bodyBytes);
  const salt = buf.subarray(0, 16);
  const rs = buf.readUInt32BE(16);
  const idlen = buf[20];
  const asPublic = buf.subarray(21, 21 + idlen);
  const ct = buf.subarray(21 + idlen);
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(uaPrivateD));
  const secret = ecdh.computeSecret(asPublic);
  const hk = (s, k, info, n) => Buffer.from(crypto.hkdfSync('sha256', k, s, info, n));
  const ikm = hk(Buffer.from(authSecret), secret,
    Buffer.concat([Buffer.from('WebPush: info\0'), Buffer.from(uaPublicRaw), asPublic]), 32);
  const cek = hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  if (plain[plain.length - 1] !== 2) throw new Error('missing last-record delimiter');
  return { text: plain.subarray(0, -1).toString('utf8'), rs };
}

const rfcPlain = decrypt(body, b64u.dec(A.uaPrivate), b64u.dec(A.uaPublic), b64u.dec(A.auth));
check('RFC example decrypts with node:crypto', rfcPlain.text === 'When I grow up, I want to be a watermelon', rfcPlain.text);
check('record size is 4096', rfcPlain.rs === 4096);

// A fresh browser-side key pair, the way a real subscription has one.
const ua = crypto.createECDH('prime256v1');
ua.generateKeys();
const auth = crypto.randomBytes(16);
const keys = { p256dh: b64u.enc(ua.getPublicKey()), auth: b64u.enc(auth) };
const message = { t: '語 水・みず', b: 'water', u: '#/words/N5?w=水', k: 'notif:1:word' };
const sealed = await encrypt(keys, new TextEncoder().encode(JSON.stringify(message)));
const opened = decrypt(sealed, ua.getPrivateKey(), ua.getPublicKey(), auth);
check('Japanese payload round-trips', JSON.stringify(JSON.parse(opened.text)) === JSON.stringify(message), opened.text);
const again = await encrypt(keys, new TextEncoder().encode(JSON.stringify(message)));
check('every message gets a fresh key and salt', !same(sealed.subarray(0, 86), again.subarray(0, 86)));
let threw = false;
try { await encrypt(keys, new Uint8Array(MAX_PLAINTEXT + 1)); } catch { threw = true; }
check('an oversized payload is refused, not truncated', threw);
threw = false;
try { await encrypt({ p256dh: 'AAAA', auth: keys.auth }, new Uint8Array(4)); } catch { threw = true; }
check('a malformed subscription key is refused', threw);

// ---- VAPID
const vapid = { ...(await generateVapidKeys()), subject: 'https://example.github.io/app/' };
const header = await vapidAuth('https://fcm.googleapis.com/fcm/send/abc:def', vapid);
const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header);
check('VAPID header has the RFC 8292 shape', !!m, header);
if (m) {
  const claims = JSON.parse(Buffer.from(b64u.dec(m[2])).toString());
  check('VAPID audience is the push service origin', claims.aud === 'https://fcm.googleapis.com');
  check('VAPID expiry is under 24 hours away', claims.exp - Date.now() / 1000 < 24 * 3600 && claims.exp > Date.now() / 1000);
  check('VAPID subject is passed through', claims.sub === vapid.subject);
  check('VAPID k= is the public key', m[4] === vapid.publicKey);
  const pubKey = crypto.createPublicKey({ key: { ...p256Jwk('AA', vapid.publicKey), d: undefined }, format: 'jwk' });
  const ok = crypto.verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key: pubKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(b64u.dec(m[3])));
  check('VAPID signature verifies with the public key', ok);
}

// ---- the request a push service actually receives
let seen = null;
await sendPush({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys }, message, {
  vapid, topic: 'word of the day!', fetchImpl: async (url, init) => { seen = { url, ...init }; return new Response(null, { status: 201 }); },
});
check('push is a POST to the endpoint', seen?.method === 'POST' && seen.url.endsWith('/send/x'));
check('push declares aes128gcm', seen?.headers['Content-Encoding'] === 'aes128gcm');
check('push carries a TTL', /^\d+$/.test(seen?.headers.TTL || ''));
check('push topic is sanitised to URL-safe characters', seen?.headers.Topic === 'wordoftheday');
check('pushed body decrypts on the phone side',
  JSON.parse(decrypt(seen.body, ua.getPrivateKey(), ua.getPublicKey(), auth).text).t === message.t);

console.log(fails ? `\n${fails} FAILED` : '\nwebpush: all good');
process.exit(fails ? 1 : 0);
