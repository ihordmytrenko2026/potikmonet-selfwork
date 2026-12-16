(() => {
  const section = document.querySelector('#simulator');
  if (!section) return;

  const get = (id) => section.querySelector('#' + id);
  const form = get('budget-form');
  const chart = get('budget-chart');
  const { income, expenses, months } = form.elements;
  const rate = form.elements['saving-rate'];
  const goalEnabled = get('budget-goal-enabled');
  const goalFields = get('budget-goal-fields');
  const goalTarget = get('budget-goal-target');
  const goalSaved = get('budget-goal-saved');
  const goalPlan = get('budget-goal-plan');
  const goalAdvice = get('budget-goal-advice');
  const applyRate = get('budget-goal-apply');
  const investEnabled = get('budget-invest-enabled');
  const annualReturn = get('budget-invest-return');
  const chartMonth = get('budget-chart-month');
  const number = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat('uk-UA', { notation: 'compact', maximumFractionDigits: 1 });
  const money = (cents) => `${number.format(cents / 100)} грн`;
  const scenarios = [
    { id: 'base', name: 'базовий', percent: 100 },
    { id: 'conservative', name: 'консервативний', percent: 80 },
    { id: 'optimistic', name: 'оптимістичний', percent: 120 },
  ];
  let view;
  let suggestedRate = null;

  function readMoney(input, errorId, min, max, step) {
    const amount = input.valueAsNumber;
    const valid = input.value.trim() !== '' && input.validity.valid
      && Number.isFinite(amount) && amount >= min && amount <= max && amount % step === 0;
    input.setAttribute('aria-invalid', String(!valid));
    const error = get(errorId);
    error.hidden = valid;
    error.textContent = valid ? '' : `Введи суму від ${number.format(min)} до ${number.format(max)} грн`
      + (step > 1 ? ` із кроком ${step} грн.` : ' цілими гривнями.');
    return valid ? amount * 100 : null;
  }

  function readAnnualReturn() {
    get('budget-invest-fields').hidden = !investEnabled.checked;
    if (!investEnabled.checked) return 0;
    const amount = annualReturn.valueAsNumber;
    const valid = annualReturn.validity.valid && Number.isFinite(amount)
      && amount >= -99 && amount <= 100 && Math.abs(amount * 10 - Math.round(amount * 10)) < 1e-8;
    annualReturn.setAttribute('aria-invalid', String(!valid));
    const error = get('budget-invest-error');
    error.hidden = valid;
    error.textContent = valid ? '' : 'Введи ставку від −99 до 100 % із точністю до десятих.';
    return valid ? amount / 100 : null;
  }

  function project(start, deposit, horizon, monthlyRate) {
    const balances = [start];
    for (let month = 1; month <= horizon; month += 1) {
      balances.push(balances[month - 1] * (1 + monthlyRate) + deposit);
    }
    return balances;
  }

  const reaches = (balance, target) => balance >= target - 1e-5;

  function describeDeadline(goal, deposit, monthlyRate, horizon, balances) {
    if (goal.saved >= goal.target) return 'Ціль уже досягнуто';
    if (monthlyRate !== 0) {
      const deadline = balances.findIndex((balance) => reaches(balance, goal.target));
      return deadline < 0 ? 'Ціль поза горизонтом' : `Ціль за ${deadline} міс.`;
    }
    if (deposit === 0) return 'За цього темпу ціль недосяжна';
    const deadline = Math.ceil((goal.target - goal.saved) / deposit);
    return `Ціль за ${number.format(deadline)} міс.` + (deadline > horizon ? ' · поза горизонтом' : '');
  }

  function renderAdvice(goal, free, horizon, share, projected, monthlyRate) {
    suggestedRate = null;
    goalPlan.hidden = !goal;
    applyRate.hidden = true;
    if (!goal) {
      goalAdvice.textContent = '';
      return;
    }

    const growth = project(goal.saved, 0, horizon, monthlyRate)[horizon];
    const contributionFactor = project(0, 1, horizon, monthlyRate)[horizon];
    const required = Math.max(0, Math.ceil((goal.target - growth) / contributionFactor - 1e-7));
    get('budget-goal-summary').textContent =
      `Накопичено ${money(goal.saved)} із ${money(goal.target)}. За ${horizon} міс. у базовому сценарії — ${money(projected)}.`;
    if (goal.saved >= goal.target && required === 0) {
      goalAdvice.textContent = 'Ціль уже досягнуто.';
    } else if (required > free) {
      goalAdvice.textContent = `Потрібно ${money(required)}/міс., а вільний залишок — ${money(free)}/міс. Збільш строк або скоригуй бюджет.`;
    } else {
      const requiredRate = required ? Math.ceil(required * 100 / free) : 0;
      goalAdvice.textContent = required
        ? `Щоб вкластися в строк, відкладай щонайменше ${money(required)}/міс. (${requiredRate} % вільного залишку за кроком повзунка).`
        : 'За заданої ставки прогноз досягає цілі без додаткових внесків.';
      if (requiredRate > share) {
        suggestedRate = requiredRate;
        applyRate.textContent = `Встановити ${requiredRate} %`;
        applyRate.hidden = false;
      }
    }
  }

  function setSvgHidden(element, hidden) {
    if (hidden) element.setAttribute('display', 'none');
    else element.removeAttribute('display');
  }

  function drawChart() {
    if (!view) return;
    const { horizon, goal, series, valid, investing, principal } = view;
    const width = Math.max(200, Math.round(chart.clientWidth || 640));
    const height = Math.max(220, Math.min(340, Math.round(width * 0.48)));
    const right = width - 12;
    const top = 16;
    const bottom = height - 28;
    const max = Math.max(goal?.target ?? 0, ...series.flatMap(({ balances }) => balances),
      investing ? principal[horizon] : 0);
    const labels = [0, 0.5, 1].map((fraction, index) => {
      const label = get(`budget-y-${index}`);
      label.textContent = compact.format(max * fraction / 100);
      return label;
    });
    const left = Math.ceil(Math.max(...labels.map(label => (label.getComputedTextLength?.() || label.textContent.length * 8)))) + 16;
    const y = (cents) => bottom - cents / (max || 1) * (bottom - top);
    const x = (month) => left + month / horizon * (right - left);
    chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
    get('budget-chart-grid').setAttribute('d', [bottom, (bottom + top) / 2, top]
      .map((position) => `M${left} ${position}H${right}`).join(''));

    for (const [id, fraction] of [['0', 0], ['1', 0.5], ['2', 1]]) {
      const tick = get(`budget-y-${id}`);
      setSvgHidden(tick, max === 0 && fraction !== 0);
      tick.setAttribute('x', left - 7);
      tick.setAttribute('y', y(max * fraction) + 4);
    }
    const middleMonth = Math.floor(horizon / 2);
    for (const [id, month] of [['0', 0], ['1', middleMonth], ['2', horizon]]) {
      const tick = get(`budget-x-${id}`);
      setSvgHidden(tick, id === '1' && middleMonth === 0);
      tick.setAttribute('x', x(month));
      tick.setAttribute('y', height - 5);
      tick.textContent = `${month} міс.`;
    }

    const targetLine = get('budget-chart-target');
    setSvgHidden(targetLine, !goal);
    if (goal) targetLine.setAttribute('d', `M${left} ${y(goal.target)}H${right}`);
    const path = (balances) => balances.map((balance, month) =>
      `${month === 0 ? 'M' : 'L'}${x(month)} ${y(balance)}`).join('');
    const principalLine = get('line-principal');
    setSvgHidden(principalLine, !valid || !investing);
    if (valid && investing) principalLine.setAttribute('d', path(principal));
    for (const { id, balances } of series) {
      const line = get(`line-${id}`);
      setSvgHidden(line, !valid);
      line.setAttribute('d', path(balances));
      const point = get(`point-${id}`);
      const crossing = goal ? balances.findIndex((balance) => reaches(balance, goal.target)) : -1;
      const showPoint = crossing > 0;
      setSvgHidden(point, !showPoint);
      if (showPoint) {
        point.setAttribute('cx', x(crossing));
        point.setAttribute('cy', y(balances[crossing]));
      }
    }
    const cursor = get('budget-chart-cursor');
    setSvgHidden(cursor, !valid);
    if (valid) {
      const selected = Math.min(horizon, Number(chartMonth.value));
      cursor.setAttribute('d', `M${x(selected)} ${top}V${bottom}`);
      get('budget-month-values').textContent = `Місяць ${selected}. `
        + series.map(({ name, balances }) => `${name} — ${money(balances[selected])}`).join(' · ')
        + (investing ? ` · без дохідності — ${money(principal[selected])}` : '');
    }
  }

  function updateBudget() {
    const period = Number(months.value);
    const share = Number(rate.value);
    const monthlyIncome = readMoney(income, 'budget-income-error', 0, 10000000, 100);
    const fixed = readMoney(expenses, 'budget-expenses-error', 0, 10000000, 100);
    const budgetValid = monthlyIncome !== null && fixed !== null;
    const annual = readAnnualReturn();
    const investing = investEnabled.checked && annual !== null;
    const monthlyRate = Math.expm1(Math.log1p(annual ?? 0) / 12);
    const showStart = goalEnabled.checked || investEnabled.checked;
    get('budget-start-fields').hidden = !showStart;
    const saved = showStart ? readMoney(goalSaved, 'budget-saved-error', 0, 10000000, 1) : 0;
    const valid = budgetValid && annual !== null && (!investEnabled.checked || saved !== null);
    const free = budgetValid ? Math.max(0, monthlyIncome - fixed) : 0;
    const monthly = Math.round(free * share / 100);
    const deficit = budgetValid && fixed > monthlyIncome;
    const target = goalEnabled.checked ? readMoney(goalTarget, 'budget-target-error', 1, 10000000, 1) : null;
    const goal = valid && target !== null && saved !== null ? { target, saved } : null;
    const start = goal?.saved ?? (investing ? (saved ?? 0) : 0);
    const series = scenarios.map((scenario) => {
      const deposit = Math.min(free, Math.round(monthly * scenario.percent / 100));
      const balances = project(start, deposit, period, monthlyRate);
      return { ...scenario, deposit, balances, total: balances[period] };
    });
    const principal = project(start, monthly, period, 0);

    get('rate-value').textContent = `${share} %`;
    get('months-value').textContent = `${period} міс.`;
    const error = get('budget-error');
    error.hidden = !deficit;
    error.textContent = deficit ? 'Витрати перевищують дохід. Нових заощаджень цього місяця немає.' : '';
    get('monthly-result').textContent = budgetValid ? money(monthly) : '—';
    get('calculation').textContent = budgetValid
      ? `Залишок після витрат ${money(free)} × ${share} %` : 'Виправ суми бюджету для розрахунку.';

    goalFields.hidden = !goalEnabled.checked;
    get('budget-chart-mode').textContent = !valid ? 'Виправ позначені поля, щоб побачити прогноз.' : (goal
      ? 'Білий пунктир — ціль. Точка — перший місяць, коли баланс досягає цілі. '
      : investing ? 'Графік показує баланс за три сценарії. ' : 'Графік показує нові заощадження за три сценарії. ')
      + (investing ? 'Сіра лінія — базовий сценарій без дохідності. Модель без податків, комісій та інфляції.' : '');
    for (const { id, percent, deposit, total, balances } of series) {
      get(`${id}-result`).textContent = valid ? money(total) : '—';
      get(`${id}-detail`).textContent = !valid ? '' : goal
        ? describeDeadline(goal, deposit, monthlyRate, period, balances)
        : `${percent} % базового внеску${percent === 120 ? ' у межах залишку' : ''}`;
    }
    get('chart-desc').textContent = valid
      ? `За ${period} міс. ${series.map(({ name, total }) => `${name} — ${money(total)}`).join(', ')}.`
        + (goal || investing ? ` Початковий капітал ${money(start)}.` : '')
        + (goal ? ` Ціль ${money(goal.target)}.` : '')
      : 'Розрахунок очікує на коректні вхідні дані.';
    const invested = get('budget-invest-result');
    invested.hidden = !valid || !investing;
    if (!invested.hidden) {
      const difference = Math.round(series[0].total) - principal[period];
      invested.textContent = `Базовий сценарій за ${period} міс. Власні кошти — ${money(principal[period])}. `
        + `Результат від дохідності — ${difference > 0 ? '+' : ''}${money(difference)}.`;
    }
    renderAdvice(goal, free, period, share, series[0].total, monthlyRate);
    get('budget-month-inspector').hidden = !valid;
    const wasAtEnd = Number(chartMonth.value) === Number(chartMonth.max);
    chartMonth.max = String(period);
    if (wasAtEnd || Number(chartMonth.value) > period) chartMonth.value = String(period);
    view = { horizon: period, goal, series, valid, investing, principal };
    const deadline = get('deadline');
    if (deadline) {
      const when = goal ? series[0].balances.findIndex(v => reaches(v,goal.target)) : -1;
      const now = new Date();
      deadline.textContent = 'За ' + period + ' міс.' + (when > 0
        ? ' Орієнтовний місяць досягнення цілі за базового темпу — ' +
          new Date(now.getFullYear(), now.getMonth()+when, 1).toLocaleDateString('uk-UA',{month:'long',year:'numeric'})
        : goal ? (when === 0 ? ' Ціль уже досягнуто.' : ' Базовий темп не покриває ціль за цей строк.') : '');
    }
    drawChart();
  }

  form.addEventListener('input', updateBudget);
  chartMonth.addEventListener('input', drawChart);
  form.addEventListener('submit', (event) => { event.preventDefault(); updateBudget(); });
  form.addEventListener('reset', () => setTimeout(() => {
    chartMonth.value = chartMonth.max;
    updateBudget();
  }, 0));
  applyRate.addEventListener('click', () => {
    if (suggestedRate === null) return;
    rate.value = String(suggestedRate);
    rate.focus();
    rate.dispatchEvent?.(new Event("input", {bubbles:true}));
    updateBudget();
  });
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(drawChart).observe(chart.parentElement);
  }
  updateBudget();
})();
