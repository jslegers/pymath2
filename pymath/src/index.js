/** Main browser/universal entry point re-exporting scalar math, science modules, storage, and worker pool. */
import { loadWasm, hypotBatch, polynomialBatch, matmulBatch } from "@pymath/accel/wasm";
import scalar from "@pymath/math/scalar";
export { Matrix } from "@pymath/numpy/matrix";
export { DataFrame, Series, readCSV, concat as concatDataFrames, merge as mergeDataFrames, mergeAsOf, MultiIndex, pandas } from "@pymath/pandas/dataframe";
export { registerAccelerationBackend, clearAccelerationBackends, getAccelerationInfo } from '@pymath/kernels/performance';
export * as serialization from '@pymath/io/serialization';
export { toArrowIPC, fromArrowIPC, toArrowIPCChunks, fromArrowIPCChunks, toArrowRecordBatches, fromArrowRecordBatches } from '@pymath/io/arrow';
export { registerParquetAdapter, clearParquetAdapter, readParquetBatches, writeParquetBatches, createParquetJsAdapter } from '@pymath/io/parquet';
export { distributedMerge, runWithRecovery } from '@pymath/distributed/distributed';
export { NDArray, array, asarray, zeros, ones, full, arange, linspace, eye, add, subtract, multiply, divide, power, maximum, minimum, exp as arrayExp, log as arrayLog, sqrt as arraySqrt, sin as arraySin, cos as arrayCos, tan as arrayTan, abs as arrayAbs, floor as arrayFloor, ceil as arrayCeil, round as arrayRound, negative, sum, mean, std, min, max, dot, matmul, numpy, var_, prod, cumsum, diff, clip, where, zerosLike, onesLike, isfinite, isnan, all, any, argmax, argmin, quantile, percentile, concatenate, stack, vstack, hstack, diag, trace, einsum, random, default_rng, Random, encodeNPY, decodeNPY } from "@pymath/numpy/ndarray";
export { default as np } from "@pymath/numpy/ndarray";
export { Complex } from "@pymath/math/complex";
export { integrate, trapezoid } from "@pymath/math/integration";
export { linear, linearTable, cubicHermite } from "@pymath/math/interpolation";
export * as statistics from "@pymath/math/statistics";
export { fft, ifft, rfft, irfft, fftfreq, fft2, periodogram } from "@pymath/numpy/fft";

export { MaskedArray, maskedArray, take, put, linalg } from '@pymath/numpy/advanced';
export { memoryPool, registerWasmKernels, runKernel, parallelMap, distributedMap, blockedGemm, LazyArray } from '@pymath/kernels/performance';
export { distributedGroupBy } from '@pymath/distributed/groupby';
export { selectBackend, chooseExecutionBackend } from "@pymath/kernels/adaptive";
export { WorkerPool } from "@pymath/runtime/worker-pool";

export const e = Math.E;
export const pi = Math.PI;
export const tau = 2 * Math.PI;
export const inf = Infinity;
export const nan = NaN;

const api = {
  ...scalar,
  backend: Object.freeze({ loadWasm, hypotBatch, polynomialBatch, matmulBatch })
};

export default Object.freeze(api);

export { SharedStorage, createSharedColumnView, normalizeDtype, promoteDtypes, DTYPES, DTYPE_BYTES, serializeSharedStorageForTransfer, hydrateSharedStorageFromTransfer, serializeColumnViewForTransfer, hydrateColumnViewFromTransfer } from "@pymath/storage/storage";
export { apiParity, io, seriesToNDArray, dataframeToNDArray, ndarrayToDataFrame } from "@pymath/interop/compat";
export { sharedStorageToNDArray, dataFrameFromSharedColumns, summarizeSharedColumn, dataFrameToSharedColumns } from "@pymath/interop/table-ops";
export * as files from "@pymath/io/files";
export { sort, argsort, unique, convolve, moving_average, squeeze, expandDims, flatten, ravel, repeat, tile, flip, roll, nonzero, countNonzero, cumprod, median, isclose, allclose, arrayEqual, outer, inner, cross, nanquantile, nanmedian, meshgrid, histogram, bincount, gradient, logspace, geomspace, trapz, nanpercentile, atleast_1d, atleast_2d, broadcast_to, searchsorted, digitize, argwhere, full_like, zeros_like, ones_like, polyfit, polyval, cov, nan_to_num, isin, in1d, union1d, intersect1d, setdiff1d, setxor1d, nanargmax, nanargmin, vectorize, corrcoef, average, ptp, count_nonzero, lexsort } from "@pymath/numpy/ndarray";


export { webgpuMatmul, webgpuGemm, webgpuFFT, webgpuFFTOptimized, createGPUResidentBuffer, createWebGPUDevice } from '@pymath/accel/webgpu';
export { readCSVChunks, writeCSVChunks } from '@pymath/pandas/out-of-core';
export { Categorical } from '@pymath/pandas/dataframe';
export { scanParquetBatches } from '@pymath/io/parquet';
export { profileWorkload, multiDeviceMap, distributedShuffle, executeDistributedPartitions, runCheckpointedTasks, createMemoryCheckpointStore, createFileCheckpointStore } from '@pymath/distributed/production';
export { webgpuFactorize, tuneWebGPUGemm } from '@pymath/accel/webgpu';

export { createHttpPartitionTransport, createPartitionWorkerHandler, planAdaptivePartitions, executeAdaptivePartitions, createClusterRegistry, createClusterRegistryHandler, createHttpServiceDiscovery, executeFaultTolerantPartitions } from '@pymath/distributed/distributed-runtime';
export { captureMemorySnapshot, compareMemorySnapshots, profileMemory, writeHeapSnapshot, analyzeHeapSnapshot, detectMemoryLeak } from '@pymath/runtime/memory-profiler';

export { blockedLU, blockedQR, blockedCholesky } from '@pymath/numpy/blocked-factorization';
export { createQuorumClusterRegistry } from '@pymath/distributed/distributed-runtime';

export { createRaftNode } from '@pymath/distributed/raft-cluster';

// v21: Polars-inspired lazy query API and SciPy-inspired numerical modules.
export { Expr, LazyFrame, col, lit, when, lazy, fromRecords, readCsv, polars } from '@pymath/polars/polars';
export {
  stats as scipyStats,
  linalg as scipyLinalg,
  integrate as scipyIntegrate,
  optimize as scipyOptimize,
  interpolate as scipyInterpolate,
  special as scipySpecial,
  signal as scipySignal,
  spatial as scipySpatial,
  scipy
} from '@pymath/scipy/scipy';



export { get_dummies, cut, qcut, crosstab, from_records, from_dict } from "@pymath/pandas/dataframe";

export {
  accel,
  acceleratedMatmul,
  acceleratedDot,
  acceleratedSum,
  acceleratedHypot,
  probeAccelerators,
  matmulCpu,
  isWebGPUAvailable,
  clearWebGPUCache,
} from "@pymath/accel/accel";
export * as wasm from "@pymath/accel/wasm";

export {
  popcount, clz, ctz, nextPow2, isPow2,
  clamp, signum, fastRange32, fastRange,
  fastInvSqrt, fastSqrt, approxExp, approxLog, approxSigmoid,
  splitmix64, xorshift32, pcg32, float01, normal01,
  fxhash32, fxhashStr, wyhash32,
  RingBuffer, toSoA, fromSoA, createArrayPool,
  numericTricks,
} from "@pymath/math/numeric-tricks";

export { DeviceArray, device_put, device_get, devices, grad, vmap, jax, cupy, asarray_device, zeros_device, ones_device, deviceMatmul } from "@pymath/accel/device-array";
export { DataArray, xarray } from "@pymath/xarray/xarray";
export { ZarrArray, MemoryStore, zarr, create as zarrCreate, open_array as zarrOpen } from "@pymath/zarr/zarr";
export { dask, delayed, from_array as daskFromArray } from "@pymath/dask/dask";
export { sympy, Rational, Expr as SymbolicExpr, symbols, simplify, verifyFloat } from "@pymath/sympy/sympy";

export { jit, trace as jitTrace, registerXLABackend, clearXLABackends, xla } from "@pymath/accel/jit";
export { cuda, registerCudaBackend, clearCudaBackend, isCudaAvailable, getCudaInfo, cudaMatmul } from "@pymath/accel/cuda";
export { codecs, registerCodec, encodePipeline, decodePipeline, ZlibCodec, DeltaFilter } from "@pymath/zarr/zarr-codecs";
export { DistributedScheduler, distributed as daskDistributed } from "@pymath/dask/dask-distributed";
export {
  diff as symbolicDiff,
  integrate as symbolicIntegrate,
  solve as symbolicSolve,
  Poly as SymbolicPoly,
} from "@pymath/sympy/sympy";

// v44 computational geometry expansion
export * as geometry from '@pymath/geometry';

export { GeoDataFrame, GeoSeries, SpatialIndex, pointsFromXY } from '@pymath/geometry/geodataframe';
export { Table, table, op, asc, desc, arquero } from '@pymath/polars/arquero';
