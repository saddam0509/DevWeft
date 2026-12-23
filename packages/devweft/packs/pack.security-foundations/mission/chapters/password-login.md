# Store passwords and check logins

Goal: verify who someone is without ever storing their password.

## The idea

**Authentication** answers "who are you?". Store a salted, slow **hash** of the password. A salt is random data unique to each user, so equal passwords look different. Node includes `scrypt`, made for this. In real products prefer an established login library or provider; this shows what they do.

## Steps

1. Create `auth.mjs`:

```js
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashPassword(password) {
  if (password.length < 12) throw new Error('use at least 12 characters');
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(password, salt, 32).toString('hex')}`;
}

export function checkPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const actual = scryptSync(password, Buffer.from(salt, 'hex'), 32);
  return timingSafeEqual(actual, Buffer.from(key, 'hex'));
}
```

2. Hash the same test password twice and compare: the results differ.
3. Use invented passwords only.

## Evidence

Verify checks that `auth.mjs` exists. Enter `auth.mjs`.

## Common mistakes

- Storing or logging the password itself.
- Fast hashes such as plain SHA-256, which are cheap to guess at.
- "No such user" versus "wrong password" messages that reveal who has an account.
- No limit on repeated attempts; a real login needs rate limiting.

## Recap

Salt, slow hash, constant-time compare, and a generic error message.
