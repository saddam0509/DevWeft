# Never trust the output

Goal: turn free text from a model into a safe value.

## The idea

A model may add punctuation, explain itself, or obey text hidden in the request. Code must accept only what you listed and fall back safely otherwise.

## Steps

1. Create `triage.mjs`:

```js
const LABELS = new Set(['electrical', 'textile', 'other']);

export function parseLabel(answer) {
  const word = String(answer).trim().toLowerCase().replace(/[.!]$/, '');
  return LABELS.has(word) ? word : 'other';
}

export async function triage(request, askModel) {
  try {
    return parseLabel(await askModel(request));
  } catch {
    return 'other';
  }
}
```

2. `askModel` is passed in. Tests give a fake one; a real app gives a function that calls a model. Your rules can then be tested without any model.

## Evidence

Verify checks that `triage.mjs` exists. Enter `triage.mjs`.

## Common mistakes

- `answer.includes('electrical')`, which accepts "not electrical".
- Crashing when the model is unavailable or over its limit.
- Letting model text decide actions such as deleting or paying without a person approving.
- Silently switching to a paid model when a free one runs out.

## Recap

Allow-list the output, fail to a safe default, keep the model replaceable.
