'use strict';
// Sales report from a CSV file. The file is read only in this browser.
(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BUSINESSES = ['Slick', 'Coastal Company', 'Website and software services'];
const OWNER = { name: 'THEA CAPITAL', gstin: '33EIBPS6144C4ZE', address: 'Tamil Nadu, India' };

// Report controls
$('#biz').innerHTML = BUSINESSES.map(b => `<option>${esc(b)}</option>`).join('');
const now = new Date(); now.setMonth(now.getMonth() - 1);
$('#month').value = now.toISOString().slice(0, 7);

let head = [], rows = [], show = [], total = [], dateCol = -1;

function parseCSV(text) {
  const out = []; let row = [], f = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x.trim() !== '')) out.push(row); row = []; }
    else f += c;
  }
  row.push(f); if (row.some(x => x.trim() !== '')) out.push(row);
  return out;
}
const num = v => { const s = String(v).replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, ''); return s !== '' && isFinite(s) ? Number(s) : null; };
function toDate(v) {
  v = String(v).trim(); let m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3]);
  if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) return new Date(+(m[3].length === 2 ? '20' + m[3] : m[3]), m[2] - 1, +m[1]);
  const d = new Date(v); return isNaN(d) ? null : d;
}
const money = n => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

$('#file').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const all = parseCSV(r.result);
    $('#err').hidden = true;
    if (all.length < 2) { $('#err').textContent = 'This file has no rows. Check that it is a CSV file with a heading row.'; $('#err').hidden = false; return; }
    head = all[0].map(h => h.trim()); rows = all.slice(1);
    dateCol = head.findIndex(h => /date|time|created/i.test(h));
    show = head.map(h => !/phone|mobile|address|email|lat|lng|longitude|latitude|token|otp/i.test(h));
    total = head.map((h, i) => /amount|total|price|value|gst|tax|commission|fee|fare|subtotal|₹/i.test(h)
                                && rows.some(rw => num(rw[i]) !== null));
    drawCols(); draw();
  };
  r.readAsText(f);
});
['#biz', '#month'].forEach(s => $(s).addEventListener('change', draw));

function drawCols() {
  $('#colbox').hidden = false;
  $('#cols').innerHTML = head.map((h, i) => `<span><label><input type="checkbox" data-s="${i}" ${show[i] ? 'checked' : ''}> ${esc(h || '(no name)')}</label>
    <label class="tot"><input type="checkbox" data-t="${i}" ${total[i] ? 'checked' : ''}> Total</label></span>`).join('');
  $('#cols').querySelectorAll('input').forEach(x => x.addEventListener('change', () => {
    if (x.dataset.s !== undefined) show[x.dataset.s] = x.checked; else total[x.dataset.t] = x.checked; draw();
  }));
}

function draw() {
  if (!head.length) return;
  const [y, m] = $('#month').value.split('-').map(Number);
  let list = rows, skipped = 0;
  if (dateCol >= 0 && y) {
    list = rows.filter(rw => { const d = toDate(rw[dateCol]); if (!d) { skipped++; return false; } return d.getFullYear() === y && d.getMonth() + 1 === m; });
  }
  const cols = head.map((h, i) => i).filter(i => show[i]);
  const sums = {}; cols.filter(i => total[i]).forEach(i => sums[i] = list.reduce((a, rw) => a + (num(rw[i]) || 0), 0));
  const monthName = y ? new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' }) : '';
  const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  $('#report').innerHTML = `
   <div class="rep-hd"><div><h3>Sales register: ${esc($('#biz').value)}</h3><p>Period: ${esc(monthName)}${dateCol < 0 ? ' (the file has no date column, so every row is shown)' : ''}</p><p>Orders: ${list.length}</p></div>
   <div class="r"><p><b>${OWNER.name}</b></p><p>GSTIN ${OWNER.gstin}</p><p>${OWNER.address}</p><p>Printed on ${today}</p></div></div>
   <table><thead><tr><th class="n">#</th>${cols.map(i => `<th class="${total[i] ? 'n' : ''}">${esc(head[i])}</th>`).join('')}</tr></thead>
   <tbody>${list.length ? list.map((rw, k) => `<tr><td class="n">${k + 1}</td>${cols.map(i => total[i] && num(rw[i]) !== null
        ? `<td class="n">${money(num(rw[i]))}</td>` : `<td${String(rw[i] ?? '').length < 20 ? ' class="k"' : ''}>${esc(rw[i] ?? '')}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${cols.length + 1}">No orders in this month.</td></tr>`}</tbody>
   <tfoot><tr><td></td>${cols.map((i, k) => total[i] ? `<td class="n">₹${money(sums[i])}</td>` : `<td>${k === 0 ? 'Total' : ''}</td>`).join('')}</tr></tfoot></table>
   ${skipped ? `<p class="note no-print err">${skipped} row(s) were left out because their date could not be read.</p>` : ''}
   <div class="sign"><div>Prepared by</div><div>Signature</div></div>`;
  $('#print').disabled = false;
}
$('#print').addEventListener('click', () => {
  const t = document.title; document.title = `Sales-${$('#biz').value.replace(/\s+/g, '-')}-${$('#month').value}`;
  window.print(); document.title = t;
});
})();
