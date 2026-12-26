# Contributing to @pymath/distributed

1. Keep Node.js 24 and 26 support, and keep browser code free of static `node:` imports.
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
