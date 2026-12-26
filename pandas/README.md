# @pymath/pandas

pandas-inspired Series and DataFrame, plus chunked CSV.

Part of the pymath family. It is an independent JavaScript implementation: names follow the Python library where that helps, but it is a subset and not a drop-in replacement.

## Install

```sh
npm install @pymath/pandas
```

This works once the package is published. Before that, npm reports that it is not in the registry: use the workspace or local tarballs described in the repository documentation.

Requires Node.js 20 or newer, or a modern browser with ES modules. Browsers need a bundler or an import map to resolve package names.

## Quick start

This example runs as part of the test suite.

```js
import assert from 'node:assert/strict';
import { DataFrame } from '@pymath/pandas';

const sales = new DataFrame([{ region: 'north', revenue: 120 }, { region: 'south', revenue: 90 }]);
assert.equal(sales.get('revenue').sum(), 210);
assert.deepEqual(sales.sortValues('revenue').get('region').toArray(), ['south', 'north']);
```

## Import paths

`@pymath/pandas`, `@pymath/pandas/dataframe`, `@pymath/pandas/out-of-core`

## Dependencies

- Uses: no other packages.
- Used by: `@pymath/polars`, `@pymath/io`, `@pymath/distributed`, `@pymath/interop`, `pymath`.

## Documentation

- [API reference](docs/API.md), generated from the exports.
- [pandas](docs/guides/pandas.md), carried over from pymath 1.x.
- [PANDAS-API](docs/guides/PANDAS-API.md), carried over from pymath 1.x.
- [Testing](docs/TESTING.md)
- [Contributing](CONTRIBUTING.md), [security](SECURITY.md), [changelog](CHANGELOG.md)
