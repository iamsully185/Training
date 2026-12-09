'use strict';

const nutrients = [
  ['calories', 'Calories', 'kcal'],
  ['protein', 'Protein', 'g'],
  ['carbs', 'Carbohydrates', 'g'],
  ['fat', 'Fat', 'g']
];
const supplements = ['Creatine', 'Multivitamin', 'Fish oil'];

function localDay(offset = 0) {
  const now = new Date();
  now.setDate(now.getDate() + offset);
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((value, index) => String(value).padStart(index ? 2 : 4, '0')).join('-');
}

function validDateKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const parsed = new Date(key + 'T00:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === key;
}

const emptyDay = () => ({ nutrition: {}, water: [false, false, false, false], supplements: [false, false, false], weight: null, goals: [] });
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const amount = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const targetAmount = value => amount(value) && value > 0;
const checks = (list, length) => Array.isArray(list) && list.length === length && list.every(value => typeof value === 'boolean');
const amounts = (values, check) => object(values) && Object.entries(values)
  .every(([key, value]) => nutrients.some(([name]) => name === key) && check(value));

function validDaily(daily) {
  return object(daily) && amounts(daily.targets, targetAmount) &&
    (daily.targetWeight === null || targetAmount(daily.targetWeight)) && object(daily.days) &&
    Object.entries(daily.days).every(([day, log]) => validDateKey(day) && object(log) &&
      amounts(log.nutrition, amount) && checks(log.water, 4) && checks(log.supplements, 3) &&
      (log.weight === null || targetAmount(log.weight)) && Array.isArray(log.goals) &&
      log.goals.every(goal => object(goal) && typeof goal.text === 'string' && goal.text.trim() &&
        goal.text.length <= 160 && typeof goal.done === 'boolean'));
}

const dailyState = () => state.daily ?? { targets: {}, targetWeight: null, days: {} };
const dailyLog = day => dailyState().days[day] ?? emptyDay();
let viewedDay = '';
let renderedToday = '';
const dayLabel = day => new Date(day + 'T12:00:00').toLocaleDateString(undefined, {
  weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
});

function saveDaily(update, day) {
  const daily = structuredClone(dailyState());
  if (day) daily.days[day] ??= emptyDay();
  update(day ? daily.days[day] : daily);
  return store({ ...state, daily });
}

function dailyNumber(label, key, value, minimum = 0) {
  return `<label class="field">${label}<input type="number" inputmode="decimal" min="${minimum}" step="any"
    data-daily-number="${key}" value="${value ?? ''}"></label>`;
}

function meter(label, value, max, unit) {
  return `<small>${value ?? '–'} / ${max ?? '–'} ${unit}</small>
    <progress aria-label="${label}" max="${max ?? 1}" value="${max ? Math.min(value ?? 0, max) : 0}"></progress>`;
}

function dailyChecks(labels, values, group) {
  return labels.map((label, index) => `<label class="daily-check"><input type="checkbox"
    data-daily-check="${group}" data-index="${index}" ${values[index] ? 'checked' : ''}> ${label}</label>`).join('');
}

function goals(day, title) {
  return `<section class="card" data-goals-day="${day}"><h3>${title}</h3>
    ${dailyLog(day).goals.map((goal, index) => `<div class="goal-row" data-goal-index="${index}">
      <input type="checkbox" data-goal="done" aria-label="Complete goal ${index + 1}" ${goal.done ? 'checked' : ''}>
      <input type="text" data-goal="edit" maxlength="160" aria-label="Edit goal ${index + 1}" value="${escape(goal.text)}">
      <button type="button" data-goal-delete aria-label="Delete goal ${index + 1}">Delete</button>
    </div>`).join('')}
    <form class="goal-add" data-goal-add>
      <input name="goal" aria-label="New goal for ${title.toLowerCase()}" placeholder="New goal" maxlength="160" required>
      <button type="submit">Add</button>
    </form>
  </section>`;
}

function training() {
  renderedToday = localDay();
  const day = viewedDay || renderedToday;
  const log = dailyLog(day);
  const { targets, targetWeight } = dailyState();
  const isToday = day === renderedToday;
  return `<h1>Training</h1><section id="daily-log" data-log-day="${day}">
    <div class="row split"><label class="field">Daily log
      <input type="date" id="daily-date" max="${renderedToday}" value="${day}"></label>
      ${isToday ? '<span class="eyebrow">Today</span>' : '<button type="button" id="daily-today">Back to today</button>'}
    </div>
    <section class="card"><h3>Nutrition</h3>
      <div class="daily-grid">${nutrients.map(([key, label, unit]) => `<div>
        ${dailyNumber(`${label} (${unit})`, key, log.nutrition[key])}
        <div data-meter="${key}">${meter(label, log.nutrition[key], targets[key], unit)}</div>
      </div>`).join('')}</div>
      <details class="daily-targets"><summary>Daily nutrition targets</summary><div class="daily-grid">
        ${nutrients.map(([key, label, unit]) => dailyNumber(`${label} target (${unit})`, `target-${key}`, targets[key], 0.001)).join('')}
      </div></details>
    </section>
    <section class="card"><h3>Water</h3><div class="daily-grid">
      ${dailyChecks(['Bottle 1 · 24 oz', 'Bottle 2 · 24 oz', 'Bottle 3 · 24 oz', 'Bottle 4 · 24 oz'], log.water, 'water')}
      </div><div data-meter="water">${meter('Water', log.water.filter(Boolean).length * 24, 96, 'oz')}</div>
    </section>
    <section class="card"><h3>Supplements</h3>
      ${dailyChecks(supplements, log.supplements, 'supplements')}
    </section>
    <section class="card"><h3>Body weight</h3><div class="daily-grid">
      ${dailyNumber('Weigh-in (lb)', 'weight', log.weight, 0.001)}
      ${dailyNumber('Target weight (lb)', 'targetWeight', targetWeight, 0.001)}
      </div><div id="weight-trend"></div>
    </section>
    ${goals(day, isToday ? 'Today’s goals' : 'Goals for ' + dayLabel(day))}
    ${isToday ? goals(localDay(1), 'Tomorrow’s goals') : ''}
  </section>`;
}

function drawWeights() {
  const trend = $('#weight-trend');
  if (!trend) return;
  const { days, targetWeight } = dailyState();
  const entries = Object.entries(days).filter(([, log]) => log.weight !== null)
    .sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) {
    trend.innerHTML = '<p class="muted">Log a weigh-in to start your weight graph.</p>';
    return;
  }
  const weights = entries.map(([, log]) => log.weight);
  const first = entries[0][0], last = entries.at(-1)[0];
  trend.innerHTML = `<canvas class="weight-chart" role="img" aria-label="Weigh-in history with ${weights.length} entries"></canvas>
    <div class="row split"><small>Latest · ${weights.at(-1)} lb</small>
    ${targetWeight === null ? '' : `<small>Dashed line · ${targetWeight} lb target</small>`}</div>
    <details class="daily-targets"><summary>Weigh-in history</summary>
    ${entries.slice().reverse().map(([day, log]) => `<p>${dayLabel(day)} · ${log.weight} lb</p>`).join('')}</details>`;
  const canvas = trend.querySelector('canvas');
  const width = canvas.clientWidth || 300;
  const height = 158;
  const scale = window.devicePixelRatio || 1;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  const values = targetWeight === null ? weights : [...weights, targetWeight];
  const bounds = values.reduce(([min, max], weight) => [Math.min(min, weight), Math.max(max, weight)], [Infinity, -Infinity]);
  const [low, high] = bounds;
  const span = high - low || 1;
  const x = day => first === last ? width / 2 :
    8 + (Date.parse(day) - Date.parse(first)) / (Date.parse(last) - Date.parse(first)) * (width - 16);
  const y = weight => 127 - ((weight - low) / span + (high === low ? 0.5 : 0)) * 111;
  if (targetWeight !== null) {
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#aab3a4';
    ctx.beginPath();
    ctx.moveTo(8, y(targetWeight));
    ctx.lineTo(width - 8, y(targetWeight));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = ctx.fillStyle = '#d4f78a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  entries.forEach(([day, log], index) => ctx[index ? 'lineTo' : 'moveTo'](x(day), y(log.weight)));
  ctx.stroke();
  entries.forEach(([day, log]) => {
    ctx.beginPath();
    ctx.arc(x(day), y(log.weight), 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#aab3a4';
  ctx.font = '12px sans-serif';
  ctx.fillText(first, 8, 152);
  if (last !== first) {
    ctx.textAlign = 'right';
    ctx.fillText(last, width - 8, 152);
  }
}

function dailyInput(input) {
  const key = input.dataset.dailyNumber;
  const day = input.closest('[data-log-day]').dataset.logDay;
  const isTarget = key.startsWith('target-');
  const nutrient = isTarget ? key.slice(7) : key;
  const weight = key === 'weight' || key === 'targetWeight';
  input.setCustomValidity('');
  const value = input.value === '' ? null : input.valueAsNumber;
  if (!input.validity.valid || (value !== null && !(weight || isTarget ? targetAmount(value) : amount(value)))) {
    input.setCustomValidity('Enter a valid amount or leave this field blank.');
    input.reportValidity();
    return;
  }
  const saved = saveDaily(record => {
    if (weight) record[key] = value;
    else {
      const values = isTarget ? record.targets : record.nutrition;
      if (value === null) delete values[nutrient];
      else values[nutrient] = value;
    }
  }, isTarget || key === 'targetWeight' ? undefined : day);
  if (!saved) return;
  if (weight) drawWeights();
  else {
    const [, label, unit] = nutrients.find(([name]) => name === nutrient);
    $(`[data-meter="${nutrient}"]`).innerHTML = meter(label, dailyLog(day).nutrition[nutrient], dailyState().targets[nutrient], unit);
  }
}

function goalLocation(element) {
  return [
    element.closest('[data-goals-day]').dataset.goalsDay,
    Number(element.closest('[data-goal-index]')?.dataset.goalIndex)
  ];
}

function dailyChange(input) {
  if (input.id === 'daily-date') {
    if (!validDateKey(input.value) || input.value > localDay()) {
      input.value = viewedDay || localDay();
      return;
    }
    viewedDay = input.value === localDay() ? '' : input.value;
    render();
  } else if (input.dataset.dailyCheck) {
    const day = input.closest('[data-log-day]').dataset.logDay;
    const group = input.dataset.dailyCheck;
    const index = +input.dataset.index;
    if (!saveDaily(log => { log[group][index] = input.checked; }, day)) {
      input.checked = dailyLog(day)[group][index];
    }
    if (group === 'water') $('[data-meter="water"]').innerHTML = meter('Water', dailyLog(day).water.filter(Boolean).length * 24, 96, 'oz');
  } else if (input.dataset.goal) {
    const [day, index] = goalLocation(input);
    const goal = dailyLog(day).goals[index];
    if (input.dataset.goal === 'done') {
      if (!saveDaily(log => { log.goals[index].done = input.checked; }, day)) input.checked = goal.done;
    } else {
      const text = input.value.trim();
      if (text && saveDaily(log => { log.goals[index].text = text; }, day)) input.value = text;
      else input.value = goal.text;
    }
  }
}

function addGoal(form) {
  const [day] = goalLocation(form);
  const text = form.elements.goal.value.trim();
  if (!text) return notify('Enter a goal.');
  if (saveDaily(log => { log.goals.push({ text, done: false }); }, day)) {
    render();
    $(`[data-goals-day="${day}"] [name="goal"]`)?.focus();
  }
}

function refreshDailyDate() {
  if (view() !== 'training' || renderedToday === localDay()) return;
  if (document.activeElement?.closest('[data-goals-day]') && document.activeElement.type === 'text') return;
  render();
}
