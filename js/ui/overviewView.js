import { USER_COLOR_PALETTE, state, getActiveSpace, getHomeSpace, personName, getMyExpenseShare } from '../state.js';
import { esc, num, round2, formatMoney, formatShortDate, calcNetTomer, getDebtSummary, buildReminders, todayISO } from '../utils.js';

const DONUT_COLORS = [
  '#B85D68', // שכירות / ראשי
  '#D48362', // בילויים / אוכל בחוץ
  '#D9A84E', // סופר
  '#4F8A7B', // לבית
  '#5A7D95', // חשבונות
  '#866B9E', // נסיעות / דלק
  '#9A8F82', // אחר
  '#6E9E6B'  // משלים
];

let openColorPickerRole = null;
let selectedCategoryMonth = null; // פורמט YYYY-MM
let chartMode = 'donut'; // 'donut' | 'trend'
let selectedCategoryFilter = 'all'; // 'all' | שם קטגוריה (מסונכרן דו-כיוונית)
let hoveredSliceCat = null;
let hoveredTrendMonth = null;

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
}

function formatShortMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('he-IL', { month: 'short' });
}

function getLastNMonths(endYM, count = 6) {
  const months = [];
  for (let i = count - 1; i >= 0; i--) {
    months.push(shiftMonth(endYM, -i));
  }
  return months;
}

function calcPaidByRole(expenses, role) {
  return round2(expenses.reduce((s, e) => {
    if (e.paid_by === role) return s + num(e.amount_ils);
    if (e.paid_by === 'both') return s + getMyExpenseShare(e, role).myShare;
    return s;
  }, 0));
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeDonutSector(cx, cy, outerR, innerR, startDeg, endDeg) {
  const sweep = Math.min(359.99, Math.max(0.01, endDeg - startDeg));
  const actualEnd = startDeg + sweep;
  const largeArc = sweep > 180 ? 1 : 0;

  const p1 = polarToCartesian(cx, cy, outerR, startDeg);
  const p2 = polarToCartesian(cx, cy, outerR, actualEnd);
  const p3 = polarToCartesian(cx, cy, innerR, actualEnd);
  const p4 = polarToCartesian(cx, cy, innerR, startDeg);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

function buildDonutSegments(catItems, total) {
  if (!catItems.length || total <= 0) return [];
  const cx = 100;
  const cy = 100;
  const outerR = 84;
  const innerR = 52;
  let cursor = 0;

  return catItems.map((item, idx) => {
    const pct = (item.sum / total) * 100;
    const sweep = (item.sum / total) * 360;
    const startDeg = cursor;
    const endDeg = cursor + sweep;
    cursor = endDeg;
    const color = DONUT_COLORS[idx % DONUT_COLORS.length];
    const pctLabel = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;

    return {
      ...item,
      pct,
      pctLabel,
      color,
      d: describeDonutSector(cx, cy, outerR, innerR, startDeg, endDeg)
    };
  });
}

function renderDonutChart(segments, total, monthLabel, activeSpace, selectedMonth, activeFilterCat) {
  const activeCat = hoveredSliceCat || (activeFilterCat !== 'all' ? activeFilterCat : null);
  const activeSeg = activeCat ? segments.find(s => s.cat === activeCat) : null;

  const centerAmount = activeSeg ? formatMoney(activeSeg.sum) : formatMoney(total);
  const centerSub = activeSeg
    ? `${activeSeg.cat} · ${activeSeg.pctLabel}`
    : (activeSpace.is_home ? `סה״כ · ${monthLabel}` : 'סה״כ בטיול');

  return `
    <div class="donut-layout">
      <div class="donut-stage">
        <svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="התפלגות הוצאות חודשית">
          ${segments.map(seg => {
            const isDim = activeCat && seg.cat !== activeCat;
            const isHi = activeCat && seg.cat === activeCat;
            return `
              <path
                class="donut-slice ${isDim ? 'is-dim' : ''} ${isHi ? 'is-hi' : ''}"
                d="${seg.d}"
                fill="${seg.color}"
                data-cat="${esc(seg.cat)}"
                data-month="${activeSpace.is_home ? esc(selectedMonth) : ''}"
              />
            `;
          }).join('')}
        </svg>
        <div class="donut-center" aria-hidden="true">
          <strong>${esc(centerAmount)}</strong>
          <span>${esc(centerSub)}</span>
        </div>
      </div>

      <div class="donut-legend">
        <div class="donut-legend-head">
          <span>${activeFilterCat !== 'all' ? `מסונן: ${esc(activeFilterCat)}` : 'פירוט לפי קטגוריה'}</span>
          ${activeFilterCat !== 'all'
            ? '<button type="button" class="donut-clear-filter" id="donut-clear-filter">הצג הכל</button>'
            : ''}
        </div>
        ${segments.map(seg => {
          const isSelectedFilter = activeFilterCat === seg.cat;
          const isHi = activeCat && seg.cat === activeCat;
          const isDim = activeCat && seg.cat !== activeCat;
          return `
            <div class="donut-legend-item ${isSelectedFilter ? 'is-selected' : ''} ${isHi ? 'is-hi' : ''} ${isDim ? 'is-dim' : ''}" data-cat="${esc(seg.cat)}">
              <button
                type="button"
                class="donut-legend-row"
                data-select-cat="${esc(seg.cat)}"
                aria-pressed="${isSelectedFilter}"
              >
                <span class="donut-swatch" style="background:${seg.color}"></span>
                <span class="donut-cat-name">${esc(seg.cat)}</span>
                <span class="donut-cat-vals">
                  <b>${formatMoney(seg.sum)}</b>
                  <small>(${seg.pctLabel})</small>
                </span>
              </button>
              <button
                type="button"
                class="donut-detail-btn"
                data-action="view-category"
                data-id="${esc(seg.cat)}"
                data-month="${activeSpace.is_home ? esc(selectedMonth) : ''}"
                title="פירוט הוצאות ${esc(seg.cat)}"
                aria-label="פירוט הוצאות ${esc(seg.cat)}"
              >↗</button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSixMonthTrend(allSpaceExpenses, anchorMonth, allCategories, activeFilterCat) {
  const months = getLastNMonths(anchorMonth, 6);
  const catFilter = activeFilterCat !== 'all' && allCategories.includes(activeFilterCat)
    ? activeFilterCat
    : 'all';

  const series = months.map(ym => {
    const rows = allSpaceExpenses.filter(e => {
      if (!(e.expense_date || '').startsWith(ym)) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      return true;
    });
    const sum = round2(rows.reduce((s, e) => s + num(e.amount_ils), 0));
    return { ym, label: formatShortMonth(ym), fullLabel: formatMonthLabel(ym), sum, count: rows.length };
  });

  const nonZeroMonths = series.filter(m => m.sum > 0);
  const avg = nonZeroMonths.length
    ? round2(nonZeroMonths.reduce((s, m) => s + m.sum, 0) / nonZeroMonths.length)
    : 0;

  const anchorItem = series.find(m => m.ym === anchorMonth) || series[series.length - 1];
  const diffPct = avg > 0 ? Math.round(((anchorItem.sum - avg) / avg) * 100) : 0;
  const diffBadge = avg > 0
    ? (diffPct > 0
      ? `<span class="trend-delta up">+${diffPct}% מול ממוצע</span>`
      : diffPct < 0
        ? `<span class="trend-delta down">${diffPct}% מול ממוצע</span>`
        : '<span class="trend-delta even">בממוצע</span>')
    : '';

  const maxVal = Math.max(avg, ...series.map(m => m.sum), 1);
  const avgTopPct = Math.min(92, Math.max(8, (avg / maxVal) * 100));
  const focusedItem = series.find(m => m.ym === hoveredTrendMonth) || anchorItem;

  return `
    <div class="trend-wrap">
      <div class="trend-toolbar">
        <div class="trend-chips" role="group" aria-label="סינון מגמה לפי קטגוריה">
          <button type="button" class="trend-chip ${catFilter === 'all' ? 'on' : ''}" data-trend-cat="all">הכל</button>
          ${allCategories.map(cat => `
            <button type="button" class="trend-chip ${catFilter === cat ? 'on' : ''}" data-trend-cat="${esc(cat)}">${esc(cat)}</button>
          `).join('')}
        </div>
        <div class="trend-meta">
          <span>ממוצע: <strong>${formatMoney(avg)}</strong></span>
          ${diffBadge}
        </div>
      </div>

      <div class="trend-bars-stage" dir="ltr">
        ${avg > 0
          ? `<div class="trend-avg-line" style="bottom:${avgTopPct.toFixed(1)}%" title="ממוצע: ${formatMoney(avg)}"><span>ממוצע ${formatMoney(avg)}</span></div>`
          : ''}
        <div class="trend-bars-grid">
          ${series.map(item => {
            const hPct = maxVal > 0 ? Math.max(item.sum > 0 ? 6 : 0, (item.sum / maxVal) * 100) : 0;
            const isSelected = item.ym === anchorMonth;
            const isHovered = item.ym === hoveredTrendMonth;
            return `
              <button
                type="button"
                class="trend-col ${isSelected ? 'is-selected' : ''} ${isHovered ? 'is-hovered' : ''}"
                data-ym="${item.ym}"
                title="${esc(item.fullLabel)}: ${formatMoney(item.sum)}"
              >
                <div class="trend-bar-track">
                  <div class="trend-bar-fill" style="height:${hPct.toFixed(1)}%"></div>
                </div>
                <span class="trend-month-lbl">${esc(item.label)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="trend-readout">
        <span><strong>${esc(focusedItem.fullLabel)}</strong> · ${focusedItem.count} הוצאות${catFilter !== 'all' ? ` (${esc(catFilter)})` : ''}</span>
        <strong>${formatMoney(focusedItem.sum)}</strong>
      </div>
    </div>
  `;
}

function renderPolaroidCard(role, netTomer, paidTotal, label) {
  const personalBalance = role === 'tomer' ? netTomer : -netTomer;
  const mood = personalBalance > 0.5 ? 'happy' : personalBalance < -0.5 ? 'sad' : 'even';
  const emoji = mood === 'happy' ? '😎' : mood === 'sad' ? '😅' : '🤝';
  const caption = `${label}: ${formatMoney(paidTotal)}`;

  const photoUrl = state.avatars[role];
  const initial = role === 'tomer' ? 'ת' : 'מ';
  const currentHex = (state.userColors[role] || '').toLowerCase();
  const isPickerOpen = openColorPickerRole === role;

  return `
    <article class="polaroid ${role === 'tomer' ? 'left' : 'right'} ${mood}" data-role="${role}">
      <div class="washi-tape"></div>
      <div class="polaroid-frame" style="${photoUrl ? `background-image:url('${photoUrl}')` : ''}">
        ${photoUrl ? '' : initial}
        <span class="mood-badge" aria-hidden="true">${emoji}</span>
      </div>
      <div class="polaroid-name">${personName(role)}</div>
      <div class="polaroid-handwriting">${caption}</div>
      <div class="polaroid-actions">
        <button type="button" class="photo-upload-link" data-action="upload-photo" data-id="${role}">
          📸 תמונה
        </button>
        <span class="polaroid-sep" aria-hidden="true">·</span>
        <button type="button" class="photo-upload-link color-toggle-btn" data-role="${role}" aria-expanded="${isPickerOpen}">
          🎨 צבע
        </button>
      </div>
      ${isPickerOpen ? `
        <div class="color-picker-row" role="group" aria-label="בחירת צבע אישי ל${personName(role)}">
          ${USER_COLOR_PALETTE.map(c => `
            <button
              type="button"
              class="color-dot ${c.hex.toLowerCase() === currentHex ? 'on' : ''}"
              style="background:${c.hex}"
              title="${esc(c.name)}"
              aria-label="${esc(c.name)}"
              data-action="set-user-color"
              data-id="${role}"
              data-color="${c.hex}"
            ></button>
          `).join('')}
        </div>
      ` : ''}
    </article>
  `;
}

export function renderOverview() {
  const activeSpace = getActiveSpace();
  const home = getHomeSpace();
  if (!activeSpace) return;

  const allSpaceExpenses = state.expenses.filter(e => e.space_id === activeSpace.id);
  const openExpenses = allSpaceExpenses.filter(e => !e.period_id);
  const netTomer = calcNetTomer(openExpenses);
  const debt = getDebtSummary(netTomer);

  const currentMonth = todayISO().slice(0, 7);
  if (!selectedCategoryMonth) selectedCategoryMonth = currentMonth;

  const latestExpenseMonth = allSpaceExpenses
    .map(e => (e.expense_date || '').slice(0, 7))
    .filter(Boolean)
    .sort()
    .pop();
  const maxMonth = latestExpenseMonth && latestExpenseMonth > currentMonth ? latestExpenseMonth : currentMonth;
  if (selectedCategoryMonth > maxMonth) selectedCategoryMonth = maxMonth;

  const monthExpenses = allSpaceExpenses.filter(e => (e.expense_date || '').startsWith(currentMonth));
  const monthSpent = monthExpenses.reduce((sum, e) => sum + num(e.amount_ils), 0);
  const monthCredit = monthExpenses
    .filter(e => e.paid_by === 'credit')
    .reduce((sum, e) => sum + num(e.amount_ils), 0);

  const cardSourceExpenses = activeSpace.is_home ? monthExpenses : allSpaceExpenses;
  const paidByTomer = calcPaidByRole(cardSourceExpenses, 'tomer');
  const paidByMeitav = calcPaidByRole(cardSourceExpenses, 'meitav');
  const cardLabel = activeSpace.is_home ? 'החודש' : 'בטיול';

  const catSourceExpenses = activeSpace.is_home
    ? allSpaceExpenses.filter(e => (e.expense_date || '').startsWith(selectedCategoryMonth))
    : allSpaceExpenses;
  const catTotal = catSourceExpenses.reduce((s, e) => s + num(e.amount_ils), 0);
  const catSums = new Map();
  catSourceExpenses.forEach(e => {
    const cat = e.category || 'אחר';
    catSums.set(cat, (catSums.get(cat) || 0) + num(e.amount_ils));
  });
  const byCat = Array.from(catSums.entries())
    .map(([cat, sum]) => ({ cat, sum }))
    .filter(x => x.sum > 0)
    .sort((a, b) => b.sum - a.sum);
  const donutSegments = buildDonutSegments(byCat, catTotal);

  const allSpaceCats = Array.from(new Set(allSpaceExpenses.map(e => e.category || 'אחר')));
  const activeFilterCat = selectedCategoryFilter !== 'all' && allSpaceCats.includes(selectedCategoryFilter)
    ? selectedCategoryFilter
    : 'all';
  const canGoNext = selectedCategoryMonth < maxMonth;

  const openTasks = state.tasksAndBills.filter(t => !t.is_done);
  const openShopCount = state.shoppingItems.filter(s => !s.is_checked).length;
  const activeTripsCount = state.spaces.filter(s => !s.is_home && !s.is_archived).length;
  const reminders = buildReminders();

  const balanceHeadline = debt
    ? `${personName(debt.debtor)} צריך להעביר ${formatMoney(debt.amount)} ל${personName(debt.creditor)}`
    : 'אתם מאוזנים לגמרי! אין חוב פתוח.';

  const viewEl = document.getElementById('view-overview');
  viewEl.innerHTML = `
    <div class="polaroids-stage">
      ${renderPolaroidCard('tomer', netTomer, paidByTomer, cardLabel)}
      ${renderPolaroidCard('meitav', netTomer, paidByMeitav, cardLabel)}
    </div>

    <div class="card hero-card">
      <div>
        <p class="eyebrow" style="color:var(--muted)">מרחב פעיל: ${esc(activeSpace.icon)} ${esc(activeSpace.name)}</p>
        <h2>${esc(balanceHeadline)}</h2>
      </div>
      <div class="hero-actions">
        <button class="btn btn-primary" data-action="add-expense">+ הוצאה חדשה</button>
        ${debt ? '<button class="btn btn-accent" data-action="reset-period">החלפת כספים ואיפוס</button>' : ''}
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><span>הוצאות החודש במרחב</span><strong>${formatMoney(monthSpent)}</strong><small>${monthCredit > 0 ? `כולל ${formatMoney(monthCredit)} בשובר/קרדיט` : `${openExpenses.length} הוצאות פתוחות`}</small></div>
      <div class="stat-box"><span>ברשימת הקניות</span><strong>${openShopCount}</strong><small>פריטים לקנות בסופר</small></div>
      <div class="stat-box"><span>משימות וחשבונות</span><strong>${openTasks.length}</strong><small>ממתינים לביצוע</small></div>
      <div class="stat-box"><span>מרחבי טיולים</span><strong>${activeTripsCount}</strong><small>${home ? 'הבית + טיולים' : ''}</small></div>
    </div>

    <div class="card overview-chart-card" style="margin-bottom:16px">
      <div class="cat-card-head">
        <div>
          <h3 style="margin-bottom:2px">${chartMode === 'donut' ? 'התפלגות לפי קטגוריות' : 'מגמה חודשית (6 חודשים)'}</h3>
          <small class="muted">
            ${activeSpace.is_home ? formatMonthLabel(selectedCategoryMonth) : 'סה״כ בטיול'} · ${formatMoney(catTotal)} (${catSourceExpenses.length} הוצאות)
          </small>
        </div>

        <div class="chart-head-controls">
          <div class="chart-mode-switch" role="group" aria-label="מצב תצוגת גרף">
            <button type="button" class="chart-mode-btn ${chartMode === 'donut' ? 'on' : ''}" data-chart-mode="donut">🍩 חודש</button>
            <button type="button" class="chart-mode-btn ${chartMode === 'trend' ? 'on' : ''}" data-chart-mode="trend">📊 6 חודשים</button>
          </div>

          ${activeSpace.is_home ? `
            <div class="month-nav" role="group" aria-label="מעבר בין חודשים">
              <button type="button" class="month-nav-btn" id="cat-month-prev" aria-label="חודש קודם" title="חודש קודם">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>
              </button>
              <button type="button" class="month-nav-label" id="cat-month-reset" title="חזרה לחודש הנוכחי">${formatMonthLabel(selectedCategoryMonth)}</button>
              <button type="button" class="month-nav-btn" id="cat-month-next" aria-label="חודש הבא" title="חודש הבא" ${canGoNext ? '' : 'disabled'}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 6 9 12 15 18"/></svg>
              </button>
            </div>
          ` : ''}
        </div>
      </div>

      ${donutSegments.length
        ? (chartMode === 'donut'
          ? renderDonutChart(donutSegments, catTotal, formatMonthLabel(selectedCategoryMonth), activeSpace, selectedCategoryMonth, activeFilterCat)
          : renderSixMonthTrend(allSpaceExpenses, selectedCategoryMonth, allSpaceCats, activeFilterCat))
        : `<p class="muted" style="margin-top:8px">אין הוצאות רשומות ${activeSpace.is_home ? `ב${formatMonthLabel(selectedCategoryMonth)}` : 'במרחב זה'}.</p>`}
    </div>

    <div class="cols-2">
      <div class="card">
        <h3>מה דורש תשומת לב</h3>
        ${reminders.length
          ? reminders.slice(0, 5).map(r => `<button class="alert-row ${r.tone}" data-action="tab" data-id="${r.tab}">${esc(r.text)}</button>`).join('')
          : '<p class="muted">הכל רגוע ומסודר בבית.</p>'}
      </div>

      <div class="card">
        <h3>הוצאות אחרונות במרחב</h3>
        ${openExpenses.length
          ? openExpenses.slice(0, 4).map(e => {
              const { myShare, isSplit } = getMyExpenseShare(e);
              const payerText = e.paid_by === 'credit'
                ? '🎟️ שובר / קרדיט'
                : e.paid_by === 'both'
                  ? '🤝 שנינו (מקוזז)'
                  : personName(e.paid_by);
              const totalSub = isSplit ? `<small class="expense-total-sub">מתוך ${formatMoney(e.amount_ils)}</small>` : '';
              return `
                <div class="list-row expense-row paid-by-${esc(e.paid_by)}">
                  <div class="row-main">
                    <strong>${esc(e.title)}</strong>
                    <small><span class="payer-pill paid-by-${esc(e.paid_by)}">${payerText}</span> · ${esc(e.category)} · ${formatShortDate(e.expense_date)}</small>
                  </div>
                  <div class="row-end">
                    <b class="expense-my-share ${myShare <= 0.005 ? 'is-zero' : ''}">${formatMoney(myShare)}</b>
                    ${totalSub}
                    <div class="mini-links"><button data-action="edit-expense" data-id="${e.id}">עריכה</button></div>
                  </div>
                </div>
              `;
            }).join('')
          : '<p class="muted">עדיין לא הוזנו הוצאות במרחב זה.</p>'}
      </div>
    </div>
  `;

  const toggleCategoryFilter = cat => {
    selectedCategoryFilter = selectedCategoryFilter === cat ? 'all' : cat;
    hoveredSliceCat = selectedCategoryFilter === 'all' ? null : cat;
    renderOverview();
  };

  viewEl.querySelectorAll('.color-toggle-btn').forEach(btn => {
    btn.onclick = () => {
      const r = btn.dataset.role;
      openColorPickerRole = openColorPickerRole === r ? null : r;
      renderOverview();
    };
  });

  viewEl.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      openColorPickerRole = null;
    });
  });

  viewEl.querySelectorAll('[data-chart-mode]').forEach(btn => {
    btn.onclick = () => {
      chartMode = btn.dataset.chartMode;
      hoveredSliceCat = null;
      hoveredTrendMonth = null;
      renderOverview();
    };
  });

  const clearFilterBtn = document.getElementById('donut-clear-filter');
  if (clearFilterBtn) {
    clearFilterBtn.onclick = () => {
      selectedCategoryFilter = 'all';
      hoveredSliceCat = null;
      renderOverview();
    };
  }

  viewEl.querySelectorAll('[data-select-cat]').forEach(btn => {
    btn.onclick = () => toggleCategoryFilter(btn.dataset.selectCat);
  });

  viewEl.querySelectorAll('.donut-slice').forEach(slice => {
    slice.addEventListener('mouseenter', () => {
      hoveredSliceCat = slice.dataset.cat;
      viewEl.querySelectorAll('.donut-slice, .donut-legend-item').forEach(el => {
        const match = el.dataset.cat === hoveredSliceCat;
        el.classList.toggle('is-hi', match);
        el.classList.toggle('is-dim', !match);
      });
    });
    slice.addEventListener('mouseleave', () => {
      hoveredSliceCat = null;
      renderOverview();
    });
    slice.addEventListener('click', e => {
      e.stopPropagation();
      toggleCategoryFilter(slice.dataset.cat);
    });
  });

  viewEl.querySelectorAll('.trend-chip').forEach(chip => {
    chip.onclick = () => {
      selectedCategoryFilter = chip.dataset.trendCat;
      hoveredSliceCat = selectedCategoryFilter === 'all' ? null : selectedCategoryFilter;
      renderOverview();
    };
  });

  viewEl.querySelectorAll('.trend-col').forEach(col => {
    col.addEventListener('mouseenter', () => {
      hoveredTrendMonth = col.dataset.ym;
      renderOverview();
    });
    col.onclick = () => {
      selectedCategoryMonth = col.dataset.ym;
      hoveredTrendMonth = col.dataset.ym;
      renderOverview();
    };
  });

  const chartCardEl = viewEl.querySelector('.overview-chart-card');
  if (chartCardEl) {
    chartCardEl.onclick = e => {
      if (selectedCategoryFilter === 'all') return;
      const clickedInteractive = e.target.closest(
        '.donut-slice, .donut-legend-item, .donut-detail-btn, .donut-clear-filter, .trend-chip, .trend-col, .chart-mode-btn, .month-nav-btn, .month-nav-label'
      );
      if (clickedInteractive) return;
      selectedCategoryFilter = 'all';
      hoveredSliceCat = null;
      renderOverview();
    };
  }

  const prevBtn = document.getElementById('cat-month-prev');
  if (prevBtn) {
    prevBtn.onclick = () => {
      selectedCategoryMonth = shiftMonth(selectedCategoryMonth, -1);
      renderOverview();
    };
  }

  const nextBtn = document.getElementById('cat-month-next');
  if (nextBtn) {
    nextBtn.onclick = () => {
      if (selectedCategoryMonth < maxMonth) {
        selectedCategoryMonth = shiftMonth(selectedCategoryMonth, 1);
        renderOverview();
      }
    };
  }

  const resetBtn = document.getElementById('cat-month-reset');
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (selectedCategoryMonth !== currentMonth) {
        selectedCategoryMonth = currentMonth;
        renderOverview();
      }
    };
  }
}
