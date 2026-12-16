(() => {
  const get = id => document.getElementById(id);
  const key = 'potik.plan.v1';
  const form = get('budget-form'), status = get('goal-preset-status');
  const fields = [...document.querySelectorAll('#budget-form input, .expense-row input[type=number], #budget-chart-month')];
  const target = get('budget-goal-target'), saved = get('budget-goal-saved');
  const enabled = get('budget-goal-enabled'), chart = get('budget-chart-month');
  let plan = {};
  function unavailable() {
    get('memory').textContent = 'Браузер не дозволив зберегти план. Зміни можуть зникнути після переходу.';
  }
  function store() {
    for (const field of fields) {
      if (field.type === 'checkbox') plan[field.id] = field.checked;
      else if (field.value !== '' && field.validity.valid) plan[field.id] = field.value;
    }
    try { localStorage.setItem(key, JSON.stringify(plan)); } catch { unavailable(); }
  }
  function describe() {
    status.textContent = enabled.checked && plan.name
      ? plan.name + ' · ціль ' + Number(target.value).toLocaleString('uk-UA') + ' грн · накопичено ' + Number(saved.value).toLocaleString('uk-UA') + ' грн' : '';
  }
  function restore() {
    try { plan = JSON.parse(localStorage.getItem(key)) || {}; } catch { unavailable(); }
    if (typeof plan !== 'object' || Array.isArray(plan)) plan = {};
    for (const field of fields) {
      const v = plan[field.id];
      if (field.type === 'checkbox') field.checked = typeof v === 'boolean' ? v : field.defaultChecked;
      else if (field !== chart) {
        field.value = typeof v === 'string' ? v : field.defaultValue;
        if (!field.validity.valid || field.value === '') field.value = field.defaultValue;
      }
    }
    describe();
  }
  let restoring = false;
  function refresh() {
    restoring = true;
    get('expenses').dispatchEvent(new Event('input',{bubbles:true}));
    chart.value = plan[chart.id] ?? chart.max;
    chart.dispatchEvent(new Event('input'));
    restoring = false;
  }
  const reserveButton = get('use-reserve');
  reserveButton.onclick = () => {
    const cost = get('expenses');
    if (!cost.validity.valid || cost.valueAsNumber <= 0 || cost.valueAsNumber * 3 > Number(target.max)) {
      status.textContent = 'Для резерву введи додатні витрати до 3 333 300 грн із кроком 100 грн.';
      cost.focus();
      return;
    }
    enabled.checked = true;
    plan.name = 'Подушка безпеки';
    target.value = cost.valueAsNumber * 3;
    target.dispatchEvent(new Event('input',{bubbles:true}));
    reserveButton.hidden = true;
  };
  restore();
  const query = new URLSearchParams(location.search);
  const amount = (v,min,max) => /^\d{1,8}$/.test(v) && +v>=min && +v<=max;
  if (query.has('goal') || query.has('saved') || query.has('reserve')) {
    const reserve = query.get('reserve') === '1';
    const goal = reserve ? '66000' : query.get('goal');
    const start = reserve ? '12000' : query.get('saved');
    if (amount(goal,1,10000000) && amount(start,0,+goal)) {
      enabled.checked = true;
      target.value = goal;
      saved.value = start;
      plan.name = reserve ? 'Подушка безпеки' : (query.get('name') || 'Вибрана ціль').slice(0,80);
      describe();
      reserveButton.hidden = !reserve;
      if (reserve) status.textContent += '. Приклад резерву на 3 місяці за витрат 22 000 грн на місяць.';
    } else status.textContent = 'Перевір параметри цілі. Попередній план залишено без змін.';
  }
  if (amount(query.get('rate'),0,100) && amount(query.get('months'),1,60)) {
    get('saving-rate').value = query.get('rate');
    get('months').value = query.get('months');
    delete plan[chart.id];
  }
  refresh();
  if (['goal','saved','reserve','rate','months'].some(k=>query.has(k))) {
    store();
    history.replaceState(null,'',location.pathname+location.hash);
  }
  document.addEventListener('input', e => {
    if (restoring) return;
    if (!fields.includes(e.target) && !e.target.matches('.expense-range')) return;
    if (e.target === target || e.target === saved || e.target === enabled) describe();
    store();
  });
  form.addEventListener('reset', () => {
    plan = {};
    reserveButton.hidden = true;
    try { localStorage.removeItem(key); } catch { unavailable(); }
    for (const field of fields) if (!field.form) field.value = field.defaultValue;
    status.textContent = '';
  });
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    restore();
    const month = plan[chart.id];
    chart.value = month ?? chart.max;
    refresh();
  });
})();
