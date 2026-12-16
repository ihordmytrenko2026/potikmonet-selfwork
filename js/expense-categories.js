(() => {
  const categories = document.querySelector('#expense-categories');
  const rows = [...categories.querySelectorAll('.expense-row')].map(row => ({
    field: row.querySelector('input[type="number"]'),
    slider: row.querySelector('.expense-range'),
    share: row.querySelector('output')
  }));
  const expenses = document.querySelector('#expenses');
  const status = categories.querySelector('[role="status"]');
  const apply = categories.querySelector('button');
  const format = new Intl.NumberFormat('uk-UA');

  function update() {
    const values = rows.map(({ field }) => field.value === '' ? 0 : field.valueAsNumber);
    const total = values.reduce((sum, value) => sum + value, 0);
    const validFields = rows.map(({ field }) => field.validity.valid);
    const valid = validFields.every(Boolean) && Number.isFinite(total) && total <= Number(expenses.max);
    const sliderMax = Math.max(10000, expenses.validity.valid ? expenses.valueAsNumber : 0,
      ...values.filter((_, index) => validFields[index]));
    apply.disabled = !valid;
    rows.forEach(({ field, slider, share }, index) => {
      field.setAttribute('aria-invalid', String(!validFields[index]));
      slider.max = sliderMax;
      if (validFields[index]) slider.value = values[index];
      const fraction = valid && total > 0 ? values[index] * 100 / total : 0;
      share.textContent = format.format(Math.round(fraction)) + ' %';
    });
    status.textContent = valid
      ? `Витрати в категоріях — ${format.format(total)} грн на місяць.`
      : 'Перевір суми. Вводь від 0 грн із кроком 100 грн. Загальний ліміт 10 млн грн.';
    return valid ? total : null;
  }

  for (const { field, slider } of rows) {
    field.addEventListener('input', update);
    slider.addEventListener('input', () => {
      field.value = slider.value;
      update();
    });
  }
  expenses.addEventListener('input', update);
  expenses.form.addEventListener('reset', () => requestAnimationFrame(update));
  apply.addEventListener('click', () => {
    const total = update();
    if (total === null) return;
    expenses.value = total;
    expenses.dispatchEvent(new Event('input', { bubbles: true }));
    status.textContent += ' Суму перенесено в симулятор.';
  });
  update();
})();
