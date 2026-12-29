'use strict';
/* The page: views, forms and events */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const opts = (sel, l) => l.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const VIEWS = ['kitchen', 'recipes', 'shopping', 'report'];
const ui = {place:'fridge', q:'', sort:'date', drawer:null, draft:null};
let fridge = null, ready = false, toastTimer;

const all = () => Object.values(data.items);
const byDate = l => l.sort((a, b) => a.date.localeCompare(b.date) || a.created - b.created);
const log = () => Object.values(data.log);
const shop = () => Object.values(data.shop).sort((a, b) => a.created - b.created);
const cur = () => data.meta.app?.cur || 'EUR';
const money = c => new Intl.NumberFormat(undefined, {style:'currency', currency:cur()}).format(c / 100);
const view = () => VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'kitchen';
const foodName = k => FOODS[k][0];

function toast(msg, undo) {
  const el = $('#toast'); el.innerHTML = `<span>${esc(msg)}</span><button type="button">${undo ? 'Undo' : 'Close'}</button>`;
  el.lastChild.onclick = () => { el.classList.remove('on'); undo?.(); };
  el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), undo ? 8000 : 5000);
}

/* ---------- Motion ---------- */
// Sets a headline and lets its words rise into place, only when the text changed
function headline(text) { const h = $('#head'); if (h.dataset.t === text) return; h.dataset.t = text; h.innerHTML = text.split(' ').map((w, i) => `<span class="wd"><i style="--i:${i}">${esc(w)}</i></span>`).join(' '); }
let shown = '', enterTimer;
function arrive() {                       // plays once when a page or storage place opens
  if (calm) return;
  const p = $('#page'); p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter');
  p.querySelectorAll('.cols > *, .rg, ul, .bigs').forEach(g => [...g.querySelectorAll('.sect,.it,.rk,.ln,.mo,.br,.rc,.bigs div')].forEach((e, i) => e.style.setProperty('--i', i)));
  p.querySelectorAll('.bigs div').forEach((e, i) => e.style.setProperty('--i', i));
  p.querySelectorAll('[data-n]').forEach(e => { const to = +e.dataset.n, f = e.dataset.m ? money : String, t = performance.now(); (function step(at) { const k = Math.min(1, Math.max(0, (at - t) / 1000)); e.textContent = f(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1 && e.isConnected) requestAnimationFrame(step); })(t); });
  clearTimeout(enterTimer); enterTimer = setTimeout(() => p.classList.remove('enter'), 1700);
}
// Rows slide to their new place after a change; a finished one leaves the page
function glide(change, how) {
  if (calm) return change();
  const at = new Map([...document.querySelectorAll('#page [data-k]')].map(e => [e.dataset.k, [e.getBoundingClientRect(), e]]));
  change();
  const left = new Set(at.keys()), key = e => e.dataset.k;
  document.querySelectorAll('#page [data-k]').forEach(e => { left.delete(key(e)); const o = at.get(key(e)), n = e.getBoundingClientRect();
    if (!o) e.animate([{opacity:0, transform:'translateY(-20px) scale(.97)'}, {opacity:1, transform:'none'}], {duration:420, easing:'cubic-bezier(.2,.85,.25,1)'});
    else if (Math.abs(o[0].top - n.top) > 1) e.animate([{transform:`translateY(${o[0].top - n.top}px)`}, {transform:'none'}], {duration:480, easing:'cubic-bezier(.2,.85,.25,1)'}); });
  if (how && left.size <= 6) left.forEach(k => { const [r, e] = at.get(k); if (r.bottom < 0 || r.top > innerHeight) return; const g = e.cloneNode(true); g.classList.add('ghost'); g.inert = true; g.removeAttribute('data-k'); g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, {left:r.left + 'px', top:r.top + 'px', width:r.width + 'px', height:r.height + 'px'}); document.body.append(g);
    g.animate([{transform:'none', opacity:1}, {transform:how === 'binned' ? 'translateY(120px) rotate(5deg) scale(.9)' : 'translateX(160px) scale(.96)', opacity:0}], {duration:460, easing:'cubic-bezier(.5,0,.8,.5)', fill:'forwards'}).onfinish = () => g.remove(); });
}
function pill() { const a = $('#nav [aria-current]'), p = $('#pill'); if (a) { p.style.width = a.offsetWidth + 'px'; p.style.transform = `translateX(${a.offsetLeft}px)`; } }
function onScroll() { const s = $('#stage'), p = Math.min(1, scrollY / Math.max(1, s.offsetHeight - 28)); fridge?.setScroll(p); if (!calm) { $('#intro').style.transform = `translateY(${-p * 90}px)`; $('#intro').style.opacity = Math.max(0, 1 - p * 1.7); } }

/* ---------- Drawing ---------- */
function draw() {
  if (!ready) return;
  const v = view();
  document.querySelectorAll('#nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#stage').dataset.v = v; $('#places').hidden = $('#cta').hidden = v !== 'kitchen'; fridge?.go(v); pill();
  drawStage(); if (v !== 'kitchen') heroText(v);
  $('#page').innerHTML = {kitchen, recipes, shopping, report}[v]();
  const key = v + (v === 'kitchen' ? ui.place : ''); if (shown !== key) { shown = key; arrive(); }
}
function refresh() {                      // keeps the cursor in place when data arrives from someone else
  const a = document.activeElement, id = $('#page').contains(a) && a.id, val = id && a.value, at = id && a.selectionStart;
  draw();
  const b = id && document.getElementById(id); if (b && !$('#drawer').contains(b)) { if (b.type !== 'checkbox') b.value = val; b.focus(); try { b.setSelectionRange(at, at); } catch {} }
}

function heroText(v) {
  const m = monthTotals(log(), 0)[0], n = m.used + m.binned, r = rankRecipes(all()), buy = shop().filter(x => !x.done).length;
  const [h, s] = {recipes:['Cook what needs eating', r.length ? 'Recipes that use up the most urgent food come first. Food past its use-by date is left out.' : 'Add food to your kitchen to get ideas.'],
    shopping:['Buy only what you need', buy ? `${plural(buy, 'item')} to buy.` : 'Nothing left to buy.'], report:[n ? `You used ${Math.round(m.used / n * 100)}% of your food` : 'Your waste report', n ? `This month: ${plural(m.used, 'item')} used, ${m.binned} binned.` : 'Mark food as used or binned to see your progress.']}[v];
  headline(h); $('#sub').textContent = s;
}
function drawStage() {
  const items = all(), first = byDate(items.filter(i => shelf(daysLeft(i)) === 0)), can = first.filter(i => !unsafe(i));
  if (view() === 'kitchen') headline(!items.length ? 'Your kitchen is empty' : first.length ? `Use ${plural(first.length, 'thing')} first` : 'Nothing is about to go off');
  const names = first.slice(0, 3).map(i => i.name), more = first.length - names.length;
  $('#sub').textContent = !items.length ? 'Add what you have at home and see at a glance what to eat next.' : first.length ? `${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}. Due by tomorrow or already past the date.` : `Next up: ${byDate(items)[0].name}, ${showDate(byDate(items)[0].date)}.`;
  $('#cta').innerHTML = (can.length ? '<button type="button" class="pri" data-act="go" data-id="recipes">Find a recipe</button>' : '<button type="button" class="pri" data-act="new">Add food</button>') + '<button type="button" class="sec" data-act="list">See the list</button>';
  $('#places').innerHTML = Object.entries(PLACES).map(([k, p]) => `<button type="button" data-act="place" data-id="${k}" aria-pressed="${ui.place === k}">${p[0]} ${items.filter(i => i.place === k).length}</button>`).join('');
  const where = view() === 'kitchen' ? ui.place : 'fridge', here = byDate(items.filter(i => i.place === where));
  fridge?.update(here.map(i => ({id:i.id, shelf:shelf(daysLeft(i)), shape:FOODS[i.food]?.[1] || 'jar', color:FOODS[i.food]?.[2] || '#c0a4ab'})), where);
  if (fridge) { const box = $('#labels'); if (!box.children.length) { box.innerHTML = '<span></span><span></span><span></span>'; fridge.setLabels([...box.children]); }
    SHELVES.forEach((s, k) => { const n = here.filter(i => shelf(daysLeft(i)) === k).length; box.children[k].textContent = `${s}: ${n}`; box.children[k].className = k === 0 && n ? 'now' : ''; }); }
}

function leftBox(i) {
  const d = daysLeft(i), s = shelf(d), far = d > 60;
  return `<div class="left ${s === 0 ? 'hot' : d <= 3 ? 'soon' : ''}">${d === 0 ? '<b>0</b>today' : far ? `<b>${Math.round(d / 30)}</b>months` : `<b>${Math.abs(d)}</b>${Math.abs(d) === 1 ? 'day' : 'days'}${d < 0 ? ' over' : ''}`}</div>`;
}
function rows() {
  const q = ui.q.trim().toLowerCase(), l = byDate(all().filter(i => i.place === ui.place && (!q || i.name.toLowerCase().includes(q))));
  if (ui.sort === 'name') l.sort((a, b) => a.name.localeCompare(b.name));
  if (!l.length) return `<div class="empty"><p>${q ? 'No food matches your search here.' : `Your ${PLACES[ui.place][0].toLowerCase()} is empty. Add the first item to start tracking it.`}</p>${q ? '' : '<button type="button" class="pri" data-act="new">Add food</button>'}</div>`;
  const line = i => { const a = advice(i); return `<li class="it" data-k="${esc(i.id)}">${leftBox(i)}<button type="button" class="nm" data-act="edit" data-id="${esc(i.id)}"><strong>${esc(i.name)}</strong><small class="${a ? 'warn' : ''}">${esc(a || [i.qty, (i.kind === 'use' ? 'use by ' : 'best before ') + showDate(i.date)].filter(Boolean).join(', '))}</small></button>
    <div class="row"><button type="button" class="sec" data-act="used" data-id="${esc(i.id)}" aria-label="Used ${esc(i.name)}">Used</button><button type="button" class="sec" data-act="binned" data-id="${esc(i.id)}" aria-label="Binned ${esc(i.name)}">Binned</button></div></li>`; };
  if (ui.sort === 'name') return `<ul>${l.map(line).join('')}</ul>`;
  return SHELVES.map((s, k) => { const g = l.filter(i => shelf(daysLeft(i)) === k); return g.length ? `<div class="sect"><h3>${s}</h3><span class="note">${['Tomorrow or sooner', 'Within 7 days', 'More than a week'][k]}</span></div><ul>${g.map(line).join('')}</ul>` : ''; }).join('');
}
function kitchen() {
  const r = rankRecipes(all()).slice(0, 4), m = monthTotals(log(), 0)[0], n = m.used + m.binned;
  return `<div class="cols"><section><h2 class="t">In your ${PLACES[ui.place][0].toLowerCase()}</h2>
    ${demo ? '<p class="note" style="margin-top:6px">This is a sample kitchen with made-up food and prices.</p><button type="button" class="sec" data-act="empty" style="margin-top:10px">Start with my own kitchen</button>' : ''}
    <div class="tools"><input class="fld" id="q" type="search" placeholder="Search food" aria-label="Search food" value="${esc(ui.q)}"><select class="fld" id="sort" aria-label="Sort by">${opts(ui.sort, [['date', 'By date'], ['name', 'By name']])}</select></div><div id="rows">${rows()}</div></section>
  <aside class="side"><section><h3>Cook these first</h3>${r.length ? r.map(x => `<button type="button" class="rc" data-act="recipe" data-id="${x.id}"><strong>${esc(x.name)}</strong><small>${x.min} minutes, uses your ${esc(Object.values(x.have).map(i => i.name.toLowerCase()).join(', '))}</small></button>`).join('') : '<p class="note">Add some food to get recipe ideas.</p>'}</section>
  <section><h3>This month</h3>${n ? `<div class="meter" role="img" aria-label="${m.used} used, ${m.binned} binned"><b style="width:${m.used / n * 100}%"></b></div><p>${plural(m.used, 'item')} used, ${m.binned} binned${m.lost ? `, worth ${esc(money(m.lost))}` : ''}.</p>` : '<p class="note">Mark food as used or binned to see your progress.</p>'}</section></aside></div>`;
}

function recipes() {
  const l = rankRecipes(all());
  return `<h2 class="t">Best matches</h2>
  ${l.length ? `<div class="rg">${l.map((r, i) => `<article class="rk ${i < 3 ? 'top' : ''}"><h3>${esc(r.name)}</h3><p class="note">${r.min} minutes, serves ${r.serves}</p><ul class="need">${r.needs.map(k => { const h = r.have[k], u = h && shelf(daysLeft(h)) === 0; return `<li class="${h ? u ? 'urgent' : 'have' : ''}">${esc(foodName(k))}${u ? ', use first' : h ? '' : ', missing'}</li>`; }).join('')}</ul><button type="button" class="${i < 3 ? 'pri' : 'sec'}" data-act="recipe" data-id="${r.id}">View recipe</button></article>`).join('')}</div>` : '<div class="empty"><p>Add food to your kitchen and matching recipes appear here.</p><button type="button" class="pri" data-act="new">Add food</button></div>'}`;
}

function shopping() {
  const l = shop(), done = l.filter(x => x.done).length, listed = new Set([...l, ...all()].map(x => x.food || foodKey(x.name) || x.name.toLowerCase()));
  const again = [...new Map(log().filter(e => e.result === 'used' && e.food !== 'leftovers').sort((a, b) => b.date.localeCompare(a.date)).map(e => [e.food || e.name.toLowerCase(), e.name]))].filter(([k]) => !listed.has(k)).slice(0, 6);
  return `<div class="cols"><section><h2 class="t">Your list</h2><form class="add" id="addshop"><input class="fld" id="s-name" maxlength="60" placeholder="What do you need?" aria-label="Item to buy" list="foods" autocomplete="off"><button class="pri">Add</button></form>${foodsList()}
  ${l.length ? `<ul>${l.map(x => { const at = all().filter(i => i.food && i.food === foodKey(x.name) && !unsafe(i)); return `<li data-k="${esc(x.id)}" class="ln ${x.done ? 'done' : ''}"><input type="checkbox" class="ck" id="c-${esc(x.id)}" data-shop="${esc(x.id)}"${x.done ? ' checked' : ''}><label for="c-${esc(x.id)}">${esc(x.name)}${at.length && !x.done ? `<br><span class="note">You still have ${esc(at[0].name.toLowerCase())}${at[0].qty ? ', ' + esc(at[0].qty) : ''}</span>` : ''}</label><button type="button" class="sec" data-act="unshop" data-id="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">Remove</button></li>`; }).join('')}</ul>
    ${done ? `<div class="row" style="margin-top:20px"><button type="button" class="pri" data-act="putaway">Put away ${plural(done, 'bought item')}</button></div><p class="note" style="margin-top:10px;max-width:60ch">This adds them to your kitchen with a suggested date. Check each date against the package.</p>` : ''}` : '<div class="empty"><p>Your list is empty. Add items here, or from a recipe that is missing something.</p></div>'}</section>
  <aside class="side"><h3>Buy again</h3><p class="note">Food you used up and no longer have.</p>${again.length ? again.map(([, n]) => `<div class="br" style="align-items:center"><span>${esc(n)}</span><button type="button" class="sec" data-act="buy" data-id="${esc(n)}" aria-label="Add ${esc(n)} to the list">Add</button></div>`).join('') : '<p style="margin-top:10px">Nothing to restock right now.</p>'}</aside></div>`;
}

function report() {
  const months = monthTotals(log()), m = months[5], top = Math.max(1, ...months.map(x => x.used + x.binned));
  const by = {}; log().filter(e => e.result === 'binned').forEach(e => { const k = e.food ? foodName(e.food) : e.name; by[k] ||= [0, 0]; by[k][0]++; by[k][1] += e.price || 0; });
  const worst = Object.entries(by).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, 6), lost = months.reduce((a, x) => a + x.lost, 0);
  if (!log().length) return '<div class="empty"><p>Nothing to report yet. When you mark food as used or binned, your progress shows here.</p></div>';
  return `<div class="row"><h2 class="t gr">Last six months</h2><select class="fld" id="cur" aria-label="Currency" style="width:auto">${opts(cur(), CURRENCIES.map(c => [c, c]))}</select><button type="button" class="sec" data-act="csv">Export CSV</button></div>
  <div class="bigs"><div><b data-n="${m.used}">${m.used}</b>used this month</div><div><b data-n="${m.binned}" class="${m.binned ? 'warn' : ''}">${m.binned}</b>binned this month</div><div><b data-n="${lost}" data-m="1">${esc(money(lost))}</b>binned in 6 months</div></div>
  <div class="cols"><section><h3 style="margin-bottom:8px">Used and binned by month</h3>${months.map(x => `<div class="mo"><span>${esc(x.label)}</span><i>${x.used ? `<b style="width:${x.used / top * 100}%"></b>` : ''}${x.binned ? `<b class="x" style="width:${x.binned / top * 100}%"></b>` : ''}</i><span>${x.used} used, <span class="warn">${x.binned} binned</span></span></div>`).join('')}<p class="note" style="margin-top:8px">Orange is food you binned.</p></section>
  <aside class="side"><h3>Binned most often</h3>${worst.length ? worst.map(([k, [c, p]]) => `<div class="br"><span>${esc(k)}</span><b>${c} ${c === 1 ? 'time' : 'times'}${p ? `, ${esc(money(p))}` : ''}</b></div>`).join('') + `<p style="margin-top:14px">Try buying less ${esc(worst[0][0].toLowerCase())}${FOODS[foodKey(worst[0][0])]?.[4] ? ', or freeze part of it early' : ' at a time'}.</p>` : '<p class="note">Nothing binned. Well done.</p>'}</aside></div>`;
}

/* ---------- Drawer: food form and recipe ---------- */
const foodsList = () => `<datalist id="foods">${Object.values(FOODS).map(f => `<option value="${esc(f[0])}">`).join('')}</datalist>`;
function openDrawer(kind, draft) { ui.drawer = kind; ui.draft = draft; drawDrawer(); if (kind) $('#drawer').querySelector('input,button')?.focus({preventScroll:true}); }
function drawDrawer() {
  const on = !!ui.drawer; document.body.classList.toggle('open', on);
  for (const s of ['#bar', 'main']) $(s).inert = on;
  if (ui.drawer === 'food') foodForm(); if (ui.drawer === 'recipe') recipeView();
}
const newFood = () => ({id:uid(), old:false, name:'', place:ui.place, qty:'', date:isoDay(5), kind:'best', price:'', touched:false, created:Date.now()});
function foodForm() {
  const d = ui.draft;
  $('#drawer').innerHTML = `<div class="hd"><h2>${d.old ? 'Edit food' : 'Add food'}</h2><button type="button" class="sec" data-act="close">Cancel</button></div><div class="bd"><form id="form" novalidate autocomplete="off">
    <label class="f">Food<input class="fld" id="f-name" maxlength="60" list="foods" placeholder="Milk" value="${esc(d.name)}"></label>${foodsList()}
    <div class="f">Where is it?<div class="seg" id="seg-place">${Object.entries(PLACES).map(([k, p]) => `<button type="button" data-act="f-place" data-id="${k}" aria-pressed="${d.place === k}">${p[0]}</button>`).join('')}</div></div>
    <div class="f">Date on the package<div class="seg" id="seg-kind"><button type="button" data-act="f-kind" data-id="best" aria-pressed="${d.kind === 'best'}">Best before</button><button type="button" data-act="f-kind" data-id="use" aria-pressed="${d.kind === 'use'}">Use by</button></div>
      <input class="fld" id="f-date" type="date" aria-label="Date" value="${esc(d.date)}"><div class="row">${[[3, '+3 days'], [7, '+1 week'], [30, '+1 month']].map(([n, t]) => `<button type="button" class="sec" data-act="f-plus" data-id="${n}">${t}</button>`).join('')}</div><p class="note" id="guide" role="status" style="font-weight:400"></p></div>
    <div class="two"><label class="f">Quantity<input class="fld" id="f-qty" maxlength="24" placeholder="1 l" value="${esc(d.qty)}"></label><label class="f">Price in ${esc(cur())}, optional<input class="fld" id="f-price" inputmode="decimal" placeholder="0.00" value="${esc(d.price)}"></label></div>
    <p class="warn" id="err" role="alert"></p>
    ${d.old ? `<div class="row"><button type="button" class="sec" data-act="tolist">Add to shopping list</button><button type="button" class="sec" data-act="delete">Delete entry</button></div>` : ''}
  </form></div><div class="ft"><button type="submit" form="form" class="pri">${d.old ? 'Save changes' : 'Add food'}</button></div>`;
  suggest();
}
function suggest() {                      // proposes a date until the person sets one
  const d = ui.draft, p = PLACES[d.place][0].toLowerCase(), el = $('#guide');
  if (!d.name.trim()) return el.textContent = 'Type a food to get a suggested date.';
  const g = guide(d.name, d.place);
  if (!d.touched && g.days) { d.date = isoDay(g.days); d.kind = g.kind; $('#f-date').value = d.date; press('#seg-kind', d.kind); }
  el.textContent = !g.known ? 'No guide for this food. Use the date on the package.' : !g.days ? `Not usually kept in the ${p}. Check the package.` : `Rough guide: about ${plural(g.days, 'day')} in the ${p}. The package date always comes first.`;
}
const press = (box, id) => document.querySelectorAll(box + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));

function saveFood() {
  const d = ui.draft, bad = (id, m) => { $('#err').textContent = m; $(id).focus(); }, price = parsePrice(d.price);
  if (!d.name.trim()) return bad('#f-name', 'Enter the name of the food');
  if (!/^\d{4}-\d\d-\d\d$/.test(d.date)) return bad('#f-date', 'Pick a date');
  if (Number.isNaN(price)) return bad('#f-price', 'Enter the price as a number, like 2.49');
  const before = data.items[d.id], item = {id:d.id, name:d.name.trim(), place:d.place, food:foodKey(d.name), date:d.date, kind:d.kind, qty:d.qty.trim(), price, created:d.created};
  write([['items', d.id, item]]); ui.place = d.place; openDrawer(null); glide(draw);
  toast(before ? 'Changes saved' : `${item.name} added`, () => { write([['items', d.id, before || null]]); draw(); });
}

function recipeView() {
  const r = rankRecipes(all()).find(x => x.id === ui.draft.id) || {...RECIPES.find(x => x.id === ui.draft.id), have:{}, missing:RECIPES.find(x => x.id === ui.draft.id).needs}, have = Object.values(r.have);
  $('#drawer').innerHTML = `<div class="hd"><h2>${esc(r.name)}</h2><button type="button" class="sec" data-act="close">Close</button></div><div class="bd" style="display:grid;gap:22px;align-content:start">
    <p class="note">${r.min} minutes, serves ${r.serves}. You also need: ${esc(r.basics.toLowerCase())}.</p>
    ${r.missing.length ? `<div><h3 style="margin-bottom:8px">Missing</h3><p style="margin-bottom:12px">${esc(r.missing.map(foodName).join(', '))}</p><button type="button" class="sec" data-act="missing" data-id="${r.id}">Add to shopping list</button></div>` : '<p><b>You have everything.</b></p>'}
    <div><h3 style="margin-bottom:12px">Method</h3><ol class="steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
    ${have.length ? `<div><h3>Finished cooking?</h3><p class="note">Tick what is completely used up.</p>${have.map(i => `<label class="pick"><input type="checkbox" class="ck" id="k-${esc(i.id)}" data-cook="${esc(i.id)}" checked><span>${esc(i.name)}${i.qty ? ', ' + esc(i.qty) : ''}</span></label>`).join('')}</div>` : ''}</div>
    ${have.length ? '<div class="ft"><button type="button" class="pri" data-act="cooked">Mark as used</button></div>' : ''}`;
}

/* ---------- Actions ---------- */
function finish(ids, result) {            // moves food from the kitchen to the log
  const old = ids.map(id => data.items[id]).filter(Boolean); if (!old.length) return;
  const logs = old.map(i => ({id:uid(), name:i.name, food:i.food, result, price:i.price || 0, date:isoDay()}));
  write([...old.map(i => ['items', i.id, null]), ...logs.map(l => ['log', l.id, l])]); glide(draw, result);
  toast(old.length === 1 ? `${old[0].name} ${result}` : `${old.length} items ${result}`, () => { write([...old.map(i => ['items', i.id, i]), ...logs.map(l => ['log', l.id, null])]); glide(draw); });
}
function addShop(names) {
  const has = new Set(shop().filter(x => !x.done).map(x => x.name.toLowerCase())), add = names.map(n => n.trim()).filter(n => n && !has.has(n.toLowerCase()));
  if (add.length) write(add.map((name, i) => { const id = uid() + i; return ['shop', id, {id, name, done:false, created:Date.now() + i}]; }));
  glide(draw); toast(add.length ? `${add.length === 1 ? add[0] : add.length + ' items'} added to your list` : 'Already on your list');
}
async function csv() {
  const q = s => '"' + String(s ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"', out = [['Date', 'Food', 'Result', 'Price', 'Currency'].map(q).join(',')];
  log().sort((a, b) => a.date.localeCompare(b.date)).forEach(e => out.push([q(e.date), q(e.name), q(e.result), (e.price / 100).toFixed(2), cur()].join(',')));
  const text = '\ufeff' + out.join('\r\n'), file = 'fridgefriend-report.csv';
  if (window.claude?.use) { const dl = await window.claude.use('downloads').catch(() => null); return dl ? dl.save({filename:file, data:text}).then(() => toast('Report exported'), () => toast('The export was cancelled.')) : toast('Downloads are not available in this view.'); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'text/csv'})); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const act = {
  new:() => ready && openDrawer('food', newFood()),
  edit:id => { const i = data.items[id]; if (i) openDrawer('food', {...i, old:true, touched:true, price:i.price ? (i.price / 100).toFixed(2) : ''}); },
  used:id => finish([id], 'used'), binned:id => finish([id], 'binned'),
  place:id => { ui.place = id; ui.q = ''; draw(); $(`#places [data-id=${id}]`).focus({preventScroll:true}); },
  list:() => scrollTo({top:$('#stage').offsetHeight - 40, behavior:calm ? 'auto' : 'smooth'}),
  go:id => { location.hash = id; }, close:() => openDrawer(null),
  empty:() => { startEmpty(); draw(); toast('Your kitchen is ready. Add your first food.'); },
  recipe:id => openDrawer('recipe', {id}),
  missing:id => { const r = rankRecipes(all()).find(x => x.id === id) || {missing:RECIPES.find(x => x.id === id).needs}; addShop(r.missing.map(foodName)); },
  cooked:() => { const ids = [...document.querySelectorAll('[data-cook]:checked')].map(x => x.dataset.cook); openDrawer(null); finish(ids, 'used'); },
  buy:n => addShop([n]),
  tolist:() => addShop([ui.draft.name]),
  delete:() => { const i = data.items[ui.draft.id]; openDrawer(null); if (!i) return; write([['items', i.id, null]]); draw(); toast(`${i.name} deleted`, () => { write([['items', i.id, i]]); draw(); }); },
  unshop:id => { const x = data.shop[id]; write([['shop', id, null]]); glide(draw, 'used'); toast(`${x.name} removed`, () => { write([['shop', id, x]]); draw(); }); },
  putaway:() => { const l = shop().filter(x => x.done), made = l.map((x, i) => { const food = foodKey(x.name), place = ['fridge', 'pantry', 'freezer'].find(p => guide(x.name, p).days) || 'fridge', g = guide(x.name, place), id = uid() + i; return {id, name:x.name, place:food ? place : 'pantry', food, date:isoDay(food ? g.days : 30), kind:g.kind, qty:'', price:0, created:Date.now() + i}; });
    write([...l.map(x => ['shop', x.id, null]), ...made.map(i => ['items', i.id, i])]); draw(); toast(`${plural(l.length, 'item')} put away`, () => { write([...made.map(i => ['items', i.id, null]), ...l.map(x => ['shop', x.id, x])]); draw(); }); },
  'f-place':id => { ui.draft.place = id; press('#seg-place', id); suggest(); },
  'f-kind':id => { ui.draft.kind = id; ui.draft.touched = true; press('#seg-kind', id); },
  'f-plus':n => { ui.draft.date = isoDay(+n); ui.draft.touched = true; $('#f-date').value = ui.draft.date; },
  csv
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act[b.dataset.act](b.dataset.id); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'form') saveFood(); if (e.target.id === 'addshop' && $('#s-name').value.trim()) { addShop([$('#s-name').value]); $('#s-name').value = ''; $('#s-name').focus(); } });
document.addEventListener('input', e => {
  const t = e.target, d = ui.draft;
  if (t.id === 'q') { ui.q = t.value; $('#rows').innerHTML = rows(); }
  else if (t.id === 'sort') { ui.sort = t.value; glide(() => $('#rows').innerHTML = rows()); }
  else if (t.id === 'cur') { write([['meta', 'app', {cur:t.value, started:true}]]); draw(); $('#cur').focus(); }
  else if (t.dataset.shop) { const x = data.shop[t.dataset.shop]; write([['shop', x.id, {...x, done:t.checked}]]); draw(); document.getElementById(t.id)?.focus(); }
  else if (d && t.id.startsWith('f-')) { d[t.id.slice(2)] = t.value; if (t.id === 'f-date') d.touched = true; if (t.id === 'f-name') suggest(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ui.drawer) return openDrawer(null);
  if (/INPUT|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey || ui.drawer || !ready) return;
  if (e.key === 'n') { e.preventDefault(); act.new(); }
  if (e.key === '/' && $('#q')) { e.preventDefault(); $('#q').focus(); }
});
addEventListener('hashchange', () => { scrollTo(0, 0); draw(); });
addEventListener('scroll', onScroll, {passive:true}); addEventListener('resize', () => { pill(); onScroll(); });
document.fonts?.ready.then(pill);
if (!calm && matchMedia('(hover:hover)').matches) {      // recipe cards lean towards the pointer
  document.addEventListener('pointermove', e => { const c = e.target.closest?.('.rk'); if (!c) return; const r = c.getBoundingClientRect(); c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 9 + 'deg'); c.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 9 + 'deg'); }, {passive:true});
  document.addEventListener('pointerout', e => { const c = e.target.closest?.('.rk'); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } });
}

/* ---------- Start ---------- */
fridge = makeFridge($('#gl'), $('#view'));
$('#flat').hidden = !!fridge;
if (fridge) {
  fridge.tip = $('#tip'); fridge.onPick = act.edit;
  fridge.onHover = id => { const i = data.items[id], t = $('#tip'); t.hidden = !i; if (i) { const d = daysLeft(i); t.innerHTML = `<b>${esc(i.name)}</b>${d < 0 ? plural(-d, 'day') + ' past date' : d === 0 ? 'Use today' : plural(d, 'day') + ' left'}`; } };
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => JSON.parse(JSON.stringify(ui)));
const start = s => { if (s?.place) Object.assign(ui, s);
  connect(() => { if (!all().length && !data.meta.app?.started) sample(); ready = true; draw(); drawDrawer(); }, () => { $('#head').textContent = 'Your food did not load'; $('#sub').textContent = 'Check your connection, then reopen the page.'; }); };
hot?.ready ? hot.ready(start) : start(hot?.data);
