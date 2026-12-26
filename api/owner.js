// Mavis Owner platform - only the Mavis owner account can use any of this.
// POST { action, ... } with the caller's session token.
//  overview                     -> clients (with staff, activity, storage), invoices, settings, errors
//  create   { name, code, first, last, email, price, currency, venues, trial_days, bill_* }
//  update   { company_id, name?, venues_paid?, price?, currency?, status?, trial_ends?, paid_until?, notes?, plan? ('full' | 'membership'), bill_* }
//  send_login { profile_id }    -> fresh one-time login link for a client's Super Admin
//  settings_save { settings }   -> your business details, bank, QRIS picture
//  invoice_create { company_id, period_label, qty, unit_price, due }
//  invoice_update { id, status?, paid_method?, due? }
//  invoice_delete { id }        (drafts only)
//  client_delete { company_id }  (only clients never used: no paid bills, nobody logged in)
//  errors_clear
//  support_open { company_id }  -> Robbie steps into a client's app (only while their Mavis Support switch is on)
//  support_back                 -> back to his own company
//  hq_live                      -> Mavis HQ: Google Calendar "coming up", site checks, web visits (last 7 days)
const L = require('./_lib');
const HQ = require('./_hq');

const BILL_FIELDS = ['bill_attn', 'bill_address', 'bill_email', 'bill_phone'];
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);

async function makeInvite(profileId, createdBy){
  const token = L.newToken();
  await L.db('invites', { method: 'POST', body: { token, profile_id: profileId, created_by: createdBy, expires_at: new Date(Date.now() + 48 * 3600000).toISOString() } });
  return token;
}
async function uniqueUsername(code, first, last){
  const base = [code, L.slug(first), L.slug(last)].filter(Boolean).join('-');
  let name = base, n = 2;
  while ((await L.db('profiles?select=id&username=eq.' + encodeURIComponent(name))).length) { name = base + '-' + n; n++; }
  return name;
}
// Mavis Support switch (Admin Console): on unless the client turned it off
async function supportOn(co){
  const r = (await L.db('app_settings?select=value&key=eq.mavis_support&company_id=eq.' + encodeURIComponent(co)).catch(() => []))[0];
  let v = r ? r.value : null; try { while (typeof v === 'string' && /^["{\[]/.test(v)) v = JSON.parse(v); } catch (e) {}
  return !(v === '0' || v === 0 || v === false || v === 'off');
}
async function getSettings(){
  const rows = await L.db('owner_settings?select=key,value');
  const s = {}; rows.forEach(r => { s[r.key] = r.value; });
  return s;
}
async function nextInvoiceNumber(){
  const year = new Date().getFullYear();
  const rows = await L.db('owner_settings?select=value&key=eq.invoice_counter');
  const cur = rows[0] && rows[0].value && rows[0].value.year === year ? rows[0].value.n : 0;
  const n = cur + 1;
  await L.db('owner_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'invoice_counter', value: { year, n } } });
  return 'MV-' + year + '-' + String(n).padStart(3, '0');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return L.send(res, 405, { ok: false });
  if (!L.SERVICE_KEY) return L.send(res, 503, { ok: false, reason: 'notset' });
  try {
    const me = await L.caller(req);
    if (!me) return L.send(res, 401, { ok: false, reason: 'login' });
    if (!me.is_owner) return L.send(res, 403, { ok: false, reason: 'owner only', message: 'This page is for Mavis only.' });
    const b = L.body(req);

    if (b.action === 'overview') {
      const [companies, profiles, invoices, files, errors, settings, enquiries] = await Promise.all([
        L.db('companies?select=*&order=created_at.asc'),
        L.db('profiles?select=id,company_id,username,first_name,last_name,role,active,user_id,last_login,last_seen,email,is_owner'),
        L.db('invoices?select=*&order=created_at.desc&limit=500'),
        L.db('shared_files?select=company_id,size_bytes').catch(() => []),
        L.db('app_errors?select=*&order=created_at.desc&limit=200').catch(() => []),
        getSettings(),
        L.db('mavis_enquiries?select=*&order=created_at.desc&limit=300').catch(() => [])
      ]);
      const home = settings.support_home || me.company_id;
      const supRows = await L.db('app_settings?select=company_id,value&key=eq.mavis_support').catch(() => []);
      const supOff = supRows.filter(r => { let v = r.value; try { while (typeof v === 'string' && /^["{\[]/.test(v)) v = JSON.parse(v); } catch (e) {} return v === '0' || v === 0 || v === false || v === 'off'; }).map(r => r.company_id);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const clients = companies.map(c => {
        const people = profiles.filter(p => p.company_id === c.id && !p.is_owner);   // Robbie visiting as Mavis Support isn't their staff
        const active = people.filter(p => p.active !== false);
        const seen = people.map(p => p.last_seen || p.last_login).filter(Boolean).sort().reverse();
        const byRole = {}; active.forEach(p => { byRole[p.role] = (byRole[p.role] || 0) + 1; });
        return {
          id: c.id, code: c.code, name: c.name, logo: c.logo || null, created_at: c.created_at,
          status: c.status || 'active', trial_ends: c.trial_ends, paid_until: c.paid_until,
          venues_paid: c.venues_paid || 1, venues_used: 1, price: Number(c.price || 0), currency: c.currency || 'IDR',
          notes: c.notes || '', bill_attn: c.bill_attn || '', bill_address: c.bill_address || '', bill_email: c.bill_email || '', bill_phone: c.bill_phone || '',
          staff: active.length, by_role: byRole,
          active_today: people.filter(p => (p.last_seen || p.last_login) && new Date(p.last_seen || p.last_login) >= today).length,
          last_active: seen[0] || null,
          guide: (() => { try { return require('./_guides').byCompany(c.id) || ''; } catch (e) { return ''; } })(),   // guide-only clients (Trans): staff don't log in, Rob runs it
          storage_bytes: files.filter(f => f.company_id === c.id).reduce((s, f) => s + (Number(f.size_bytes) || 0), 0),
          superadmins: people.filter(p => p.role === 'superadmin').map(p => ({ id: p.id, name: (p.first_name + ' ' + (p.last_name || '')).trim(), username: p.username, email: p.email, active: p.active !== false, has_login: !!p.user_id, last_active: p.last_seen || p.last_login || null })),
          is_mine: c.id === home,
          support: !supOff.includes(c.id)
        };
      });
      const safeSettings = Object.assign({}, settings); delete safeSettings.invoice_counter;
      // Hotel Guide phone alerts: only how many phones and the sent log come to the page - the phones' addresses stay here
      const G = require('./_guides'), galerts = {};
      Object.keys(safeSettings).forEach(k => { if (!/^gpush:|^galog:/.test(k)) return; const slug = k.split(':')[1]; let v = safeSettings[k]; try { while (typeof v === 'string') v = JSON.parse(v); } catch (e) {}
        const g = galerts[slug] || (galerts[slug] = { slug, brand: (G.get(slug) || {}).brand || slug, phones: 0, recent: 0, log: [] });
        if (k.startsWith('gpush:')) { const l = Array.isArray(v) ? v : []; g.phones = l.length; g.recent = l.filter(x => Date.now() - new Date(x.at).getTime() < 15 * 60000).length; } else g.log = Array.isArray(v) ? v.slice(0, 20) : [];
        delete safeSettings[k]; });
      ['surabaya'].forEach(slug => { if (!galerts[slug] && G.get(slug)) galerts[slug] = { slug, brand: G.get(slug).brand, phones: 0, recent: 0, log: [] }; });
      // How many phones opened each guide (once per phone per day, counted by the guide itself) - today and this week in the hotel's time (WIB, UTC+7)
      await Promise.all(Object.values(galerts).map(async g => {
        const rows = await L.db('page_visits?select=created_at&page=eq.' + encodeURIComponent('/g/' + g.slug) + '&order=created_at.desc&limit=100000').catch(() => []);
        const wib = t => new Date(new Date(t).getTime() + 7 * 3600000).toISOString().slice(0, 10), today = wib(Date.now()), wk = wib(Date.now() - 6 * 86400000);
        const ds = (rows || []).map(r => wib(r.created_at));
        g.opens = { today: ds.filter(d => d === today).length, week: ds.filter(d => d >= wk).length, total: ds.length, first: ds.length ? ds[ds.length - 1] : '' };
      }));
      return L.send(res, 200, { ok: true, clients, invoices, errors, enquiries, settings: safeSettings, galerts: Object.values(galerts), me: { name: me.first_name, in: me.company_id !== home ? me.company_id : null } });
    }

    if (b.action === 'create') {
      const code = L.slug(b.code).replace(/-/g, '').slice(0, 12);
      const noapp = b.noapp === true;   // billing-only client (e.g. Insights + Design): no Super Admin login is made
      if (!code || !clean(b.name) || !clean(b.first) || (!noapp && !clean(b.email))) return L.send(res, 400, { ok: false, reason: 'missing', message: 'Please fill in the venue name, Company ID, Super Admin first name and email.' });
      if ((await L.db('companies?select=id&code=eq.' + code)).length) return L.send(res, 409, { ok: false, reason: 'code taken', message: 'That Company ID is already used - pick another.' });
      const trialDays = Math.max(0, Math.min(90, parseInt(b.trial_days, 10) || 0));
      const body = {
        code, name: clean(b.name, 60),
        status: trialDays ? 'trial' : 'active',
        trial_ends: trialDays ? new Date(Date.now() + trialDays * 86400000).toISOString().slice(0, 10) : null,
        venues_paid: Math.max(1, parseInt(b.venues, 10) || 1),
        price: Math.max(0, Number(b.price) || 0),
        currency: b.currency === 'USD' ? 'USD' : 'IDR'
      };
      BILL_FIELDS.forEach(k => { if (b[k] !== undefined) body[k] = clean(b[k], 300) || null; });
      const co = (await L.db('companies', { method: 'POST', body }))[0];
      // What they get (Membership / Full Mavis) - set separately so creating a client still works before the plan column exists
      if (['full', 'membership'].includes(b.plan)) { try { await L.db('companies?id=eq.' + co.id, { method: 'PATCH', body: { plan: b.plan } }); co.plan = b.plan; } catch (e) {} }
      if (noapp) return L.send(res, 200, { ok: true, company: co });
      const username = await uniqueUsername(code, b.first, b.last);
      const p = (await L.db('profiles', { method: 'POST', body: { company_id: co.id, username, first_name: clean(b.first, 60), last_name: clean(b.last, 60), role: 'superadmin', email: clean(b.email).toLowerCase() } }))[0];
      const token = await makeInvite(p.id, me.id);
      return L.send(res, 200, { ok: true, company: co, profile: L.publicProfile(p), token });
    }

    if (b.action === 'update') {
      const co = (await L.db('companies?select=*&id=eq.' + encodeURIComponent(b.company_id)))[0];
      if (!co) return L.send(res, 404, { ok: false, reason: 'not found' });
      const patch = {};
      if (b.name !== undefined) { const n = clean(b.name, 60); if (!n) return L.send(res, 400, { ok: false, message: 'Please type a name.' }); patch.name = n; }
      if (b.venues_paid !== undefined) patch.venues_paid = Math.max(1, Math.min(99, parseInt(b.venues_paid, 10) || 1));
      if (b.price !== undefined) patch.price = Math.max(0, Number(b.price) || 0);
      if (b.currency !== undefined) patch.currency = b.currency === 'USD' ? 'USD' : 'IDR';
      if (b.status !== undefined) {
        if (!['active', 'trial', 'paused'].includes(b.status)) return L.send(res, 400, { ok: false, reason: 'bad status' });
        if (b.status === 'paused' && co.id === me.company_id) return L.send(res, 400, { ok: false, message: "You can't pause your own company." });
        patch.status = b.status;
      }
      ['trial_ends', 'paid_until'].forEach(k => { if (b[k] !== undefined) patch[k] = b[k] ? String(b[k]).slice(0, 10) : null; });
      if (b.notes !== undefined) patch.notes = String(b.notes || '').slice(0, 20000);
      if (b.plan !== undefined) { if (!['full', 'membership'].includes(b.plan)) return L.send(res, 400, { ok: false, reason: 'bad plan' }); patch.plan = b.plan; }
      BILL_FIELDS.forEach(k => { if (b[k] !== undefined) patch[k] = clean(b[k], 300) || null; });
      const updated = (await L.db('companies?id=eq.' + co.id, { method: 'PATCH', body: patch }))[0];
      return L.send(res, 200, { ok: true, company: updated });
    }

    if (b.action === 'send_login') {
      const target = (await L.db('profiles?select=*&id=eq.' + encodeURIComponent(b.profile_id)))[0];
      if (!target) return L.send(res, 404, { ok: false, reason: 'not found' });
      await L.db('invites?profile_id=eq.' + target.id + '&used_at=is.null', { method: 'DELETE' });
      const token = await makeInvite(target.id, me.id);
      return L.send(res, 200, { ok: true, token, profile: L.publicProfile(target) });
    }

    if (b.action === 'settings_save') {
      const allowed = ['business', 'bank', 'qris', 'hq_links', 'hq_notes', 'hq_cal', 'hq_todo', 'hq_services', 'hq_test'];
      const s = b.settings || {};
      for (const k of allowed) {
        if (s[k] === undefined) continue;
        if (/^hq_/.test(k) && JSON.stringify(s[k]).length > 200000) return L.send(res, 400, { ok: false, message: 'Too big to save.' });
        if (k === 'hq_cal' && s[k] && !/^https:\/\/calendar\.google\.com\/calendar\/ical\/[^\s]+\.ics$/.test(s[k])) return L.send(res, 400, { ok: false, message: 'Paste the Google Calendar address that ends in .ics' });
        if (k === 'qris' && s[k] && (typeof s[k] !== 'string' || !s[k].startsWith('data:image/') || s[k].length > 900000)) return L.send(res, 400, { ok: false, message: 'That QRIS picture could not be used - try a smaller one.' });
        await L.db('owner_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: k, value: s[k], updated_at: new Date().toISOString() } });
      }
      return L.send(res, 200, { ok: true, settings: await getSettings() });
    }

    if (b.action === 'invoice_create') {
      const co = (await L.db('companies?select=*&id=eq.' + encodeURIComponent(b.company_id)))[0];
      if (!co) return L.send(res, 404, { ok: false, reason: 'not found' });
      const qty = Math.max(1, parseInt(b.qty, 10) || co.venues_paid || 1);
      const unit = b.unit_price !== undefined ? Math.max(0, Number(b.unit_price) || 0) : Number(co.price || 0);
      const inv = (await L.db('invoices', { method: 'POST', body: {
        number: await nextInvoiceNumber(), company_id: co.id,
        description: clean(b.description, 200) || 'Mavis - monthly subscription',
        period_label: clean(b.period_label, 80), qty, unit_price: unit, currency: co.currency || 'IDR', total: qty * unit,
        issued: new Date().toISOString().slice(0, 10),
        due: b.due ? String(b.due).slice(0, 10) : new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        status: 'draft'
      } }))[0];
      return L.send(res, 200, { ok: true, invoice: inv });
    }

    if (b.action === 'invoice_update') {
      const inv = (await L.db('invoices?select=*&id=eq.' + encodeURIComponent(b.id)))[0];
      if (!inv) return L.send(res, 404, { ok: false, reason: 'not found' });
      const patch = {};
      if (b.status !== undefined) {
        if (!['draft', 'sent', 'paid', 'void'].includes(b.status)) return L.send(res, 400, { ok: false, reason: 'bad status' });
        patch.status = b.status;
        if (b.status === 'sent' && !inv.sent_at) patch.sent_at = new Date().toISOString();
        if (b.status === 'paid') { patch.paid_at = new Date().toISOString(); patch.paid_method = clean(b.paid_method, 40) || null; }
        if (b.status !== 'paid') { patch.paid_at = null; patch.paid_method = null; }
      }
      if (b.due !== undefined) patch.due = b.due ? String(b.due).slice(0, 10) : null;
      if (b.period_label !== undefined) patch.period_label = clean(b.period_label, 80);
      if (b.qty !== undefined || b.unit_price !== undefined) {
        const qty = Math.max(1, parseInt(b.qty !== undefined ? b.qty : inv.qty, 10) || 1);
        const unit = Math.max(0, Number(b.unit_price !== undefined ? b.unit_price : inv.unit_price) || 0);
        Object.assign(patch, { qty, unit_price: unit, total: qty * unit });
      }
      const updated = (await L.db('invoices?id=eq.' + inv.id, { method: 'PATCH', body: patch }))[0];
      // Paying an invoice moves the client's "paid until" forward to the end of that month
      if (patch.status === 'paid') {
        const co = (await L.db('companies?select=paid_until,status&id=eq.' + inv.company_id))[0];
        const base = new Date(Math.max(Date.now(), co && co.paid_until ? new Date(co.paid_until).getTime() : 0));
        const end = new Date(base.getFullYear(), base.getMonth() + (co && co.paid_until && new Date(co.paid_until) >= new Date() ? 1 : 0) + 1, 0);
        const cpatch = { paid_until: end.toISOString().slice(0, 10) };
        if (co && co.status === 'trial') cpatch.status = 'active';
        await L.db('companies?id=eq.' + inv.company_id, { method: 'PATCH', body: cpatch });
      }
      return L.send(res, 200, { ok: true, invoice: updated });
    }

    if (b.action === 'invoice_delete') {
      const inv = (await L.db('invoices?select=status&id=eq.' + encodeURIComponent(b.id)))[0];
      if (!inv) return L.send(res, 404, { ok: false });
      if (inv.status !== 'draft') return L.send(res, 400, { ok: false, message: 'Only drafts can be deleted - mark it as cancelled instead.' });
      await L.db('invoices?id=eq.' + encodeURIComponent(b.id), { method: 'DELETE' });
      return L.send(res, 200, { ok: true });
    }

    // Delete a client that was never really used - a demo or test (Robbie 14 Dec). Refused if anyone logged in or a bill was paid.
    if (b.action === 'client_delete') {
      const co = (await L.db('companies?select=id,name&id=eq.' + encodeURIComponent(b.company_id)))[0];
      if (!co) return L.send(res, 404, { ok: false, message: 'Client not found.' });
      if (co.id === me.company_id) return L.send(res, 400, { ok: false, message: "You can't delete your own company." });
      const paid = await L.db('invoices?select=id&status=eq.paid&company_id=eq.' + co.id);
      if (paid.length) return L.send(res, 400, { ok: false, message: 'This client has paid bills, so it stays for your records. Pause it instead.' });
      const ps = await L.db('profiles?select=id,role,last_login,user_id&company_id=eq.' + co.id);
      if (ps.some(p => p.last_login || p.user_id) || ps.some(p => p.role !== 'superadmin')) return L.send(res, 400, { ok: false, message: 'Someone has used this client\'s app, so it stays. Pause it instead.' });
      try {
        if (ps.length) { const ids = ps.map(p => p.id).join(','); await L.db('invites?profile_id=in.(' + ids + ')', { method: 'DELETE' }).catch(() => {}); await L.db('profiles?id=in.(' + ids + ')', { method: 'DELETE' }); }
        await L.db('invoices?company_id=eq.' + co.id, { method: 'DELETE' });
        await L.db('app_settings?company_id=eq.' + co.id, { method: 'DELETE' }).catch(() => {});
        await L.db('companies?id=eq.' + co.id, { method: 'DELETE' });
      } catch (e) { return L.send(res, 500, { ok: false, message: 'Could not delete it fully - tell Claude: ' + String(e.message || e).slice(0, 120) }); }
      return L.send(res, 200, { ok: true });
    }

    if (b.action === 'enquiry_update') {
      const id = parseInt(b.id, 10); if (!id) return L.send(res, 400, { ok: false });
      const patch = {};
      if (['new', 'contacted', 'won', 'notnow'].includes(b.status)) patch.status = b.status;
      if (b.owner_notes !== undefined) patch.owner_notes = String(b.owner_notes || '').slice(0, 2000);
      await L.db('mavis_enquiries?id=eq.' + id, { method: 'PATCH', body: patch });
      return L.send(res, 200, { ok: true });
    }

    if (b.action === 'support_open') {
      const co = clean(b.company_id, 60);
      const c = (await L.db('companies?select=id,name&id=eq.' + encodeURIComponent(co)))[0];
      if (!c) return L.send(res, 404, { ok: false, message: 'Client not found.' });
      const s = await getSettings(), home = s.support_home || me.company_id;
      if (co !== home && !(await supportOn(co))) return L.send(res, 403, { ok: false, reason: 'locked', message: c.name + ' has switched Mavis Support off.' });
      if (!s.support_home) await L.db('owner_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'support_home', value: me.company_id } });
      await L.db('profiles?id=eq.' + encodeURIComponent(me.id), { method: 'PATCH', body: { company_id: co } });
      return L.send(res, 200, { ok: true, name: c.name, home: co === home });
    }
    // Their venues by name (My clients): tick = shows, untick = hidden from their app and back office, kept so it comes back when ticked again (Robbie 26 Nov)
    if (b.action === 'venues' || b.action === 'venues_set') {
      const co = clean(b.company_id, 60), enc = encodeURIComponent(co);
      const [rows, gps] = await Promise.all([L.db('app_settings?select=value&company_id=eq.' + enc + '&key=eq.member_page'), L.db('guest_page?select=content&company_id=eq.' + enc).catch(() => [])]);
      const parse = v => { try { while (typeof v === 'string') v = JSON.parse(v); } catch (e) { v = null; } return v && typeof v === 'object' ? v : {}; };
      const page = parse(rows[0] && rows[0].value), pl = ((gps[0] && gps[0].content) || {}).places || {};
      const all = (Array.isArray(page.venues) ? page.venues : []).filter(v => v && v.name).map(v => String(v.name));
      if (b.action === 'venues_set') {
        if (!rows.length) return L.send(res, 404, { ok: false, message: 'No venues set up yet.' });
        const keep = all.filter(n => !(pl[n.toLowerCase()] || {}).other)[0];   // the main venue always stays
        const hidden = (Array.isArray(b.hidden) ? b.hidden : []).map(x => String(x).toLowerCase()).filter(x => all.some(n => n.toLowerCase() === x) && (!keep || x !== keep.toLowerCase()));
        page.hidden = hidden; if (!hidden.length) delete page.hidden;
        await L.db('app_settings?company_id=eq.' + enc + '&key=eq.member_page', { method: 'PATCH', body: { value: JSON.stringify(page) } });
      }
      const hid = (Array.isArray(page.hidden) ? page.hidden : []).map(x => String(x).toLowerCase());
      const own = all.filter(n => !(pl[n.toLowerCase()] || {}).other);
      return L.send(res, 200, { ok: true, venues: all.map(n => ({ name: n, main: n === own[0], other: !!(pl[n.toLowerCase()] || {}).other, on: !hid.includes(n.toLowerCase()) })) });
    }
    if (b.action === 'support_back') {
      const s = await getSettings(), home = s.support_home || me.company_id;
      if (home !== me.company_id) await L.db('profiles?id=eq.' + encodeURIComponent(me.id), { method: 'PATCH', body: { company_id: home } });
      return L.send(res, 200, { ok: true });
    }
    if (b.action === 'guide_alert') {   // { slug, title, body, test? } - test: only phones that turned alerts on in the last 15 minutes
      const slug = clean(b.slug, 30).toLowerCase().replace(/[^a-z0-9-]/g, ''), g = require('./_guides').get(slug);
      const title = clean(b.title, 60).replace(/\s+/g, ' '), text = clean(b.body, 180).replace(/[ \t]+/g, ' ');
      if (!g || !title || !text) return L.send(res, 400, { ok: false, message: 'Title and message please' });
      const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || '';
      if (!VAPID_PRIVATE) return L.send(res, 200, { ok: false, message: 'Phone alerts are not switched on yet' });
      const webpush = require('web-push');
      webpush.setVapidDetails('mailto:hello@getmavis.co', 'BGfKLEwZ6ZDqoozMUz2jqNJonJni6l-sA2FU8yHkUAm5FnnwHb44ZGBlEolJXr4QSZospqPa1_z-N2dMjTtKCJc', VAPID_PRIVATE);
      const rd = async k => { const r = (await L.db('owner_settings?select=value&key=eq.' + encodeURIComponent(k)))[0]; let v = r && r.value; try { while (typeof v === 'string') v = JSON.parse(v); } catch (e) {} return Array.isArray(v) ? v : []; };
      const all = await rd('gpush:' + slug);
      const subs = b.test ? all.filter(x => Date.now() - new Date(x.at).getTime() < 15 * 60000) : all;
      if (!subs.length) return L.send(res, 200, { ok: false, sent: 0, message: b.test ? 'No phone turned alerts on in the last 15 minutes' : 'Nobody has turned alerts on yet' });
      let sent = 0; const gone = [];
      await Promise.all(subs.map(async x => {
        try { await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }, JSON.stringify({ title, body: text, url: '/g/' + slug, brand: g.brand, icon: g.icon ? g.icon + '-192.png' : undefined }), { TTL: 86400, urgency: 'normal' }); sent++; }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) gone.push(x.endpoint); }
      }));
      if (gone.length) { const keep = (await rd('gpush:' + slug)).filter(x => !gone.includes(x.endpoint)); await L.db('owner_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { key: 'gpush:' + slug, value: keep } }); }
      if (!b.test) { const log = await rd('galog:' + slug); log.unshift({ at: new Date().toISOString(), title, body: text, sent, total: subs.length }); await L.db('owner_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { key: 'galog:' + slug, value: log.slice(0, 60) } }); }
      return L.send(res, 200, { ok: sent > 0, sent, total: subs.length, gone: gone.length, message: sent ? '' : 'Could not reach any phone' });
    }
    if (b.action === 'hq_live') {
      const st = await getSettings();
      const since = new Date(Date.now() - 14 * 86400000).toISOString();   // 14 days so this week can be compared with last week
      const from = st.hq_visits_from ? new Date(typeof st.hq_visits_from === 'string' ? st.hq_visits_from.replace(/"/g, '') : st.hq_visits_from) : null;
      const sinceV = from && !isNaN(from) && from.toISOString() > since ? from.toISOString() : since;   // reset button: only count visits after the reset
      const [cal, sites, visits] = await Promise.all([
        st.hq_cal ? HQ.calendar(st.hq_cal).catch(e => ({ error: 'Calendar could not load' })) : null,
        HQ.sites((Array.isArray(st.hq_links) ? st.hq_links : (Array.isArray(b.sites) ? b.sites : [])).filter(l => l && l.w && typeof l.u === 'string').map(l => ({ t: String(l.t || '').slice(0, 60), u: l.u.slice(0, 300) }))),
        L.db('page_visits?select=page,country,city,device,created_at&created_at=gte.' + encodeURIComponent(sinceV) + '&page=not.like.' + encodeURIComponent('/g/*') + '&or=(city.is.null,city.neq.Council%20Bluffs)&order=created_at.desc&limit=10000').catch(() => null)
      ]);
      return L.send(res, 200, { ok: true, cal, sites, visits, visits_from: sinceV === since ? null : sinceV });
    }

    if (b.action === 'hq_visits_reset') {   // HQ visits start again from now; old rows are kept, just not counted
      const now = new Date().toISOString();
      await L.db('owner_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { key: 'hq_visits_from', value: now, updated_at: now } });
      return L.send(res, 200, { ok: true, from: now });
    }

    if (b.action === 'errors_clear') {
      await L.db('app_errors?id=gt.0', { method: 'DELETE' });
      return L.send(res, 200, { ok: true });
    }

    return L.send(res, 400, { ok: false, reason: 'unknown action' });
  } catch (e) {
    console.error('owner error', e.message);
    return L.send(res, 500, { ok: false, reason: 'error', message: 'Something went wrong - ' + String(e.message || '').slice(0, 160) });
  }
};
