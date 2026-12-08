'use strict';
// Web admin for Vazhi. This file holds no secret: the key below is the public
// app key. Every call is checked on the server against the signed-in person's
// staff role, so opening this page without a staff login shows nothing.
const API = 'https://nlodfjgwjmmynmzhnwjt.supabase.co';
const KEY = 'sb_publishable_wN8PUtQper7gO0-jZAvEUw_YetwJTJI';

if (window.top !== window.self) document.documentElement.hidden = true;

const q = s => document.querySelector(s);
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'on') for (const [e, f] of Object.entries(v)) n.addEventListener(e, f);
    else if (k in n) n[k] = v; else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}
const rs = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const when = v => v ? new Date(v).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—';
const words = s => s ? String(s).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : '—';

// ---- session (this tab only)
let ses = null;
try { ses = JSON.parse(sessionStorage.getItem('tcSession')); } catch (e) { ses = null; }
function keep(s) {
  ses = s ? { a: s.access_token, r: s.refresh_token, x: Date.now() + (s.expires_in - 60) * 1000 } : null;
  if (ses) sessionStorage.setItem('tcSession', JSON.stringify(ses)); else sessionStorage.removeItem('tcSession');
}
async function http(path, body, token, method) {
  const res = await fetch(API + path, {
    method: method || 'POST',
    headers: { apikey: KEY, Authorization: 'Bearer ' + (token || KEY), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.msg || data.error_code)) || 'Error ' + res.status);
    err.status = res.status; err.code = data && (data.code || data.error_code);
    throw err;
  }
  return data;
}
let renewing = null;
async function token() {
  if (!ses) throw new Error('signed_out');
  if (Date.now() > ses.x) {
    renewing = renewing || http('/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.r })
      .then(keep).catch(e => { if (e.status >= 400 && e.status < 500) logout(); throw e; })
      .finally(() => { renewing = null; });
    await renewing;
  }
  return ses.a;
}
const rpc = async (fn, params) => http('/rest/v1/rpc/' + fn, params || {}, await token());
async function logout() {
  const t = ses && ses.a; keep(null);
  if (t) try { await http('/auth/v1/logout?scope=local', {}, t); } catch (e) { /* already out */ }
  location.reload();
}
const MESSAGES = {
  not_allowed: 'This account is not allowed to do that.',
  user_not_found: 'That user was not found.',
  cannot_ban_self: 'You cannot block your own account.',
};
const explain = e => e.code === 'PGRST202' ? 'This part needs the Vazhi server update. It is not installed yet.'
  : e.message === 'Failed to fetch' ? 'No internet, or the server did not answer.' : MESSAGES[e.message] || e.message;

// ---- ask before acting
function ask(title, text, fields, yes, danger) {
  return new Promise(done => {
    const inputs = fields.map(f => el('input', { type: f.type || 'text', required: f.required !== false, minLength: f.min || 0, value: f.value || '' }));
    const dlg = el('dialog', {}, el('form', { method: 'dialog', on: { submit: e => { e.preventDefault(); finish(inputs.map(i => i.value.trim())); } } },
      el('h3', {}, title), text ? el('p', { className: 'sub' }, text) : null,
      fields.map((f, i) => el('label', {}, f.label, inputs[i])),
      el('div', { className: 'row end' },
        el('button', { type: 'button', className: 'btn s', on: { click: () => finish(null) } }, 'Cancel'),
        el('button', { className: 'btn ' + (danger ? 'd' : 'p') }, yes))));
    function finish(v) { dlg.close(); dlg.remove(); done(v); }
    dlg.addEventListener('cancel', e => { e.preventDefault(); finish(null); });
    document.body.append(dlg); dlg.showModal();
  });
}
function toast(msg, bad) {
  const t = el('div', { className: 'toast' + (bad ? ' bad' : ''), role: 'status' }, msg);
  document.body.append(t); setTimeout(() => t.remove(), 5000);
}
function act(label, style, title, text, fields, send) {
  const b = el('button', { type: 'button', className: 'btn sm ' + style, on: { click: async () => {
    const v = await ask(title, text, fields, label, style === 'd');
    if (!v) return;
    b.disabled = true;
    try { await send(v); toast('Done'); show(); } catch (e) { b.disabled = false; toast(explain(e), true); }
  } } }, label);
  return b;
}
const NOTE = { label: 'Note (why)', min: 3 };

// ---- pieces
const person = (name, phone) => el('div', {}, el('b', {}, name || '—'), phone ? el('div', {}, el('a', { href: 'tel:+' + String(phone).replace(/\D/g, '') }, phone)) : null);
const TONE = { delivered: 'g', completed: 'g', paid: 'g', cancelled: 'r', rejected: 'r', no_driver: 'r', refund_pending: 'y', open: 'y', searching: 'y', scheduled: 'y' };
const chip = s => s ? el('span', { className: 'chip ' + (TONE[s] || 'b') }, words(s)) : '—';
const place = r => el('div', { className: 'pl' }, r.pickup_text || '—', ' → ', r.drop_text || '—');
function table(heads, rows, line, none) {
  if (!rows || !rows.length) return el('p', { className: 'empty' }, none);
  return el('div', { className: 'scroll' }, el('table', {},
    el('thead', {}, el('tr', {}, heads.map(h => el('th', {}, h)))),
    el('tbody', {}, rows.map(r => el('tr', {}, line(r).map(c => el('td', {}, c)))))));
}
const card = (title, ...kids) => el('section', { className: 'panel' }, title ? el('h2', {}, title) : null, kids);
// One block of a page: if it fails, the others still show.
async function block(title, load, draw) {
  try { return card(title, draw(await load())); } catch (e) { return card(title, el('p', { className: 'err' }, explain(e))); }
}
function filters(state, statuses, hint) {
  const sel = statuses && el('select', { 'aria-label': 'Status', on: { change: e => { state.status = e.target.value || null; show(); } } },
    el('option', { value: '' }, 'All'), statuses.map(s => el('option', { value: s, selected: state.status === s }, words(s))));
  const inp = el('input', { type: 'search', placeholder: hint, value: state.query || '', 'aria-label': hint });
  return el('form', { className: 'row', on: { submit: e => { e.preventDefault(); state.query = inp.value; show(); } } }, sel || null, inp, el('button', { className: 'btn p' }, 'Search'));
}
function chart(title, days, key, fmt) {
  const max = Math.max(1, ...days.map(d => Number(d[key])));
  return card(title, el('div', { className: 'bars', role: 'img', 'aria-label': title + ', last 30 days' }, days.map(d => {
    const b = el('i', { title: d.day + ': ' + fmt(d[key]) }); b.style.height = Math.max(2, Number(d[key]) / max * 100) + '%'; return b;
  })), el('p', { className: 'note' }, days[0].day + ' to ' + days[days.length - 1].day + ' · highest ' + fmt(Math.max(...days.map(d => Number(d[key]))))));
}

// ---- pages
const st = { users: {}, parcels: {}, rides: {}, month: new Date(Date.now() + 198e5).toISOString().slice(0, 7) };
const PAGES = {
  Overview: async () => {
    const d = await rpc('admin_dashboard'), days = d.days, t = d.totals, todo = d.todo;
    const sum = (list, k) => list.reduce((a, x) => a + Number(x[k]), 0);
    const spans = [['Today', days.slice(-1)], ['Last 7 days', days.slice(-7)], ['This month', days.filter(x => x.day.slice(0, 7) === d.today.slice(0, 7))]];
    const rowsOf = [['New users', 'users'], ['Parcels booked', 'parcels'], ['Parcels delivered', 'delivered'], ['Autos asked for', 'rides'], ['Auto rides finished', 'rides_done'], ['Parcel payments received', 'parcel_money', 1], ['Driver day passes', 'day_pass', 1]];
    const jobs = [['drivers', 'Drivers to approve', 'Drivers'], ['reports', 'Complaints', 'Complaints'], ['claims', 'Lost or damaged claims', 'Complaints'], ['stuck', 'Late parcels', 'Parcels'], ['withdrawals', 'Withdrawals to pay', 'Money'], ['compensations', 'Claims to pay', 'Money'], ['refunds', 'Refunds not done', 'Money'], ['alerts', 'Payment alerts', 'Money']].filter(j => todo[j[0]] > 0);
    const last = days.slice(-30);
    return [
      card('Needs your attention', jobs.length ? el('div', { className: 'tiles' }, jobs.map(j => el('button', { className: 'tile warn', on: { click: () => go(j[2]) } }, el('b', {}, String(todo[j[0]])), j[1]))) : el('p', { className: 'empty' }, 'Nothing is waiting for you.')),
      card('Vazhi now', el('div', { className: 'tiles' }, [['Users', t.users], ['Verified', t.verified], ['Approved drivers', t.drivers], ['Drivers online', t.drivers_online], ['Active routes', t.routes], ['All parcels', t.parcels], ['All rides', t.rides], ['Blocked users', t.banned]].map(x => el('div', { className: 'tile' }, el('b', {}, String(x[1])), x[0])))),
      card('Numbers', table(['', ...spans.map(s => s[0])], rowsOf, r => [r[0], ...spans.map(s => r[2] ? rs(sum(s[1], r[1])) : String(sum(s[1], r[1])))], '')),
      el('div', { className: 'two' }, chart('Parcels per day', last, 'parcels', String), chart('Auto rides per day', last, 'rides', String), chart('New users per day', last, 'users', String), chart('Parcel payments per day', last, 'parcel_money', rs)),
    ];
  },
  Users: async () => {
    const rows = await rpc('admin_search_users', { p_query: st.users.query || '' });
    return [card('Users', filters(st.users, null, 'Name or phone'), table(['User', 'Joined', 'Rating', 'Status', ''], rows, r => [
      person(r.name, r.phone), when(r.created_at), r.rating ? `${r.rating} (${r.rating_count})` : '—',
      el('div', {}, r.banned_at ? el('span', { className: 'chip r' }, 'Blocked') : null, r.verified ? el('span', { className: 'chip g' }, 'Verified') : null, r.is_driver ? el('span', { className: 'chip b' }, 'Driver') : null, r.staff_role ? el('span', { className: 'chip y' }, words(r.staff_role)) : null),
      el('div', { className: 'acts' },
        el('button', { className: 'btn sm s', on: { click: () => userDetail(r.id) } }, 'Details'),
        act(r.verified ? 'Remove verified' : 'Mark verified', 's', (r.verified ? 'Remove verified: ' : 'Mark as verified: ') + r.name, r.verified ? '' : 'Check the person’s ID yourself first.', [NOTE], v => rpc('admin_set_verified', { p_id: r.id, p_verified: !r.verified, p_note: v[0] })),
        r.banned_at ? act('Unblock', 's', 'Unblock ' + r.name + '?', '', [], () => rpc('admin_unban_user', { p_id: r.id }))
          : act('Block', 'd', 'Block ' + r.name + '?', 'They cannot use Vazhi. Their parcels not yet picked up are cancelled.', [NOTE], v => rpc('admin_ban_user', { p_id: r.id, p_reason: v[0] }))),
    ], 'No users found.'), el('p', { className: 'note' }, 'Shows the newest 50. Search to find others.'))];
  },
  Drivers: () => Promise.all([
    block('Waiting for approval', () => rpc('admin_driver_queue'), rows => table(['Driver', 'Auto', 'Permit until', 'Applied', ''], rows, r => [person(r.name, r.phone), r.vehicle_no, r.permit_valid_until || '—', when(r.applied_at),
      el('div', { className: 'acts' },
        act('Approve', 'p', 'Approve ' + r.name + '?', 'Check the licence, RC and permit first.', [{ label: 'Permit valid until', type: 'date', value: r.permit_valid_until || '' }], v => rpc('admin_approve_driver', { p_id: r.profile_id, p_permit_valid_until: v[0] })),
        act('Reject', 'd', 'Reject ' + r.name + '?', '', [NOTE], v => rpc('admin_reject_driver', { p_id: r.profile_id, p_note: v[0] })))], 'No one is waiting.')),
    block('All drivers', () => rpc('admin_auto_drivers'), rows => table(['Driver', 'Auto', 'Status', 'Last seen', 'App', 'Strikes', ''], rows, r => [person(r.name, r.phone), r.vehicle_no,
      el('div', {}, el('span', { className: 'chip ' + (r.approved ? 'g' : 'y') }, r.approved ? 'Approved' : 'Not approved'), r.online ? el('span', { className: 'chip b' }, 'Online') : null, r.blocked_until ? el('span', { className: 'chip r' }, 'Blocked to ' + when(r.blocked_until)) : null, r.mock_pings > 0 ? el('span', { className: 'chip r' }, 'Fake GPS ' + r.mock_pings) : null),
      when(r.last_seen), r.app_build ? String(r.app_build) : '—', String(r.strikes || 0),
      r.blocked_until ? act('Lift block', 's', 'Lift the block on ' + r.name + '?', '', [NOTE], v => rpc('admin_lift_driver_block', { p_driver: r.profile_id, p_note: v[0] })) : ''], 'No drivers yet.')),
  ]),
  Parcels: () => Promise.all([
    block('Late parcels', () => rpc('admin_overdue_parcels'), rows => table(['Route', 'Sender', 'Carrier', 'Picked up', ''], rows, r => [place(r), person(r.sender_name, r.sender_phone), person(r.carrier_name, r.carrier_phone), when(r.picked_up_at),
      el('div', { className: 'acts' },
        act('Delivered', 'p', 'Close as delivered?', 'The carrier is paid. Call both people first.', [NOTE], v => rpc('admin_close_parcel', { p_parcel_id: r.parcel_id, p_outcome: 'delivered', p_note: v[0] })),
        act('Refund', 'd', 'Close and refund the sender?', 'The sender gets the full price back. This cannot be undone.', [NOTE], v => rpc('admin_close_parcel', { p_parcel_id: r.parcel_id, p_outcome: 'refund', p_note: v[0] })))], 'No late parcels.')),
    block('All parcels', () => rpc('admin_parcels', { p_status: st.parcels.status || null, p_query: st.parcels.query || '' }), rows => el('div', {}, filters(st.parcels, ['open', 'accepted', 'picked_up', 'delivered', 'returned', 'cancelled', 'rejected'], 'Name, phone or place'),
      table(['Booked', 'Status', 'Parcel', 'Sender', 'Carrier', 'Price', 'Delivered'], rows, r => [when(r.created_at), chip(r.status), el('div', {}, place(r), el('small', {}, words(r.category) + ': ' + r.description)), person(r.sender_name, r.sender_phone), r.carrier_id ? person(r.carrier_name, r.carrier_phone) : '—', el('div', {}, rs(r.price), ' ', el('small', {}, words(r.pay_status))), when(r.delivered_at)], 'No parcels found.'),
      el('p', { className: 'note' }, 'Shows the newest 200.'))),
  ]),
  Rides: () => Promise.all([
    block('Happening now', () => rpc('admin_live_rides'), rows => table(['Status', 'Route', 'Rider', 'Driver', 'Asked', ''], rows, r => [chip(r.status), place(r), person(r.rider_name, r.rider_phone), person(r.driver_name, r.driver_phone), when(r.created_at),
      r.status === 'searching' ? '' : el('div', { className: 'acts' },
        act('Finished', 'p', 'Close as finished?', '', [NOTE], v => rpc('admin_close_ride', { p_request_id: r.id, p_outcome: 'completed', p_note: v[0] })),
        act('Cancel ride', 'd', 'Cancel this ride?', 'Nobody gets a strike.', [NOTE], v => rpc('admin_close_ride', { p_request_id: r.id, p_outcome: 'cancelled', p_note: v[0] })))], 'No rides right now.')),
    block('All rides', () => rpc('admin_rides', { p_status: st.rides.status || null, p_query: st.rides.query || '' }), rows => el('div', {}, filters(st.rides, ['scheduled', 'searching', 'accepted', 'arrived', 'completed', 'cancelled', 'no_driver'], 'Name, phone, auto or place'),
      table(['Asked', 'Status', 'Route', 'Rider', 'Driver', 'Finished'], rows, r => [el('div', {}, when(r.created_at), r.scheduled_for ? el('small', {}, ' for ' + when(r.scheduled_for)) : null), el('div', {}, chip(r.status), r.cancel_reason ? el('small', {}, words(r.cancel_reason)) : null), place(r), person(r.rider_name, r.rider_phone), r.driver_id ? el('div', {}, person(r.driver_name, r.driver_phone), el('small', {}, r.vehicle_no || '')) : '—', when(r.completed_at)], 'No rides found.'),
      el('p', { className: 'note' }, 'Shows the newest 200.'))),
  ]),
  Complaints: () => Promise.all([
    block('Complaints', () => rpc('admin_open_reports'), rows => table(['When', 'Problem', 'From', 'About', ''], rows, r => [when(r.created_at), el('div', {}, el('b', {}, words(r.reason_code)), el('div', {}, r.reason || ''), el('small', {}, r.ride_id ? 'Ride' : 'Parcel')), person(r.reporter_name, r.reporter_phone), el('div', {}, person(r.reported_name, r.reported_phone), el('small', {}, r.reported_open_reports + ' open')),
      el('div', { className: 'acts' },
        act('Close', 's', 'Close this complaint?', 'Nobody is blocked.', [NOTE], v => rpc('admin_resolve_report', { p_id: r.id, p_confirmed: false, p_note: v[0] })),
        act('True: block', 'd', 'Is the complaint true?', (r.reported_name || 'This person') + ' will be blocked for good.', [NOTE], v => rpc('admin_resolve_report', { p_id: r.id, p_confirmed: true, p_note: v[0] })))], 'No open complaints.')),
    block('Lost or damaged parcels', () => rpc('admin_open_claims'), rows => table(['When', 'Problem', 'Parcel', 'Sender', 'Carrier', ''], rows, r => [when(r.created_at), el('div', {}, el('b', {}, words(r.reason_code)), el('div', {}, r.reason || '')), el('div', {}, place(r), el('small', {}, 'Value ' + rs(r.declared_value) + ', cover up to ' + rs(r.cover_max))), person(r.sender_name, r.sender_phone), person(r.carrier_name, r.carrier_phone),
      el('div', { className: 'acts' },
        act('True: pay sender', 'p', 'Pay the sender for this?', 'Up to ' + rs(Math.min(r.declared_value, r.cover_max)) + '. It then shows under Money for you to pay. The carrier loses the earning.', [{ label: 'Amount', type: 'number' }], v => rpc('admin_compensate_claim', { p_report_id: r.report_id, p_amount: Number(v[0]) })),
        act('True: no payment', 'd', 'Is the claim true?', 'The carrier loses the earning for this parcel.', [NOTE], v => rpc('admin_close_claim', { p_report_id: r.report_id, p_confirmed: true, p_note: v[0] })),
        act('Not true', 's', 'Close as not true?', 'The carrier keeps the earning.', [NOTE], v => rpc('admin_close_claim', { p_report_id: r.report_id, p_confirmed: false, p_note: v[0] })))], 'No open claims.')),
  ]),
  Money: () => Promise.all([
    block('Withdrawals to pay', () => rpc('admin_pending_withdrawals'), rows => el('div', {}, rows.length ? el('p', {}, 'Total: ', el('b', {}, rs(rows.reduce((a, r) => a + Number(r.amount), 0)))) : null, table(['Who', 'Amount', 'UPI', 'Asked', ''], rows, r => [person(r.name, r.phone), rs(r.amount), r.payout_upi || '—', when(r.created_at),
      el('div', { className: 'acts' },
        act('I paid it', 'p', 'Mark ' + rs(r.amount) + ' as sent?', 'Send it from your UPI app first. This page does not send money.', [{ label: 'UTR / reference', min: 4 }], v => rpc('admin_settle_withdrawal', { p_id: r.id, p_success: true, p_ref: v[0] })),
        act('Failed', 'd', 'Mark as failed?', 'The money goes back to their Vazhi balance.', [], () => rpc('admin_settle_withdrawal', { p_id: r.id, p_success: false, p_ref: null })))], 'Nothing to pay.'))),
    block('Claims to pay', () => rpc('admin_pending_compensations'), rows => table(['Who', 'Amount', 'UPI', ''], rows, r => [person(r.name, r.phone), rs(r.amount), r.upi || '—', act('I paid it', 'p', 'Mark ' + rs(r.amount) + ' as sent?', 'Send it from your UPI app first. This page does not send money.', [{ label: 'UTR / reference', min: 4 }], v => rpc('admin_settle_compensation', { p_id: r.id, p_ref: v[0] }))], 'Nothing to pay.')),
    block('Refunds not done', () => rpc('admin_stuck_refunds'), rows => el('div', {}, table(['Order', 'Amount', 'Tries', 'Problem', 'Last try'], rows, r => [r.order_id || '—', rs(r.amount), String(r.refund_attempts), r.refund_error || '—', when(r.last_refund_attempt_at)], 'All refunds are done.'), rows.length ? act('Try the refunds again', 'p', 'Try the refunds again?', 'Razorpay sends the money back to the senders.', [], () => rpc('admin_retry_refunds')) : null)),
    block('Payment alerts', () => rpc('admin_payment_alerts'), rows => table(['When', 'What', 'Amount', 'Payment'], rows, r => [when(r.created_at), words(r.kind), r.amount === null ? '—' : rs(r.amount), r.provider_payment_id || '—'], 'No alerts.')),
  ]),
  'Auditor report': async () => {
    const m = el('input', { type: 'month', value: st.month, on: { change: e => { if (e.target.value) { st.month = e.target.value; show(); } } } });
    const top = card('Vazhi: month report', el('div', { className: 'row no-print' }, el('label', {}, 'Month', m)));
    const KINDS = { parcel_payment: 'Parcel payments received', parcel_refund: 'Refunds to senders', carrier_share: 'Carriers’ share', driver_day_pass: 'Driver day passes charged', credit_topup: 'Fees and credit paid by users', claim_paid: 'Lost or damaged claims paid' };
    try {
      const rows = await rpc('admin_sales', { p_month: st.month + '-01' });
      const name = new Date(st.month + '-15').toLocaleString('en-IN', { month: 'long', year: 'numeric' });
      const by = Object.keys(KINDS).map(k => [KINDS[k], rows.filter(r => r.kind === k)]);
      const cell = v => '"' + String(v === null || v === undefined ? '' : v).replace(/^(?=[=+@\t\r])/, "'").replace(/"/g, '""') + '"';
      top.append(el('div', { className: 'rep-hd' }, el('div', {}, el('h3', {}, 'Vazhi, ' + name), el('p', {}, rows.length + ' entries')), el('div', { className: 'r' }, el('p', {}, el('b', {}, 'THEA CAPITAL')), el('p', {}, 'GSTIN 33EIBPS6144C4ZE'), el('p', {}, 'Tamil Nadu, India'))),
        table(['Summary', 'Entries', 'Amount'], by, b => [b[0], String(b[1].length), rs(b[1].reduce((a, r) => a + Number(r.amount), 0))], ''),
        el('p', { className: 'note' }, 'Day passes are what drivers were charged; “Fees and credit paid by users” is when that money came in. Do not add the two together. Your auditor decides the GST.'),
        el('div', { className: 'row no-print' },
          el('button', { className: 'btn p', on: { click: () => window.print() } }, 'Print / Save as PDF'),
          el('button', { className: 'btn s', on: { click: () => {
            const csv = '﻿' + [['Date', 'Type', 'Reference', 'Amount'], ...rows.map(r => [when(r.at) + ' ' + st.month.slice(0, 4), KINDS[r.kind] || r.kind, r.ref, r.amount])].map(x => x.map(cell).join(',')).join('\r\n');
            const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'Vazhi-' + st.month + '.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          } } }, 'Download for Excel')),
        el('h2', {}, 'Entries'), table(['Date', 'Type', 'Reference', 'Amount'], rows, r => [when(r.at), KINDS[r.kind] || r.kind, r.ref || '—', rs(r.amount)], 'No entries in this month.'));
    } catch (e) { top.append(el('p', { className: 'err' }, explain(e))); }
    return [top];
  },
  Settings: () => Promise.all([
    block('Staff', () => rpc('admin_staff'), rows => table(['Who', 'Role', 'Since'], rows, r => [person(r.name, r.phone), words(r.role), when(r.added_at)], 'No staff.')),
    block('App settings', async () => http('/rest/v1/app_config?select=key,value,description&order=key', undefined, await token(), 'GET'), rows => table(['Setting', 'Value', ''], rows, r => [el('div', {}, el('b', {}, r.key), el('div', {}, el('small', {}, r.description || ''))), String(r.value),
      act('Change', 's', r.key, 'This changes the live app for everyone, at once.', [{ label: 'New value', type: 'number', value: String(r.value) }], async v => { if (v[0] === '' || !isFinite(v[0])) throw new Error('Enter a number.'); await rpc('admin_set_config', { p_key: r.key, p_value: Number(v[0]) }); })], '')),
  ]),
  Activity: async () => [card('What staff did', table(['When', 'Who', 'What', 'Details'], await rpc('admin_activity'), r => [when(r.at), r.staff_name || '—', words(r.action), el('small', {}, JSON.stringify(r.details || {}))], 'Nothing yet.'))],
  'Other apps': async () => [card('Other apps', el('p', { className: 'sub' }, 'Vazhi is fully here. These are not connected yet: open their own dashboards.'), el('div', { className: 'tiles' },
    [['Slick', 'https://supabase.com/dashboard/projects'], ['Coastal Company', 'https://supabase.com/dashboard/projects'], ['Coastal website', 'https://coastalcompany.in/'], ['Brammahs website', 'https://brammahsdigital.com/'], ['Play Console', 'https://play.google.com/console'], ['Firebase', 'https://console.firebase.google.com/'], ['Razorpay', 'https://dashboard.razorpay.com/']].map(x => el('a', { className: 'tile', href: x[1], target: '_blank', rel: 'noopener' }, el('b', {}, x[0]), 'Open'))))],
};
async function userDetail(id) {
  try {
    const d = await rpc('admin_user_detail', { p_id: id });
    const list = [['Name', d.profile.name], ['Phone', d.profile.phone], ['Joined', when(d.profile.created_at)], ['Language', d.profile.language], ['Parcels sent', d.parcels_sent], ['Parcels carried', d.parcels_carried], ['Rides taken', d.rides_as_rider], ['Rides driven', d.rides_as_driver], ['Open complaints', d.reports_against_open], ['True complaints', d.reports_against_confirmed], ['Auto', d.driver && d.driver.vehicle_no]];
    const dlg = el('dialog', {}, el('h3', {}, 'User details'), el('table', {}, el('tbody', {}, list.map(x => el('tr', {}, el('th', {}, x[0]), el('td', {}, x[1] === null || x[1] === undefined || x[1] === '' ? '—' : String(x[1])))))), el('div', { className: 'row end' }, el('button', { className: 'btn s', on: { click: () => dlg.close() } }, 'Close')));
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal();
  } catch (e) { toast(explain(e), true); }
}

// ---- moving around
let page = 'Overview', turn = 0;
function go(name) { page = name; history.replaceState(null, '', '#' + encodeURIComponent(name)); show(); }
async function show() {
  const mine = ++turn;
  q('#csv').hidden = page !== 'Auditor report';
  q('#nav').replaceChildren(...Object.keys(PAGES).map(n => { const b = el('button', { className: n === page ? 'on' : '', on: { click: () => go(n) } }, n); if (n === page) b.setAttribute('aria-current', 'page'); return b; }));
  q('#view').replaceChildren(el('p', { className: 'empty' }, 'Loading…'));
  let parts;
  try { parts = await PAGES[page](); } catch (e) { parts = [card(page, el('p', { className: 'err' }, explain(e)))]; }
  if (mine === turn) q('#view').replaceChildren(...parts);
}
async function start() {
  const role = await rpc('my_staff_role');
  if (!role) { const e = new Error('This number is not an admin.'); e.refused = true; throw e; }
  q('#login').hidden = true; q('#app').hidden = false; q('#logout').hidden = false; q('#who').textContent = words(role);
  const h = decodeURIComponent(location.hash.slice(1)); if (PAGES[h]) page = h;
  show();
}
let phone = '', wait = 0;
const fail = e => { q('#lerr').textContent = e.status === 429 ? 'Too many tries. Wait a few minutes.' : e.code === 'otp_expired' ? 'Wrong or old code.' : explain(e); q('#lerr').hidden = false; };
q('#lf').addEventListener('submit', async e => {
  e.preventDefault(); q('#lerr').hidden = true; q('#lb').disabled = true;
  try {
    if (!phone) {
      const d = q('#lu').value.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(d)) throw new Error('Enter a 10-digit mobile number.');
      if (Date.now() < wait) throw new Error('Wait 30 seconds before asking for another code.');
      await http('/auth/v1/otp', { phone: '91' + d, create_user: false });
      wait = Date.now() + 30000; phone = '91' + d;
      q('#lu').readOnly = true; q('#codebox').hidden = false; q('#lp').required = true; q('#lb').textContent = 'Log in'; q('#lback').hidden = false; q('#lp').focus();
    } else {
      keep(await http('/auth/v1/verify', { type: 'sms', phone, token: q('#lp').value.trim() }));
      await start();
    }
  } catch (err) {
    if (err.refused) { const t = ses && ses.a; keep(null); if (t) http('/auth/v1/logout?scope=local', {}, t).catch(() => {}); }
    fail(err);
  } finally { q('#lb').disabled = false; }
});
q('#lback').addEventListener('click', () => { phone = ''; q('#lu').readOnly = false; q('#codebox').hidden = true; q('#lp').required = false; q('#lp').value = ''; q('#lb').textContent = 'Send code'; q('#lback').hidden = true; q('#lerr').hidden = true; });
q('#logout').addEventListener('click', logout);
// Log out after 30 minutes without use.
let idle = 0; const touch = () => { clearTimeout(idle); idle = setTimeout(() => { if (ses) logout(); }, 30 * 60 * 1000); };
['pointerdown', 'keydown'].forEach(n => addEventListener(n, touch)); touch();
if (ses) start().catch(e => { if (e.refused || e.status === 401) keep(null); fail(e); });
