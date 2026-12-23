# Design a narrow tool (MCP)

Goal: describe a tool a model may call, and guard what it does.

## The idea

The **Model Context Protocol (MCP)** is an open way for applications to offer tools to models. A tool has a name, a description, an input schema and code. The model only **proposes** a call; your code decides. Here you write the tool and its guard without any server or library.

## Steps

1. Create `tool.mjs`:

```js
export const definition = {
  name: 'find_repair_slot',
  description: 'Look up free repair slots for one category. Read only.',
  inputSchema: {
    type: 'object',
    properties: { category: { type: 'string', enum: ['electrical', 'textile', 'other'] } },
    required: ['category'],
    additionalProperties: false,
  },
};

const slots = { electrical: ['10:00'], textile: ['11:00', '11:30'], other: [] };

export function call(input) {
  const keys = Object.keys(input ?? {});
  if (keys.length !== 1 || !definition.inputSchema.properties.category.enum.includes(input.category)) {
    return { isError: true, text: 'category must be electrical, textile or other' };
  }
  return { isError: false, text: slots[input.category].join(', ') || 'no free slots' };
}
```

2. In a comment at the top, write what this tool can read, change and send. It should be: read a small list; change nothing; send nothing.

## Evidence

Verify checks that `tool.mjs` exists. Enter `tool.mjs`.

## Common mistakes

- A broad tool such as "run any command".
- Trusting input because the schema describes it. Validate in code.
- Vague descriptions, so the model picks the wrong tool.
- Tools that write without a person's approval.

## Recap

Small, typed, read-only by default, validated in code.
