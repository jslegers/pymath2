/** Spatial overlay and topology engine on shared columnar storage. */
export { orient } from './predicates.js';
export { PackedRTree } from './rtree.js';
export { overlayPolygons, defaultGridSize } from './overlay.js';
export { GeometryColumn, GEOMETRY_TYPES } from './column.js';
export { locatePoint, relatePredicate } from './relate.js';
export { spatialJoin, overlayLayers, dissolveLayer, unionAll, rowIndices } from './table.js';
