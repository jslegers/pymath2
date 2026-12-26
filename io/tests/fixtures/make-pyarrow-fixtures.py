"""Regenerates the py-*.parquet fixtures (needs pyarrow; tests themselves do not).

Values are simple functions of the row index so tests can recompute them.
"""
import datetime as dt
import decimal
import pathlib

import pyarrow as pa
import pyarrow.parquet as pq

out = pathlib.Path(__file__).parent
ids = range(200)
epoch = dt.datetime(2024, 1, 1)
table = pa.table({
    'id': pa.array(ids, pa.int64()),
    'small': pa.array([None if i % 5 == 0 else i - 100 for i in ids], pa.int32()),
    'score': pa.array([i / 4 for i in ids], pa.float64()),
    'ratio': pa.array([i / 2 for i in ids], pa.float32()),
    'name': pa.array([f'row-{i:03d}' for i in ids]),
    'group': pa.array([['red', 'green', 'blue'][i % 3] for i in ids]),
    'flag': pa.array([i % 3 == 0 for i in ids]),
    'blob': pa.array([bytes([i, 255 - i]) for i in ids], pa.binary()),
    'fixed': pa.array([bytes([i, 1, 2, 3]) for i in ids], pa.binary(4)),
    'day': pa.array([dt.date(2024, 1, 1) + dt.timedelta(days=i) for i in ids], pa.date32()),
    'ms': pa.array([epoch + dt.timedelta(seconds=i) for i in ids], pa.timestamp('ms')),
    'us': pa.array([epoch + dt.timedelta(seconds=i) for i in ids], pa.timestamp('us')),
    'ns': pa.array([epoch + dt.timedelta(seconds=i) for i in ids], pa.timestamp('ns')),
    'price': pa.array([decimal.Decimal(i - 100) / 100 for i in ids], pa.decimal128(9, 2)),
    'money': pa.array([decimal.Decimal(i) / 100 for i in ids], pa.decimal128(16, 2)),
    'big': pa.array([decimal.Decimal(i - 100) / 10 for i in ids], pa.decimal128(30, 1)),
    'u32': pa.array([4294967295 - i for i in ids], pa.uint32()),
    'u64': pa.array([18446744073709551615 - i for i in ids], pa.uint64()),
    'half': pa.array([float(i) for i in ids], pa.float32()).cast(pa.float16()),
    'tags': pa.array([None if i % 7 == 0 else [f't{j}' for j in range(i % 3)] for i in ids], pa.list_(pa.string())),
    'point': pa.array([None if i % 11 == 0 else {'x': i, 'y': -i} for i in ids],
                      pa.struct([('x', pa.int32()), ('y', pa.int32())])),
    'attrs': pa.array([[('k', i)] for i in ids], pa.map_(pa.string(), pa.int32())),
})
common = dict(row_group_size=50, store_decimal_as_integer=True)

pq.write_table(table, out / 'py-plain-v1.parquet', compression='none', use_dictionary=False, **common)
pq.write_table(table, out / 'py-dict-v2.parquet', compression='snappy', data_page_version='2.0', **common)

flat = table.select(['id', 'small', 'score', 'ratio', 'name', 'flag'])
pq.write_table(flat, out / 'py-encoded.parquet', row_group_size=50, compression='snappy',
               use_dictionary=False, column_encoding={
                   'id': 'DELTA_BINARY_PACKED', 'small': 'DELTA_BINARY_PACKED',
                   'score': 'BYTE_STREAM_SPLIT', 'ratio': 'BYTE_STREAM_SPLIT',
                   'name': 'DELTA_BYTE_ARRAY', 'flag': 'RLE'})
pq.write_table(flat, out / 'py-indexed.parquet', row_group_size=100, compression='snappy',
               use_dictionary=False, write_page_index=True, data_page_size=64, write_batch_size=10,
               bloom_filter_options={'id': True, 'name': True, 'score': True})

# One file per codec (pyarrow writes LZ4 as LZ4_RAW; it cannot write the legacy Hadoop LZ4)
for codec in ['snappy', 'gzip', 'brotli', 'zstd', 'lz4']:
    pq.write_table(flat, out / f'py-codec-{codec}.parquet', row_group_size=100, compression=codec)

# The same text as a bare stream of each codec
text = ''.join(f'{i},row-{i:03d},the quick brown fox jumps over the lazy dog\n' for i in range(200)).encode()
for codec, suffix in [('snappy', 'snappy'), ('lz4_raw', 'lz4raw'), ('zstd', 'zst'), ('gzip', 'gz'), ('brotli', 'br')]:
    (out / f'py-text.{suffix}').write_bytes(pa.compress(text, codec=codec, asbytes=True))
