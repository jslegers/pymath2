# Changelog

## 2.1.0

- **IO helpers** (`@pymath/vision/io`): `writePNG`, `writePNGSync`, `toObjectURL`,
  `downloadPNG`, `toNodeBuffer` — convenience wrappers around `fs.writeFile` and
  `URL.createObjectURL` for PNG buffers produced by the library.
- **pyplot enhancements**:
  - New plot types: `bar`, `stem`, `errorbar`.
  - Built-in 5×7 bitmap font for titles, axis labels, tick labels, and legends.
  - Stronger `asArray()` coercion for TypedArrays, `{ data }`, `{ values }`,
    `{ array }`, and `.toArray()` (covers @pymath/numpy, tensors, pandas-like).
  - Tick marks + numeric labels on both axes.
  - Legend box with colour swatches.
  - `savefig` in the browser triggers a download via the new IO helpers.
- Ample samples: `examples/pyplot-samples.mjs` and `docs/SAMPLES.md`.
- Package export path `./io` added; version bumped to 2.1.0.

## Unreleased (historical)

- Matplotlib-compatible `pyplot` API (`plot`, `scatter`, `hist`, `imshow`,
  `savefig`, `show`) rendering to PNG/Canvas.

## 2.0.0

- Initial package: procedural noise, gradient/checker/plasma generators,
  pure-JS PNG encoder, Canvas helpers for frontend.
