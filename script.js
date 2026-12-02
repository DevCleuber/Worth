'use strict';
const KEY = 'contas.v1';
let db = { tx: [], budgets: {} };
try { db = Object.assign(db, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };

let view = 'month', cur = new Date(), editId = null, type = 'out';
cur.setHours(12, 0, 0, 0);

const $ = s => document.querySelector(s);
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const mkey = d => iso(d).slice(0, 7);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const addMonths = (s, n) => {
  const d = parse(s), day = d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  t.setDate(Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  return iso(t);
};
const sum = (list, f) => list.filter(f).reduce((a, t) => a + t.amount, 0);

function inPeriod(t) {
  if (view === 'day') return t.date === iso(cur);
  if (view === 'month') return t.date.slice(0, 7) === mkey(cur);
  return t.date.slice(0, 4) === String(cur.getFullYear());
}

function label() {
  if (view === 'day') return cur.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
  if (view === 'month') return cur.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return String(cur.getFullYear());
}

function summary(list) {
  const inn = sum(list, t => t.type === 'in' && t.paid);
  const out = sum(list, t => t.type === 'out' && t.paid);
  const toIn = sum(list, t => t.type === 'in' && !t.paid);
  const toOut = sum(list, t => t.type === 'out' && !t.paid);
  return `<div class="hero"><small>Saldo realizado</small><div class="big">${brl(inn - out)}</div>
    <div class="two"><div><small>Recebido</small><b>${brl(inn)}</b></div><div><small>Pago</small><b>${brl(out)}</b></div></div></div>
    <div class="pending"><span>A receber ${brl(toIn)}</span><span>A pagar ${brl(toOut)}</span></div>`;
}

function budgetCard(list) {
  const k = mkey(cur), b = db.budgets[k] || 0;
  if (!b) return `<button class="budget" data-budget><b>Definir meta de gastos do mês</b><small>Quanto você pode separar para gastar</small></button>`;
  const spent = sum(list, t => t.type === 'out'), pct = Math.min(100, spent / b * 100), left = b - spent;
  return `<button class="budget" data-budget><div class="top"><span>Meta de gastos</span><b>${brl(spent)} / ${brl(b)}</b></div>
    <div class="bar ${left < 0 ? 'over' : ''}"><i style="width:${pct}%"></i></div>
    <small>${left >= 0 ? 'Ainda pode gastar ' + brl(left) : 'Passou da meta em ' + brl(-left)}</small></button>`;
}

function itemHTML(t) {
  return `<div class="item ${t.type} ${t.paid ? 'done' : ''}" data-id="${t.id}">
    <button class="ck" data-ck="${t.id}" aria-label="Marcar">${t.paid ? '✓' : ''}</button>
    <button class="t" data-edit="${t.id}"><b>${esc(t.desc)}</b><small>${t.paid ? (t.type === 'in' ? 'Recebido' : 'Pago') : (t.type === 'in' ? 'A receber' : 'A pagar')}</small></button>
    <span class="v">${t.type === 'out' ? '−' : '+'}${brl(t.amount)}</span></div>`;
}

function render() {
  $('#label').textContent = label();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  const m = $('#main');
  if (view === 'year') {
    const y = cur.getFullYear(), now = mkey(new Date());
    const list = db.tx.filter(inPeriod);
    let h = summary(list);
    for (let i = 0; i < 12; i++) {
      const k = y + '-' + String(i + 1).padStart(2, '0'), l = db.tx.filter(t => t.date.slice(0, 7) === k);
      const inn = sum(l, t => t.type === 'in'), out = sum(l, t => t.type === 'out');
      const name = new Date(y, i, 1).toLocaleDateString('pt-BR', { month: 'long' });
      h += `<button class="mrow ${k === now ? 'cur' : ''}" data-m="${i}"><span class="n">${name}<small>+${brl(inn)} · −${brl(out)}</small></span><span class="s">${brl(inn - out)}</span></button>`;
    }
    m.innerHTML = h; return;
  }
  const list = db.tx.filter(inPeriod).sort((a, b) => a.date.localeCompare(b.date));
  let h = summary(list);
  if (view === 'month') h += budgetCard(list);
  if (!list.length) h += `<div class="empty">Nada lançado ${view === 'day' ? 'neste dia' : 'neste mês'}.<br>Toque em + para adicionar.</div>`;
  else if (view === 'day') h += list.map(itemHTML).join('');
  else {
    let last = '';
    list.forEach(t => {
      if (t.date !== last) { last = t.date; h += `<div class="dayh" data-d="${t.date}">${parse(t.date).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })}</div>`; }
      h += itemHTML(t);
    });
  }
  m.innerHTML = h;
}

function move(n) {
  if (view === 'day') cur.setDate(cur.getDate() + n);
  else if (view === 'month') cur.setMonth(cur.getMonth() + n, 1);
  else cur.setFullYear(cur.getFullYear() + n, cur.getMonth(), 1);
  render();
}

function setType(t) {
  type = t;
  document.querySelectorAll('#typeSeg button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  $('#paidLabel').textContent = t === 'out' ? 'Já paguei' : 'Já recebi';
}

function openSheet(id, prefill) {
  editId = id || null;
  const t = id ? db.tx.find(x => x.id === id) : null;
  $('#sheetTitle').textContent = t ? 'Editar lançamento' : 'Novo lançamento';
  setType(t ? t.type : 'out');
  $('#desc').value = t ? t.desc : (prefill ? prefill.desc : '');
  $('#amount').value = t ? t.amount : (prefill ? prefill.amount : '');
  $('#date').value = t ? t.date : (view === 'day' ? iso(cur) : (mkey(cur) === mkey(new Date()) ? iso(new Date()) : mkey(cur) + '-01'));
  $('#paid').checked = t ? t.paid : false;
  $('#repeat').value = '0';
  $('#repeatRow').classList.toggle('hidden', !!t);
  $('#editActions').classList.toggle('hidden', !t);
  const seen = {};
  db.tx.slice().reverse().forEach(x => { if (!seen[x.desc.toLowerCase()]) seen[x.desc.toLowerCase()] = x; });
  $('#descs').innerHTML = Object.values(seen).map(x => `<option value="${esc(x.desc)}">`).join('');
  $('#sheet').classList.remove('hidden');
}
const closeSheet = () => $('#sheet').classList.add('hidden');

function saveTx() {
  const desc = $('#desc').value.trim(), amount = parseFloat(String($('#amount').value).replace(',', '.')), date = $('#date').value;
  if (!desc || !(amount > 0) || !date) { alert('Preencha descrição, valor e data.'); return; }
  const paid = $('#paid').checked;
  if (editId) {
    Object.assign(db.tx.find(x => x.id === editId), { type, desc, amount, date, paid });
  } else {
    const n = $('#repeat').value === '1' ? Math.max(2, Math.min(60, parseInt($('#times').value) || 12)) : 1;
    for (let i = 0; i < n; i++) db.tx.push({ id: uid(), type, desc, amount, date: addMonths(date, i), paid: i === 0 ? paid : false });
  }
  save(); closeSheet(); cur = parse(date); render();
}

document.addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let el;
  if ((el = q('[data-ck]'))) { const t = db.tx.find(x => x.id === el.dataset.ck); t.paid = !t.paid; save(); render(); }
  else if ((el = q('[data-edit]'))) openSheet(el.dataset.edit);
  else if ((el = q('[data-m]'))) { cur.setMonth(+el.dataset.m, 1); view = 'month'; render(); }
  else if ((el = q('[data-d]'))) { cur = parse(el.dataset.d); view = 'day'; render(); }
  else if (q('[data-budget]')) {
    const k = mkey(cur), v = prompt('Quanto você pode gastar neste mês? (R$)', db.budgets[k] || '');
    if (v !== null) { const n = parseFloat(v.replace(',', '.')); if (n > 0) db.budgets[k] = n; else delete db.budgets[k]; save(); render(); }
  }
  else if ((el = q('#tabs button'))) { view = el.dataset.v; render(); }
});
$('#prev').onclick = () => move(-1);
$('#next').onclick = () => move(1);
$('#label').onclick = () => { cur = new Date(); cur.setHours(12); render(); };
$('#fab').onclick = () => openSheet();
$('#cancel').onclick = closeSheet;
$('.backdrop').onclick = closeSheet;
$('#save').onclick = saveTx;
document.querySelectorAll('#typeSeg button').forEach(b => b.onclick = () => setType(b.dataset.t));
$('#repeat').onchange = () => { $('#times').style.display = $('#repeat').value === '1' ? '' : 'none'; };
$('#times').style.display = 'none';
$('#desc').addEventListener('change', () => {
  const d = $('#desc').value.trim().toLowerCase();
  const last = db.tx.slice().reverse().find(x => x.desc.toLowerCase() === d);
  if (last && !editId) { if (!$('#amount').value) $('#amount').value = last.amount; setType(last.type); }
});
$('#dup').onclick = () => { const t = db.tx.find(x => x.id === editId); closeSheet(); setTimeout(() => { openSheet(null, t); setType(t.type); }, 50); };
$('#del').onclick = () => { if (confirm('Excluir este lançamento?')) { db.tx = db.tx.filter(x => x.id !== editId); save(); closeSheet(); render(); } };

render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js'));
