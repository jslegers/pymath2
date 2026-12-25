/**
 * Stable legacy plotting compatibility surface for the umbrella `pymath`
 * package. Keep this list explicit: new exports added to @pymath/vision
 * must not silently become part of `pymath/pyplot` or `pymath/plt`.
 *
 * New plotting APIs belong to the versioned @pymath/vision entry point first.
 * Promote them here only as an intentional compatibility API change.
 */
export {
  clf,
  close,
  figure,
  grid,
  hist,
  imshow,
  legend,
  plot,
  scatter,
  savefig,
  show,
  style,
  title,
  xlabel,
  xlim,
  ylabel,
  ylim,
  plt,
  default,
} from '@pymath/vision/pyplot';
