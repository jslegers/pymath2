# @pymath/distributed samples

Partitioned execution, cluster registry, checkpoints.

## Local cluster registry

```js
import { ClusterRegistry } from '@pymath/distributed';

const registry = new ClusterRegistry?.();
registry?.register?.({ id: 'worker-1', host: '127.0.0.1', port: 8786 });
console.log(registry?.list?.() ?? []);
```

## Partitioned merge with pandas frames

```js
import { DataFrame, merge } from '@pymath/pandas';

const left = new DataFrame({ key: [1, 2, 3], a: [10, 20, 30] });
const right = new DataFrame({ key: [2, 3, 4], b: [200, 300, 400] });
console.log(merge(left, right, { on: 'key', how: 'inner' }));
// Distributed merge shards the same logical plan across workers.
```
