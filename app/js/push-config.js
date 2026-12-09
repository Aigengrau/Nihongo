// Where the push relay lives — see push/src/index.js for what it is and why.
//
// With RELAY_URL empty there is no relay, and reminders fall back to what the
// phone can do by itself: delivered while the app is open or recently
// backgrounded. The public key is the relay's VAPID key; the private half is
// a secret on the relay and never in this repository.
export const RELAY_URL = '';
export const VAPID_PUBLIC_KEY = 'BHxJRKrM5ECwb_x3Jjr-U_w8Wx1gtyaMM9Bdrxb_5nvvzeWEyNuezbkdAdO9VQL2aP8PkXicvb7X4gn0fNv9gPQ';
