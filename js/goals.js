const summary = new Intl.NumberFormat('uk-UA');
const approvedIcons = new Set(['icon_bank.svg', 'icon_security.svg', 'icon_slider.svg']);
const wrapper = document.querySelector('.goals-swiper .swiper-wrapper');
const fallbackSlide = wrapper.firstElementChild;
const status = document.querySelector('#goals-status');

function isGoal(goal) {
  return goal && typeof goal.name === 'string' && goal.name.trim() &&
    [goal.saved, goal.target, goal.monthly].every(Number.isSafeInteger) &&
    goal.saved >= 0 && goal.target > 0 && goal.saved <= goal.target &&
    goal.monthly > 0 && approvedIcons.has(goal.icon?.split('/').pop());
}

function renderGoal(goal, index) {
  const slide = fallbackSlide.cloneNode(true);
  const [badge, title, amounts, bar, duration, link] = slide.querySelector('article').children;
  const percent = Math.round(100 * goal.saved / goal.target);
  const months = Math.ceil((goal.target - goal.saved) / goal.monthly);
  const icon = badge.querySelector('img');
  if (icon) icon.src = 'assets/icons/' + goal.icon.split('/').pop();
  title.id = 'example-goal-' + (index + 1);
  title.textContent = goal.name;
  amounts.querySelector('strong').textContent = `${summary.format(goal.saved)} / ${summary.format(goal.target)} грн`;
  bar.setAttribute('aria-labelledby', title.id);
  bar.setAttribute('aria-valuenow', percent);
  bar.firstElementChild.style.width = percent + '%';
  duration.textContent = `${months} міс. за темпом ${summary.format(goal.monthly)} грн/міс`;
  const preset = new URLSearchParams({ name: goal.name, goal: goal.target, saved: goal.saved });
  link.setAttribute('aria-label', 'Порахувати ціль «' + goal.name + '»');
  link.href = 'simulator.html?' + preset + '#simulator';
  return slide;
}

window.goalsReady = (async () => {
  try {
    const response = await fetch('assets/data.json', { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error('Data unavailable');
    const goals = await response.json();
    if (!Array.isArray(goals) || goals.length !== 6 || !goals.every(isGoal)) {
      throw new Error('Invalid goal catalogue');
    }
    wrapper.replaceChildren(...goals.map(renderGoal));
  } catch {
    status.textContent = 'Не вдалося оновити каталог. Показано збережені приклади.';
  }
})();
