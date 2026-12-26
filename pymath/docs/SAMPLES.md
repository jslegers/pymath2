# pymath samples

Umbrella package: one install re-exports the `@pymath/*` family.

## One import surface

```js
import * as pymath from 'pymath';
// or selective:
// import { numpy, pandas, scipy, io } from 'pymath';

const a = pymath.numpy.array([[1, 2], [3, 4]]);
const df = new pymath.pandas.DataFrame({
  a: [1, 3],
  b: [2, 4],
});
console.log(a.toArray(), df.shape);
```

## End-to-end: numpy → scipy → vision

```js
import * as pymath from 'pymath';

const x = pymath.numpy.linspace(0, 2 * Math.PI, 256);
const y = pymath.numpy.array(x.toArray().map(Math.sin));
// optional: scipy.signal smoothing when available
const { plt } = await import('@pymath/vision/pyplot');
plt.figure({ width: 480, height: 240 });
plt.plot(x.toArray(), y.toArray(), { label: 'sin' });
plt.legend();
plt.show();
```

## End-to-end: pandas → io → sqlite

```js
import * as pymath from 'pymath';

const df = new pymath.pandas.DataFrame({
  city: ['Antwerp', 'Ghent'],
  pop: [530000, 265000],
});
const json = pymath.io.encodeDataFrameJSON(df);
const back = pymath.io.decodeDataFrameJSON(json);

const db = await pymath.io.createSQLiteDatabase();
try {
  db.run('CREATE TABLE cities (name TEXT, pop INTEGER)');
  for (const name of back.get?.('city') ?? ['Antwerp', 'Ghent']) {
    db.run('INSERT INTO cities (name) VALUES (?)', [name]);
  }
  console.log(db.exec('SELECT * FROM cities'));
} finally {
  db.close();
}
```

## Geometry + io GeoPackage

```js
import * as pymath from 'pymath';

const fc = {
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    properties: { id: 1 },
    geometry: { type: 'Point', coordinates: [4.4, 51.2] },
  }],
};
const bytes = await pymath.geometry.writeVector(null, fc, { format: 'gpkg' });
const layers = await pymath.geometry.listVectorLayers(bytes);
console.log(layers);
```
