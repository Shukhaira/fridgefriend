'use strict';
/* Saving. Opened as a file or website, data lives in this browser (local storage).
   On claude.ai it lives in the page's shared database, so a household sees the same kitchen. */

const COLS = ['items', 'log', 'shop', 'meta'];
const data = {items:{}, log:{}, shop:{}, meta:{}};
const latest = {};                         // last answer from the shared database
let db = null, demo = false, busy = 0, chain = Promise.resolve();
const KEY = 'fridgefriend.data';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const writeLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; } };

// Every change goes through here: a list of [collection, id, document or null to delete]
function write(list) {
  if (demo) {                              // the first change keeps the sample kitchen
    list = [...['items', 'log', 'shop'].flatMap(c => Object.values(data[c]).map(d => [c, d.id, d])), ...list];
    list = [...new Map(list.map(x => [x[0] + '/' + x[1], x])).values()].filter(([c, id, d]) => d || data[c][id]);
    if (!list.some(x => x[0] === 'meta')) list.push(['meta', 'app', {cur:'EUR', started:true}]);
    demo = false;
  }
  for (const [c, id, d] of list) d ? data[c][id] = d : delete data[c][id];
  if (db) {
    busy++;
    chain = chain.then(async () => { for (let k = 0; k < list.length; k += 6) await Promise.all(list.slice(k, k + 6).map(([c, id, d]) => d ? db.doc(c + '/' + id).set(d) : db.doc(c + '/' + id).delete())); })
      .catch(() => toast('That change could not be saved. You may only have view access.'))
      .finally(() => { if (!--busy) { COLS.forEach(c => data[c] = {...latest[c]}); refresh(); } });
  } else if (!writeLocal()) toast('This browser is blocking storage, so changes last until you close the page.');
}
function startEmpty() {
  demo = false; COLS.forEach(c => data[c] = {});
  write([['meta', 'app', {cur:'EUR', started:true}]]);
}

async function connect(ready, failed) {
  const local = () => { Object.assign(data, readLocal()); ready(); };
  if (!window.claude?.use) return local();
  const api = await Promise.race([window.claude.use('db').catch(() => null), new Promise(r => setTimeout(r, 12000, null))]);
  if (!api) { local(); return toast('Shared saving is unavailable here, so changes stay in this browser.'); }
  const seen = new Set(); let on = false;
  const fail = () => { if (on) return toast('Live updates stopped. Reopen the page to see the latest.'); on = true; clearTimeout(timer); failed(); };
  const timer = setTimeout(fail, 15000);
  for (const c of COLS) api.collection(c).onSnapshot(s => {
    if (s.metadata?.fromCache && !s.docs.length) return;
    latest[c] = Object.fromEntries(s.docs.map(d => [d.id, {...d.data()}]));
    seen.add(c);
    if (busy || (demo && !s.docs.length)) return;      // our own writes are applied when they are through
    if (demo) { demo = false; COLS.forEach(k => data[k] = {...latest[k]}); }
    data[c] = {...latest[c]};
    if (on && db) refresh();
    else if (!on && seen.size === COLS.length) { on = true; clearTimeout(timer); db = api; ready(); }
  }, fail);
}

// A believable kitchen, shown until the person changes something or starts empty
function sample() {
  const I = [['Chicken breast','fridge',1,'500 g',649],['Spinach','fridge',0,'1 bag',179],['Natural yoghurt','fridge',-2,'500 g',149],['Mushrooms','fridge',1,'250 g',199],
    ['Feta','fridge',3,'200 g',249],['Milk','fridge',4,'1 l',129],['Red pepper','fridge',4,'2',178],['Broccoli','fridge',2,'1 head',169],['Cucumber','fridge',5,'1',89],['Leftovers: lentil soup','fridge',2,'2 portions',0],
    ['Eggs','fridge',13,'8',289],['Cheddar','fridge',16,'300 g',399],['Butter','fridge',24,'250 g',239],['Carrots','fridge',12,'1 kg',119],['Lemons','fridge',10,'3',129],['Orange juice','fridge',9,'1 l',219],
    ['Frozen peas','freezer',140,'750 g',229],['Bread, sliced','freezer',40,'Half a loaf',189],['Salmon fillets','freezer',6,'2',899],['Ice cream','freezer',45,'500 ml',349],
    ['Bananas','pantry',1,'4',129],['Tomatoes','pantry',2,'6',219],['Potatoes','pantry',14,'2 kg',249],['Onions','pantry',18,'5',129],['Spaghetti','pantry',300,'500 g',129],['Rice','pantry',280,'1 kg',249],['Tinned beans','pantry',420,'3 tins',237],['Oats','pantry',150,'500 g',119]];
  data.items = Object.fromEntries(I.map(([name, place, d, qty, price], i) => { const g = guide(name, place), id = 's' + i; return [id, {id, name, place, food:foodKey(name), date:isoDay(d), kind:g.kind, qty, price, created:i}]; }));
  const names = ['Milk','Salad','Bread','Tomatoes','Yoghurt','Bananas','Leftovers','Cheese','Berries','Chicken breast','Carrots','Fresh herbs'], bins = [4, 4, 3, 2, 2, 1], now = new Date();
  data.log = {};
  bins.forEach((b, m) => { const n = 9 - (m % 2), last = m === 5 ? now.getDate() : 27; for (let k = 0; k < n; k++) { const d = new Date(now.getFullYear(), now.getMonth() - 5 + m, 1 + Math.floor(k / n * last)), id = `l${m}-${k}`, bin = k < b;
    const name = bin ? ['Salad','Bread','Fresh herbs','Berries'][(k + m) % 4] : names[(k * 5 + m) % 12];
    data.log[id] = {id, name, food:foodKey(name), result:bin ? 'binned' : 'used', price:[129, 199, 249, 179, 149][(k + m) % 5], date:`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`}; } });
  data.shop = {p1:{id:'p1', name:'Milk', done:false, created:1}, p2:{id:'p2', name:'Bananas', done:false, created:2}, p3:{id:'p3', name:'Tinned tomatoes', done:true, created:3}};
  demo = true;
}
