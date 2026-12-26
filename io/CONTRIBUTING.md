# Contributing to @pymath/io

1. Keep Node.js 20 support, and keep browser code free of static `node:` imports.
2. Add tests for normal cases, edge cases and invalid input.
3. A new dependency must be declared in `package.json`; dependencies between pymath packages must stay acyclic.
4. After an intentional API change run `npm run api:update` and add a changelog entry.
5. Run `npm test && npm run check` before opening a pull request.

## Working before the packages are published

Clone the pymath repositories side by side, then in their parent directory:

```sh
echo '{"private":true,"workspaces":["*"]}' > package.json
npm install
```

## API reference

`docs/API.md` is generated from the package exports. Do not edit it by hand.

- Locally: `npm run docs`
- Every commit: the repository pre-commit hook runs `npm run docs` in each
  component that defines a `docs` script and stages the resulting `docs/API.md`
  files, so API docs stay in sync automatically.
- CI: the contract test fails if `docs/API.md` does not match the live exports; the message says to run `npm run docs`.

