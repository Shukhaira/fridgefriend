'use strict';
/* Pure rules: dates, food matching, urgency, recipe ranking, waste totals. No page code here. */

const pad = n => String(n).padStart(2, '0');
const isoDay = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayNumber = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const daysLeft = (item, today = isoDay()) => dayNumber(item.date) - dayNumber(today);
const showDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, {day:'numeric', month:'short', ...(y !== new Date().getFullYear() && {year:'numeric'})}); };

// "Organic cherry tomatoes" -> "tomatoes". The longest matching word wins.
const NAMES = [...Object.entries(FOODS).map(([k, f]) => [f[0].toLowerCase(), k]), ...Object.entries(ALIAS)].sort((a, b) => b[0].length - a[0].length);
function foodKey(name) {
  const n = ' ' + name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  return NAMES.find(([w]) => n.includes(' ' + w + ' '))?.[1] || null;
}
// Suggested days in a place. known:false means there is no guide for this food; days 0 means the place does not suit it.
function guide(name, place) {
  const f = FOODS[foodKey(name)];
  return f ? {known:true, days:f[PLACES[place][1]], kind:f[6]} : {known:false, days:{fridge:5, freezer:90, pantry:30}[place], kind:'best'};
}

// 0 = use first (tomorrow or sooner), 1 = this week, 2 = later
const shelf = d => d <= 1 ? 0 : d <= 7 ? 1 : 2;
const SHELVES = ['Use first', 'This week', 'Later'];
// A use-by date is about safety, so food past it is never offered for cooking
const unsafe = (item, today) => item.kind === 'use' && daysLeft(item, today) < 0;

function advice(item, today) {
  const d = daysLeft(item, today);
  if (d >= 0) return '';
  return item.kind === 'use' ? 'Past its use-by date. Do not eat it.' : 'Past best before. Often still fine: check look, smell and taste.';
}

function rankRecipes(items, today) {
  const usable = items.filter(i => !unsafe(i, today));
  return RECIPES.map(r => {
    const have = {}; let score = 0;
    for (const k of r.needs) {
      const hit = usable.filter(i => i.food === k).sort((a, b) => a.date.localeCompare(b.date))[0];
      if (hit) { have[k] = hit; const s = shelf(daysLeft(hit, today)); score += [6, 3, 1][s]; }
    }
    const n = Object.keys(have).length;
    return {...r, have, missing:r.needs.filter(k => !have[k]), score:score + n / r.needs.length * 4};
  }).filter(r => Object.keys(r.have).length).sort((a, b) => b.score - a.score || a.min - b.min);
}

function monthTotals(log, back = 5) {
  const now = new Date(), out = [];
  for (let i = back; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1), key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, l = log.filter(e => e.date.startsWith(key));
    const sum = r => l.filter(e => e.result === r).reduce((a, e) => a + (e.price || 0), 0);
    out.push({key, label:d.toLocaleDateString(undefined, {month:'short'}), used:l.filter(e => e.result === 'used').length, binned:l.filter(e => e.result === 'binned').length, saved:sum('used'), lost:sum('binned')});
  }
  return out;
}
// "2,49" or "2.49" -> 249. Empty is 0, unreadable is NaN.
const parsePrice = s => { s = String(s).trim(); return !s ? 0 : /^\d{1,6}([.,]\d{1,2})?$/.test(s) ? Math.round(Number(s.replace(',', '.')) * 100) : NaN; };
