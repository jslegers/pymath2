/**
 * pymath v34 — ptp, lexsort, iqr, DataFrame.info, polars null-safe round
 * Run: node examples/v34-inspect-and-sort.mjs
 */
import { ptp, count_nonzero, lexsort, asarray } from '@pymath/numpy/ndarray';
import { scipy } from '@pymath/scipy/scipy';
import { DataFrame } from '@pymath/pandas/dataframe';
import { lazy, fromRecords, col } from '@pymath/polars/polars';

const samples = [3, 1, 4, 1, 5, 9, 2, 6];
console.log('ptp', ptp(samples), 'nnz', count_nonzero(samples));
console.log('iqr', scipy.stats.iqr(samples), 'sem', scipy.stats.sem(samples));

const names = ['ann', 'bob', 'ann', 'bob'];
const scores = [90, 70, 85, 95];
const order = lexsort([names, scores]).toArray();
console.log('lexsort by score then name indices', order);
console.log('sorted rows', order.map((i) => ({ name: names[i], score: scores[i] })));

const df = new DataFrame({
  sensor: ['A', 'B', 'A', 'B'],
  value: [1.2345, null, 2.5, 0],
});
console.log('\n' + df.info());
console.log('memory_usage', df.memory_usage());

const cleaned = lazy(fromRecords(df.toRecords()))
  .withColumns(
    col('value').round(2).alias('value_r'),
    col('value').isNull().alias('missing')
  )
  .filter(col('missing').eq(false))
  .collect();
console.log('cleaned', cleaned.toRecords());
