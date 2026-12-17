const DATA = {
  months: [
    { name: 'Июнь',   warm: 92,  hot: 9 },
    { name: 'Июль',   warm: 127, hot: 14 },
    { name: 'Август', warm: 176, hot: 18 },
  ],
  funnel: {
    warm: { title: 'Из 100 тёплых контактов до оплаты доходят 7', steps: [100, 64, 18, 7], color: '#7b879b' },
    hot:  { title: 'Горячая заявка оплачивает в 6 раз чаще',      steps: [100, 82, 61, 43], color: '#4f46e5' },
  },
  funnelLabels: ['Вошли в воронку', 'Начали диалог', 'Оформили заказ или внесли деньги', 'Полностью оплатили за 14 дней'],
  hoursNeeded: 48,
  hoursPerShift: 7,
  daysPerWeek: 7,
  shiftsPerWeek: 5,
  reserve: 0.2,
};

const fmt = (n, d = 1) => n.toLocaleString('ru-RU', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const $ = (s) => document.querySelector(s);

/* ---------- 1. Период ---------- */
let flowChart;
let month = 2;

function renderMonth(i) {
  month = i;
  const m = DATA.months[i];
  const base = DATA.months[0];
  $('#kWarm').textContent = m.warm;
  $('#kHot').textContent = m.hot;
  $('#kRatio').textContent = fmt(m.warm / m.hot);

  const dW = Math.round((m.warm / base.warm - 1) * 100);
  const dH = Math.round((m.hot / base.hot - 1) * 100);
  $('#kWarmDelta').textContent = i === 0 ? 'базовый месяц' : `+${dW}% к июню`;
  $('#kHotDelta').textContent = i === 0 ? 'базовый месяц' : `+${dH}% к июню`;

  document.querySelectorAll('[data-month]').forEach((b) =>
    b.classList.toggle('is-active', +b.dataset.month === i));

  if (flowChart) {
    flowChart.data.datasets[0].backgroundColor = DATA.months.map((_, j) => j === i ? '#4f46e5' : '#c7cbf7');
    flowChart.data.datasets[1].backgroundColor = DATA.months.map((_, j) => j === i ? '#e5484d' : '#f6c2c4');
    flowChart.update();
  }
}

function initChart() {
  if (typeof Chart === 'undefined') return;
  Chart.defaults.font.family = 'Manrope, system-ui, sans-serif';
  Chart.defaults.color = '#7b879b';
  flowChart = new Chart($('#flowChart'), {
    type: 'bar',
    data: {
      labels: DATA.months.map((m) => m.name),
      datasets: [
        { label: 'Тёплые контакты в день', data: DATA.months.map((m) => m.warm), borderRadius: 8, maxBarThickness: 64 },
        { label: 'Горячие заявки в день',  data: DATA.months.map((m) => m.hot),  borderRadius: 8, maxBarThickness: 64 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      onClick: (_, els) => { if (els.length) renderMonth(els[0].index); },
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, padding: 16 } },
        tooltip: { backgroundColor: '#13233f', padding: 10, cornerRadius: 8 },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { weight: 700 } } },
        y: { beginAtZero: true, grid: { color: '#eef1f6' }, border: { display: false } },
      },
    },
  });
}

document.querySelectorAll('[data-month]').forEach((b) =>
  b.addEventListener('click', () => renderMonth(+b.dataset.month)));

/* ---------- 2. Воронка ---------- */
function renderFunnel(type) {
  const f = DATA.funnel[type];
  $('#funnelTitle').textContent = f.title;
  document.querySelectorAll('[data-funnel]').forEach((b) =>
    b.classList.toggle('is-active', b.dataset.funnel === type));

  const box = $('#funnelBars');
  if (!box.children.length) {
    box.innerHTML = DATA.funnelLabels.map((l, i) => `
      <div class="funnel__row">
        <span class="funnel__label">${l}</span>
        <div class="funnel__track"><div class="funnel__fill" style="width:0"></div></div>
        ${i ? '<span class="funnel__conv"></span>' : ''}
      </div>`).join('');
  }
  const rows = box.querySelectorAll('.funnel__row');
  f.steps.forEach((v, i) => {
    const fill = rows[i].querySelector('.funnel__fill');
    requestAnimationFrame(() => {
      fill.style.width = v + '%';
      fill.style.background = f.color;
      fill.textContent = v;
    });
    const conv = rows[i].querySelector('.funnel__conv');
    if (conv) conv.textContent = `${Math.round(v / f.steps[i - 1] * 100)}% от предыдущего шага`;
  });

  const other = DATA.funnel[type === 'hot' ? 'warm' : 'hot'].steps[3];
  $('#funnelNote').innerHTML = type === 'hot'
    ? `Из 100 горячих заявок оплачивают <b>43</b>, из 100 тёплых контактов — только <b>${other}</b>. Горячие заявки нужно обрабатывать первыми и быстро.`
    : `Тёплые контакты оплачивают в <b>${fmt(other / 7)}</b> раза реже горячих. Их можно сначала квалифицировать автоматикой, а менеджеров отдать горячим заявкам.`;
}

document.querySelectorAll('[data-funnel]').forEach((b) =>
  b.addEventListener('click', () => renderFunnel(b.dataset.funnel)));

/* ---------- 3. Менеджеров в смене ---------- */
const range = $('#shiftRange');

function renderShift(n) {
  n = Math.max(+range.min, Math.min(+range.max, n));
  range.value = n;
  $('#shiftN').textContent = n;

  const perPerson = DATA.hoursNeeded / n;
  const load = perPerson / DATA.hoursPerShift * 100;
  $('#hoursPer').textContent = `${fmt(perPerson)} ч из ${DATA.hoursPerShift}`;
  $('#loadPct').textContent = `${Math.round(load)}%`;

  let status, cls, color, hint;
  if (load > 100) {
    status = 'Дефицит'; cls = 'deficit'; color = '#e5484d';
    hint = `Каждому нужно отработать ${fmt(perPerson)} ч при норме 7 ч. Заявки копятся, ответ клиенту задерживается.`;
  } else if (load >= 85) {
    status = 'Баланс'; cls = 'balance'; color = '#f59e0b';
    hint = `Нагрузка в норме, но запаса почти нет: в дни запуска (до 690 контактов) команда не справится без резерва.`;
  } else {
    status = 'Резерв'; cls = 'reserve'; color = '#10a37f';
    hint = `Есть запас ${Math.round(100 - load)}% времени — его можно направить на быстрый ответ горячим заявкам и пики запусков.`;
  }
  const st = $('#status');
  st.textContent = status;
  st.className = `status status--${cls}`;
  $('#statusHint').textContent = hint;

  const fill = $('#loadFill');
  fill.style.width = Math.min(load, 125) / 125 * 100 + '%';
  fill.style.background = color;

  const base = Math.ceil(n * DATA.daysPerWeek / DATA.shiftsPerWeek);
  $('#sNeed').textContent = n;
  $('#sBase').textContent = base;
  $('#sBaseF').textContent = `${n} × 7 дней ÷ 5 смен = ${fmt(n * 7 / 5)}`;
  $('#sReserve').textContent = Math.ceil(base * (1 + DATA.reserve));
}

range.addEventListener('input', () => renderShift(+range.value));
$('#minus').addEventListener('click', () => renderShift(+range.value - 1));
$('#plus').addEventListener('click', () => renderShift(+range.value + 1));

/* ---------- 4. Рекомендация ---------- */
const modal = $('#recoModal');
document.querySelectorAll('[data-open-reco]').forEach((b) =>
  b.addEventListener('click', () => modal.showModal()));
modal.addEventListener('click', (e) => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (!inside) modal.close();
});

/* ---------- init ---------- */
initChart();
renderMonth(2);
renderFunnel('hot');
renderShift(7);
