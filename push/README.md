# Nihongo push relay

Makes reminders arrive on time with the app closed. A web app cannot set an
alarm, and without one Chrome wakes the app only when it chooses — about twice
a day — so the 08:00 word of the day used to appear whenever the app was next
opened.

The phone writes every reminder itself and hands the relay the next fortnight
of them with its push subscription. One Durable Object per phone keeps that
list and sets an alarm for the next reminder; when the alarm fires, the
reminder is encrypted for that phone alone and sent through its push service.

Runs on the Cloudflare **Workers Free** plan. Nothing else to host.

## Deploy (once)

```bash
cd push
npx wrangler@4 login                  # opens a browser; free account is fine
node -e "process.stdout.write(JSON.stringify(require('./.vapid-private.json').privateJwk))" | npx wrangler@4 secret put VAPID_PRIVATE_JWK
npx wrangler@4 deploy                 # prints https://nihongo-push.<you>.workers.dev
```

Then put that URL in `app/js/push-config.js` as `RELAY_URL` and deploy the app
(push to `main`). Phones pick it up with the next app update; reminders that
were already on move over to the relay by themselves.

`.vapid-private.json` holds the VAPID private key and is git-ignored. Its public
half is `VAPID_PUBLIC_KEY` in `wrangler.toml` and `app/js/push-config.js` — the
three must match. Lose the private key and you can generate a new pair; phones
re-subscribe to the new key on their own the next time the app opens.

## Run it locally

```bash
npx wrangler@4 dev --port 8788      # uses .dev.vars: the private key, and ALLOW_LOCALHOST=1
```

## Tests

```bash
node test/webpush.test.mjs           # encryption against RFC 8291 Appendix A, VAPID signature
node test/inbox.test.mjs             # alarms, retries, backlog, studied-today, 410 = forget
node ../build/test/push-e2e.mjs      # app → relay → real push service → service worker (needs Edge)
```

## Endpoints

| | |
|---|---|
| `POST /v1/schedule` `{ sub, rows, studied? }` | Replace this phone's queue. |
| `POST /v1/studied` `{ endpoint, from, to }` | Drop "only if not studied" reminders in that window. |
| `POST /v1/forget` `{ endpoint }` | Delete everything held for this phone. |
| `GET /v1/health` | Liveness, and the public key the relay signs with. |

Only the app's own origin may write (`ALLOWED_ORIGINS`), and only real push
services are ever contacted (FCM, Mozilla, Windows, Apple) — the relay cannot be
used to send requests anywhere else.
