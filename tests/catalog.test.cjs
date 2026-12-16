const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const goals = require('../assets/data.json');

test('six goals have usable parameters and local icons', () => {
  assert.equal(goals.length, 6);
  for (const goal of goals) {
    assert.ok(goal.name && goal.target > 0 && goal.target <= 10_000_000);
    assert.ok(goal.saved >= 0 && goal.saved <= goal.target && goal.monthly > 0);
    assert.ok(fs.existsSync(goal.icon));
  }
});

test('all five pages link to each other and declare the current page', () => {
  const pages = ['index.html', 'simulator.html', 'goals.html', 'guide.html', 'contact.html'];
  for (const page of pages) {
    const content = fs.readFileSync(page, 'utf8');
    assert.equal((content.match(/<h1\b/g) || []).length, 1);
    assert.ok(content.includes(`href="${page}" aria-current="page"`));
    for (const route of pages) assert.ok(content.includes(`href="${route}"`));
  }
});
