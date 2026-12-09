'use strict';
// Super admin for the Thea Capital apps. This file holds no secret: the keys
// below are the public app keys. Every call is checked on that app's own
// server against the signed-in person, so this page alone shows nothing.
const SERVERS = {
  vazhi: { name: 'Vazhi', url: 'https://nlodfjgwjmmynmzhnwjt.supabase.co', key: 'sb_publishable_wN8PUtQper7gO0-jZAvEUw_YetwJTJI' },
  slick: { name: 'Slick', url: 'https://wlvlgpfbnlsommvjyszf.supabase.co', key: 'sb_publishable_p66YChba0HewY2riZWzMxA_CHtMe-P8' },
  coastal: { name: 'Coastal', url: 'https://fofvlgbyzmxgkzrhwobg.supabase.co', key: 'sb_publishable_FfOM3AbKmgYfEyZeymgqYw_JdEy7y_7' },
};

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

// ---- sessions: one per app, this tab only
let ses = {}, problems = {};
try { ses = JSON.parse(sessionStorage.getItem('tcSuper')) || {}; } catch (e) { ses = {}; }
function keep(app, s) {
  if (s) ses[app] = { a: s.access_token, r: s.refresh_token, x: Date.now() + (s.expires_in - 60) * 1000 }; else delete ses[app];
  if (Object.keys(ses).length) sessionStorage.setItem('tcSuper', JSON.stringify(ses)); else sessionStorage.removeItem('tcSuper');
}
async function http(app, path, body, token, method, extra) {
  const v = SERVERS[app];
  if (!v.url) { const e = new Error(v.name + ' is not connected yet.'); throw e; }
  const res = await fetch(v.url + path, {
    method: method || 'POST',
    headers: Object.assign({ apikey: v.key, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, extra || {}),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const err = new Error((data && (data.message || data.msg || data.error || data.error_code)) || 'Error ' + res.status);
    err.status = res.status; err.code = data && (data.code || data.error_code);
    throw err;
  }
  return data;
}
const renewing = {};
async function token(app) {
  if (!ses[app]) throw new Error(problems[app] || SERVERS[app].name + ' is not connected. Log out and log in again.');
  if (Date.now() > ses[app].x) {
    renewing[app] = renewing[app] || http(app, '/auth/v1/token?grant_type=refresh_token', { refresh_token: ses[app].r })
      .then(r => keep(app, r)).catch(e => { if (e.status >= 400 && e.status < 500) keep(app, null); throw e; })
      .finally(() => { delete renewing[app]; });
    await renewing[app];
  }
  return ses[app].a;
}
const call = async (app, fn, params) => http(app, '/rest/v1/rpc/' + fn, params || {}, await token(app));
const rpc = (fn, params) => call('vazhi', fn, params);
const slick = (fn, params) => call('slick', fn, params);
const read = async (app, path) => http(app, '/rest/v1/' + path, undefined, await token(app), 'GET');
// Changes one row. RLS refuses silently (0 rows), so ask for the row back.
async function patch(app, path, values) {
  const rows = await http(app, '/rest/v1/' + path, values, await token(app), 'PATCH', { Prefer: 'return=representation' });
  if (!rows || !rows.length) throw new Error('not_allowed');
}
async function logout() {
  const old = ses; ses = {}; sessionStorage.removeItem('tcSuper');
  await Promise.allSettled(Object.keys(old).map(a => http(a, '/auth/v1/logout?scope=local', {}, old[a].a)));
  location.reload();
}
const MESSAGES = { expense_invalid: 'Give a date, what it was for and an amount above zero.', not_approved_driver: 'This number is not an approved auto driver.', point_not_found: 'That handover point is not there any more.',
  'not allowed': 'This account is not a Slick admin.',
  not_configured: 'This app’s server is not set up yet.',
  owner_account_mismatch: 'The owner account is not set up on this app yet.',
  code_too_old: 'The code is too old. Ask for a new one.',
  device_unknown: 'This device is not remembered any more. Open the vault again with a code.',
  second_code_needed: 'Ask for a new code.',
  changed_elsewhere: 'The vault was changed in another tab. Lock it and open it again.',
  not_allowed: 'This account is not allowed to do that.',
  user_not_found: 'That user was not found.',
  cannot_ban_self: 'You cannot block your own account.',
};
const explain = e => e.code === 'PGRST202' ? 'This part needs a server update that is not installed yet.'
  : e.message === 'Failed to fetch' ? 'No internet, or the server did not answer.' : MESSAGES[e.message] || FIRE[e.code] || e.message;

// ---- ask before acting
function ask(title, text, fields, yes, danger) {
  return new Promise(done => {
    const inputs = fields.map(f => el('input', { type: f.type || 'text', autocomplete: f.type === 'password' ? 'new-password' : 'off', required: f.required !== false, minLength: f.min || 0, value: f.value || '' }));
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
const st = { slick: {}, coastal: {}, users: {}, parcels: {}, rides: {}, month: new Date(Date.now() + 198e5).toISOString().slice(0, 7) };
const VAZHI = {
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
    block('Parcels waiting at Vazhi points', () => rpc('admin_point_parcels'), rows => table(['At the point since', 'Point', 'Parcel', 'Partner', 'Receiver'], rows, r => [el('div', {}, when(r.received_at), r.overdue ? el('span', { className: 'chip r' }, 'Over 24 hours') : null), r.point_name, r.description, person(r.partner_name, r.partner_phone), person(r.receiver_name, r.receiver_phone)], 'No parcels are waiting at points.')),
    block('Point partners', () => rpc('admin_point_partners'), rows => table(['Point', 'Partner', 'Auto', 'Status', 'Passes last month', 'Parcels given', ''], rows, r => [r.point_name, person(r.name, r.phone), r.vehicle_no || '—',
      el('div', {}, el('span', { className: 'chip ' + (r.active && r.eligible ? 'g' : 'y') }, r.active ? (r.eligible ? 'Partner' : 'Not eligible this month') : 'Removed'), r.at_stand ? el('span', { className: 'chip b' }, 'At the stand') : null),
      String(r.pass_days), String(r.given),
      r.active ? act('Remove', 'd', 'Remove ' + r.name + ' as a point partner?', 'They can no longer receive parcels at the point.', [], () => rpc('admin_set_point_partner', { p_phone: r.phone, p_point_id: null, p_on: false })) : ''], 'No point partners yet.')),
    block('Handover points', () => rpc('admin_handover_points'), rows => table(['Town', 'Point', 'Status', ''], rows, r => [r.town, r.name, el('span', { className: 'chip ' + (r.active ? 'g' : 'y') }, r.active ? 'On' : 'Off'),
      r.active ? act('Add partner', 'p', 'Add a partner at ' + r.name, 'Only an approved auto driver. The partner earns ₹10 for each parcel given to a receiver. Free for the first two months; after that it needs 20 day passes in the month before.', [{ label: 'Auto driver’s mobile number', min: 10 }], v => rpc('admin_set_point_partner', { p_phone: v[0], p_point_id: r.id, p_on: true })) : ''], 'No handover points.')),
    block('All parcels', () => rpc('admin_parcels', { p_status: st.parcels.status || null, p_query: st.parcels.query || '' }), rows => el('div', {}, filters(st.parcels, ['open', 'accepted', 'picked_up', 'delivered', 'returned', 'cancelled', 'rejected'], 'Name, phone or place'),
      table(['Booked', 'Status', 'Parcel', 'Sender', 'Carrier', 'Price', 'Delivered'], rows, r => [when(r.created_at), chip(r.status), el('div', {}, place(r), el('small', {}, words(r.category) + ': ' + r.description)), person(r.sender_name, r.sender_phone), r.carrier_id ? person(r.carrier_name, r.carrier_phone) : '—', el('div', {}, rs(r.price), ' ', el('small', {}, words(r.pay_status))), when(r.delivered_at)], 'No parcels found.'),
      el('p', { className: 'note' }, 'Shows the newest 200.'))),
  ]),
  Rides: () => Promise.all([
    block('Happening now', () => rpc('admin_live_rides'), rows => table(['Status', 'Route', 'Rider', 'Driver', 'Asked', ''], rows, r => [chip(r.status), place(r), person(r.rider_name, r.rider_phone), person(r.driver_name, r.driver_phone), when(r.created_at),
      r.status === 'searching' ? '' : el('div', { className: 'acts' },
        act('Finished', 'p', 'Close as finished?', '', [NOTE], v => rpc('admin_close_ride', { p_request_id: r.id, p_outcome: 'completed', p_note: v[0] })),
        act('Cancel ride', 'd', 'Cancel this ride?', 'Nobody gets a strike.', [NOTE], v => rpc('admin_close_ride', { p_request_id: r.id, p_outcome: 'cancelled', p_note: v[0] })))], 'No rides right now.')),
    block('Asked for autos outside the 20 km area', () => rpc('admin_auto_area_requests'), rows => table(['When', 'Who', 'Place', 'From Dharapuram bus stand'], rows, r => [when(r.created_at), person(r.name, r.phone), el('div', {}, r.place || '—', ' ', el('a', { href: 'https://www.google.com/maps?q=' + r.lat + ',' + r.lng, target: '_blank', rel: 'noopener' }, 'map')), Number(r.km).toFixed(1) + ' km'], 'Nobody has asked yet.')),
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
    block('Expenses in ' + st.month, () => rpc('admin_expenses_of', { p_month: st.month + '-01' }), rows => el('div', {},
      el('div', { className: 'row' }, el('b', {}, 'Total: ' + rs(rows.reduce((a, r) => a + Number(r.amount), 0))),
        act('Add expense', 'p', 'Add an expense', 'SMS, server, ads, salary, anything Vazhi paid for.', [{ label: 'Date', type: 'date', value: new Date(Date.now() + 198e5).toISOString().slice(0, 10) }, { label: 'What for', min: 2 }, { label: 'Amount (₹)', type: 'number', min: 1 }, { label: 'Note', required: false }], v => rpc('admin_add_expense', { p_day: v[0], p_kind: v[1], p_amount: Number(v[2]), p_note: v[3] || null }))),
      table(['Date', 'What for', 'Amount', 'Note', ''], rows, r => [r.day, r.kind, rs(r.amount), r.note || '—', act('Delete', 'd', 'Delete this expense?', r.kind + ' ' + rs(r.amount), [], () => rpc('admin_delete_expense', { p_id: r.id }))], 'No expenses typed for this month.'))),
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
    const KINDS = { parcel_payment: 'Parcel payments received', parcel_refund: 'Refunds to senders', carrier_share: 'Carriers’ and point partners’ share', driver_day_pass: 'Driver day passes charged', credit_topup: 'Fees and credit paid by users', claim_paid: 'Lost or damaged claims paid' };
    try {
      const rows = await rpc('admin_sales', { p_month: st.month + '-01' });
      let spent = 0; try { spent = (await rpc('admin_expenses_of', { p_month: st.month + '-01' })).reduce((a, r) => a + Number(r.amount), 0); } catch (e) { spent = 0; }
      const name = new Date(st.month + '-15').toLocaleString('en-IN', { month: 'long', year: 'numeric' });
      const by = Object.keys(KINDS).map(k => [KINDS[k], rows.filter(r => r.kind === k)]);
      const cell = v => '"' + String(v === null || v === undefined ? '' : v).replace(/^(?=[=+@\t\r])/, "'").replace(/"/g, '""') + '"';
      top.append(el('div', { className: 'rep-hd' }, el('div', {}, el('h3', {}, 'Vazhi, ' + name), el('p', {}, rows.length + ' entries')), el('div', { className: 'r' }, el('p', {}, el('b', {}, 'THEA CAPITAL')), el('p', {}, 'GSTIN 33EIBPS6144C4ZE'), el('p', {}, 'Tamil Nadu, India'))),
        table(['Summary', 'Entries', 'Amount'], by, b => [b[0], String(b[1].length), rs(b[1].reduce((a, r) => a + Number(r.amount), 0))], ''),
        (() => { const tot = k => Math.abs(rows.filter(r => r.kind === k).reduce((a, r) => a + Number(r.amount), 0)); return el('p', {}, el('b', {}, 'Vazhi’s share of parcels this month: ' + rs(tot('parcel_payment') - tot('parcel_refund') - tot('carrier_share'))), el('small', {}, ' (payments − refunds − carriers’ and point partners’ share; before GST, payment fees and SMS)')); })(),
        (() => { const tot = k => Math.abs(rows.filter(r => r.kind === k).reduce((a, r) => a + Number(r.amount), 0)); const share = tot('parcel_payment') - tot('parcel_refund') - tot('carrier_share'); return el('p', {}, el('b', {}, 'Expenses typed: ' + rs(spent) + '. Left after expenses: ' + rs(share + tot('driver_day_pass') - tot('claim_paid') - spent)), el('small', {}, ' (Vazhi’s parcel share + day passes charged − claims paid − expenses; before GST)')); })(),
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
    block('App settings', () => read('vazhi', 'app_config?select=key,value,description&order=key'), rows => table(['Setting', 'Value', ''], rows, r => [el('div', {}, el('b', {}, r.key), el('div', {}, el('small', {}, r.description || ''))), String(r.value),
      act('Change', 's', r.key, 'This changes the live app for everyone, at once.', [{ label: 'New value', type: 'number', value: String(r.value) }], async v => { if (v[0] === '' || !isFinite(v[0])) throw new Error('Enter a number.'); await rpc('admin_set_config', { p_key: r.key, p_value: Number(v[0]) }); })], '')),
  ]),
  Activity: async () => [card('What staff did', table(['When', 'Who', 'What', 'Details'], await rpc('admin_activity'), r => [when(r.at), r.staff_name || '—', words(r.action), el('small', {}, JSON.stringify(r.details || {}))], 'Nothing yet.'))],
};
async function userDetail(id) {
  try {
    const d = await rpc('admin_user_detail', { p_id: id });
    const list = [['Name', d.profile.name], ['Phone', d.profile.phone], ['Joined', when(d.profile.created_at)], ['Language', d.profile.language], ['Parcels sent', d.parcels_sent], ['Parcels carried', d.parcels_carried], ['Rides taken', d.rides_as_rider], ['Rides driven', d.rides_as_driver], ['Open complaints', d.reports_against_open], ['True complaints', d.reports_against_confirmed], ['Auto', d.driver && d.driver.vehicle_no]];
    const dlg = el('dialog', {}, el('h3', {}, 'User details'), el('table', {}, el('tbody', {}, list.map(x => el('tr', {}, el('th', {}, x[0]), el('td', {}, x[1] === null || x[1] === undefined || x[1] === '' ? '—' : String(x[1])))))), el('div', { className: 'row end' }, el('button', { className: 'btn s', on: { click: () => dlg.close() } }, 'Close')));
    dlg.addEventListener('close', () => dlg.remove()); document.body.append(dlg); dlg.showModal();
  } catch (e) { toast(explain(e), true); }
}

// ---- Slick
const dayOf = n => new Date(Date.now() + 198e5 - n * 864e5).toISOString().slice(0, 10);
const tiles = list => el('div', { className: 'tiles' }, list.map(x => el('div', { className: 'tile' }, el('b', {}, String(x[1])), x[0])));
async function slickNumbers() {
  const spans = [['Today', 0], ['Last 7 days', 6], ['This month', new Date(Date.now() + 198e5).getUTCDate() - 1]];
  const got = await Promise.all(spans.map(x => slick('admin_summary', { p_from: dayOf(x[1]), p_to: dayOf(0) })));
  const lines = [['Orders', 'orders'], ['Delivered', 'delivered'], ['Customers paid', 'customer', 1], ['Shops’ share', 'shop', 1], ['Riders’ share', 'rider', 1], ['Slick kept', 'profit', 1]];
  return table(['', ...spans.map(x => x[0])], lines, l => [l[0], ...got.map(g => l[2] ? rs(g.totals[l[1]]) : String(g.totals[l[1]]))], '');
}
const orderAct = (r, label, style, action, text) => act(label, style, label + ': order ' + r.id + '?', text, [], () => slick('admin_order_action', { p_order: r.id, p_action: action }));
const partnerPage = (title, pick, none) => () => Promise.all([block(title, async () => (await slick('admin_partners')).filter(pick), rows => table(['Name', 'Area', 'Status', 'Delivered', ''], rows, r => [person(r.name, r.phone), r.area || '—',
  el('div', {}, el('span', { className: 'chip ' + (r.active ? 'g' : 'r') }, r.active ? 'Active' : 'Turned off'), r.role === 'shop' ? el('span', { className: 'chip b' }, r.open ? 'Open' : 'Closed') : r.role === 'rider' ? el('span', { className: 'chip b' }, r.online ? 'Online' : 'Offline') : null, r.kind === 'hotel' && !r.fssai ? el('span', { className: 'chip y' }, 'No FSSAI: hidden') : null, r.role === 'shop' && !r.located ? el('span', { className: 'chip y' }, 'No location') : null, r.kind === 'hotel' ? el('small', {}, r.menu + ' dishes') : null),
  String(r.orders),
  r.role === 'admin' ? '' : r.active ? act('Turn off', 'd', 'Turn off ' + r.name + '?', 'They can no longer use Slick Partner. You can turn them on again.', [], () => slick('admin_partner_active', { p_id: r.id, p_active: false })) : act('Turn on', 'p', 'Turn on ' + r.name + '?', '', [], () => slick('admin_partner_active', { p_id: r.id, p_active: true }))], none))]);
const coastalJobs = () => block('Coastal orders delivered by Slick riders', () => slick('admin_coastal'), d => el('div', {}, d.ready ? null : el('p', { className: 'err' }, 'Coastal orders do not come to Slick by themselves yet.'), table(['Coastal order', 'Status', 'Customer', 'Rider', 'Delivery', 'Codes'], d.jobs, r => [r.ref, chip(r.status), el('div', {}, person(r.customer, r.phone), el('small', {}, r.address || '')), person(r.rider, r.rider_phone), rs(r.fee) + (r.km ? ' · ' + Number(r.km).toFixed(1) + ' km' : ''), el('small', {}, (r.pickup_code ? 'Pickup ' + r.pickup_code + ' ' : '') + (r.otp ? 'OTP ' + r.otp : ''))], 'No Coastal deliveries in the last two days.')));
const SLICK = {
  Overview: () => Promise.all([block('Slick numbers', () => slickNumbers(), x => x)]),
  Orders: () => Promise.all([block('Orders', () => slick('admin_orders', { p_query: st.slick.query || '' }), rows => el('div', {}, filters(st.slick, null, 'Order, name, phone or status'), table(['Order', 'Status', 'Customer', 'Shop', 'Rider', 'Amount', ''], rows, r => [el('div', {}, el('b', {}, '#' + r.id), el('div', {}, el('small', {}, when(r.created_at) + ' · ' + words(r.type)))), chip(r.status), el('div', {}, person(r.customer, r.phone), el('small', {}, r.area || '')), person(r.shop, r.shop_phone), person(r.rider, r.rider_phone), el('div', {}, rs(r.final_amount === null ? r.estimate : r.final_amount), ' ', el('small', {}, r.pay)),
    el('div', { className: 'acts' }, ['placed', 'accepted', 'packed'].includes(r.status) ? orderAct(r, 'Cancel order', 'd', 'cancel', 'Nobody is paid for it. This cannot be undone.') : null, r.status === 'returning' ? orderAct(r, 'Goods are back', 'p', 'goods_back', 'The rider is paid for the trip.') : null)], 'No orders found.'), el('p', { className: 'note' }, 'Shows the newest 200.')))]),
  Waitlist: () => Promise.all([block('People outside the delivery area', () => slick('admin_waitlist'), rows => table(['Phone', 'Distance', 'Checked', 'Last seen'], rows, r => [person('', r.phone), r.km ? Number(r.km).toFixed(1) + ' km' : '—', r.checks + ' times', when(r.updated_at)], 'Nobody yet.'))]),
};
const PARTNER = {
  'Grocery shops': partnerPage('Grocery shops (malligai)', r => r.role === 'shop' && r.kind === 'shop', 'No grocery shops yet.'),
  Hotels: partnerPage('Hotels', r => r.role === 'shop' && r.kind === 'hotel', 'No hotels yet.'),
  'Meat and fish': () => Promise.all([partnerPage('Pickup places', r => r.kind === 'pickup', 'No pickup places yet.')().then(x => x[0]), coastalJobs()]),
  Riders: partnerPage('Riders', r => r.role === 'rider', 'No riders yet.'),
  Money: () => Promise.all([
    block('Who to pay, who to collect from', async () => (await slick('admin_money')).partners, rows => table(['Who', 'Slick owes', 'Holds for Slick', 'Last paid', ''], rows, r => [el('div', {}, person(r.name, r.phone), el('small', {}, words(r.role))), rs(r.owed), r.role === 'rider' ? rs(r.holding) : '—', when(r.last_paid), el('div', { className: 'acts' }, r.owed > 0 ? slickPay(r, 'to_partner', 'I paid them', r.owed) : null, r.role === 'rider' && r.holding > 0 ? slickPay(r, 'from_partner', 'I got cash', r.holding) : null)], 'No one yet.')),
    block('UPI payments to check with the bank', async () => (await slick('admin_money')).upi, rows => table(['Order', 'Amount', 'Rider', 'Delivered', ''], rows, r => ['#' + r.id, rs(r.amount), r.rider || '—', when(r.delivered_at), el('div', { className: 'acts' }, act('It came', 'p', 'Did ' + rs(r.amount) + ' reach the bank?', 'This cannot be changed later.', [], () => slick('admin_upi_check', { p_order: r.id, p_ok: true })), act('Never came', 'd', rs(r.amount) + ' never came?', 'The rider then owes this money. This cannot be changed later.', [], () => slick('admin_upi_check', { p_order: r.id, p_ok: false })))], 'All checked.')),
  ]),
};
function slickPay(r, direction, label, most) {
  const request = crypto.randomUUID(); // the same entry if the answer is lost and it is sent again
  return act(label, 'p', label + ': ' + r.name, 'This only writes it down; it does not send money.', [{ label: 'Amount (up to ' + rs(most) + ')', type: 'number', value: String(most) }, { label: 'Note', required: false }], v => slick('admin_record_payment', { p_partner: r.id, p_direction: direction, p_amount: Number(v[0]), p_note: v[1] || null, p_request: request }));
}

// ---- Coastal
const STEPS = ['Booked', 'Weighed', 'Cleaning', 'On the way', 'Delivered'];
const COL = 'id,number,day,slot,name,phone,address,city,estimate,final_bill,fee,gst,pay,pay_status,status,cancelled,kind,lines,created_at';
const bill = o => o.final_bill === null ? Number(o.estimate) : Number(o.final_bill);
const COASTAL = {
  Orders: () => Promise.all([block('Orders', () => read('coastal', 'orders?select=' + COL + '&order=created_at.desc&limit=200'), rows => table(['Order', 'For', 'Status', 'Customer', 'Items', 'Bill', ''], rows, o => [
    el('div', {}, el('b', {}, '#' + o.number), el('div', {}, el('small', {}, when(o.created_at)))), el('div', {}, o.day, ' ', el('small', {}, words(o.slot) + ' · ' + o.city)), el('div', {}, o.cancelled ? chip('cancelled') : el('span', { className: 'chip ' + (o.status === 4 ? 'g' : 'b') }, STEPS[o.status]), o.pay_status === 'pending' ? el('span', { className: 'chip y' }, 'Not paid') : null),
    el('div', {}, person(o.name, o.phone), el('small', {}, o.address || '')), el('small', {}, (o.lines || []).map(l => words(l.item) + ' ' + l.kg + ' kg' + (l.cut ? ' (' + l.cut + ')' : '')).join(', ')), el('div', {}, rs(bill(o)), ' ', el('small', {}, o.pay)),
    // Weighing sets the bill, so step 0 to 1 stays in the Coastal app.
    !o.cancelled && o.status > 0 && o.status < 4 && !['pending', 'expired'].includes(o.pay_status) ? act('Next: ' + STEPS[o.status + 1], 'p', 'Order #' + o.number + ': ' + STEPS[o.status + 1] + '?', 'The customer sees this at once.', [], () => patch('coastal', 'orders?id=eq.' + encodeURIComponent(o.id) + '&status=eq.' + o.status, { status: o.status + 1 })) : ''], 'No orders yet.'))]),
  'Prices and stock': () => Promise.all([block('Prices and stock', () => read('coastal', 'today_items?select=city,id,name,price_per_kg,in_stock,frozen&listed=is.true&order=city,id'), rows => table(['Item', 'Town', 'Price per kg', 'Stock', ''], rows, r => [words(r.name || r.id), r.city, rs(r.price_per_kg), el('span', { className: 'chip ' + (r.in_stock ? 'g' : 'r') }, r.in_stock ? 'In stock' : 'Out'), el('div', { className: 'acts' },
    act('Price', 's', words(r.name || r.id) + ', ' + r.city, 'Customers see the new price at once.', [{ label: 'Price per kg (₹50 or more)', type: 'number', value: String(r.price_per_kg) }], v => { const n = Number(v[0]); if (!Number.isInteger(n) || n < 50 || n >= 100000) throw new Error('Enter a whole price of ₹50 or more.'); return patch('coastal', 'today_items?city=eq.' + encodeURIComponent(r.city) + '&id=eq.' + encodeURIComponent(r.id), { price_per_kg: n }); }),
    act(r.in_stock ? 'Out of stock' : 'In stock', 's', words(r.name || r.id) + ': ' + (r.in_stock ? 'out of stock?' : 'in stock?'), '', [], () => patch('coastal', 'today_items?city=eq.' + encodeURIComponent(r.city) + '&id=eq.' + encodeURIComponent(r.id), { in_stock: !r.in_stock })))], 'No items.'))]),
  Restaurants: () => Promise.all([block('Restaurants', () => read('coastal', 'restaurants?select=user_id,name,gstin,phone,address,status,city,created_at&order=created_at.desc'), rows => table(['Restaurant', 'GSTIN', 'Town', 'Status', ''], rows, r => [el('div', {}, person(r.name, r.phone), el('small', {}, r.address)), r.gstin || '—', r.city, chip(r.status), el('div', { className: 'acts' }, r.status !== 'approved' ? act('Approve', 'p', 'Approve ' + r.name + '?', '', [], () => patch('coastal', 'restaurants?user_id=eq.' + r.user_id, { status: 'approved' })) : null, r.status !== 'rejected' ? act('Reject', 'd', 'Reject ' + r.name + '?', '', [], () => patch('coastal', 'restaurants?user_id=eq.' + r.user_id, { status: 'rejected' })) : null)], 'No restaurants yet.'))]),
  Waitlist: () => Promise.all([block('People outside the delivery area', () => read('coastal', 'waitlist?select=phone,km,created_at&order=created_at.desc'), rows => table(['Phone', 'Distance', 'When'], rows, r => [person('', r.phone), r.km ? r.km + ' km' : '—', when(r.created_at)], 'Nobody yet.'))]),
  Admins: () => Promise.all([block('Coastal admin numbers', () => read('coastal', 'admin_phones?select=*'), rows => table(['Number', 'Town'], rows, r => [r.phone, r.city || 'All towns'], 'None.'))]),
};

// ---- everything together
const link = (title, href) => el('a', { className: 'tile', href, target: '_blank', rel: 'noopener' }, el('b', {}, title), 'Open');
const HOME = { Today: () => Promise.all([
  block('Vazhi', () => rpc('admin_dashboard'), d => { const t = d.days[d.days.length - 1], w = Object.values(d.todo).reduce((a, n) => a + Number(n), 0); return tiles([['New users today', t.users], ['Parcels today', t.parcels], ['Auto rides today', t.rides], ['Payments today', rs(t.parcel_money)], ['Waiting for you', w]]); }),
  block('Slick', () => slick('admin_summary', { p_from: dayOf(0), p_to: dayOf(0) }), d => tiles([['Orders today', d.totals.orders], ['Delivered', d.totals.delivered], ['Customers paid', rs(d.totals.customer)], ['Slick kept', rs(d.totals.profit)]])),
  block('Coastal', () => read('coastal', 'orders?select=estimate,final_bill,cancelled,status,pay_status&cancelled=is.false&day=eq.' + dayOf(0)), all => { const rows = all.filter(o => !['pending', 'expired'].includes(o.pay_status)); return tiles([['Orders for today', rows.length], ['Delivered', rows.filter(o => o.status === 4).length], ['Bills', rs(rows.reduce((a, o) => a + bill(o), 0))]]); }),
]) };
const GROUPS = {
  Home: HOME, Vazhi: VAZHI, Slick: SLICK, 'Slick Partner': PARTNER, Coastal: COASTAL,
  'Slick + Coastal': { Deliveries: () => Promise.all([coastalJobs()]) },
  Aarva: { About: async () => [card('Aarva', el('p', {}, 'Aarva has no server. Each person’s records stay on their own phone, so there are no users or orders to show here. Installs, ratings and subscriptions are in Play Console.'), el('div', { className: 'tiles' }, link('Play Console', 'https://play.google.com/console'), link('Case study', 'https://theacapital.in/work/aarva/')))] },
  Celestia: { About: async () => [card('Celestia', el('p', {}, 'Birth details stay on each person’s phone. Logins are in Firebase; installs and subscriptions are in Play Console.'), el('div', { className: 'tiles' }, link('Firebase users', 'https://console.firebase.google.com/project/celestia-d10ad/authentication/users'), link('Play Console', 'https://play.google.com/console')))] },
  Websites: { Links: async () => [card('Websites', el('div', { className: 'tiles' }, link('theacapital.in', 'https://theacapital.in/'), link('Coastal', 'https://coastalcompany.in/'), link('Brammahs', 'https://brammahsdigital.com/')))] },
  Vault: { Passwords: () => vaultPage() },
};

// ---- vault: encrypted in this browser; the server only keeps scrambled text
let vault = null, vaultTimer = 0; // { version, items, pass, proof }
const b64 = u => { let t = ''; u.forEach(c => { t += String.fromCharCode(c); }); return btoa(t); };
const un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function vaultKey(pass, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(items, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vaultKey(pass, salt), new TextEncoder().encode(JSON.stringify(items)));
  return JSON.stringify({ v: 1, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
}
async function unseal(text, pass) {
  const o = JSON.parse(text);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(o.iv) }, await vaultKey(pass, un64(o.salt)), un64(o.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
const superCall = (app, body, jwt) => http(app, '/functions/v1/super-login', body, jwt);
// A vault call is proved by a fresh SMS code, or by a remembered device plus the login.
const vaultCall = async (proof, body) => superCall('vazhi', Object.assign({}, body, proof), proof.device ? await token('vazhi') : undefined);
const myDevice = v => { try { if (v === undefined) return localStorage.getItem('tcDevice'); if (v) localStorage.setItem('tcDevice', v); else localStorage.removeItem('tcDevice'); } catch (e) { /* storage is off */ } return null; };
function lockVault() { vault = null; clearTimeout(vaultTimer); if (group === 'Vault') show(); }
async function saveVault(items) {
  let r;
  const data = await seal(items, vault.pass);
  if (data.length > 480000) throw new Error('Not saved. The vault is full (about 250 KB in all): choose fewer or smaller files.');
  try { r = await vaultCall(vault.proof, { action: 'vault_put', version: vault.version, data }); }
  catch (e) { if (['code_too_old', 'device_unknown'].includes(e.message)) throw new Error('Not saved. The code is too old: lock the vault and open it again.'); throw e; }
  vault.version = r.version; vault.items = items;
}
// Files are read here in the browser and encrypted with the rest of the vault.
function addFiles() {
  const pick = el('input', { type: 'file', multiple: true });
  pick.addEventListener('change', async () => {
    try {
      const add = [], big = [];
      for (const f of pick.files) {
        if (f.size > 100000) { big.push(f.name); continue; }
        const u = new Uint8Array(await f.arrayBuffer());
        let text = null;
        try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(u); if (!text || text.includes(String.fromCharCode(0))) text = null; } catch (e) { text = null; }
        add.push({ app: 'File', what: f.name, user: '', secret: text === null ? '' : text, note: '', file: text === null ? b64(u) : 'text' });
      }
      if (!vault) throw new Error('The vault locked itself. Open it and choose the files again.');
      if (add.length) { await saveVault([...vault.items, ...add]); show(); }
      toast(add.length + ' saved' + (big.length ? '. Too big (over 100 KB): ' + big.join(', ') : ''), big.length > 0);
    } catch (e) { toast(explain(e), true); }
  });
  pick.click();
}
function saveFile(x) {
  const url = URL.createObjectURL(new Blob([x.file === 'text' ? x.secret : un64(x.file)], { type: 'application/octet-stream' }));
  el('a', { href: url, download: x.what }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
async function vaultPage() {
  if (!vault) return [card('Vault', el('p', {}, 'Passwords and keys. Opening it needs your vault passphrase, and a new SMS code unless this device is remembered. It locks by itself after 5 minutes.'), el('p', { className: 'note' }, 'The passphrase is never sent anywhere. If you forget it, nobody can open the vault, so keep it written down at home.'), el('button', { className: 'btn p', on: { click: openVault } }, 'Open the vault'))];
  const fields = x => [{ label: 'App (Vazhi, Slick, …)', value: x.app }, { label: 'What (Supabase, Firebase, Git, …)', value: x.what }, { label: 'User name or ID', value: x.user, required: false }, { label: 'Password or key', value: x.secret, type: 'password' }, { label: 'Note', value: x.note, required: false }];
  const from = v => ({ app: v[0], what: v[1], user: v[2], secret: v[3], note: v[4] });
  return [card('Vault', el('div', { className: 'row' }, act('Add', 'p', 'Add to the vault', '', fields({}), v => saveVault([...vault.items, from(v)])), el('button', { className: 'btn sm p', on: { click: addFiles } }, 'Add files'), el('button', { className: 'btn sm s', on: { click: lockVault } }, 'Lock'), vault.proof.device ? act('Forget all devices', 's', 'Forget all remembered devices?', 'Every phone and PC then needs an SMS code again to open the vault.', [], async () => { await vaultCall(vault.proof, { action: 'devices_forget' }); myDevice(''); lockVault(); }) : null),
    table(['App', 'What', 'User', 'Secret', 'Note', ''], vault.items.map((x, i) => [x, i]), ([x, i]) => {
      const box = el('code', {}, '••••••••');
      return [x.app, x.what, x.user || '—', x.file && !x.secret ? el('button', { className: 'btn sm s', on: { click: () => saveFile(x) } }, 'Download') : el('div', { className: 'acts' }, box, x.file ? el('button', { className: 'btn sm s', on: { click: () => saveFile(x) } }, 'Download') : null, el('button', { className: 'btn sm s', on: { click: e => { const on = box.textContent.startsWith('•'); box.textContent = on ? x.secret : '••••••••'; e.target.textContent = on ? 'Hide' : 'Show'; } } }, 'Show'), el('button', { className: 'btn sm s', on: { click: () => navigator.clipboard.writeText(x.secret).then(() => toast('Copied'), () => toast('Could not copy', true)) } }, 'Copy')), x.note || '',
        el('div', { className: 'acts' }, x.file ? null : act('Edit', 's', 'Edit', '', fields(x), v => saveVault(vault.items.map((y, n) => n === i ? from(v) : y))), act('Delete', 'd', 'Delete ' + x.app + ' ' + x.what + '?', '', [], () => saveVault(vault.items.filter((y, n) => n !== i))))];
    }, 'Nothing saved yet.'))];
}
async function openVault() {
  try {
    const PASS = { label: 'Vault passphrase (12 letters or more)', type: 'password', min: 12 };
    let proof = null, got = null, c = null;
    if (myDevice()) {
      c = await ask('Open the vault', 'This device is remembered, so no SMS code is needed.', [PASS], 'Open');
      if (!c) return;
      proof = { device: myDevice() };
      try { got = await vaultCall(proof, { action: 'vault_get' }); }
      catch (e) { if (e.message !== 'device_unknown') throw e; myDevice(''); got = null; toast('This device is not remembered any more. Use a code.', true); }
    }
    if (!got) {
      const n = await ask('Open the vault', 'We send a new code to your mobile.', [{ label: 'Mobile number', type: 'tel' }], 'Send code');
      if (!n) return;
      const check = await sendCode(n[0]);
      c = await ask('Enter the code', '', [PASS, { label: 'SMS code' }], 'Open');
      if (!c) return;
      proof = { idToken: await check(c[1]) };
      got = await vaultCall(proof, { action: 'vault_get' });
    }
    let items = [];
    if (got.data) {
      try { items = await unseal(got.data, c[0]); } catch (e) { throw new Error('Wrong passphrase.'); }
    } else {
      const again = await ask('New vault', 'Type the passphrase once more. Nobody can recover it for you.', [{ label: 'Vault passphrase', type: 'password' }], 'Make the vault');
      if (!again) return;
      if (again[0] !== c[0]) throw new Error('The two passphrases are not the same.');
    }
    if (proof.idToken && await ask('Remember this device?', 'For 30 days this device opens the vault with your passphrase only, without a second SMS code. Choose this only on your own phone or PC.', [], 'Remember')) {
      try { const d = await vaultCall(proof, { action: 'device_add' }); myDevice(d.device); proof = { device: d.device }; } catch (e) { toast(explain(e), true); }
    }
    vault = { version: got.version, items, pass: c[0], proof };
    clearTimeout(vaultTimer); vaultTimer = setTimeout(lockVault, 5 * 60 * 1000);
    show();
  } catch (e) { toast(explain(e), true); }
}

// ---- moving around
let group = 'Home', page = 'Today', turn = 0;
function goTo(g, p) { group = g; page = p || Object.keys(GROUPS[g])[0]; history.replaceState(null, '', '#' + encodeURIComponent(group + '/' + page)); show(); }
const go = p => goTo(group, p);
const tabs = (names, now, pick) => names.map(n => { const b = el('button', { className: n === now ? 'on' : '', on: { click: () => pick(n) } }, n); if (n === now) b.setAttribute('aria-current', 'page'); return b; });
async function show() {
  const mine = ++turn;
  q('#csv').hidden = !(group === 'Vazhi' && page === 'Auditor report');
  q('#apps').replaceChildren(...tabs(Object.keys(GROUPS), group, g => goTo(g)));
  const subs = Object.keys(GROUPS[group]);
  q('#nav').hidden = subs.length < 2;
  q('#nav').replaceChildren(...tabs(subs, page, go));
  q('#view').replaceChildren(el('p', { className: 'empty' }, 'Loading…'));
  let parts;
  try { parts = await GROUPS[group][page](); } catch (e) { parts = [card(page, el('p', { className: 'err' }, explain(e)))]; }
  if (mine === turn) q('#view').replaceChildren(...parts);
}
function start() {
  q('#login').hidden = true; q('#app').hidden = false; q('#logout').hidden = false;
  const h = decodeURIComponent(location.hash.slice(1)).split('/');
  if (GROUPS[h[0]] && GROUPS[h[0]][h[1]]) { group = h[0]; page = h[1]; }
  show();
}

// ---- SMS code (Firebase Phone Auth, loaded only when a code is asked for)
let fb = null, captcha = null;
async function sendCode(number) {
  const d = number.replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(d)) throw new Error('Enter a 10-digit mobile number.');
  if (!fb) {
    const V = 'https://www.gstatic.com/firebasejs/10.14.1/';
    const [a, m] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js')]);
    const app = a.initializeApp({ apiKey: 'AIzaSyAN41LhEyl8p4YqXHWIQFmCtdVgqQjr3Ug', authDomain: 'coastal-company.firebaseapp.com', projectId: 'coastal-company', appId: '1:465390599399:web:9ed93f70c2c8de0d8cb642' });
    fb = { m, auth: m.initializeAuth(app, { persistence: m.inMemoryPersistence }) };
  }
  if (captcha) captcha.clear();
  const spot = el('div'); q('#captcha').replaceChildren(spot);
  captcha = new fb.m.RecaptchaVerifier(fb.auth, spot, { size: 'invisible' });
  const sent = await fb.m.signInWithPhoneNumber(fb.auth, '+91' + d, captcha);
  return async code => {
    const r = await sent.confirm(code.trim());
    const t = await r.user.getIdToken();
    await fb.m.signOut(fb.auth);
    return t;
  };
}
const FIRE = { 'auth/invalid-verification-code': 'Wrong code.', 'auth/code-expired': 'The code is too old. Ask for a new one.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes.', 'auth/unauthorized-domain': 'This website is not allowed to send codes yet.', 'auth/invalid-app-credential': 'This website is not allowed to send codes yet.' };

let check = null;
const fail = e => { q('#lerr').textContent = explain(e); q('#lerr').hidden = false; };
q('#lf').addEventListener('submit', async e => {
  e.preventDefault(); q('#lerr').hidden = true; q('#lb').disabled = true;
  try {
    if (!check) {
      check = await sendCode(q('#lu').value);
      q('#lu').readOnly = true; q('#codebox').hidden = false; q('#lp').required = true; q('#lb').textContent = 'Log in'; q('#lback').hidden = false; q('#lp').focus();
    } else {
      const idToken = await check(q('#lp').value);
      const apps = Object.keys(SERVERS).filter(a => SERVERS[a].url);
      const done = await Promise.allSettled(apps.map(async a => {
        const r = await superCall(a, { action: 'login', idToken });
        keep(a, await http(a, '/auth/v1/verify', { type: 'magiclink', token_hash: r.token_hash }));
      }));
      done.forEach((r, i) => { if (r.status === 'rejected') problems[apps[i]] = SERVERS[apps[i]].name + ': ' + explain(r.reason); });
      if (!Object.keys(ses).length) { q('#lback').click(); throw new Error(Object.values(problems).join(' ')); }
      start();
    }
  } catch (err) { fail(err); } finally { q('#lb').disabled = false; }
});
q('#lback').addEventListener('click', () => { check = null; q('#lu').readOnly = false; q('#codebox').hidden = true; q('#lp').required = false; q('#lp').value = ''; q('#lb').textContent = 'Send code'; q('#lback').hidden = true; q('#lerr').hidden = true; });
q('#logout').addEventListener('click', logout);
// Log out after 30 minutes without use.
let idle = 0; const touch = () => { clearTimeout(idle); idle = setTimeout(() => { if (Object.keys(ses).length) logout(); }, 30 * 60 * 1000); };
['pointerdown', 'keydown'].forEach(n => addEventListener(n, touch)); touch();
if (Object.keys(ses).length) start();
