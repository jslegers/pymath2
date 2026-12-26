/** SQL behaviour of the internalized Squirreling engine, checked against hand-computed results. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { querySquirreling } from '../../src/squirreling.js';

const tables = {
  emp: [
    { id: 1, name: 'Ann', dept: 'eng', salary: 120, hired: '2020-03-15' },
    { id: 2, name: 'Bob', dept: 'eng', salary: 100, hired: '2021-07-01' },
    { id: 3, name: 'Cat', dept: 'ops', salary: 90, hired: '2019-11-30' },
    { id: 4, name: 'Dan', dept: null, salary: null, hired: '2022-01-10' },
  ],
  dept: [{ code: 'eng', title: 'Engineering' }, { code: 'ops', title: 'Operations' }, { code: 'hr', title: 'People' }],
};

/** Run SQL and return each row as an array of values. */
const q = async (query) => (await querySquirreling({ tables, query })).map((row) => Object.values(row));
const one = async (expr) => (await q(`SELECT ${expr}`))[0][0];

test('filtering, ordering, limits and DISTINCT', async () => {
  assert.deepEqual(await q("SELECT name FROM emp WHERE salary > 95 AND dept = 'eng' ORDER BY salary"), [['Bob'], ['Ann']]);
  assert.deepEqual(await q('SELECT id FROM emp WHERE dept IS NULL OR id IN (1) ORDER BY id DESC'), [[4], [1]]);
  assert.deepEqual(await q('SELECT id FROM emp WHERE salary BETWEEN 90 AND 100 ORDER BY id'), [[2], [3]]);
  assert.deepEqual(await q("SELECT name FROM emp WHERE name LIKE 'A%' OR NOT id < 4 ORDER BY 1"), [['Ann'], ['Dan']]);
  assert.deepEqual(await q('SELECT id FROM emp ORDER BY id LIMIT 2 OFFSET 1'), [[2], [3]]);
  assert.deepEqual(await q('SELECT DISTINCT dept FROM emp WHERE dept IS NOT NULL ORDER BY dept'), [['eng'], ['ops']]);
});

test('aggregates, grouping and HAVING', async () => {
  assert.deepEqual(await q('SELECT COUNT(*), COUNT(salary), SUM(salary), MIN(salary), MAX(salary) FROM emp'), [[4, 3, 310, 90, 120]]);
  assert.deepEqual(await q('SELECT dept, COUNT(*), AVG(salary) FROM emp WHERE dept IS NOT NULL GROUP BY dept ORDER BY dept'),
    [['eng', 2, 110], ['ops', 1, 90]]);
  assert.deepEqual(await q('SELECT dept FROM emp GROUP BY dept HAVING SUM(salary) > 100'), [['eng']]);
  assert.deepEqual(await q('SELECT COUNT(DISTINCT dept), MEDIAN(salary) FROM emp'), [[2, 100]]);
  assert.deepEqual(await q('SELECT SUM(salary) FILTER (WHERE id > 1) FROM emp'), [[190]]);
});

test('joins', async () => {
  assert.deepEqual(await q('SELECT e.name, d.title FROM emp e JOIN dept d ON e.dept = d.code ORDER BY e.id'),
    [['Ann', 'Engineering'], ['Bob', 'Engineering'], ['Cat', 'Operations']]);
  assert.deepEqual(await q('SELECT e.name, d.title FROM emp e LEFT JOIN dept d ON e.dept = d.code WHERE e.id > 2 ORDER BY e.id'),
    [['Cat', 'Operations'], ['Dan', null]]);
  assert.deepEqual(await q('SELECT d.code FROM emp e RIGHT JOIN dept d ON e.dept = d.code WHERE e.id IS NULL'), [['hr']]);
  assert.equal((await q('SELECT * FROM emp e FULL JOIN dept d ON e.dept = d.code')).length, 5);
  await assert.rejects(q('SELECT * FROM emp CROSS JOIN dept'), /CROSS JOIN is currently supported only/);
});

test('subqueries, CTEs, set operations and window functions', async () => {
  assert.deepEqual(await q('SELECT name FROM emp WHERE salary = (SELECT MAX(salary) FROM emp)'), [['Ann']]);
  assert.deepEqual(await q('SELECT title FROM dept WHERE code IN (SELECT dept FROM emp) ORDER BY title'), [['Engineering'], ['Operations']]);
  assert.deepEqual(await q('SELECT code FROM dept d WHERE NOT EXISTS (SELECT 1 FROM emp e WHERE e.dept = d.code)'), [['hr']]);
  assert.deepEqual(await q('WITH rich AS (SELECT * FROM emp WHERE salary >= 100) SELECT COUNT(*) FROM rich'), [[2]]);
  assert.deepEqual(await q('SELECT dept FROM emp WHERE id < 3 UNION SELECT code FROM dept ORDER BY 1'), [['eng'], ['hr'], ['ops']]);
  assert.deepEqual(await q('SELECT code FROM dept INTERSECT SELECT dept FROM emp ORDER BY 1'), [['eng'], ['ops']]);
  assert.deepEqual(await q('SELECT code FROM dept EXCEPT SELECT dept FROM emp'), [['hr']]);
  assert.deepEqual(await q('SELECT id, ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary) FROM emp WHERE id < 4 ORDER BY id'),
    [[1, 2], [2, 1], [3, 1]]);
});

test('scalar string, math, conditional and date functions', async () => {
  const cases = [
    ["UPPER('ab')", 'AB'], ["LOWER('AB')", 'ab'], ["LENGTH('abc')", 3], ["TRIM('  a ')", 'a'],
    ["SUBSTRING('hello', 2, 3)", 'ell'], ["REPLACE('aaa', 'a', 'b')", 'bbb'], ["CONCAT('a', 'b')", 'ab'],
    ["'a' || 'b'", 'ab'], ["LEFT('abc', 2)", 'ab'], ["RIGHT('abc', 2)", 'bc'],
    ["REGEXP_REPLACE('a1b2', '[0-9]', '')", 'ab'], ["REGEXP_SUBSTR('ab12', '[0-9]+')", '12'],
    ['ABS(-3)', 3], ['ROUND(2.345, 2)', 2.35], ['FLOOR(2.7)', 2], ['CEIL(2.1)', 3], ['SQRT(16)', 4],
    ['POWER(2, 10)', 1024], ['MOD(7, 3)', 1], ['7 % 4', 3], ['10 / 4', 2.5], ['-(2 + 3) * 2', -10],
    ['COALESCE(NULL, 5)', 5], ['NULLIF(1, 1)', null], ["CASE WHEN 1 > 2 THEN 'x' ELSE 'y' END", 'y'],
    ["CASE 2 WHEN 2 THEN 'two' END", 'two'], ["CAST('42' AS INTEGER)", 42], ['CAST(7 AS STRING)', '7'],
  ];
  for (const [expr, expected] of cases) assert.equal(await one(expr), expected, expr);
  assert.deepEqual(await q('SELECT EXTRACT(YEAR FROM CAST(hired AS DATE)) FROM emp WHERE id = 1'), [[2020]]);
});

test('invalid queries are rejected with an error', async () => {
  for (const query of [
    'SELEC 1', 'SELECT * FROM missing', 'SELECT nope FROM emp', 'SELECT NOSUCH(1)',
    'SELECT UPPER()', 'SELECT SUM(COUNT(*)) FROM emp', "SELECT 'unterminated", 'SELECT * FROM emp WHERE SUM(salary) > 1',
  ]) {
    await assert.rejects(q(query), Error, query);
  }
});
