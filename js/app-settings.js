/* App settings (admin-managed): field options, rules, security, columns.
   Loaded on every page. Reads from public.app_settings (sql/11). Works offline from a local cache and
   falls back to the built-in defaults, so the app behaves exactly as before until an admin changes something. */
(function () {
  'use strict';
  var CACHE_KEY = 'appSettingsCache_v1';

  var DEFAULTS = {
    fields: {"registration": {"label": "FishR Registered/RSBSA Registered", "group": "Person", "required": false, "selects": ["headRegistration", "memberRegistration", "edit_headRegistration"], "lock": false, "options": [{"name": "FishR Registered", "cat": "FishR Registered"}, {"name": "RSBSA Registered", "cat": "RSBSA Registered"}, {"name": "FishR & RSBSA Registered", "cat": "FishR & RSBSA Registered"}]}, "disability": {"label": "Type of Disability", "required": false, "selects": ["disabilityType", "memberDisabilityType", "edit_disabilityType"], "catList": true, "options": [{"name": "Physical Disability", "cat": "Physical Disability"}, {"name": "Visual Disability", "cat": "Visual Disability"}, {"name": "Hearing Disability", "cat": "Hearing Disability"}, {"name": "Speech Impairment", "cat": "Speech Impairment"}, {"name": "Intellectual Disability", "cat": "Intellectual Disability"}, {"name": "Psychosocial Disability", "cat": "Psychosocial Disability"}, {"name": "Learning Disability", "cat": "Learning Disability"}, {"name": "Multiple Disabilities", "cat": "Multiple Disabilities"}, {"name": "Chronic Illness", "label": "Chronic Illness (Disability due to Illness)", "cat": "Chronic Illness"}]}, "education": {"label": "Educational Attainment", "required": false, "selects": ["educationalAttainment", "memberEducationalAttainment", "edit_educationalAttainment"], "catList": true, "options": [{"name": "No Formal Education", "cat": "No Formal Education"}, {"name": "Pre-Elementary", "cat": "Pre-Elementary"}, {"name": "Elementary Level", "cat": "Elementary Level"}, {"name": "Elementary Graduate", "cat": "Elementary Graduate"}, {"name": "Junior High School Level", "cat": "Junior High School Level"}, {"name": "Junior High School Graduate", "cat": "Junior High School Graduate"}, {"name": "Senior High School Level", "cat": "Senior High School Level"}, {"name": "Senior High School Graduate", "cat": "Senior High School Graduate"}, {"name": "Alternative Learning System (ALS) Graduate", "cat": "Alternative Learning System (ALS) Graduate"}, {"name": "Special Education (SPED) Graduate", "cat": "Special Education (SPED) Graduate"}, {"name": "Vocational/Technical Graduate", "cat": "Vocational/Technical Graduate"}, {"name": "College Level", "cat": "College Level"}, {"name": "College Graduate", "cat": "College Graduate"}]}, "employment": {"label": "Employment", "required": false, "selects": ["employment", "memberEmployment", "edit_employment"], "catList": true, "options": [{"name": "Employed", "cat": "Employed"}, {"name": "Unemployed", "cat": "Unemployed"}]}, "job": {"label": "Job Title", "required": false, "selects": ["jobTitle", "memberJobTitle", "edit_jobTitle"], "catList": false, "grouped": true, "options": [{"name": "Administrative Assistant / Admin Staff", "group": "Office & Administrative Jobs", "cat": "Administrative Assistant / Admin Staff"}, {"name": "Office Clerk", "group": "Office & Administrative Jobs", "cat": "Office Clerk"}, {"name": "Secretary / Executive Assistant", "group": "Office & Administrative Jobs", "cat": "Secretary / Executive Assistant"}, {"name": "Project Manager", "group": "Business & Management", "cat": "Project Manager"}, {"name": "Operations Manager", "group": "Business & Management", "cat": "Operations Manager"}, {"name": "HR Staff / HR Officer", "group": "Business & Management", "cat": "HR Staff / HR Officer"}, {"name": "Account Manager", "group": "Business & Management", "cat": "Account Manager"}, {"name": "Accounting Staff", "group": "Accounting & Finance", "cat": "Accounting Staff"}, {"name": "Bookkeeper", "group": "Accounting & Finance", "cat": "Bookkeeper"}, {"name": "Payroll Officer", "group": "Accounting & Finance", "cat": "Payroll Officer"}, {"name": "Auditor", "group": "Accounting & Finance", "cat": "Auditor"}, {"name": "IT Support / IT Technician", "group": "IT & Tech", "cat": "IT Support / IT Technician"}, {"name": "Web Developer", "group": "IT & Tech", "cat": "Web Developer"}, {"name": "Software Developer / Programmer", "group": "IT & Tech", "cat": "Software Developer / Programmer"}, {"name": "Data Analyst", "group": "IT & Tech", "cat": "Data Analyst"}, {"name": "System Administrator", "group": "IT & Tech", "cat": "System Administrator"}, {"name": "Nurse (Staff Nurse / Company Nurse)", "group": "Healthcare", "cat": "Nurse (Staff Nurse / Company Nurse)"}, {"name": "Medical Technologist", "group": "Healthcare", "cat": "Medical Technologist"}, {"name": "Caregiver", "group": "Healthcare", "cat": "Caregiver"}, {"name": "Pharmacist", "group": "Healthcare", "cat": "Pharmacist"}, {"name": "Teacher / Instructor", "group": "Education", "cat": "Teacher / Instructor"}, {"name": "Tutor", "group": "Education", "cat": "Tutor"}, {"name": "School Administrator", "group": "Education", "cat": "School Administrator"}, {"name": "Customer Service Representative (CSR)", "group": "Sales & Customer Service", "cat": "Customer Service Representative (CSR)"}, {"name": "Sales Associate", "group": "Sales & Customer Service", "cat": "Sales Associate"}, {"name": "Cashier", "group": "Sales & Customer Service", "cat": "Cashier"}, {"name": "Store Supervisor", "group": "Sales & Customer Service", "cat": "Store Supervisor"}, {"name": "Electrician", "group": "Skilled Work & Labor", "cat": "Electrician"}, {"name": "Plumber", "group": "Skilled Work & Labor", "cat": "Plumber"}, {"name": "Welder", "group": "Skilled Work & Labor", "cat": "Welder"}, {"name": "Construction Worker / Skilled Laborer", "group": "Skilled Work & Labor", "cat": "Construction Worker / Skilled Laborer"}, {"name": "Driver (Company Driver / Delivery Driver)", "group": "Delivery & Logistics", "cat": "Driver (Company Driver / Delivery Driver)"}, {"name": "Logistics Staff", "group": "Delivery & Logistics", "cat": "Logistics Staff"}, {"name": "Rider / Motorcycle Delivery", "group": "Delivery & Logistics", "cat": "Rider / Motorcycle Delivery"}, {"name": "Cook / Chef", "group": "Food & Hospitality", "cat": "Cook / Chef"}, {"name": "Waiter / Service Crew", "group": "Food & Hospitality", "cat": "Waiter / Service Crew"}, {"name": "Barista", "group": "Food & Hospitality", "cat": "Barista"}, {"name": "Housekeeping Staff", "group": "Food & Hospitality", "cat": "Housekeeping Staff"}, {"name": "Security Guard", "group": "Security & Public Service", "cat": "Security Guard"}, {"name": "Barangay Staff / Barangay Council Employee", "group": "Security & Public Service", "cat": "Barangay Staff / Barangay Council Employee"}, {"name": "Police Officer", "group": "Security & Public Service", "cat": "Police Officer"}, {"name": "Fire Officer", "group": "Security & Public Service", "cat": "Fire Officer"}, {"name": "Graphic Designer", "group": "Media, Design & Creative", "cat": "Graphic Designer"}, {"name": "Video Editor", "group": "Media, Design & Creative", "cat": "Video Editor"}, {"name": "Content Writer", "group": "Media, Design & Creative", "cat": "Content Writer"}, {"name": "Social Media Manager", "group": "Media, Design & Creative", "cat": "Social Media Manager"}, {"name": "Others", "cat": "Others", "special": true}]}, "country": {"label": "Country", "required": false, "selects": ["country", "memberCountry", "edit_country"], "catList": false, "options": [{"name": "Saudi Arabia", "cat": "Saudi Arabia"}, {"name": "United Arab Emirates (UAE)", "cat": "United Arab Emirates (UAE)"}, {"name": "Qatar", "cat": "Qatar"}, {"name": "Kuwait", "cat": "Kuwait"}, {"name": "Bahrain", "cat": "Bahrain"}, {"name": "Oman", "cat": "Oman"}, {"name": "Hong Kong", "cat": "Hong Kong"}, {"name": "Singapore", "cat": "Singapore"}, {"name": "Japan", "cat": "Japan"}, {"name": "Taiwan", "cat": "Taiwan"}, {"name": "Malaysia", "cat": "Malaysia"}, {"name": "Australia", "cat": "Australia"}, {"name": "New Zealand", "cat": "New Zealand"}, {"name": "Italy", "cat": "Italy"}, {"name": "United Kingdom (UK)", "cat": "United Kingdom (UK)"}, {"name": "Germany", "cat": "Germany"}, {"name": "Cyprus", "cat": "Cyprus"}, {"name": "Canada", "cat": "Canada"}, {"name": "United States (USA)", "cat": "United States (USA)"}, {"name": "Libya", "cat": "Libya"}, {"name": "Others", "cat": "Others", "special": true}]}},
    rules: { duplicate: { enabled: true, mode: 'warn', byNameBirth: true, byContact: true } },
    security: { staffIdleMinutes: 0, guestEnabled: true, guestIdleMinutes: 30, passwordMinLength: 8, tempPasswordLength: 10 },
    columns: { exportHide: [] },
    custom: []
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function client() { try { return (typeof supabaseClient !== 'undefined' && supabaseClient) ? supabaseClient : (window.supabaseClient || null); } catch (e) { return null; } }

  var cfg = clone(DEFAULTS);

  // stored value overrides the defaults group by group; for fields, per field
  function merge(stored) {
    var out = clone(DEFAULTS);
    if (!stored) return out;
    if (stored.fields) Object.keys(stored.fields).forEach(function (k) {
      if (!out.fields[k]) return;
      var s = stored.fields[k];
      if (s.label) out.fields[k].label = s.label;
      if (typeof s.required === 'boolean') out.fields[k].required = s.required;
      if (Array.isArray(s.options) && s.options.length) out.fields[k].options = s.options;
    });
    if (stored.custom_fields && Array.isArray(stored.custom_fields.fields)) out.custom = stored.custom_fields.fields;
    ['rules', 'security', 'columns'].forEach(function (g) {
      if (stored[g]) { Object.keys(stored[g]).forEach(function (k) { if (typeof out[g][k] === 'object' && out[g][k] && !Array.isArray(out[g][k])) Object.assign(out[g][k], stored[g][k]); else out[g][k] = stored[g][k]; }); }
    });
    return out;
  }
  var raw = null;
  try { raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) {}
  if (raw) cfg = merge(raw);

  var readyCbs = [], loaded = false;

  var AS = window.AppSettings = {
    defaults: DEFAULTS,
    get: function (g) { return cfg[g]; },
    field: function (k) { return cfg.fields[k]; },
    fieldKeys: function () { return Object.keys(cfg.fields); },
    /* option names as saved in the database (hidden ones left out unless asked) */
    names: function (k, withHidden) {
      var f = cfg.fields[k]; if (!f) return [];
      return f.options.filter(function (o) { return withHidden || !o.hidden; }).map(function (o) { return o.name; });
    },
    /* legacy name for an option value: lets the old hard-coded counting on Dashboard keep working after a rename */
    canon: function (k, value) {
      var f = cfg.fields[k]; if (!f || value == null) return value;
      for (var i = 0; i < f.options.length; i++) if (f.options[i].name === value) return f.options[i].cat || value;
      return value;
    },
    /* the label to show for a legacy name (reverse of canon) */
    labelFor: function (k, legacy) {
      var f = cfg.fields[k]; if (!f) return legacy;
      for (var i = 0; i < f.options.length; i++) if (f.options[i].cat === legacy) return f.options[i].name;
      return legacy;
    },
    isRequired: function (k) { return !!(cfg.fields[k] && cfg.fields[k].required); },
    ready: function (cb) { if (loaded) { try { cb(cfg); } catch (e) {} } else readyCbs.push(cb); },
    raw: function () { return raw; },
    reload: load,
    /* ---- apply option lists / labels to the selects present on the page ---- */
    applySelects: function (root) {
      root = root || document;
      Object.keys(cfg.fields).forEach(function (k) {
        var f = cfg.fields[k];
        f.selects.forEach(function (sid) {
          var sel = root.querySelector ? root.querySelector('#' + sid) : document.getElementById(sid);
          if (!sel) return;
          rebuild(sel, f);
          relabel(sel, f, k);
        });
      });
    },
    /* ---- admin writes ---- */
    save: function (group, value) {
      var c = client(); if (!c) return Promise.reject(new Error('Not connected'));
      return c.rpc('app_set_setting', { p_key: group, p_value: value }).then(function (r) { if (r.error) throw r.error; remember(group, value);
        AS.notifyAdmins('settings_changed', 'changed the ' + ({ rules: 'data rules', security: 'security settings', columns: 'Excel export columns' }[group] || 'settings')); });
    },
    applyFieldChanges: function (changes, fieldsValue) {
      var c = client(); if (!c) return Promise.reject(new Error('Not connected'));
      return c.rpc('app_apply_field_changes', { p_changes: changes, p_fields: fieldsValue }).then(function (r) { if (r.error) throw r.error; remember('fields', fieldsValue); AS.notifyAdmins('settings_changed', 'changed the field options'); return r.data; });
    },
    counts: function (k) {
      var c = client(); if (!c) return Promise.resolve({});
      return c.rpc('app_option_counts', { p_field: k }).then(function (r) {
        var m = {}; if (r.error) throw r.error; (r.data || []).forEach(function (x) { m[x.value] = Number(x.n); }); return m;
      });
    },
    /* the value shape that is stored in app_settings.fields */
    serializeFields: function (f) {
      var out = {}; Object.keys(f).forEach(function (k) { out[k] = { label: f[k].label, required: !!f[k].required, options: f[k].options }; }); return out;
    },
    clone: clone, esc: esc
  };


  /* ---- required fields (set in Settings > Fields). kind: 'head' | 'member' ---- */
  function visible(el) { return !!(el && !el.disabled && el.offsetParent !== null); }
  AS.missingRequired = function (kind) {
    var idx = kind === 'member' ? [1] : [0, 2], out = [];
    Object.keys(cfg.fields).forEach(function (k) {
      var f = cfg.fields[k]; if (!f.required) return;
      idx.forEach(function (i) {
        var el = document.getElementById(f.selects[i]);
        if (visible(el) && !String(el.value || '').trim()) out.push({ key: k, label: f.label, el: el });
      });
    });
    (cfg.custom || []).forEach(function (f) {
      if (f.hidden || !f.required || !(f.who === 'both' || f.who === (kind === 'member' ? 'member' : 'head'))) return;
      var el = document.getElementById('cf_' + (kind === 'member' ? 'member' : 'head') + '_' + f.id);
      if (visible(el) && !String(el.value || '').trim()) out.push({ key: f.id, label: f.label, el: el });
    });
    return out;
  };
  AS.enforceRequired = function (kind, showError) {
    document.querySelectorAll('.as-required-missing').forEach(function (e) { e.classList.remove('as-required-missing'); });
    var miss = AS.missingRequired(kind); if (!miss.length) return true;
    miss.forEach(function (m) { m.el.classList.add('as-required-missing'); });
    var who = kind === 'member' ? 'this member' : 'the household head';
    var msg = 'Please fill in the required field' + (miss.length > 1 ? 's' : '') + ' for ' + who + ': ' + miss.map(function (m) { return m.label; }).join(', ') + '.';
    if (typeof showError === 'function') showError(msg); else alert(msg);
    setTimeout(function () { try { miss[0].el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }, 300);
    return false;
  };
  document.addEventListener('change', function (e) { if (e.target && e.target.classList && e.target.classList.contains('as-required-missing')) e.target.classList.remove('as-required-missing'); });
  (function () {
    var st = document.createElement('style');
    st.textContent = '.as-required-missing{border-color:#dc2626 !important;box-shadow:0 0 0 3px rgba(220,38,38,.15) !important}';
    (document.head || document.documentElement).appendChild(st);
  })();

  /* ---- small confirm dialog (Promise<boolean>) ---- */
  AS.confirmDialog = function (title, html, okText, cancelText) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;z-index:100001;padding:16px';
      ov.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:440px;width:100%;padding:18px 20px;box-shadow:0 20px 40px rgba(0,0,0,.25);font-family:inherit">' +
        '<h3 style="margin:0 0 8px;font-size:1rem;color:#1e293b">' + esc(title) + '</h3><div style="font-size:.85rem;color:#475569;line-height:1.45;max-height:50vh;overflow:auto">' + html + '</div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">' +
        (cancelText ? '<button type="button" data-r="0" style="padding:8px 14px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;cursor:pointer;font-weight:600">' + esc(cancelText) + '</button>' : '') +
        '<button type="button" data-r="1" style="padding:8px 14px;border-radius:8px;border:0;background:#0f7a4a;color:#fff;cursor:pointer;font-weight:600">' + esc(okText || 'OK') + '</button></div></div>';
      ov.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-r]'); if (!b) return; ov.remove(); resolve(b.getAttribute('data-r') === '1'); });
      document.body.appendChild(ov);
    });
  };

  /* ---- duplicate check on a new household (head name + birthdate, contact number) ---- */
  function normDate(v) {
    if (!v) return '';
    v = String(v).trim();
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
    return v;
  }
  function normName(v) { return String(v || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function normPhone(v) { return String(v || '').replace(/\D/g, ''); }
  /* info: {name, birth, contact}. Resolves true when saving may go on. */
  AS.dupGuard = function (c, info) {
    var r = cfg.rules.duplicate;
    if (!r || !r.enabled || !c) return Promise.resolve(true);
    var jobs = [], found = [];
    var nm = normName(info.name), bd = normDate(info.birth), ph = normPhone(info.contact);
    if (r.byNameBirth && nm && bd) {
      var like = nm.replace(/[%_,()]/g, ' ').trim();
      jobs.push(c.from('persons').select('household_id,name,birthdate,person_type').ilike('name', like).limit(50).then(function (res) {
        (res.data || []).forEach(function (p) { if (normName(p.name) === nm && normDate(p.birthdate) === bd) found.push({ why: 'same name and birthdate', name: p.name, hid: p.household_id }); });
      }));
    }
    if (r.byContact && ph.length >= 7) {
      jobs.push(c.from('persons').select('household_id,name,contact_number,person_type').eq('person_type', 'HEAD').ilike('contact_number', '%' + ph.slice(-7) + '%').limit(50).then(function (res) {
        (res.data || []).forEach(function (p) { if (normPhone(p.contact_number).slice(-10) === ph.slice(-10)) found.push({ why: 'same contact number', name: p.name, hid: p.household_id }); });
      }));
    }
    if (!jobs.length) return Promise.resolve(true);
    return Promise.all(jobs).catch(function () {}).then(function () {
      if (!found.length) return true;
      var seen = {}, rows = found.filter(function (f) { var k = f.hid + f.why; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 5);
      var list = '<ul style="margin:8px 0 0;padding-left:18px">' + rows.map(function (f) { return '<li><b>' + esc(f.name) + '</b> — ' + f.why + '</li>'; }).join('') + '</ul>';
      if (r.mode === 'block') return AS.confirmDialog('Possible duplicate', 'This household looks like one that is already saved, so it cannot be saved again:' + list + '<div style="margin-top:8px">Search for it in Records and edit it instead.</div>', 'OK').then(function () { return false; });
      return AS.confirmDialog('Possible duplicate', 'A similar record already exists:' + list + '<div style="margin-top:8px">Do you still want to continue?</div>', 'Continue anyway', 'Go back');
    });
  };


  /* =====================================================================
     ADMIN-ADDED FIELDS ("custom fields") — saved in persons.custom_data
     ===================================================================== */
  var SECTIONS = [
    { key: 'basic', title: 'Basic Information', re: /^Basic Information/i },
    { key: 'education', title: 'Educational & Economic Status', re: /^Educational/i },
    { key: 'health', title: 'Health Status', re: /^Health/i },
    { key: 'transport', title: 'Transportation & Evacuation Details', re: /^Transportation/i }
  ];
  AS.sections = SECTIONS;
  AS.customFields = function (kind, withHidden) {
    return (cfg.custom || []).filter(function (f) {
      return (withHidden || !f.hidden) && (!kind || f.who === 'both' || f.who === kind);
    }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  };
  AS.customAll = function () { return clone(cfg.custom || []); };

  function headingsFor(kind) {
    var mp = document.getElementById('memberPanel');
    var root = kind === 'member' ? mp : (document.getElementById('editForm') || document.getElementById('headForm') || document.body);
    if (!root) return [];
    var hs = [].slice.call(root.querySelectorAll('h3, h5'));
    if (kind !== 'member' && mp) hs = hs.filter(function (h) { return !mp.contains(h); });
    return hs;
  }
  function gridFor(kind, secKey) {
    var sec = SECTIONS.filter(function (x) { return x.key === secKey; })[0]; if (!sec) return null;
    var hs = headingsFor(kind);
    for (var i = 0; i < hs.length; i++) {
      var t = hs[i].textContent.trim(); if (!sec.re.test(t)) continue;
      var box = hs[i].closest('.section-title, .section-title1, .form-section') || hs[i].parentElement;
      var n = box.nextElementSibling, hops = 0;
      while (n && hops < 3) { if (n.classList && n.classList.contains('form-grid')) return n; n = n.nextElementSibling; hops++; }
    }
    return null;
  }
  function cfId(kind, f) { return 'cf_' + kind + '_' + f.id; }
  function buildInput(kind, f) {
    var id = cfId(kind, f), el;
    if (f.type === 'dropdown' || f.type === 'yesno') {
      el = document.createElement('select'); el.className = 'animated';
      var opts = f.type === 'yesno' ? ['Yes', 'No'] : (f.options || []).map(function (o) { return typeof o === 'string' ? o : o.name; });
      var ph = document.createElement('option'); ph.value = ''; ph.textContent = 'Select...'; el.appendChild(ph);
      opts.forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; el.appendChild(o); });
    } else {
      el = document.createElement('input');
      el.type = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : 'text');
      if (f.type === 'number') el.step = 'any';
    }
    el.id = id; el.setAttribute('data-cf-input', f.id); el.setAttribute('data-cf-kind', kind);
    return el;
  }
  AS.renderCustom = function () {
    ['head', 'member'].forEach(function (kind) {
      // remember what is typed, remove old, draw again in the saved order
      var keep = AS.collectCustom(kind);
      [].slice.call(document.querySelectorAll('.as-cf[data-cf-kind="' + kind + '"]')).forEach(function (n) { n.remove(); });
      AS.customFields(kind).forEach(function (f) {
        var grid = gridFor(kind, f.section); if (!grid) return;
        var wrap = document.createElement('div'); wrap.className = 'as-cf'; wrap.setAttribute('data-cf-kind', kind); wrap.setAttribute('data-cf', f.id);
        var lab = document.createElement('label'); lab.setAttribute('for', cfId(kind, f));
        lab.appendChild(document.createTextNode(f.label));
        if (f.required) { var r = document.createElement('span'); r.className = 'required'; r.textContent = '*'; lab.appendChild(r); }
        if (f.tag !== false) { var tg = document.createElement('span'); tg.className = 'as-cf-tag'; tg.textContent = 'Added by admin'; lab.appendChild(tg); }
        wrap.appendChild(lab); wrap.appendChild(buildInput(kind, f));
        grid.appendChild(wrap);
        if (keep[f.id] != null) wrap.querySelector('[data-cf-input]').value = keep[f.id];
      });
    });
  };
  AS.collectCustom = function (kind) {
    var out = {};
    [].slice.call(document.querySelectorAll('[data-cf-input][data-cf-kind="' + kind + '"]')).forEach(function (el) { out[el.getAttribute('data-cf-input')] = String(el.value || '').trim(); });
    return out;
  };
  AS.fillCustom = function (kind, data) {
    data = data || {};
    [].slice.call(document.querySelectorAll('[data-cf-input][data-cf-kind="' + kind + '"]')).forEach(function (el) {
      var v = data[el.getAttribute('data-cf-input')]; el.value = v == null ? '' : v; el.classList.remove('as-required-missing');
    });
  };
  AS.clearCustom = function (kind) { AS.fillCustom(kind, {}); };
  /* merge what the form shows over what the record already had (keeps answers of hidden fields) */
  AS.mergeCustom = function (existing, shown) {
    var out = Object.assign({}, existing || {}); Object.keys(shown || {}).forEach(function (k) { out[k] = shown[k]; });
    return out; // empty values are kept on purpose: the server removes them
  };
  /* after the main save: write the answers for one household. ids: {householdId} or {dataId} */
  AS.saveCustomData = function (c, ids, head, members) {
    if (!c || !(cfg.custom || []).length) return Promise.resolve();
    var payloadMembers = (members || []).map(function (m) { return { name: m.name, data: m.data || {} }; });
    return Promise.resolve(c.rpc('app_save_custom_data', {
      p_household_id: ids.householdId != null ? String(ids.householdId) : null,
      p_data_id: ids.dataId != null ? String(ids.dataId) : null,
      p_head: head || {}, p_members: payloadMembers
    })).then(function (r) { if (r && r.error) console.warn('custom data not saved:', r.error.message); }).catch(function (e) { console.warn('custom data not saved', e); });
  };
  /* tell the other admins (database side also writes an audit-log alert; duplicates are skipped there) */
  AS.notifyAdmins = function (kind, text) {
    var c = client(); if (!c) return Promise.resolve();
    return Promise.resolve(c.rpc('app_notify_admins', { p_kind: kind, p_text: text })).then(function (r) {
      var msg = r && r.error ? r.error.message : (r && r.data && r.data !== 'ok' ? String(r.data) : '');
      if (msg) { console.warn('admin alert not sent:', msg); document.dispatchEvent(new CustomEvent('appsettings:notifyfail', { detail: msg })); }
    }).catch(function (e) { document.dispatchEvent(new CustomEvent('appsettings:notifyfail', { detail: String(e && e.message || e) })); });
  };
  /* admin */
  AS.saveCustomFields = function (fields, ev) {
    var c = client(); if (!c) return Promise.reject(new Error('Not connected'));
    return c.rpc('app_save_custom_fields', { p_fields: fields, p_event: ev || null }).then(function (r) {
      if (r.error) throw r.error; remember('custom_fields', { fields: fields });
      AS.notifyAdmins((ev && ev.action) || 'field_changed', (ev && ev.text) || 'changed the added fields');
    });
  };
  AS.customUsage = function (id) {
    var c = client(); if (!c) return Promise.resolve(0);
    return c.rpc('app_custom_field_usage', { p_id: id }).then(function (r) { if (r.error) throw r.error; return Number(r.data || 0); });
  };
  AS.deleteCustomField = function (id, label) {
    var c = client(); if (!c) return Promise.reject(new Error('Not connected'));
    return c.rpc('app_delete_custom_field', { p_id: id, p_label: label }).then(function (r) {
      if (r.error) throw r.error;
      var list = (cfg.custom || []).filter(function (f) { return f.id !== id; }); remember('custom_fields', { fields: list });
      AS.notifyAdmins('field_removed', 'Deleted the field "' + (label || id) + '" (' + ((r.data && r.data.erased) || 0) + ' answers erased)'); return r.data;
    });
  };
  (function () {
    var st = document.createElement('style');
    st.textContent = '.as-cf-tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#ede9fe;color:#6d28d9;font-size:.62rem;font-weight:700;letter-spacing:.2px;vertical-align:middle;text-transform:none}' +
      '.as-cf input,.as-cf select{width:100%}';
    (document.head || document.documentElement).appendChild(st);
  })();
  document.addEventListener('appsettings:changed', function () { AS.renderCustom(); });
  document.addEventListener('appsettings:ready', function () { AS.renderCustom(); });

  function remember(group, value) {
    raw = raw || {}; raw[group] = value;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(raw)); } catch (e) {}
    cfg = merge(raw);
  }

  function rebuild(sel, f) {
    var cur = sel.value;
    var placeholder = null;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === '') { placeholder = sel.options[i]; break; }
    var want = f.options.slice();
    // keep "Others" last
    var others = want.filter(function (o) { return o.special; }); want = want.filter(function (o) { return !o.special; }).concat(others);
    var sig = want.map(function (o) { return o.name + '|' + (o.label || '') + '|' + (o.hidden ? 1 : 0) + '|' + (o.group || ''); }).join('\n');
    if (sel.getAttribute('data-as-sig') === sig) return;
    sel.setAttribute('data-as-sig', sig);
    while (sel.firstChild) sel.removeChild(sel.firstChild);
    if (placeholder) sel.appendChild(placeholder);
    var groups = {}, found = false;
    function mk(o) {
      var op = document.createElement('option'); op.value = o.name; op.textContent = o.label || o.name;
      if (o.hidden) op.hidden = true;                    // not offered, but old records that still carry it keep showing it
      if (cur !== '' && o.name === cur) found = true;
      return op;
    }
    want.forEach(function (o) {
      if (f.grouped && o.group) {
        if (!groups[o.group]) { var g = document.createElement('optgroup'); g.label = o.group; groups[o.group] = g; sel.appendChild(g); }
        groups[o.group].appendChild(mk(o));
      } else sel.appendChild(mk(o));
    });
    if (cur !== '' && !found) { var x = document.createElement('option'); x.value = cur; x.textContent = cur; x.hidden = true; sel.appendChild(x); }
    sel.value = cur;
  }

  function relabel(sel, f, k) {
    if (!f.label || f.label === DEFAULTS.fields[k].label) return;
    var lab = sel.previousElementSibling && sel.previousElementSibling.tagName === 'LABEL' ? sel.previousElementSibling : null;
    if (!lab && sel.parentElement) lab = sel.parentElement.querySelector(':scope > label');
    if (!lab) return;
    if (lab.textContent.trim() !== f.label) lab.textContent = f.label;
  }

  /* ---- load from the database ---- */
  function load() {
    var c = client();
    if (!c) return Promise.resolve();
    return Promise.resolve(c.from('app_settings').select('key,value')).then(function (r) {
      if (r.error || !r.data) return;
      var next = {}; r.data.forEach(function (row) { next[row.key] = row.value; });
      var before = JSON.stringify(raw);
      raw = next;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(raw)); } catch (e) {}
      cfg = merge(raw);
      if (JSON.stringify(raw) !== before) { AS.applySelects(); try { document.dispatchEvent(new CustomEvent('appsettings:changed')); } catch (e) {} }
    }).catch(function () {}).then(function () {
      loaded = true; var cbs = readyCbs.splice(0); cbs.forEach(function (cb) { try { cb(cfg); } catch (e) {} });
      try { document.dispatchEvent(new CustomEvent('appsettings:ready')); } catch (e) {}
    });
  }

  /* ---- staff idle logout (guests have their own timer in guest-mode.js) ---- */
  function setupIdle() {
    var isGuest = false; try { isGuest = localStorage.getItem('isGuest') === 'true'; } catch (e) {}
    if (isGuest) return;
    var mins = parseInt(cfg.security.staffIdleMinutes, 10);
    if (!(mins >= 5)) return;
    if (window.__asIdleOn) return; window.__asIdleOn = true;
    var last = Date.now(), warned = false, banner = null;
    function bump() { last = Date.now(); if (warned) { warned = false; if (banner) banner.style.display = 'none'; } }
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'].forEach(function (ev) { window.addEventListener(ev, bump, { passive: true, capture: true }); });
    function leave() {
      var sid = null; try { sid = localStorage.getItem('sessionId'); } catch (e) {}
      var c = client(), p = Promise.resolve();
      try { if (c && sid) p = Promise.resolve(c.from('user_sessions').update({ is_active: false, terminated_at: new Date().toISOString() }).eq('session_id', sid)).catch(function () {}); } catch (e) {}
      p.then(function () { try { return c && c.auth.signOut({ scope: 'local' }); } catch (e) {} }).catch(function () {}).then(function () {
        try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
        window.location.replace('index.html?idle=1');
      });
    }
    setInterval(function () {
      var idle = Date.now() - last, limit = mins * 60000;
      if (idle >= limit) { leave(); return; }
      if (idle >= limit - 60000) {
        if (!banner) {
          banner = document.createElement('div');
          banner.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:100000;background:#1e293b;color:#fff;padding:10px 16px;border-radius:12px;font-size:.82rem;box-shadow:0 10px 25px rgba(0,0,0,.25);max-width:92vw;text-align:center';
          banner.textContent = 'You will be logged out in under a minute because of inactivity. Move the mouse or tap to stay logged in.';
          document.body.appendChild(banner);
        }
        banner.style.display = 'block'; warned = true;
      }
    }, 5000);
  }

  /* ---- Settings item in the user menu: admins only ---- */
  function addMenuItem() {
    var role = ''; try { role = String(localStorage.getItem('userRole') || '').toLowerCase(); } catch (e) {}
    if (role !== 'admin') return;
    document.querySelectorAll('.dropdown-menu').forEach(function (menu) {
      if (menu.querySelector('.as-settings-link')) return;
      var logout = menu.querySelector('#logoutBtn'); if (!logout) return;
      var a = document.createElement('a'); a.href = 'settings.html'; a.className = 'as-settings-link';
      a.innerHTML = '<i class="fas fa-cog"></i> Settings';
      menu.insertBefore(a, logout);
    });
    if (!document.getElementById('asMenuCss')) {
      var st = document.createElement('style'); st.id = 'asMenuCss';
      st.textContent = '.dropdown-menu a.as-settings-link{background:#f3f4f6 !important;margin-bottom:6px;color:#1f2937 !important}' +
        '.dropdown-menu a.as-settings-link:hover{background:#e5e7eb !important}.dropdown-menu a.as-settings-link i{color:var(--accent1,#166534) !important}';
      (document.head || document.documentElement).appendChild(st);
    }
  }

  function init() {
    addMenuItem();
    AS.applySelects();
    AS.renderCustom();
    setupIdle();
    // the login state is not always ready at DOMContentLoaded; try again once it is
    var tries = 0, t = setInterval(function () { tries++; if (client()) { clearInterval(t); load().then(setupIdle); addMenuItem(); } else if (tries > 40) { clearInterval(t); loaded = true; readyCbs.splice(0).forEach(function (cb) { try { cb(cfg); } catch (e) {} }); } }, 250);
    // menus are sometimes (re)built after load
    setTimeout(addMenuItem, 800); setTimeout(addMenuItem, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
