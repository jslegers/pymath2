# @pymath/polars

Polars-inspired lazy query and expression API.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/polars
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 24 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { lazy, col } from '@pymath/polars';

const out = lazy([{ x: 1 }, { x: 4 }]).filter(col('x').gt(2)).collect();
assert.equal(out.length, 1);
```

## Import paths

`@pymath/polars`, `@pymath/polars/polars`

## Dependencies

- Uses: `@pymath/pandas`.
- Used by: `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [polars](docs/guides/polars.md), carried over from pymath 1.x.
- [POLARS-API](docs/guides/POLARS-API.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)

## Arquero-inspired immutable tables

The `@pymath/polars/arquero` entry point provides an immutable, chainable table API
for common analytical transformations:

```js
import { table, op, desc } from '@pymath/polars/arquero';
const result = table([
  { region: 'north', sales: 12 },
  { region: 'north', sales: 18 },
  { region: 'south', sales: 9 }
])
  .filter(d => d.sales >= 10)
  .derive({ doubled: d => d.sales * 2 })
  .groupby('region')
  .rollup({ total: rows => op.sum(rows.map(d => d.sales)) })
  .orderby(desc('total'))
  .objects();
```

Available verbs include `filter`, `derive`, `select`, `rename`, `orderby`,
`groupby().rollup()`, `count`, `distinct`, `sample`, `join`, `cross`, `semijoin`,
`antijoin`, `pivot`, `fold`, and `unroll`. Results can be converted back to the
shared pandas-style `DataFrame` with `toDataFrame()`.
