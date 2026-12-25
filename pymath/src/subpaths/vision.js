/**
 * Stable legacy vision compatibility surface for the umbrella `pymath`
 * package. This intentionally does not use `export *`: additions to
 * @pymath/vision must be promoted here explicitly so a component release
 * cannot silently expand the umbrella package's public API.
 */
export {
  checkerboard,
  clf,
  close,
  createCanvas,
  encodeFloatRGB,
  encodePNG,
  fbm2D,
  figure,
  gradient,
  grid,
  hist,
  imshow,
  isCanvasAvailable,
  legend,
  mulberry32,
  noiseField,
  plasma,
  plot,
  plt,
  proceduralSample,
  putRGBA,
  render,
  savefig,
  scatter,
  show,
  style,
  title,
  toPNG,
  toRGBA,
  valueNoise2D,
  xlabel,
  xlim,
  ylabel,
  ylim,
} from '@pymath/vision';
