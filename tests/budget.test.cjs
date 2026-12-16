const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const root = join(__dirname, '..');
const html = readFileSync(join(root, 'simulator.html'), 'utf8');
const source = readFileSync(join(root, 'js/budget.js'), 'utf8');
const number = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 });
const hryvnias = (value) => `${number.format(value)} грн`;

function simulator() {
  const markup = html.match(/<section\b[^>]*\bid="simulator"[^>]*>[\s\S]*?<\/section>/)[0];
  const nodes = new Map();
  for (const [, id] of markup.matchAll(/\bid="([^"]+)"/g)) {
    assert.equal(nodes.has(id), false, `Duplicate id: ${id}`);
    const attributes = new Map();
    nodes.set(id, {
      textContent: '',
      value: '',
      validity: { valid: true },
      listeners: {},
      attributes,
      get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); },
      setAttribute(name, value) { attributes.set(name, value); },
      removeAttribute(name) { attributes.delete(name); },
      toggleAttribute(name, enabled) {
        if (enabled) attributes.set(name, '');
        else attributes.delete(name);
      },
      addEventListener(event, listener) { this.listeners[event] = listener; },
      focus() { this.focused = true; },
    });
  }
  const get = (id) => nodes.get(id);
  const form = get('budget-form');
  form.elements = Object.fromEntries(['income', 'expenses', 'months', 'saving-rate'].map((id) => [id, get(id)]));
  const inputs = [...markup.matchAll(/<input\b([^>]*)>/g)];
  function restoreDefaults() {
    for (const [, attributes] of inputs) {
      const id = attributes.match(/\bid="([^"]+)"/)[1];
      const input = get(id);
      input.value = attributes.match(/\bvalue="([^"]+)"/)?.[1] ?? '';
      input.checked = /\bchecked\b/.test(attributes);
      input.max = attributes.match(/\bmax="([^"]+)"/)?.[1] ?? '';
    }
  }
  restoreDefaults();
  const chart = get('budget-chart');
  chart.clientWidth = 640;
  chart.parentElement = {};
  let resize;
  runInNewContext(source, {
    document: { querySelector: () => ({ querySelector: (selector) => get(selector.slice(1)) }) },
    ResizeObserver: class {
      constructor(callback) { resize = callback; }
      observe() {}
    },
    setTimeout: (callback) => callback(),
  });
  return {
    get,
    edit(id, value) { get(id).value = String(value); form.listeners.input(); },
    goal(enabled) { get('budget-goal-enabled').checked = enabled; form.listeners.input(); },
    invest(enabled) { get('budget-invest-enabled').checked = enabled; form.listeners.input(); },
    inspect(month) {
      get('budget-chart-month').value = String(month);
      get('budget-chart-month').listeners.input();
    },
    apply() { get('budget-goal-apply').listeners.click(); },
    fit(width) { chart.clientWidth = width; resize(); },
    reset() { restoreDefaults(); form.listeners.reset(); },
  };
}

test('the planning tool loads on its dedicated page', () => {
  assert.match(html, /<script src="js\/budget\.js" defer>/);
  assert.doesNotMatch(html, /savings-planner|lab11\.js/);
  assert.match(html, /id="simulator"/);
  assert.match(html, /id="budget-form"/);
});

test('the example matches the original budget and projects savings with the starting balance', () => {
  const { get } = simulator();
  assert.equal(get('monthly-result').textContent, hryvnias(4500));
  assert.equal(get('base-result').textContent, hryvnias(66000));
  assert.equal(get('conservative-result').textContent, hryvnias(55200));
  assert.equal(get('optimistic-result').textContent, hryvnias(76800));
  assert.match(get('base-detail').textContent, /12 міс/);
  assert.match(get('conservative-detail').textContent, /15 міс.*поза горизонтом/);
  assert.match(get('optimistic-detail').textContent, /10 міс/);
  assert.equal(get('budget-chart-target').attributes.has('display'), false);
  assert.equal(get('point-base').attributes.has('display'), false);
  assert.equal(get('point-conservative').attributes.has('display'), true);
  const basePath = get('line-base').attributes.get('d');
  const targetPath = get('budget-chart-target').attributes.get('d');
  assert.equal(basePath.split(' ').at(-1), targetPath.split(' ')[1].split('H')[0]);
  assert.equal((basePath.match(/L/g) ?? []).length, 12);
});

test('the required rate updates the existing slider and recomputes the target', () => {
  const { edit, apply, get } = simulator();
  edit('budget-goal-target', 75000);
  assert.match(get('budget-goal-advice').textContent, /5.?250 грн.*30 %/);
  assert.equal(get('budget-goal-apply').hidden, false);
  apply();
  assert.equal(get('saving-rate').value, '30');
  assert.equal(get('saving-rate').focused, true);
  assert.equal(get('monthly-result').textContent, hryvnias(5400));
  assert.equal(get('base-result').textContent, hryvnias(76800));
  assert.equal(get('budget-goal-apply').hidden, true);
});

test('an unreachable deadline does not offer a rate outside the budget', () => {
  const { edit, get } = simulator();
  edit('months', 1);
  assert.match(get('budget-goal-advice').textContent, /54.?000 грн.*18.?000 грн/);
  assert.equal(get('budget-goal-apply').hidden, true);
  assert.equal(get('budget-x-1').attributes.has('display'), true);
});

test('the original savings-only projection remains available and reset restores the example', () => {
  const { goal, get, edit, reset } = simulator();
  goal(false);
  assert.equal(get('base-result').textContent, hryvnias(54000));
  assert.equal(get('conservative-result').textContent, hryvnias(43200));
  assert.equal(get('optimistic-result').textContent, hryvnias(64800));
  assert.equal(get('budget-chart-target').attributes.has('display'), true);
  assert.equal(get('budget-goal-fields').hidden, true);
  edit('months', 6);
  assert.equal(get('base-result').textContent, hryvnias(27000));
  reset();
  assert.equal(get('base-result').textContent, hryvnias(66000));
});

test('a deficit or a zero rate leaves starting savings intact and avoids dividing by zero', () => {
  const { edit, get } = simulator();
  edit('saving-rate', 0);
  assert.match(get('base-detail').textContent, /недосяжна/);
  assert.match(get('budget-goal-apply').textContent, /25 %/);
  edit('expenses', 80000);
  assert.equal(get('monthly-result').textContent, hryvnias(0));
  assert.equal(get('base-result').textContent, hryvnias(12000));
  assert.equal(get('budget-error').hidden, false);
  assert.equal(get('budget-goal-apply').hidden, true);
});

test('an already reached goal shows completion instead of a negative balance or deadline', () => {
  const { edit, get } = simulator();
  edit('budget-goal-saved', 70000);
  assert.equal(get('base-detail').textContent, 'Ціль уже досягнуто');
  assert.equal(get('budget-goal-advice').textContent, 'Ціль уже досягнуто.');
  assert.equal(get('point-base').attributes.has('display'), true);
});

test('an optimistic contribution never exceeds the available balance', () => {
  const { edit, get } = simulator();
  edit('saving-rate', 100);
  assert.equal(get('base-result').textContent, hryvnias(228000));
  assert.equal(get('optimistic-result').textContent, hryvnias(228000));
});

for (const [value, label] of [['', 'empty'], [0, 'zero'], [-5, 'negative'],
  [1.25, 'fractional'], [10000001, 'oversized'], ['abc', 'nonnumeric'], ['Infinity', 'nonfinite']]) {
  test(`a ${label} target leaves the supported budget projection visible`, () => {
    const { edit, get } = simulator();
    edit('budget-goal-target', value);
    assert.equal(get('budget-goal-target').attributes.get('aria-invalid'), 'true');
    assert.equal(get('budget-target-error').hidden, false);
    assert.equal(get('budget-goal-plan').hidden, true);
    assert.equal(get('base-result').textContent, hryvnias(54000));
  });
}

test('invalid income hides projections and chart paths until the field is corrected', () => {
  const { edit, get } = simulator();
  edit('income', 1);
  assert.equal(get('budget-income-error').hidden, false);
  assert.equal(get('monthly-result').textContent, '—');
  assert.equal(get('line-base').attributes.has('display'), true);
  edit('income', 40000);
  assert.equal(get('budget-income-error').hidden, true);
  assert.equal(get('line-base').attributes.has('display'), false);
});

test('the chart adjusts its coordinate system at narrow and wide widths', () => {
  const { fit, get } = simulator();
  for (const width of [206, 261, 366, 560, 700, 800]) {
    fit(width);
    const viewport = get('budget-chart').attributes.get('viewBox');
    const [, , chartWidth, chartHeight] = viewport.split(' ').map(Number);
    assert.equal(chartWidth, width);
    assert.ok(chartHeight >= 220 && chartHeight <= 340);
    if (width >= 700) assert.ok(chartHeight >= 330);
    assert.equal(get('budget-x-2').attributes.get('x'), width - 12);
    assert.doesNotMatch(get('line-base').attributes.get('d'), /NaN|Infinity/);
  }
});

test('the annual effective rate compounds to the stated return after twelve months', () => {
  const { edit, goal, invest, inspect, get } = simulator();
  edit('saving-rate', 0);
  goal(false);
  invest(true);
  assert.equal(get('base-result').textContent, hryvnias(12960));
  assert.match(get('budget-invest-result').textContent, /\+960 грн/);
  assert.equal(get('line-principal').attributes.has('display'), false);
  inspect(0);
  assert.match(get('budget-month-values').textContent, /Місяць 0.*12.?000 грн/);
  inspect(6);
  assert.match(get('budget-month-values').textContent, /Місяць 6/);
});

test('monthly deposits earn returns only after the month in which they are added', () => {
  const { edit, invest, get } = simulator();
  edit('budget-goal-saved', 0);
  edit('months', 1);
  invest(true);
  assert.equal(get('base-result').textContent, hryvnias(4500));
  edit('months', 2);
  const monthlyRate = 1.08 ** (1 / 12) - 1;
  const total = Math.round((4500 * (1 + monthlyRate) + 4500) * 100) / 100;
  assert.equal(get('base-result').textContent, hryvnias(total));
});

test('negative returns produce a falling balance and a negative investment result', () => {
  const { edit, invest, get } = simulator();
  edit('saving-rate', 0);
  edit('budget-invest-return', -25);
  invest(true);
  assert.equal(get('base-result').textContent, hryvnias(9000));
  assert.match(get('budget-invest-result').textContent, /-3.?000 грн/);
  assert.notEqual(get('line-base').attributes.get('d'), get('line-principal').attributes.get('d'));
});

test('the goal marker and result use the compounded monthly series', () => {
  const { edit, invest, get } = simulator();
  edit('budget-goal-target', 67000);
  invest(true);
  assert.match(get('base-detail').textContent, /Ціль за 12 міс/);
  assert.equal(get('point-base').attributes.has('display'), false);
  invest(false);
  assert.match(get('base-detail').textContent, /13 міс.*поза горизонтом/);
});

test('invalid investment input hides forecasts and recovery restores them', () => {
  const { edit, invest, get } = simulator();
  invest(true);
  for (const value of ['', -100, 100.1, 1.23]) {
    edit('budget-invest-return', value);
    assert.equal(get('budget-invest-error').hidden, false);
    assert.equal(get('line-base').attributes.has('display'), true);
    assert.equal(get('base-result').textContent, '—');
  }
  edit('budget-invest-return', 0);
  assert.equal(get('budget-invest-error').hidden, true);
  assert.equal(get('base-result').textContent, hryvnias(66000));
});
