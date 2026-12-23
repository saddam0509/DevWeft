# Roles and access

Goal: decide on the server what each person may do.

## The idea

**Authorisation** answers "may you do this?". Check it on every action, on the server, and refuse by default. Hiding a button is not protection: anyone can send the request directly.

## Steps

1. Create `access.mjs`:

```js
const allowed = {
  member: new Set(['upload', 'read-own']),
  organiser: new Set(['upload', 'read-own', 'read-any', 'approve']),
};

export function can(user, action, sheet) {
  const actions = Object.hasOwn(allowed, user?.role) ? allowed[user.role] : null;
  if (!actions) return false;
  if (action === 'read') {
    return actions.has('read-any') || (actions.has('read-own') && sheet?.owner === user.id);
  }
  return actions.has(action);
}
```

2. Draw a small table in `threats.md`: roles across, actions down.
3. Walk through: a member reading someone else's sheet must be `false`. So must a missing user, and an invented role such as `admin`.

## Evidence

Verify checks that `access.mjs` exists. Enter `access.mjs`.

## Common mistakes

- Taking the role from the request body. Take it from your own session or records.
- Allowing by default and listing what is forbidden.
- Checking the action but not the **ownership** of the specific item.
- Forgetting `Object.hasOwn`: a role named `constructor` would find something on every object.

## Recap

Default deny, check ownership, decide on the server.
