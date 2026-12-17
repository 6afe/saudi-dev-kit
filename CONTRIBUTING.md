# Contributing

Thanks for your interest in mizan (formerly saudi-dev-kit).

## Ground rules

- **Never** include real national IDs, iqama numbers, IBANs, phone
  numbers, or VAT numbers in issues, tests, or examples. Use clearly
  synthetic values only.
- Validators check format and checksum only. Do not add features that
  claim to prove an identifier exists or belongs to someone.
- Keep the library dependency-free and browser-compatible (no
  Node-only APIs in `src/index.js`).

## Development

```bash
npm test   # node --test, nothing to install
```

Add tests for every change in `test/`, update `src/index.d.ts` and
the README API table when the API changes, and note user-facing
changes in `CHANGELOG.md`.
