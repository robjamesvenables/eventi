// Mavis HQ helpers (Robbie 13 Dec): Google Calendar "coming up" from the private iCal link, and site up/down checks.
const DEF_TZ = 'Asia/Makassar';

// minutes to add to UTC to get the wall clock in tz, at that moment
function tzOffset(tz, ms){
  try {
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms) / 60000;
  } catch (e) { return 480; }
}
// wall clock (as a fake-UTC ms) in tz -> real ms
function wallToReal(wall, tz){ let r = wall - tzOffset(tz, wall) * 60000; return wall - tzOffset(tz, r) * 60000; }

function parseICS(text){
  const lines = String(text).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const evs = []; let cur = null;
  for (const ln of lines) {
    if (ln === 'BEGIN:VEVENT') { cur = { ex: [] }; continue; }
    if (ln === 'END:VEVENT') { if (cur) evs.push(cur); cur = null; continue; }
    if (!cur) continue;
    const i = ln.indexOf(':'); if (i < 0) continue;
    const head = ln.slice(0, i), val = ln.slice(i + 1), parts = head.split(';'), name = parts[0], prm = {};
    parts.slice(1).forEach(x => { const j = x.indexOf('='); if (j > 0) prm[x.slice(0, j)] = x.slice(j + 1).replace(/^"|"$/g, ''); });
    if (name === 'SUMMARY') cur.title = val.replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/gi, ' ').replace(/\\\\/g, '\\');
    else if (name === 'DTSTART') cur.start = { v: val, p: prm };
    else if (name === 'DTEND') cur.end = { v: val, p: prm };
    else if (name === 'RRULE') cur.rrule = val;
    else if (name === 'EXDATE') val.split(',').forEach(v => cur.ex.push(v.slice(0, 8)));
    else if (name === 'RECURRENCE-ID') cur.rid = val.slice(0, 8);
    else if (name === 'UID') cur.uid = val;
    else if (name === 'STATUS') cur.status = val;
  }
  return evs;
}
// "20261218T150000" -> wall ms (fake UTC); also tells if it's all-day / UTC
function wallOf(dt){
  const v = dt.v, m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  return { wall, allDay: !m[4] || dt.p.VALUE === 'DATE', utc: !!m[7], tz: dt.p.TZID || DEF_TZ };
}
const ymd = ms => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

async function calendar(url){
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) return { error: 'Calendar could not load (' + r.status + ')' };
  const evs = parseICS(await r.text()).filter(e => e.start && e.status !== 'CANCELLED');
  const now = Date.now(), from = now - 86400000, to = now + 8 * 86400000;
  const moved = new Set(evs.filter(e => e.rid && e.uid).map(e => e.uid + '|' + e.rid));
  const out = [];
  for (const e of evs) {
    const s = wallOf(e.start); if (!s) continue;
    const tz = s.utc ? 'UTC' : s.tz;
    const dur = e.end && wallOf(e.end) ? wallOf(e.end).wall - s.wall : (s.allDay ? 86400000 : 3600000);
    const push = wall => {
      const start = s.allDay ? wall : wallToReal(wall, tz);
      if (start + dur < from || start > to) return;
      out.push({ t: e.title || '(no title)', start: s.allDay ? new Date(wall).toISOString().slice(0, 10) : new Date(start).toISOString(), allDay: s.allDay, mins: Math.round(dur / 60000) });
    };
    if (!e.rrule || e.rid) { push(s.wall); continue; }
    const R = {}; e.rrule.split(';').forEach(x => { const [k, v] = x.split('='); R[k] = v; });
    const iv = Math.max(1, +(R.INTERVAL || 1)), until = R.UNTIL ? (wallOf({ v: R.UNTIL, p: {} }) || {}).wall : null;
    const byday = (R.BYDAY || '').split(',').filter(Boolean).map(d => d.slice(-2));
    const startDay = Math.floor(s.wall / 86400000), tod = s.wall - startDay * 86400000;
    // walk each day of the window (in the event's own wall time)
    const w0 = Math.floor((from + tzOffset(tz, from) * 60000) / 86400000), w1 = Math.floor((to + tzOffset(tz, to) * 60000) / 86400000);
    let count = 0;
    for (let d = Math.max(w0, startDay); d <= w1; d++) {
      const wall = d * 86400000 + tod, dt = new Date(d * 86400000), diff = d - startDay;
      if (until && wall > until + 86399000) break;
      let ok = false;
      if (R.FREQ === 'DAILY') ok = diff % iv === 0;
      else if (R.FREQ === 'WEEKLY') { const wd = byday.length ? byday : [DAYS[new Date(startDay * 86400000).getUTCDay()]];
        const wk = Math.floor((d + 3) / 7) - Math.floor((startDay + 3) / 7);   // Monday-based weeks
        ok = wd.includes(DAYS[dt.getUTCDay()]) && wk % iv === 0; }
      else if (R.FREQ === 'MONTHLY') { const sd = new Date(startDay * 86400000); const md = new Date(d * 86400000);
        ok = md.getUTCDate() === sd.getUTCDate() && ((md.getUTCFullYear() - sd.getUTCFullYear()) * 12 + md.getUTCMonth() - sd.getUTCMonth()) % iv === 0; }
      else if (R.FREQ === 'YEARLY') { const sd = new Date(startDay * 86400000); ok = dt.getUTCDate() === sd.getUTCDate() && dt.getUTCMonth() === sd.getUTCMonth(); }
      if (!ok) continue;
      const key = ymd(wall);
      if (e.ex.includes(key) || (e.uid && moved.has(e.uid + '|' + key))) continue;
      if (R.COUNT && ++count > +R.COUNT) break;
      push(wall);
    }
  }
  out.sort((a, b) => (a.start < b.start ? -1 : 1));
  return { events: out.slice(0, 60) };
}

async function sites(list){
  return Promise.all(list.slice(0, 20).map(async x => {
    const t0 = Date.now();
    try {
      if (!/^https:\/\//.test(x.u)) return { t: x.t, u: x.u, up: false, code: 0 };
      const r = await fetch(x.u.split('#')[0], { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(7000), headers: { 'User-Agent': 'MavisHQ-check' } });
      return { t: x.t, u: x.u, up: r.status < 400, code: r.status, ms: Date.now() - t0 };
    } catch (e) { return { t: x.t, u: x.u, up: false, code: 0, ms: Date.now() - t0 }; }
  }));
}

module.exports = { calendar, sites, parseICS };
