// Membership guest page - what a guest sees when they scan their own keyring (no login).
// GET /api/member-card?code=5NKGZJ
// Returns only what is safe to show a guest: first name + initial, tier, visit count, perks, a birthday-week flag
// (never the date), what's on (Entertainment Schedule - DJ names and times only, never costs), live menus
// (names, prices, descriptions, allergens - never food cost, ingredients or method) and the venue details the
// managers chose to publish (Membership > Guest page). Never phone, email, notes or birthday.
const L = require('./_lib');
const GP = require('./_gp');
const PR = require('./_prospects');

const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
const q = v => encodeURIComponent(v);
const safe = p => p.catch(() => []);
const parse = v => { if (!v) return null; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return null; } };

// Local date/time in the venue's time zone (Bali by default)
function localNow(tz){
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  const hh = p.hour === '24' ? '00' : p.hour;
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${hh}:${p.minute}` };
}
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = ymd => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(ymd + 'T12:00:00Z').getUTCDay()];
const toMin = hm => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
function niceTime(hm){
  const m = toMin(hm); if (m == null) return '';
  let h = Math.floor(m / 60) % 24; const mi = m % 60; const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12;
  return h + (mi ? ':' + String(mi).padStart(2, '0') : '') + ap;
}
// Our other venues from the guest page (gp.others) -> the app's sister venue panel, with "Open now" on each place
function othersOf(gp, hm){ const o = gp && gp.others; if (!o || !Array.isArray(o.list)) return null;
  return { bold: o.bold === true, title: o.title || '', list: o.list.map(x => Object.assign({}, x, { places: x.places.map(p => Object.assign({ name: p.name, img: p.img, line: p.line }, openState(p, hm))) })) }; }
function openState(v, hm){
  const o = toMin(v.opens), c = toMin(v.closes), n = toMin(hm);
  if (o == null || c == null) return { open: null, label: v.hours || '' };
  const isOpen = c > o ? (n >= o && n < c) : (n >= o || n < c);   // closes after midnight
  const hrs = 'Daily · ' + niceTime(v.opens) + ' – ' + (c === 0 ? 'midnight' : niceTime(v.closes));   // the full times, shown on the place's own page
  return isOpen ? { open: true, label: 'until ' + (c === 0 ? 'midnight' : niceTime(v.closes)), hrs }
                : { open: false, label: 'Opens ' + niceTime(v.opens), hrs };
}
// Birthday ('MM-DD') falls in the 7 days around today?
function birthdayWeek(bd, today){
  if (!/^\d{2}-\d{2}$/.test(bd || '')) return false;
  for (let k = -3; k <= 3; k++) if (addDays(today, k).slice(5) === bd) return true;
  return false;
}

// Demo company only: sample content so the demo always looks alive
function demoContent(today){
  const ev = (k, start, end, dj, sub, venue) => ({ date: addDays(today, k), start, end, title: dj, sub, venue });
  return {
    events: [ev(0, '17:00', '23:00', 'Sunset Sessions', 'DJ Kai · deep house into disco', 'Senja Rooftop'),
             ev(1, '19:00', '23:00', 'Latin Night', 'Live band', 'Saffron & Salt'),
             ev(2, '20:00', '01:00', 'Pool Party', 'DJ Ayu', 'Ombak Beach Club'),
             ev(3, '09:00', '12:00', 'Acoustic Breakfast', 'The Garden Trio', 'Kopi Pagi'),
             ev(5, '17:00', '22:00', 'Sunset Sessions', 'DJ Marco', 'Senja Rooftop')],
    venues: GP.DEMO_VENUES,
    reward: { visits: 50, text: 'Dinner for two on us' },
    menus: {
      food: [{ name: 'Dinner', venue: 'Harbour', sections: [
        { name: 'Starters', dishes: [{ name: 'Burrata, Roasted Tomatoes & Basil Oil', price: 165000, allergens: ['Dairy', 'Gluten'] }, { name: 'Tuna Crudo, Yuzu & Chilli', price: 195000, allergens: ['Fish', 'Soy', 'Sesame'] }] },
        { name: 'Mains', dishes: [{ name: 'Truffle Tagliatelle', price: 210000, allergens: ['Gluten', 'Dairy', 'Egg'] }, { name: 'Grilled Barramundi, Lemon Butter', price: 245000, allergens: ['Fish', 'Dairy'] }, { name: 'Prawn Linguine', price: 230000, allergens: ['Shellfish', 'Gluten'] }] }] }],
      drinks: [{ name: 'Cocktails', venue: 'Rooftop', sections: [
        { name: 'Signatures', dishes: [{ name: 'Ember Spritz', price: 145000, desc: 'Aperol, passionfruit, prosecco' }, { name: 'Tide Margarita', price: 155000, desc: 'Tequila, lime, smoked salt' }, { name: 'Rooftop Negroni', price: 160000, desc: 'Gin, Campari, coconut vermouth' }] }] }]
    }
  };
}

function liveMenus(rows, kind){
  return (rows || []).filter(r => r.section === 'live').map(r => {
    const c = parse(r.content) || {};
    const sections = (c.sections || []).map(s => ({
      name: s.name || '',
      dishes: (s.dishes || []).filter(d => d && d.name).map(d => ({
        name: d.name, price: d.price ? Number(String(d.price).replace(/[^\d.]/g, '')) || null : null,
        desc: d.description && !/^n\/?a$/i.test(String(d.description).trim()) ? String(d.description).slice(0, 200) : '',
        allergens: (d.allergens || []).filter(Boolean).slice(0, 8),
        photo: /^https:\/\//.test(d.photo || '') ? d.photo : ''
      }))
    })).filter(s => s.dishes.length);
    return { name: r.name || (kind === 'food' ? 'Menu' : 'Drinks'), venue: r.area || '', sections };
  }).filter(m => m.sections.length);
}

// Bottom bar (Book + Contact): a room booking link, one booking link per place, and the venue's contact rows.
// Only clean values get through - https links, digits for WhatsApp, a real-looking email, an Instagram name.
const https = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '').trim()) ? String(u).trim().slice(0, 400) : '';
const waOf = w => String(w || '').replace(/\D/g, '').slice(0, 16);
const phoneOf = p => String(p || '').replace(/[^\d+ ]/g, '').trim().slice(0, 24);
const cleanContact = c => { c = c || {}; return { phone: String(c.phone || '').replace(/[^\d+ ]/g, '').trim().slice(0, 24), wa: String(c.wa || '').replace(/\D/g, '').slice(0, 16),
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email || '').trim()) ? String(c.email).trim().slice(0, 120) : '', map: https(c.map), ig: String(c.ig || '').replace(/[^\w.]/g, '').slice(0, 40) }; };

// Sales demo keyring (see _prospects.js): the same page a member gets, filled with that venue's own content
// Sales sample keyrings sent to venues whose demo page isn't made yet: a friendly "being set up" page with their name, never an error
const PENDING = { S5PCJX: 'Spice Islands',
  F4VELA: 'La Favela' };
function prospectCard(pro, code, ov, gslug){
  const now = localNow(pro.tz || 'Asia/Makassar');   // the venue's own clock (Surabaya = Jakarta time)
  // Linked to the back office (the demo company saved this prospect's page there): what the team saved, else the built-in demo
  if (ov) { const pg = ov.page || {};
    const baseContent = pro.content;   // the demo's own colours always win, so a slip in the editor can't change a prospect's page while it's being shown
    pro = Object.assign({}, pro, { content: ov.content ? (t => { const b = (baseContent && baseContent(t)) || {}, mine = {}; Object.keys((ov.content && ov.content.theme) || {}).forEach(k => { if (/^#[0-9a-f]{6}$/i.test(ov.content.theme[k] || '')) mine[k] = ov.content.theme[k]; }); const c = b.theme ? Object.assign({}, ov.content, { theme: b.theme }) : Object.assign({}, ov.content); if (c.others === undefined && b.others) c.others = b.others; if (b.places) { c.places = Object.assign({}, c.places || {}); Object.keys(b.places).forEach(k => { const sp = b.places[k]; if (!sp || !sp.other) return; const m = Object.assign({}, sp, c.places[k] || {}); ['img', 'app', 'badge', 'area'].forEach(f => { if (!m[f] && sp[f]) m[f] = sp[f]; }); m.other = true; c.places[k] = m; }); }   /* sister venue (e.g. Surabaya on Trans Bali): keep its photo + link to its own app even when the back office saved the page without them (Robbie 22 Nov) */ if (!c.placesTitle && b.placesTitle) c.placesTitle = b.placesTitle; return c; }) : pro.content, acts: ov.content && Array.isArray(ov.content.acts) ? ov.content.acts.filter(a => a && a.title && Array.isArray(a.every)) : pro.acts,
      venues: Array.isArray(pg.venues) && pg.venues.length ? pg.venues.filter(v => v && v.name && !(Array.isArray(pg.hidden) ? pg.hidden : []).map(x => String(x).toLowerCase()).includes(String(v.name).toLowerCase())).slice(0, 12) : pro.venues,
      contact: pg.contact || pro.contact, stay: pg.stay != null ? pg.stay : pro.stay, stayWa: pg.stayWa != null ? pg.stayWa : pro.stayWa, stayPhone: pg.stayPhone != null ? pg.stayPhone : pro.stayPhone, stayPerk: pg.stayPerk != null ? pg.stayPerk : pro.stayPerk,
      reward: pg.reward && pg.reward.visits ? { target: +pg.reward.visits, text: String(pg.reward.text || '') } : pg.reward === null ? null : pro.reward });
    const pk = ov.perks && ov.perks[pro.tier === 'vip' ? 'vip' : 'member'];
    if (Array.isArray(pk)) pro.perks = pk.slice(0, 8).map(x => String(x || '').slice(0, 60)), pro.perkIcons = pro.perks.map((x, i) => { const v = String((((ov.perks.icons || {})[pro.tier === 'vip' ? 'vip' : 'member']) || [])[i] || ''); return /^[a-z]{2,10}$/.test(v) ? v : ''; });
  }
  const venues = pro.venues.map(v => Object.assign({ name: v.name, area: v.area || '', email: v.email || '', map: v.map || '', review: v.review || '', wa: v.wa || '', phone: v.phone || '', book: https(v.book), own: !!v.own, ig: String(v.ig || '').replace(/[^\w.]/g, '').slice(0, 40) }, openState(v, now.hm)));
  const events = [];
  for (let i = 0; i <= 6; i++) {
    const day = addDays(now.date, i), wd = new Date(day + 'T12:00:00Z').getUTCDay();
    (pro.acts || []).forEach(a => { if (a.every.includes(wd)) events.push({ date: day, start: a.start, end: a.end, title: a.title, sub: a.line, venue: a.venue, ic: /^(music|kids|market|food|drinks|sport|yoga|party|art|film|star|time|none)$/.test(a.ic || '') ? a.ic : '' }); });
  }
  const fmtEv = e => ({ day: dow(e.date), date: e.date, title: e.title, sub: e.sub, venue: e.venue, ic: e.ic || '', time: e.start ? niceTime(e.start) + (e.end ? ' - ' + niceTime(e.end) : '') : '' });
  const tonight = events.filter(e => e.date === now.date && !(e.end && toMin(e.end) > toMin(e.start || '00:00') && toMin(e.end) <= toMin(now.hm))).map(fmtEv);
  const week = events.filter(e => e.date > now.date).map(fmtEv);
  const gp = GP.build(pro.content(now.date), { company: (ov && ov.co) || 'demo', code, venues, today: now.date, who: pro.first, vip: pro.tier === 'vip', contact: cleanContact(pro.contact) });
  const oth = othersOf(gp, now.hm);
  const rv = venues.find(v => v.review);
  const dimg = v => /^\/demo-guest\/[a-z0-9._-]+$/i.test(String(v || '')) ? String(v) : '';
  const hotels = (Array.isArray(pro.hotels) ? pro.hotels : []).slice(0, 6).map(h => ({ key: String(h.key || '').replace(/[^a-z0-9]/gi, '').slice(0, 20), name: String(h.name || '').slice(0, 60), city: String(h.city || '').slice(0, 40),
    img: dimg(h.img), line: String(h.line || '').slice(0, 90), book: https(h.book),
    places: (h.places || []).slice(0, 8).map(x => Object.assign({ name: String(x.name || '').slice(0, 40), img: dimg(x.img), line: String(x.line || '').slice(0, 60) }, openState(x, now.hm))),
    rooms: (h.rooms || []).slice(0, 8).map(x => ({ name: String(x.name || '').slice(0, 40), img: dimg(x.img) })) })).filter(h => h.key && h.name);
  const ourRooms = (Array.isArray(pro.ourRooms) ? pro.ourRooms : []).slice(0, 8).map(r => ({ name: String(r.name || '').slice(0, 40), line: String(r.line || '').slice(0, 90), img: dimg(r.img),
    imgs: (r.imgs || []).slice(0, 20).map(x => ({ img: dimg(x.img), th: dimg(x.th) })).filter(x => x.img), benefits: (r.benefits || []).slice(0, 6).map(b => String(b).slice(0, 80)),
    details: (r.details || []).slice(0, 10).map(g => [String(g[0] || '').slice(0, 30), (g[1] || []).slice(0, 12).map(x => String(x).slice(0, 80))]) })).filter(r => r.name);   // a hotel's own room types (Book / Enquire)
  const bt = pro.bookTop && https(pro.bookTop.url) ? { url: https(pro.bookTop.url), label: String(pro.bookTop.label || 'Book').slice(0, 30), via: String(pro.bookTop.via || '').slice(0, 30) } : null;
  const coaches = (Array.isArray(pro.coaches) ? pro.coaches : []).slice(0, 12).map(c => ({ name: String(c.name || '').slice(0, 40), ini: String(c.ini || c.name || '?').slice(0, 3), img: dimg(c.img),
    tags: (c.tags || []).slice(0, 4).map(t => String(t).slice(0, 30)), line: String(c.line || '').slice(0, 90), bio: String(c.bio || '').slice(0, 600), book: https(c.book) })).filter(c => c.name);
  const nb = pro.newbie && Array.isArray(pro.newbie.rows) ? { title: String(pro.newbie.title || '').slice(0, 30), cta: String(pro.newbie.cta || '').slice(0, 40), url: https(pro.newbie.url),
    rows: pro.newbie.rows.slice(0, 6).map(r => ({ icon: String(r.icon || '').slice(0, 10), title: String(r.title || '').slice(0, 40), text: String(r.text || '').slice(0, 160) })) } : null;
  const wall = (Array.isArray(pro.wall) ? pro.wall : []).slice(0, 20).map(p => ({ club: !!p.club, by: String(p.by || '').slice(0, 40), ini: String(p.ini || '').slice(0, 3), when: String(p.when || '').slice(0, 30),
    text: String(p.text || '').slice(0, 300), img: dimg(p.img), clap: Math.max(0, +p.clap || 0), fire: Math.max(0, +p.fire || 0) })).filter(p => p.text);
  // One-app hotels: the Hotel Guide's own bits the members page doesn't have (Robbie 12 Dec) - the lift floor guide and what's on the doorstep
  let gx = null;
  try { const GD = require('./_guides'), g = GD.get(gslug || GD.byMember(code));
    if (g && g.company) gx = { floors: (g.floors || []).slice(0, 12).map(f => ({ lv: String(f.lv || '').slice(0, 6), title: String(f.title || '').slice(0, 60), line: String(f.line || '').slice(0, 90) })),
      nearby: (g.nearby || []).slice(0, 6).map(n => ({ img: dimg(n.img), title: String(n.title || '').slice(0, 50), line: String(n.line || '').slice(0, 70) })),
      trips: (g.trips || []).slice(0, 8).map(t => [String(t[0] || '').slice(0, 40), String(t[1] || '').slice(0, 40)]) }; } catch (e) {}
  return { ok: true, tz: pro.tz || 'Asia/Makassar', guideX: gx, kind: pro.kind === 'padel' ? 'padel' : '', ourRooms, roomsTitle: String(pro.roomsTitle || '').slice(0, 30), roomsWa: waOf(pro.roomsWa), bookTop: bt, coaches, newbie: nb, wall, soloWa: waOf(pro.soloWa), guide: /^[a-z0-9-]{2,30}$/.test(pro.guide || '') ? pro.guide : '', brand: pro.brand, logo: pro.logo, icon: pro.icon || '', hotels: oth ? oth.list : hotels, hotelsBold: oth ? oth.bold : false, hotelsTitle: oth ? oth.title : '', code, first: pro.first, tier: pro.tier, visits: pro.visits, favourite: pro.favourite, gp,
    since: pro.since, perks: pro.perks, perkIcons: pro.perkIcons, offers: true, reviewAsk: rv ? { venue: rv.name, date: addDays(now.date, -1), when: 'yesterday', demo: true } : null,
    birthdayWeek: false, tonight, week, menus: { food: [], drinks: [] }, venues, stay: https(pro.stay), stayWa: waOf(pro.stayWa), stayPhone: phoneOf(pro.stayPhone), contact: cleanContact(pro.contact),
    reward: pro.reward ? { target: pro.reward.target, text: pro.reward.text, done: Math.min(pro.visits, pro.reward.target), left: Math.max(0, pro.reward.target - pro.visits), round: 0 } : null };
}

module.exports = async (req, res) => {
  try {
    const code = clean((req.query && req.query.code) || '');
    if (!code) return L.send(res, 400, { ok: false, reason: 'no code' });
    const pro = PR.get(code);
    if (pro) {   // sales demo keyring: that venue's own page, no database
      // The demo company may have this prospect's page saved in its back office (Design your page): then the page is what they saved
      let ms = null, ov = null;
      try {
        const kk = (await L.db('member_keyrings?select=company_id&code=eq.' + q(code)))[0];
        if (kk) {
          const [sts, gps] = await Promise.all([
            safe(L.db('app_settings?select=key,value&company_id=eq.' + q(kk.company_id) + '&key=in.(mk_settings,member_page,member_perks)')),
            safe(L.db('guest_page?select=content&company_id=eq.' + q(kk.company_id)))]);
          const set = {}; sts.forEach(r => { set[r.key] = parse(r.value); });
          ms = set.mk_settings;
          const key = PR.keyOf(code), gc = gps[0] && gps[0].content;
          if (key && gc && gc.as === key) ov = { co: kk.company_id, content: gc, page: set.member_page && set.member_page.as === key ? set.member_page : null, perks: set.member_page && set.member_page.as === key ? set.member_perks : null };
        }
      } catch (e) {}
      const card = prospectCard(pro, code, ov);
      // Mavis Club network: only when the demo company switched it on (Members Club > Settings). Off = nothing shows.
      if (ms && ms.club && ms.club.on && Array.isArray(pro.club)) card.club = PR.club(pro.club, card.first);
      return L.send(res, 200, card);
    }
    const k = (await L.db('member_keyrings?select=code,company_id,member_id&code=eq.' + q(code)))[0];
    if (!k) return L.send(res, 200, PENDING[code] ? { ok: false, reason: 'pending', brand: PENDING[code] } : { ok: false, reason: 'unknown' });
    const co = k.company_id;
    const [cos, settings, gpRows] = await Promise.all([
      safe(L.db('companies?select=name,code,logo&id=eq.' + q(co))),
      safe(L.db('app_settings?select=key,value&company_id=eq.' + q(co) + '&key=in.(member_perks,member_page,mk_rewards,mk_venue_qr)')),
      safe(L.db('guest_page?select=content&company_id=eq.' + q(co)))
    ]);
    const company = cos[0] || {};
    const isDemo = company.code === 'MAVIS';
    const brand = company.name || 'Members Club';
    const logo = /^(https:\/\/|data:image\/)/.test(company.logo || '') && String(company.logo).length < 400000 ? company.logo : '';
    const set = {}; settings.forEach(s => { set[s.key] = parse(s.value); });
    const page = set.member_page || {};
    const tz = page.tz || 'Asia/Makassar';
    const now = localNow(tz);
    const demo = isDemo ? demoContent(now.date) : null;

    // The venue's one keyring QR (every keyring at this venue has it): the guest types the last 4 digits of their phone once
    const vq = set.mk_venue_qr && typeof set.mk_venue_qr.code === 'string' ? set.mk_venue_qr.code : '';
    if (!k.member_id && vq && vq === code) {
      const ct = cleanContact(page.contact), v0 = (Array.isArray(page.venues) ? page.venues : []).find(v => v && (v.wa || v.phone)) || {};
      return L.send(res, 200, { ok: true, venue: true, brand, logo, code, wa: ct.wa || waOf(page.stayWa) || waOf(v0.wa), phone: ct.phone || phoneOf(page.stayPhone) || phoneOf(v0.phone) });
    }
    if (!k.member_id) return L.send(res, 200, { ok: true, blank: true, brand, logo });
    const m = (await L.db('members?select=id,name,tier,birthday,created_at,consent&id=eq.' + q(k.member_id)))[0];
    if (!m) return L.send(res, 200, { ok: true, blank: true, brand, logo });

    const weekEnd = addDays(now.date, 6);
    const [visits, stages, bookings] = await Promise.all([
      safe(L.db('member_visits?select=venue,visit_date&member_id=eq.' + q(m.id) + '&limit=5000')),
      safe(L.db('dj_stages?select=id,name&company_id=eq.' + q(co))),
      safe(L.db('dj_bookings?select=stage_id,date,start_time,end_time,dj_name,type&company_id=eq.' + q(co) + '&date=gte.' + now.date + '&date=lte.' + weekEnd + '&order=date.asc,start_time.asc&limit=200')),
    ]);

    // Card
    const byVenue = {};
    visits.forEach(v => { const n = v.venue || 'Other'; byVenue[n] = (byVenue[n] || 0) + 1; });
    let favourite = Object.keys(byVenue).sort((a, b) => byVenue[b] - byVenue[a])[0] || '';
    if (isDemo && GP.DEMO_RENAME[favourite.toLowerCase()]) favourite = GP.DEMO_RENAME[favourite.toLowerCase()];
    const parts = String(m.name || '').trim().split(/\s+/).map(w => w ? w.charAt(0).toUpperCase() + w.slice(1) : w);   // names always start with a capital
    const first = parts[0] + (parts[1] ? ' ' + parts[1][0] + '.' : '');
    const tier = m.tier === 'vip' ? 'vip' : 'member';
    // One-app hotels (Trans, 12 Dec): a company linked to a Hotel Guide shows that hotel's full members page
    // (the same content as its demo), with the real member's name, level and visits
    try {
      const GD = require('./_guides'), gs = GD.byCompany(co), gd = gs && GD.get(gs), tp = gd && gd.member && PR.get(gd.member);
      if (tp) {
        const yr = new Date(m.created_at || Date.now()).getFullYear();
        // The visit card follows the hotel's back office (Membership > Perks, reward and venues): visits box empty = no card (Robbie 15 Dec, Christmas launch without it)
        // Perks too, once the hotel has saved its own list: the guest sees exactly what the Front desk sees on Check perks
        const myPerks = set.member_perks && (set.member_perks.member || set.member_perks.vip) ? set.member_perks : null;
        const rwOv = Object.prototype.hasOwnProperty.call(page, 'reward') || myPerks ? Object.assign({ page: Object.prototype.hasOwnProperty.call(page, 'reward') ? { reward: page.reward } : {} }, myPerks ? { perks: myPerks } : {}) : null;
        const card = prospectCard(Object.assign({}, tp, { first: parts[0] || tp.first, tier, visits: visits.length, since: yr, favourite: favourite || tp.favourite }), code, rwOv, gs);
        card.offers = m.consent !== false;
        // "How was your visit?" only after a real visit in the last 2 days (never the demo's made-up "last night")
        const today = localNow(tp.tz || 'Asia/Makassar').date, lastV = visits.filter(v => v.visit_date && v.visit_date >= addDays(today, -2) && v.visit_date <= today).sort((a, b) => String(b.visit_date).localeCompare(String(a.visit_date)))[0];
        const rvv = lastV && (card.venues || []).find(v => v.review && String(v.name).toLowerCase() === String(lastV.venue || '').toLowerCase());
        card.reviewAsk = rvv ? { venue: rvv.name, date: lastV.visit_date, when: lastV.visit_date === today ? 'today' : lastV.visit_date === addDays(today, -1) ? 'yesterday' : 'recent' } : null;
        return L.send(res, 200, card);
      }
    } catch (e) { console.warn('guide member page', e && e.message); }
    // Same starting perks the app shows until a manager changes them (Membership > Perks, reward and venues)
    const savedPerks = set.member_perks && (set.member_perks.member || set.member_perks.vip) ? set.member_perks : null;
    const perksAll = savedPerks || { member: ['15% off food and drinks'], vip: ['15% off food and drinks'], icons: { member: ['pct'], vip: ['pct'] } };
    const perks = Array.isArray(perksAll[tier]) ? perksAll[tier].slice(0, 8).map(x => String(x || '').slice(0, 60)) : [];
    const perkIcons = perks.map((x, i) => { const v = String(((perksAll.icons || {})[tier] || [])[i] || ''); return /^[a-z]{2,10}$/.test(v) ? v : ''; });   // icons a manager picked

    // What's on: Entertainment Schedule (DJ name, area, times - nothing else)
    const stageName = {}; stages.forEach(s => { stageName[s.id] = s.name; });
    let events = bookings.filter(b => b.dj_name).map(b => ({
      date: b.date, start: (b.start_time || '').slice(0, 5), end: (b.end_time || '').slice(0, 5),
      title: b.dj_name, sub: b.type === 'takeover' ? 'Takeover' : 'Live DJ', venue: (isDemo && GP.DEMO_RENAME[String(stageName[b.stage_id] || '').toLowerCase().trim()]) || stageName[b.stage_id] || ''
    }));
    // Who's playing, typed in on the Guest page (for places that don't use the Entertainment Schedule): a date, or every week on set days
    const gpRaw = gpRows[0] && gpRows[0].content;
    const acts = Array.isArray(gpRaw && gpRaw.acts) ? gpRaw.acts : [];
    const tm = v => /^\d{2}:\d{2}$/.test(v || '') ? v : '';
    for (let i = 0; i <= 6; i++) {
      const day = addDays(now.date, i), wd = new Date(day + 'T12:00:00Z').getUTCDay();
      acts.forEach(a => { if (!a || !a.title) return;
        const on = a.date ? a.date === day : Array.isArray(a.every) && a.every.map(Number).includes(wd);
        if (on) events.push({ date: day, start: tm(a.start), end: tm(a.end), title: String(a.title).slice(0, 60), sub: String(a.line || '').slice(0, 60), venue: String(a.venue || '').slice(0, 40), ic: /^(music|kids|market|food|drinks|sport|yoga|party|art|film|star|time|none)$/.test(a.ic || '') ? a.ic : '' });
      });
    }
    events.sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
    if (!events.length && demo) events = demo.events;
    const fmtEv = e => ({ day: dow(e.date), date: e.date, title: e.title, sub: e.sub, venue: e.venue, ic: e.ic || '',
      time: e.start ? niceTime(e.start) + (e.end ? ' - ' + niceTime(e.end) : '') : '' });
    const tonight = events.filter(e => e.date === now.date && !(e.end && toMin(e.end) > toMin(e.start || '00:00') && toMin(e.end) <= toMin(now.hm))).map(fmtEv);
    const week = [];
    events.filter(e => e.date > now.date).forEach(e => { if (!week.find(w => w.date === e.date && w.venue === e.venue)) week.push(fmtEv(e)); });

    // Menus
    // Menus are not on the guest page (it's for what's on and offers)
    const menus = { food: [], drinks: [] };

    // Venues + rewards (Membership > Guest page)
    let venues = Array.isArray(page.venues) && page.venues.length ? page.venues : (demo ? demo.venues : []);
    if (demo && GP.isOldDemo(venues)) venues = GP.renameDemo(venues);
    if (demo) venues = venues.map(v => { const dv = v && GP.DEMO_VENUES.find(x => x.name === v.name); return dv && (!v.email || !v.review) ? Object.assign({}, v, { email: v.email || dv.email, review: v.review || dv.review }) : v; });   // demo: sample emails + review links
    const hid = (Array.isArray(page.hidden) ? page.hidden : []).map(x => String(x).toLowerCase());   // venues Robbie switched off in My clients - kept, just not shown (26 Nov)
    venues = venues.filter(v => v && v.name && !hid.includes(String(v.name).toLowerCase())).slice(0, 12).map(v => Object.assign({ name: v.name, area: String(v.area || '').slice(0, 30), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v.email || '').trim()) ? String(v.email).trim().slice(0, 120) : '', map: v.map || '', review: /^https:\/\/[^\s"'<>]+$/i.test(String(v.review || '').trim()) ? String(v.review).trim().slice(0, 400) : '', wa: String(v.wa || '').replace(/\D/g, ''), phone: v.phone || '', book: https(v.book), own: !!v.own, ig: String(v.ig || '').replace(/[^\w.]/g, '').slice(0, 40) }, openState(v, now.hm)));
    // Google review ask: they were checked in at a place in the last 2 days (demo: always, so it can be shown)
    let reviewAsk = null;
    const lastV = visits.filter(v => v.visit_date && v.visit_date >= addDays(now.date, -2) && v.visit_date <= now.date).sort((a, b) => String(b.visit_date).localeCompare(String(a.visit_date)))[0];
    const vr = name => venues.find(v => v.review && name && v.name.toLowerCase() === String(name).toLowerCase());
    if (lastV && vr(lastV.venue)) reviewAsk = { venue: vr(lastV.venue).name, date: lastV.visit_date, when: lastV.visit_date === now.date ? 'today' : lastV.visit_date === addDays(now.date, -1) ? 'yesterday' : 'recent' };
    else if (demo) { const v = venues.find(x => x.review); if (v) reviewAsk = { venue: v.name, date: addDays(now.date, -1), when: 'yesterday', demo: true }; }
    const rw = page.reward && page.reward.visits ? page.reward : (demo ? demo.reward : null);
    // Rounds: every time staff tap "Reward given" the count starts again (Mavis Club > member > Reward given)
    const given = Array.isArray((set.mk_rewards || {})[m.id]) ? set.mk_rewards[m.id].length : 0;
    const tgt = rw ? Number(rw.visits) : 0, inRound = tgt ? Math.max(0, visits.length - given * tgt) : 0;
    const reward = rw && tgt > 0 ? { target: tgt, text: String(rw.text || '').slice(0, 80), done: Math.min(inRound, tgt), left: Math.max(0, tgt - inRound), round: given } : null;

    // Marketing: photo slides, daily deals, coming up, gallery (Membership > Guest page)
    let gpc = gpRows[0] && gpRows[0].content;
    if (!GP.hasContent(gpc) && demo) gpc = Object.assign(GP.demo(now.date), gpc && gpc.order ? { order: gpc.order, off: gpc.off || {} } : {});
    else if (demo && gpc) gpc = GP.topUpDemo(gpc, now.date);   // a saved demo page still gets newer demo extras (Instagram names, new photos)
    const gp = GP.build(gpc || {}, { company: co, code, venues, today: now.date, who: first, vip: tier === 'vip', contact: cleanContact(page.contact) });
    const oth = othersOf(gp, now.hm);

    // The numbers: one page open, and a view for every card shown (not when staff preview it)
    if (!(req.query && req.query.pv)) {
      const rows = [{ company_id: co, item: 'page', kind: 'open' }]
        .concat(gp.slides.concat(gp.deals, gp.events).map(x => ({ company_id: co, item: x.id, kind: 'view' })));
      try { await L.db('guest_page_hits', { method: 'POST', body: rows, headers: { Prefer: 'return=minimal' } }); } catch (e) {}
    }

    return L.send(res, 200, {
      ok: true, brand, logo, code, vq, first, tier, visits: visits.length, favourite, gp, hotels: oth ? oth.list : [], hotelsBold: oth ? oth.bold : false, hotelsTitle: oth ? oth.title : '',
      since: new Date(m.created_at).getFullYear(), perks, perkIcons, offers: m.consent === true, reviewAsk,
      birthdayWeek: birthdayWeek(m.birthday, now.date),
      tonight: tonight.slice(0, 12), week: week.slice(0, 40), menus, venues, reward, stay: https(page.stay), stayWa: waOf(page.stayWa), stayPhone: phoneOf(page.stayPhone), stayPerk: String(page.stayPerk || '').trim().slice(0, 18), contact: cleanContact(page.contact)
    });
  } catch (e) {
    console.error(e);
    return L.send(res, 500, { ok: false, reason: 'error' });
  }
};
