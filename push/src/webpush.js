// Web Push, end to end, on WebCrypto alone:
//   RFC 8030  the push protocol (one POST to the subscription's endpoint)
//   RFC 8291  aes128gcm payload encryption, so the push service cannot read it
//   RFC 8292  VAPID, which proves the push came from this relay
//
// No npm dependency and no Node API, so the same file runs in a Cloudflare
// Worker, in Deno, and under Node 20+ for the tests.

const te = new TextEncoder();

export const b64u = {
  enc(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
};

export const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

/** HKDF-SHA256, extract and expand in one step. */
async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/** A raw P-256 private scalar plus its public point, as a JWK WebCrypto will import. */
export function p256Jwk(d, publicRaw) {
  const pub = publicRaw instanceof Uint8Array ? publicRaw : b64u.dec(publicRaw);
  return {
    kty: 'EC', crv: 'P-256', ext: true,
    d: typeof d === 'string' ? d : b64u.enc(d),
    x: b64u.enc(pub.slice(1, 33)),
    y: b64u.enc(pub.slice(33, 65)),
  };
}

// The largest payload one aes128gcm record can carry here. Push services cap
// the whole body at 4 KB, and this is comfortably inside that.
const RS = 4096;
export const MAX_PLAINTEXT = RS - 16 - 1 - 86;

/**
 * Encrypt a payload for one subscription (RFC 8291, single record).
 * @param {{p256dh:string, auth:string}} keys  PushSubscription.toJSON().keys
 * @param {Uint8Array} plaintext
 * @param {object} [fixed]  test only: { asPrivate, asPublic, salt, trace }
 * @returns {Promise<Uint8Array>} the request body
 */
export async function encrypt(keys, plaintext, fixed = {}) {
  const uaPublic = b64u.dec(keys?.p256dh || '');
  const authSecret = b64u.dec(keys?.auth || '');
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error('subscription p256dh is not a P-256 point');
  if (authSecret.length !== 16) throw new Error('subscription auth secret is not 16 bytes');
  if (plaintext.length > MAX_PLAINTEXT) throw new Error(`payload too large (${plaintext.length} bytes)`);

  const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
  let asPrivateKey;
  let asPublic;
  if (fixed.asPrivate) {
    asPublic = b64u.dec(fixed.asPublic);
    asPrivateKey = await crypto.subtle.importKey('jwk', p256Jwk(fixed.asPrivate, asPublic), ECDH, false, ['deriveBits']);
  } else {
    // A fresh key pair for every message: this is what makes each payload
    // unlinkable to the last.
    const pair = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
    asPrivateKey = pair.privateKey;
    asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  }
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, ECDH, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivateKey, 256));

  const keyInfo = concat(te.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const salt = fixed.salt ? b64u.dec(fixed.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);

  // One record: the payload, then 0x02, the delimiter that marks the last record.
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce }, aes, concat(plaintext, new Uint8Array([2]))));

  // Header: salt(16) | record size(4, big-endian) | key id length(1) | key id.
  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RS);
  header[20] = asPublic.length;
  header.set(asPublic, 21);

  if (fixed.trace) Object.assign(fixed.trace, { ecdhSecret, ikm, cek, nonce, header, ciphertext });
  return concat(header, ciphertext);
}

/**
 * The VAPID Authorization header for one push service (RFC 8292).
 * @param {string} endpoint  the subscription endpoint; its origin is the audience
 * @param {{publicKey:string, privateJwk:object, subject:string}} vapid
 */
export async function vapidAuth(endpoint, vapid, { now = Date.now() } = {}) {
  const aud = new URL(endpoint).origin;
  // At most 24 hours is allowed; twelve leaves room for a skewed clock.
  const exp = Math.floor(now / 1000) + 12 * 3600;
  const enc = (o) => b64u.enc(te.encode(JSON.stringify(o)));
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud, exp, sub: vapid.subject })}`;
  const key = await crypto.subtle.importKey('jwk', vapid.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  // WebCrypto signs in the raw r|s form, which is exactly what JWS ES256 wants.
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(unsigned));
  return `vapid t=${unsigned}.${b64u.enc(sig)}, k=${vapid.publicKey}`;
}

/**
 * Send one push. Resolves with the push service's response; never throws for
 * an HTTP error, because the caller decides what a 410 means.
 * @param {{endpoint:string, keys:{p256dh:string, auth:string}}} sub
 * @param {object} message  JSON-serialisable, under ~3.9 KB once encoded
 */
export async function sendPush(sub, message, { vapid, ttl = 7200, urgency = 'high', topic = null, fetchImpl = fetch } = {}) {
  const body = await encrypt(sub.keys, te.encode(JSON.stringify(message)));
  const headers = {
    Authorization: await vapidAuth(sub.endpoint, vapid),
    TTL: String(ttl),
    Urgency: urgency,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
  };
  // A topic lets the push service replace a still-undelivered message with a
  // newer one of the same kind, so a phone that was off all day gets one word
  // of the day, not three.
  if (topic) headers.Topic = String(topic).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  return fetchImpl(sub.endpoint, { method: 'POST', headers, body });
}

/** A fresh VAPID key pair: the public half goes in the app, the private half stays here. */
export async function generateVapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: b64u.enc(publicRaw), privateJwk };
}
