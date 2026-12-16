// Run: node --test readme/generate.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageGroups, streaks } from './generate.mjs';

const repo = (name, langs) => ({ name, languages: { edges: Object.entries(langs).map(([n, size]) => ({ size, node: { name: n } })) } });

test('language squares always add up to 100 and skip the profile repo', () => {
  const groups = languageGroups([
    repo('a', { Kotlin: 333, Java: 333, Python: 333 }),
    repo('b', { C: 1, Go: 1, Rust: 1 }),
    repo('Ariyan-Ebrahimi', { JavaScript: 1e9 }),
  ]);
  assert.equal(groups.reduce((a, g) => a + g.squares, 0), 100);
  assert.deepEqual(groups.map((g) => g.name), ['Kotlin', 'Java', 'Python', 'C', 'Other']);
});

test('streaks: longest run, and current streak survives a quiet today', () => {
  const days = [1, 1, 0, 1, 1, 1, 0, 2, 3, 0].map((c, i) => ({ date: `d${i}`, contributionCount: c }));
  const s = streaks(days);
  assert.deepEqual(s.longest, ['d3', 'd4', 'd5']);
  assert.equal(s.current, 2);
  assert.equal(streaks([]).current, 0);
});
