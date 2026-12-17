/* VivahKart concept demo — customer app. Vanilla JS, hash routing, state in localStorage. */
(function () {
  'use strict';
  const D = window.VK_DATA;
  const GST = 0.18, ADV = 0.25, DAY = 864e5, KEY = 'vivahkart-demo-v3';
  // Demo clock: the dock can shift CLOCK.offset to time-travel; display, SLA and demo-interaction times use now().
  const CLOCK = window.CLOCK = { offset: 0, speed: 1 };
  const now = () => Date.now() + CLOCK.offset;
  // VivahKart platform fee: 0.5% of the cart's total value (services incl. GST) + 18% GST on the fee.
  // Charged once, with the first payment of the booking. Non-refundable.
  const FEE_PCT = 0.005;
  const feeParts = amt => { const fee = Math.round(amt * FEE_PCT), gst = Math.round(fee * 0.18); return { fee, gst, total: fee + gst }; };

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const bg = (id, w = 800, extra = '') => `style="background-image:url('${D.img(id, w)}')${extra ? ';' + extra : ''}"`;
  const partner = id => D.PARTNERS.find(v => v.id === id);
  const catOf = id => D.CATEGORIES.find(c => c.id === id);
  const pkgOf = (v, pid) => v.packages.find(p => p.id === pid) || v.packages[0];

  /* ---------- Multi-event modular engine (single source: /config/events/*.json -> VK_DATA.EVENTS) ---------- */
  const EVENTS = (D.EVENTS && D.EVENTS.length)
    ? D.EVENTS
    : (D.EVENT_TYPES || []).map((t, idx) => ({
      id: String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      slug: String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      label: t,
      shortLabel: t,
      subtitle: '',
      tagline: '',
      locked: idx === 0,
      sortOrder: idx + 1,
      tilePhoto: (D.PHOTOS && D.PHOTOS.events && D.PHOTOS.events[t]) || (D.PHOTOS && D.PHOTOS.hero) || 'vivahkart-hero-palace',
      heroPhoto: (D.PHOTOS && D.PHOTOS.events && D.PHOTOS.events[t]) || (D.PHOTOS && D.PHOTOS.hero) || 'vivahkart-hero-palace',
      defaultGuests: 150,
      perGuestBudget: 1500,
      guestRanges: [[30, 80], [80, 150], [150, 300], [300, 600]],
      theme: { primary: '#2B1055', secondary: '#53258A', accent: '#F5A623', heroGradient: 'linear-gradient(135deg, rgba(24,8,48,.86), rgba(83,37,138,.74))', cardOverlay: 'linear-gradient(180deg, rgba(16,8,34,.08) 0%, rgba(16,8,34,.84) 100%)', surfaceTint: 'rgba(255,255,255,.92)', badgeBg: '#F5A623', badgeText: '#1D0E36' },
      mainCategories: ['venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi', 'haldi'],
      otherCategories: D.CATEGORIES.map(c => c.id).filter(id => !['venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi', 'haldi'].includes(id)),
      categoryOverrides: {},
      partners: []
    }));
  const resolveEvent = key => {
    if (!key) return EVENTS[0];
    const k = String(key).trim().toLowerCase();
    return EVENTS.find(e => e.slug === k || e.id === k || e.label.toLowerCase() === k || (e.shortLabel && e.shortLabel.toLowerCase() === k)) || EVENTS[0];
  };
  const evtThemeStyle = evt => {
    const th = (evt && evt.theme) || {};
    return `--evt-primary:${th.primary || '#2B1055'};--evt-secondary:${th.secondary || '#53258A'};--evt-accent:${th.accent || '#F5A623'};--evt-grad:${th.heroGradient || 'linear-gradient(135deg,rgba(24,8,48,.86),rgba(83,37,138,.74))'};--evt-overlay:${th.cardOverlay || 'linear-gradient(180deg,rgba(16,8,34,.08) 0%,rgba(16,8,34,.84) 100%)'};--evt-tint:${th.surfaceTint || 'rgba(255,255,255,.92)'};--evt-badge:${th.badgeBg || '#F5A623'};--evt-badge-fg:${th.badgeText || '#1D0E36'}`;
  };
  const catForEvent = (catId, evtOrKey) => {
    const base = catOf(catId);
    if (!base) return null;
    const evt = typeof evtOrKey === 'object' ? evtOrKey : resolveEvent(evtOrKey);
    const ov = (evt && evt.categoryOverrides && evt.categoryOverrides[catId]) || null;
    if (!ov) return base;
    const subNames = Array.isArray(ov.subs) ? ov.subs.map(s => (typeof s === 'string' ? s : s.name)) : base.subs;
    const subPhotos = {};
    if (Array.isArray(ov.subs)) ov.subs.forEach(s => { if (s && typeof s === 'object' && s.name && s.photo) subPhotos[s.name] = s.photo; });
    return { ...base, ...ov, tile: ov.tilePhoto || base.tile, img: ov.heroPhoto || ov.tilePhoto || base.img, subs: subNames, _subPhotos: subPhotos };
  };
  const partnersForEvent = (catId, evtOrKey) => {
    const evt = typeof evtOrKey === 'object' ? evtOrKey : resolveEvent(evtOrKey);
    const inCat = D.PARTNERS.filter(v => v.cat === catId);
    if (!evt || evt.locked || evt.slug === 'wedding') {
      const wList = inCat.filter(v => !v.eventScope || v.eventScope.includes('wedding'));
      return wList.length ? wList : inCat;
    }
    const scoped = inCat.filter(v => v.eventScope && v.eventScope.includes(evt.slug));
    if (scoped.length) return scoped;
    if (['haldi', 'mehendi', 'kitty-party', 'other'].includes(evt.slug)) {
      return inCat.filter(v => !v.eventScope || v.eventScope.includes(evt.slug));
    }
    return inCat.filter(v => !v.eventScope);
  };
  const fmtDate = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtDT = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const code = p => p + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const isoPlus = days => new Date(now() + days * DAY).toISOString().slice(0, 10);

  const ICONS = {
    landmark: '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
    flower: '<circle cx="12" cy="12" r="3"/><path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5"/><path d="M12 7.5V9"/><path d="M7.5 12H9"/><path d="M16.5 12H15"/><path d="M12 16.5V15"/><path d="m8 8 1.88 1.88"/><path d="M14.12 9.88 16 8"/><path d="m8 16 1.88-1.88"/><path d="M14.12 14.12 16 16"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    sparkle: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    mehendi: '<path d="M12 2.5c2.2 3.3 5 5.6 5 9.2a5 5 0 0 1-10 0c0-3.6 2.8-5.9 5-9.2Z"/><path d="M12 16.5v5"/><path d="M8.5 19.5c1-1.4 2.2-2 3.5-2s2.5.6 3.5 2"/><circle cx="12" cy="11.5" r="1.4"/>',
    calendarCheck: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C9.5 3 11 5 12 8c1-3 2.5-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    armchair: '<path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3"/><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M5 18v2"/><path d="M19 18v2"/>',
    shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    menu: '<line x1="4" x2="20" y1="7" y2="7"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="17" y2="17"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
    crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    undo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    rotate3d: '<path d="M16.466 7.5C15.643 4.237 13.952 2 12 2 9.239 2 7 6.477 7 12s2.239 10 5 10c.342 0 .677-.069 1-.2"/><path d="m15.194 13.707 3.814 1.86-1.86 3.814"/><path d="M19 15.57c-1.804.885-4.274 1.43-7 1.43-5.523 0-10-2.239-10-5s4.477-5 10-5c4.838 0 8.873 1.718 9.8 4"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    gem: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
    headset: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20v3a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-2-2Z"/>',
    list: '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    medical: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
    temple: '<path d="M12 2v3"/><path d="M8 8h8l-4-3z"/><path d="M5 11h14l-3-3H8z"/><path d="M6 11v10"/><path d="M18 11v10"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/><path d="M3 21h18"/>',
    users2: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    trending: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a4.5 4.5 0 0 0 0-9"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="1" x2="7" y1="14" y2="14"/><line x1="9" x2="15" y1="8" y2="8"/><line x1="17" x2="23" y1="16" y2="16"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
  };
  const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  // Logo comes only from D.BRAND (js/data.js) + img/brand/. Swap files there to rebrand everywhere.
  const B = D.BRAND;
  const logoMark = () => `<img class="logo-mark" src="${B.mark}" alt="" width="38" height="38">`;
  const logo = (light = false) => {
    const full = light ? (B.fullLogoOnDark || B.fullLogo) : B.fullLogo;
    return full ? `<span class="logo${light ? ' light' : ''}"><img class="logo-full" src="${full}" alt="${esc(B.name)}"></span>`
      : `<span class="logo${light ? ' light' : ''}">${logoMark()}<span>${esc(B.parts[0])}<span class="k">${esc(B.parts[1])}</span></span></span>`;
  };

  /* ---------- state ---------- */
  function seed() {
    // New browsers start empty: no sample customer event and no business logged in.
    return {
      v: 1, user: null, locality: 'Delhi',
      cart: { event: { type: 'Wedding', name: '', date: isoPlus(120), guests: 300, locality: 'Delhi', budget: 500000 }, items: [], saved: [] },
      selectedPkgs: {},
      compare: [], events: [],
      business: {
        auth: null,
        photos: {
          'royal-banquet': JSON.parse(JSON.stringify(D.SEED_ROYAL_PHOTOS || []))
        }
      },
      crm: {
        staff: null,
        leads: JSON.parse(JSON.stringify(D.CRM_SAMPLE_LEADS || [])),
        staffUsers: JSON.parse(JSON.stringify(D.CRM_STAFF_ACCOUNTS || [])),
        journey: {
          'lead-101': {
            leadId: 'lead-101',
            customerName: 'Meera & Rohan Sharma',
            currentStage: 4,
            stages: (D.CUSTOMER_SMILE_STAGES || []).map(st => ({
              ...st,
              status: st.id < 4 ? 'completed' : st.id === 4 ? 'in-progress' : 'pending',
              completedAt: st.id < 4 ? '2026-11-15' : null,
              assignedStaff: 'Priya Iyer',
              notes: st.id === 4 ? 'Walkthrough requested for Saturday 11 AM.' : ''
            }))
          }
        },
        coordination: [
          { id: 'coord-1', venueId: 'royal-banquet', venueName: 'Rajwada Palace Banquets', contactPerson: 'Vikram Sethi (General Manager)', phone: 'Verified on File', email: 'gm@rajwadapalace.com', activeTours: 1, notes: 'Direct owner contact. Always confirm 24h prior.' },
          { id: 'coord-2', venueId: 'grand-lawns', venueName: 'Utsav Vatika Lawns', contactPerson: 'Harsh Vardhan (Proprietor)', phone: 'Verified on File', email: 'harsh@utsavvatika.com', activeTours: 0, notes: 'Lawn visits permitted Tue-Sun 11am-6pm.' }
        ]
      }
    };
  }
  function svcTotal(s) { return Math.round(s.price * (1 + GST)); }
  let S;
  const TAB_CART_KEY = 'vivahkart-tab-cart-v1';
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    S = raw && raw.v === 1 ? raw : seed();
    const tabCart = JSON.parse(sessionStorage.getItem(TAB_CART_KEY) || 'null');
    S.cart = tabCart && tabCart.event ? tabCart : seed().cart;
  } catch (e) { S = seed(); }

  // Ensure business, selectedPkgs, and crm modules exist in active session
  if (!S.selectedPkgs) S.selectedPkgs = {};
  if (!S.business) {
    S.business = {
      auth: null,
      photos: { 'royal-banquet': JSON.parse(JSON.stringify(D.SEED_ROYAL_PHOTOS || [])) }
    };
  }
  // One-time clean-up of browsers that saved the old demo seed: drop the sample
  // Strip legacy seeded event and Royal Banquet auto-login from older localStorage.
  if (!S.mig || S.mig < 2) {
    S.events = (S.events || []).filter(e => e.id !== 'VK-EV-24871');
    if (S.business.auth && S.business.auth.id === 'royal-banquet' && S.business.auth.phone === '98100' + '11221') S.business.auth = null;
    if (S.partner && S.partner.phone === '98100' + '11221') S.partner = null;
    S.mig = 2;
  }
  if (!S.business.photos || !S.business.photos['royal-banquet']) {
    if (!S.business.photos) S.business.photos = {};
    S.business.photos['royal-banquet'] = JSON.parse(JSON.stringify(D.SEED_ROYAL_PHOTOS || []));
  }
  if (!S.crm) {
    S.crm = {
      staff: null,
      leads: JSON.parse(JSON.stringify(D.CRM_SAMPLE_LEADS || [])),
      staffUsers: JSON.parse(JSON.stringify(D.CRM_STAFF_ACCOUNTS || [])),
      journey: {},
      coordination: []
    };
  }
  if (!S.crm.journey || !S.crm.journey['lead-101']) {
    if (!S.crm.journey) S.crm.journey = {};
    S.crm.journey['lead-101'] = {
      leadId: 'lead-101',
      customerName: 'Meera & Rohan Sharma',
      currentStage: 4,
      stages: (D.CUSTOMER_SMILE_STAGES || []).map(st => ({
        ...st,
        status: st.id < 4 ? 'completed' : st.id === 4 ? 'in-progress' : 'pending',
        completedAt: st.id < 4 ? '2026-11-15' : null,
        assignedStaff: 'Priya Iyer',
        notes: st.id === 4 ? 'Walkthrough requested for Saturday 11 AM.' : ''
      }))
    };
  }
  if (!S.crm.coordination || !S.crm.coordination.length) {
    S.crm.coordination = [
      { id: 'coord-1', venueId: 'royal-banquet', venueName: 'Rajwada Palace Banquets', contactPerson: 'Vikram Sethi (General Manager)', phone: 'Verified on File', email: 'gm@rajwadapalace.com', activeTours: 1, notes: 'Direct owner contact. Always confirm 24h prior.' },
      { id: 'coord-2', venueId: 'grand-lawns', venueName: 'Utsav Vatika Lawns', contactPerson: 'Harsh Vardhan (Proprietor)', phone: 'Verified on File', email: 'harsh@utsavvatika.com', activeTours: 0, notes: 'Lawn visits permitted Tue-Sun 11am-6pm.' }
    ];
  }
  // Concierge login lives in sessionStorage only (expires on tab close) and is never written to the shared localStorage state.
  const STAFF_KEY = 'vivahkart-concierge-auth';
  const MASTER_KEY = 'vivahkart-master-auth';
  const loadStaff = () => { try { return JSON.parse(sessionStorage.getItem(STAFF_KEY)); } catch (e) { return null; } };
  const loadMaster = () => { try { return JSON.parse(sessionStorage.getItem(MASTER_KEY)); } catch (e) { return null; } };
  S.staff = loadStaff();
  S.masterAuth = loadMaster();
  const save = () => {
    try {
      const o = Object.assign({}, S);
      delete o.staff;
      delete o.masterAuth;
      delete o.cart;
      localStorage.setItem(KEY, JSON.stringify(o));
      sessionStorage.setItem(TAB_CART_KEY, JSON.stringify(S.cart));
    } catch (e) { /* storage unavailable: demo still works in memory */ }
  };

  /* ---------- derived status ---------- */
  function svcStatus(s) {
    if (s.removed) return 'removed';
    if (s.cancelledAt) return 'cancelled';
    if (now() < s.respondAt) return 'awaiting';
    if (s.response === 'unavailable') return 'unavailable';
    if (s.paid >= svcTotal(s) - 1) return 'paid';
    if (s.paid > 0) return 'booked';
    return 'confirmed';
  }
  const isConciergeApproved = ev => !!(ev && (ev.conciergeApproved === true || ev.status === 'CONCIERGE_APPROVED' || (ev.gate && ev.gate.unlocked)));
  const STATUS_TAG = {
    awaiting: ['tag-amber', 'clock', 'In Progress'],
    confirmed: ['tag-amber', 'clock', 'In Progress'],
    booked: ['tag-green', 'check', 'Booked'],
    paid: ['tag-green', 'check', 'Booked'],
    unavailable: ['tag-red', 'ban', 'Not available'],
    cancelled: ['tag-grey', 'x', 'Cancelled'],
    removed: ['tag-grey', 'x', 'Removed']
  };
  const statusTag = (st, ev) => {
    if ((st === 'confirmed' || st === 'awaiting') && isConciergeApproved(ev)) return `<span class="tag tag-green">${ic('check')}Booked</span>`;
    const [c, i, l] = STATUS_TAG[st];
    return `<span class="tag ${c}">${ic(i)}${l}</span>`;
  };
  const liveSvcs = ev => (ev && Array.isArray(ev.services)) ? ev.services.filter(s => !s.removed) : (ev && Array.isArray(ev.items) ? ev.items : []);
  const activeSvcs = ev => (ev && Array.isArray(ev.services)) ? ev.services.filter(s => ['confirmed', 'booked', 'paid', 'awaiting'].includes(svcStatus(s))) : (ev && Array.isArray(ev.items) ? ev.items : []);
  function eventStatus(ev) {
    const st = liveSvcs(ev).map(svcStatus);
    if (!st.length || st.every(x => x === 'cancelled' || x === 'unavailable')) return ['tag-grey', 'Cancelled'];
    if (st.every(x => x === 'booked' || x === 'paid') || isConciergeApproved(ev)) return ['tag-green', 'Booked'];
    if (new Date(ev.date) < new Date()) return ['tag-green', 'Completed'];
    return ['tag-amber', 'In Progress'];
  }
  const svcDate = (ev, s) => s.date || ev.date;
  const REFUND_STEPS = ['Refund initiated', 'Approved by partner', 'Processing to source', 'Credited'];
  const REFUND_AT = [0, 8e3, 20e3, 40e3];
  const refundStage = rf => { const el = now() - rf.t; let k = 0; REFUND_AT.forEach((a, i) => { if (el >= a) k = i; }); return k; };
  const ticketStatus = tk => tk.resolved ? ['tag-green', 'Resolved'] : (now() - tk.t > 20e3 ? ['tag-plum', 'In review'] : ['tag-amber', 'Open']);
  function policyFor(s, ev) {
    const v = partner(s.partnerId);
    const tiers = D.POLICY[v.cat] || D.POLICY.default;
    const days = Math.max(0, Math.floor((new Date(svcDate(ev, s)) - now()) / DAY));
    const tier = tiers.find(t => days >= t.minDays);
    return { days, pct: tier.pct, tiers };
  }
  const policyText = cat => (D.POLICY[cat] || D.POLICY.default).map(t => t.minDays ? `${t.pct}% refund if cancelled ${t.minDays}+ days before` : `${t.pct}% refund within the last window`).join(' · ');

  // Applies reschedules once every partner has accepted (time-simulated).
  function tick() {
    let changed = false;
    S.events.forEach(ev => ev.reschedules.forEach(r => {
      if (!r.applied && Object.values(r.responses).every(t => now() >= t)) {
        r.applied = true; changed = true;
        if (r.scope === 'event') ev.date = r.to;
        else r.svcIds.forEach(id => { const s = ev.services.find(x => x.id === id); if (s) s.date = r.to; });
      }
    }));
    if (changed) save();
  }
  // Snapshot of every time-simulated status; the page re-renders whenever it changes.
  const liveSignature = () => S.events.map(ev => [
    ev.services.map(svcStatus).join(), ev.refunds.map(refundStage).join(),
    ev.reschedules.map(r => Object.values(r.responses).filter(t => now() >= t).length).join(),
    ev.tickets.map(t => ticketStatus(t)[1]).join(), gateSig(ev)
  ].join('|')).join('#');

  /* ---------- Pre-payment gate: meeting, VivahKart call, verification call, executive unlock ---------- */
  // Order: partners confirm -> customer reviews replies -> mandatory meeting with VivahKart staff -> VivahKart calls
  // (max 2 attempts, back to back, within 2 hours of the customer's enquiry; if answered no verification call is needed,
  // otherwise the customer calls 5432112345) -> after the meeting is held a VivahKart executive unlocks payment ->
  // a VivahKart executive unlocks payment. Only the first payment is gated.
  const CALL_NO = '5432112345', SLA_MS = 2 * 3600e3;
  const SLOTS = ['10:00 am', '11:00 am', '12:00 pm', '2:00 pm', '3:00 pm', '4:00 pm', '5:00 pm', '6:00 pm'];
  const MODES = ['Online', 'Offline'];
  const EXECS = ['Neha Kapoor', 'Rohit Mehra', 'Anjali Verma'];
  const gateOf = ev => ev.gate || (ev.gate = { meeting: null, held: null, deadline: null, calls: [], inbound: null, unlocked: null, notes: '', waRequested: null, waSent: null });
  const gateOn = ev => !ev.payments.length;
  const answered = g => g.calls.some(c => c.result === 'Answered');
  const verified = g => answered(g) || !!g.inbound;
  const dueBy = ev => ev.createdAt + SLA_MS; // the 2-hour call clock starts when the customer sends the enquiry
  function gateStage(ev) {
    const g = gateOf(ev);
    if (g.unlocked) return 'open';
    if (!g.meeting) return 'meeting';
    if (!g.held) return 'meeting-wait';
    if (!verified(g)) return 'call';
    return 'unlock';
  }
  const bpOk = ev => !!(ev.journey && ev.journey.blueprintApproved);
  const payOpen = ev => !!(ev.gate && ev.gate.unlocked) || ev.payments.length > 0;
  const GATE_TAG = { meeting: ['tag-amber', 'Meeting to schedule'], 'meeting-wait': ['tag-plum', 'Meeting scheduled'], call: ['tag-plum', 'Meeting held'], unlock: ['tag-gold', 'Ready to unlock'], open: ['tag-green', 'Payment unlocked'] };
  const gateTag = ev => { if (ev.payments.length) return '<span class="tag tag-green">Paid</span>'; const [c, l] = GATE_TAG[gateStage(ev)]; return `<span class="tag ${c}">${l}</span>`; };
  const hhmm = t => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const custName = ev => (ev.customer && ev.customer.name) || 'Customer';
  const gateSig = ev => { const g = ev.gate; return g ? [gateStage(ev), g.calls.map(c => c.result || 'r').join(), g.waSent ? 1 : 0, g.waRequested ? 1 : 0, g.meeting ? g.meeting.date + g.meeting.time : ''].join('/') : '-'; };

  /* ---------- Concierge v2: 7-stage model, shared 5-step pipeline, SLA badge ---------- */
  const STAGE_LBL = ['Requests sent', 'Partner responses', 'Queries confirmed', 'Welcome Conversation', 'Blueprint approved', 'Payment', 'Event confirmed'];
  const qsDone = ev => liveSvcs(ev).filter(s => s.query && svcStatus(s) !== 'unavailable').every(s => s.qConfirmed);
  // 7 customer stages, derived from event state each time (never stored). cur = first stage not done.
  function stageOf(ev) {
    const svcs = liveSvcs(ev), g = gateOf(ev);
    const d2 = svcs.length > 0 && svcs.every(s => svcStatus(s) !== 'awaiting');
    const d6 = ev.payments.length > 0;
    const done = [svcs.length > 0, d2, d2 && qsDone(ev), !!(g.held && verified(g) && g.unlocked), bpOk(ev), d6, d6];
    const cur = done.indexOf(false);
    return done.map((d, i) => ({ stage: i + 1, label: STAGE_LBL[i], done: d, state: d ? 'done' : i === cur ? 'cur' : 'ahead', text: d ? 'Done' : i === cur ? 'Current step' : cur >= 0 && i === cur + 1 ? 'Ahead' : 'Not yet' }));
  }
  const execOf = ev => (ev.gate && ev.gate.unlocked && ev.gate.unlocked.by) || EXECS[[...ev.id].reduce((a, c) => a + c.charCodeAt(0), 0) % EXECS.length];
  const stageCards = ev => `<ol class="st7">${stageOf(ev).map(s => `<li class="st7-c ${s.state}"><span class="st7-n">${s.done ? ic('check') : s.stage}</span><b>${s.label}</b><small>${s.text}</small></li>`).join('')}</ol>`;
  // Concierge 5-step pipeline: rendered identically on My Event and in the console.
  function pipeStep(ev) { const k = gateStage(ev); return { meeting: 0, 'meeting-wait': 1, call: 2, unlock: 3, open: 5 }[k]; }
  function pipeCards(ev) {
    const g = gateOf(ev), m = g.meeting, cur = pipeStep(ev);
    const T = [
      ['Meeting to schedule', m ? 'Slot chosen' : 'Pick a slot'],
      ['Meeting scheduled', m ? `${fmtDate(m.date)} · ${m.time}` : 'Waiting for a slot'],
      ['Calls and verification', verified(g) ? 'Customer verified' : 'Not verified yet'],
      ['Ready to unlock', bpOk(ev) ? 'Blueprint approved' : 'Blueprint pending'],
      ['Payment unlocked', g.unlocked ? 'By ' + g.unlocked.by : 'Locked']
    ];
    return `<ol class="st5">${T.map(([a, b], i) => `<li class="st7-c ${i < cur ? 'done' : i === cur ? 'cur' : ''}"><span class="st7-n">${i < cur ? ic('check') : i + 1}</span><b>${a}</b><small>${esc(b)}</small></li>`).join('')}</ol>`;
  }
  const slaParts = due => { const ms = due - now(); if (ms <= 0) return { late: true, txt: 'Overdue' }; const m = Math.floor(ms / 60000); return { late: false, txt: `Concierge response due in ${Math.floor(m / 60)}h ${m % 60}m` }; };
  function slaBadge(ev) {
    const g = gateOf(ev), p = slaParts(dueBy(ev));
    if (g.calls.length || g.inbound) return `<div class="sla ok">${ic('check')}<span><b>Concierge responded</b><small>2-hour concierge response window</small></span></div>`;
    return `<div class="sla${p.late ? ' late' : ''}" data-sla="${dueBy(ev)}">${ic('clock')}<span><b>${p.txt}</b><small>2-hour concierge response window</small></span></div>`;
  }
  function slaTick() { document.querySelectorAll('[data-sla]').forEach(el => { const p = slaParts(+el.dataset.sla), b = el.querySelector('b'); el.classList.toggle('late', p.late); if (b && b.textContent !== p.txt) b.textContent = p.txt; }); }
  function bpSummary(ev) {
    const t = evTotals(ev);
    return `<div class="bp-sum"><h4>Event blueprint</h4>${liveSvcs(ev).map(x => { const v = partner(x.partnerId); return `<div class="sum-row"><span>${esc(v.name)} <span class="tier-pill tier-${esc(pkgOf(v, x.pkg).id)}">${esc(pkgOf(v, x.pkg).name)}</span></span><span>${inr(svcTotal(x))}</span></div>`; }).join('')}
      <div class="sum-row total"><span>Total incl. GST</span><span>${inr(t)}</span></div><div class="sum-row" style="color:var(--muted)"><span>Advance to pay once unlocked (25%)</span><span>${inr(Math.round(t * ADV))}</span></div></div>`;
  }
  // Meeting slot form, shared by the customer (My Event) and the console. Handled by FORMS.meeting.
  function slotForm(ev, btn) {
    const m = gateOf(ev).meeting, min = isoPlus(1);
    return `<form data-form="meeting" data-ev="${ev.id}" class="slot-form">
      <label class="field">Date<input type="date" name="date" required min="${min}" value="${m ? esc(m.date) : min}"></label>
      <label class="field">Time<select name="time">${SLOTS.map(x => `<option ${m && m.time === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="field">Mode<select name="mode">${MODES.map(x => `<option ${m && m.mode === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <button class="btn btn-primary" type="submit">${btn}</button></form>`;
  }
  function stage4Customer(ev) {
    const g = gateOf(ev), m = g.meeting, step = pipeStep(ev), bp = bpOk(ev), by = execOf(ev);
    let act;
    if (step === 0) act = `<h4>Schedule Welcome Conversation</h4><p class="gate-p">You or your concierge executive can choose the slot.</p>${slotForm(ev, 'Schedule')}`;
    else if (step === 1) act = `<h4>Welcome Conversation scheduled</h4><p class="gate-p">${fmtDate(m.date)} · ${esc(m.time)} · ${esc(m.mode)}. Your concierge marks it held once you have spoken.</p><button type="button" class="btn btn-ghost btn-sm" data-act="meet-open" data-ev="${ev.id}">Reschedule</button>`;
    else if (step === 2) act = `<h4>Calls and verification</h4><div class="badges"><span class="tag ${g.held ? 'tag-green' : 'tag-grey'}">${g.held ? '✓' : '○'} Conversation held</span><span class="tag ${verified(g) ? 'tag-green' : 'tag-grey'}">${verified(g) ? '✓' : '○'} Customer verified</span></div><p class="gate-p">If we miss you, call us on ${CALL_NO}.</p><a class="callno" href="tel:${CALL_NO}">${ic('phone')}<span><small>Call VivahKart</small><b>${CALL_NO}</b></span></a>`;
    else if (step === 3) act = `<h4>Ready to unlock</h4><p class="gate-p">The customer approves the Event Blueprint in My Event; concierge cannot approve it on their behalf.</p>${bp ? `<div class="gate-card ok">${ic('check')}<div><b>Blueprint approved</b><span>Our concierge will unlock payment shortly.</span></div></div>` : `<p class="gate-p">Review the blueprint in Stage 5 below and approve it.</p>`}`;
    else act = `<h4>Payment unlocked by ${esc(by)}</h4><a class="btn btn-gold" href="#/checkout/${ev.id}">${ic('wallet')}Continue to payment</a>`;
    return `<div class="box me-sec" id="stage-4"><div class="sec-top"><div><small class="eyebrow">STAGE 4 · CONCIERGE</small><h2>Welcome Conversation &amp; verification</h2><p class="gate-p">Your concierge executive: <b>${esc(by)}</b></p></div>${slaBadge(ev)}</div>
      ${pipeCards(ev)}<div class="pipe-act">${act}</div>
      <button type="button" class="btn btn-ghost btn-sm" data-act="wa-open" data-ev="${ev.id}"><span class="wa-dot"></span>Get my cart on WhatsApp</button></div>`;
  }
  function waConfirmModal(ev) {
    const g = gateOf(ev), name = custName(ev), first = name.split(' ')[0], lines = waLines(ev), m = g.meeting;
    const list = lines.map(l => `<li>${esc(l.v.name)} · ${esc(l.tier)}</li>`).join('');
    openModal('WhatsApp confirmation (demo)', `<div class="wa-demo"><div class="wa-phone"><div class="wa-top"><span class="wa-av">${ic('shield')}</span><div><b>VivahKart</b><small>Customer received the booking summary</small></div></div>
      <div class="wa-chat"><p class="wa-safe">${ic('info')}Simulated WhatsApp popup · no real message is sent</p>
        <div class="wa-b"><p><b>Delivered to ${esc(name)}</b></p><p>Namaste ${esc(first)}! Here is your VivahKart booking summary — these are the Partners and packages you selected.</p>
          <p>Booking: <b>${esc(ev.id)}</b><br>Event: ${esc(ev.type)} · ${fmtDate(ev.date)}<br>Location: ${esc(ev.locality)} · ${ev.guests} guests</p>
          <p>Your selected services:</p><ul>${list}</ul><i>${g.waSent ? fmtDT(g.waSent) : ''}</i></div></div></div></div>`, { wide: true, still: true });
  }
  const evTotals = ev => liveSvcs(ev).filter(x => ['awaiting', 'confirmed', 'booked', 'paid'].includes(svcStatus(x))).reduce((a, x) => a + svcTotal(x), 0);

  function meetingModal(ev) {
    const g = gateOf(ev), m = g.meeting, min = isoPlus(1), max = new Date(ev.date) > new Date(min) ? ev.date : '';
    openModal(m ? 'Reschedule your meeting' : 'Schedule your meeting', `<form data-form="meeting" data-ev="${ev.id}" class="modal-b" style="padding:0">
      <p style="margin:0;color:var(--muted)">A short conversation with a VivahKart host about your ${esc(ev.type.toLowerCase())}.</p>
      <label class="field">Date<input type="date" name="date" required min="${min}" ${max ? `max="${max}"` : ''} value="${m ? esc(m.date) : min}"></label>
      <label class="field">Time<select name="time">${SLOTS.map(x => `<option ${m && m.time === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="field">How would you like to meet?<select name="mode">${MODES.map(x => `<option ${m && m.mode === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <button class="btn btn-primary" type="submit">${m ? 'Save new time' : 'Confirm meeting'}</button></form>`);
  }

  /* ---------- My Event journey (4 clean stages: See My Event, Blueprint & Booked hidden on customer flow) ---------- */
  const JOURNEY = [
    ['requests-sent', 'Requests sent'], ['partners-confirm', 'Partners confirm'],
    ['conversation', 'Conversation'], ['payment', 'Payment']
  ];
  const signal = (ev, type) => { if (!ev || S.staff) return; const j = journeyOf(ev); if (!j.signals) j.signals = []; if (!j.signals.some(x => x.type === type)) { j.signals.push({ type, t: now() }); save(); } };
  const journeyOf = ev => ev.journey || (ev.journey = { host: { name: 'Priya Kapoor', role: 'Customer Success', years: 4, languages: 'Hindi, English' }, visitRequested: null, blueprintApproved: null, waThread: [], signals: [] });
  // The stage is derived from event state each time, never stored.
  function journeyStage(ev) {
    const svcs = liveSvcs(ev), st = svcs.map(svcStatus);
    if (ev.payments.length || gateOf(ev).unlocked) return 'payment';
    if (st.length && !st.includes('awaiting')) return 'conversation';
    if (st.some(x => x !== 'awaiting')) return 'partners-confirm';
    return 'requests-sent';
  }

  /* ---------- cart ---------- */
  const inCart = vid => S.cart.items.find(i => i.partnerId === vid);
  const cartCount = () => S.cart.items.length;
  // Pricing (single source of truth). Venues and caterers: per plate (veg / non-veg) × guests. Everyone else: package price.
  const dietLabel = d => d === 'nonveg' ? 'Non-veg' : 'Veg';
  const dietDot = d => `<span class="diet ${d === 'nonveg' ? 'nv' : 'v'}" aria-hidden="true"></span>`;
  const rawUnit = (v, p, diet = 'veg') => v.perPlate ? (diet === 'nonveg' ? p.nonveg : p.veg) : p.price;
  const unitPrice = (v, p, diet = 'veg') => {
    const raw = rawUnit(v, p, diet); if (!v.offer) return raw;
    const step = v.perPlate ? 10 : 100;
    return Math.round(raw * (1 - v.offer / 100) / step) * step;
  };
  const offerPrice = (v, p, diet = 'veg', guests = S.cart.event.guests) => v.perPlate ? unitPrice(v, p, diet) * guests : unitPrice(v, p, diet);
  const fromPrice = v => unitPrice(v, v.packages[0], 'veg');
  const fromLabel = v => v.perPlate ? `${inr(fromPrice(v))} <small>per plate · veg</small>` : `${inr(fromPrice(v))} <small>onwards · ${esc(v.unit)}</small>`;
  const priceTag = (v, p, diet = 'veg') => (v.offer ? `<s style="color:var(--muted);font-weight:400;margin-right:6px">${inr(rawUnit(v, p, diet))}</s>` : '') + inr(unitPrice(v, p, diet)) + (v.perPlate ? ' <small>/ plate</small>' : '');
  const capLabel = v => v.cap ? `${v.cap[0]}–${v.cap[1]} guests` : '';
  const capFits = (v, g) => !v.cap || g <= v.cap[1];
  const dietTags = v => v.perPlate ? `<span class="tag tag-grey">${dietDot('veg')}Veg ${inr(unitPrice(v, v.packages[0], 'veg'))}</span><span class="tag tag-grey">${dietDot('nonveg')}Non-veg ${inr(unitPrice(v, v.packages[0], 'nonveg'))}</span>` : v.vegOnly ? `<span class="tag tag-grey">${dietDot('veg')}Pure veg</span>` : '';
  const ppTotal = (v, pkg, diet, g) => {
    const p = pkgOf(v, pkg);
    if (!v.perPlate) {
      return `<span>${esc(p.name)} Package${v.offer ? ` · ${v.offer}% OFF` : ''}</span><b>${inr(offerPrice(v, p))}</b>`;
    }
    return `<span>${dietLabel(diet)} · ${inr(unitPrice(v, p, diet))} × ${g} guests</span><b>${inr(offerPrice(v, p, diet, g))}</b>`;
  };
  // Payment methods with original logo-style marks (not official trademarks).
  const PAY_LOGOS = {
    UPI: '<svg viewBox="0 0 56 34" aria-hidden="true"><rect x=".5" y=".5" width="55" height="33" rx="7" fill="#fff" stroke="#ddd6f3"/><text x="8" y="22.5" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-style="italic" font-size="14" fill="#4b4f56">UPI</text><path d="M38 9l6.5 8-6.5 8z" fill="#f7931e"/><path d="M42.5 9l6.5 8-6.5 8z" fill="#138808"/></svg>',
    Card: '<svg viewBox="0 0 56 34" aria-hidden="true"><rect width="56" height="34" rx="7" fill="#2d1b69"/><rect y="7" width="56" height="5" fill="#170b3b"/><rect x="7" y="16" width="10" height="8" rx="1.5" fill="#f7c548"/><rect x="21" y="24" width="14" height="2.5" rx="1.2" fill="#e9d5ff"/><circle cx="41" cy="21" r="5" fill="#eb001b" opacity=".92"/><circle cx="47" cy="21" r="5" fill="#f79e1b" opacity=".88"/></svg>',
    'Net banking': '<svg viewBox="0 0 56 34" aria-hidden="true"><rect x=".5" y=".5" width="55" height="33" rx="7" fill="#e9f6ef" stroke="#bfe3cd"/><path d="M28 6l13 6H15z" fill="#1f7a4c"/><rect x="17" y="13" width="22" height="2" fill="#1f7a4c"/><rect x="19" y="16" width="3" height="9" fill="#1f7a4c"/><rect x="26.5" y="16" width="3" height="9" fill="#1f7a4c"/><rect x="34" y="16" width="3" height="9" fill="#1f7a4c"/><rect x="15" y="26" width="26" height="2.5" rx="1" fill="#1f7a4c"/></svg>',
    'Bank transfer': '<svg viewBox="0 0 56 34" aria-hidden="true"><rect x=".5" y=".5" width="55" height="33" rx="7" fill="#eef2ff" stroke="#c7d2fe"/><path d="M10 17h26" stroke="#3b1a92" stroke-width="2.4" stroke-linecap="round"/><path d="M31 11l6 6-6 6" fill="none" stroke="#3b1a92" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><text x="10" y="29" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="7.5" fill="#3b1a92">NEFT · RTGS</text><rect x="40" y="9" width="9" height="12" rx="1.5" fill="#f7c548"/></svg>',
    'Card EMI': '<svg viewBox="0 0 56 34" aria-hidden="true"><rect width="56" height="34" rx="7" fill="#22105a"/><rect x="7" y="9" width="12" height="9" rx="1.5" fill="#f7c548"/><text x="24" y="17" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="10" fill="#fff">EMI</text><path d="M8 25h40" stroke="#c9b8fb" stroke-width="2" stroke-linecap="round" stroke-dasharray="6 4"/></svg>',
    Cash: '<svg viewBox="0 0 56 34" aria-hidden="true"><rect x=".5" y=".5" width="55" height="33" rx="7" fill="#fff6dc" stroke="#f6dc9a"/><rect x="8" y="8" width="40" height="18" rx="3" fill="#7cc79a" stroke="#2f8a57"/><circle cx="28" cy="17" r="6" fill="#e9f6ef" stroke="#2f8a57"/><text x="28" y="20.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="9" fill="#1f5f3c">₹</text></svg>'
  };
  const PAY_APPS = {
    UPI: [
      ['GPay', '#fff', '#1f2937', '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="#f3f4f6"/><path d="M13.6 9.2c0-.4 0-.7-.1-1H9v1.9h2.6a2.3 2.3 0 0 1-1 1.5v1.2h1.6a4.7 4.7 0 0 0 1.4-3.6z" fill="#4285f4"/><path d="M9 13.8a4.5 4.5 0 0 0 3.2-1.1l-1.6-1.2a2.8 2.8 0 0 1-4.1-1.5H4.9v1.3A4.8 4.8 0 0 0 9 13.8z" fill="#34a853"/><path d="M6.5 10a2.7 2.7 0 0 1 0-1.9V6.8H4.9a4.8 4.8 0 0 0 0 4.4l1.6-1.2z" fill="#fbbc05"/><path d="M9 6.3c.7 0 1.3.2 1.8.7l1.3-1.3A4.6 4.6 0 0 0 4.9 6.8l1.6 1.3c.4-1 1.4-1.8 2.5-1.8z" fill="#ea4335"/></svg>'],
      ['PhonePe', '#5f259f', '#fff', '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="#5f259f"/><text x="9" y="12.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="10" fill="#fff">पे</text></svg>'],
      ['Paytm', '#e6f7ff', '#002970', '<svg viewBox="0 0 18 18"><rect x="1" y="1" width="16" height="16" rx="4" fill="#00baf2"/><rect x="1" y="9" width="16" height="8" rx="2" fill="#002970"/><text x="9" y="13" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="6.5" fill="#fff">PAY</text></svg>'],
      ['CRED', '#16161a', '#f5f5f5', '<svg viewBox="0 0 18 18"><polygon points="9,2 15,5 15,12 9,16 3,12 3,5" fill="none" stroke="#f5a623" stroke-width="1.6"/><path d="M6.5 7.5h5v3.2L9 12.5l-2.5-1.8z" fill="#fff"/></svg>'],
      ['BHIM', '#fff7ed', '#9a3412', '<svg viewBox="0 0 18 18"><path d="M6 3l6 6-6 6z" fill="#f97316"/><path d="M9 3l6 6-6 6z" fill="#16a34a" opacity=".9"/></svg>']
    ],
    Card: [
      ['VISA', '#1a1f71', '#fff', '<svg viewBox="0 0 22 14"><rect width="22" height="14" rx="2.5" fill="#1a1f71"/><text x="11" y="10" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-style="italic" font-size="7" fill="#fff">VISA</text></svg>'],
      ['Mastercard', '#1f1937', '#fff', '<svg viewBox="0 0 22 14"><circle cx="8.5" cy="7" r="4.8" fill="#eb001b"/><circle cx="13.5" cy="7" r="4.8" fill="#f79e1b" opacity=".9"/></svg>'],
      ['RuPay', '#eef2ff', '#1e3a8a', '<svg viewBox="0 0 22 14"><path d="M13 3l4 4-4 4z" fill="#f97316"/><path d="M16 3l4 4-4 4z" fill="#16a34a"/><text x="6.5" y="10" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="6" fill="#1e3a8a">Ru</text></svg>'],
      ['AMEX', '#016fd0', '#fff', '<svg viewBox="0 0 22 14"><rect width="22" height="14" rx="2.5" fill="#016fd0"/><text x="11" y="9.8" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="5.8" fill="#fff">AMEX</text></svg>']
    ],
    'Net banking': [
      ['HDFC', '#eef2ff', '#004c8f', ''],
      ['ICICI', '#fff7ed', '#b02a30', ''],
      ['SBI', '#eff6ff', '#1d4ed8', ''],
      ['Axis', '#fdf2f8', '#97144d', '']
    ],
    'Card EMI': [
      ['VISA EMI', '#1a1f71', '#fff', ''],
      ['Mastercard', '#1f1937', '#fff', '<svg viewBox="0 0 22 14"><circle cx="8.5" cy="7" r="4.8" fill="#eb001b"/><circle cx="13.5" cy="7" r="4.8" fill="#f79e1b" opacity=".9"/></svg>'],
      ['RuPay', '#eef2ff', '#1e3a8a', '']
    ],
    'Bank transfer': [
      ['NEFT', '#eef2ff', '#3b1a92', ''],
      ['RTGS', '#fef3c7', '#92400e', ''],
      ['IMPS', '#ecfdf5', '#065f46', '']
    ],
    Cash: [
      ['₹ Cash Receipt', '#fef9c3', '#854d0e', '']
    ]
  };
  const payAppStrip = id => {
    const list = PAY_APPS[id];
    if (!list || !list.length) return '';
    return `<span class="pm-apps">${list.map(([label, bgc, fg, icon]) => `<span class="pm-app" style="background:${bgc};color:${fg}">${icon || ''}<span>${label}</span></span>`).join('')}</span>`;
  };
  // Researched limits (see 03_Research/VivahKart_Payment_Model_Research_2026-11-10.md): UPI ₹1 lakh per payment,
  // cards and net banking ₹5 lakh per payment, NEFT no cap, RTGS from ₹2 lakh. Treat as guidance; the bank decides.
  const UPI_LIMIT = 100000, CARD_LIMIT = 500000, RTGS_MIN = 200000;
  const payOptions = amt => {
    const parts = Math.ceil(amt / UPI_LIMIT), within = amt <= CARD_LIMIT;
    return [
      { id: 'UPI', sub: 'Google Pay, PhonePe, Paytm, CRED or any UPI app', ok: true, note: amt <= UPI_LIMIT ? `Up to ${inr(UPI_LIMIT)} per payment` : `Above the ${inr(UPI_LIMIT)} UPI limit, so we split it into ${parts} payments of about ${inr(Math.ceil(amt / parts))}` },
      { id: 'Net banking', sub: 'All major Indian banks', ok: within, note: within ? `Up to ${inr(CARD_LIMIT)} per payment` : `Above ${inr(CARD_LIMIT)}. Please use bank transfer` },
      { id: 'Card', sub: 'Credit or debit · Visa, Mastercard, RuPay, AMEX', ok: within, note: within ? `Up to ${inr(CARD_LIMIT)} per payment, subject to your card limit` : `Above ${inr(CARD_LIMIT)}. Please use bank transfer` },
      { id: 'Card EMI', sub: 'Spread over 3 to 12 months with your card issuer', ok: within && amt >= 10000, note: 'Interest and fees as per your card issuer' },
      { id: 'Bank transfer', sub: 'NEFT, RTGS or IMPS to your VivahKart payment account', ok: true, note: amt >= RTGS_MIN ? `RTGS works from ${inr(RTGS_MIN)}, with no upper limit` : `NEFT has no limit. RTGS starts at ${inr(RTGS_MIN)}` },
      { id: 'Cash', sub: 'Pay the partner in cash and get their receipt', ok: true, note: 'Paid directly to the partner' }
    ];
  };
  const payBest = amt => amt <= UPI_LIMIT ? 'UPI' : amt <= CARD_LIMIT ? 'Net banking' : 'Bank transfer';
  const payMethods = (amt, sel) => {
    const opts = payOptions(amt), best = payBest(amt), cur = opts.find(o => o.id === sel && o.ok) ? sel : best;
    return `<div class="pay-opts pay-methods">${opts.map(o => `<label class="pay-opt pm${o.ok ? '' : ' off'}"><input type="radio" name="method" value="${o.id}" ${o.id === cur ? 'checked' : ''} ${o.ok ? '' : 'disabled'}><span class="pm-logo">${PAY_LOGOS[o.id]}</span><span class="pm-t"><b>${o.id}${o.id === best ? ' <span class="tag tag-green">Recommended</span>' : ''}</b><small>${o.sub}</small>${payAppStrip(o.id)}<small class="pm-note">${o.note}</small></span></label>`).join('')}</div>`;
  };
  // Checkout methods (concierge unlock flow): UPI, Card, Net Banking, Cash with per-payment limits.
  const payOptions4 = amt => [
    { id: 'UPI', ok: amt <= UPI_LIMIT, sub: `Up to ${inr(UPI_LIMIT)} per payment` },
    { id: 'Card', ok: amt <= CARD_LIMIT, sub: `Up to ${inr(CARD_LIMIT)} per payment` },
    { id: 'Net Banking', ok: true, sub: 'Any amount' },
    { id: 'Cash', ok: amt < RTGS_MIN, sub: `Below ${inr(RTGS_MIN)}, collected by VivahKart` }
  ];
  const payMethods4 = (amt, sel) => {
    const opts = payOptions4(amt), cur = opts.find(o => o.id === sel && o.ok) ? sel : opts.find(o => o.ok).id;
    return `<div class="pay-grid">${opts.map(o => `<label class="pay-card pm${o.ok ? '' : ' off'}"><input type="radio" name="method" value="${o.id}" ${o.id === cur ? 'checked' : ''} ${o.ok ? '' : 'disabled'}><span class="pm-logo">${PAY_LOGOS[o.id === 'Net Banking' ? 'Net banking' : o.id] || ''}</span><b>${o.id}</b>${payAppStrip(o.id === 'Net Banking' ? 'Net banking' : o.id)}<small>${o.ok ? '' : `Not available for ${inr(amt)} · `}${o.sub}</small></label>`).join('')}</div>`;
  };
  const svcMeta = s => s.rate ? ` · ${dietLabel(s.diet)} · ${inr(s.rate)} × ${s.guests} guests` : '';
  const offerTag = v => v.offer ? `<span class="tag tag-gold">${ic('sparkles')}${v.offer}% off</span>` : '';
  const isWished = vid => S.cart.saved.some(s => s.partnerId === vid);
  const cartLines = () => S.cart.items.map(i => { const v = partner(i.partnerId); if (!v) return null; const p = pkgOf(v, i.pkg); const diet = i.diet || 'veg'; return { ...i, v, p, diet, unit: unitPrice(v, p, diet), price: offerPrice(v, p, diet) }; }).filter(Boolean);
  function cartTotals() {
    const sub = cartLines().reduce((a, l) => a + l.price, 0);
    const gst = Math.round(sub * GST);
    const svc = sub + gst, fp = feeParts(svc), adv = Math.round(svc * ADV);
    return { sub, gst, fee: fp.fee, feeGst: fp.gst, total: svc + fp.total, advance: adv + fp.total };
  }

  /* ---------- Work history, menus, rooms, replies (shared by the popup and partner pages) ---------- */
  const MENU_ORDER = ['Welcome drinks', 'Starters', 'Main course', 'Breads', 'Desserts', 'Live counters', 'Mithai boxes', 'Cakes', 'Chaat & namkeen'];
  const menuOf = (v, id, diet) => {
    const base = v.menu && v.menu[id]; if (!base) return null;
    const out = {}; Object.keys(base).forEach(k => { out[k] = base[k].map(n => ({ n, nv: false })); });
    if (diet === 'nonveg' && v.menuNV && v.menuNV[id]) Object.keys(v.menuNV[id]).forEach(k => { out[k] = [...(out[k] || []), ...v.menuNV[id][k].map(n => ({ n, nv: true }))]; });
    return out;
  };
  const menuCount = (v, id, diet) => { const m = menuOf(v, id, diet); return m ? Object.values(m).reduce((a, l) => a + l.length, 0) : 0; };
  const menuHtml = (v, tier, diet) => {
    const m = menuOf(v, tier, diet); if (!m) return '';
    return `<div class="menu-grid">${Object.keys(m).sort((a, b) => MENU_ORDER.indexOf(a) - MENU_ORDER.indexOf(b)).map(k => {
      const mImg = (D.MENU_PHOTOS && D.MENU_PHOTOS[k]) || (v.photos && v.photos[0]) || D.PHOTOS.hero;
      return `<div class="menu-sec menu-sec-photo" ${bg(mImg, 700)}><div class="menu-sec-in"><h6>${esc(k)} <small>${m[k].length}</small></h6><ul>${m[k].map(x => `<li>${dietDot(x.nv ? 'nonveg' : 'veg')}${esc(x.n)}</li>`).join('')}</ul></div></div>`;
    }).join('')}</div>`;
  };
  const tierPick = (v, tier, diet, act) => `<div class="lv-pk tiers">${v.packages.map(p => `<button class="${p.id === tier ? 'on' : ''}" data-act="${act}" data-t="${p.id}"><b>${esc(p.name)}</b><span>${v.perPlate ? `${inr(unitPrice(v, p, diet))} <small>/ plate</small>` : inr(unitPrice(v, p))}</span><small>${menuCount(v, p.id, diet)} food types</small></button>`).join('')}</div>`;
  const roomsHtml = v => {
    const r = v.rooms; if (!r) return `<p class="note">${ic('info')}<span>No rooms on site. Ask in your query and we will suggest nearby stays.</span></p>`;
    return `<div class="rooms"><div class="rm-top"><b>${r.total} rooms</b><span>${r.comp} complimentary for the families · Check-in ${r.checkin} · Check-out ${r.checkout}</span></div>
      <div class="rm-types">${r.types.map(([n, c, rate, s]) => {
        const rImg = (D.ROOM_PHOTOS && D.ROOM_PHOTOS[n]) || 'room-deluxe';
        return `<div class="rm-tile-photo" data-act="toggle-room" data-room="${esc(n)}" ${bg(rImg, 700)} tabindex="0" role="button"><span class="rm-tile-in"><b>${esc(n)}</b><small>${c} rooms · sleeps ${s}</small><span>${inr(rate)} <small>/ night</small></span></span></div>`;
      }).join('')}</div>
      <div class="rm-am">${r.amenities.map(a => `<span class="chip">${esc(a)}</span>`).join('')}</div>
      <p class="note">${ic('info')}<span>Room rates are per night and illustrative. Tap a room type to note your requirement for the booking request.</span></p></div>`;
  };
  const historyHtml = v => `<div class="hist">${v.history.map(h => `<article><span class="hi" ${bg(h.img, 400)} role="img" aria-label="${esc(h.title)}"></span><div><b>${esc(h.title)}</b><small>${esc(h.client)} · ${esc(h.place)} · ${esc(h.date)}</small><p>${esc(h.note)}</p><q>${esc(h.quote)}</q></div></article>`).join('')}</div>`;
  function makeReply(v, q) {
    const t = (q || '').toLowerCase(); if (!t.trim()) return 'Your date is confirmed. We have noted no special requests.';
    const r = [], food = v.cat === 'venues' || v.cat === 'catering';
    if (/room|stay|check.?in|accommodat/.test(t)) r.push(v.rooms ? `We have ${v.rooms.total} rooms (${v.rooms.comp} complimentary for the families), charged per night as listed on our page.` : v.cat === 'venues' ? 'We do not have rooms on site, but we can suggest nearby stays.' : 'Rooms are handled by your venue, so please check that with them.');
    if (food && /jain|onion|garlic/.test(t)) r.push('A Jain menu without onion and garlic can be arranged.');
    if (food && /taste|tasting|menu/.test(t)) r.push('We can arrange a menu tasting about a week before your date.');
    if (/decor/.test(t)) r.push(v.cat === 'decor' || v.cat === 'haldi' ? 'Yes, we can match or work alongside your preferred theme.' : 'Outside decorators are welcome with a small coordination fee.');
    if (/music|dj|sound/.test(t)) r.push('Music and sound are allowed until 10:30 pm as per local rules.');
    return (r.length ? r.join(' ') + ' ' : '') + 'Noted, and we will take care of the rest.';
  }
  const QUERY_CHIPS = ['Need rooms for family', 'Jain food counter', 'Menu tasting before booking', 'Outside decorator allowed?', 'Early check-in'];
  let PGTIER = 'silver';
  function getPartnerSelection(v) {
    if (!v) return 'silver';
    if (!S.selectedPkgs) S.selectedPkgs = {};
    const inC = inCart(v.id);
    if (inC && inC.pkg && v.packages.some(p => p.id === inC.pkg)) return inC.pkg;
    const savedSel = S.selectedPkgs[v.id];
    if (savedSel && savedSel.packageId && v.packages.some(p => p.id === savedSel.packageId)) return savedSel.packageId;
    return v.packages[0] ? v.packages[0].id : 'silver';
  }
  function setPartnerSelection(vid, pkgId, diet) {
    const v = partner(vid);
    if (!v) return null;
    const p = pkgOf(v, pkgId);
    const activeDiet = diet || (inCart(vid) && inCart(vid).diet) || (v.vegOnly ? 'veg' : (S.cart.diet || 'veg'));
    const price = offerPrice(v, p, activeDiet, S.cart.event.guests);
    if (!S.selectedPkgs) S.selectedPkgs = {};
    S.selectedPkgs[vid] = {
      packageId: p.id,
      tierName: p.name,
      price,
      includes: p.includes ? [...p.includes] : [],
      diet: activeDiet
    };
    PGTIER = p.id;
    const item = inCart(vid);
    if (item) {
      item.pkg = p.id;
      if (diet) item.diet = activeDiet;
    }
    save();
    return S.selectedPkgs[vid];
  }
  const queryField = (val, kind) => `<div class="qfield"><label class="field">Questions or special requests for your partners (optional)<textarea ${kind === 'pl' ? 'id="pl-query" data-change="pl-query"' : 'data-change="cart-query"'} placeholder="For example: rooms for 10 family members, Jain food counter, menu tasting">${esc(val || '')}</textarea></label><div class="q-chips">${QUERY_CHIPS.map(c => `<button type="button" class="chip" data-act="q-chip" data-q="${esc(c)}">+ ${esc(c)}</button>`).join('')}</div><p class="note">${ic('info')}<span>Each partner replies before you pay, and you confirm their replies first.</span></p></div>`;

  /* ---------- Start Planning: 3-step popup (mirrors the "Plan your event in 3 easy steps" band) ---------- */
  /* ---------- Guest ranges per event type (dropdown + custom) ---------- */
  // A range is priced at its upper end, so quotes never under-count the plates.
  const GUEST_RANGES = {
    Wedding: [[50, 100], [100, 200], [200, 300], [300, 500], [500, 1000]],
    'Haldi & Mehendi': [[25, 50], [50, 100], [100, 200], [200, 300]],
    'Tilak & Roka': [[25, 50], [50, 100], [100, 200], [200, 300]],
    Sangeet: [[50, 100], [100, 200], [200, 300], [300, 500]],
    Reception: [[50, 100], [100, 200], [200, 300], [300, 500]],
    'Griha Pravesh': [[15, 30], [30, 60], [60, 100], [100, 150]],
    Annaprashan: [[15, 30], [30, 60], [60, 100], [100, 150]],
    Anniversary: [[20, 50], [50, 100], [100, 200], [200, 300]]
  };
  const GUEST_DEFAULT = { Wedding: 300, 'Haldi & Mehendi': 100, 'Tilak & Roka': 100, Sangeet: 200, Reception: 250, 'Griha Pravesh': 50, Annaprashan: 50, Anniversary: 100 };
  // Suggested budget = guests x a realistic per-guest spend for the event, rounded to the nearest Rs 5,000.
  const BUDGET_PER_GUEST = { Wedding: 1700, 'Haldi & Mehendi': 900, 'Tilak & Roka': 1100, Sangeet: 1200, Reception: 1400, 'Griha Pravesh': 800, Annaprashan: 800, Anniversary: 900 };
  EVENTS.forEach(e => {
    if (e.guestRanges && e.guestRanges.length) GUEST_RANGES[e.label] = e.guestRanges;
    if (e.defaultGuests) GUEST_DEFAULT[e.label] = e.defaultGuests;
    if (e.perGuestBudget) BUDGET_PER_GUEST[e.label] = e.perGuestBudget;
  });
  const BUDGET_LOCALITY = { Delhi: 1, Gurugram: 1.1, Noida: 0.95, Ghaziabad: 0.85, Faridabad: 0.85 }; // illustrative cost-level multiplier
  const suggestBudget = (t, g, loc) => Math.max(5000, Math.round(g * (BUDGET_PER_GUEST[t] || 1000) * (BUDGET_LOCALITY[loc] || 1) / 5000) * 5000);
  const guestRanges = t => GUEST_RANGES[t] || GUEST_RANGES.Wedding;
  const guestSelected = (t, g, custom) => custom ? 'custom' : (guestRanges(t).some(r => r[1] === g) ? String(g) : 'custom');
  const guestField = (t, g, custom, sid, nid, nameAttr) => {
    const sel = guestSelected(t, g, custom);
    return `<label class="field">Guests<select ${sid} ${nameAttr ? 'name="guestsSel"' : 'data-change="pl-gsel"'} aria-label="Number of guests">${guestRanges(t).map(r => `<option value="${r[1]}" ${sel === String(r[1]) ? 'selected' : ''}>${r[0]}–${r[1]} guests</option>`).join('')}<option value="custom" ${sel === 'custom' ? 'selected' : ''}>Custom number…</option></select>
      <input ${nid} type="number" min="1" step="1" value="${g}" aria-label="Custom number of guests" style="margin-top:8px" ${sel === 'custom' ? '' : 'hidden'}></label>`;
  };
  const PLAN_STEPS = [
    ['Choose Event', 'Type, date &amp; guests'],
    ['Select Services &amp; Add to Cart', 'Tap a category to pick &amp; add'],
    ['Concierge', 'We take it from here']
  ];
  const PLAN_MAIN = ['venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi', 'haldi']; // Default Wedding main categories
  const planCatConfig = t => (D.EVENT_CATEGORIES && D.EVENT_CATEGORIES[t]) || { main: PLAN_MAIN, others: D.CATEGORIES.map(c => c.id).filter(id => !PLAN_MAIN.includes(id)) };
  const planMainIds = t => planCatConfig(t || (PL && PL.type) || S.cart.event.type).main;
  const planOthersIds = t => planCatConfig(t || (PL && PL.type) || S.cart.event.type).others;
  const planAllowedIds = t => [...planMainIds(t), ...planOthersIds(t)];
  let PL = null, LV = null;
  const planDraft = () => {
    if (PL) {
      PL.syncedIds = PL.syncedIds || new Set();
      const allowed = planAllowedIds(PL.type);
      (S.cart.items || []).forEach(it => {
        if (PL.syncedIds.has(it.partnerId)) return;
        PL.syncedIds.add(it.partnerId);
        const v = partner(it.partnerId);
        if (v && allowed.includes(v.cat)) {
          if (!PL.cats.includes(v.cat)) PL.cats.push(v.cat);
          PL.picks[v.cat] = v.id;
          PL.pkgs = PL.pkgs || {};
          PL.pkgs[v.cat] = it.pkg;
        }
      });
      PL.cats = PL.cats.filter(c => allowed.includes(c));
      return PL;
    }
    const initialPicks = {};
    const initialPkgs = {};
    const initialCats = [];
    const syncedIds = new Set();
    const t = S.cart.event.type || 'Wedding';
    const allowed = planAllowedIds(t);
    (S.cart.items || []).forEach(it => {
      syncedIds.add(it.partnerId);
      const v = partner(it.partnerId);
      if (v && allowed.includes(v.cat)) {
        if (!initialCats.includes(v.cat)) initialCats.push(v.cat);
        initialPicks[v.cat] = v.id;
        initialPkgs[v.cat] = it.pkg;
      }
    });
    PL = { ...S.cart.event, diet: S.cart.diet || 'veg', cats: initialCats, picks: initialPicks, pkgs: initialPkgs, syncedIds, view: 'main' };
    return PL;
  };
  const planSuggest = cat => partnersForEvent(cat, PL ? PL.type : 'Wedding')
    .sort((a, b) => capFits(b, PL.guests) - capFits(a, PL.guests) || (b.locality === PL.locality) - (a.locality === PL.locality) || b.rating - a.rating).slice(0, 3);
  const planOptions = cat => { const top = planSuggest(cat), pick = PL.picks[cat]; if (pick && !top.some(v => v.id === pick)) { const pv = partner(pick); if (pv) top[top.length - 1] = pv; } return top; };
  // Kitty packages are sized "up to N guests": pick the smallest one that fits unless explicitly chosen.
  const planPkg = v => {
    if (PL && PL.pkgs && PL.pkgs[v.cat]) {
      const p = v.packages.find(x => x.id === PL.pkgs[v.cat]);
      if (p) return p;
    }
    const ex = inCart(v.id);
    if (ex && ex.pkg) {
      const p = v.packages.find(x => x.id === ex.pkg);
      if (p) return p;
    }
    const sel = S.selectedPkgs && S.selectedPkgs[v.id];
    if (sel && sel.packageId) {
      const p = v.packages.find(x => x.id === sel.packageId);
      if (p) return p;
    }
    if (v.cat === 'kitty') {
      const cap = k => +((k.name.match(/up to (\d+)/) || [])[1] || 0);
      return v.packages.find(k => cap(k) >= PL.guests) || v.packages[v.packages.length - 1];
    }
    return v.packages[0];
  };
  const planLines = () => PL.cats.filter(c => PL.picks[c]).map(c => {
    const v = partner(PL.picks[c]), p = planPkg(v);
    return { c, v, unit: unitPrice(v, p, PL.diet), price: offerPrice(v, p, PL.diet, PL.guests) };
  });
  function readPlanInputs() {
    const m = $('#modal-root');
    const val = id => { const el = m.querySelector('#' + id); return el ? el.value : null; };
    if (!PL || !m.querySelector('#pl-date')) return;
    PL.date = val('pl-date') || PL.date;
    const gs = val('pl-gsel');
    if (gs === 'custom') { PL.gc = true; PL.guests = Math.max(1, +val('pl-guests') || PL.guests); }
    else if (gs) { PL.gc = false; PL.guests = +gs; }
    PL.locality = val('pl-loc') || PL.locality;
    PL.budget = Math.max(0, +val('pl-budget') || 0);
  }
  function syncPlanBudget() { PL.budget = suggestBudget(PL.type, PL.guests, PL.locality); const b = $('#pl-budget'); if (b) b.value = PL.budget; }
  const planMark = on => `<i class="ck ${on ? 'on' : ''}">${ic(on ? 'check' : 'plus')}</i>`;
  const planOthersList = () => {
    const evt = resolveEvent((PL && PL.type) || S.cart.event.type);
    return planOthersIds(evt.label).map(id => catForEvent(id, evt)).filter(Boolean);
  };
  const planOthersSel = () => { const oids = planOthersIds(); return PL.cats.filter(id => oids.includes(id)).length; };
  const subPhoto = (subName, catObj) => (catObj && catObj._subPhotos && catObj._subPhotos[subName]) || (D.SUB_PHOTOS && D.SUB_PHOTOS[subName]) || (catObj && (catObj.tilePhoto || catObj.tile || catObj.img)) || D.PHOTOS.hero;
  const subTile = (subName, catObj, activeSub, evtSlug) => {
    const qs = evtSlug ? `evt=${encodeURIComponent(evtSlug)}&sub=${encodeURIComponent(subName)}` : `sub=${encodeURIComponent(subName)}`;
    return `<a class="sub-tile${activeSub === subName ? ' on' : ''}" href="#/category/${catObj.id}?${qs}" data-act="open-sub" data-cat="${catObj.id}" data-sub="${esc(subName)}"${evtSlug ? ` data-evt="${esc(evtSlug)}"` : ''} ${bg(subPhoto(subName, catObj), 600)}><span class="sub-nm">${esc(subName)}</span><span class="sub-go" aria-hidden="true">${ic('arrowRight')}</span></a>`;
  };
  function planTile(c) {
    const evt = resolveEvent((PL && PL.type) || S.cart.event.type);
    const list = partnersForEvent(c.id, evt);
    const cheap = list.length ? list.reduce((a, v) => fromPrice(v) < fromPrice(a) ? v : a, list[0]) : D.PARTNERS.find(v => v.cat === c.id);
    const cartMatch = S.cart.items.find(it => { const vp = partner(it.partnerId); return vp && vp.cat === c.id; });
    const pickedId = (cartMatch && cartMatch.partnerId) || PL.picks[c.id];
    const pickedV = pickedId ? partner(pickedId) : null;
    const on = PL.cats.includes(c.id) || !!cartMatch;
    const pickedPkg = pickedV ? pkgOf(pickedV, (cartMatch && cartMatch.pkg) || (PL.pkgs && PL.pkgs[c.id]) || getPartnerSelection(pickedV)) : null;
    return `<div class="plan-tile ${on ? 'on' : ''}">
      <button type="button" class="plan-cat plan-cat-photo ${on ? 'on' : ''}" data-act="plan-cat" data-cat="${c.id}" aria-pressed="${on}" ${bg(c.tile || c.img, 800)}>
        <span class="pc-top" style="justify-content:flex-end">${planMark(on)}</span>
        <span class="pc-nm"><b>${esc(c.name)}</b><span class="pc-sub">${esc(c.sub || c.subs.slice(0, 2).join(', '))}</span><small>${pickedV ? `Selected: ${esc(pickedV.name)}${pickedPkg ? ` (${esc(pickedPkg.name)})` : ''}` : `${list.length} partners · from ${inr(fromPrice(cheap))}${cheap.perPlate ? ' / plate' : ''}`}</small></span>
      </button>
      ${on ? `<button type="button" class="plan-uncheck" data-act="plan-uncheck" data-cat="${c.id}" aria-label="Uncheck ${esc(c.name)}">${ic('x')} Uncheck</button>` : ''}
    </div>`;
  }
  const planOthersTileText = () => {
    const olist = planOthersList();
    const preview = olist.slice(0, 2).map(x => x.short).join(', ');
    return `<b>Others</b><span class="pc-sub">${esc(preview)}${olist.length > 2 ? ' &amp; More' : ''}</span><small>${olist.length} more service${olist.length === 1 ? '' : 's'}${planOthersSel() ? ` · ${planOthersSel()} selected` : ''}</small>`;
  };
  const planOthersTile = () => {
    const olist = planOthersList();
    const photoId = (olist[0] && (olist[0].tile || olist[0].img)) || D.PHOTOS.events.Wedding;
    return `<div class="plan-tile plan-tile-static"><button type="button" class="plan-cat plan-cat-photo plan-others-card" data-act="plan-tab" data-v="others" ${bg(photoId, 800)}><span class="pc-top"><span class="cat-badge">${ic('dots')}</span><i class="ck go">${ic('chevronRight')}</i></span><span class="pc-nm">${planOthersTileText()}</span></button></div>`;
  };
  const planTabs = () => `<button role="tab" aria-selected="${PL.view === 'main'}" class="${PL.view === 'main' ? 'on' : ''}" data-act="plan-tab" data-v="main">Main services</button><button role="tab" aria-selected="${PL.view === 'others'}" class="${PL.view === 'others' ? 'on' : ''}" data-act="plan-tab" data-v="others">Others <i>${planOthersList().length}</i>${planOthersSel() ? `<b>${planOthersSel()}</b>` : ''}</button>`;
  const planCount = () => `${ic('sparkles')}<b>${cartCount()}</b> in cart · <b>${PL.cats.length}</b> service${PL.cats.length === 1 ? '' : 's'} selected`;
  function planCartSummaryBar() {
    const lines = cartLines();
    if (!lines.length) return `<p class="plan-hint">${ic('info')}<span>Tap any category above to view partners, pick Silver / Gold / Platinum, and add directly to your cart.</span></p>`;
    const t = cartTotals();
    return `<div class="plan-cart-bar">
      <div class="pcb-head"><b>${ic('cart')} Ready in your Cart (${lines.length})</b><span>Estimated total incl. GST &amp; fee: <b>${inr(t.total)}</b></span></div>
      <div class="pcb-chips">${lines.map(l => `<div class="pcb-chip">
        <span><b>${esc(catOf(l.v.cat).short)}</b> · ${esc(l.v.name)} <span class="tier-pill tier-${esc(l.p.id)}">${esc(l.p.name)}</span> · ${inr(l.price)}</span>
        <button type="button" class="pcb-rem" data-act="plan-uncheck" data-cat="${l.v.cat}" aria-label="Uncheck ${esc(catOf(l.v.cat).name)}">${ic('x')} Uncheck</button>
      </div>`).join('')}</div>
    </div>`;
  }
  function openPlan(step) {
    const d = planDraft();
    const s = Math.max(1, Math.min(2, +step || 1));
    const still = !!$('#modal-root .modal');
    const keepScroll = still && PL.step === s ? $('#modal-root .modal').scrollTop : 0;
    d.step = s;
    const evt = resolveEvent(d.type);
    const head = `<ol class="plan-steps">${PLAN_STEPS.map(([t, sub], i) => {
      const stepNum = i + 1;
      if (stepNum === 3) return `<li><button type="button" data-act="plan-go-cart"><span class="n">3</span><span><b>${t}</b><small>${sub}</small></span></button></li>`;
      return `<li class="${stepNum === s ? 'cur' : stepNum < s ? 'done' : ''}"><button type="button" data-act="plan" data-step="${stepNum}"><span class="n">${stepNum < s ? ic('check') : stepNum}</span><span><b>${t}</b><small>${sub}</small></span></button></li>`;
    }).join('')}</ol>`;
    let body = '';
    if (s === 1) {
      body = `<h4 class="plan-h">What are you planning? <small style="font-weight:500;color:var(--muted);font-size:12.5px">(${EVENTS.length} event types)</small></h4>
        <div class="event-types event-types-10">${EVENTS.map(e => `<button type="button" class="event-type ${evt.slug === e.slug ? 'on' : ''}" data-act="plan-type" data-type="${esc(e.label)}" ${bg(e.tilePhoto, 500, evtThemeStyle(e))}><span>${esc(e.label)}</span></button>`).join('')}</div>
        <div class="form-grid" style="margin-top:6px">
          <label class="field">Event date<input id="pl-date" type="date" min="${isoPlus(1)}" value="${esc(d.date)}"></label>
          ${guestField(d.type, d.guests, d.gc, 'id="pl-gsel"', 'id="pl-guests" data-change="pl-guests"', false)}
          <label class="field">Location<select id="pl-loc" data-change="pl-loc">${D.LOCALITIES.map(l => `<option value="${l}" ${d.locality === l ? 'selected' : ''}>${l === 'Delhi' ? 'New Delhi' : l}</option>`).join('')}</select></label>
          <label class="field">Budget (₹)<input id="pl-budget" type="number" min="0" step="5000" data-change="pl-budget" value="${d.budget}"></label>
        </div>`;
    } else {
      const mainIds = planMainIds(evt.label);
      const othersList = planOthersList();
      if (d.view === 'others' && !othersList.length) d.view = 'main';
      body = `<div class="plan-step2-top" style="${evtThemeStyle(evt)}">
          <button type="button" class="btn btn-ghost btn-sm" data-act="plan" data-step="1">${ic('chevronLeft')} Back</button>
          <h4 class="plan-h" style="margin:0">Which services do you need for your ${esc(evt.label.toLowerCase())}?</h4>
        </div>
        <p class="note" style="margin:0">${ic('info')}<span>Showing ${esc(evt.label)}-specific services near ${esc(d.locality === 'Delhi' ? 'New Delhi' : d.locality)}. Tap any category to browse partners and add directly to cart.</span></p>
        <div class="plan-tabs" id="plan-tabs" role="tablist">${planTabs()}</div>
        ${d.view === 'main'
          ? `<div class="plan-cats plan-cats-main">${mainIds.map(id => catForEvent(id, evt)).filter(Boolean).map(planTile).join('')}${othersList.length ? planOthersTile() : ''}</div>`
          : `<div class="plan-cats plan-cats-oth">${othersList.map(planTile).join('')}</div>`}
        ${d.cats.includes('venues') && evt.slug === 'wedding' ? `<p class="note">${ic('utensils')}<span>Venue prices are <b>per plate and include food</b>. Add Food &amp; Catering only for an outside caterer or extra live counters.</span></p>` : ''}
        <p class="plan-count" id="plan-count">${planCount()}</p>
        ${planCartSummaryBar()}`;
    }
    const cLen = cartCount();
    const foot = `<div class="plan-f">
      ${s > 1 ? `<button type="button" class="btn btn-ghost" data-act="plan" data-step="${s - 1}">${ic('chevronLeft')} Back</button>` : '<span></span>'}
      ${s === 1
        ? `<button type="button" class="btn btn-primary" data-act="plan" data-step="2">Next: Select Services ${ic('arrowRight')}</button>`
        : `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
            <button type="button" class="btn btn-ghost" data-act="plan-go-cart" ${cLen || d.cats.length ? '' : 'disabled'}>Go to Cart${cLen ? ` (${cLen})` : ''} ${ic('cart')}</button>
            <button type="button" class="btn btn-gold" data-act="plan-send-concierge" ${cLen || d.cats.length ? '' : 'disabled'}>Send to Concierge ${ic('arrowRight')}</button>
          </div>`}
    </div>`;
    openModal(`Start Planning · ${evt.label}`, head + body + foot, { wide: true, still });
    if (keepScroll) $('#modal-root .modal').scrollTop = keepScroll;
  }
  function planToCart() {
    if (!PL) return S.cart.items.length;
    if (PL.query != null) S.cart.query = PL.query;
    S.cart.event = { ...S.cart.event, type: PL.type, date: PL.date, guests: PL.guests, gc: PL.gc, locality: PL.locality, budget: PL.budget, name: S.cart.event.name || '' };
    planLines().forEach(l => {
      const ex = inCart(l.v.id);
      const pkgId = planPkg(l.v).id;
      if (ex) {
        ex.pkg = pkgId;
        ex.diet = PL.diet;
      } else {
        S.cart.items.push({ partnerId: l.v.id, pkg: pkgId, diet: PL.diet });
      }
    });
    const n = S.cart.items.length;
    PL = null; save();
    return n;
  }

  /* ---------- Partner & Package Quick-View (Screen 3: opens immediately on category click) ---------- */
  const layerRoot = () => { let r = $('#layer-root'); if (!r) { r = document.createElement('div'); r.id = 'layer-root'; document.body.appendChild(r); } return r; };
  const closeLayer = () => { const r = $('#layer-root'); if (r) r.innerHTML = ''; LV = null; };
  function renderLayer(animate) {
    const pl = planDraft();
    const evt = resolveEvent(pl.type);
    const isBiz = typeof route === 'function' && ['business', 'business-dashboard', 'partner-dashboard', 'concierge'].includes(route().parts[0]);
    const c = catForEvent(LV.cat, evt);
    const list = partnersForEvent(LV.cat, evt).sort((a, b) => b.rating - a.rating);
    const v = partner(LV.vid) || list[0], a = (v.artists && v.artists[LV.artist]) || (v.artists && v.artists[0]) || { name: v.name, role: 'Lead', years: 5, rating: v.rating, photo: v.photos[0], works: [] }, diet = pl.diet || S.cart.diet || 'veg';
    const tier = LV.tier || getPartnerSelection(v);
    const pk = v.packages.find(p => p.id === tier) || v.packages[0];
    const rate = x => x.perPlate ? `${inr(fromPrice(x))} <small>/ plate</small>` : inr(fromPrice(x));
    const allowedCats = planAllowedIds(evt.label);
    const tabIds = allowedCats.includes(LV.cat) ? allowedCats : [LV.cat, ...allowedCats];
    const tabs = `<div class="lv-tabs">${tabIds.map(id => { const tc = catForEvent(id, evt); return `<button class="${id === LV.cat ? 'on' : ''}" data-act="lv-cat" data-cat="${id}"><span class="lv-tab-ph" ${bg(tc.tile || tc.img, 160)}></span>${ic(tc.icon)}${esc(tc.short)}</button>`; }).join('')}</div>`;
    const curTotal = offerPrice(v, pk, diet, pl.guests || S.cart.event.guests);
    const curInCart = inCart(v.id);
    const cCount = cartCount();
    layerRoot().innerHTML = `<div class="modal-bg layer-bg${animate ? '' : ' still'}" data-act="layer-bg" style="${evtThemeStyle(evt)}"><div class="modal layer${isBiz ? '' : ' hero-modal'}" ${isBiz ? '' : bg(evt.heroPhoto || D.PHOTOS.hero, 1600)} role="dialog" aria-modal="true" aria-label="${esc(c.name)} partners">
      <div class="modal-h">
        <button type="button" class="btn btn-ghost btn-sm lv-back-btn" data-act="close-layer" aria-label="Back to services">${ic('chevronLeft')} Back</button>
        <h3>${ic(c.icon)} ${esc(c.name)} <span class="tag tag-gold" style="margin-left:6px;background:var(--evt-badge);color:var(--evt-badge-fg)">${esc(evt.shortLabel)}</span></h3>
        <a href="#/category/${c.id}?evt=${encodeURIComponent(evt.slug)}" class="link-btn lv-cat-link" style="margin-left:auto;margin-right:12px;font-size:13px;color:var(--primary);font-weight:600">View full catalog ${ic('arrowRight')}</a>
        <button class="x-btn" data-act="close-layer" aria-label="Close">${ic('x')}</button>
      </div>
      <div class="modal-b lv-b">
        ${tabs}
        <div class="lv-subs sub-tiles">${c.subs.map(s => subTile(s, c, '', evt.slug)).join('')}</div>
        <div class="lv-grid">
          <div class="lv-list" role="list">${list.map(x => {
            const xInCart = inCart(x.id);
            const xTier = xInCart ? xInCart.pkg : (x.id === LV.vid ? tier : getPartnerSelection(x));
            const xPk = x.packages.find(p => p.id === xTier) || x.packages[0];
            const xTot = offerPrice(x, xPk, diet, pl.guests || S.cart.event.guests);
            return `<div class="lv-card-wrap ${x.id === LV.vid ? 'on' : ''}">
              <button type="button" class="lv-card ${x.id === LV.vid ? 'on' : ''}" data-act="lv-partner" data-vid="${x.id}" aria-pressed="${x.id === LV.vid}">
                <span class="ph" ${bg(x.photos[0], 300)}></span>
                <span class="lv-t"><b>${esc(x.name)}</b><small>${esc(x.area)}, ${esc(x.locality)}</small><span class="lv-m"><span class="stars">${ic('star')}${x.rating}</span><span class="lv-rate">${rate(x)}</span>${x.offer ? `<span class="tag tag-gold">${x.offer}% off</span>` : ''}</span></span>
                ${xInCart ? `<i class="ck on">${ic('check')}</i>` : ''}
              </button>
              <div class="lv-card-act">
                <button type="button" class="btn btn-sm ${xInCart ? 'btn-ghost' : 'btn-gold'} lv-mini-cart" data-act="lv-add-partner" data-vid="${x.id}">
                  ${ic(xInCart ? 'check' : 'cart')} ${xInCart ? `In Cart (${esc(xPk.name)})` : `Add ${esc(xPk.name)} · ${inr(xTot)}`}
                </button>
                ${xInCart ? `<button type="button" class="btn btn-sm btn-ghost text-danger lv-mini-rem" data-act="lv-remove-cart" data-vid="${x.id}" aria-label="Remove ${esc(x.name)} from cart">${ic('x')} Remove</button>` : ''}
              </div>
            </div>`;
          }).join('')}</div>
          <div class="lv-detail" id="lv-detail">
            <div class="lv-dh"><h4>${esc(v.name)}</h4><div class="lv-dm"><span class="tag tag-green">${ic('shield')}VivahKart Verified</span><span class="stars">${ic('star')}${v.rating} <small>(${v.reviews} reviews)</small></span><span>${ic('pin')} ${esc(v.area)}, ${esc(v.locality)}</span></div></div>
            ${v.menu
              ? `${tierPick(v, tier, diet, 'lv-tier')}<h5 class="lv-h">${ic('utensils')}What is in the ${esc(pk.name)} package ${v.menuNV ? `<span class="diet-switch mini">${['veg', 'nonveg'].map(x => `<button class="${diet === x ? 'on' : ''}" data-act="lv-diet" data-diet="${x}">${dietDot(x)}${dietLabel(x)}</button>`).join('')}</span>` : `<span class="diet-switch mini"><span class="tag tag-grey">${dietDot('veg')}Pure veg</span></span>`}</h5>${menuHtml(v, tier, diet)}`
              : `<div class="lv-pk tiers" role="radiogroup" aria-label="Package options">${v.packages.map(p => `<button type="button" class="lv-tier-btn ${p.id === tier ? 'on' : ''}" data-act="lv-tier" data-t="${p.id}" role="radio" aria-checked="${p.id === tier}"><div style="display:flex;justify-content:space-between;align-items:center;width:100%"><b style="font-size:15px">${esc(p.name)}</b><span style="font-size:15px;font-weight:700">${v.perPlate ? `${inr(unitPrice(v, p, diet))} <small style="font-size:11px">/ plate</small>` : inr(unitPrice(v, p))}</span></div><ul class="lv-inc" style="margin:4px 0 0;padding-left:14px;font-size:12.5px">${p.includes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></button>`).join('')}</div>`}
            ${v.cap ? `<p class="note">${ic('users2')}<span>${esc(v.kind)} · ${capLabel(v)} · hall and food included</span></p>` : ''}
            ${v.cat === 'venues' ? `<h5 class="lv-h">${ic('home')}Rooms &amp; stay</h5>${roomsHtml(v)}` : ''}
            <h5 class="lv-h">${ic('users2')}Artists &amp; team</h5>
            <div class="lv-artists">${v.artists.map((x, i) => `<button class="lv-ar ${i === LV.artist ? 'on' : ''}" data-act="lv-artist" data-i="${i}"><span class="av" ${bg(x.photo, 160)}></span><b>${esc(x.name)}</b><small>${esc(x.role)}</small></button>`).join('')}</div>
            <div class="lv-art"><div class="lv-ah"><b>${esc(a.name)}</b><span>${esc(a.role)} · ${Math.max(2, Number(a.years) || 4)} yrs · <span class="stars">${ic('star')}${a.rating}</span></span></div>
              <div class="lv-works">${a.works.map(w => `<figure><span ${bg(w.img, 500)} role="img" aria-label="${esc(w.caption)}"></span><figcaption>${esc(w.caption)}</figcaption></figure>`).join('')}</div></div>
            <h5 class="lv-h">${ic('calendarCheck')}Past work <small>Illustrative examples for this concept demo</small></h5>${historyHtml(v)}
            <div class="lv-act">
              <button type="button" class="btn btn-ghost" data-act="close-layer">${ic('chevronLeft')} Back</button>
              <button type="button" class="btn btn-gold" data-act="lv-add-cart">${ic(curInCart && curInCart.pkg === pk.id ? 'check' : 'cart')} ${curInCart ? `Update ${esc(pk.name)} in Cart · ${inr(curTotal)}` : `Add to Cart (${esc(pk.name)}) · ${inr(curTotal)}`}</button>
              ${curInCart ? `<button type="button" class="btn btn-ghost text-danger" data-act="lv-remove-cart" data-vid="${v.id}">${ic('x')} Remove</button>` : ''}
              ${cCount ? `<button type="button" class="btn btn-primary" data-act="plan-go-cart">Go to Cart (${cCount}) ${ic('arrowRight')}</button>` : ''}
            </div>
          </div></div></div></div></div>`;
  }
  function renderLayerKeep(toDetail) {
    const m = $('#layer-root .modal'), st = m ? m.scrollTop : 0;
    renderLayer(false);
    const nm = $('#layer-root .modal');
    if (toDetail && window.innerWidth <= 860) nm.scrollTop = $('#lv-detail').offsetTop - 70; else nm.scrollTop = st;
  }
  function openLayer(cat, vid) {
    const pl = planDraft();
    const targetVid = vid || (pl.picks && pl.picks[cat]) || planOptions(cat)[0].id;
    const targetV = partner(targetVid);
    const existingTier = (pl.pkgs && pl.pkgs[cat]) || (targetV ? getPartnerSelection(targetV) : 'silver');
    LV = { cat, vid: targetVid, artist: 0, tier: existingTier };
    renderLayer(true);
  }

  /* ---------- Chat assistant (demo, rule-based: no AI service is connected) ---------- */
  const CHAT_KB = [
    [/book|how.*work|process|start/, 'Add partners to one event cart (or use Start Planning), add any questions, and send your requests. Each partner confirms your date and replies to your questions. Once you confirm their replies, you pay a 25% advance, and every service is booked separately.'],
    [/fee|commission|platform/, 'The VivahKart platform fee is 0.5% of your total cart value plus 18% GST. It is charged once, with your first payment, and is not refundable.'],
    [/pay|upi|card|emi|net ?bank|neft|rtgs|cash/, 'You can pay by UPI (up to ₹1,00,000 per payment; larger amounts are split), net banking or card (up to ₹5,00,000), card EMI, or bank transfer (NEFT or RTGS) for big amounts. Cash is for small balances paid to the partner.'],
    [/cancel|refund/, 'You can cancel one service without cancelling the others. Refunds follow each partner\'s policy and return to your original payment method in 5 to 7 working days. Track them under My Bookings, Refund tracker.'],
    [/resched|new date|change.*date/, 'Open My Bookings, then Reschedule. Each partner accepts the new date separately, and your current date stays until they all do.'],
    [/care|medical|emergency|doctor|ambulance/, 'VivahKart Care gives you free priority medical help on your wedding day for every booking: an on-call doctor and ambulance coordination to your venue.'],
    [/plate|veg|menu|food|cater|standard|premium/, 'Venues and caterers are priced per plate, with separate veg and non-veg rates. Packages come as Standard, Premium and Premium Plus. Open a partner to see every food type in each package.'],
    [/room|stay|hotel|accommodat/, 'Venue pages list their rooms, room types, rate per night and check-in and check-out times. Add your room needs in the questions box before you send your request.'],
    [/pandit|kundli|astro|muhurat|mandir|temple|arya/, 'Find Pandit Ji, Kundli matching, astrology and muhurat under Pandit Ji & Spiritual. The Mandir page lists real Arya Samaj Mandirs with their sources. They are public information and cannot be booked here yet.'],
    [/kitty|sakhi|sangeet/, 'Sakhi Milan & Sangeet packages are sized for a stated number of guests (up to 15, 25 or 40) and include the bridal lounge, festive snacks, traditional dholak & games, and floral decor.'],
    [/haldi|mehendi|mehndi|henna/, 'Mehendi offers dedicated Bridal & Guest Henna Artists, and Haldi covers Haldi Decor, Floral Jewelry & Ceremony Setup. Open either category to compare VivahKart Verified partners and Silver, Gold or Platinum packages.'],
    [/verified/, 'VivahKart Verified marks partners we check before they appear on VivahKart (demo wording for this concept).'],
    [/human|agent|support|complain|dispute|help|talk/, 'Of course. You can raise a ticket under My Bookings, Support, or use Help, Contact us, and our team will get back to you.']
  ];
  const CHAT_CHIPS = ['How booking works', 'Platform fee', 'Payment options', 'Cancel one service', 'VivahKart Care', 'Menus and per plate', 'Talk to support'];
  let CHAT = null;
  const chatReply = t => { const hit = CHAT_KB.find(([re]) => re.test(t.toLowerCase())); return hit ? hit[1] : 'I am a demo assistant, so I may not know that one yet. I can help with booking, fees, payments, cancellations, menus, rooms and VivahKart Care, or you can raise a ticket for the team.'; };
  function chatRender() {
    const root = $('#chat-root'), fab = $('#chat-fab');
    if (!CHAT || !CHAT.open) { root.innerHTML = ''; fab.hidden = false; return; }
    fab.hidden = true;
    const last = CHAT.msgs[CHAT.msgs.length - 1];
    root.innerHTML = `<div class="chat" role="dialog" aria-label="VivahKart Assistant">
      <div class="chat-h"><span class="chat-av">${ic('message')}</span><div><b>VivahKart Assistant</b><small>Demo assistant · replies instantly</small></div><button class="x-btn" data-act="chat-close" aria-label="Close chat">${ic('x')}</button></div>
      <div class="chat-b" id="chat-b">${CHAT.msgs.map(m => `<div class="cm ${m.f}">${esc(m.t)}</div>`).join('')}</div>
      <div class="chat-chips">${CHAT_CHIPS.map(c => `<button class="chip" data-act="chat-q" data-q="${esc(c)}">${esc(c)}</button>`).join('')}${last && last.f === 'bot' && /ticket/.test(last.t) ? `<a class="chip on" href="#/bookings/_/support">Go to Support</a>` : ''}</div>
      <form class="chat-f" data-form="chat"><input name="m" placeholder="Ask about booking, fees, payments…" autocomplete="off" aria-label="Your message"><button class="btn btn-primary btn-sm" type="submit">Send</button></form></div>`;
    const b = $('#chat-b'); b.scrollTop = b.scrollHeight;
  }
  function chatOpen() {
    if (!CHAT) CHAT = { open: true, msgs: [{ f: 'bot', t: 'Namaste! I am the VivahKart assistant. Ask me about booking, fees, payments, menus, rooms or cancellations, or pick a topic below.' }] };
    CHAT.open = true; chatRender(); const i = $('#chat-root input'); if (i) i.focus();
  }
  function chatSend(t) {
    if (!t.trim()) return;
    CHAT.msgs.push({ f: 'me', t: t.trim() }); chatRender();
    setTimeout(() => { CHAT.msgs.push({ f: 'bot', t: chatReply(t) }); chatRender(); const i = $('#chat-root input'); if (i) i.focus(); }, 350);
  }

  /* ---------- UI primitives ---------- */
  function toast(msg, icon = 'check') {
    const t = document.createElement('div');
    t.className = 'toast'; t.innerHTML = ic(icon) + '<span>' + esc(msg) + '</span>';
    $('#toast-root').appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  function openModal(title, body, opts = {}) {
    const isBiz = typeof route === 'function' && ['business', 'business-dashboard', 'partner-dashboard', 'concierge'].includes(route().parts[0]);
    $('#modal-root').innerHTML = `<div class="modal-bg${opts.still ? ' still' : ''}" data-act="modal-bg"><div class="modal${opts.wide ? ' modal-wide' : ''}${isBiz ? '' : ' hero-modal'}" ${isBiz ? '' : bg(D.PHOTOS.hero, 1600)} role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-h"><h3>${esc(title)}</h3>${opts.noClose ? '' : `<button class="x-btn" data-act="close-modal" aria-label="Close">${ic('x')}</button>`}</div>
      <div class="modal-b">${body}</div></div></div>`;
    const f = $('#modal-root input, #modal-root select, #modal-root button.btn');
    if (f && !opts.still) f.focus();
  }
  const closeModal = () => { $('#modal-root').innerHTML = ''; closeLayer(); };

  /* ---------- Photo gallery lightbox ---------- */
  let LB = null;
  function renderLightbox() {
    if (!LB) return;
    const v = partner(LB.vid);
    if (!v) return;
    const total = v.photos.length;
    const p = v.photos[LB.idx];
    const body = `<div class="lightbox-wrap">
      <div class="lb-photo" ${bg(p, 1200)} role="img" aria-label="${esc(v.name)} photo ${LB.idx + 1}"></div>
      <div class="lb-bar">
        <span>Photo ${LB.idx + 1} of ${total} · ${esc(v.name)}</span>
        <div style="display:flex;gap:8px">
          <button class="btn btn-ghost btn-sm" data-act="lb-nav" data-dir="-1" ${total <= 1 ? 'disabled' : ''} aria-label="Previous photo">${ic('chevronLeft')} Prev</button>
          <button class="btn btn-ghost btn-sm" data-act="lb-nav" data-dir="1" ${total <= 1 ? 'disabled' : ''} aria-label="Next photo">Next ${ic('chevronRight')}</button>
        </div>
      </div>
    </div>`;
    openModal(`${v.name} Portfolio`, body, { wide: true });
  }
  function openLightbox(vid, idx) {
    LB = { vid, idx: Math.max(0, +idx || 0) };
    renderLightbox();
  }

  /* ---------- routing ---------- */
  // Routes are plain hash names ("#cart", "#partner--royal-banquet") so links survive the artifact viewer.
  // Templates still write "#/a/b?x=1"; go() converts it and keeps the query in memory.
  let curQ = new URLSearchParams(), nextQ = null;
  function toHash(h) {
    const [p, qs] = h.replace(/^#\/?/, '').split('?');
    return ['#' + (p.split('/').filter(Boolean).join('--') || 'home'), new URLSearchParams(qs || '')];
  }
  function route() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [pathOnly, qs] = raw.split('?');
    if (qs && !curQ.toString()) curQ = new URLSearchParams(qs);
    const normalized = (pathOnly || '').replace(/\//g, '--');
    const parts = (normalized === 'home' || !normalized) ? [] : normalized.split('--').filter(Boolean);
    return { parts, q: curQ, path: raw };
  }
  const go = h => {
    const sb = $('#biz-sidebar'), bd = $('#biz-sidebar-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('open');
    closeLayer();
    const [hash, q] = toHash(h);
    curQ = q;
    if (location.hash === hash) { render(); } else { nextQ = q; location.hash = hash; }
  };

  /* ---------- header / footer / tabbar ---------- */
  function header() {
    const r = route(); const p0 = r.parts[0] || '';
    const isBiz = (p0 === 'business' || p0 === 'business-dashboard' || p0 === 'partner-dashboard') && !!(S.business && S.business.auth);
    const hdrEl = $('#site-header'), ftrEl = $('#site-footer'), tabEl = $('#tabbar'), dockEl = $('#dock-root'), fabEl = $('#chat-fab');
    if (isBiz) {
      if (hdrEl && hdrEl.style) hdrEl.style.display = 'none';
      if (ftrEl && ftrEl.style) ftrEl.style.display = 'none';
      if (tabEl && tabEl.style) tabEl.style.display = 'none';
      if (dockEl && dockEl.style) dockEl.style.display = 'none';
      if (fabEl && fabEl.style) fabEl.style.display = 'none';
      return;
    } else {
      if (hdrEl && hdrEl.style) hdrEl.style.display = '';
      if (ftrEl && ftrEl.style) ftrEl.style.display = '';
      if (tabEl && tabEl.style) tabEl.style.display = '';
      if (dockEl && dockEl.style) dockEl.style.display = '';
      if (fabEl && fabEl.style) fabEl.style.display = '';
    }
    const wish = (S.cart && S.cart.saved) ? S.cart.saved.length : 0;
    const who = S.user ? esc(S.user.name.split(' ')[0]) : (S.business && S.business.auth) ? esc(S.business.auth.name.split(' ')[0]) : S.partner ? esc(partner(S.partner.id).name.split(' ')[0]) : 'Login / Sign Up';
    const navA = (h, l, on) => `<a href="${h}" class="${on ? 'on' : ''}">${l}</a>`;
    $('#site-header').className = p0 === '' ? 'over' : '';
    $('#site-header').innerHTML = `<div class="wrap hdr">
      <a href="#/" class="brand" aria-label="VivahKart home">${logo(true)}<small>${esc(B.tagline)}</small></a>
      <label class="loc">${ic('pin')}<span class="sr-only">Location</span>
        <select data-change="locality" aria-label="Location">
          ${D.LOCALITIES.map(l => `<option ${S.locality === l ? 'selected' : ''}>${l === 'Delhi' ? 'New Delhi' : l}</option>`).join('')}
          <option disabled>Mumbai · coming soon</option><option disabled>Jaipur · coming soon</option>
        </select></label>
      <nav class="nav" aria-label="Main">
        ${navA('#/', 'Home', p0 === '')}
        <div class="dd"><button class="${['category', 'categories'].includes(p0) ? 'on' : ''}" data-act="dd" aria-haspopup="true">Categories ${ic('chevronDown')}</button>
          <div class="dd-menu" hidden>${D.CATEGORIES.map(c => `<a href="#/category/${c.id}">${ic(c.icon)}${esc(c.name)}</a>`).join('')}<a href="#/categories" class="dd-all">View all categories ${ic('arrowRight')}</a></div></div>
        ${navA('#/partners', 'Our Partners', p0 === 'partners' || p0 === 'partner')}
        ${navA('#/offers', 'Offers', p0 === 'offers')}
        <a href="#/about" class="about-pill ${p0 === 'about' ? 'on' : ''}">About Us</a>
        <div class="dd"><button data-act="dd" aria-haspopup="true">Help ${ic('chevronDown')}</button>
          <div class="dd-menu dd-right" hidden>
            <button data-act="chat">${ic('message')}Chat with us</button><button data-act="journey">${ic('list')}How it works</button>
            <button data-act="policy">${ic('undo')}Cancellation &amp; refunds</button>
            <a href="#/bookings/_/support">${ic('message')}Raise a complaint</a>
            <button data-act="contact">${ic('phone')}Contact us</button>
          </div></div>
      </nav>
      <div class="hicons">
        <button type="button" class="btn btn-ghost btn-sm demo-pill-btn" data-act="dock-toggle" style="border-radius:999px;border:1px solid var(--gold);color:var(--gold);padding:4px 10px;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:4px">${ic('message')}Demo Mode</button>
        <button class="hic" data-act="search-modal" aria-label="Search">${ic('search')}</button>
        <a class="hic" href="#/wishlist" aria-label="Wishlist, ${wish} items">${ic('heart')}${wish ? `<span class="badge-count">${wish}</span>` : ''}</a>
        <a class="hic hic-cart" href="#/cart" aria-label="Cart, ${cartCount()} items">${ic('cart')}${cartCount() ? `<span class="badge-count">${cartCount()}</span>` : ''}</a>
        <button class="login-btn" data-act="account"><span class="av">${ic('user')}</span><span class="lbl">${who}</span></button>
        <button class="hic hic-account" data-act="account" aria-label="Account">${ic('user')}</button>
        <button class="hic burger" data-act="menu" aria-label="Menu">${ic('menu')}</button>
      </div></div>`;
    $('#tabbar').innerHTML = [['#/', 'home', 'Home', p0 === ''], ['#/cart', 'cart', 'Cart', p0 === 'cart'], ['#/bookings', 'calendarCheck', 'Bookings', p0 === 'bookings' || p0 === 'checkout'], ['', 'user', S.user || S.partner || (S.business && S.business.auth) ? 'Profile' : 'Login', false]]
      .map(([h, i, l, on]) => h ? `<a href="${h}" class="${on ? 'on' : ''}">${ic(i)}${l}${i === 'cart' && cartCount() ? `<span class="badge-count">${cartCount()}</span>` : ''}</a>` : `<button type="button" class="tabbar-btn" data-act="account">${ic(i)}${l}</button>`).join('');
  }
  function footer() {
    $('#site-footer').innerHTML = `<div class="wrap foot">
      <div>${logo(true)}<p style="margin:10px 0 0;font-size:13.5px">${esc(B.tagline)}</p><div class="script">One Platform. Every Event. One Cart.</div></div>
      <div><h4>Explore</h4>${D.CATEGORIES.slice(0, 5).map(c => `<a href="#/category/${c.id}">${esc(c.name)}</a>`).join('')}<a href="#/categories">All categories</a></div>
      <div><h4>Your event</h4><a href="#/cart">My Cart</a><a href="#/wishlist">Wishlist</a><a href="#/bookings">My Bookings</a><a href="#/bookings/_/refunds">Refund tracker</a><a href="#/bookings/_/support">Help &amp; support</a></div>
      <div><h4>VivahKart</h4><a href="#/about">About Us</a><a href="#/partners">Our Partners</a><a href="#/offers">Offers</a><a href="#/concierge">Concierge Console</a><a href="#/business-login" data-act="business-login">Business Login</a><button data-act="reset">Reset demo data</button></div>
    </div><div class="foot-bottom">© 2026 VivahKart · Concept demo with illustrative partners, prices and payments · Photos from Unsplash</div>`;
  }

  /* ---------- phone mockups ---------- */
  const scrTabs = on => `<div class="scr-tabs">${[['home', 'Home'], ['cart', 'Cart'], ['calendarCheck', 'Bookings'], ['user', 'Profile']].map(([i, l], k) => `<div class="${k === on ? 'on' : ''}">${ic(i)}${l}</div>`).join('')}</div>`;
  const phoneHome = () => `<div class="screen"><div class="scr-body">
      <div class="scr-top">${logo()}<div class="scr-loc">${ic('pin')} New Delhi</div></div>
      <div class="scr-search">${ic('search')} Search venues, decorators…</div>
      <div class="scr-banner" ${bg(D.PHOTOS.hero, 500)}><span>Dream Wedding<br>Made Easy</span><span class="mini-btn">Book Now →</span></div>
      <div class="scr-h">What are you planning?</div>
      <div class="scr-events">${['Wedding', 'Haldi & Mehendi', 'Sangeet'].map(e => `<div><span ${bg(D.PHOTOS.events[e], 200)}></span>${e}</div>`).join('')}</div>
      <div class="scr-h">Popular Categories</div>
      <div class="scr-cats">${D.CATEGORIES.slice(0, 4).map(c => `<div>${ic(c.icon)}${esc(c.short.split(' ')[0])}</div>`).join('')}</div>
    </div>${scrTabs(0)}</div>`;
  const phoneCart = () => `<div class="screen"><div class="scr-body">
      <div class="scr-h" style="font-size:12px">← My Wedding Cart <span style="color:var(--muted);font-weight:400">· 6 items</span></div>
      ${[['Marriage Hall', 150000, 1], ['Decoration', 65000, 1], ['Photography', 45000, 1], ['Catering (300 Guests)', 120000, 1], ['DJ & Sound', 18000, 0], ['Bridal Makeup', 15000, 0]].map(([n, p, ok]) => `<div class="scr-cart-row"><span class="ck ${ok ? '' : 'off'}">${ok ? ic('check') : ''}</span><div><b>${n}</b>${inr(p)}</div></div>`).join('')}
      <div class="scr-total"><span>Estimated Total</span><span>${inr(413000)}</span></div>
      <div class="scr-pay">Send Requests</div>
    </div>${scrTabs(1)}</div>`;
  const phoneDone = () => `<div class="screen"><div class="scr-body"><div class="scr-done">
      <div class="big-ck">${ic('check')}</div><h4>Booking Confirmed!</h4><div style="color:var(--muted)">Your event is all set</div>
      <div class="chip" style="font-size:10px;padding:4px 10px">View Details</div>
      <div style="font-size:34px;margin-top:6px" aria-hidden="true">🥂</div>
    </div></div>${scrTabs(2)}</div>`;

  /* ---------- partner card ---------- */
  const heartBtn = vid => `<button class="heart ${isWished(vid) ? 'on' : ''}" data-act="wish" data-vid="${vid}" aria-label="${isWished(vid) ? 'Remove from wishlist' : 'Add to wishlist'}" aria-pressed="${isWished(vid)}">${ic('heart')}</button>`;

  function vcard(v, evtOpt) {
    const evt = evtOpt ? (typeof evtOpt === 'object' ? evtOpt : resolveEvent(evtOpt)) : null;
    const c = evt ? catForEvent(v.cat, evt) : catOf(v.cat);
    const pHref = `#/partner/${v.id}${evt ? `?evt=${encodeURIComponent(evt.slug)}` : ''}`;
    const selTier = getPartnerSelection(v);
    const selPkg = pkgOf(v, selTier);
    const diet = v.vegOnly ? 'veg' : ((inCart(v.id) && inCart(v.id).diet) || S.cart.diet || 'veg');
    const tot = offerPrice(v, selPkg, diet, S.cart.event.guests);
    const tierShort = p => p.id === 'silver' ? 'Silver' : p.id === 'gold' ? 'Gold' : p.id === 'platinum' ? 'Platinum' : p.name;
    return `<article class="vcard" data-vid="${v.id}">
      <div class="ph-wrap"><a href="${pHref}" class="ph" ${bg(v.photos[0], 600)} aria-label="${esc(v.name)}"><span class="tag tag-green">${ic('shield')}VivahKart Verified</span></a>${heartBtn(v.id)}</div>
      <div class="body">
        <div class="meta"><span>${esc(c.short)}</span>·<span>${esc(v.area)}, ${esc(v.locality)}</span></div>
        <h3><a href="${pHref}" style="color:inherit">${esc(v.name)}</a></h3>
        <div class="meta"><span class="stars">${ic('star')}${v.rating}</span><span>(${v.reviews} reviews)</span>${v.cap ? `<span>· ${ic('users2')} ${capLabel(v)}</span>` : ''}</div>
        <div class="price">${fromLabel(v)} ${offerTag(v)}</div>
        ${v.perPlate || v.vegOnly ? `<div class="meta">${dietTags(v)}</div>` : ''}
        <div class="vcard-tiers" role="radiogroup" aria-label="${esc(v.name)} package tier">${v.packages.map(p => `<button type="button" class="vt-pill vt-${esc(p.id)}${p.id === selTier ? ' on' : ''}" data-act="card-tier" data-vid="${v.id}" data-pkg="${p.id}" role="radio" aria-checked="${p.id === selTier}">${esc(tierShort(p))}</button>`).join('')}</div>
        <div class="vfoot">
          <label class="cmp-check"><input type="checkbox" data-change="compare" value="${v.id}" ${S.compare.includes(v.id) ? 'checked' : ''}> Compare</label>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            ${inCart(v.id) ? `<a class="btn btn-ghost btn-sm" href="#/cart">${ic('check')}In Cart (${esc(tierShort(selPkg))})</a><button type="button" class="btn btn-ghost btn-sm text-danger" data-act="remove-cart" data-vid="${v.id}" aria-label="Remove ${esc(v.name)} from cart">${ic('x')} Remove</button>` : `<button type="button" class="btn btn-gold btn-sm" data-act="card-add-cart" data-vid="${v.id}"${evt ? ` data-evt="${esc(evt.slug)}"` : ''}>${ic('cart')}Add ${esc(tierShort(selPkg))} · ${inr(tot)}</button>`}
            <a class="btn btn-primary btn-sm" href="${pHref}">View</a>
          </div>
        </div>
      </div></article>`;
  }
  const cmpBar = () => S.compare.length ? `<div class="cmp-bar no-print"><span>${S.compare.length} to compare</span><button class="link-btn" style="color:#cfc4ef" data-act="clear-compare">Clear</button><a class="btn btn-gold btn-sm" href="#/compare">${ic('scale')}Compare</a></div>` : '';

  /* ---------- pages ---------- */
  function pageHome() {
    const featured = ['royal-banquet', 'wedding-stories', 'phoolwari'].map(partner);
    const maxOff = Math.max(...D.PARTNERS.map(v => v.offer));
    return `
    <div class="home-stage">
      <div class="home-stage-bg" ${bg('vivahkart-hero-palace', 1800)}></div>
      <section class="hero2">
      <div class="wrap hero2-in">
        <div class="hero2-copy">
          <h1>Dream Wedding<br>Made <span class="easy script">Easy</span><svg class="swash" viewBox="0 0 120 20" aria-hidden="true"><path d="M2 14 C 40 4, 80 4, 118 8" /></svg></h1>
          <p>Book Venues, Decor, Photographers, Catering &amp; More – <br>All in One Place!</p>
          <div class="hero-steps">
            <h2>Plan your event in <span class="script">3 easy steps</span></h2>
            <div class="hs-row">${PLAN_STEPS.map(([t, sub], i) => `<button class="s4" data-act="plan" data-step="${i + 1}"><span class="n">${i + 1}</span><span><b>${t}</b><small>${sub}</small></span></button>`).join('')}</div>
            <button class="btn btn-gold hs-cta" data-act="plan" data-step="1">Start Planning Now ${ic('arrowRight')}</button>
          </div>
        </div>
        <div class="hero2-script script">One Platform.<br>Every Event.<br>One Cart.</div>
      </div>
    </section>

    <section class="home-transparent-sec"><div class="wrap">
      <div class="sec-h"><h2 class="pill-h">What are you planning?</h2><a class="view-all" href="#/categories" style="color:#fff">All ${D.CATEGORIES.length} categories ${ic('arrowRight')}</a></div>
      <div class="pop-grid pop-grid-10">
        ${EVENTS.map(e => {
          const cnt = (e.mainCategories ? e.mainCategories.length : 6) + (e.otherCategories ? e.otherCategories.length : 0);
          return `<a class="cat-glass-card cat-photo-card evt-home-card" href="#/event/${e.slug}" ${bg(e.tilePhoto || e.heroPhoto, 800, evtThemeStyle(e))}>
            <span class="cgc-txt"><b>${esc(e.label)}</b><small>${esc(e.subtitle || '')}</small><span class="cgc-meta">${e.slug === 'other' ? 'Sangeet, Reception & more' : `${cnt} curated services`} ${ic('chevronRight')}</span></span>
          </a>`;
        }).join('')}
      </div>
      <div class="trio">
        <div class="tcard featp">
          <div class="tc-h"><h3>${ic('crown')}Featured Partners</h3><a class="view-all" href="#/partners">View All ${ic('arrowRight')}</a></div>
          <div class="fp-row">${featured.map(v => `<article class="fp">
            <div class="ph-wrap"><a class="ph" href="#/partner/${v.id}" ${bg(v.photos[0], 500)} aria-label="${esc(v.name)}"></a>${heartBtn(v.id)}</div>
            <a class="fp-b" href="#/partner/${v.id}"><b>${esc(v.name)}</b><span class="stars">${ic('star')}${v.rating} <small>(${v.reviews} reviews)</small></span><span class="fp-p">${inr(fromPrice(v))} ${v.perPlate ? 'per plate' : 'onwards'}</span></a></article>`).join('')}</div>
        </div>
        <div class="offer-card" ${bg(D.PHOTOS.couple, 900)}>
          <div class="oc-in">
            <div class="script oc-s">Special Offer</div>
            <div class="oc-t">Get Up to</div>
            <div class="oc-big">${maxOff}% OFF</div>
            <div class="oc-t">on Wedding Bookings</div>
            <a class="btn btn-gold" href="#/offers">Book Now ${ic('arrowRight')}</a>
          </div>
        </div>
        <div class="tcard whyc" id="why">
          <div class="tc-h"><h3>${ic('gem')}Why Choose VivahKart?</h3></div>
          <div class="why4">
            <div>${ic('shield')}<b>VivahKart Verified</b><span>Partners &amp; Reviews</span></div>
            <div>${ic('receipt')}<b>Transparent Pricing</b><span>No Hidden Charges</span></div>
            <a href="#/cart">${ic('cart')}<b>One Cart for</b><span>All Services</span></a>
            <a href="#/bookings/_/support">${ic('headset')}<b>24x7 Support</b><span>Always Here</span></a>
            <button class="why-care" data-act="care">${ic('medical')}<span><b>VivahKart Care</b> Free priority medical help on your wedding day</span></button>
          </div>
        </div>
      </div>
    </div></section>
    </div>`;
  }

  function pageAbout() {
    const mandala = `<svg class="mandala" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="60" cy="60" r="56"/><circle cx="60" cy="60" r="40"/><circle cx="60" cy="60" r="22"/>${Array.from({ length: 12 }, (_, i) => `<ellipse cx="60" cy="20" rx="7" ry="18" transform="rotate(${i * 30} 60 60)"/>`).join('')}</g></svg>`;
    const what = [
      ['cart', 'One Event, One Cart', 'Add a venue, décor, photographer, caterer, music, makeup and more to a single event cart and see one clear total.', 'saf'],
      ['receipt', 'Prices you can read', 'Venues and caterers are priced per plate, with veg and non-veg rates, so you can see the cost for your guest count at a glance. GST and our platform fee are shown up front.', 'ros'],
      ['shield', 'VivahKart Verified partners', 'Every partner you see carries the VivahKart Verified badge, so you know exactly who you are booking.', 'pur'],
      ['flame', 'Rituals and tradition', 'From Pandit Ji and Kundli matching to muhurat and mandir weddings, spiritual services sit right beside the rest of your plan.', 'gold'],
      ['medical', 'VivahKart Care', 'Free priority medical help on your wedding day for every booking, so the celebration stays a celebration.', 'ros'],
      ['calendarCheck', 'Booked partner by partner', 'Each partner confirms your date on their own. If one cannot make it, the rest of your booking carries on, and you can cancel or reschedule one service without touching the others.', 'saf']
    ];
    const steps = [['Tell us about your event', 'Date, guests, city and budget.'], ['Compare partners', 'See rates, ratings, artists and their work.'], ['Book partner by partner', 'Each one confirms your date before you pay.'], ['Celebrate', 'Track everything in one place, with support when you need it.']];
    const values = [['Clarity', 'No hidden charges and no jargon.'], ['Care', 'We look after the details, and after you.'], ['Respect for tradition', 'Every family does it differently, and we make room for that.'], ['Fair to partners', 'Clear terms and timely payments, so good partners grow with us.']];
    return `<section class="about-hero" ${bg('vivahkart-hero-palace', 1800)}><div class="wrap about-hero-in">
        <span class="tag tag-gold">${ic('heart')}About VivahKart</span>
        <h1>Every shaadi is a story.<br><span class="script">We help you plan it in one place.</span></h1>
        <p>VivahKart brings venues, décor, photographers, caterers, Pandit Ji and more together in one cart, with clear prices and partners we stand behind.</p>
        <div class="about-cta"><button class="btn btn-gold" data-act="plan" data-step="1">Start Planning Now ${ic('arrowRight')}</button><a class="btn btn-ghost" href="#/partners">Meet our partners</a></div>
      </div></section>

      <section class="about-why"><div class="wrap about-two">
        <div><h2 class="about-h">Why we exist</h2>
          <p>Planning a wedding in India usually means dozens of phone calls, scattered Instagram pages and quotes that never quite match. Families spend weeks chasing dates, comparing prices that cannot be compared, and worrying about deposits.</p>
          <p>We started VivahKart to take that weight off. One place to discover, compare and book everything a celebration needs, with the warmth of a family planner and the clarity of a good app.</p>
          <p>We begin with weddings and grow to every milestone around them: engagements, birthdays, anniversaries and the rituals that make each one meaningful.</p></div>
        <div class="about-photo" ${bg(D.PHOTOS.couple, 900)} role="img" aria-label="A couple in wedding attire"><span class="script">One Platform. Every Event. One Cart.</span></div>
      </div></section>

      <section class="about-what"><div class="wrap"><h2 class="about-h center">What VivahKart gives you</h2>
        <div class="about-cards">${what.map(([i, t, x, tone]) => `<article class="about-card ${tone}"><span class="ac-ic">${ic(i)}</span><h3>${t}</h3><p>${x}</p>${mandala}</article>`).join('')}</div></div></section>

      <section class="about-how"><div class="wrap"><h2 class="about-h center">How it works</h2>
        <ol class="about-steps">${steps.map(([t, x], i) => `<li><span class="n">${i + 1}</span><b>${t}</b><small>${x}</small></li>`).join('')}</ol></div></section>

      <section class="about-values"><div class="wrap"><h2 class="about-h center light">What we stand for</h2>
        <div class="about-vals">${values.map(([t, x]) => `<div><b>${t}</b><span>${x}</span></div>`).join('')}</div></div></section>

      <section class="about-where"><div class="wrap about-two">
        <div><h2 class="about-h">Where we are</h2>
          <p>We are starting in Delhi NCR: New Delhi, Gurugram, Noida, Ghaziabad and Faridabad. After that, city by city, only as fast as we can keep quality high.</p>
          <div class="about-cities">${['New Delhi', 'Gurugram', 'Noida', 'Ghaziabad', 'Faridabad'].map(c => `<span class="chip on">${ic('pin')}${c}</span>`).join('')}${['Jaipur', 'Mumbai', 'Pune'].map(c => `<span class="chip">${c} · soon</span>`).join('')}</div></div>
        <div class="about-partner"><h3>Run a venue, studio, kitchen or mandap?</h3><p>VivahKart brings you customers who are ready to book, simple tools to manage requests, and clear terms.</p><button class="btn btn-gold" data-act="partner-login">${ic('store')}Partner login</button></div>
      </div></section>

      <div class="wrap"><p class="note about-note">${ic('info')}<span>VivahKart is a concept demo. Partners, prices and ratings shown on this site are illustrative.</span></p></div>`;
  }

  function pageMandir() {
    const M = D.MANDIRS, C = D.MANDIR_COST;
    const src = list => list.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)} ${ic('external')}</a>`).join(' · ');
    return `<section class="cat-banner" ${bg('photo-1774024051976-7b5a15542a05', 1600)}><div class="wrap">
      <div class="crumbs"><a href="#/">Home</a>${ic('chevronRight')}<a href="#/category/spiritual">Pandit Ji &amp; Spiritual</a>${ic('chevronRight')}<span>Mandir weddings</span></div>
      <h1>Arya Samaj Mandir weddings</h1>
      <div>Simple Vedic weddings at real temples in Delhi · public information, checked ${esc(D.MANDIR_CHECKED)}</div>
    </div></section>
    <div class="wrap">
      <div class="mandir-top">
        <div class="box mandir-cost"><span class="tag tag-gold">${ic('receipt')}Typical cost</span><b>${esc(C.range)}</b><p>${esc(C.note)}</p><small>Sources: ${src(C.sources)}</small></div>
        <div class="box mandir-cta"><b>Need a Pandit Ji, samagri or a photographer for the mandir wedding?</b><p>Book VivahKart Verified partners and keep everything in one cart.</p><a class="btn btn-primary btn-sm" href="#/category/spiritual">Pandit Ji &amp; Spiritual ${ic('arrowRight')}</a></div>
      </div>
      <div class="callout gold" style="margin:4px 0 16px">${ic('info')}<span><b>Public info, not a VivahKart partner.</b> These temples are not yet onboarded, so they are not VivahKart Verified and cannot be booked here. Contact the temple directly, confirm the fee, the documents needed and government marriage registration (separate from the mandir certificate).</span></div>
      <div class="mandir-grid">${M.map(m => `<article class="mandir">
        <div class="mandir-h">${ic('temple')}<div><h3>${esc(m.name)}</h3><span>${esc(m.area)}</span><div>${m.weddings === 'yes' ? `<span class="tag tag-green">${ic('check')}Listed for weddings</span>` : `<span class="tag tag-amber">${ic('info')}Ask about weddings</span>`}</div></div></div>
        <p class="mandir-addr">${ic('pin')}<span>${esc(m.address)}</span></p>
        <ul>${m.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
        <small class="mandir-src">Source: ${src(m.sources)} · checked ${esc(D.MANDIR_CHECKED)}</small>
      </article>`).join('')}</div>
      <p class="note" style="margin:16px 0 40px">${ic('alert')}<span>Not listed yet: Gurugram, Noida, Ghaziabad and Faridabad. We found no reliable public source for these, so we left them out rather than guess. Many websites named "Arya Samaj Mandir" are marriage agents, not the temples themselves.</span></p>
    </div>`;
  }

  function pageCategories() {
    return `<div class="wrap"><div class="page-h"><h1>${ic('menu')} All categories</h1><p>${D.CATEGORIES.length} categories · VivahKart Verified partners in Delhi NCR</p></div>
      <div class="pop-grid" style="margin:16px 0 40px">${D.CATEGORIES.map(c => { const cnt = D.PARTNERS.filter(v => v.cat === c.id).length; return `<a class="cat-glass-card cat-photo-card" href="#/category/${c.id}" ${bg(c.tile || c.img, 800)}><span class="cgc-txt"><b>${esc(c.name)}</b><small>${esc(c.sub || c.subs.slice(0, 2).join(', '))}</small><span class="cgc-meta">${cnt} partners ${ic('chevronRight')}</span></span></a>`; }).join('')}</div></div>`;
  }

  function pagePartners(q) {
    const cat = q.get('cat') || '';
    const list = D.PARTNERS.filter(v => !cat || v.cat === cat).sort((a, b) => b.rating - a.rating);
    return `<div class="wrap"><div class="page-h"><h1>${ic('store')} Our Partners</h1><p>${list.length} VivahKart Verified partners across Delhi NCR · illustrative profiles</p></div>
      <div class="filters"><div class="cat-strip"><a class="chip ${cat ? '' : 'on'}" href="#/partners">All</a>${D.CATEGORIES.map(c => `<a class="chip ${cat === c.id ? 'on' : ''}" href="#/partners?cat=${c.id}">${ic(c.icon)}${esc(c.short)}</a>`).join('')}</div></div>
      <div class="partner-grid" style="margin-bottom:40px">${list.map(vcard).join('')}</div></div>${cmpBar()}`;
  }

  function pageOffers() {
    const list = D.PARTNERS.filter(v => v.offer).sort((a, b) => b.offer - a.offer);
    return `<div class="wrap"><div class="page-h"><h1>${ic('sparkles')} Offers</h1><p>Launch offers from partners in Delhi NCR. The discount is applied automatically in your cart.</p></div>
      <div class="callout gold" style="margin:14px 0 20px">${ic('gift')}<span>Partner discounts apply automatically in your cart. A VivahKart platform fee of <b>0.5% of your total cart value + 18% GST</b> is charged once per booking. Offers are illustrative for this demo.</span></div>
      <div class="partner-grid" style="margin-bottom:40px">${list.map(vcard).join('')}</div></div>${cmpBar()}`;
  }

  function pageWishlist() {
    const list = S.cart.saved.map(s => partner(s.partnerId)).filter(Boolean);
    return `<div class="wrap"><div class="page-h"><h1>${ic('heart')} Wishlist</h1><p>Partners you saved. Tap the heart on any partner to add or remove it.</p></div>
      ${list.length ? `<div class="partner-grid" style="margin-bottom:40px">${list.map(vcard).join('')}</div>` : `<div class="empty">${ic('heart')}<p>Your wishlist is empty.</p><a class="btn btn-primary" href="#/partners">Browse partners</a></div>`}</div>`;
  }

  /* ==========================================================================
     BUSINESS PORTAL CONTROLLER & VIEWS (LUXURY SAAS EXPERIENCE)
     ========================================================================== */
  function getBizBookings(bizId) {
    const live = [];
    (S.events || []).slice().sort((a, b) => b.createdAt - a.createdAt).forEach(ev => {
      liveSvcs(ev).filter(s => !bizId || s.partnerId === bizId).forEach(s => {
        const v = partner(s.partnerId), pk = v ? pkgOf(v, s.pkg) : null, val = svcTotal(s), adv = Math.round(val * ADV);
        const st = (s.status === 'cancelled' || s.status === 'unavailable') ? 'Cancelled' : (s.vendorApproved || isConciergeApproved(ev) || s.paid > 0) ? 'Confirmed' : 'Pending';
        live.push({
          id: `${ev.id}::${s.id}`, evId: ev.id, svcId: s.id, code: ev.id, customer: custName(ev),
          phone: (ev.customer && ev.customer.phone) || '9811000000', event: ev.type || 'Wedding',
          date: fmtDate(ev.date), time: 'Full Day', guests: ev.guests || 150, value: val, advance: adv,
          balance: Math.max(0, val - adv), status: st, thumb: (v && v.photos && v.photos[0]) || 'vivahkart-hero-palace',
          space: v ? v.name : s.partnerId, menu: pk ? pk.name : s.pkg, blueprint: bpOk(ev) ? 'Approved' : 'In Review'
        });
      });
    });
    return [...live, ...BIZ.bookings];
  }

  const BIZ = {
    photoTab: 'all', // 'all', 'live', 'archived'
    photoCat: 'all', // 'all', 'raw', 'decor', 'people'
    selectedPhotos: new Set(),
    smeStage: 'decor', // 'raw', 'decor', 'people'
    smeSweep: 50,
    smeGuests: 250,
    smeLighting: 'dusk', // 'day', 'dusk', 'night'
    searchQuery: '',
    notifOpen: false,
    userMenuOpen: false,
    listingsTab: 'overview', // 'overview', 'media', 'preview'
    bookingsFilter: 'all', // 'all', 'pending', 'confirmed', 'completed', 'cancelled'
    calendarMonth: 11, // 0-indexed, 11 = Dec 2025
    calendarYear: 2025,
    blockedDates: new Set([4, 18]),
    reviewsReplies: {
      'rev-1': 'Thank you so much Pooja & Kunal! It was an absolute honor hosting your royal wedding celebration.'
    },
    promotions: [
      { id: 'promo-1', title: 'Winter Wedding Festive Perk', desc: '10% off on venue booking for Dec–Jan events with >300 guests', active: true, tag: '10% OFF' },
      { id: 'promo-2', title: 'Complimentary Bridal Dressing Suite', desc: 'Free luxury AC suite upgrade on bookings finalized 60 days ahead', active: true, tag: 'FREE PERK' },
      { id: 'promo-3', title: 'Weekday Sangeet Special', desc: '15% discount on Monday–Thursday banquet rentals', active: false, tag: '15% OFF' }
    ],
    tickets: [
      { id: 'TKT#7491', subject: 'High-res Mandap Photo Set Verification', category: 'Listing Update', date: '22 Nov 2026', status: 'Open' },
      { id: 'TKT#7489', subject: 'GST Invoice Clarification for Oct Payout', category: 'Payout & Invoicing', date: '14 Nov 2026', status: 'Resolved' }
    ],
    bookings: [
      {
        id: '10248',
        code: 'VKB#10248',
        customer: 'Riya & Arjun',
        phone: '98100•••••',
        event: 'Wedding',
        date: '15 Dec 2025',
        time: '7:00 PM – 2:00 AM',
        guests: 450,
        value: 250000,
        status: 'Confirmed',
        thumb: 'photo-1519741497674-611481863552',
        space: 'Grand Ballroom + Open Lawn',
        menu: 'Royal Vegetarian Feast + Live Counters',
        blueprint: 'Approved (Crimson Royal)',
        advance: 100000,
        balance: 150000
      },
      {
        id: '10247',
        code: 'VKB#10247',
        customer: 'Dev & Kavya Verma',
        phone: '98111•••••',
        event: 'Tilak & Roka Ceremony',
        date: '10 Dec 2025',
        time: '6:30 PM – 11:30 PM',
        guests: 200,
        value: 120000,
        status: 'Pending',
        thumb: 'photo-1511795409834-ef04bbd61622',
        space: 'Chandni Mahal Ballroom',
        menu: 'High-Tea & Traditional Indian Feast',
        blueprint: 'In Review',
        advance: 50000,
        balance: 70000
      },
      {
        id: '10246',
        code: 'VKB#10246',
        customer: 'Rohit & Nandini Sharma',
        phone: '98122•••••',
        event: 'Haldi & Mehendi Utsav',
        date: '28 Nov 2025',
        time: '11:00 AM – 5:00 PM',
        guests: 120,
        value: 75000,
        status: 'Confirmed',
        thumb: 'photo-1469371670807-013ccf25f16a',
        space: 'Genda Phool Courtyard',
        menu: 'Chaat & Festive Celebration Buffet',
        blueprint: 'Haldi Mandap Setup',
        advance: 35000,
        balance: 40000
      },
      {
        id: '10245',
        code: 'VKB#10245',
        customer: 'Raghavendra & Niharika Kulkarni',
        phone: '98133•••••',
        event: 'Griha Pravesh & Vivah Bhoj',
        date: '20 Nov 2025',
        time: '10:00 AM – 6:00 PM',
        guests: 300,
        value: 180000,
        status: 'Completed',
        thumb: 'photo-1540575467063-178a50c2df87',
        space: 'Main Sabha Mandapam',
        menu: 'Royal Satvik & Shahi Buffet',
        blueprint: 'Havan & Mandap Stage Completed',
        advance: 180000,
        balance: 0
      },
      {
        id: '10249',
        code: 'VKB#10249',
        customer: 'Ananya & Siddharth',
        phone: '98144•••••',
        event: 'Sangeet Sandhya',
        date: '18 Jan 2026',
        time: '7:00 PM – 1:00 AM',
        guests: 350,
        value: 210000,
        status: 'Pending',
        thumb: 'photo-1519741497674-611481863552',
        space: 'Grand Ballroom',
        menu: 'Shahi Starters & North Indian Buffet',
        blueprint: 'Pending Design Call',
        advance: 80000,
        balance: 130000
      },
      {
        id: '10244',
        code: 'VKB#10244',
        customer: 'Priya & Karan',
        phone: '98155•••••',
        event: 'Wedding Reception',
        date: '05 Nov 2025',
        time: '7:30 PM – 1:30 AM',
        guests: 500,
        value: 280000,
        status: 'Completed',
        thumb: 'photo-1511795409834-ef04bbd61622',
        space: 'Grand Ballroom + Open Lawn',
        menu: 'Deluxe Royal Spread',
        blueprint: 'Executed Flawlessly',
        advance: 280000,
        balance: 0
      },
      {
        id: '10243',
        code: 'VKB#10243',
        customer: 'Vikramaditya & Meera Deshmukh',
        phone: '98166•••••',
        event: 'Anniversary Puja & Celebration',
        date: '12 Oct 2025',
        time: '7:00 PM – 11:30 PM',
        guests: 100,
        value: 90000,
        status: 'Cancelled',
        thumb: 'photo-1469371670807-013ccf25f16a',
        space: 'Chandni Mahal Ballroom',
        menu: 'Signature Family Dinner',
        blueprint: 'Cancelled by Customer (Refund Processed)',
        advance: 90000,
        balance: 0
      }
    ]
  };

  const BIZ_NOTIFICATIONS = [
    {
      id: 'notif-1',
      title: 'New Booking Enquiry Received',
      desc: 'VKB#10249 received for Ananya & Siddharth (18 Jan 2026, 350 Guests)',
      time: '10 mins ago',
      unread: true,
      icon: 'bell'
    },
    {
      id: 'notif-2',
      title: 'Customer Approved Blueprint',
      desc: 'Riya & Arjun confirmed their decoration Blueprint for VKB#10248',
      time: '2 hours ago',
      unread: true,
      icon: 'check'
    },
    {
      id: 'notif-3',
      title: 'Payout Processed Successfully',
      desc: '₹1,20,000 settled to HDFC Bank •••• 4091 (Ref #VKP8841)',
      time: 'Yesterday',
      unread: true,
      icon: 'rupee'
    }
  ];

  // Parallax subtle motion for the background layer on mousemove
  if (typeof window !== 'undefined') {
    window.addEventListener('mousemove', e => {
      const bg = document.querySelector('.biz-bg-layer');
      if (!bg) return;
      const x = ((e.clientX / window.innerWidth) - 0.5) * 14;
      const y = ((e.clientY / window.innerHeight) - 0.5) * 14;
      bg.style.transform = `translate3d(${-x}px, ${-y}px, 0) scale(1.03)`;
    });

    window.bizLiveSearch = function(val) {
      BIZ.searchQuery = (val || '').toLowerCase().trim();
      const rows = document.querySelectorAll('.biz-table tbody tr');
      rows.forEach(tr => {
        const text = tr.textContent.toLowerCase();
        tr.style.display = (!BIZ.searchQuery || text.includes(BIZ.searchQuery)) ? '' : 'none';
      });
    };
  }

  function getBizVenue() {
    const bizId = (S.business && S.business.auth && S.business.auth.id) || (S.partner && S.partner.id);
    return bizId ? partner(bizId) : partner('royal-banquet');
  }

  // Shown instead of the portal when no business is logged in (e.g. after "Log out business").
  function pageBusinessGate() {
    return `<div class="wrap"><div class="empty" style="padding:70px 20px">${ic('store')}<h2 style="color:var(--plum-900);margin:0 0 6px">VivahKart Business Portal</h2><p>Log in with your registered mobile number to manage listings, bookings and payouts.</p><button class="btn btn-primary" data-act="business-login">${ic('store')}Business login</button></div></div>`;
  }
  function pageBusinessPortal(subpage = 'dashboard', q = new URLSearchParams()) {
    const v = getBizVenue();
    if (!S.business) S.business = { auth: null, photos: {} };
    if (!S.business.photos) S.business.photos = {};
    if (!S.business.photos[v.id]) {
      if (v.id === 'royal-banquet') {
        S.business.photos[v.id] = JSON.parse(JSON.stringify(D.SEED_ROYAL_PHOTOS || []));
      } else {
        const pics = (v.photos || []).slice(0, 6);
        S.business.photos[v.id] = pics.map((url, i) => ({ id: `${v.id}-p${i + 1}`, url, category: 'raw', status: 'published', title: `${v.name} Photo ${i + 1}`, caption: '', uploadedAt: '01 Dec 2026', size: '2.0 MB' }));
      }
    }

    let activeSubpage = subpage;
    if (subpage === 'media' || subpage === 'portfolio' || subpage === 'event-preview' || subpage === 'see-my-event') {
      activeSubpage = 'listings';
      if (subpage === 'media' || subpage === 'portfolio') BIZ.listingsTab = 'media';
      else if (subpage === 'event-preview' || subpage === 'see-my-event') BIZ.listingsTab = 'preview';
    }

    let mainContent = '';
    if (subpage === 'listings' || subpage === 'media' || subpage === 'portfolio' || subpage === 'event-preview' || subpage === 'see-my-event') {
      mainContent = renderBizListings(v, q);
    } else if (subpage === 'bookings') {
      mainContent = renderBizBookings(v);
    } else if (subpage === 'calendar') {
      mainContent = renderBizCalendar(v);
    } else if (subpage === 'earnings') {
      mainContent = renderBizEarnings(v);
    } else if (subpage === 'reviews') {
      mainContent = renderBizReviews(v);
    } else if (subpage === 'promotions') {
      mainContent = renderBizPromotions(v);
    } else if (subpage === 'analytics') {
      mainContent = renderBizAnalytics(v);
    } else if (subpage === 'support') {
      mainContent = renderBizSupport(v);
    } else if (subpage === 'settings') {
      mainContent = renderBizSettings(v);
    } else {
      mainContent = renderBizDashboard(v);
    }

    return `
    <div class="biz-app">
      <div class="biz-bg-layer"></div>
      <div class="biz-glass-overlay"></div>
      <div id="biz-sidebar-backdrop" class="biz-sidebar-backdrop" data-act="biz-menu-close"></div>
      ${renderBizSidebar(v, activeSubpage)}
      <main class="biz-main">
        ${renderBizTopbar(v)}
        <div class="biz-content">
          ${mainContent}
        </div>
      </main>
    </div>`;
  }

  function renderBizSidebar(v, activeSubpage) {
    const navItems = [
      { key: 'dashboard', href: '#/business-dashboard', label: 'Dashboard', icon: 'home' },
      { key: 'listings', href: '#/business/listings', label: 'My Listings', icon: 'store' },
      { key: 'bookings', href: '#/business/bookings', label: 'Bookings', icon: 'calendarCheck' },
      { key: 'calendar', href: '#/business/calendar', label: 'Calendar', icon: 'calendar' },
      { key: 'earnings', href: '#/business/earnings', label: 'Earnings', icon: 'rupee' },
      { key: 'reviews', href: '#/business/reviews', label: 'Reviews', icon: 'star' },
      { key: 'promotions', href: '#/business/promotions', label: 'Promotions', icon: 'gift' },
      { key: 'analytics', href: '#/business/analytics', label: 'Analytics', icon: 'chart' },
      { key: 'support', href: '#/business/support', label: 'Support', icon: 'headset' },
      { key: 'settings', href: '#/business/settings', label: 'Settings', icon: 'settings' }
    ];

    return `
    <aside class="biz-sidebar" id="biz-sidebar">
      <button class="biz-sidebar-close" data-act="biz-menu-close" aria-label="Close menu">&times;</button>
      <div class="biz-sidebar-brand">
        <a href="#/business-dashboard" class="biz-brand-link" data-act="biz-nav-click">
          <div class="biz-brand-row">
            ${logo(true)}
          </div>
          <div class="biz-tagline">${esc(B.tagline)}</div>
        </a>
      </div>

      <div class="biz-profile-card">
        <div class="biz-profile-avatar" style="background-image:url('${D.img(v.img || 'photo-1768851142332-75f3d1b47452', 200)}')"></div>
        <div class="biz-profile-info">
          <div class="biz-profile-name" title="${esc(v.name)}">${esc(v.name)} <span class="biz-verified-tick" title="Verified Business">${ic('check')}</span></div>
          <div class="biz-profile-badge">Verified Business</div>
          <div class="biz-profile-rating">★ ${v.rating || 4.8} <span>(1.2k reviews)</span></div>
        </div>
      </div>

      <nav class="biz-nav">
        ${navItems.map(item => `
          <a href="${item.href}" class="biz-nav-item ${activeSubpage === item.key ? 'active' : ''}" data-act="biz-nav-click">
            <span class="biz-nav-icon">${ic(item.icon)}</span>
            <span>${esc(item.label)}</span>
            ${item.pill ? `<span class="biz-nav-pill">${item.pill}</span>` : ''}
          </a>
        `).join('')}
      </nav>

      <div class="biz-premium-card">
        <div class="biz-premium-crown">${ic('crown')}</div>
        <h4>Go Premium</h4>
        <p>Get more visibility &amp; more bookings</p>
        <button class="biz-gold-btn" data-act="biz-premium">Upgrade Now →</button>
      </div>

      <div class="biz-sidebar-foot">
        <button class="biz-nav-item biz-logout-btn" data-act="business-logout">
          <span class="biz-nav-icon">${ic('logOut')}</span>
          <span>Logout</span>
        </button>
      </div>
    </aside>`;
  }

  function renderBizTopbar(v) {
    const unreadCount = BIZ_NOTIFICATIONS.filter(n => n.unread).length;
    return `
    <header class="biz-topbar">
      <div class="biz-topbar-left">
        <button class="biz-menu-toggle" data-act="biz-menu-toggle" aria-label="Toggle menu">${ic('menu')}</button>
        <div class="biz-search-bar">
          ${ic('search')}
          <input type="text" placeholder="Search bookings, customers..." aria-label="Search" value="${esc(BIZ.searchQuery || '')}" data-input="biz-search">
        </div>
      </div>
      <div class="biz-topbar-right">
        <a href="#/partner/${v.id}" class="biz-view-live-btn" target="_blank" rel="noopener noreferrer" title="View customer-facing page">${ic('external')} View Public Profile</a>
        <button class="biz-notif-btn" data-act="biz-notif" aria-label="Notifications">
          ${ic('bell')}
          ${unreadCount > 0 ? `<span class="biz-notif-badge">${unreadCount}</span>` : ''}
        </button>
        <div class="biz-user-dropdown" data-act="biz-user-menu">
          <img src="${D.img(v.photos && v.photos[0] || 'photo-1507309270028-9121e9937409', 100)}" alt="${esc(v.name)}" class="biz-user-avatar">
          <span class="biz-user-name">Hi, ${esc(v.name.split(' ')[0])}</span>
          ${ic('chevronDown')}
        </div>
      </div>

      ${BIZ.notifOpen ? `
      <div class="biz-notif-popover">
        <div class="biz-notif-pop-head">
          <h4>Notifications (${unreadCount} unread)</h4>
          <button class="biz-notif-pop-clear" data-act="biz-clear-notifs">Mark all as read</button>
        </div>
        <div class="biz-notif-pop-list">
          ${BIZ_NOTIFICATIONS.map(n => `
            <div class="biz-notif-item ${n.unread ? 'unread' : ''}">
              <div class="biz-notif-item-icon">${ic(n.icon)}</div>
              <div class="biz-notif-item-content">
                <h5>${esc(n.title)}</h5>
                <p>${esc(n.desc)}</p>
                <time>${esc(n.time)}</time>
              </div>
            </div>
          `).join('')}
        </div>
      </div>` : ''}

      ${BIZ.userMenuOpen ? `
      <div class="biz-user-popover">
        <a href="#/business/settings">${ic('settings')} Business Settings</a>
        <a href="#/business/support">${ic('headset')} Support &amp; RM</a>
        <button data-act="business-logout" style="color:#DC2626">${ic('logOut')} Logout</button>
      </div>` : ''}
    </header>`;
  }

  function openBizBookingModal(id) {
    const bizId = S.business && S.business.auth ? S.business.auth.id : null;
    const allB = getBizBookings(bizId);
    const b = allB.find(x => x.id === String(id)) || allB[0];
    openModal('Booking Details — ' + b.code, `
    <div class="modal-b" style="padding:0">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;background:#f9f7fd;padding:12px;border-radius:12px;border:1px solid rgba(226,218,242,0.8)">
        <div style="width:52px;height:52px;border-radius:10px;background:url('${D.img(b.thumb, 200)}') center / cover no-repeat;flex:none"></div>
        <div>
          <h3 style="margin:0 0 2px;font-size:16px;color:#281448">${esc(b.code)} · ${esc(b.customer)}</h3>
          <span style="font-size:12px;color:#7A6F91">${esc(b.event)} · ${esc(b.date)} (${esc(b.time)})</span>
        </div>
        <div style="margin-left:auto">
          <span class="biz-status-pill ${b.status === 'Confirmed' ? 'biz-pill-confirmed' : b.status === 'Pending' ? 'biz-pill-pending' : 'biz-pill-completed'}">${esc(b.status)}</span>
        </div>
      </div>
      <dl class="kv">
        <dt>Customer Contact</dt><dd>+91 ${esc(b.phone)} (Verified)</dd>
        <dt>Expected Guests</dt><dd><b>${b.guests} Guests</b></dd>
        <dt>Venue Space</dt><dd>${esc(b.space)}</dd>
        <dt>Catering Choice</dt><dd>${esc(b.menu)}</dd>
        <dt>Decoration Blueprint</dt><dd><span class="tag tag-gold">${esc(b.blueprint)}</span></dd>
        <dt>Advance Paid</dt><dd><b style="color:#059669">${inr(b.advance)}</b></dd>
        <dt>Balance Due</dt><dd><b>${inr(b.balance)}</b> (at check-in)</dd>
        <dt>Total Value</dt><dd><b style="font-size:15px;color:#281448">${inr(b.value)}</b></dd>
      </dl>
      <div class="modal-f" style="justify-content:space-between;margin-top:16px;gap:8px">
        <button class="btn btn-ghost" data-act="toast" data-msg="Booking slip printed">${ic('check')} Print Slip</button>
        <div style="display:flex;gap:8px">
          ${b.status === 'Pending' ? `
            <button class="btn btn-primary" style="background:#10B981;border-color:#10B981" data-act="biz-accept-booking" data-id="${b.id}">Accept Booking</button>
            <button class="btn btn-danger" data-act="biz-decline-booking" data-id="${b.id}">Decline</button>
          ` : ''}
          <button class="btn btn-primary" data-act="close-modal">Close</button>
        </div>
      </div>
    </div>`);
  }

  function renderBizDashboard(v) {
    const allB = getBizBookings(v && v.id);
    let dashBookings = allB.slice(0, 4);
    if (BIZ.searchQuery) {
      dashBookings = allB.filter(b =>
        b.code.toLowerCase().includes(BIZ.searchQuery) ||
        b.customer.toLowerCase().includes(BIZ.searchQuery) ||
        b.event.toLowerCase().includes(BIZ.searchQuery)
      );
    }

    return `
    <!-- Row 1: Hero Banner (2/3) & Performance Card (1/3) -->
    <div class="biz-row-top">
      <div class="biz-hero-banner">
        <div class="biz-hero-content">
          <h1 class="biz-hero-headline">Grow Your Business with <span class="biz-gold-text">VivahKart</span></h1>
          <p class="biz-hero-subtitle">Get more bookings, showcase your services and be the first choice for every celebration!</p>
          <button class="biz-gold-pill" data-act="biz-premium">Explore Premium Benefits →</button>
        </div>
        <div class="biz-carousel-dots">
          <span class="biz-carousel-dot active"></span>
          <span class="biz-carousel-dot"></span>
          <span class="biz-carousel-dot"></span>
          <span class="biz-carousel-dot"></span>
        </div>
      </div>

      <div class="biz-card biz-perf-card">
        <div class="biz-card-head">
          <h3 class="biz-card-title">${ic('trending')} Your Performance</h3>
          <select class="biz-select-sm" aria-label="Select period">
            <option>This Month</option>
            <option>Last Month</option>
            <option>Last 3 Months</option>
          </select>
        </div>
        <div class="biz-perf-stats">
          <div class="biz-perf-item">
            <span class="biz-perf-num">48</span>
            <span class="biz-perf-label">Total Enquiries</span>
            <span class="biz-kpi-badge-green">${ic('trending')} 12%</span>
          </div>
          <div class="biz-perf-item">
            <span class="biz-perf-num">12</span>
            <span class="biz-perf-label">Confirmed Bookings</span>
            <span class="biz-kpi-badge-green">${ic('trending')} 20%</span>
          </div>
          <div class="biz-perf-item">
            <span class="biz-perf-num">₹3.8L</span>
            <span class="biz-perf-label">Total Revenue</span>
            <span class="biz-kpi-badge-green">${ic('trending')} 18%</span>
          </div>
        </div>
        <div class="biz-chart-wrap">
          <svg viewBox="0 0 300 80" class="biz-chart-svg" preserveAspectRatio="none">
            <defs>
              <linearGradient id="bizGradPerf" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#7C3AED" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#7C3AED" stop-opacity="0.0"/>
              </linearGradient>
            </defs>
            <path d="M 0 65 Q 40 68 80 50 T 160 40 T 240 25 T 300 12 L 300 80 L 0 80 Z" fill="url(#bizGradPerf)"/>
            <path d="M 0 65 Q 40 68 80 50 T 160 40 T 240 25 T 300 12" fill="none" stroke="#6D28D9" stroke-width="2.5" stroke-linecap="round"/>
            <circle cx="80" cy="50" r="3.5" fill="#6D28D9" stroke="#fff" stroke-width="1.5"/>
            <circle cx="160" cy="40" r="3.5" fill="#6D28D9" stroke="#fff" stroke-width="1.5"/>
            <circle cx="240" cy="25" r="3.5" fill="#6D28D9" stroke="#fff" stroke-width="1.5"/>
            <circle cx="300" cy="12" r="4.5" fill="#7C3AED" stroke="#fff" stroke-width="2"/>
          </svg>
        </div>
      </div>
    </div>

    <!-- Row 2: 4 Pastel KPI Cards -->
    <div class="biz-kpis-grid">
      <div class="biz-kpi-card biz-kpi-lavender">
        <div class="biz-kpi-top">
          <div class="biz-kpi-icon-box">${ic('calendar')}</div>
          <div class="biz-kpi-data">
            <span class="biz-kpi-val">12</span>
            <span class="biz-kpi-sub">Active Bookings</span>
          </div>
        </div>
        <a href="#/business/bookings" class="biz-kpi-link">View Details →</a>
      </div>

      <div class="biz-kpi-card biz-kpi-mint">
        <div class="biz-kpi-top">
          <div class="biz-kpi-icon-box">${ic('rupee')}</div>
          <div class="biz-kpi-data">
            <span class="biz-kpi-val">₹3,80,000</span>
            <span class="biz-kpi-sub">Earnings (This Month)</span>
          </div>
        </div>
        <a href="#/business/earnings" class="biz-kpi-link">View Payouts →</a>
      </div>

      <div class="biz-kpi-card biz-kpi-amber">
        <div class="biz-kpi-top">
          <div class="biz-kpi-icon-box">${ic('star')}</div>
          <div class="biz-kpi-data">
            <span class="biz-kpi-val">4.8</span>
            <span class="biz-kpi-sub">Your Rating</span>
          </div>
        </div>
        <a href="#/business/reviews" class="biz-kpi-link">View Reviews →</a>
      </div>

      <div class="biz-kpi-card biz-kpi-blue">
        <div class="biz-kpi-top">
          <div class="biz-kpi-icon-box">${ic('trending')}</div>
          <div class="biz-kpi-data">
            <span class="biz-kpi-val">85%</span>
            <span class="biz-kpi-sub">Booking Success Rate</span>
          </div>
        </div>
        <a href="#/business/analytics" class="biz-kpi-link">View Analytics →</a>
      </div>
    </div>

    <!-- Row 3: Recent Bookings Table (2/3) & Right Column Cards (1/3) -->
    <div class="biz-row-mid">
      <div class="biz-card">
        <div class="biz-card-head">
          <h3 class="biz-card-title">${ic('calendarCheck')} Recent Bookings</h3>
          <a href="#/business/bookings" class="biz-card-link">View All →</a>
        </div>
        <div class="biz-tbl-scroll">
          <table class="biz-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Event Type</th>
                <th>Date</th>
                <th>Total Value</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${dashBookings.map(b => `
                <tr>
                  <td>
                    <div class="biz-booking-id-cell">
                      <div class="biz-booking-thumb" style="background-image:url('${D.img(b.thumb, 100)}')"></div>
                      <span class="biz-booking-code">${b.code}</span>
                    </div>
                  </td>
                  <td><b>${b.event}</b></td>
                  <td>${b.date}</td>
                  <td><b>${inr(b.value)}</b></td>
                  <td><span class="biz-status-pill ${b.status === 'Confirmed' ? 'biz-pill-confirmed' : b.status === 'Pending' ? 'biz-pill-pending' : 'biz-pill-completed'}">${b.status}</span></td>
                  <td><button class="biz-tbl-action" data-act="biz-view-booking" data-id="${b.id}">View →</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="biz-col-right">
        <!-- Earnings Overview Card -->
        <div class="biz-card">
          <div class="biz-card-head">
            <h3 class="biz-card-title">${ic('chart')} Earnings Overview</h3>
            <select class="biz-select-sm" aria-label="Select duration">
              <option>Last 3 Months</option>
              <option>Last 6 Months</option>
            </select>
          </div>
          <div class="biz-earnings-stat">
            <span class="biz-earnings-big">₹1,20,000</span>
            <span class="biz-kpi-badge-green">${ic('trending')} 18%</span>
          </div>
          <div class="biz-earnings-sub">Total Earnings</div>
          <div style="position:relative;width:100%;height:110px;">
            <svg viewBox="0 0 300 90" class="biz-chart-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="bizGradEarn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#9333EA" stop-opacity="0.35"/>
                  <stop offset="100%" stop-color="#9333EA" stop-opacity="0.0"/>
                </linearGradient>
              </defs>
              <path d="M 10 75 Q 80 70 150 48 T 290 20 L 290 90 L 10 90 Z" fill="url(#bizGradEarn)"/>
              <path d="M 10 75 Q 80 70 150 48 T 290 20" fill="none" stroke="#7C3AED" stroke-width="2.5" stroke-linecap="round"/>
              <circle cx="10" cy="75" r="4" fill="#7C3AED" stroke="#fff" stroke-width="1.5"/>
              <circle cx="150" cy="48" r="4" fill="#7C3AED" stroke="#fff" stroke-width="1.5"/>
              <circle cx="290" cy="20" r="5" fill="#9333EA" stroke="#fff" stroke-width="2"/>
            </svg>
            <div style="position:absolute;top:6px;right:0;background:#3A1C6E;color:#fff;font-size:11px;font-weight:700;padding:2px 8px;border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,0.2)">₹1.20L</div>
            <div style="display:flex;justify-content:space-between;font-size:11px;color:#7A6F91;margin-top:4px">
              <span>Aug</span><span>Sep</span><span>Oct</span>
            </div>
          </div>
        </div>

        <!-- Upcoming Events Card -->
        <div class="biz-card">
          <div class="biz-card-head">
            <h3 class="biz-card-title">${ic('calendar')} Upcoming Events</h3>
            <a href="#/business/calendar" class="biz-card-link">View Calendar →</a>
          </div>
          <div class="biz-event-card">
            <div class="biz-event-thumb" style="background-image:url('${D.img('photo-1519741497674-611481863552', 200)}')"></div>
            <div class="biz-event-info">
              <span class="biz-event-date">15 Dec 2025 • 7:00 PM</span>
              <span class="biz-event-title">Riya &amp; Arjun's Wedding</span>
              <span class="biz-event-venue">📍 ${esc(v.name)}, Delhi</span>
              <button class="biz-purple-btn-sm" data-act="biz-view-booking" data-id="10248">View Details</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Row 4: Quick Actions, Boost Promo & Help -->
    <div class="biz-row-bot">
      <div class="biz-card">
        <h3 class="biz-card-title" style="margin-bottom:14px">${ic('flame')} Quick Actions</h3>
        <div class="biz-quick-grid">
          <a href="#/business/settings" class="biz-quick-tile">
            <div class="biz-quick-icon">${ic('edit')}</div>
            <span>Update Profile</span>
          </a>
          <button class="biz-quick-tile" data-act="biz-add-listing-modal">
            <div class="biz-quick-icon">${ic('plus')}</div>
            <span>Add New Listing</span>
          </button>
          <a href="#/business/calendar" class="biz-quick-tile">
            <div class="biz-quick-icon">${ic('calendar')}</div>
            <span>Manage Calendar</span>
          </a>
          <a href="#/business/earnings" class="biz-quick-tile">
            <div class="biz-quick-icon">${ic('chart')}</div>
            <span>Track Earnings</span>
          </a>
        </div>
      </div>

      <div class="biz-boost-banner">
        <div>
          <h3 class="biz-boost-title">Increase Your Bookings</h3>
          <p class="biz-boost-sub">Get Featured on VivahKart</p>
        </div>
        <div>
          <button class="biz-gold-pill" data-act="biz-boost">Boost Listing →</button>
        </div>
      </div>

      <div class="biz-card biz-help-card">
        <div class="biz-help-left">
          <h3 class="biz-card-title" style="margin-bottom:6px">${ic('headset')} VivahKart Business Support</h3>
          <p style="font-size:12.5px;color:#64567C;margin:0 0 14px;line-height:1.4">Our business support team is here to help you.</p>
          <button class="biz-gold-btn" data-act="biz-contact-support">Contact Support →</button>
        </div>
        <div class="biz-help-avatar-wrap" style="background-image:url('${D.img(D.PHOTOS.supportAvatar, 200)}')"></div>
      </div>
    </div>`;
  }

  /* ---------- My Listings (with Overview, Portfolio & Event Preview tabs) ---------- */
  function renderBizListings(v, q) {
    const bPhotos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
    const liveCount = bPhotos.filter(p => p.status === 'published' || p.status === 'live').length;
    const tab = BIZ.listingsTab || 'overview';

    return `
    <div class="biz-card" style="margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px">
        <div>
          <h2 style="margin:0 0 4px;font-size:22px;color:#1f1435;font-weight:800">My Business Listings</h2>
          <p style="margin:0;font-size:13px;color:#64567C">Manage venue spaces, photo curation, and interactive See My Event preview.</p>
        </div>
        <div class="biz-subnav-tabs" style="margin:0">
          <button class="biz-subnav-tab ${tab === 'overview' ? 'active' : ''}" data-act="biz-listings-tab" data-tab="overview">
            ${ic('store')} Listings Overview
          </button>
          <button class="biz-subnav-tab ${tab === 'media' ? 'active' : ''}" data-act="biz-listings-tab" data-tab="media">
            ${ic('image')} Portfolio &amp; Media (${liveCount} Live)
          </button>
          <button class="biz-subnav-tab ${tab === 'preview' ? 'active' : ''}" data-act="biz-listings-tab" data-tab="preview">
            ${ic('sparkles')} Event Preview (See My Event)
          </button>
        </div>
      </div>

      ${tab === 'media' ? renderBizMedia(v, q) : tab === 'preview' ? renderBizEventPreview(v) : `
      <!-- TAB 1: LISTINGS OVERVIEW -->
      <div style="display:flex;gap:18px;margin-bottom:20px;background:#f9f7fd;padding:16px;border-radius:12px;border:1px solid rgba(226,218,242,0.8)">
        <div style="width:140px;height:100px;border-radius:10px;background:url('${D.img(v.img || 'photo-1768851142332-75f3d1b47452', 400)}') center / cover no-repeat;flex:none"></div>
        <div style="flex:1">
          <h3 style="margin:0 0 4px;font-size:16px;color:#281448">${esc(v.name)}</h3>
          <p style="margin:0 0 8px;font-size:12.5px;color:#64567C">📍 ${esc(v.area)}, ${esc(v.locality)} · Starting from <b>${inr(v.base)}</b></p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="tag tag-green">Verified Business</span>
            <span class="tag tag-plum">${v.packages.length} Active Spaces</span>
            <span class="tag tag-gold">★ ${v.rating} (1.2k reviews)</span>
          </div>
        </div>
        <div style="align-self:center">
          <button class="biz-gold-btn" data-act="biz-add-listing-modal">${ic('plus')} Add New Space</button>
        </div>
      </div>

      <div>
        <h4 style="margin:0 0 12px;font-size:15px;color:#281448">Active Event Spaces &amp; Packages</h4>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px">
          <div style="background:#fff;padding:16px;border-radius:12px;border:1px solid rgba(226,218,242,0.9);box-shadow:0 2px 8px rgba(0,0,0,0.03)">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <b style="font-size:15px;color:#281448">Grand Ballroom</b>
              <span class="tag tag-green">Active</span>
            </div>
            <span style="font-size:18px;font-weight:800;color:#7C3AED;display:block;margin:6px 0">₹2,50,000</span>
            <p style="margin:0 0 10px;font-size:12.5px;color:#64567C">Air-conditioned luxury banquet hall with 18ft clearance ceiling and imported chandeliers.</p>
            <div style="font-size:11.5px;color:#7A6F91;display:flex;gap:12px;margin-bottom:12px">
              <span>👥 Max 600 Guests</span>
              <span>📐 12,500 sq.ft</span>
            </div>
            <button class="btn btn-sm btn-ghost" data-act="biz-edit-listing-modal" data-space="Grand Ballroom">${ic('edit')} Edit Space</button>
          </div>

          <div style="background:#fff;padding:16px;border-radius:12px;border:1px solid rgba(226,218,242,0.9);box-shadow:0 2px 8px rgba(0,0,0,0.03)">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <b style="font-size:15px;color:#281448">Royal Lawn &amp; Pavilion</b>
              <span class="tag tag-green">Active</span>
            </div>
            <span style="font-size:18px;font-weight:800;color:#7C3AED;display:block;margin:6px 0">₹3,20,000</span>
            <p style="margin:0 0 10px;font-size:12.5px;color:#64567C">Lush manicured open lawn connected to a covered buffet dining pavilion.</p>
            <div style="font-size:11.5px;color:#7A6F91;display:flex;gap:12px;margin-bottom:12px">
              <span>👥 Max 800 Guests</span>
              <span>📐 18,000 sq.ft</span>
            </div>
            <button class="btn btn-sm btn-ghost" data-act="biz-edit-listing-modal" data-space="Royal Lawn & Pavilion">${ic('edit')} Edit Space</button>
          </div>

          <div style="background:#fff;padding:16px;border-radius:12px;border:1px solid rgba(226,218,242,0.9);box-shadow:0 2px 8px rgba(0,0,0,0.03)">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <b style="font-size:15px;color:#281448">Royal Catering Package</b>
              <span class="tag tag-green">Active</span>
            </div>
            <span style="font-size:18px;font-weight:800;color:#7C3AED;display:block;margin:6px 0">₹1,850 / Plate</span>
            <p style="margin:0 0 10px;font-size:12.5px;color:#64567C">Comprehensive 40+ dish spread including Delhi special live chaat, Mughlai and Continental.</p>
            <div style="font-size:11.5px;color:#7A6F91;display:flex;gap:12px;margin-bottom:12px">
              <span>🍲 Veg &amp; Non-Veg</span>
              <span>👨‍🍳 Live Kitchens</span>
            </div>
            <button class="btn btn-sm btn-ghost" data-act="biz-edit-listing-modal" data-space="Royal Catering Package">${ic('edit')} Edit Space</button>
          </div>
        </div>
      </div>
      `}
    </div>`;
  }

  /* ---------- Feature 2: Portfolio & Media Manager ---------- */
  function renderBizMedia(v, q) {
    const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
    const totalCount = photos.length;
    const liveCount = photos.filter(p => p.status === 'published' || p.status === 'live').length;
    const archivedCount = photos.filter(p => p.status === 'archived').length;
    const draftCount = photos.filter(p => p.status === 'draft').length;

    const rawCount = photos.filter(p => p.category === 'raw').length;
    const decorCount = photos.filter(p => p.category === 'decor').length;
    const peopleCount = photos.filter(p => p.category === 'people').length;

    // Filter by tab
    let list = photos;
    if (BIZ.photoTab === 'live') list = list.filter(p => p.status === 'published' || p.status === 'live');
    else if (BIZ.photoTab === 'archived') list = list.filter(p => p.status === 'archived');

    // Filter by category
    if (BIZ.photoCat !== 'all') list = list.filter(p => p.category === BIZ.photoCat);

    const isAllSelected = list.length > 0 && list.every(p => BIZ.selectedPhotos.has(p.id));

    return `
    <div>
      <div class="biz-media-header">
        <div>
          <h3 style="margin:0 0 4px;font-size:18px;color:#1f1435;font-weight:700">Photo Curation &amp; Gallery Management</h3>
          <p style="margin:0;font-size:12.5px;color:#64567C">Select which photographs appear on your public customer listing.</p>
        </div>
        <div class="biz-media-counter-badge">
          ${ic('check')} Showing <b>${liveCount}</b> of <b>${totalCount}</b> photos on Customer Page
        </div>
      </div>

      <!-- Filter Tabs & Category Pills -->
      <div class="biz-media-filters">
        <div class="biz-media-tabs">
          <button class="biz-media-tab-btn ${BIZ.photoTab === 'all' ? 'active' : ''}" data-act="biz-media-tab" data-tab="all">All Photos (${totalCount})</button>
          <button class="biz-media-tab-btn ${BIZ.photoTab === 'live' ? 'active' : ''}" data-act="biz-media-tab" data-tab="live">Live on Customer Page (${liveCount})</button>
          <button class="biz-media-tab-btn ${BIZ.photoTab === 'archived' ? 'active' : ''}" data-act="biz-media-tab" data-tab="archived">Archived (${archivedCount})</button>
        </div>

        <div class="biz-media-cat-pills">
          <button class="biz-cat-pill ${BIZ.photoCat === 'all' ? 'active' : ''}" data-act="biz-media-cat" data-cat="all">All Types</button>
          <button class="biz-cat-pill ${BIZ.photoCat === 'raw' ? 'active' : ''}" data-act="biz-media-cat" data-cat="raw">Raw Space (${rawCount})</button>
          <button class="biz-cat-pill ${BIZ.photoCat === 'decor' ? 'active' : ''}" data-act="biz-media-cat" data-cat="decor">After Decoration (${decorCount})</button>
          <button class="biz-cat-pill ${BIZ.photoCat === 'people' ? 'active' : ''}" data-act="biz-media-cat" data-cat="people">With Guests (${peopleCount})</button>
        </div>
      </div>

      <!-- Batch Actions Toolbar -->
      <div class="biz-media-toolbar">
        <div class="biz-batch-left">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer">
            <input type="checkbox" data-act="biz-select-all-photos" ${isAllSelected ? 'checked' : ''} style="width:18px;height:18px;accent-color:#3A1C6E">
            <span>Select All (${list.length})</span>
          </label>
          ${BIZ.selectedPhotos.size ? `<span style="font-size:12px;color:#7C3AED;font-weight:700">${BIZ.selectedPhotos.size} selected</span>` : ''}
        </div>
        <div class="biz-batch-actions">
          <button class="btn btn-sm btn-ghost" data-act="biz-batch-live" ${!BIZ.selectedPhotos.size ? 'disabled style="opacity:0.5"' : ''}>${ic('check')} Make Live</button>
          <button class="btn btn-sm btn-ghost" data-act="biz-batch-archive" ${!BIZ.selectedPhotos.size ? 'disabled style="opacity:0.5"' : ''}>${ic('undo')} Move to Archive</button>
          <button class="btn btn-sm btn-ghost text-danger" data-act="biz-batch-delete" ${!BIZ.selectedPhotos.size ? 'disabled style="opacity:0.5"' : ''}>${ic('trash')} Remove</button>
          <button class="biz-gold-btn" data-act="biz-upload-modal">${ic('plus')} Upload Photos</button>
        </div>
      </div>

      <!-- Photo Grid -->
      ${list.length ? `
      <div class="biz-photo-grid">
        ${list.map(p => {
          const isLive = p.status === 'published' || p.status === 'live';
          const isArchived = p.status === 'archived';
          const isSelected = BIZ.selectedPhotos.has(p.id);
          const catLabel = p.category === 'raw' ? 'Raw Space' : p.category === 'decor' ? 'After Decoration' : 'With Guests';

          return `
          <div class="biz-photo-card ${isSelected ? 'selected' : ''}">
            <div class="biz-photo-thumb-wrap" style="background-image:url('${D.img(p.url, 400)}')">
              <input type="checkbox" class="biz-photo-checkbox" data-act="biz-check-photo" data-id="${p.id}" ${isSelected ? 'checked' : ''}>
              <span class="biz-photo-badge ${isLive ? 'biz-badge-live' : isArchived ? 'biz-badge-archived' : 'biz-badge-draft'}">
                ${isLive ? `${ic('check')} Live` : isArchived ? 'Archived' : 'Draft'}
              </span>
            </div>
            <div class="biz-photo-body">
              <span class="biz-photo-cat-tag">${catLabel}</span>
              <h4 class="biz-photo-title" title="${esc(p.title)}">${esc(p.title)}</h4>
              <div class="biz-photo-meta">${p.size || '2.8 MB'} · ${p.uploadedAt || 'Nov 2026'}</div>
              <div class="biz-photo-actions">
                <button class="biz-photo-btn ${isLive ? 'biz-photo-btn-live' : ''}" data-act="biz-toggle-live" data-id="${p.id}" title="${isLive ? 'Hide from customer page' : 'Show to customers'}">
                  ${isLive ? 'Live on Site' : 'Make Live'}
                </button>
                <button class="biz-photo-btn" data-act="biz-toggle-archive" data-id="${p.id}">
                  ${isArchived ? 'Unarchive' : 'Archive'}
                </button>
                <button class="biz-photo-btn biz-photo-btn-danger" data-act="biz-delete-photo" data-id="${p.id}" title="Delete permanently">
                  ${ic('trash')}
                </button>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>` : `
      <div class="empty" style="padding:48px 20px">
        ${ic('image')}
        <p>No photos matched this filter.</p>
        <button class="biz-gold-btn" data-act="biz-upload-modal">${ic('plus')} Upload Photos</button>
      </div>`}
    </div>`;
  }

  /* ---------- Feature 1: Event Preview (See My Event) ---------- */
  function renderBizEventPreview(v) {
    const stage = BIZ.smeStage || 'decor';
    const guests = BIZ.smeGuests || 250;
    const lighting = BIZ.smeLighting || 'dusk';

    const rawPhoto = 'photo-1768851142332-75f3d1b47452';
    const decorPhoto = 'photo-1519741497674-611481863552';

    return `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;margin-bottom:16px">
        <div>
          <h3 style="margin:0 0 4px;font-size:18px;color:#1f1435;font-weight:700">Event Preview (See My Event)</h3>
          <p style="margin:0;font-size:12.5px;color:#64567C">Experience how prospective customers visualize ${esc(v.name)} across Raw, Dressed, and Celebration stages.</p>
        </div>
        <div class="biz-preview-tabs" style="margin:0">
          <button class="biz-prev-tab ${stage === 'raw' ? 'active' : ''}" data-act="biz-sme-stage" data-stage="raw">
            ${ic('camera')} 1. Raw Space
          </button>
          <button class="biz-prev-tab ${stage === 'decor' ? 'active' : ''}" data-act="biz-sme-stage" data-stage="decor">
            ${ic('sparkles')} 2. With Decoration
          </button>
          <button class="biz-prev-tab ${stage === 'people' ? 'active' : ''}" data-act="biz-sme-stage" data-stage="people">
            ${ic('users')} 3. With Guests
          </button>
        </div>
      </div>

      ${stage === 'raw' ? `
      <!-- STAGE 1: RAW PROPERTY WITH HOTSPOTS -->
      <div class="biz-hotspots-canvas" style="background-image:url('${D.img(rawPhoto, 1200)}')">
        <div class="biz-hotspot" style="top:42%;left:48%">
          <div class="biz-hotspot-pin">${ic('shield')}</div>
          <div class="biz-hotspot-tooltip">Grand Stage Platform · 40ft x 25ft clear span</div>
        </div>
        <div class="biz-hotspot" style="top:65%;left:25%">
          <div class="biz-hotspot-pin">${ic('utensils')}</div>
          <div class="biz-hotspot-tooltip">Dedicated Dining Hall · 3,500 sq.ft, dual buffet setup</div>
        </div>
        <div class="biz-hotspot" style="top:22%;left:75%">
          <div class="biz-hotspot-pin">${ic('sparkles')}</div>
          <div class="biz-hotspot-tooltip">Central Crystal Chandelier · 18ft clearance ceiling</div>
        </div>
        <div class="biz-hotspot" style="top:70%;left:82%">
          <div class="biz-hotspot-pin">${ic('pin')}</div>
          <div class="biz-hotspot-tooltip">Guest Arrival Foyer · Covered valet drop-off</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-top:16px">
        <div style="background:#f4eefc;padding:12px 14px;border-radius:10px;border:1px solid rgba(58,28,110,0.1)">
          <small style="color:#7A6F91;display:block;font-size:11px;font-weight:700">TOTAL CARPET AREA</small>
          <b style="font-size:15px;color:#281448">12,500 sq. ft.</b>
        </div>
        <div style="background:#f4eefc;padding:12px 14px;border-radius:10px;border:1px solid rgba(58,28,110,0.1)">
          <small style="color:#7A6F91;display:block;font-size:11px;font-weight:700">POWER BACKUP</small>
          <b style="font-size:15px;color:#281448">125 kVA Silent Genset</b>
        </div>
        <div style="background:#f4eefc;padding:12px 14px;border-radius:10px;border:1px solid rgba(58,28,110,0.1)">
          <small style="color:#7A6F91;display:block;font-size:11px;font-weight:700">VALET PARKING</small>
          <b style="font-size:15px;color:#281448">120 Car Capacity</b>
        </div>
        <div style="background:#f4eefc;padding:12px 14px;border-radius:10px;border:1px solid rgba(58,28,110,0.1)">
          <small style="color:#7A6F91;display:block;font-size:11px;font-weight:700">BRIDAL ROOMS</small>
          <b style="font-size:15px;color:#281448">2 Dedicated AC Suites</b>
        </div>
      </div>
      ` : stage === 'decor' ? `
      <!-- STAGE 2: SWEEP COMPARISON SLIDER -->
      <div style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <span style="font-size:13px;color:#281448;font-weight:700">Drag slider left/right to reveal before &amp; after wedding decoration:</span>
        <div style="display:flex;gap:6px">
          <span class="chip" style="background:#F3E8FF;color:#6D28D9;font-weight:600">Crimson Royal</span>
          <span class="chip" style="background:#FFFBEB;color:#B45309;font-weight:600">Marigold Amber</span>
          <span class="chip" style="background:#ECFDF5;color:#047857;font-weight:600">Ivory Floral Mandap</span>
        </div>
      </div>
      <div class="biz-sweep-wrap" id="biz-sweep-container">
        <div class="biz-sweep-layer biz-sweep-before" style="background-image:url('${D.img(decorPhoto, 1200)}')"></div>
        <div class="biz-sweep-layer biz-sweep-after" id="biz-sweep-reveal" style="width:${BIZ.smeSweep}%;background-image:url('${D.img(rawPhoto, 1200)}')"></div>
        <div class="biz-sweep-divider" id="biz-sweep-bar" style="left:${BIZ.smeSweep}%">
          <div class="biz-sweep-handle">↔</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;background:#f9f7fd;padding:12px 16px;border-radius:10px;border:1px solid rgba(226,218,242,0.8)">
        <div>
          <b style="font-size:14px;color:#281448">VivahKart Signature Transformation</b>
          <p style="margin:2px 0 0;font-size:12px;color:#7A6F91">Includes Mandap pillars, entrance floral arch, stage ambient uplighting and 30 banquet tables.</p>
        </div>
        <span class="tag tag-gold" style="font-size:13px;padding:6px 12px">Package Value: ₹1,50,000</span>
      </div>
      ` : `
      <!-- STAGE 3: WITH PEOPLE / CELEBRATION FLOOR PLAN -->
      <div class="biz-stage3-controls">
        <div class="biz-slider-control">
          <span style="font-size:13px;font-weight:700;color:#281448">Expected Guests:</span>
          <input type="range" min="100" max="800" step="25" value="${guests}" data-input="biz-guests-slider">
          <b style="font-size:15px;color:#7C3AED;min-width:70px" id="biz-guest-label">${guests} Guests</b>
        </div>
        <div class="biz-lighting-toggle">
          <button class="biz-light-btn ${lighting === 'day' ? 'active' : ''}" data-act="biz-sme-lighting" data-lighting="day">${ic('sun')} Day</button>
          <button class="biz-light-btn ${lighting === 'dusk' ? 'active' : ''}" data-act="biz-sme-lighting" data-lighting="dusk">${ic('sparkles')} Dusk</button>
          <button class="biz-light-btn ${lighting === 'night' ? 'active' : ''}" data-act="biz-sme-lighting" data-lighting="night">${ic('moon')} Night</button>
        </div>
      </div>

      <div class="biz-floorplan-box" style="background:${lighting === 'night' ? '#180e2b' : lighting === 'dusk' ? '#24143d' : '#fcfaff'};color:${lighting === 'day' ? '#281448' : '#ffffff'};transition:background 0.3s ease">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <div>
            <h4 style="margin:0 0 2px;font-size:15px">Interactive Venue Guest Flow · ${guests} Guests</h4>
            <small style="color:${lighting === 'day' ? '#7A6F91' : '#c3b6dd'}">Dynamic seating layout &amp; zone occupancy distribution</small>
          </div>
          <span class="tag tag-green">Capacity: Comfortable (Max 800)</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px">
          <div style="background:${lighting === 'day' ? '#ffffff' : 'rgba(255,255,255,0.08)'};padding:10px;border-radius:8px;border:1px solid rgba(226,218,242,0.4)">
            <small style="font-size:10.5px;text-transform:uppercase;font-weight:700">Mandap &amp; Stage</small>
            <b style="display:block;font-size:16px;margin:2px 0">${Math.round(guests * 0.30)}</b>
            <span style="font-size:11px;color:#10B981">30% occupancy</span>
          </div>
          <div style="background:${lighting === 'day' ? '#ffffff' : 'rgba(255,255,255,0.08)'};padding:10px;border-radius:8px;border:1px solid rgba(226,218,242,0.4)">
            <small style="font-size:10.5px;text-transform:uppercase;font-weight:700">Banquet Dining</small>
            <b style="display:block;font-size:16px;margin:2px 0">${Math.round(guests * 0.40)}</b>
            <span style="font-size:11px;color:#10B981">${Math.ceil(guests * 0.04)} Tables (40%)</span>
          </div>
          <div style="background:${lighting === 'day' ? '#ffffff' : 'rgba(255,255,255,0.08)'};padding:10px;border-radius:8px;border:1px solid rgba(226,218,242,0.4)">
            <small style="font-size:10.5px;text-transform:uppercase;font-weight:700">Social Lounge</small>
            <b style="display:block;font-size:16px;margin:2px 0">${Math.round(guests * 0.22)}</b>
            <span style="font-size:11px;color:#10B981">22% occupancy</span>
          </div>
          <div style="background:${lighting === 'day' ? '#ffffff' : 'rgba(255,255,255,0.08)'};padding:10px;border-radius:8px;border:1px solid rgba(226,218,242,0.4)">
            <small style="font-size:10.5px;text-transform:uppercase;font-weight:700">Welcome Foyer</small>
            <b style="display:block;font-size:16px;margin:2px 0">${Math.round(guests * 0.08)}</b>
            <span style="font-size:11px;color:#10B981">8% arrival flow</span>
          </div>
        </div>

        <!-- SVG Bird's-Eye Floor Plan -->
        <div style="width:100%;height:220px;border-radius:10px;background:${lighting === 'day' ? '#f4eefc' : 'rgba(0,0,0,0.25)'};display:flex;align-items:center;justify-content:center;overflow:hidden">
          <svg viewBox="0 0 700 220" style="width:100%;height:100%">
            <!-- Mandap Area -->
            <rect x="30" y="30" width="180" height="160" rx="8" fill="${lighting === 'day' ? '#E9D5FF' : '#4C1D95'}" stroke="#A855F7" stroke-width="2"/>
            <text x="120" y="55" text-anchor="middle" fill="${lighting === 'day' ? '#581C87' : '#E9D5FF'}" font-size="12" font-weight="700">MANDAP &amp; STAGE</text>
            <circle cx="120" cy="115" r="30" fill="none" stroke="#F59E0B" stroke-width="2" stroke-dasharray="4"/>
            <text x="120" y="120" text-anchor="middle" fill="#F59E0B" font-size="11" font-weight="700">Holy Fire / Havan</text>

            <!-- Dining Tables -->
            <rect x="250" y="30" width="280" height="160" rx="8" fill="${lighting === 'day' ? '#D1FAE5' : '#064E3B'}" stroke="#10B981" stroke-width="2"/>
            <text x="390" y="55" text-anchor="middle" fill="${lighting === 'day' ? '#065F46' : '#A7F3D0'}" font-size="12" font-weight="700">BANQUET DINING WING</text>
            <!-- 6 Round Tables -->
            <circle cx="300" cy="95" r="16" fill="${lighting === 'day' ? '#A7F3D0' : '#047857'}"/>
            <circle cx="360" cy="95" r="16" fill="${lighting === 'day' ? '#A7F3D0' : '#047857'}"/>
            <circle cx="420" cy="95" r="16" fill="${lighting === 'day' ? '#A7F3D0' : '#047857'}"/>
            <circle cx="480" cy="95" r="16" fill="${lighting === 'day' ? '#A7F3D0' : '#047857'}"/>
            <circle cx="330" cy="145" r="16" fill="${lighting === 'day' ? '#A7F3D0' : '#047857'}"/>
            <circle cx="450" cy="145" r="16" fill="${lighting === 'day' ? '#A7F3D0' : '#047857'}"/>

            <!-- Foyer & Lounge -->
            <rect x="560" y="30" width="110" height="160" rx="8" fill="${lighting === 'day' ? '#FEF3C7' : '#78350F'}" stroke="#F59E0B" stroke-width="2"/>
            <text x="615" y="55" text-anchor="middle" fill="${lighting === 'day' ? '#92400E' : '#FDE68A'}" font-size="11" font-weight="700">FOYER</text>
            <text x="615" y="115" text-anchor="middle" fill="${lighting === 'day' ? '#B45309' : '#FDE68A'}" font-size="10">Valet &amp; Welcome</text>
          </svg>
        </div>
      </div>
      `}
    </div>`;
  }

  /* ---------- Bookings Page (Full Filterable Table with Accept/Decline) ---------- */
  function renderBizBookings(v) {
    const filter = BIZ.bookingsFilter || 'all';
    const allB = getBizBookings(v && v.id);
    let list = allB;
    if (filter !== 'all') {
      list = list.filter(b => b.status.toLowerCase() === filter);
    }
    if (BIZ.searchQuery) {
      list = list.filter(b =>
        b.code.toLowerCase().includes(BIZ.searchQuery) ||
        b.customer.toLowerCase().includes(BIZ.searchQuery) ||
        b.event.toLowerCase().includes(BIZ.searchQuery)
      );
    }

    const allCount = allB.length;
    const pendCount = allB.filter(b => b.status === 'Pending').length;
    const confCount = allB.filter(b => b.status === 'Confirmed').length;
    const compCount = allB.filter(b => b.status === 'Completed').length;
    const cancCount = allB.filter(b => b.status === 'Cancelled').length;

    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Bookings Ledger</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Track customer reservations, review new requests, and accept bookings.</p>
        </div>
        <div class="biz-subnav-tabs" style="margin:0">
          <button class="biz-subnav-tab ${filter === 'all' ? 'active' : ''}" data-act="biz-bookings-filter" data-filter="all">All (${allCount})</button>
          <button class="biz-subnav-tab ${filter === 'pending' ? 'active' : ''}" data-act="biz-bookings-filter" data-filter="pending">Pending (${pendCount})</button>
          <button class="biz-subnav-tab ${filter === 'confirmed' ? 'active' : ''}" data-act="biz-bookings-filter" data-filter="confirmed">Confirmed (${confCount})</button>
          <button class="biz-subnav-tab ${filter === 'completed' ? 'active' : ''}" data-act="biz-bookings-filter" data-filter="completed">Completed (${compCount})</button>
          <button class="biz-subnav-tab ${filter === 'cancelled' ? 'active' : ''}" data-act="biz-bookings-filter" data-filter="cancelled">Cancelled (${cancCount})</button>
        </div>
      </div>

      <div class="biz-tbl-scroll" style="margin-top:16px">
        <table class="biz-table">
          <thead>
            <tr>
              <th>Booking ID</th>
              <th>Customer</th>
              <th>Event</th>
              <th>Date &amp; Time</th>
              <th>Guests</th>
              <th>Total Value</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(b => `
              <tr>
                <td>
                  <div class="biz-booking-id-cell">
                    <div class="biz-booking-thumb" style="background-image:url('${D.img(b.thumb, 100)}')"></div>
                    <span class="biz-booking-code">${b.code}</span>
                  </div>
                </td>
                <td><b>${esc(b.customer)}</b></td>
                <td>${esc(b.event)}</td>
                <td>${esc(b.date)}</td>
                <td>${b.guests}</td>
                <td><b>${inr(b.value)}</b></td>
                <td><span class="biz-status-pill ${b.status === 'Confirmed' ? 'biz-pill-confirmed' : b.status === 'Pending' ? 'biz-pill-pending' : 'biz-pill-completed'}">${b.status}</span></td>
                <td>
                  <div style="display:flex;gap:6px;align-items:center">
                    <button class="biz-tbl-action" data-act="biz-view-booking" data-id="${b.id}">View Details</button>
                    ${b.status === 'Pending' ? `
                      <button class="btn btn-sm btn-primary" style="background:#10B981;border-color:#10B981;padding:4px 10px;font-size:11px" data-act="biz-accept-booking" data-id="${b.id}">Accept</button>
                      <button class="btn btn-sm btn-ghost text-danger" style="padding:4px 8px;font-size:11px" data-act="biz-decline-booking" data-id="${b.id}">Decline</button>
                    ` : ''}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  }

  /* ---------- Calendar & Availability Page ---------- */
  function renderBizCalendar(v) {
    const bookedDays = [10, 15, 20, 28];
    const pendingDays = [18];
    const blockedDays = BIZ.blockedDates || new Set([4]);

    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Calendar &amp; Availability</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Click any available date to block it for maintenance or private events.</p>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <span class="tag tag-green">Auto-Sync Enabled</span>
          <b style="color:#281448;font-size:15px">December 2025</b>
        </div>
      </div>

      <!-- Quick Legend & Status Summary -->
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin:12px 0 16px;background:#f9f7fd;padding:12px 16px;border-radius:10px;border:1px solid rgba(226,218,242,0.8)">
        <div style="display:flex;align-items:center;gap:6px;font-size:12px">
          <span style="width:12px;height:12px;border-radius:3px;background:#ECFDF5;border:1px solid #10B981"></span>
          <b>${bookedDays.length} Booked</b>
        </div>
        <div style="display:flex;align-items:center;gap:6px;font-size:12px">
          <span style="width:12px;height:12px;border-radius:3px;background:#FFFBEB;border:1px solid #F59E0B"></span>
          <b>${pendingDays.length} Pending Enquiry</b>
        </div>
        <div style="display:flex;align-items:center;gap:6px;font-size:12px">
          <span style="width:12px;height:12px;border-radius:3px;background:#FEF2F2;border:1px solid #EF4444"></span>
          <b>${blockedDays.size} Blocked for Maintenance</b>
        </div>
        <div style="display:flex;align-items:center;gap:6px;font-size:12px">
          <span style="width:12px;height:12px;border-radius:3px;background:#ffffff;border:1px solid #CBD5E1"></span>
          <b>${31 - bookedDays.length - pendingDays.length - blockedDays.size} Available</b>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:10px;text-align:center">
        ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<div style="font-size:11.5px;font-weight:700;color:#7A6F91;padding:8px 0;text-transform:uppercase">${d}</div>`).join('')}
        ${Array.from({length:31}, (_, i) => {
          const day = i + 1;
          const isBooked = bookedDays.includes(day);
          const isPending = pendingDays.includes(day);
          const isBlocked = blockedDays.has(day);

          let cls = 'biz-cal-avail';
          let tag = '<span class="biz-cal-tag" style="color:#10B981">Available</span>';

          if (isBooked) {
            cls = 'biz-cal-booked';
            tag = '<span class="biz-cal-tag" style="color:#047857">Confirmed</span>';
          } else if (isPending) {
            cls = 'biz-cal-pending';
            tag = '<span class="biz-cal-tag" style="color:#B45309">Pending</span>';
          } else if (isBlocked) {
            cls = 'biz-cal-blocked';
            tag = '<span class="biz-cal-tag" style="color:#B91C1C">Blocked</span>';
          }

          return `
          <div class="biz-cal-day ${cls}" data-act="biz-toggle-date" data-day="${day}" title="Click to block or unblock date">
            <span>${day}</span>
            ${tag}
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  /* ---------- Earnings & Payouts Page ---------- */
  function renderBizEarnings(v) {
    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Earnings &amp; Settlements</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Bank settlements processed via Razorpay Route directly to your verified current account.</p>
        </div>
        <button class="biz-gold-btn" data-act="biz-download-invoice" data-id="8841">${ic('download')} Download GST Invoice</button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:16px 0 24px">
        <div class="biz-kpi-card biz-kpi-mint">
          <small style="font-size:11px;color:#065F46;font-weight:700">TOTAL EARNINGS (THIS MONTH)</small>
          <span style="font-size:24px;font-weight:800;color:#065F46;display:block;margin:4px 0">₹3,80,000</span>
          <span style="font-size:12px;color:#047857">↑ 18% vs last month</span>
        </div>
        <div class="biz-kpi-card biz-kpi-lavender">
          <small style="font-size:11px;color:#6D28D9;font-weight:700">NEXT SCHEDULED PAYOUT</small>
          <span style="font-size:24px;font-weight:800;color:#6D28D9;display:block;margin:4px 0">₹1,20,000</span>
          <span style="font-size:12px;color:#7C3AED">Due on 01 Dec 2026</span>
        </div>
        <div class="biz-kpi-card biz-kpi-blue">
          <small style="font-size:11px;color:#4338CA;font-weight:700">LIFETIME GROSS EARNINGS</small>
          <span style="font-size:24px;font-weight:800;color:#4338CA;display:block;margin:4px 0">₹14,50,000</span>
          <span style="font-size:12px;color:#4338CA">12 verified wedding bookings</span>
        </div>
        <div class="biz-kpi-card biz-kpi-amber">
          <small style="font-size:11px;color:#B45309;font-weight:700">PLATFORM COMMISSION</small>
          <span style="font-size:24px;font-weight:800;color:#B45309;display:block;margin:4px 0">0% for Verified Pilot</span>
          <span style="font-size:12px;color:#D97706">Pilot promotional waiver active</span>
        </div>
      </div>

      <!-- Bank Account Details Card -->
      <div style="background:#f9f7fd;padding:16px 20px;border-radius:12px;border:1px solid rgba(226,218,242,0.8);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:24px">
        <div>
          <b style="font-size:14px;color:#281448">Registered Payout Bank Account</b>
          <p style="margin:2px 0 0;font-size:12px;color:#64567C">HDFC Bank · Current A/C •••• 4091 · IFSC: HDFC0001042 · South Extension Branch</p>
        </div>
        <span class="tag tag-green">${ic('check')} Verified for Automated Route Settlements</span>
      </div>

      <div>
        <h4 style="margin:0 0 12px;font-size:15px;color:#281448">Recent Settlements &amp; Invoices</h4>
        <div class="biz-tbl-scroll">
          <table class="biz-table">
            <thead>
              <tr>
                <th>Payout ID</th>
                <th>Period / Event</th>
                <th>Gross Amount</th>
                <th>TDS (1%)</th>
                <th>Net Settlement</th>
                <th>Settlement Bank</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>VKP#8841</b></td>
                <td>Nov 2025 Advance Payout</td>
                <td>₹1,20,000</td>
                <td>₹1,200</td>
                <td><b>₹1,18,800</b></td>
                <td>HDFC Bank •••• 4091</td>
                <td><span class="biz-status-pill biz-pill-confirmed">Settled</span></td>
                <td><button class="biz-tbl-action" data-act="biz-download-invoice" data-id="8841">Download Invoice</button></td>
              </tr>
              <tr>
                <td><b>VKP#8840</b></td>
                <td>Oct 2025 Balance Clearance</td>
                <td>₹2,60,000</td>
                <td>₹2,600</td>
                <td><b>₹2,57,400</b></td>
                <td>HDFC Bank •••• 4091</td>
                <td><span class="biz-status-pill biz-pill-confirmed">Settled</span></td>
                <td><button class="biz-tbl-action" data-act="biz-download-invoice" data-id="8840">Download Invoice</button></td>
              </tr>
              <tr>
                <td><b>VKP#8839</b></td>
                <td>Sep 2025 Payout Settlement</td>
                <td>₹1,80,000</td>
                <td>₹1,800</td>
                <td><b>₹1,78,200</b></td>
                <td>HDFC Bank •••• 4091</td>
                <td><span class="biz-status-pill biz-pill-confirmed">Settled</span></td>
                <td><button class="biz-tbl-action" data-act="biz-download-invoice" data-id="8839">Download Invoice</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
  }

  /* ---------- Reviews & Feedback Page ---------- */
  function renderBizReviews(v) {
    const reviews = [
      {
        id: 'rev-1',
        author: 'Pooja & Kunal Malhotra',
        date: 'Wedding Event · Nov 2026',
        rating: 5,
        text: `${v.name} looked even better in real life than on See My Event! The setup was immaculate and the staff was extremely courteous throughout our wedding night.`
      },
      {
        id: 'rev-2',
        author: 'Amit & Simran Gupta',
        date: 'Engagement Celebration · Oct 2026',
        rating: 5,
        text: 'The dining hall arrangements and catering were top-notch. Our 200 guests loved the live chaat counters and the central chandelier created gorgeous photographic lighting.'
      },
      {
        id: 'rev-3',
        author: 'Neha & Varun Sharma',
        date: 'Reception Night · Sep 2026',
        rating: 4,
        text: 'Great venue with spacious banquet hall. Valet parking handled 140 cars seamlessly during peak arrival rush. Highly recommended for Delhi weddings.'
      }
    ];

    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Customer Reviews &amp; Testimonials</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Verified feedback from couples and families who booked celebrations at ${esc(v.name)}.</p>
        </div>
        <span class="tag tag-gold" style="font-size:14px">★ 4.8 / 5.0 (1,240 Verified Reviews)</span>
      </div>

      <!-- Rating Breakdown Bar -->
      <div style="background:#f9f7fd;padding:16px;border-radius:12px;border:1px solid rgba(226,218,242,0.8);display:flex;gap:24px;align-items:center;flex-wrap:wrap;margin:14px 0 20px">
        <div style="text-align:center;min-width:110px">
          <div style="font-size:36px;font-weight:800;color:#281448;line-height:1">4.8</div>
          <div style="color:#D97706;font-size:16px;margin:4px 0">★★★★★</div>
          <small style="color:#7A6F91;font-size:11px">1,240 Reviews</small>
        </div>
        <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;align-items:center;gap:8px;font-size:12px">
            <span style="width:30px">5 ★</span>
            <div style="flex:1;height:8px;background:#E5E7EB;border-radius:999px;overflow:hidden">
              <div style="width:88%;height:100%;background:#10B981"></div>
            </div>
            <span style="width:30px;color:#7A6F91">88%</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;font-size:12px">
            <span style="width:30px">4 ★</span>
            <div style="flex:1;height:8px;background:#E5E7EB;border-radius:999px;overflow:hidden">
              <div style="width:9%;height:100%;background:#3B82F6"></div>
            </div>
            <span style="width:30px;color:#7A6F91">9%</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;font-size:12px">
            <span style="width:30px">3 ★</span>
            <div style="flex:1;height:8px;background:#E5E7EB;border-radius:999px;overflow:hidden">
              <div style="width:2%;height:100%;background:#F59E0B"></div>
            </div>
            <span style="width:30px;color:#7A6F91">2%</span>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px">
        ${reviews.map(r => `
          <div style="background:#fff;padding:18px;border-radius:12px;border:1px solid rgba(226,218,242,0.8);box-shadow:0 2px 6px rgba(0,0,0,0.02)">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <b style="font-size:14.5px;color:#281448">${esc(r.author)}</b>
              <span style="color:#D97706;font-weight:700">★ ${r.rating}.0</span>
            </div>
            <p style="margin:0 0 8px;font-size:13px;color:#4B3E65;line-height:1.45">"${esc(r.text)}"</p>
            <small style="color:#7A6F91;display:block;margin-bottom:8px">${esc(r.date)}</small>

            ${BIZ.reviewsReplies[r.id] ? `
              <div class="biz-review-reply">
                <b>${esc(v.name)} (Business Response):</b>
                <p style="margin:4px 0 0">${esc(BIZ.reviewsReplies[r.id])}</p>
              </div>
            ` : `
              <div style="margin-top:10px;display:flex;gap:8px">
                <input type="text" id="reply-inp-${r.id}" placeholder="Write an official business response..." style="flex:1;padding:6px 12px;border:1px solid rgba(220,214,235,0.9);border-radius:6px;font-size:12px;outline:none">
                <button class="btn btn-sm btn-ghost" data-act="biz-reply-review" data-id="${r.id}">Post Reply</button>
              </div>
            `}
          </div>
        `).join('')}
      </div>
    </div>`;
  }

  /* ---------- Promotions & Boost Campaigns Page ---------- */
  function renderBizPromotions(v) {
    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Promotions &amp; Seasonal Offers</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Attract high-intent Delhi NCR couples looking for auspicious wedding dates.</p>
        </div>
        <button class="biz-gold-btn" data-act="biz-create-promo-modal">${ic('plus')} Create New Offer</button>
      </div>

      <div class="biz-boost-banner" style="margin:16px 0 24px">
        <div>
          <h3 class="biz-boost-title">VivahKart Prime Placement</h3>
          <p class="biz-boost-sub">Featured in top 3 search results across Delhi NCR with Verified Gold badge and 3x enquiry boost.</p>
        </div>
        <div>
          <button class="biz-gold-pill" data-act="biz-boost">Activate Boost Now →</button>
        </div>
      </div>

      <div>
        <h4 style="margin:0 0 12px;font-size:15px;color:#281448">Active Promotional Campaigns</h4>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${BIZ.promotions.map(p => `
            <div style="background:#fff;padding:16px;border-radius:12px;border:1px solid rgba(226,218,242,0.8);display:flex;justify-content:space-between;align-items:center;gap:14px">
              <div>
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                  <b style="font-size:14.5px;color:#281448">${esc(p.title)}</b>
                  <span class="tag tag-gold">${esc(p.tag)}</span>
                </div>
                <p style="margin:0;font-size:12.5px;color:#64567C">${esc(p.desc)}</p>
              </div>
              <div style="display:flex;align-items:center;gap:12px">
                <span style="font-size:12px;font-weight:700;color:${p.active ? '#10B981' : '#6B7280'}">${p.active ? 'Active' : 'Paused'}</span>
                <label class="biz-toggle-switch">
                  <input type="checkbox" ${p.active ? 'checked' : ''} data-act="biz-toggle-promo" data-id="${p.id}">
                  <span class="biz-toggle-slider"></span>
                </label>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>`;
  }

  /* ---------- Analytics & Performance Breakdown Page ---------- */
  function renderBizAnalytics(v) {
    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Business Analytics &amp; Conversion</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Track enquiry velocity, profile views, and guest engagement across Delhi NCR.</p>
        </div>
        <select class="biz-select-sm" aria-label="Select period">
          <option>Past 30 Days</option>
          <option>Past Quarter</option>
          <option>Year 2025–2026</option>
        </select>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin:16px 0 24px">
        <div class="biz-kpi-card biz-kpi-blue">
          <small style="font-weight:700;color:#4338CA">LISTING VIEWS</small>
          <span style="font-size:24px;font-weight:800;color:#4338CA;display:block;margin:4px 0">4,280</span>
          <span style="font-size:11.5px;color:#059669">↑ 24% this week</span>
        </div>
        <div class="biz-kpi-card biz-kpi-mint">
          <small style="font-weight:700;color:#065F46">SEE MY EVENT CLICKS</small>
          <span style="font-size:24px;font-weight:800;color:#065F46;display:block;margin:4px 0">1,420</span>
          <span style="font-size:11.5px;color:#059669">↑ 33% high intent</span>
        </div>
        <div class="biz-kpi-card biz-kpi-lavender">
          <small style="font-weight:700;color:#6D28D9">CONVERSION RATE</small>
          <span style="font-size:24px;font-weight:800;color:#6D28D9;display:block;margin:4px 0">28.4%</span>
          <span style="font-size:11.5px;color:#6D28D9">Industry average 12%</span>
        </div>
        <div class="biz-kpi-card biz-kpi-amber">
          <small style="font-weight:700;color:#B45309">AVERAGE BOOKING VALUE</small>
          <span style="font-size:24px;font-weight:800;color:#B45309;display:block;margin:4px 0">₹2,15,000</span>
          <span style="font-size:11.5px;color:#B45309">Delhi NCR average</span>
        </div>
      </div>

      <!-- Funnel Visualization -->
      <div style="background:#f9f7fd;padding:20px;border-radius:12px;border:1px solid rgba(226,218,242,0.8);margin-bottom:20px">
        <h4 style="margin:0 0 14px;font-size:14.5px;color:#281448">Client Booking Funnel</h4>
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:140px;background:#fff;padding:12px;border-radius:8px;border:1px solid rgba(226,218,242,0.8)">
            <small style="font-size:11px;color:#7A6F91;font-weight:700">1. IMPRESSIONS</small>
            <b style="display:block;font-size:18px;color:#281448;margin:2px 0">18,400</b>
            <span style="font-size:11px;color:#7A6F91">Search results</span>
          </div>
          <div style="flex:1;min-width:140px;background:#fff;padding:12px;border-radius:8px;border:1px solid rgba(226,218,242,0.8)">
            <small style="font-size:11px;color:#7A6F91;font-weight:700">2. VENUE VISITS</small>
            <b style="display:block;font-size:18px;color:#4338CA;margin:2px 0">4,280</b>
            <span style="font-size:11px;color:#10B981">23% CTR</span>
          </div>
          <div style="flex:1;min-width:140px;background:#fff;padding:12px;border-radius:8px;border:1px solid rgba(226,218,242,0.8)">
            <small style="font-size:11px;color:#7A6F91;font-weight:700">3. SEE MY EVENT</small>
            <b style="display:block;font-size:18px;color:#7C3AED;margin:2px 0">1,420</b>
            <span style="font-size:11px;color:#10B981">33% 3D views</span>
          </div>
          <div style="flex:1;min-width:140px;background:#fff;padding:12px;border-radius:8px;border:1px solid rgba(226,218,242,0.8)">
            <small style="font-size:11px;color:#7A6F91;font-weight:700">4. ENQUIRIES</small>
            <b style="display:block;font-size:18px;color:#D97706;margin:2px 0">148</b>
            <span style="font-size:11px;color:#10B981">10% enquiry rate</span>
          </div>
          <div style="flex:1;min-width:140px;background:#fff;padding:12px;border-radius:8px;border:1px solid rgba(226,218,242,0.8)">
            <small style="font-size:11px;color:#7A6F91;font-weight:700">5. CONFIRMED</small>
            <b style="display:block;font-size:18px;color:#059669;margin:2px 0">12</b>
            <span style="font-size:11px;color:#10B981">8% conversion</span>
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ---------- Support & Business RM Hub Page ---------- */
  function renderBizSupport(v) {
    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">VivahKart Business Support</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Dedicated VivahKart relationship managers helping you maximize bookings and manage events smoothly.</p>
        </div>
      </div>

      <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;background:#f9f7fd;padding:20px;border-radius:12px;border:1px solid rgba(226,218,242,0.8);margin:14px 0 24px">
        <div class="biz-help-avatar-wrap" style="background-image:url('${D.img(D.PHOTOS.supportAvatar, 200)}')"></div>
        <div>
          <h3 style="margin:0 0 4px;font-size:16px;color:#281448">Priya Verma · Senior Business Success Manager</h3>
          <p style="margin:0 0 10px;font-size:13px;color:#64567C">Assigned to ${esc(v.name)}. Available 7 days a week, 9:00 AM – 8:00 PM IST.</p>
          <button class="biz-gold-btn" data-act="biz-contact-support">Call Helpline: ${CALL_NO}</button>
        </div>
      </div>

      <div class="biz-support-grid">
        <!-- Create Ticket Form -->
        <div style="background:#fff;padding:18px;border-radius:12px;border:1px solid rgba(226,218,242,0.8)">
          <h4 style="margin:0 0 12px;font-size:15px;color:#281448">Raise a Business Request</h4>
          <form data-form="biz-create-ticket" style="display:flex;flex-direction:column;gap:10px">
            <label class="field">Subject<input name="subject" required placeholder="Brief description of the request"></label>
            <label class="field">Category<select name="category">
              <option value="Payout & Invoicing">Payout &amp; Invoicing</option>
              <option value="Listing Update">Listing / Photos Update</option>
              <option value="Customer Dispute">Customer Inquiry / Dispute</option>
              <option value="Technical Support">Technical Support</option>
            </select></label>
            <label class="field">Details<textarea name="details" rows="3" required placeholder="Explain your query in detail..."></textarea></label>
            <button class="biz-gold-btn" type="submit" style="align-self:flex-start">Submit Ticket</button>
          </form>
        </div>

        <!-- Active Tickets List -->
        <div style="background:#fff;padding:18px;border-radius:12px;border:1px solid rgba(226,218,242,0.8)">
          <h4 style="margin:0 0 12px;font-size:15px;color:#281448">Recent Support Tickets</h4>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${BIZ.tickets.map(t => `
              <div style="padding:12px;border-radius:8px;background:#f9f7fd;border:1px solid rgba(226,218,242,0.8)">
                <div style="display:flex;justify-content:space-between;margin-bottom:4px">
                  <b style="font-size:13px;color:#281448">${esc(t.id)} · ${esc(t.category)}</b>
                  <span class="tag ${t.status === 'Resolved' ? 'tag-green' : 'tag-gold'}">${esc(t.status)}</span>
                </div>
                <p style="margin:0 0 4px;font-size:12px;color:#4B3E65">${esc(t.subject)}</p>
                <small style="color:#7A6F91">${esc(t.date)}</small>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ---------- Settings & Business Profile Page ---------- */
  function renderBizSettings(v) {
    return `
    <div class="biz-card">
      <div class="biz-card-head">
        <div>
          <h2 style="margin:0 0 4px;font-size:20px;font-weight:800;color:#1f1435">Business Settings &amp; Profile</h2>
          <p style="margin:0;font-size:12.5px;color:#64567C">Manage registered venue details, GSTIN, and notification alerts.</p>
        </div>
      </div>

      <div style="max-width:680px;display:flex;flex-direction:column;gap:14px;margin-top:14px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label class="field">Business Registered Entity<input value="${esc(v.name)} Pvt. Ltd." readonly></label>
          <label class="field">Display Venue Name<input value="${esc(v.name)}" readonly></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label class="field">Registered Category<input value="${esc((D.CATEGORIES.find(c => c.id === v.cat) || {}).name || v.cat)}" readonly></label>
          <label class="field">Operational City<input value="${esc(v.locality)}, Delhi NCR" readonly></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label class="field">Contact Person<input value="${esc(v.name)} Manager" readonly></label>
          <label class="field">Registered GSTIN<input value="07AAAAA0000A1Z5" readonly></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <label class="field">PAN Number<input value="AAAAA0000A" readonly></label>
          <label class="field">Settlement Bank IFSC<input value="HDFC0001042" readonly></label>
        </div>

        <h4 style="margin:10px 0 2px;font-size:14px;color:#281448">Notification Preferences</h4>
        <div style="display:flex;flex-direction:column;gap:8px;background:#f9f7fd;padding:14px;border-radius:10px;border:1px solid rgba(226,218,242,0.8)">
          <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer">
            <input type="checkbox" checked style="accent-color:#3A1C6E">
            <span>Send instant SMS alert when a new booking request is received</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer">
            <input type="checkbox" checked style="accent-color:#3A1C6E">
            <span>Send WhatsApp notification when customer approves wedding Blueprint</span>
          </label>
          <label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer">
            <input type="checkbox" checked style="accent-color:#3A1C6E">
            <span>Email monthly earnings and GST tax invoice statements</span>
          </label>
        </div>

        <button class="biz-gold-btn" style="align-self:flex-start;margin-top:6px" data-act="biz-save-settings">Save Changes</button>
      </div>
    </div>`;
  }

  // Interactive handler for sweep slider on See My Event stage 2
  if (typeof window !== 'undefined') {
    window.updateBizSweep = function(val) {
      BIZ.smeSweep = val;
      const rev = document.getElementById('biz-sweep-reveal');
      const bar = document.getElementById('biz-sweep-bar');
      if (rev) rev.style.width = val + '%';
      if (bar) bar.style.left = val + '%';
    };
    window.updateBizGuests = function(val) {
      BIZ.smeGuests = parseInt(val, 10);
      const lbl = document.getElementById('biz-guest-label');
      if (lbl) lbl.textContent = val + ' Guests';
      render();
    };
  }

  function pageEvent(slug, q) {
    const evt = resolveEvent(slug);
    if (!evt) return notFound();
    if (!S.cart.eventNames) S.cart.eventNames = {};
    if (S.cart.event.type !== evt.label) {
      const prevEvt = resolveEvent(S.cart.event.type);
      if (prevEvt && S.cart.event.name) S.cart.eventNames[prevEvt.slug] = S.cart.event.name;
      S.cart.event.type = evt.label;
      S.cart.event.name = S.cart.eventNames[evt.slug] || '';
      if (!S.cart.items.length || (prevEvt && prevEvt.slug !== evt.slug && !S.cart.event.gc)) {
        S.cart.event.guests = evt.defaultGuests || GUEST_DEFAULT[evt.label] || 150;
        S.cart.event.budget = suggestBudget(evt.label, S.cart.event.guests, S.cart.event.locality);
      }
      PL = null;
      save();
    }
    const g = S.cart.event.guests;
    const loc = S.cart.event.locality || 'Delhi';
    const mainCats = (evt.mainCategories || []).map(id => catForEvent(id, evt)).filter(Boolean);
    const otherCats = (evt.otherCategories || []).map(id => catForEvent(id, evt)).filter(Boolean);
    const visualSubs = [];
    mainCats.slice(0, 4).forEach(c => {
      c.subs.slice(0, 2).forEach(s => visualSubs.push({ cat: c, sub: s }));
    });
    const featured = [];
    const seenIds = new Set();
    mainCats.forEach(c => {
      partnersForEvent(c.id, evt).slice(0, 2).forEach(v => {
        if (!seenIds.has(v.id)) { seenIds.add(v.id); featured.push(v); }
      });
    });
    const lines = cartLines();
    const tots = cartTotals();

    const renderCatCard = c => {
      const pList = partnersForEvent(c.id, evt);
      const cheap = pList.length ? pList.reduce((a, v) => fromPrice(v) < fromPrice(a) ? v : a, pList[0]) : null;
      const pickedInCat = lines.find(l => l.v.cat === c.id);
      return `<article class="evt-cat-card" ${bg(c.tilePhoto || c.tile || c.img, 800)}>
        <div class="ecc-overlay">
          <div class="ecc-top" style="justify-content:flex-end">
            ${pickedInCat ? `<span class="tag tag-green">${ic('check')} In Cart (${esc(pickedInCat.p.name)})</span>` : `<span class="ecc-cnt">${pList.length} verified partners</span>`}
          </div>
          <div class="ecc-body">
            <h3><a href="#/category/${c.id}?evt=${evt.slug}">${esc(c.name)}</a></h3>
            <p>${esc(c.sub || '')}</p>
            <div class="ecc-subs">${c.subs.slice(0, 4).map(s => `<a class="ecc-sub-pill" href="#/category/${c.id}?evt=${evt.slug}&amp;sub=${encodeURIComponent(s)}">${esc(s)}</a>`).join('')}</div>
            <div class="ecc-foot">
              <span class="ecc-from">${cheap ? `From ${inr(fromPrice(cheap))}${cheap.perPlate ? ' / plate' : ''}` : 'Curated packages'}</span>
              <a class="btn btn-sm" style="background:var(--evt-badge);color:var(--evt-badge-fg)" href="#/category/${c.id}?evt=${evt.slug}">Explore ${esc(c.short)} ${ic('arrowRight')}</a>
            </div>
          </div>
        </div>
      </article>`;
    };

    return `<div class="evt-page" data-evt-slug="${esc(evt.slug)}" style="${evtThemeStyle(evt)}">
      <section class="evt-hero" ${bg(evt.heroPhoto || evt.tilePhoto, 1600)}>
        <div class="evt-hero-ov">
          <div class="wrap evt-hero-in">
            <div class="crumbs"><a href="#/">${ic('chevronLeft')} All Events</a>${ic('chevronRight')}<span>${esc(evt.label)}</span></div>
            <div class="evt-hero-head">
              <div>
                <h1>${esc(evt.label)} Planning</h1>
                <p class="evt-tagline">${esc(evt.tagline || evt.subtitle)}</p>
              </div>
              <div class="evt-hero-actions">
                <a class="btn btn-ghost" href="#/">${ic('chevronLeft')} Switch Event</a>
                <button type="button" class="btn btn-gold" data-act="plan" data-step="2">${ic('sliders')} Guided Planner</button>
              </div>
            </div>
            <form class="evt-details-card" data-form="evt-details" data-evt="${esc(evt.slug)}">
              <label class="field"><span>Event title</span><input name="name" value="${esc(S.cart.event.name || '')}" placeholder="e.g. ${evt.slug === 'corporate' ? 'Annual Leadership Summit' : `${evt.label} Celebration`}…" data-change="evt-details-sync" autocomplete="off"></label>
              <label class="field"><span>Event date</span><input name="date" type="date" min="${isoPlus(1)}" value="${esc(S.cart.event.date)}" data-change="evt-details-sync"></label>
              <label class="field"><span>Guests</span><select name="guestsSel" data-change="evt-gsel" aria-label="Number of guests">${guestRanges(evt.label).map(r => `<option value="${r[1]}" ${!S.cart.event.gc && g === r[1] ? 'selected' : ''}>${r[0]}–${r[1]} guests</option>`).join('')}<option value="custom" ${S.cart.event.gc || !guestRanges(evt.label).some(r => r[1] === g) ? 'selected' : ''}>Custom…</option></select></label>
              <label class="field" id="evt-custom-g-wrap" ${S.cart.event.gc || !guestRanges(evt.label).some(r => r[1] === g) ? '' : 'hidden'}><span>Exact guests</span><input name="guests" type="number" min="1" step="1" value="${g}" data-change="evt-details-sync"></label>
              <label class="field"><span>City / Hub</span><select name="locality" data-change="evt-details-sync">${D.LOCALITIES.map(l => `<option value="${l}" ${loc === l ? 'selected' : ''}>${l === 'Delhi' ? 'New Delhi' : l}</option>`).join('')}</select></label>
              <label class="field"><span>Target budget (₹)</span><input name="budget" type="number" min="5000" step="5000" value="${S.cart.event.budget || suggestBudget(evt.label, g, loc)}" data-change="evt-details-sync"></label>
              <button class="btn btn-primary evt-save-btn" type="submit">${ic('check')} Save Details</button>
            </form>
          </div>
        </div>
      </section>

      <div class="wrap evt-body">
        ${evt.slug === 'other' && Array.isArray(evt.subEvents) ? `
          <section class="evt-sec">
            <div class="sec-h"><h2 class="pill-h">Special Ceremonies &amp; Custom Occasions</h2><button type="button" class="btn btn-gold btn-sm" data-act="plan" data-step="1">${ic('sparkles')} Custom Celebration</button></div>
            <div class="evt-other-grid">
              ${evt.subEvents.map(se => `<a class="evt-other-card" href="#/category/${se.cat}?evt=other" ${bg(se.photo, 700)}>
                <div class="eoc-ov"><b>${esc(se.label)}</b><small>${esc(se.desc)}</small><span class="eoc-cta">Browse services ${ic('arrowRight')}</span></div>
              </a>`).join('')}
            </div>
          </section>` : ''}

        <section class="evt-sec">
          <div class="sec-h"><h2 class="pill-h">${esc(evt.shortLabel)} Highlights · Click Any Specialty</h2><span class="tag tag-gold">${visualSubs.length} visual specialties</span></div>
          <div class="sub-tiles evt-sub-strip">${visualSubs.map(x => subTile(x.sub, x.cat, '', evt.slug)).join('')}</div>
        </section>

        <section class="evt-sec">
          <div class="sec-h"><h2 class="pill-h">Essential Categories for ${esc(evt.label)}</h2><span>${mainCats.length} core categories · zero mixed themes</span></div>
          <div class="evt-cat-grid">${mainCats.map(renderCatCard).join('')}</div>
        </section>

        ${otherCats.length ? `<section class="evt-sec">
          <div class="sec-h"><h2 class="pill-h">Additional ${esc(evt.shortLabel)} Services</h2><span>${otherCats.length} optional add-ons</span></div>
          <div class="evt-cat-grid evt-cat-grid-sm">${otherCats.map(renderCatCard).join('')}</div>
        </section>` : ''}

        <section class="evt-sec">
          <div class="sec-h"><h2 class="pill-h">Featured ${esc(evt.label)} Partners · Silver, Gold &amp; Platinum</h2><a class="view-all" href="#/category/${mainCats[0] ? mainCats[0].id : 'venues'}?evt=${evt.slug}">Browse full catalog ${ic('arrowRight')}</a></div>
          <div class="partner-grid">${featured.slice(0, 8).map(v => vcard(v, evt)).join('')}</div>
        </section>
      </div>

      ${lines.length ? `<div class="evt-cart-bar">
        <div class="wrap evt-cart-in">
          <div><b>${lines.length} ${lines.length === 1 ? 'service' : 'services'} selected for ${esc(evt.label)}</b><small>Incl. GST &amp; platform fee · Total: <b>${inr(tots.total)}</b> (25% advance: ${inr(tots.advance)})</small></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a class="btn btn-ghost" href="#/cart">${ic('cart')} Review Cart (${lines.length})</a>
            <button type="button" class="btn btn-gold" data-act="send-concierge">${ic('headset')} Send to Concierge ${ic('arrowRight')}</button>
          </div>
        </div>
      </div>` : ''}
    </div>`;
  }

  function pageCategory(id, q) {
    const evtParam = (q && typeof q.get === 'function') ? (q.get('evt') || '') : '';
    const evt = evtParam ? resolveEvent(evtParam) : resolveEvent('wedding');
    const c = evtParam ? catForEvent(id, evt) : catOf(id);
    if (!c) return notFound();
    try { sessionStorage.setItem('vivahkart-last-cat', id); } catch (e) { /* ignore */ }
    setTimeout(() => { const on = $('.cat-strip .chip.on'); if (on && on.scrollIntoView) on.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' }); }, 0);
    const rawSub = q.get('sub') || '';
    const sub = c.subs.includes(rawSub) ? rawSub : '';
    const loc = q.get('loc') || '';
    const sort = q.get('sort') || 'rating';
    let list = (evtParam ? partnersForEvent(id, evt) : D.PARTNERS.filter(v => v.cat === id && (!v.eventScope || v.eventScope.includes('wedding')))).filter(v => !loc || v.locality === loc);
    list.sort(sort === 'low' ? (a, b) => a.base - b.base : sort === 'high' ? (a, b) => b.base - a.base : (a, b) => b.rating - a.rating);
    const evtQs = evtParam ? `evt=${encodeURIComponent(evt.slug)}` : '';
    const catBaseHref = `#/category/${c.id}${evtQs ? `?${evtQs}` : ''}`;
    const link = (k, val) => { const p = new URLSearchParams(q); if (evtParam) p.set('evt', evt.slug); val ? p.set(k, val) : p.delete(k); const s = p.toString(); return `#/category/${id}${s ? `?${s}` : ''}`; };
    const bannerImg = sub ? subPhoto(sub, c) : (c.img || evt.heroPhoto);
    const stripCats = evtParam ? planAllowedIds(evt.label).map(cid => catForEvent(cid, evt)).filter(Boolean) : D.CATEGORIES;
    if (evtParam && !stripCats.some(x => x.id === id)) stripCats.unshift(c);
    return `<div class="evt-scope"${evtParam ? ` data-evt-active="1" data-evt-slug="${esc(evt.slug)}"` : ''} style="${evtThemeStyle(evt)}">
    <section class="cat-banner" ${bg(bannerImg, 1600)}><div class="wrap">
      <div class="crumbs"><a href="#/">${ic('chevronLeft')} Home</a>${ic('chevronRight')}${evtParam ? `<a href="#/event/${evt.slug}">${esc(evt.label)}</a>${ic('chevronRight')}` : ''}${sub ? `<a href="${catBaseHref}">${esc(c.name)}</a>${ic('chevronRight')}<span>${esc(sub)}</span>` : `<span>${esc(c.name)}</span>`}</div>
      <h1>${esc(sub || c.name)}</h1>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${sub ? `<a class="btn btn-ghost btn-sm" href="${catBaseHref}">${ic('chevronLeft')} All ${esc(c.name)}</a><span>Specialty under <b>${esc(c.name)}</b> · ${list.length} VivahKart Verified partners</span>` : `${evtParam ? `<a class="btn btn-ghost btn-sm" href="#/event/${evt.slug}">${ic('chevronLeft')} Back to ${esc(evt.shortLabel)}</a>` : ''}<span>Planning: <b>${esc(evtParam ? evt.label : S.cart.event.type)}</b> · ${list.length} VivahKart Verified partners in Delhi NCR</span>`}</div>
      <div class="sub-tiles" style="margin-top:14px">${c.subs.map(s => subTile(s, c, sub, evtParam ? evt.slug : '')).join('')}</div>
    </div></section>
    <div class="wrap">
      <div class="filters">
        <div class="cat-strip">${stripCats.map(x => `<a class="chip ${x.id === id ? 'on' : ''}" href="#/category/${x.id}${evtQs ? `?${evtQs}` : ''}"><span class="chip-ph" ${bg(x.tile || x.img, 120)}></span>${ic(x.icon)}${esc(x.short)}</a>`).join('')}</div>
      </div>
      <div class="filters">
        <select class="select" data-change="nav" aria-label="Locality"><option value="${link('loc', '')}">All of Delhi NCR</option>${D.LOCALITIES.map(l => `<option value="${link('loc', l)}" ${loc === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="select" data-change="nav" aria-label="Sort"><option value="${link('sort', 'rating')}">Top rated</option><option value="${link('sort', 'low')}" ${sort === 'low' ? 'selected' : ''}>Price: low to high</option><option value="${link('sort', 'high')}" ${sort === 'high' ? 'selected' : ''}>Price: high to low</option></select>
      </div>
      ${id === 'spiritual' ? `<a class="mandir-banner" href="#/mandir" ${bg('photo-1774024050561-4ee0148c8526', 900)}><span class="mb-in"><span class="tag tag-gold">${ic('temple')}Mandir weddings</span><b>Arya Samaj Mandirs near you</b><span>Real temples in Delhi · typical fee ${D.MANDIR_COST.range}</span><span class="btn btn-gold btn-sm">View temples ${ic('arrowRight')}</span></span></a>` : ''}
      ${list.length ? `<div class="partner-grid">${list.map(v => vcard(v, evtParam ? evt : null)).join('')}</div>` : `<div class="empty">${ic('search')}<p>No partners in ${esc(loc)} yet for this category.</p><a class="btn btn-ghost" href="${catBaseHref}">Show all Delhi NCR</a></div>`}
    </div>${cmpBar()}</div>`;
  }

  function pageSearch(q) {
    const term = (q.get('q') || '').trim().toLowerCase(), loc = q.get('loc') || '';
    const list = D.PARTNERS.filter(v => (!loc || v.locality === loc) && (!term || [v.name, catOf(v.cat).name, catOf(v.cat).subs.join(' '), v.area, v.locality].join(' ').toLowerCase().includes(term)));
    return `<div class="wrap"><div class="page-h"><h1>${ic('search')} ${term ? `Results for “${esc(term)}”` : 'All partners'}</h1><p>${list.length} partners found${loc ? ` in ${esc(loc)}` : ' in Delhi NCR'} · event date ${fmtDate(S.cart.event.date)}</p></div>
      ${list.length ? `<div class="partner-grid" style="margin-bottom:40px">${list.map(vcard).join('')}</div>` : `<div class="empty">${ic('search')}<p>Nothing matched. Try “banquet”, “mehendi” or “Gurugram”.</p></div>`}
    </div>${cmpBar()}`;
  }

  const setsHtml = v => {
    if (!v.sets) return '';
    const guests = (S.cart && S.cart.event && S.cart.event.guests) ? S.cart.event.guests : 250;
    const decor = (typeof smeDecor === 'function' && S.cart) ? (smeDecor(S.cart) || (S.cart.event && smeDecor(S.cart.event))) : null;
    const alloc = (typeof guestAllocation === 'function') ? guestAllocation(guests, v, 2) : {
      total: guests,
      zones: {
        stage: { name: 'Mandap & Ceremony Seating', count: Math.round(guests * 0.30), pct: 30 },
        dining: { name: 'Dining Hall & Buffet Area', count: Math.round(guests * 0.40), tables: Math.ceil(guests * 0.04), pct: 40 },
        tables: { name: 'Seated at Dining Tables', count: Math.round(guests * 0.40), tables: Math.ceil(guests * 0.04), pct: 40 },
        lounge: { name: 'Open Gathering & Social Lounge', count: Math.round(guests * 0.22), pct: 22 },
        entrance: { name: 'Entrance & Welcome Foyer', count: Math.max(0, guests - (Math.round(guests * 0.30) + Math.round(guests * 0.40) + Math.round(guests * 0.22))), pct: 8 }
      },
      note: ''
    };

    // Synchronize with Business Portal published photos if present
    let activeSets = v.sets;
    if (S.business && S.business.photos && S.business.photos[v.id]) {
      const bPhotos = S.business.photos[v.id];
      const pubRaw = bPhotos.filter(p => p.category === 'raw' && (p.status === 'published' || p.status === 'live'));
      const pubDecor = bPhotos.filter(p => p.category === 'decor' && (p.status === 'published' || p.status === 'live'));
      const pubPeople = bPhotos.filter(p => p.category === 'people' && (p.status === 'published' || p.status === 'live'));

      if (pubRaw.length || pubDecor.length || pubPeople.length) {
        activeSets = [
          {
            key: 'raw',
            label: '1. Raw (Original Space)',
            title: 'Original Property Condition',
            note: 'Authentic architectural photographs of the venue spaces before any wedding decoration.',
            photos: pubRaw.length ? pubRaw.map(p => p.url) : v.sets[0].photos,
            captions: pubRaw.length ? pubRaw.map(p => p.title) : v.sets[0].captions,
            details: pubRaw.length ? pubRaw.map(p => p.caption) : v.sets[0].details
          },
          {
            key: 'decor',
            label: '2. After Decoration (Dressed For You)',
            title: 'Wedding Transformation Preview',
            note: 'The exact same venue spaces transformed with mandap, ambient lighting and banquet dining setup.',
            photos: pubDecor.length ? pubDecor.map(p => p.url) : v.sets[1].photos,
            captions: pubDecor.length ? pubDecor.map(p => p.title) : v.sets[1].captions,
            details: pubDecor.length ? pubDecor.map(p => p.caption) : v.sets[1].details
          },
          {
            key: 'people',
            label: '3. With Guests (Realistic Celebration)',
            title: 'Realistic Wedding Celebration',
            note: 'The decorated property populated with natural Indian wedding guest distribution across zones.',
            photos: pubPeople.length ? pubPeople.map(p => p.url) : v.sets[2].photos,
            captions: pubPeople.length ? pubPeople.map(p => p.title) : v.sets[2].captions,
            details: pubPeople.length ? pubPeople.map(p => p.caption) : v.sets[2].details
          }
        ];
      }
    }

    return `<div class="psets" data-sets>
      <div class="ps-tabs" role="tablist">
        ${activeSets.map((x, i) => `<button type="button" role="tab" class="${i ? '' : 'on'}" data-act="pset" data-i="${i}">${x.key === 'raw' ? ic('camera') : x.key === 'decor' ? ic('sparkles') : ic('users')}<span>${esc(x.label)}</span></button>`).join('')}
      </div>
      ${activeSets.map((x, i) => {
        let bannerHtml = '';
        if (x.key === 'raw') {
          bannerHtml = `<div class="ps-banner ps-raw-banner">
            <span class="ps-banner-icon">${ic('shield')}</span>
            <div class="ps-banner-content">
              <b>Authentic Venue Architecture (Undecorated)</b>
              <p>Inspected on-site by VivahKart specialists. These genuine architectural photographs document the actual property dimensions, finishes, ceiling heights, and structural layout before any wedding styling is applied.</p>
            </div>
          </div>`;
        } else if (x.key === 'decor') {
          bannerHtml = `<div class="ps-banner ps-decor-banner">
            <span class="ps-banner-icon">${ic('sparkles')}</span>
            <div class="ps-banner-content">
              <b>Wedding Transformation Preview ${decor ? `· Styled by ${esc(decor.name)}` : '· VivahKart Signature Decor'}</b>
              <p>See how the exact same spaces shown in Raw are elevated with mandap floral pillars, ambient warm uplighting, ceremonial backdrop draping, and formal banquet seating.</p>
            </div>
          </div>`;
        } else if (x.key === 'people') {
          bannerHtml = `<div class="ps-banner ps-people-banner">
            <span class="ps-banner-icon">${ic('users')}</span>
            <div class="ps-banner-content">
              <div class="ps-alloc-head">
                <b>Realistic Celebration Distribution · ${alloc.total} Expected Guests</b>
                <span class="tag tag-plum">${capFits(v, alloc.total) ? 'Comfortable capacity' : 'Exceeds standard cap'}</span>
              </div>
              <p>Guests distributed proportionally across functional wedding zones based on your event plan:</p>
              <div class="ps-zones">
                <span class="ps-zone-pill">${ic('heart')} Mandap &amp; Stage: <b>${alloc.zones.stage.count}</b> (${alloc.zones.stage.pct}%)</span>
                <span class="ps-zone-pill">${ic('utensils')} Banquet Dining: <b>${alloc.zones.tables.count}</b> (${alloc.zones.tables.pct}%)</span>
                <span class="ps-zone-pill">${ic('music')} Social Lounge: <b>${alloc.zones.lounge.count}</b> (${alloc.zones.lounge.pct}%)</span>
                <span class="ps-zone-pill">${ic('home')} Welcome Foyer: <b>${alloc.zones.entrance.count}</b> (${alloc.zones.entrance.pct}%)</span>
              </div>
              ${alloc.note ? `<p class="ps-alloc-note">${ic('alert')}<span>${esc(alloc.note)}</span></p>` : ''}
            </div>
          </div>`;
        }

        const cardsHtml = x.photos.map((p, idx) => {
          const cap = (x.captions && x.captions[idx]) || (x.title + ' ' + (idx + 1));
          const det = (x.details && x.details[idx]) || '';
          const badgeText = x.key === 'raw' ? 'Original Property Photo' : x.key === 'decor' ? 'Decorated Setup' : 'Realistic Guest Simulation';
          const badgeClass = x.key === 'raw' ? 'tag-purple' : x.key === 'decor' ? 'tag-gold' : 'tag-green';
          return `<div class="ps-card">
            <figure ${bg(p, 700)} role="img" aria-label="${esc(v.name + ', ' + cap)}">
              <span class="ps-badge ${badgeClass}">${badgeText}</span>
              ${x.key === 'raw' ? `<span class="ps-watermark">${ic('shield')}VivahKart Verified</span>` : ''}
            </figure>
            <div class="ps-card-body">
              <h4 class="ps-card-title">${esc(cap)}</h4>
              ${det ? `<p class="ps-card-desc">${esc(det)}</p>` : ''}
            </div>
          </div>`;
        }).join('');

        return `<div class="ps-panel" data-p="${i}" ${i ? 'hidden' : ''}>
          ${bannerHtml}
          <div class="ps-grid">${cardsHtml}</div>
        </div>`;
      }).join('')}
      <div class="ps-footer-disclaimer">
        <p class="note">${ic('info')}<span><b>Illustrative AI Concept Preview:</b> Photographs represent the authentic property verified on-site by VivahKart (${esc(v.setsVerified)}). Decoration styling and populated crowd simulations are illustrative previews designed to help visualize guest density and ambiance prior to your host consultation.</span></p>
      </div>
    </div>`;
  };
  function activeEventCfg(q) {
    if (q && typeof q.get === 'function' && q.get('evt')) return resolveEvent(q.get('evt'));
    const r = typeof route === 'function' ? route() : { parts: [] };
    if (r.parts[0] === 'event' && r.parts[1]) return resolveEvent(r.parts[1]);
    return resolveEvent((PL && PL.type) || (S && S.cart && S.cart.event && S.cart.event.type) || 'Wedding');
  }

  function pagePartner(id, q) {
    const v = partner(id);
    if (!v) return notFound();
    const evt = activeEventCfg(q);
    const c = catForEvent(v.cat, evt);
    const item = inCart(v.id);
    PGTIER = getPartnerSelection(v);
    const sel = PGTIER;
    const savedDiet = (S.selectedPkgs && S.selectedPkgs[v.id] && S.selectedPkgs[v.id].diet) || null;
    const diet = v.vegOnly ? 'veg' : ((item && item.diet) ? item.diet : (savedDiet || S.cart.diet || 'veg'));
    const curPkg = v.packages.find(p => p.id === sel) || v.packages[0];
    const tiers = D.POLICY[v.cat] || D.POLICY.default;
    const g = S.cart.event.guests;
    const curTotal = offerPrice(v, curPkg, diet, g);
    return `<div class="wrap evt-scope" style="${evtThemeStyle(evt)}">
      <div class="crumbs" style="margin-top:18px;color:var(--muted)"><a href="#/">Home</a>${ic('chevronRight')}<a href="#/event/${evt.slug}">${esc(evt.label)}</a>${ic('chevronRight')}<a href="#/category/${c.id}?evt=${evt.slug}">${esc(c.name)}</a>${ic('chevronRight')}<span>${esc(v.name)}</span></div>
      <div class="v-gallery">${v.photos.map((p, i) => `<div ${bg(p, 1000)} role="button" tabindex="0" data-act="v-lightbox" data-vid="${v.id}" data-i="${i}" aria-label="View photo ${i + 1} of ${esc(v.name)}"></div>`).join('')}</div>
      <div class="v-layout">
        <div>
          <div class="v-head">
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <span class="tag tag-plum">${ic(c.icon)}${esc(c.name)}</span>
              ${q && q.get('evt') ? `<a class="evt-pill-tag" href="#/event/${evt.slug}" style="background:var(--evt-badge);color:var(--evt-badge-fg)">${ic('sparkles')} ${esc(evt.label)}</a>` : ''}
            </div>
            <h1>${esc(v.name)}</h1>
            <div class="meta"><span>${ic('pin')} ${esc(v.area)}, ${esc(v.locality)}</span><span class="stars">${ic('star')}${v.rating}</span><span>${v.reviews} reviews</span><span class="tag tag-green">${ic('shield')}VivahKart Verified</span></div>
            ${v.perPlate || v.vegOnly ? `<div class="meta" style="margin-top:8px">${v.cap ? `<span class="tag tag-plum">${ic('users2')}${v.kind} · ${capLabel(v)}</span>` : ''}${dietTags(v)}</div>` : ''}
          </div>
          <div class="box" style="margin-top:18px"><h2>About</h2>
            <p style="margin:0;color:#3c3358">${esc(v.name)} is a ${esc(c.name.toLowerCase())} partner in ${esc(v.area)}, ${esc(v.locality)}. Typical response time is about ${v.responseHrs} hours. ${v.perPlate ? `Prices are <b>per plate</b>${v.cat === 'venues' ? ' and include the hall and in-house food' : ''}; your total is the per-plate rate × your guest count.` : `Prices below are starting packages (${esc(v.unit)}).`} The final quote is confirmed by the partner for your date and guest count.</p>
            ${v.cat === 'venues' ? `<div class="soon" style="margin-top:14px">${ic('rotate3d')}<span><b>360° venue tour</b> — coming soon</span></div>` : ''}
          </div>
          <div class="box" id="partner-package-options">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
              <h2 style="margin:0">${ic('sparkle')} Package options</h2>
              ${v.menu && v.menuNV ? `<div class="diet-switch mini">${['veg', 'nonveg'].map(x => `<button type="button" class="${diet === x ? 'on' : ''}" data-act="pg-diet" data-diet="${x}">${dietDot(x)}${dietLabel(x)}</button>`).join('')}</div>` : ''}
            </div>
            <p style="margin:0 0 14px;color:var(--muted);font-size:13.5px">Select a package tier to see includes, preview pricing, and add to your event cart.</p>
            <div class="pkg-tier-grid" role="radiogroup" aria-label="Package options">
              ${v.packages.map(p => {
                const isSel = p.id === sel;
                const uPrice = unitPrice(v, p, diet);
                const tot = offerPrice(v, p, diet, g);
                const isThisInCart = item && item.pkg === p.id;
                return `<div class="pkg-tier-card ${isSel ? 'on' : ''}" data-act="select-pkg" data-vid="${v.id}" data-pkg="${p.id}" tabindex="0" role="radio" aria-checked="${isSel}">
                  ${isSel ? `<span class="tier-badge">${ic('check')} Selected</span>` : (p.id === 'gold' ? `<span class="tier-badge" style="background:var(--plum-100);color:var(--primary);box-shadow:none">Most Popular</span>` : '')}
                  <div class="ptc-h">
                    <b>${esc(p.name)}</b>
                    <span class="ptc-tag">${p.id.toUpperCase()}</span>
                  </div>
                  <div class="ptc-price">
                    <span class="ptc-num">${inr(uPrice)}</span>
                    ${v.perPlate ? `<small>/ plate</small>` : `<small>package total</small>`}
                  </div>
                  ${v.perPlate ? `<div class="ptc-calc"><b>${inr(tot)}</b> estimated for ${g} guests</div>` : (v.offer ? `<div class="ptc-calc"><b>${v.offer}% OFF</b> applied</div>` : '')}
                  <ul class="ptc-inc">
                    ${p.includes.map(inc => `<li>${ic('check')}<span>${esc(inc)}</span></li>`).join('')}
                  </ul>
                  <button type="button" class="ptc-cta ${isThisInCart ? 'in-cart' : ''}" data-act="select-pkg-add" data-vid="${v.id}" data-pkg="${p.id}">
                    ${ic(isThisInCart ? 'check' : 'cart')} ${isThisInCart ? `${esc(p.name)} In Cart` : `Select ${esc(p.name)} · ${inr(tot)}`}
                  </button>
                </div>`;
              }).join('')}
            </div>
          </div>
          ${v.menu ? `<div class="box" id="partner-menu-preview"><h2>${ic('utensils')} Food &amp; Catering menu for ${esc(curPkg.name)} package</h2>${menuHtml(v, sel, diet)}</div>` : ''}
          ${v.cat === 'venues' ? `<div class="box"><h2>${ic('home')} Rooms &amp; stay</h2>${roomsHtml(v)}</div>` : ''}
          <div class="box"><h2>Past work <small style="color:var(--muted);font-weight:400;font-size:13px">illustrative</small></h2>${historyHtml(v)}</div>
          <div class="box"><h2>Cancellation policy</h2>
            <div class="tbl-wrap"><table class="tbl"><thead><tr><th>When you cancel</th><th class="r">Refund of amount paid</th></tr></thead><tbody>
            ${tiers.map((t, i) => `<tr><td>${t.minDays ? `${t.minDays}+ days before the event` : `Less than ${tiers[i - 1].minDays} days before`}</td><td class="r"><b>${t.pct}%</b></td></tr>`).join('')}
            </tbody></table></div>
            <p class="note" style="margin-top:10px">${ic('info')}<span>Cancelling this service never cancels the other services in your event.</span></p>
          </div>
          <div class="box"><h2>VivahKart Verified reviews</h2>
            ${v.reviewList.map(r => `<div class="review"><div class="who">${esc(r.name)} <span class="stars">${ic('star')}${r.stars}.0</span><span class="tag tag-green">${ic('check')}Completed booking</span></div><p>${esc(r.text)}</p></div>`).join('')}
          </div>
        </div>
        <aside class="sticky">
          <form class="box" data-form="add-to-cart" data-vid="${v.id}">
            <div class="avail">${ic('calendarCheck')}<span><b>Owner-confirmed availability.</b> Calendar last updated ${v.confirmedAgo}h ago. Your date is confirmed by the partner after you send the request.</span></div>
            ${v.perPlate ? `<h3>Menu</h3><div class="diet-switch diet-form">${['veg', 'nonveg'].map(x => `<label class="${diet === x ? 'on' : ''}"><input type="radio" name="diet" value="${x}" ${diet === x ? 'checked' : ''} data-change="pp-calc">${dietDot(x)}${dietLabel(x)}</label>`).join('')}</div>` : ''}
            <h3>Choose a package</h3>
            ${v.packages.map(p => `<label class="pkg ${p.id === sel ? 'on' : ''}"><div class="row"><span><input type="radio" name="pkg" value="${p.id}" ${p.id === sel ? 'checked' : ''} data-change="pp-calc"> ${p.name}</span><span>${v.perPlate ? `<span class="pp-veg">${priceTag(v, p, 'veg')}</span>` : priceTag(v, p)}</span></div>${v.perPlate ? `<div class="pp-sub">${dietDot('nonveg')}Non-veg ${inr(unitPrice(v, p, 'nonveg'))} / plate</div>` : ''}<ul>${p.includes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></label>`).join('')}
            <div class="pp-total" id="pp-total">${ppTotal(v, sel, diet, g)}</div>${v.perPlate && !capFits(v, g) ? `<p class="note">${ic('alert')}<span>This ${esc(v.kind.toLowerCase())} fits up to ${v.cap[1]} guests; your event has ${g}.</span></p>` : ''}
            <div class="field" style="margin-top:14px">Event date<input type="date" name="date" value="${esc(S.cart.event.date)}" min="${isoPlus(1)}" required></div>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
              <button class="btn btn-primary btn-block" type="submit" id="add-to-cart-btn">${ic('cart')}${item ? `Update ${curPkg.name} package in cart · ${inr(curTotal)}` : `Add ${curPkg.name} package to cart · ${inr(curTotal)}`}</button>
              ${item ? `<button class="btn btn-ghost btn-block text-danger" type="button" data-act="pg-remove-cart" data-vid="${v.id}">${ic('x')} Remove from cart</button>` : ''}
              <div style="display:flex;gap:8px">
                <button class="btn btn-ghost btn-sm" style="flex:1" type="button" data-act="toggle-compare" data-vid="${v.id}">${ic('scale')}${S.compare.includes(v.id) ? 'Remove compare' : 'Compare'}</button>
                <button class="btn btn-ghost btn-sm" style="flex:1" type="button" data-act="save-later" data-vid="${v.id}">${ic('bookmark')}Save for later</button>
              </div>
            </div>
            <p class="note" style="margin-top:12px">${ic('info')}<span>Request to book: you pay only after the partner confirms your date.</span></p>
          </form>
        </aside>
      </div></div>${cmpBar()}`;
  }

  function pageCompare() {
    const list = S.compare.map(partner).filter(Boolean);
    if (list.length < 2) return `<div class="wrap"><div class="page-h"><h1>${ic('scale')} Compare partners</h1></div><div class="empty">${ic('scale')}<p>Select at least 2 partners (up to 3) using the Compare checkbox.</p><a class="btn btn-primary" href="#/category/${list[0] ? list[0].cat : 'venues'}">Browse partners</a></div></div>`;
    const bestR = Math.max(...list.map(v => v.rating)), low = Math.min(...list.map(fromPrice)), fast = Math.min(...list.map(v => v.responseHrs));
    const row = (label, fn) => `<tr><th>${label}</th>${list.map(v => `<td>${fn(v)}</td>`).join('')}</tr>`;
    return `<div class="wrap"><div class="page-h"><h1>${ic('scale')} Compare partners</h1><p>Side by side. Highlights show the best value in each row.</p></div>
      <div class="tbl-wrap" style="border:0;margin:16px 0 40px"><table class="cmp-table">
        ${row('', v => `<div class="ph" ${bg(v.photos[0], 500)}></div><b>${esc(v.name)}</b><br><button class="link-btn danger" data-act="toggle-compare" data-vid="${v.id}">Remove</button>`)}
        ${row('Category', v => esc(catOf(v.cat).short))}
        ${row('Location', v => `${esc(v.area)}, ${esc(v.locality)}`)}
        ${row('Rating', v => `<span class="${v.rating === bestR ? 'best' : ''}">★ ${v.rating}</span> <small>(${v.reviews})</small>`)}
        ${row('Starting price', v => `<span class="${fromPrice(v) === low ? 'best' : ''}">${inr(fromPrice(v))}</span> <small>${esc(v.unit)}</small> ${offerTag(v)}`)}
        ${row('Packages', v => v.packages.map(p => `${p.name}: ${inr(offerPrice(v, p))}`).join('<br>'))}
        ${row('Response time', v => `<span class="${v.responseHrs === fast ? 'best' : ''}">~${v.responseHrs} hours</span>`)}
        ${row('Cancellation', v => `<small>${policyText(v.cat)}</small>`)}
        ${row('', v => inCart(v.id) ? `<span class="tag tag-green">${ic('check')}In cart</span>` : `<a class="btn btn-primary btn-sm" href="#/partner/${v.id}">Choose package</a>`)}
      </table></div></div>`;
  }

  function pageCart() {
    const ev = S.cart.event, lines = cartLines(), t = cartTotals();
    const pct = ev.budget ? Math.round(t.total / ev.budget * 100) : 0;
    const groups = D.CATEGORIES.map(c => [c, lines.filter(l => l.v.cat === c.id)]).filter(([, ls]) => ls.length);
    return `<div class="wrap">
      <div class="page-h"><h1>${ic('cart')} My ${esc(ev.type)} Cart</h1><p>${lines.length} item${lines.length === 1 ? '' : 's'} · one cart, each partner confirms separately</p></div>
      <div class="two-col">
        <div>
          <form class="box" data-form="event-details">
            <h2>Event details</h2>
            <div class="form-grid">
              <label class="field">Event type<select name="type">${D.EVENT_TYPES.map(x => `<option ${ev.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
              <label class="field">Event name<input name="name" value="${esc(ev.name)}" placeholder="e.g. Aarav &amp; Ananya Vivah"></label>
              <label class="field">Date<input type="date" name="date" value="${esc(ev.date)}" min="${isoPlus(1)}"></label>
              ${guestField(ev.type, ev.guests, ev.gc, '', 'name="guests"', true)}
              <label class="field">Locality<select name="locality">${D.LOCALITIES.map(x => `<option ${ev.locality === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
              <label class="field">Budget (₹)<input type="number" name="budget" min="0" step="5000" value="${ev.budget}"></label>
            </div>
          </form>
          <div class="box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
              <h2 style="margin:0">Services in your cart</h2>
              ${lines.length ? `<button type="button" class="link-btn danger" data-act="clear-cart">${ic('trash')} Clear all (${lines.length})</button>` : ''}
            </div>
            ${lines.length ? groups.map(([c, ls]) => ls.map(l => `<div class="cart-item">
                <a class="ph" href="#/partner/${l.v.id}" ${bg(l.v.photos[0], 300)} aria-label="${esc(l.v.name)}"></a>
                <div><span class="tag tag-plum">${ic(c.icon)}${esc(c.short)}</span> <span class="tier-pill tier-${esc(l.p.id)}">${esc(l.p.name)}</span><h4>${esc(l.v.name)}</h4><div class="sub">${esc(l.p.name)} package · ${l.v.perPlate ? `${inr(l.unit)} per plate × ${S.cart.event.guests} guests` : esc(l.v.unit)} · ★ ${l.v.rating}</div>
                  ${l.v.perPlate ? `<label class="diet-pick">${dietDot(l.diet)}<select data-change="diet" data-vid="${l.v.id}" aria-label="Menu for ${esc(l.v.name)}"><option value="veg" ${l.diet === 'veg' ? 'selected' : ''}>Veg menu</option><option value="nonveg" ${l.diet === 'nonveg' ? 'selected' : ''}>Non-veg menu</option></select></label>${capFits(l.v, S.cart.event.guests) ? '' : `<span class="tag tag-red">${ic('alert')}Fits up to ${l.v.cap[1]} guests</span>`}` : ''}
                  <div style="display:flex;gap:14px;margin-top:4px"><a class="link-btn" href="#/partner/${l.v.id}">Change package</a><button class="link-btn" data-act="move-saved" data-vid="${l.v.id}">Save for later</button><button class="link-btn danger" data-act="remove-cart" data-vid="${l.v.id}">Remove</button></div></div>
                <div class="amt">${inr(l.price)}${l.v.offer ? `<div>${offerTag(l.v)}</div>` : ''}</div></div>`).join('')).join('')
              : `<div class="empty">${ic('cart')}<p>Your event cart is empty.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn btn-primary" href="#/category/venues">Browse venues</a><button class="btn btn-ghost" data-act="demo-cart">Fill sample wedding cart</button></div></div>`}
          </div>
          ${S.cart.saved.length ? `<div class="box"><h2>${ic('bookmark')} Saved for later</h2>${S.cart.saved.map(sv => { const v = partner(sv.partnerId); return `<div class="cart-item"><a class="ph" href="#/partner/${v.id}" ${bg(v.photos[0], 300)}></a><div><h4>${esc(v.name)}</h4><div class="sub">${esc(catOf(v.cat).short)} · from ${fromLabel(v)}</div><div style="display:flex;gap:14px;margin-top:4px"><button class="link-btn" data-act="saved-to-cart" data-vid="${v.id}">Move to cart</button><button class="link-btn danger" data-act="remove-saved" data-vid="${v.id}">Remove</button></div></div></div>`; }).join('')}</div>` : ''}
        </div>
        <aside class="sticky">
          <div class="box">
            <h3>${ic('wallet')} Smart budget</h3>
            <div class="sum-row"><span>Budget</span><b>${inr(ev.budget)}</b></div>
            <div class="meter ${pct > 100 ? 'over' : ''}"><i style="width:${Math.min(pct, 100)}%"></i></div>
            <div class="note">${pct > 100 ? `${ic('alert')}<span>${inr(t.total - ev.budget)} over budget. Try a Silver package or compare partners.</span>` : `${ic('info')}<span>${pct}% used · ${inr(Math.max(ev.budget - t.total, 0))} left for other services.</span>`}</div>
          </div>
          <div class="box">
            <h3>Price summary</h3>
            ${lines.map(l => `<div class="sum-row"><span>${esc(catOf(l.v.cat).short)} · ${esc(l.v.name)} <span class="tier-pill tier-${esc(l.p.id)}">${esc(l.p.name)}</span></span><span>${inr(l.price)}</span></div>`).join('')}
            <div class="sum-row" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span>Services subtotal</span><span>${inr(t.sub)}</span></div>
            <div class="sum-row"><span>GST on services (18%, illustrative)</span><span>${inr(t.gst)}</span></div>
            <div class="sum-row"><span>VivahKart platform fee (0.5%)</span><span>${lines.length ? inr(t.fee) : '—'}</span></div>
            <div class="sum-row"><span>GST on platform fee (18%)</span><span>${lines.length ? inr(t.feeGst) : '—'}</span></div>
            <div class="sum-row total"><span>Estimated total</span><span>${inr(lines.length ? t.total : 0)}</span></div>
            <div class="sum-row" style="color:var(--muted)"><span>Due after confirmation (25% advance + platform fee)</span><span>${inr(lines.length ? t.advance : 0)}</span></div>
            ${lines.length ? queryField(S.cart.query, 'cart') : ''}
            <button class="btn btn-gold btn-block" style="margin-top:12px" data-act="send-concierge" ${lines.length ? '' : 'disabled'}>Send Booking Requests (${lines.length}) ${ic('arrowRight')}</button>
            ${lines.length ? `<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="wa-open"><span class="wa-dot"></span>Get my cart on WhatsApp</button>` : ''}
            <p class="note" style="margin-top:12px">${ic('shield')}<span>Our concierge team reviews your cart with you, then unlocks payment. You pay only after that.</span></p>
          </div>
        </aside>
      </div></div>`;
  }

  /* ---------- See My Event: Act 1 (The Space), Act 2 (Dressed for you), Act 3 (Experience Your Wedding) ---------- */
  const SME = { act: 1, tip: null, sweep: 0, dtip: null, time: 0, viewMode: 'photo', scene: 'celebration', modalScene: null };
  const SME_LABEL = '<span class="sme-imp">Illustrative AI Concept Preview · Fictional guests depicted for crowd density guidance · Real styling finalized with your VivahKart Host</span>';
  const SME_ELEM = {
    'mandap': ['Mandap', 'The sacred centrepiece for the pheras, framed to the stage position.', 50, 42],
    'floral arch': ['Floral arch', 'A flower-framed entrance for the couple\u2019s walk in.', 50, 22],
    'aisle florals': ['Aisle florals', 'Petals and floral borders lining the walkway.', 50, 72],
    'drapes': ['Drapes', 'Soft fabric drapes on the side walls and stage backdrop.', 15, 40],
    'lighting glow': ['Lighting glow', 'Warm fairy lights and uplighting for the evening.', 85, 24]
  };
  const smeSvc = (ev, cat) => (liveSvcs(ev) || []).map(s => partner(s.partnerId)).find(p => p && p.cat === cat);
  const smeVenue = ev => smeSvc(ev, 'venues');
  const smeDecor = ev => smeSvc(ev, 'decor');

  /* Simultaneous 4-Zone Guest Allocation Engine: mathematically distributes guests across Indian wedding zones with strict sum equality */
  function guestAllocation(guests, venue, phaseIdx = 2) {
    const cap = (venue && venue.cap) ? venue.cap : [150, 500];
    const total = Math.max(1, guests || 100);
    const overcrowded = !!cap[1] && total > cap[1];

    // Multi-zone concurrent Indian wedding distribution:
    // Even during the main celebration/dinner, guests naturally divide into:
    // 1. Mandap & Ceremony Seating: 30% (75 of 250)
    // 2. Dining Hall & Buffet Area: 40% (100 of 250)
    // 3. Open Gathering & Social Lounge: 22% (55 of 250)
    // 4. Welcome Foyer & Reception: 8% (20 of 250)
    const weights = [
      { stage: 0.15, dining: 0.25, lounge: 0.25, entrance: 0.35 }, // Arrival
      { stage: 0.45, dining: 0.25, lounge: 0.20, entrance: 0.10 }, // Ceremony
      { stage: 0.30, dining: 0.40, lounge: 0.22, entrance: 0.08 }  // Celebration & Dinner
    ][phaseIdx] || { stage: 0.30, dining: 0.40, lounge: 0.22, entrance: 0.08 };

    const cStage = Math.round(total * weights.stage);
    const cDining = Math.round(total * weights.dining);
    const cLounge = Math.round(total * weights.lounge);
    // Ensure the remainder guarantees exact mathematical match to total
    const cEntrance = Math.max(0, total - (cStage + cDining + cLounge));

    const tableCount = Math.max(1, Math.ceil(cDining / 10));

    return {
      total,
      allocated: total,
      unallocated: 0,
      overcrowded,
      cap,
      zones: {
        stage: { name: 'Mandap & Ceremony Seating', count: cStage, pct: Math.round((cStage / total) * 100) },
        dining: { name: 'Dining Hall & Buffet Area', count: cDining, tables: tableCount, pct: Math.round((cDining / total) * 100) },
        tables: { name: 'Seated at Dining Tables', count: cDining, tables: tableCount, pct: Math.round((cDining / total) * 100) },
        lounge: { name: 'Open Gathering & Social Lounge', count: cLounge, pct: Math.round((cLounge / total) * 100) },
        entrance: { name: 'Entrance & Welcome Foyer', count: cEntrance, pct: Math.round((cEntrance / total) * 100) }
      },
      note: overcrowded ? `${esc(venue ? venue.name : 'Venue')} comfortably hosts up to ${cap[1]} guests. For ${total} guests, your VivahKart Host will arrange staggered seating or an expanded lawn enclosure.` : ''
    };
  }

  function actOne(ev) {
    const v = smeVenue(ev);
    if (!v) return `<div class="sme-empty">${ic('info')}<p>Add a venue to your event to see the space.</p></div>`;
    const a = D.VENUE_ANCHORS[v.id] || { stageX: 50, stageY: 38, tableZone: { x: 12, y: 58, w: 76, h: 30 } }, tz = a.tableZone, c = v.cap || [0, 0];
    const fits = ev.guests >= c[0] && ev.guests <= c[1];
    const spots = [
      { k: 'stage', x: a.stageX, y: a.stageY, t: 'Stage and mandap area', d: `${esc(a.kind)}. Your ceremony stage sits here.` },
      { k: 'seat', x: tz.x + tz.w / 2, y: tz.y + tz.h / 2, t: `Seating for ${ev.guests} guests`, d: `Capacity ${c[0]} to ${c[1]} guests. ${fits ? 'Your guest count fits comfortably.' : 'Your guest count is outside this range, so your host will suggest a layout.'}` },
      ...a.rooms.map((r, i) => ({ k: 'room' + i, x: r.x, y: r.y, t: r.name, d: 'Included with the venue for getting ready.' }))
    ];
    const tip = spots.find(s => s.k === SME.tip);
    return `<div class="sme-act1"><div class="sme-photo" ${bg(a.photo, 1200)} role="img" aria-label="${esc(v.name)}">${SME_LABEL}
      <span class="tz" style="left:${tz.x}%;top:${tz.y}%;width:${tz.w}%;height:${tz.h}%"></span>
      ${spots.map(s => `<button type="button" class="hotspot${s.k === SME.tip ? ' on' : ''}" style="left:${s.x}%;top:${s.y}%" data-act="sme-spot" data-k="${s.k}" aria-label="${esc(s.t)}"><i></i></button>`).join('')}</div>
      <div class="sme-tip" aria-live="polite">${tip ? `<b>${tip.t}</b><span>${tip.d}</span>` : `<span>Tap a dot to explore ${esc(v.name)}.</span>`}</div>
      <div class="sme-facts"><span class="tag tag-plum">${esc(a.kind)}</span><span class="tag tag-grey">Capacity ${c[0]} to ${c[1]}</span><span class="tag tag-grey">${ev.guests} guests</span></div></div>`;
  }
  function actTwo(ev) {
    const v = smeVenue(ev), dp = smeDecor(ev);
    if (!v) return `<div class="sme-empty">${ic('info')}<p>Add a venue to your event to see it dressed.</p></div>`;
    if (!dp) return `<div class="sme-empty">${ic('flower')}<p>Add a decor partner to see your venue dressed.</p><a class="btn btn-ghost btn-sm" href="#/category/decor">Browse decor</a></div>`;
    const a = D.VENUE_ANCHORS[v.id], pr = D.DECOR_PROFILES[dp.id], pal = pr.palette;
    const w = SME.sweep, tip = SME_ELEM[SME.dtip];
    const decorImg = (a.decorGallery && a.decorGallery[1] && a.decorGallery[1].photo) || pr.overlayPhoto;
    return `<div class="sme-act2" style="--pa:${pal[0]};--pb:${pal[1]};--pc:${pal[2]}"><div class="sme-photo" ${bg(a.photo, 1200)} role="img" aria-label="${esc(v.name)} dressed by ${esc(dp.name)}">${SME_LABEL}
      <div class="decor-layer" id="sme-layer" style="background-image:url('${D.img(decorImg, 1200)}');clip-path:inset(0 ${100 - w}% 0 0)"></div>
      <span class="sweep-line" id="sme-line" style="left:${w}%"></span>
      <div class="decor-hs" id="sme-hs"${w < 55 ? ' hidden' : ''}>${pr.elements.map(k => `<button type="button" class="hotspot${k === SME.dtip ? ' on' : ''}" style="left:${SME_ELEM[k][2]}%;top:${SME_ELEM[k][3]}%" data-act="sme-elem" data-k="${k}" aria-label="${esc(SME_ELEM[k][0])}"><i></i></button>`).join('')}</div>
      <input type="range" class="sweep-slider" min="0" max="100" value="${w}" data-input="sme-sweep" aria-label="Reveal decoration"></div>
      <div class="sme-sweep-cap"><span>Original Venue Space (Raw)</span><span>Transformed with ${esc(dp.name)}</span></div>
      <div class="sme-tip" id="sme-dtip" aria-live="polite">${tip ? `<b>${tip[0]} by ${esc(dp.name)}</b><span>${tip[1]}</span>` : `<span>Drag the line to dress the space, then tap a dot for details.</span>`}</div>
      <div class="sme-pal">${pal.map(c => `<i style="background:${c}" title="${c}"></i>`).join('')}<span>${esc(dp.name)} palette</span></div></div>`;
  }
  /* Act 3: bird's-eye floor plan. Coordinates are in a 100 x 75 viewBox (4:3); tableZone is in photo percent. */
  function birdEyeLayout(guests, venue) {
    const a = D.VENUE_ANCHORS[venue.id] || { stageX: 50, stageY: 38, tableZone: { x: 12, y: 58, w: 76, h: 30 } };
    const tz = a.tableZone, cap = venue.cap || [0, 0];
    const n = Math.max(1, Math.ceil(guests / 10));
    const zx = tz.x, zy = tz.y * 0.75, zw = tz.w, zh = tz.h * 0.75;
    const cols = Math.max(1, Math.ceil(Math.sqrt(n * zw / zh))), rows = Math.ceil(n / cols);
    const cw = zw / cols, ch = zh / rows, r = Math.min(cw, ch) * 0.3;
    const tables = [];
    for (let i = 0; i < n; i++) {
      const c = i % cols, rw = Math.floor(i / cols);
      tables.push({ cx: zx + cw * (c + 0.5), cy: zy + ch * (rw + 0.5), r, seats: Math.min(10, guests - i * 10) });
    }
    const overcrowded = !!cap[1] && guests > cap[1];
    return { tables, overcrowded, stage: { x: a.stageX, y: a.stageY * 0.75 }, zone: { x: zx, y: zy, w: zw, h: zh },
      note: overcrowded ? `${esc(venue.name)} comfortably seats up to ${cap[1]} guests. For ${guests}, your host will suggest a layout, a second hall or a staggered seating plan.` : '' };
  }
  const smePhase = t => t <= 33 ? 0 : t <= 66 ? 1 : 2;
  const SME_PHASE = ['Guests arriving', 'Ceremony', 'Dinner and celebration'];
  const hexMix = (a, b, f) => { const g = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); const x = g(a), y = g(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0')).join(''); };
  const skyAt = t => {
    const K = [['#8ec9f5', '#e3f3fc'], ['#f08a5d', '#fbd0a8'], ['#0f1b4d', '#34478a']];
    const seg = t < 50 ? 0 : 1, f = seg ? (t - 50) / 50 : t / 50;
    return [hexMix(K[seg][0], K[seg + 1][0], f), hexMix(K[seg][1], K[seg + 1][1], f)];
  };
  const smeSeated = (ev, t) => { const ph = smePhase(t); return ph === 0 ? Math.round(ev.guests * t / 33) : ph === 2 ? ev.guests : 0; };
  function silhouetteStrip(t) {
    const [top, bot] = skyAt(t), ph = smePhase(t);
    const stars = ph === 2 ? Array.from({ length: 18 }, (_, i) => `<i class="star" style="left:${(i * 37 + 11) % 97}%;top:${(i * 23 + 7) % 55}%;animation-delay:${(i % 6) * 0.4}s"></i>`).join('') : '';
    const fig = Array.from({ length: 14 }, (_, i) => `<svg class="sil" viewBox="0 0 20 44" style="left:${3 + i * 7}%;animation-delay:${(i % 5) * 0.35}s;height:${ph === 1 ? 62 : 54 + (i % 3) * 5}%"><circle cx="10" cy="7" r="5"/><path d="M3 44V24a7 7 0 0 1 7-7a7 7 0 0 1 7 7v20z"/></svg>`).join('');
    return `<div class="silhouette-strip" id="sme-strip" style="background:linear-gradient(${top},${bot})" role="img" aria-label="Eye-level view of guests, ${SME_PHASE[ph]}">${stars}${fig}</div>`;
  }
  function floorVis(ev, v, t) {
    const L = birdEyeLayout(ev.guests, v), ph = smePhase(t);
    const alloc = guestAllocation(ev.guests, v, ph);
    const { stage, dining, lounge, entrance } = alloc.zones;

    // Helper to generate distributed guest dots in a given zone bounding box
    const zoneDots = (n, x, y, w, h, cls, delayBase = 0) => {
      if (n <= 0) return '';
      const cols = Math.max(1, Math.ceil(Math.sqrt(n * (w / h))));
      const rows = Math.ceil(n / cols);
      const cw = w / Math.max(1, cols);
      const ch = h / Math.max(1, rows);
      let res = '';
      for (let i = 0; i < n; i++) {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const px = (x + cw * (c + 0.5) + ((i * 7) % 3 - 1) * 0.35).toFixed(1);
        const py = (y + ch * (r + 0.5) + ((i * 5) % 3 - 1) * 0.35).toFixed(1);
        const delay = (((i * 13 + delayBase) % 10) * 0.15).toFixed(2);
        res += `<circle class="fp-guest on ${cls}" cx="${px}" cy="${py}" r="0.8" style="animation-delay:${delay}s"/>`;
      }
      return res;
    };

    // 1. Mandap & Ceremony Seating Zone (Top center, in front of stage)
    const mandapDots = zoneDots(stage.count, 33, 21, 34, 13, 'fp-g-stage', 1);

    // 2. Dining Hall & Buffet Tables (Center and bottom dining zone)
    let left = dining.count;
    const tbl = L.tables.map(tb => {
      const fill = Math.min(tb.seats, left); left -= fill;
      const dots = Array.from({ length: tb.seats }, (_, k) => {
        const an = k / tb.seats * Math.PI * 2 - Math.PI / 2, d = tb.r + Math.max(0.55, tb.r * 0.28);
        return `<circle class="fp-guest${k < fill ? ' on fp-g-dining' : ''}" cx="${(tb.cx + Math.cos(an) * d).toFixed(2)}" cy="${(tb.cy + Math.sin(an) * d).toFixed(2)}" r="${Math.max(0.45, tb.r * 0.22).toFixed(2)}" style="animation-delay:${((k * 7 + Math.round(tb.cx)) % 10) * 0.2}s"/>`;
      }).join('');
      return `<g class="fp-table${L.overcrowded ? ' crowded' : ''}"><circle cx="${tb.cx.toFixed(2)}" cy="${tb.cy.toFixed(2)}" r="${tb.r.toFixed(2)}"/>${dots}</g>`;
    }).join('');
    // Remaining dining guests placed along the buffet lines
    const buffetGuestDots = left > 0 ? zoneDots(left, 5, 41, 14, 18, 'fp-g-dining', 4) : '';

    // 3. Social & Mingling Lounge (Right side lounge zone)
    const loungeDots = zoneDots(lounge.count, 73, 16, 22, 28, 'fp-g-lounge', 6);

    // 4. Welcome Foyer & Entrance Area (Bottom center entry path)
    const foyerDots = zoneDots(entrance.count, 42, 60, 16, 12, 'fp-g-foyer', 8);

    // Architectural zone markers & labels
    const buffetCounters = [
      `<g class="fp-counter-group"><rect class="fp-food on" x="4" y="40" width="16" height="5" rx="1.2"/><text class="fp-sublbl" x="12" y="43.5" text-anchor="middle">Live Chaat &amp; Starters</text></g>`,
      `<g class="fp-counter-group"><rect class="fp-food on" x="4" y="49" width="16" height="5" rx="1.2"/><text class="fp-sublbl" x="12" y="52.5" text-anchor="middle">Main Course Buffet</text></g>`
    ].join('');

    const loungeZone = `<rect class="fp-lounge-zone" x="72" y="15" width="24" height="30" rx="2"/><text class="fp-sublbl" x="84" y="18" text-anchor="middle">Swagat &amp; Parivar Lounge</text>`;
    const foyerZone = `<rect class="fp-foyer-zone" x="41" y="59" width="18" height="13" rx="1.5"/><text class="fp-sublbl" x="50" y="70" text-anchor="middle">Entryway Foyer</text>`;

    return `<svg class="fp-svg" viewBox="0 0 100 75" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Bird's-eye floor plan with simultaneous 4-zone crowd distribution">
      <rect class="fp-floor" x="1" y="1" width="98" height="73" rx="3" style="fill:${skyAt(t)[1]}"/>
      <rect class="fp-zone" x="${L.zone.x}" y="${L.zone.y}" width="${L.zone.w}" height="${L.zone.h}" rx="2"/>
      <rect class="fp-stage on" x="${L.stage.x - 14}" y="${L.stage.y - 7}" width="28" height="12" rx="2"/>
      <text class="fp-lbl" x="${L.stage.x}" y="${L.stage.y - 0.5}" text-anchor="middle">Ceremony Stage &amp; Mandap</text>
      ${buffetCounters}
      ${loungeZone}
      ${foyerZone}
      ${tbl}
      ${buffetGuestDots}
      ${mandapDots}
      ${loungeDots}
      ${foyerDots}
    </svg>`;
  }
  function counterText(ev, t) {
    const v = smeVenue(ev);
    const ph = smePhase(t);
    const alloc = guestAllocation(ev.guests, v, ph);
    return `<b>${alloc.total} Guests Concurrent Distribution</b>: <span class="fp-c-stage">★ ${alloc.zones.stage.count} at Mandap</span> · <span class="fp-c-dining">🍽 ${alloc.zones.dining.count} in Dining</span> · <span class="fp-c-lounge">🍸 ${alloc.zones.lounge.count} Mingling</span> · <span class="fp-c-foyer">🚪 ${alloc.zones.entrance.count} at Foyer</span>`;
  }

  /* Stage 3 Experience Your Wedding: Dual-mode visualization (Photorealistic 3-scene showcase vs Interactive SVG floor plan) */
  function actThree(ev) {
    const v = smeVenue(ev);
    if (!v) return `<div class="sme-empty">${ic('info')}<p>Add a venue to your event to see your celebration.</p></div>`;
    const dp = smeDecor(ev);
    const a = D.VENUE_ANCHORS[v.id] || { scenes: {} };
    const scMap = (a.scenes && a.scenes.celebration) ? a.scenes : (a.scenes = {
      arrival: { photo: 'photo-arr-fallback', caption: 'Guests arriving at entrance foyer' },
      dining: { photo: 'photo-din-fallback', caption: 'Guests dining at banquet tables' },
      celebration: { photo: a.celebrationPhoto || 'photo-cel-fallback', caption: 'Wedding celebration in full swing' }
    });
    const activeSceneKey = SME.scene || 'celebration';
    const activeScene = scMap[activeSceneKey] || scMap.celebration;
    const viewMode = SME.viewMode || 'photo';
    const t = SME.time || 0;
    const phaseIdx = smePhase(t);
    const alloc = guestAllocation(ev.guests, v, phaseIdx);

    const modeToggle = `
      <div class="sme-view-toggle" role="tablist" aria-label="Visualization Mode">
        <button type="button" class="sme-toggle-pill ${viewMode === 'photo' ? 'on' : ''}" data-act="sme-mode" data-mode="photo" role="tab" aria-selected="${viewMode === 'photo'}">
          ${ic('heart')} <span>Photorealistic Experience</span>
        </button>
        <button type="button" class="sme-toggle-pill ${viewMode === 'svg' ? 'on' : ''}" data-act="sme-mode" data-mode="svg" role="tab" aria-selected="${viewMode === 'svg'}">
          ${ic('rotate3d')} <span>Interactive SVG Floor Plan</span>
        </button>
      </div>`;

    const disclaimerBanner = `<div class="sme-disclaimer">${ic('shield')}<span><b>Illustrative AI Concept Preview:</b> Fictional guests depicted for crowd density guidance. Real styling finalized with your VivahKart Host.</span></div>`;

    // OPTION B: Photorealistic Celebration Experience with 3 selectable scenes
    const sceneCards = [
      { key: 'arrival', label: '1. Arrival & Foyer', desc: 'Welcome drinks & foyer gathering', icon: 'users' },
      { key: 'dining', label: '2. Banquet Dining', desc: 'Seated dinner & live counters', icon: 'store' },
      { key: 'celebration', label: '3. Mandap Celebration', desc: 'Mandap, couple stage & pheras', icon: 'heart' }
    ].map(sc => {
      const isCur = activeSceneKey === sc.key;
      const ph = scMap[sc.key] ? scMap[sc.key].photo : 'photo-1519689950823-0a2251441815';
      return `
        <button type="button" class="sme-sc-card ${isCur ? 'active' : ''}" data-act="sme-scene" data-sc="${sc.key}" aria-pressed="${isCur}">
          <span class="sme-sc-thumb" ${bg(ph, 300)}></span>
          <div class="sme-sc-info">
            <b>${sc.label}</b>
            <small>${sc.desc}</small>
          </div>
          ${isCur ? `<span class="sme-sc-badge">${ic('check')} Active</span>` : ''}
        </button>`;
    }).join('');

    const photoExperience = `
      <div class="sme-photo-exp">
        <div class="sme-photo sme-hero-photo" ${bg(activeScene.photo, 1400)} role="img" aria-label="${esc(activeScene.caption)}">
          <div class="sme-hero-overlay">
            <div class="sme-hero-tags">
              <span class="tag tag-gold">${ic('heart')} ${esc(activeSceneKey.toUpperCase())} SCENE</span>
              <span class="tag tag-plum">${ev.guests} Guests Allocated</span>
              ${dp ? `<span class="tag tag-grey">Styled by ${esc(dp.name)}</span>` : ''}
            </div>
            <p class="sme-hero-caption">${esc(activeScene.caption)}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm sme-fs-btn" data-act="sme-fullscreen" data-sc="${activeSceneKey}" title="Full screen view">
            ${ic('rotate3d')} Fullscreen
          </button>
        </div>
        <div class="sme-sc-strip">
          ${sceneCards}
        </div>
      </div>`;

    // OPTION A: Interactive SVG Floor Plan with exact guest allocation breakdown
    const svgExperience = `
      <div class="sme-svg-exp">
        <div class="floor-plan" id="sme-fp">${SME_LABEL}<div id="sme-fpvis">${floorVis(ev, v, t)}</div></div>
        <div class="fp-counter" id="sme-fpc" aria-live="polite">${counterText(ev, t)}</div>
        ${alloc.overcrowded ? `<p class="note crowd-note">${ic('alert')}<span>${alloc.note}</span></p>` : ''}
        <div class="sme-alloc-summary">
          <h4>${ic('users')} Mathematical Guest Allocation (${alloc.total} Guests Total)</h4>
          <div class="sme-alloc-grid">
            <div class="alloc-box"><span>${alloc.zones.stage.name}</span><b>${alloc.zones.stage.count} guests</b><small>${alloc.zones.stage.pct}% crowd density</small></div>
            <div class="alloc-box"><span>${alloc.zones.dining.name}</span><b>${alloc.zones.dining.count} guests</b><small>${alloc.zones.dining.tables} tables of 10</small></div>
            <div class="alloc-box"><span>${alloc.zones.lounge.name}</span><b>${alloc.zones.lounge.count} guests</b><small>${alloc.zones.lounge.pct}% crowd density</small></div>
            <div class="alloc-box"><span>${alloc.zones.entrance.name}</span><b>${alloc.zones.entrance.count} guests</b><small>${alloc.zones.entrance.pct}% crowd density</small></div>
          </div>
          <div class="sme-alloc-check"><span class="tag tag-green">${ic('check')} Exact 100% Allocation Verified (${alloc.allocated} of ${alloc.total} guests placed)</span></div>
        </div>
        <div class="time-slider"><label for="sme-time"><b id="sme-phase">${SME_PHASE[smePhase(t)]}</b></label>
          <input type="range" id="sme-time" min="0" max="100" value="${t}" data-input="sme-time" aria-label="Time of the celebration">
          <div class="sme-sweep-cap"><span>Arrival</span><span>Ceremony</span><span>Dinner</span></div></div>
        ${silhouetteStrip(t)}
      </div>`;

    return `<div class="sme-act3">
      ${modeToggle}
      ${disclaimerBanner}
      ${viewMode === 'photo' ? photoExperience : svgExperience}
      ${perkCard(ev)}
    </div>`;
  }
  function perkCard(ev) {
    const done = !!journeyOf(ev).visitRequested;
    return `<div class="perk-card${done ? ' done' : ''}" data-ev="${ev.id}"><span class="perk-ic">${ic('gift')}</span>
      <div><b>A gift from VivahKart</b><p>Your hall hosts a private walk-through and tasting this Saturday, hosted by VivahKart. Reserve a seat, no obligation.</p></div>
      ${done ? `<span class="perk-done">Reserved ${ic('check')}</span>` : `<button type="button" class="btn btn-gold" data-act="reserve-perk">Reserve a seat</button>`}</div>`;
  }
  function seeMyEvent(ev) {
    const tabs = [
      [1, '1. Raw (Original Space)'],
      [2, '2. After Decoration (Dressed For You)'],
      [3, '3. With Guests (Realistic Celebration)']
    ];
    return `<div class="sme-stage" data-ev="${ev.id}"><div class="sme-tabs" role="tablist">${tabs.map(([n, l]) => `<button type="button" role="tab" aria-selected="${SME.act === n}" class="${SME.act === n ? 'on' : ''}" data-act="sme-tab" data-n="${n}">${l}</button>`).join('')}</div>
      <div class="sme-body">${SME.act === 1 ? actOne(ev) : SME.act === 2 ? actTwo(ev) : actThree(ev)}</div></div>`;
  }
  const smeRefresh = el => { const st = el.closest('.sme-stage'), ev = S.events.find(e => e.id === st.dataset.ev); if (ev) st.outerHTML = seeMyEvent(ev); };

  function pageMyEvent(id) {
    const ev = id ? S.events.find(e => e.id === id) : S.events[S.events.length - 1];
    if (!ev) return notFound();
    const svcs = liveSvcs(ev), n = svcs.length, g = gateOf(ev), stg = stageOf(ev);
    const list = svcs.map(s => { const v = partner(s.partnerId), ss = svcStatus(s); return `<div class="status-row">
        <div class="ph" ${bg(v.photos[0], 200)}></div>
        <div><h4>${esc(v.name)} <span class="tier-pill tier-${esc(pkgOf(v, s.pkg).id)}">${esc(pkgOf(v, s.pkg).name)}</span></h4><div class="sub">${esc(catOf(v.cat).short)} · ${pkgOf(v, s.pkg).name} · ${inr(svcTotal(s))} incl. GST</div>
        ${s.query && ss !== 'awaiting' && ss !== 'unavailable' ? `<div class="qa"><small>You asked: ${esc(s.query)}</small></div><div class="qa reply">${ic('message')}<span>${esc(s.reply)}</span></div>` : ''}</div>
        <div>${ss === 'awaiting' ? (isConciergeApproved(ev) ? statusTag(ss, ev) : `<span class="tag tag-amber">${ic('clock')}In Progress</span>`) : statusTag(ss, ev)}</div></div>`; }).join('');
    const ok = svcs.filter(s => ['confirmed', 'booked', 'paid'].includes(svcStatus(s))).length;
    const hasQ = svcs.some(s => s.query && svcStatus(s) !== 'unavailable');
    const s12 = `<div class="box me-sec"><small class="eyebrow">STAGES 1 · 2</small><h2>Requests sent &amp; partner responses</h2><p class="gate-p">${stg[1].done ? (isConciergeApproved(ev) ? `All ${n} partner${n === 1 ? '' : 's'} confirmed · Booked.` : `All ${n} partner${n === 1 ? '' : 's'} replied · awaiting approval.`) : `Requests sent to ${n} partner${n === 1 ? '' : 's'}. Replies arrive within a couple of seconds in this demo.`}</p>${list}</div>`;
    const s3 = `<div class="box me-sec"><small class="eyebrow">STAGE 3</small><h2>Queries confirmed</h2>${!hasQ ? `<p class="gate-p">You did not add any special questions, so nothing to confirm here.</p>` : stg[2].done ? `<p class="gate-p">${ic('check')} You have reviewed every partner reply.</p>` : stg[1].done ? `<p class="gate-p">Read each partner's reply to your questions above, then confirm.</p><button type="button" class="btn btn-gold" data-act="confirm-queries" data-ev="${ev.id}">${ic('check')}Confirm replies</button>` : `<p class="gate-p">Opens once every partner has replied.</p>`}</div>`;
    const bp = bpOk(ev);
    const s5 = `<div class="box me-sec" id="stage-5"><small class="eyebrow">STAGE 5</small><h2>Event blueprint</h2>${bpSummary(ev)}
      <details class="sme-fold"><summary>Open See My Event · 3-act visual preview</summary>${seeMyEvent(ev)}</details>
      ${bp ? `<div class="gate-card ok">${ic('check')}<div><b>Blueprint approved</b><span>Approved ${fmtDT(journeyOf(ev).blueprintApproved)}.</span></div></div>` : `<button type="button" class="btn btn-gold btn-block" style="margin-top:12px" data-act="approve-blueprint" data-ev="${ev.id}">${ic('check')}Approve Event Blueprint</button>`}</div>`;
    const t = evTotals(ev), fp = feeParts(t), open = payOpen(ev), by = execOf(ev);
    const s67 = `<div class="box me-sec" id="stage-6"><small class="eyebrow">STAGE 6 &amp; 7</small><h2>Payment &amp; confirmation</h2>
      ${open ? `<div class="gate-card ok">${ic('shield')}<div><b>Payment unlocked by ${esc(by)}</b><span>You can pay now.</span></div></div>` : `<div class="gate-card">${ic('shield')}<div><b>Payment locked</b><span>Current concierge status: ${esc(GATE_TAG[gateStage(ev)][1])}. Payment remains locked.</span></div></div>`}
      <dl class="kv" style="margin-top:12px"><dt>25% advance + fee</dt><dd>${inr(Math.round(t * ADV) + fp.total)}</dd><dt>Full total</dt><dd>${inr(t + fp.total)}</dd><dt>Blueprint</dt><dd>${bp ? 'Approved' : 'Not approved'}</dd></dl>
      ${open ? `<a class="btn btn-gold" href="#/checkout/${ev.id}">${ic('wallet')}${ev.payments.length ? 'View payment' : 'Continue to payment'}</a>` : ''}</div>`;
    const clock = D.APP_MODE === 'demo' ? `<div class="demo-clock"><small>Demo Mode clock</small><div><button type="button" class="btn btn-ghost btn-sm" data-act="demo-age" data-ev="${ev.id}" data-d="1">+1 day</button><button type="button" class="btn btn-ghost btn-sm" data-act="demo-age" data-ev="${ev.id}" data-d="7">+7 days</button></div></div>` : '';
    return `<div class="wrap my-event">
      <div class="page-h me-head"><div><h1>${ic('heart')} My Event</h1><p>${esc(ev.name)} · ${fmtDate(ev.date)} · ${ev.guests} guests · ${esc(ev.locality)} · Booking ID ${ev.id}</p></div>${clock}</div>
      ${stageCards(ev)}${s12}${s3}${stage4Customer(ev)}${s5}${s67}</div>`;
  }
  function pageBlueprint(id) {
    return pageMyEvent(id);
  }

  function pageCheckout(id) {
    const ev = id ? S.events.find(e => e.id === id) : S.events[S.events.length - 1];
    if (!ev) return notFound();
    if (!payOpen(ev)) return `<div class="wrap"><div class="empty" style="padding:70px 20px">${ic('headset')}<h2 style="color:var(--plum-900);margin:0 0 6px">Your booking is with our concierge team</h2><p>Payment opens after our concierge completes your review. We will let you know here and on WhatsApp.</p><a class="btn btn-primary" href="#/my-event/${ev.id}">View my event</a></div></div>`;
    const svcs = liveSvcs(ev);
    const unavail = svcs.filter(s => svcStatus(s) === 'unavailable');
    const payable = svcs.filter(s => ['awaiting', 'confirmed'].includes(svcStatus(s)));
    const totalDue = payable.reduce((a, s) => a + svcTotal(s), 0);
    const totalPaid = payable.reduce((a, s) => a + (s.paid || 0), 0);
    const balanceRemaining = Math.max(0, totalDue - totalPaid);
    const isBalancePayment = totalPaid > 0 && balanceRemaining > 0;
    const advBase = payable.reduce((a, x) => a + Math.round(svcTotal(x) * ADV), 0), fp = ev.feePaid ? { fee: 0, gst: 0, total: 0 } : feeParts(totalDue);
    return `<div class="wrap">
      <div class="crumbs" style="margin-top:18px;color:var(--muted)"><a href="#/cart">${ic('chevronLeft')} Back to Cart</a>${ic('chevronRight')}<span>Payment</span></div>
      <div class="page-h"><small class="eyebrow">CONCIERGE UNLOCKED · ${ev.id}</small><h1>${ic('wallet')} Choose your payment</h1><p>${esc(ev.name)} · ${fmtDate(ev.date)} · ${ev.guests} guests · ${esc(ev.locality)} · Booking ID ${ev.id}</p></div>
      <div class="two-col">
        <div>
          <div class="box"><h2>Selected Services</h2>
            ${unavail.length ? `<div class="avail warn" style="margin-bottom:12px">${ic('alert')}<span><b>${esc(unavail.map(s => partner(s.partnerId).name).join(', '))}</b> ${unavail.length > 1 ? 'are' : 'is'} fully booked on your date. The rest of your booking continues as planned.</span></div>` : ''}
            <p class="note" style="margin:-4px 0 10px">${ic('info')}<span>Review your selected Silver, Gold, or Platinum packages below and complete payment immediately.</span></p>
            ${svcs.map(s => { const v = partner(s.partnerId), ss = svcStatus(s), pk = pkgOf(v, s.pkg); return `<div class="status-row">
              <div class="ph" ${bg(v.photos[0], 200)}></div>
              <div><h4>${esc(v.name)} <span class="tier-pill tier-${esc(pk.id)}">${esc(pk.name)}</span></h4><div class="sub">${esc(catOf(v.cat).short)} · ${pk.name} package${svcMeta(s)} · ${inr(svcTotal(s))} incl. GST${ss === 'unavailable' ? ' · fully booked on your date' : ` · ${s.confirmId}`}</div>
              ${s.query && ss !== 'unavailable' ? `<div class="qa"><small>Special request: ${esc(s.query)}</small></div>` : ''}
              ${ss === 'unavailable' ? `<div style="display:flex;gap:12px;margin-top:4px"><a class="link-btn" href="#/category/${v.cat}">Find an alternative</a><button class="link-btn danger" data-act="remove-svc" data-ev="${ev.id}" data-svc="${s.id}">Remove from booking</button></div>` : (!s.paid && ['awaiting', 'confirmed'].includes(ss) ? `<div style="display:flex;gap:12px;margin-top:4px"><button class="link-btn danger" data-act="remove-svc" data-ev="${ev.id}" data-svc="${s.id}">${ic('x')} Remove</button></div>` : '')}</div>
              <div>${ss === 'awaiting' ? `<span class="tag tag-plum">${ic('check')}Ready to pay</span>` : statusTag(ss, ev)}</div></div>`; }).join('')}
          </div>
        </div>
        <aside class="sticky">
          <form class="box" data-form="pay" data-ev="${ev.id}">
            <h3>${ic('wallet')} Pay your advance</h3>
            ${!payable.length ? `<div class="avail">${ic('check')}<span>Nothing to pay right now.</span></div><a class="btn btn-ghost btn-block" href="#/bookings/${ev.id}/services">Go to My Bookings</a>` : `
              ${payable.map(s => { const v = partner(s.partnerId), pk = pkgOf(v, s.pkg); return `<div class="sum-row"><span>${esc(v.name)} <span class="tier-pill tier-${esc(pk.id)}">${esc(pk.name)}</span></span><span>${inr(svcTotal(s))}</span></div>`; }).join('')}
              <div class="sum-row" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span>Cart total value</span><span>${inr(totalDue)}</span></div>
              ${totalPaid > 0 ? `<div class="sum-row" style="color:var(--green)"><span>Previously paid</span><span>- ${inr(totalPaid)}</span></div>` : ''}
              ${fp.total ? `<div class="sum-row"><span>VivahKart platform fee (0.5%)</span><span>${inr(fp.fee)}</span></div><div class="sum-row"><span>GST on platform fee (18%)</span><span>${inr(fp.gst)}</span></div>` : ''}
              <div class="sum-row total"><span>${isBalancePayment ? 'Balance Due' : 'Total'}</span><span>${inr(isBalancePayment ? balanceRemaining : totalDue + fp.total)}</span></div>
              <div class="pay-opts" style="margin-top:10px">
                ${isBalancePayment ? `
                  <label class="pay-opt pay-amt"><input type="radio" name="amt" value="balance" checked data-change="pay-amt" data-amount="${balanceRemaining}"><span class="pm-t"><b>Pay remaining balance</b><small>Completes full booking for confirmed partners</small></span><span class="r">${inr(balanceRemaining)}</span></label>
                ` : `
                  <div class="pay-grid"><label class="pay-card pay-amt"><input type="radio" name="amt" value="adv" checked data-change="pay-amt" data-amount="${advBase + fp.total}"><b>25% advance + platform fee</b><span class="amt">${inr(advBase + fp.total)}</span><small>Balance later: ${inr(totalDue - advBase)}</small></label>
                  <label class="pay-card pay-amt"><input type="radio" name="amt" value="full" data-change="pay-amt" data-amount="${totalDue + fp.total}"><b>Full amount</b><span class="amt">${inr(totalDue + fp.total)}</span><small>Nothing further to pay on this blueprint</small></label></div>
                `}
              </div>
              <p class="note" style="margin-top:6px">${ic('info')}<span>${isBalancePayment ? 'No extra platform fee on balance payments.' : 'VivahKart platform fee: 0.5% of the total cart value + 18% GST, charged once with this payment. Non-refundable.'}</span></p>
              <div class="care-line" style="margin-top:12px">${ic('medical')}<span><b>VivahKart Care included</b>: free priority medical help on your ${S.cart.event.type === 'Wedding' ? 'wedding' : 'event'} day.</span></div>
              <h3 style="margin-top:16px">Method</h3>
              <div id="pay-methods">${payMethods4(isBalancePayment ? balanceRemaining : advBase + fp.total)}</div>
              <button class="btn btn-gold btn-block" style="margin-top:14px" type="submit">Proceed to Pay ${ic('arrowRight')}</button>
              <p class="note" style="margin-top:10px">${ic('info')}<span>Demo only. No card or UPI details are collected and no money moves.</span></p>`}
          </form>
        </aside>
      </div></div>`;
  }

  function pageConfirmed(id) {
    const ev = S.events.find(e => e.id === id);
    if (!ev) return notFound();
    const colors = ['#f7c548', '#4a22b0', '#1f9d55', '#e8638c', '#eea73a'];
    const conf = Array.from({ length: 46 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${colors[i % 5]};animation-delay:${(i % 10) * .12}s"></i>`).join('');
    const booked = liveSvcs(ev).filter(s => ['booked', 'paid'].includes(svcStatus(s)));
    const lastPay = ev.payments[ev.payments.length - 1];
    return `<div class="wrap">
      <div class="confirm-hero"><div class="confetti" aria-hidden="true">${conf}</div>
        <div class="big-ck">${ic('check')}</div><h1>Booking Confirmed!</h1>
        <p style="color:var(--muted);margin:6px 0 0">Your ${esc(ev.type)} booking is all set · <b>${esc(ev.name)}</b> · ${fmtDate(ev.date)}</p>
        <p style="margin:6px 0 0;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><span class="tag tag-plum">Booking ID ${ev.id}</span><span class="tag tag-gold">${esc(ev.type)}</span></p>
      </div>
      <div class="two-col" style="margin-top:10px">
        <div class="box"><h2>Confirmation from every partner</h2>
          ${booked.map(s => { const v = partner(s.partnerId), pk = pkgOf(v, s.pkg); return `<div class="status-row"><div class="ph" ${bg(v.photos[0], 200)}></div><div><h4>${esc(v.name)} <span class="tier-pill tier-${esc(pk.id)}">${esc(pk.name)}</span></h4><div class="sub">${esc(catOf(v.cat).short)} · ${esc(pk.name)} package · ${s.confirmId} · paid ${inr(s.paid)} of ${inr(svcTotal(s))}</div></div><div>${statusTag(svcStatus(s), ev)}</div></div>`; }).join('')}
        </div>
        <aside class="box">
          <h3>What happens next</h3>
          <div class="side-list">
            <div class="callout">${ic('calendarCheck')}<span>Track each service separately in <b>My Bookings</b>.</span></div>
            <div class="callout">${ic('wallet')}<span>Balance is due by <b>${fmtDate(new Date(new Date(ev.date) - 30 * DAY))}</b>.</span></div>
            <div class="callout">${ic('undo')}<span>Need to change plans? Cancel or reschedule one partner without touching the others.</span></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
            <a class="btn btn-primary btn-block" href="#/bookings/${ev.id}/services">View my bookings</a>
            ${lastPay ? `<button class="btn btn-ghost btn-block" data-act="receipt" data-ev="${ev.id}" data-pay="${lastPay.id}">${ic('receipt')}View receipt</button>` : ''}
          </div>
        </aside>
      </div></div>`;
  }

  const TABS = [['services', 'Services', 'list'], ['payments', 'Payment history', 'wallet'], ['receipts', 'Receipts', 'receipt'], ['orders', 'Order history', 'cart'], ['cancellations', 'Cancellation history', 'x'], ['refunds', 'Refund tracker', 'undo'], ['reschedule', 'Reschedule', 'calendar'], ['support', 'Support', 'message']];

  function pageBookings(parts, q) {
    if (!S.user) return `<div class="wrap"><div class="empty" style="padding:70px 20px">${ic('user')}<h2 style="color:var(--plum-900);margin:0 0 6px">Log in to see your bookings</h2><p>Use any 10-digit number. Demo OTP is shown on screen.</p><button class="btn btn-primary" data-act="login">Log in with mobile OTP</button></div></div>`;
    if (!S.events.length) return `<div class="wrap"><div class="empty" style="padding:70px 20px">${ic('calendarCheck')}<p>No bookings yet.</p><a class="btn btn-primary" href="#/cart">Go to cart</a></div></div>`;
    let ev = S.events.find(e => e.id === parts[1]);
    if (!ev) ev = S.events[S.events.length - 1];
    const tab = TABS.some(t => t[0] === parts[2]) ? parts[2] : 'services';
    const [stc, stl] = eventStatus(ev);
    const live = liveSvcs(ev);
    const paid = ev.payments.reduce((a, p) => a + p.amount, 0);
    const refunded = ev.refunds.reduce((a, r) => a + r.amount, 0);
    const due = activeSvcs(ev).reduce((a, s) => a + svcTotal(s) - s.paid, 0);
    const counts = { cancellations: ev.cancellations.length, refunds: ev.refunds.length, support: ev.tickets.length, payments: ev.payments.length + ev.refunds.length, receipts: ev.payments.length, orders: live.length, services: live.length, reschedule: ev.reschedules.length };
    const canCancelAll = activeSvcs(ev).length > 0;
    return `<div class="wrap">
      <div class="page-h"><h1>${ic('calendarCheck')} My Bookings</h1><p>Track every service, payment, cancellation and refund for your events.</p></div>
      ${S.events.length > 1 ? `<div class="filters">${S.events.map(e => `<a class="chip ${e.id === ev.id ? 'on' : ''}" href="#/bookings/${e.id}/${tab}">${esc(e.name)}</a>`).join('')}</div>` : ''}
      <div class="ev-card" style="margin:14px 0 40px">
        <div class="ev-head">
          <div><h2>${esc(ev.name)}</h2><div class="meta"><span>${ic('calendar')} ${fmtDate(ev.date)}</span><span>${ic('pin')} ${esc(ev.locality)}</span><span>${ic('users')} ${ev.guests} guests</span><span>ID ${ev.id}</span></div></div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="tag ${stc}">${stl}</span>
            ${eventStatus(ev)[1] === 'Awaiting payment' || eventStatus(ev)[1] === 'Awaiting partners' ? (payOpen(ev) ? `<a class="btn btn-gold btn-sm" href="#/checkout/${ev.id}">Complete checkout</a>` : `<a class="btn btn-ghost btn-sm" href="#/my-event/${ev.id}">${ic('headset')}With concierge</a>`) : ''}
            ${canCancelAll ? `<a class="btn btn-ghost btn-sm" href="#/bookings/${ev.id}/reschedule">${ic('calendar')}Reschedule event</a>` : ''}
            ${canCancelAll ? `<button class="btn btn-danger btn-sm" data-act="cancel" data-ev="${ev.id}" data-scope="event">${ic('x')}Cancel entire event</button>` : ''}
          </div>
        </div>
        <div class="ev-stats">
          <div><small>Active services</small><b>${activeSvcs(ev).length} / ${live.length}</b></div>
          <div><small>Paid so far</small><b>${inr(paid)}</b></div>
          <div><small>Balance due</small><b>${inr(due)}</b></div>
          <div><small>Refunds</small><b>${inr(refunded)}</b></div>
        </div>
        <nav class="tabs" aria-label="Booking sections">${TABS.map(([k, l, i]) => `<a href="#/bookings/${ev.id}/${k}" class="${k === tab ? 'on' : ''}">${ic(i)}${l}${counts[k] ? `<span class="n">${counts[k]}</span>` : ''}</a>`).join('')}</nav>
        <div class="tab-body">${TAB_RENDER[tab](ev, q)}</div>
      </div></div>`;
  }

  function timeline(ev, s) {
    const ss = svcStatus(s);
    const pay = ev.payments.find(p => p.items.some(i => i.svcId === s.id));
    const d = new Date(svcDate(ev, s));
    let steps;
    if (ss === 'unavailable') steps = [['Requested', fmtDT(s.requestedAt), 'done'], ['Not available', 'Partner declined date', 'bad']];
    else if (ss === 'cancelled') {
      const rf = ev.refunds.find(r => r.svcIds.includes(s.id));
      steps = [['Requested', fmtDate(s.requestedAt), 'done'], ['Confirmed', fmtDate(s.respondAt), 'done']];
      if (pay) steps.push(['Advance paid', fmtDate(pay.t), 'done']);
      steps.push(['Cancelled', fmtDate(s.cancelledAt), 'bad']);
      steps.push(rf ? [REFUND_STEPS[refundStage(rf)], inr(rf.amount), refundStage(rf) === 3 ? 'done' : 'cur'] : ['No refund due', '', 'done']);
    } else {
      const t0 = now();
      steps = [
        ['Requested', fmtDate(s.requestedAt), 'done'],
        ['Partner confirmed', ss === 'awaiting' ? 'Pending' : fmtDate(s.respondAt), ss === 'awaiting' ? 'cur' : 'done'],
        ['Advance paid', pay ? fmtDate(pay.t) : 'Due now', pay ? 'done' : (ss === 'confirmed' ? 'cur' : '')],
        ['Balance', ss === 'paid' ? 'Paid' : 'Due ' + fmtDate(new Date(d - 30 * DAY)), ss === 'paid' ? 'done' : (ss === 'booked' ? 'cur' : '')],
        ['Event day', fmtDate(d), t0 > d ? 'done' : '']
      ];
    }
    return `<div class="timeline">${steps.map(([l, sub, cls], i) => `<div class="tl ${cls}">${i ? '<span class="bar"></span>' : ''}<span class="d">${cls === 'done' ? ic('check') : cls === 'bad' ? ic('x') : ''}</span><span class="lb"><b>${l}</b>${esc(sub)}</span></div>`).join('')}</div>`;
  }

  const TAB_RENDER = {
    services(ev) {
      const live = liveSvcs(ev);
      return `${activeSvcs(ev).length ? `<div class="care-card">${ic('medical')}<div><b>VivahKart Care is active for ${fmtDate(ev.date)}</b><span>Free priority medical help at your venue on the wedding day: on-call doctor and ambulance coordination. Emergency line (demo): +91 00000 00000.</span></div></div>` : ''}
      <div class="callout gold" style="margin-bottom:14px">${ic('info')}<span>Each service is tracked and can be cancelled or rescheduled on its own. Cancelling photography will <b>not</b> cancel your venue, catering or decoration.</span></div>
      ${live.map(s => {
        const v = partner(s.partnerId), ss = svcStatus(s), tot = svcTotal(s);
        const active = ['confirmed', 'booked', 'paid'].includes(ss);
        return `<div class="svc ${ss === 'cancelled' || ss === 'unavailable' ? 'cancelled' : ''}">
          <div class="ph" ${bg(v.photos[0], 200)}></div>
          <div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><h4>${esc(v.name)}</h4>${statusTag(ss, ev)}</div>
            <div class="sub">${esc(catOf(v.cat).name)} · ${pkgOf(v, s.pkg).name} package${svcMeta(s)}${s.confirmId && ss !== 'unavailable' ? ' · ' + s.confirmId : ''}${s.date ? ` · <b>new date ${fmtDate(s.date)}</b>` : ''}</div>
            <div class="sub">Total ${inr(tot)} · Paid ${inr(s.paid)}${active ? ' · Due ' + inr(tot - s.paid) : ''}</div>
            ${timeline(ev, s)}
          </div>
          <div class="acts">
            ${ss === 'confirmed' && payOpen(ev) ? `<a class="btn btn-gold btn-sm" href="#/checkout/${ev.id}">Pay advance</a>` : ''}
            ${ss === 'booked' ? `<button class="btn btn-primary btn-sm" data-act="pay-balance" data-ev="${ev.id}" data-svc="${s.id}">Pay balance</button>` : ''}
            ${active ? `<a class="btn btn-ghost btn-sm" href="#/bookings/${ev.id}/reschedule?svc=${s.id}">${ic('calendar')}Reschedule</a>
              <button class="btn btn-danger btn-sm" data-act="cancel" data-ev="${ev.id}" data-scope="service" data-svc="${s.id}">${ic('x')}Cancel this service</button>` : ''}
            ${ss === 'unavailable' ? `<a class="btn btn-ghost btn-sm" href="#/category/${v.cat}">Find alternative</a>` : ''}
            ${ss !== 'awaiting' ? `<a class="btn btn-ghost btn-sm" href="#/bookings/${ev.id}/support?svc=${s.id}">${ic('message')}Raise issue</a>` : ''}
          </div></div>`;
      }).join('')}
      <div style="margin-top:16px"><a class="btn btn-ghost btn-sm" href="#/category/venues">${ic('plus')}Add another service</a></div>`;
    },
    payments(ev) {
      const rows = [...ev.payments.map(p => ({ t: p.t, id: p.id, what: p.items.map(i => partner(ev.services.find(s => s.id === i.svcId).partnerId).name).join(', '), type: p.kind, method: p.method, amt: p.amount, sign: '' })),
        ...ev.refunds.map(r => ({ t: r.t, id: r.id, what: r.svcIds.map(id => partner(ev.services.find(s => s.id === id).partnerId).name).join(', '), type: 'Refund · ' + REFUND_STEPS[refundStage(r)], method: r.method, amt: r.amount, sign: '−' }))].sort((a, b) => b.t - a.t);
      if (!rows.length) return `<div class="empty">${ic('wallet')}<p>No payments yet.</p></div>`;
      return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Transaction</th><th>For</th><th>Type</th><th>Method</th><th class="r">Amount</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${fmtDT(r.t)}</td><td>${r.id}</td><td>${esc(r.what)}</td><td>${r.sign ? `<span class="tag tag-green">${esc(r.type)}</span>` : esc(r.type)}</td><td>${esc(r.method)}</td><td class="r"><b style="color:${r.sign ? 'var(--green)' : 'inherit'}">${r.sign}${inr(r.amt)}</b></td></tr>`).join('')}
      </tbody></table></div>`;
    },
    receipts(ev) {
      if (!ev.payments.length) return `<div class="empty">${ic('receipt')}<p>Receipts appear after your first payment.</p></div>`;
      return ev.payments.slice().reverse().map(p => `<div class="ticket" style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap">
        <div><b>Receipt ${p.id.replace('PAY', 'RCPT')}</b><div class="sub" style="color:var(--muted);font-size:13px">${fmtDT(p.t)} · ${esc(p.kind)} · ${esc(p.method)} · ${p.items.length} service${p.items.length > 1 ? 's' : ''}</div></div>
        <div style="display:flex;gap:12px;align-items:center"><b>${inr(p.amount)}</b><button class="btn btn-ghost btn-sm" data-act="receipt" data-ev="${ev.id}" data-pay="${p.id}">${ic('receipt')}View</button></div></div>`).join('');
    },
    orders(ev) {
      return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Order</th><th>Category</th><th>Partner &amp; package</th><th>Ordered on</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>
        ${liveSvcs(ev).map(s => { const v = partner(s.partnerId); return `<tr><td>${s.confirmId && svcStatus(s) !== 'unavailable' ? s.confirmId : s.id}</td><td>${esc(catOf(v.cat).short)}</td><td><b>${esc(v.name)}</b><br><small>${pkgOf(v, s.pkg).name}</small></td><td>${fmtDate(s.requestedAt)}</td><td class="r">${inr(svcTotal(s))}</td><td>${statusTag(svcStatus(s), ev)}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    },
    cancellations(ev) {
      if (!ev.cancellations.length) return `<div class="empty">${ic('x')}<p>No cancellations. Every service is still on.</p></div>`;
      return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Cancellation</th><th>Date</th><th>What was cancelled</th><th>Reason</th><th class="r">Paid</th><th class="r">Refund</th><th>Refund status</th></tr></thead><tbody>
        ${ev.cancellations.slice().reverse().map(c => { const rf = ev.refunds.find(r => r.id === c.refundId) || ev.refunds.find(r => c.svcIds.includes(r.svcIds[0])); return `<tr><td>${c.id}</td><td>${fmtDate(c.t)}</td><td>${c.scope === 'event' ? '<span class="tag tag-red">Entire event</span><br>' : ''}${c.svcIds.map(id => esc(partner(ev.services.find(s => s.id === id).partnerId).name)).join(', ')}</td><td>${esc(c.reason)}</td><td class="r">${inr(c.paid)}</td><td class="r"><b>${inr(c.refundAmount)}</b><br><small>${c.scope === 'event' ? 'per policy' : c.pct + '%'}</small></td><td>${rf ? `<a href="#/bookings/${ev.id}/refunds">${REFUND_STEPS[refundStage(rf)]}</a>` : 'No refund due'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    },
    refunds(ev) {
      if (!ev.refunds.length) return `<div class="empty">${ic('undo')}<p>No refunds yet.</p></div>`;
      return ev.refunds.slice().reverse().map(r => {
        const k = refundStage(r);
        return `<div class="refund"><div class="refund-top">
          <div><b>${r.svcIds.map(id => esc(partner(ev.services.find(s => s.id === id).partnerId).name)).join(', ')}</b><div style="color:var(--muted);font-size:13px">${r.id} · to original ${esc(r.method)} · initiated ${fmtDT(r.t)}</div></div>
          <div style="text-align:right"><div class="refund-amt">${inr(r.amount)}</div><span class="tag ${k === 3 ? 'tag-green' : 'tag-amber'}">${REFUND_STEPS[k]}</span></div></div>
          <div class="steps">${REFUND_STEPS.map((l, i) => `<div class="st ${i <= k ? 'done' : ''}"><span class="d">${i <= k ? ic('check') : ''}</span><b>${l}</b>${i <= k ? (i === 3 ? 'Done' : '') : i === 3 ? '5–7 working days' : ''}</div>`).join('')}</div></div>`;
      }).join('');
    },
    reschedule(ev, q) {
      const act = activeSvcs(ev).filter(s => svcStatus(s) !== 'awaiting');
      const pre = q.get('svc');
      const scopeEvent = !pre;
      return `<div class="two-col" style="margin:0">
        <form class="box" data-form="reschedule" data-ev="${ev.id}" style="box-shadow:none">
          <h2>Request a new date</h2>
          <p class="note" style="margin:-4px 0 12px">${ic('info')}<span>Each partner accepts the new date separately. Your current date stays until they all accept.</span></p>
          <label class="field">Current date<input value="${fmtDate(ev.date)}" disabled></label>
          <label class="field" style="margin-top:10px">New date<input type="date" name="to" min="${isoPlus(7)}" required></label>
          <div class="field" style="margin-top:10px">Apply to
            <label class="pay-opt"><input type="radio" name="scope" value="event" ${scopeEvent ? 'checked' : ''}> Entire event (all ${act.length} active services)</label>
            ${act.map(s => `<label class="pay-opt"><input type="radio" name="scope" value="${s.id}" ${pre === s.id ? 'checked' : ''}> Only ${esc(partner(s.partnerId).name)}</label>`).join('')}
          </div>
          <label class="field" style="margin-top:10px">Reason<input name="reason" placeholder="e.g. Muhurat changed"></label>
          <button class="btn btn-primary" style="margin-top:14px" type="submit" ${act.length ? '' : 'disabled'}>Send reschedule request</button>
        </form>
        <div>
          <h3 style="margin:0 0 10px;color:var(--plum-900)">Requests</h3>
          ${ev.reschedules.length ? ev.reschedules.slice().reverse().map(r => `<div class="ticket"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${fmtDate(r.from)} → ${fmtDate(r.to)}</b><span class="tag ${r.applied ? 'tag-green' : 'tag-amber'}">${r.applied ? 'New date confirmed' : 'Waiting for partners'}</span></div>
            <div style="color:var(--muted);font-size:12.5px;margin:2px 0 8px">${r.id} · ${r.scope === 'event' ? 'Entire event' : 'Single service'} · ${esc(r.reason || 'No reason given')}</div>
            ${Object.entries(r.responses).map(([sid, t]) => `<div class="sum-row"><span>${esc(partner(ev.services.find(s => s.id === sid).partnerId).name)}</span>${now() >= t ? `<span class="tag tag-green">${ic('check')}Accepted</span>` : `<span class="tag tag-amber"><span class="spin"></span>Pending</span>`}</div>`).join('')}</div>`).join('') : `<div class="empty" style="padding:30px">${ic('calendar')}<p>No reschedule requests.</p></div>`}
        </div></div>`;
    },
    support(ev, q) {
      const pre = q.get('svc');
      return `<div class="two-col" style="margin:0">
        <form class="box" data-form="ticket" data-ev="${ev.id}" style="box-shadow:none">
          <h2>Raise a complaint or dispute</h2>
          <div class="form-grid">
            <label class="field">Type<select name="type">${['Complaint', 'Dispute', 'Payment issue', 'Refund delay', 'Partner no-show', 'Question'].map(x => `<option>${x}</option>`).join('')}</select></label>
            <label class="field">Related service<select name="svc"><option value="">Whole event</option>${liveSvcs(ev).map(s => `<option value="${s.id}" ${pre === s.id ? 'selected' : ''}>${esc(partner(s.partnerId).name)}</option>`).join('')}</select></label>
          </div>
          <label class="field" style="margin-top:10px">Subject<input name="subject" required maxlength="90" placeholder="Short summary"></label>
          <label class="field" style="margin-top:10px">Details<textarea name="desc" required placeholder="What happened? Add dates and amounts if relevant."></textarea></label>
          <button class="btn btn-primary" style="margin-top:14px" type="submit">Submit ticket</button>
          <p class="note" style="margin-top:12px">${ic('shield')}<span>We reply within 24 hours (illustrative SLA). Disputes are reviewed with the partner's records and your booking history.</span></p>
        </form>
        <div>
          <h3 style="margin:0 0 10px;color:var(--plum-900)">Your tickets</h3>
          ${ev.tickets.length ? ev.tickets.slice().reverse().map(tk => { const [c, l] = ticketStatus(tk); const s = ev.services.find(x => x.id === tk.svcId); return `<div class="ticket"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(tk.subject)}</b><span class="tag ${c}">${l}</span></div>
            <div style="color:var(--muted);font-size:12.5px;margin-top:2px">${tk.id} · ${esc(tk.type)} · ${s ? esc(partner(s.partnerId).name) : 'Whole event'} · ${fmtDT(tk.t)}</div>
            <p style="margin:8px 0 0;font-size:14px">${esc(tk.desc)}</p>${tk.reply ? `<div class="callout" style="margin-top:8px">${ic('message')}<span>${esc(tk.reply)}</span></div>` : ''}</div>`; }).join('') : `<div class="empty" style="padding:30px">${ic('message')}<p>No tickets yet.</p></div>`}
        </div></div>`;
    }
  };

  const notFound = () => `<div class="wrap"><div class="empty" style="padding:80px 20px">${ic('alert')}<p>That page doesn't exist.</p><a class="btn btn-primary" href="#/">Go home</a></div></div>`;

  /* ---------- WhatsApp catalog (demo: simulated chat, no WhatsApp account is connected) ---------- */
  function waLines(ev) {
    if (ev) return liveSvcs(ev).filter(s => ['confirmed', 'booked', 'paid', 'awaiting'].includes(svcStatus(s))).map(s => { const v = partner(s.partnerId), p = pkgOf(v, s.pkg); return { v, tier: p.name, detail: s.rate ? `${dietLabel(s.diet)} · ${inr(s.rate)} × ${s.guests} guests` : '', amount: svcTotal(s) }; });
    return cartLines().map(l => ({ v: l.v, tier: l.p.name, detail: l.v.perPlate ? `${dietLabel(l.diet)} · ${inr(l.unit)} × ${S.cart.event.guests} guests` : '', amount: Math.round(l.price * (1 + GST)) }));
  }
  function waModal(ev) {
    const e = ev || { ...S.cart.event, customer: S.user }, lines = waLines(ev), g = ev ? gateOf(ev) : null;
    const first = ((e.customer && e.customer.name) || (S.user && S.user.name) || '').split(' ')[0];
    const total = lines.reduce((a, l) => a + l.amount, 0), m = g && g.meeting;
    const when = m ? `${fmtDate(m.date)} at ${m.time}` : 'a time that suits you';
    const label = e.type ? `${e.type.toLowerCase()}` : 'event';
    if (!lines.length) return openModal('WhatsApp catalog', `<p style="margin:0">Add services to your cart first. Your WhatsApp catalog is built from the cart.</p>`);
    const cards = lines.map(l => `<div class="wa-card"><span class="wa-ph" ${bg(l.v.photos[0], 400)}></span><div><b>${esc(l.v.name)}</b><small>${esc(catOf(l.v.cat).short)} · ${esc(l.tier)}</small>${l.detail ? `<small>${esc(l.detail)}</small>` : ''}<span class="wa-pr">${inr(l.amount)}</span><span class="wa-vf">${ic('shield')}VivahKart Verified</span></div></div>`).join('');
    const body = `<div class="wa-demo">
      <div class="wa-phone" aria-label="WhatsApp preview">
        <div class="wa-top"><span class="wa-av">${ic('shield')}</span><div><b>VivahKart Customer Service</b><small>Business account · demo</small></div></div>
        <div class="wa-chat" id="wa-chat">
          <div class="wa-b" id="wa-1"><p>Namaste${first ? ' ' + esc(first) : ''},</p><p>This is VivahKart Customer Service. You asked about your ${esc(label)} on ${fmtDate(e.date)} for ${e.guests} guests in ${esc(e.locality)}. Here is your selection:</p>
            <ol>${lines.map(l => `<li>${esc(l.v.name)}, ${esc(l.tier)}: <b>${inr(l.amount)}</b></li>`).join('')}</ol><p><b>Total: ${inr(total)}</b> (incl. GST)</p><i>${hhmm(now())}</i></div>
          <div class="wa-cat" id="wa-2"><div class="wa-cat-h">Your catalog · ${lines.length} ${lines.length === 1 ? 'service' : 'services'}</div>${cards}</div>
          <div class="wa-b" id="wa-3"><p><b>What happens next</b></p><ol><li>We call you within 2 hours of your enquiry</li><li>Meeting with a VivahKart executive: ${esc(when)}</li><li>Payment then opens on the VivahKart website. If we miss you, please call ${CALL_NO}</li></ol>
            <p id="wa-safe" class="wa-safe">${ic('shield')}For your safety, we never ask for your OTP, card number or UPI PIN on WhatsApp.</p><i>${hhmm(now())}</i></div>
        </div>
        <div class="wa-chips"><button type="button" data-act="wa-chip" data-q="Reschedule my meeting">Reschedule meeting</button><button type="button" data-act="wa-chip" data-q="I have a question">Ask a question</button><button type="button" data-act="wa-chip" data-q="Please call me">Speak to us</button></div>
      </div>
      <div class="wa-notes"><h4>How to read this</h4>
        <ol class="wa-key"><li><b>One clear opening.</b> Who we are, which event, how many guests. No forwards, no links.</li><li><b>Your cart, line by line.</b> Names, tier and price with GST, so nothing is a surprise.</li><li><b>A catalog card per service,</b> with the partner photo and the VivahKart Verified mark.</li><li><b>Plain next steps.</b> Our call, the meeting, then payment. Call us only if we miss you.</li><li><b>A safety line.</b> We never ask for OTP, card number or UPI PIN here.</li></ol>
        <p class="note">${ic('info')}<span>This is a demo screen. In the live product our customer service sends this from the official VivahKart business number and guides the customer step by step.</span></p>
        <button type="button" class="btn btn-ghost btn-sm" data-act="wa-copy">Copy message text</button></div></div>`;
    window.__waText = `Namaste${first ? ' ' + first : ''},\nThis is VivahKart Customer Service. You asked about your ${label} on ${fmtDate(e.date)} for ${e.guests} guests in ${e.locality}. Here is your selection:\n` + lines.map((l, i) => `${i + 1}. ${l.v.name}, ${l.tier}: ${inr(l.amount)}`).join('\n') + `\nTotal: ${inr(total)} (incl. GST)\n\nWhat happens next:\n1. We call you within 2 hours of your enquiry\n2. Meeting with a VivahKart executive: ${when}\n3. Payment then opens on the VivahKart website. If we miss you, please call ${CALL_NO}\n\nFor your safety, we never ask for your OTP, card number or UPI PIN on WhatsApp.`;
    openModal('WhatsApp catalog (demo)', body, { wide: true, still: true });
  }

  const getRole = () => (S.masterAuth && S.masterAuth.role === 'MASTER') ? 'MASTER' : S.staff ? 'CONCIERGE' : (S.business && S.business.auth) ? 'PARTNER' : 'CUSTOMER';
  let masterFilter = { status: 'all', type: 'all', q: '' };
  function pageMasterDashboard() {
    const role = getRole();
    if (role !== 'MASTER') {
      setTimeout(() => go(role === 'CONCIERGE' ? '#/concierge' : role === 'PARTNER' ? '#/business-dashboard' : '#/'), 0);
      return `<div class="wrap"><div class="empty" style="padding:70px 20px">${ic('shield')}<h2 style="color:var(--plum-900);margin:0 0 6px">Unauthorized access</h2><p>Redirecting…</p></div></div>`;
    }
    const evs = S.events.slice().sort((a, b) => b.createdAt - a.createdAt).filter(ev => {
      const ok = isConciergeApproved(ev);
      if (masterFilter.status === 'in_progress' && ok) return false;
      if (masterFilter.status === 'confirmed' && !ok) return false;
      if (masterFilter.type !== 'all' && ev.type !== masterFilter.type) return false;
      if (masterFilter.q) {
        const q = masterFilter.q.toLowerCase();
        const hay = `${ev.id} ${custName(ev)} ${ev.type} ${liveSvcs(ev).map(s => partner(s.partnerId)?.name || '').join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const rows = evs.map(ev => {
      const svcs = liveSvcs(ev), ok = isConciergeApproved(ev);
      const vendorsHtml = svcs.map(s => {
        const v = partner(s.partnerId), pk = v ? pkgOf(v, s.pkg) : null;
        return `<div style="font-size:12.5px;margin-bottom:3px"><b>${esc(v ? v.name : s.partnerId)}</b> <span class="tag">${esc(pk ? pk.name : s.pkg)}</span> ${statusTag(svcStatus(s), ev)}</div>`;
      }).join('');
      return `<tr>
        <td><b>${esc(ev.id)}</b><br><small>${esc(custName(ev))}${ev.customer ? '<br>+91 ' + esc(ev.customer.phone) : ''}</small></td>
        <td><b>${esc(ev.type)}</b><br><small>${fmtDate(ev.date)} · ${ev.guests} guests</small></td>
        <td>${vendorsHtml || '<span class="muted">No services</span>'}</td>
        <td><b>${inr(evTotals(ev))}</b></td>
        <td>${ok ? `<span class="tag tag-green">${ic('check')}Confirmed</span>` : `<span class="tag tag-amber">${ic('clock')}In Progress</span>`}</td>
        <td class="r">${ok ? `<span class="tag tag-green">Approved</span>` : `<button type="button" class="btn btn-gold btn-sm" data-act="master-approve-booking" data-ev="${ev.id}">${ic('check')}Approve &amp; Confirm</button>`}</td>
      </tr>`;
    }).join('');
    return `<div class="wrap">
      <div class="page-h" style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px">
        <div><small class="eyebrow">ROLE: MASTER</small><h1>${ic('shield')} Master Bookings Dashboard</h1><p>Unified view across all 10 event categories and all businesses.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-ghost btn-sm" href="#/concierge">Concierge Queue</a><a class="btn btn-primary btn-sm" href="#/master-availability">Master Availability</a></div>
      </div>
      <div class="box" style="margin-bottom:16px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        <select class="select" data-change="master-filter-status"><option value="all" ${masterFilter.status === 'all' ? 'selected' : ''}>All Statuses</option><option value="in_progress" ${masterFilter.status === 'in_progress' ? 'selected' : ''}>In Progress</option><option value="confirmed" ${masterFilter.status === 'confirmed' ? 'selected' : ''}>Confirmed</option></select>
        <select class="select" data-change="master-filter-type"><option value="all">All Event Types</option>${EVENTS.map(e => `<option value="${esc(e.label)}" ${masterFilter.type === e.label ? 'selected' : ''}>${esc(e.label)}</option>`).join('')}</select>
        <input class="select" style="flex:1;min-width:180px" placeholder="Search booking ID, customer, or vendor…" value="${esc(masterFilter.q)}" data-change="master-filter-q">
      </div>
      <div class="box">${evs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Booking &amp; Customer</th><th>Event</th><th>Vendors &amp; Packages</th><th>Total</th><th>Status</th><th class="r">Action</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty" style="padding:30px"><p>No matching bookings found.</p></div>`}</div>
    </div>`;
  }

  function isPartnerAvailable(pid, dateIso, excludeEvId) {
    const v = partner(pid);
    if (!v) return { available: false, reason: 'Business not found' };
    if (v.busy) return { available: false, reason: 'Marked unavailable on this date' };
    const conflict = S.events.find(e => e.id !== excludeEvId && e.date === dateIso && liveSvcs(e).some(s => s.partnerId === pid && ['confirmed', 'booked', 'paid', 'awaiting'].includes(svcStatus(s))));
    if (conflict) return { available: false, reason: `Booked for ${custName(conflict)} (${conflict.id})` };
    return { available: true };
  }
  function findAvailableAlternatives(catId, dateIso, excludeIds, excludeEvId) {
    return D.PARTNERS.filter(p => p.cat === catId && !excludeIds.includes(p.id) && isPartnerAvailable(p.id, dateIso, excludeEvId).available);
  }
  function pageMasterAvailability(id) {
    const role = getRole();
    if (role !== 'MASTER') {
      setTimeout(() => go(role === 'CONCIERGE' ? '#/concierge' : role === 'PARTNER' ? '#/business-dashboard' : '#/'), 0);
      return `<div class="wrap"><div class="empty" style="padding:70px 20px">${ic('shield')}<h2 style="color:var(--plum-900);margin:0 0 6px">Unauthorized access</h2><p>Redirecting…</p></div></div>`;
    }
    const evs = S.events.slice().sort((a, b) => b.createdAt - a.createdAt);
    const ev = (id && id !== '_' ? evs.find(e => e.id === id) : null) || evs[0] || null;
    const checkDate = ev ? ev.date : isoPlus(120);
    const svcs = ev ? liveSvcs(ev) : [];
    const selectedIds = svcs.map(s => s.partnerId);
    const svcRows = ev ? svcs.map(s => {
      const v = partner(s.partnerId), av = isPartnerAvailable(s.partnerId, checkDate, ev.id);
      const isConflict = !av.available || svcStatus(s) === 'unavailable';
      const alts = isConflict ? findAvailableAlternatives(v.cat, checkDate, selectedIds, ev.id) : [];
      const approved = s.availabilityApproved;
      return `<div class="box" style="margin-bottom:12px;border-left:4px solid ${isConflict ? '#dc2626' : approved ? '#16a34a' : 'var(--gold)'}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0 0 4px">${esc(v.name)} <span class="tag">${esc(catOf(v.cat).short)}</span></h3>
            <p style="margin:0;color:var(--muted);font-size:13.5px">${pkgOf(v, s.pkg).name} · ${inr(svcTotal(s))} · Requested: <b>${fmtDate(checkDate)}</b></p>
            ${isConflict ? `<p style="margin:6px 0 0;color:#dc2626;font-size:13px"><b>Conflict:</b> ${esc(av.reason || 'Unavailable on requested date')}</p>` : `<p style="margin:6px 0 0;color:#15803d;font-size:13px">${ic('check')}Available on ${fmtDate(checkDate)}</p>`}
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            ${approved ? `<span class="tag tag-green">${ic('check')}Approved ${fmtDT(approved.t)}</span>` : (!isConflict ? `<button type="button" class="btn btn-gold btn-sm" data-act="master-approve-svc" data-ev="${ev.id}" data-svc="${s.id}">${ic('check')}Approve Availability</button>` : `<span class="tag tag-red">Conflict</span>`)}
          </div>
        </div>
        ${isConflict ? `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line);display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          ${alts.length ? `<label class="field" style="margin:0;flex:1;min-width:200px"><span>Suggested available alternative (${esc(catOf(v.cat).short)})</span><select id="alt-${s.id}">${alts.map(a => `<option value="${a.id}">${esc(a.name)} · ${esc(a.locality)}</option>`).join('')}</select></label>
          <button type="button" class="btn btn-primary btn-sm" data-act="master-swap-approve" data-ev="${ev.id}" data-svc="${s.id}">Swap &amp; Approve</button>` : `<span class="muted">No other available business in ${esc(catOf(v.cat).short)} on ${fmtDate(checkDate)}.</span>`}
        </div>` : ''}
      </div>`;
    }).join('') : `<div class="empty" style="padding:30px"><p>No active customer bookings yet. Checking all businesses for ${fmtDate(checkDate)}.</p></div>`;
    const allRows = D.PARTNERS.map(v => {
      const av = isPartnerAvailable(v.id, checkDate, ev ? ev.id : null);
      return `<tr><td><b>${esc(v.name)}</b><br><small>${esc(v.locality)}</small></td><td>${esc(catOf(v.cat).short)}</td><td>${av.available ? `<span class="tag tag-green">Available</span>` : `<span class="tag tag-red">${esc(av.reason || 'Conflict')}</span>`}</td></tr>`;
    }).join('');
    return `<div class="wrap">
      <div class="crumbs" style="margin-top:18px;color:var(--muted)"><a href="#/concierge">${ic('chevronLeft')} Concierge Console</a>${ic('chevronRight')}<span>Master Availability</span></div>
      <div class="page-h"><h1>${ic('calendar')} Master Business Availability</h1><p>Centralized vendor date check, conflict detection, and direct approval.</p></div>
      ${evs.length ? `<div class="box" style="margin-bottom:16px"><label class="field">Customer booking<select data-change="master-pick">${evs.map(e => `<option value="${e.id}" ${ev && e.id === ev.id ? 'selected' : ''}>${esc(custName(e))} · ${esc(e.type)} · ${fmtDate(e.date)} (${e.id})</option>`).join('')}</select></label></div>` : ''}
      <h2 style="margin:0 0 12px">Selected Vendors for ${ev ? `${esc(custName(ev))} (${fmtDate(checkDate)})` : fmtDate(checkDate)}</h2>
      ${svcRows}
      <div class="box" style="margin-top:24px"><h2>All Businesses · Availability on ${fmtDate(checkDate)}</h2>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Business</th><th>Category</th><th>Status</th></tr></thead><tbody>${allRows}</tbody></table></div>
      </div>
    </div>`;
  }

  /* ---------- Concierge console (VivahKart staff, demo) ---------- */
  function pageConcierge(id) {
    if (!S.staff) return `<div class="wrap"><div class="box cg-login"><small class="eyebrow">STAFF DEMO</small><h2>Concierge sign-in</h2>
      <form data-form="staff-login" class="modal-b" style="padding:0">
        <label class="field">Executive name<input name="who" required list="cg-staff" autocomplete="off" placeholder="e.g. Neha Kapoor"><datalist id="cg-staff">${EXECS.map(x => `<option value="${x}">`).join('')}</datalist></label>
        <label class="field">Demo OTP<input name="code" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="____"></label>
        <p class="note" style="margin:0">${ic('info')}<span>For this concept demo, use <b>1234</b></span></p>
        <button class="btn btn-gold btn-block" type="submit">Open customer queue ${ic('arrowRight')}</button>
        <p class="note" style="margin:0">${ic('shield')}<span>Demo access only. No real staff account or customer data service is connected.</span></p></form></div></div>`;
    const evs = S.events.slice().sort((a, b) => b.createdAt - a.createdAt);
    const open = (id && id !== '_' ? evs.find(e => e.id === id) : null) || evs[0] || null;
    const seedBtn = D.APP_MODE === 'demo' ? `<button class="btn btn-ghost btn-sm" data-act="cg-seed">${ic('plus')}Seed Demo Booking</button>` : '';
    const sel = open ? `<div class="box cg-pick"><label class="field">Active customer<select data-change="cg-pick">${evs.map(e => `<option value="${e.id}" ${e.id === open.id ? 'selected' : ''}>${esc(custName(e))} · ${esc(e.type)} · ${e.id}</option>`).join('')}</select></label>
      <div class="cg-cust"><div><b>${esc(custName(open))} · ${esc(open.type)}</b><small>${open.id} · ${fmtDate(open.date)} · ${esc(open.locality)} · ${open.guests} guests</small></div>${slaBadge(open)}</div></div>` : '';
    const rows = evs.map(ev => { const m = gateOf(ev).meeting; return `<tr><td><b>${esc(custName(ev))}</b><br><small>${ev.customer ? '+91 ' + esc(ev.customer.phone) : ''}</small></td><td>${esc(ev.name)}<br><small>${fmtDate(ev.date)} · ${ev.guests} guests${m ? ` · meeting ${fmtDate(m.date)} ${esc(m.time)}` : ''}</small></td><td>${inr(evTotals(ev))}<br><small>${ago(ev.createdAt)}</small></td><td>${gateTag(ev)}${bpOk(ev) ? '' : '<br><small>Blueprint pending</small>'}</td><td class="r"><a class="btn btn-primary btn-sm" href="#/concierge/${ev.id}">Open</a></td></tr>`; }).join('');
    return `<div class="wrap">
      <div class="page-h"><small class="eyebrow">SIGNED IN AS ${esc(S.staff.name).toUpperCase()}</small><h1>${ic('headset')} Customer verification queue</h1><p>Two-hour response window from each booking request. ${D.APP_MODE === 'demo' ? '<span class="tag tag-amber">Demo</span>' : ''} <button class="link-btn" data-act="staff-logout">Log out</button> ${evs.length ? seedBtn : ''}</p></div>
      ${open ? sel + cgDetail(open) : `<div class="empty" style="padding:26px">${ic('headset')}<p>No bookings in queue. ${D.APP_MODE === 'demo' ? 'Send a booking request from the customer side, or seed a demo booking.' : 'Customer booking requests appear here.'}</p>${seedBtn}</div>`}
      ${evs.length > 1 ? `<details class="box cg-all"><summary>All bookings (${evs.length})</summary><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Customer</th><th>Event</th><th>Value</th><th>Status</th><th class="r"></th></tr></thead><tbody>${rows}</tbody></table></div></details>` : ''}</div>`;
  }
  const SIG_LBL = { 'viewed-sme': ['eye', 'Viewed See My Event'], 'asked-rooms': ['home', 'Asked about rooms'], 'tapped-perk': ['gift', 'Tapped the perk'], 'viewed-act3': ['heart', 'Explored Your celebration'] };
  const CG_PROMPTS = [['What is most important to you about the venue?'], ['Is there a colour theme or style you are drawn to?'], ['Any dietary requirements we should know?'], ['Would you like to walk through the venue before deciding?', true]];
  const CG_ASKED = {};
  const ago = t => { const m = Math.max(0, Math.round((now() - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  function cgWarm(ev) {
    const j = journeyOf(ev), sg = j.signals || [], has = t => sg.some(x => x.type === t);
    const move = has('tapped-perk') || j.visitRequested ? 'Offer the walk-through.' : has('viewed-act3') ? 'They are imagining their event. Ask what they would change.' : (gateOf(ev).held && !j.blueprintApproved) ? 'Blueprint is ready for the customer to approve.' : 'Ask about their vision for the day.';
    const tags = sg.length ? sg.map(x => { const l = SIG_LBL[x.type] || ['info', x.type]; return `<span class="tag tag-amber">${ic(l[0])}${l[1]} <small>${ago(x.t)}</small></span>`; }).join('') : '<span class="muted">No customer activity yet.</span>';
    const pr = CG_PROMPTS.filter(p => !p[1] || sg.length || j.visitRequested);
    return `<div class="box cg-signals"><h3>${ic('eye')} Warm signals</h3><div class="cg-sig-tags">${tags}</div></div>
      <div class="box cg-suggest"><h3>${ic('message')} Suggested next move</h3><p>${move}</p></div>
      <details class="box cg-prompts" open><summary>Conversation prompts</summary>${pr.map(p => `<label><input type="checkbox" data-change="cg-prompt" data-k="${ev.id}|${esc(p[0])}" ${CG_ASKED[ev.id + '|' + p[0]] ? 'checked' : ''}> <span>${esc(p[0])}</span></label>`).join('')}</details>`;
  }
  function cgDetail(ev) {
    const g = gateOf(ev), m = g.meeting, svcs = liveSvcs(ev), bp = bpOk(ev), vf = verified(g);
    const total = svcs.filter(s => ['awaiting', 'confirmed', 'booked', 'paid'].includes(svcStatus(s))).reduce((a, s) => a + svcTotal(s), 0);
    const canUnlock = !g.unlocked && !!g.held && vf && bp;
    const chk = (ok, t) => `<li class="${ok ? 'ok' : ''}"><span class="ck">${ok ? '✓' : '○'}</span>${t}</li>`;
    const calls = g.calls.map(c => `<div class="gate-log"><div><span>${ic('phone')}${c.dir === 'in' ? 'Inbound' : 'Outbound'} · ${hhmm(c.t)}${c.note ? ' · ' + esc(c.note) : ''}</span><b class="${c.result === 'Answered' ? 'ok' : 'miss'}">${esc(c.result)}</b></div></div>`).join('') + (g.inbound ? `<div class="gate-log"><div><span>${ic('phone')}Inbound · ${hhmm(g.inbound.t)}${g.inbound.note ? ' · ' + esc(g.inbound.note) : ''}</span><b class="ok">Received</b></div></div>` : '');
    const s1 = `<div class="box cg-step2"><h3><span class="cg-n">1</span>Welcome Conversation</h3>
      <p class="gate-p">${m ? `Slot: ${fmtDate(m.date)} · ${esc(m.time)} · ${esc(m.mode)}${m.changes ? ` <small>(rescheduled ${m.changes}×)</small>` : ''}` : 'No slot yet. The customer can also pick one on their My Event page.'}</p>
      ${g.held ? `<span class="tag tag-green">${ic('check')}Held ${fmtDT(g.held)}</span>` : `${slotForm(ev, 'Save slot')}<button type="button" class="btn btn-primary" style="margin-top:10px" data-act="cg-held" data-ev="${ev.id}" ${m ? '' : 'disabled'}>Mark conversation held</button>`}</div>`;
    const s2 = `<div class="box cg-step2 cg-callbox"><h3><span class="cg-n">2</span>Calls and verification</h3>
      <p class="gate-p">An Answered outcome or an inbound call marks the customer verified.</p>
      <div class="call-row"><label class="field">Outbound call outcome<select class="cg-out">${['Answered', 'No answer', 'Busy', 'Voicemail'].map(o => `<option>${o}</option>`).join('')}</select></label>
      <label class="field">Call note<input class="cg-note" maxlength="140" placeholder="e.g. Confirmed venue and date"></label></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn btn-gold" data-act="cg-log-out" data-ev="${ev.id}">Log outbound call</button><button type="button" class="btn btn-ghost" data-act="cg-inbound" data-ev="${ev.id}">Log inbound call</button></div>
      ${calls}<p class="gate-p" style="margin-top:10px">Customer verified: <b>${vf ? 'Yes' : 'Not yet'}</b></p></div>`;
    const s3 = `<div class="box cg-step2"><h3><span class="cg-n">3</span>Host review and unlock</h3>
      <ul class="cg-chk">${chk(!!g.held, 'Conversation held')}${chk(vf, 'Customer verified')}${chk(bp, 'Blueprint approved')}</ul>
      ${bp ? '' : `<div class="avail warn">${ic('alert')}<span>Waiting for the customer to approve the event blueprint on their My Event page.</span></div>${D.APP_MODE === 'demo' ? `<button class="btn btn-ghost btn-sm" data-act="cg-bp-demo" data-ev="${ev.id}">Approve as customer (demo)</button>` : ''}`}
      ${g.unlocked ? `<span class="tag tag-green">${ic('check')}Unlocked ${fmtDT(g.unlocked.t)} by ${esc(g.unlocked.by)}</span>${ev.payments.length ? `<p class="note">${ic('check')}<span>Customer has paid.</span></p>` : ''}` : `<button class="btn btn-gold btn-block" data-act="cg-unlock" data-ev="${ev.id}" ${canUnlock ? '' : 'disabled'}>Unlock Payment</button>`}
      <p class="note" style="margin-top:8px">${ic('info')}<span>The customer approves the Event Blueprint in My Event; concierge cannot approve it on their behalf.</span></p></div>`;
    const wa = g.unlocked ? `<div class="box cg-wa-done"><div class="gate-card ok">${ic('check')}<div><b>WhatsApp booking summary delivered</b><span>Sent automatically when payment was unlocked · demo only, no real message is sent</span></div></div><button type="button" class="btn btn-ghost" style="margin-top:10px" data-act="cg-wa-confirm" data-ev="${ev.id}"><span class="wa-dot"></span>View WhatsApp confirmation</button></div>` : '';
    return `${pipeCards(ev)}
    <div class="cg-grid"><div>${s1}${s2}${s3}${wa}</div>
    <div>${bpSummary(ev)}
      <div class="box"><h2>Cart and partner replies</h2>${svcs.map(s => { const v = partner(s.partnerId), ss = svcStatus(s); return `<div class="status-row"><div class="ph" ${bg(v.photos[0], 200)}></div><div><h4>${esc(v.name)}</h4><div class="sub">${esc(catOf(v.cat).short)} · ${pkgOf(v, s.pkg).name}${svcMeta(s)} · ${inr(svcTotal(s))}</div>${s.query && ss !== 'awaiting' ? `<div class="qa"><small>Customer asked: ${esc(s.query)}</small></div><div class="qa reply">${ic('message')}<span>${esc(s.reply)}</span></div>` : ''}</div><div>${statusTag(ss, ev)}</div></div>`; }).join('')}</div>
      ${cgWarm(ev)}
      <div class="box"><h2>Notes from calls</h2><label class="field"><span class="sr-only">Notes</span><textarea data-change="cg-notes" data-ev="${ev.id}" rows="4" placeholder="Requirements, budget, family preferences, anything the partners should know…">${esc(g.notes)}</textarea></label></div>
    </div></div>`;
  }


  /* ---------- render ---------- */
  let lastPath = null, lastSig = '';
  function render() {
    tick();
    lastSig = liveSignature();
    const r = route();
    const [p0, p1] = r.parts;
    let html;
    if (!p0) html = pageHome();
    else if (p0 === 'event') html = pageEvent(p1, r.q);
    else if (p0 === 'category') html = pageCategory(p1, r.q);
    else if (p0 === 'partner') html = pagePartner(p1, r.q);
    else if (p0 === 'compare') html = pageCompare();
    else if (p0 === 'search') html = pageSearch(r.q);
    else if (p0 === 'cart') html = pageCart();
    else if (p0 === 'checkout') html = pageCheckout(p1);
    else if (p0 === 'my-event') html = pageMyEvent(p1);
    else if (p0 === 'blueprint') html = pageBlueprint(p1);
    else if (p0 === 'confirmed') html = pageConfirmed(p1);
    else if (p0 === 'bookings') html = pageBookings(r.parts, r.q);
    else if (p0 === 'categories') html = pageCategories();
    else if (p0 === 'mandir') html = pageMandir();
    else if (p0 === 'about') html = pageAbout();
    else if (p0 === 'partners') html = pagePartners(r.q);
    else if (p0 === 'offers') html = pageOffers();
    else if (p0 === 'wishlist') html = pageWishlist();
    else if (p0 === 'business' || p0 === 'business-dashboard' || p0 === 'partner-dashboard') html = (S.business && S.business.auth) ? pageBusinessPortal(p0 === 'business' ? (p1 || 'dashboard') : 'dashboard', r.q) : pageBusinessGate();
    else if (p0 === 'concierge') html = pageConcierge(p1);
    else if (p0 === 'business-login') { html = pageHome(); setTimeout(() => loginModal(null, 'business'), 0); }
    else if (p0 === 'master') html = pageMasterDashboard();
    else if (p0 === 'master-availability') html = pageMasterAvailability(p1);
    else html = notFound();
    const isCustomerSubpage = !!p0 && !['business', 'business-dashboard', 'partner-dashboard', 'concierge'].includes(p0);
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('immersive-theme', isCustomerSubpage);
    }
    header();
    $('#app').innerHTML = html;
    if (r.path !== lastPath) { window.scrollTo(0, 0); lastPath = r.path; }
    dockRender();
  }
  // Refresh time-simulated states (partner replies, refunds, reschedules) without disturbing typing.
  setInterval(() => {
    slaTick();
    const p0 = route().parts[0];
    if (!['checkout', 'my-event', 'bookings', 'concierge'].includes(p0) || liveSignature() === lastSig) return;
    const a = document.activeElement;
    if (a && $('#app').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }, 1000);

  /* ---------- Demo dock: WhatsApp live thread, Concierge tab, demo clock (session-only state, never persisted) ---------- */
  const WA_SAFE = 'VivahKart safety notice: We never ask for OTP, card number or UPI PIN on WhatsApp.';
  // Spec section 7 message table. Moments not yet wired (perk, blueprint) are ready for later tasks to push.
  const WA_MSG = {
    preview: () => 'Your event is ready to see.',
    host: h => `${h.name}, your VivahKart host, will call you within 2 hours.`,
    miss: () => `We tried to reach you. You can call us any time on ${CALL_NO}.`,
    perk: () => 'Your walk-through is confirmed. We look forward to meeting you.',
    blueprint: () => 'Your event blueprint is ready to review and approve.',
    payment: () => 'You can now pay on the VivahKart website.\n' + WA_SAFE,
    booked: () => 'Congratulations! Your booking is confirmed. You will receive a detailed confirmation shortly.',
    confirm: n => `✔ ${n} has confirmed your date.`,
    unavailable: n => `${n} is not available on your date. Your host will suggest alternatives.`
  };
  function waThreadPush(ev, type, text, from) {
    const th = journeyOf(ev).waThread, t = now();
    if (th.some(m => m.type === type && m.text === text && t - m.t < 2000)) return false;
    th.push({ t, type, text, status: 'sent', from: from || 'sk' });
    return true;
  }
  const waOnce = (ev, type, text) => journeyOf(ev).waThread.some(m => m.type === type) ? false : waThreadPush(ev, type, text);
  function waCatalog(ev, head) {
    const sv = liveSvcs(ev), st = sv.map(svcStatus), done = st.filter(x => x !== 'awaiting').length;
    const lines = sv.map((s, i) => `${st[i] === 'awaiting' ? '⏳' : '✔'} ${partner(s.partnerId).name} · ${catOf(partner(s.partnerId).cat).short}`);
    return `${head}\n${lines.join('\n')}\n${done === 0 ? `0 of ${sv.length} confirmed` : `${done} completed · ${sv.length - done} pending`}`;
  }
  // Pushes messages as each moment is reached. Only events that already have a thread (created via Send requests) take part.
  function waWatch() {
    let ch = false;
    S.events.forEach(ev => {
      if (!ev.journey || !ev.journey.waThread.length) return;
      const j = ev.journey, g = gateOf(ev), sv = liveSvcs(ev);
      let fresh = false;
      sv.forEach(s => {
        const ss = svcStatus(s), v = partner(s.partnerId);
        if (ss === 'awaiting' || ss === 'cancelled') return;
        if (waOnce(ev, 'confirm:' + s.id, (ss === 'unavailable' ? WA_MSG.unavailable : WA_MSG.confirm)(v.name))) { ch = true; fresh = true; }
      });
      // One catalog refresh per tick, after every confirm message, carrying the final count.
      if (fresh) waOnce(ev, 'catalog:' + sv.filter(x => svcStatus(x) !== 'awaiting').length, waCatalog(ev, 'Your catalog'));
      const stg = JOURNEY.findIndex(x => x[0] === journeyStage(ev));
      if (stg >= 2 && waOnce(ev, 'host', WA_MSG.host(j.host))) ch = true;
      g.calls.forEach(c => { if (c.result === 'No answer' && waOnce(ev, 'miss:' + c.n, WA_MSG.miss())) ch = true; });
      if (stg >= 3 && waOnce(ev, 'payment', WA_MSG.payment())) ch = true;
    });
    if (ch) save();
    return ch;
  }

  const DOCK = { open: false, tab: 'wa', seen: {} };
  let dockHtmlLast = '';
  function dockEvent() {
    const r = route(), id = ['my-event', 'blueprint', 'confirmed'].includes(r.parts[0]) ? r.parts[1] : null;
    return S.events.find(e => e.id === id) || [...S.events].reverse().find(e => e.journey && e.journey.waThread.length) || S.events[S.events.length - 1];
  }
  const clockText = () => new Date(now()).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const waUnread = ev => ev ? Math.max(0, journeyOf(ev).waThread.length - (DOCK.seen[ev.id] || 0)) : 0;
  function dockHtml(ev) {
    const th = ev ? journeyOf(ev).waThread : [];
    if (DOCK.open && DOCK.tab === 'wa' && ev) DOCK.seen[ev.id] = th.length;
    const clock = `<div class="demo-clock"><div class="dc-h"><b>Demo clock</b><span id="dock-time">${clockText()}</span></div>
      <div class="dc-b">${[1, 60, 180].map(n => `<button type="button" class="${CLOCK.speed === n ? 'on' : ''}" data-act="clock-speed" data-speed="${n}" aria-pressed="${CLOCK.speed === n}">${n}×</button>`).join('')}<button type="button" class="dc-reset" data-act="clock-reset">Reset</button></div></div>`;
    const wa = !ev ? '<p class="dock-empty">No event yet.</p>' : `<div class="wa-thread" id="wa-thread" role="log" aria-live="polite">
        ${th.length ? th.map(m => `<div class="wa-msg ${m.from === 'me' ? 'me' : 'sk'}"><span class="wa-t">${esc(m.text)}</span><small>${hhmm(m.t)}</small></div>`).join('') : '<p class="dock-empty">Messages appear here after you send your requests.</p>'}
      </div>
      <div class="wa-foot"><p class="wa-safe">${ic('info')}<span>${WA_SAFE}</span></p>
        <div class="wa-chips">${['Reschedule', 'Ask a question', 'Speak to my host'].map(c => `<button type="button" data-act="dock-chip" data-chip="${c}">${c}</button>`).join('')}</div></div>`;
    const cg = !ev ? '<p class="dock-empty">No event yet.</p>' : `<div class="dock-cg">${cgDetail(ev)}</div>`;
    return `<div class="dock-h"><b>${ic('message')} VivahKart Demo mode</b><button type="button" class="x-btn" data-act="dock-toggle" aria-label="Close demo dock">${ic('x')}</button></div>
      ${clock}
      <div class="dock-tabs" role="tablist"><button role="tab" aria-selected="${DOCK.tab === 'wa'}" class="${DOCK.tab === 'wa' ? 'on' : ''}" data-act="dock-tab" data-tab="wa">WhatsApp</button><button role="tab" aria-selected="${DOCK.tab === 'cg'}" class="${DOCK.tab === 'cg' ? 'on' : ''}" data-act="dock-tab" data-tab="cg">Concierge</button></div>
      <div class="dock-body ${DOCK.tab === 'wa' ? 'wa' : 'cg'}">${DOCK.tab === 'wa' ? wa : cg}</div>`;
  }
  // Re-renders only the dock (not the page). Skips the DOM write when nothing but the ticking clock changed.
  function dockRender() {
    let root = $('#demo-dock'); if (!root) return;
    const ev = dockEvent();
    document.body.classList.toggle('dock-open', DOCK.open);
    if (!DOCK.open) {
      const n = waUnread(ev);
      root.className = 'dock-closed';
      const h = ev ? `<button type="button" class="dock-toggle" data-act="dock-toggle" aria-label="Open demo dock${n ? ', ' + n + ' new messages' : ''}">${ic('message')}${n ? `<span class="dock-badge">${n}</span>` : ''}</button>` : '';
      if (h !== dockHtmlLast) { root.innerHTML = h; dockHtmlLast = h; }
      return;
    }
    root.className = 'demo-dock';
    const h = dockHtml(ev), key = h.replace(/(<span id="dock-time">)[^<]*/, '$1');
    const fa = document.activeElement;
    if (key !== dockHtmlLast && fa && root.contains(fa) && /INPUT|TEXTAREA|SELECT/.test(fa.tagName)) return; // keep typing and focus
    if (key !== dockHtmlLast) {
      const old = $('.dock-body', root), top = old ? old.scrollTop : 0, wasEnd = !old || old.scrollHeight - old.scrollTop - old.clientHeight < 40;
      root.innerHTML = h; dockHtmlLast = key;
      const nb = $('.dock-body', root);
      if (nb) nb.scrollTop = DOCK.tab === 'wa' && wasEnd ? nb.scrollHeight : top;
    } else { const t = $('#dock-time', root); if (t) t.textContent = clockText(); }
  }
  // Demo clock: at speed N, every real second adds (N - 1) seconds so now() runs N times faster.
  let clockTimer = null;
  function clockSet(speed) {
    CLOCK.speed = speed;
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    if (speed !== 1) clockTimer = setInterval(() => { CLOCK.offset += (CLOCK.speed - 1) * 1000; }, 1000);
  }
  setInterval(() => { waWatch(); dockRender(); }, 1000);

  /* ---------- auth (demo OTP) ---------- */
  let afterLogin = null;
  function loginModal(then, tab = 'customer') {
    if (then !== undefined) afterLogin = then || null;
    const isBiz = tab === 'business' || tab === 'partner';
    const seg = `<div class="seg seg2" role="tablist"><button role="tab" aria-selected="${!isBiz}" class="${!isBiz ? 'on' : ''}" data-act="login-tab" data-tab="customer">${ic('user')}Customer</button><button role="tab" aria-selected="${isBiz}" class="${isBiz ? 'on' : ''}" data-act="login-tab" data-tab="business">${ic('store')}Business</button></div>`;
    if (isBiz) return openModal('Login / Sign Up', `${seg}<form data-form="business-login" class="modal-b" style="padding:0">
      <p style="margin:0;color:var(--muted)">For venues, decorators, photographers and other VivahKart businesses.</p>
      <label class="field">Your business<select name="pid" required><option value="" disabled selected>Choose your business…</option><option value="__master__">Master</option>${D.CATEGORIES.map(c => `<optgroup label="${esc(c.name)}">${D.PARTNERS.filter(v => v.cat === c.id).map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="field">Registered mobile<input name="phone" required inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit number" autocomplete="off"></label>
      <button class="btn btn-primary" type="submit">Send OTP</button>
      <p class="note">${ic('info')}<span>Demo OTP: <b>1234</b>. Verified Business access.</span></p>
      <p class="note" style="margin-top:4px">${ic('headset')}<span>Concierge team? <button type="button" class="link-btn" data-act="staff-login">Sign in here</button></span></p></form>`);
    openModal('Login / Sign Up', `${seg}<form data-form="login-phone" class="modal-b" style="padding:0">
      <p style="margin:0;color:var(--muted)">Name and mobile number. Demo only: nothing leaves this browser.</p>
      <label class="field">Your name<input name="name" required placeholder="e.g. Priya Sharma" autocomplete="off"></label>
      <label class="field">Mobile number<input name="phone" required inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit number" autocomplete="off"></label>
      <button class="btn btn-primary" type="submit">Send OTP</button></form>`);
  }

  /* ---------- actions ---------- */
  function addSvcsToEvent(ev, lines, base) {
    lines.forEach((l, i) => ev.services.push({
      id: code('SV'), partnerId: l.v.id, pkg: l.p.id, price: l.price, rate: l.v.perPlate ? l.unit : 0, guests: ev.guests, diet: l.diet, requestedAt: base,
      respondAt: base + 1600 * (i + 1) + (l.v.busy ? 900 : 0),
      response: l.v.busy ? 'unavailable' : 'confirmed',
      confirmId: 'CNF-' + Math.floor(1000 + Math.random() * 9000), paid: 0, query: S.cart.query || '', reply: makeReply(l.v, S.cart.query || ''), qConfirmed: false
    }));
  }
  function createEventFromCart() {
    const lines = cartLines();
    if (!lines.length) return null;
    const ce = S.cart.event;
    const tNow = now();
    const ev = {
      id: 'VK-EV-' + Math.floor(10000 + Math.random() * 89999),
      name: ce.name || `My ${ce.type}`,
      type: ce.type, date: ce.date, guests: ce.guests, locality: ce.locality,
      createdAt: tNow, services: [], payments: [], refunds: [], cancellations: [], reschedules: [], tickets: [],
      customer: S.user ? { name: S.user.name, phone: S.user.phone } : null
    };
    addSvcsToEvent(ev, lines, tNow);
    S.events.push(ev);
    waThreadPush(ev, 'catalog', waCatalog(ev, 'Your catalog'));
    S.cart.query = '';
    S.cart.items = [];
    save();
    return { ev, count: lines.length };
  }
  function sendRequests() {
    const res = createEventFromCart();
    if (!res) return;
    go('#/my-event/' + res.ev.id);
    toast('Your booking is with our concierge team', 'headset');
  }

  const ACT = {
    toast(el) { toast(el.dataset.msg || 'Done', 'check'); },
    'close-toast'(el) { closeModal(); toast(el.dataset.msg || 'Done', 'check'); },
    'biz-pick-file'() { const i = $('#biz-file-inp'); if (i) i.click(); },
    'sme-tab'(el) {
      SME.act = +el.dataset.n;
      const sev = S.events.find(e => e.id === (el.closest('.sme-stage') || {dataset: {}}).dataset.ev);
      signal(sev, 'viewed-sme'); if (SME.act === 3) signal(sev, 'viewed-act3');
      smeRefresh(el);
    },
    'sme-mode'(el) {
      SME.viewMode = el.dataset.mode;
      smeRefresh(el);
    },
    'sme-scene'(el) {
      SME.scene = el.dataset.sc;
      smeRefresh(el);
    },
    'sme-fullscreen'(el) {
      const stage = el.closest('.sme-stage');
      const ev = S.events.find(e => e.id === (stage ? stage.dataset.ev : null)) || S.events[0];
      if (!ev) return;
      const v = smeVenue(ev);
      if (!v) return;
      const a = D.VENUE_ANCHORS[v.id] || { scenes: {} };
      const sc = el.dataset.sc || SME.scene || 'celebration';
      const scene = (a.scenes && a.scenes[sc]) || { photo: a.celebrationPhoto || 'photo-1519689950823-0a2251441815', caption: 'Wedding celebration' };
      openModal(`${sc.charAt(0).toUpperCase() + sc.slice(1)} View · ${v.name}`, `
        <div class="sme-fs-modal">
          <div class="sme-photo sme-fs-photo" ${bg(scene.photo, 1600)} role="img" aria-label="${esc(scene.caption)}">
            <span class="sme-imp">${SME_LABEL}</span>
          </div>
          <p class="sme-fs-caption"><b>${sc.toUpperCase()}</b> · ${esc(scene.caption)}</p>
          <div class="sme-fs-meta">
            <span class="tag tag-gold">${ev.guests} Guests Allocated</span>
            <span class="tag tag-plum">${esc(v.name)}</span>
            <span class="tag tag-grey">${esc(catOf(v.cat).name)}</span>
          </div>
        </div>
      `, { wide: true });
    },
    'sme-spot'(el) {
      SME.tip = SME.tip === el.dataset.k ? null : el.dataset.k;
      if (/^room/.test(el.dataset.k)) signal(S.events.find(e => e.id === (el.closest('.sme-stage') || {dataset: {}}).dataset.ev), 'asked-rooms');
      smeRefresh(el);
    },
    'reserve-perk'(el) {
      const box = el.closest('.perk-card'), ev = S.events.find(e => e.id === box.dataset.ev);
      if (!ev) return;
      journeyOf(ev).visitRequested = now();
      signal(ev, 'tapped-perk');
      waOnce(ev, 'visit', 'Walk-through confirmed \u2714 Your private walk-through and tasting this Saturday is reserved. Your host will share the time and gate details here.');
      save();
      document.querySelectorAll('.perk-card[data-ev="' + ev.id + '"]').forEach(c => { c.outerHTML = perkCard(ev); });
    },
    'sme-elem'(el) { SME.dtip = SME.dtip === el.dataset.k ? null : el.dataset.k; smeRefresh(el); },
    'cg-draft-blueprint'(el) { go('#/blueprint/' + el.dataset.ev); },
    'approve-blueprint'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), j = ev && journeyOf(ev);
      if (!ev || j.blueprintApproved) return;
      j.blueprintApproved = now();
      waThreadPush(ev, 'blueprint-approved', 'Your event blueprint has been approved');
      save(); go('#/my-event/' + ev.id); toast('Blueprint approved. Our concierge will take it forward.', 'check');
    },
    'bp-change'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev); if (!ev || S.staff) return;
      waThreadPush(ev, 'bp-change', 'I would like to change something in my Blueprint.', 'me');
      waThreadPush(ev, 'bp-change-r', `${journeyOf(ev).host.name.split(' ')[0]} will get back to you shortly to make the change.`);
      save(); DOCK.open = true; DOCK.tab = 'wa'; dockRender();
    },
    'dock-toggle'() { DOCK.open = !DOCK.open; dockRender(); },
    'dock-tab'(el) { DOCK.tab = el.dataset.tab; dockRender(); },
    'clock-speed'(el) { clockSet(+el.dataset.speed || 1); dockRender(); },
    'clock-reset'() { CLOCK.offset = 0; clockSet(1); render(); },
    'dock-chip'(el) {
      const ev = dockEvent(); if (!ev) return;
      const c = el.dataset.chip, h = journeyOf(ev).host;
      const rep = { 'Reschedule': 'No problem. You can change your walk-through time from My Event, or tell your host on the call.', 'Ask a question': 'Of course. Your host will answer every question on your call.', 'Speak to my host': `${h.name} will call you within 2 hours.` }[c];
      if (waThreadPush(ev, 'q:' + c, c, 'me')) waThreadPush(ev, 'qr:' + c, rep);
      save(); dockRender();
    },
    'close-modal': closeModal,
    'modal-bg': (el, e) => { if (e.target === el) closeModal(); },
    scroll(el) {
      const id = el.dataset.target;
      closeModal();
      const doScroll = () => { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      if (route().parts.length) { go('#/'); setTimeout(doScroll, 60); } else doScroll();
    },
    journey() {
      openModal('Customer Journey', `<div class="journey">
          <a class="phone" href="#/" data-act="scroll" data-target="categories" aria-label="Browse categories">${phoneHome()}</a>
          <span class="journey-arrow">${ic('arrowRight')}</span>
          <a class="phone" href="#/cart" aria-label="Open my cart">${phoneCart()}</a>
          <span class="journey-arrow">${ic('arrowRight')}</span>
          <a class="phone" href="#/bookings" aria-label="Open my bookings">${phoneDone()}</a>
        </div>
        <div class="journey-caps"><div><b>1 · Discover</b>Browse 12 categories</div><div><b>2 · One cart</b>Each partner confirms</div><div><b>3 · Booked</b>Track every service</div></div>
        <div class="modal-f"><a class="btn btn-gold" href="#/category/venues">Start planning ${ic('arrowRight')}</a></div>`, { wide: true });
    },
    'toggle-compare'(el) { toggleCompare(el.dataset.vid); render(); },
    'clear-compare'() { S.compare = []; save(); render(); },
    'save-later'(el) {
      const vid = el.dataset.vid;
      const v = partner(vid);
      const ex = inCart(vid);
      const pkgId = (ex && ex.pkg) || (v ? getPartnerSelection(v) : 'silver');
      const existingSaved = S.cart.saved.find(s => s.partnerId === vid);
      if (existingSaved) existingSaved.pkg = pkgId;
      else S.cart.saved.push({ partnerId: vid, pkg: pkgId });
      S.cart.items = S.cart.items.filter(i => i.partnerId !== vid);
      save(); render(); toast('Saved for later', 'bookmark');
    },
    'move-saved'(el) { ACT['save-later'](el); },
    'saved-to-cart'(el) {
      const vid = el.dataset.vid, sv = S.cart.saved.find(s => s.partnerId === vid);
      const v = partner(vid);
      const pkgId = (sv && sv.pkg) || (v ? getPartnerSelection(v) : 'silver');
      const diet = (S.selectedPkgs && S.selectedPkgs[vid] && S.selectedPkgs[vid].diet) || S.cart.diet || 'veg';
      S.cart.saved = S.cart.saved.filter(s => s.partnerId !== vid);
      if (!inCart(vid)) S.cart.items.push({ partnerId: vid, pkg: pkgId, diet });
      setPartnerSelection(vid, pkgId, diet);
      render(); toast('Moved to cart', 'cart');
    },
    'remove-saved'(el) { S.cart.saved = S.cart.saved.filter(s => s.partnerId !== el.dataset.vid); save(); render(); },
    'remove-cart'(el) {
      const vid = el.dataset.vid;
      const v = partner(vid);
      S.cart.items = S.cart.items.filter(i => i.partnerId !== vid);
      if (v && PL && !S.cart.items.some(i => { const vp = partner(i.partnerId); return vp && vp.cat === v.cat; })) {
        PL.cats = (PL.cats || []).filter(x => x !== v.cat);
        if (PL.picks) delete PL.picks[v.cat];
        if (PL.pkgs) delete PL.pkgs[v.cat];
      }
      save(); render(); toast('Removed from cart', 'trash');
    },
    'clear-cart'() {
      S.cart.items = [];
      if (PL) { PL.cats = []; PL.picks = {}; PL.pkgs = {}; }
      save(); render(); toast('Cart cleared', 'trash');
    },
    'pg-remove-cart'(el) {
      ACT['remove-cart'](el);
    },
    'demo-cart'() {
      S.cart.items = [['royal-banquet', 'silver'], ['phoolwari', 'silver'], ['candid-frames', 'silver'], ['mithaas', 'silver'], ['beat-factory', 'silver'], ['glam-neha', 'silver']].map(([partnerId, pkg]) => ({ partnerId, pkg, diet: 'veg' }));
      S.cart.event.type = 'Wedding'; save(); render(); toast('Sample wedding cart added');
    },
    'send-requests'() { if (!S.user) loginModal(sendRequests); else sendRequests(); },
    'remove-svc'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), s = ev.services.find(x => x.id === el.dataset.svc);
      s.removed = true; save(); render(); toast('Removed. Your other services are unaffected.');
    },
    login() { loginModal(() => render()); },
    'business-login'(el, e) {
      if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return;
      if (e) e.preventDefault();
      loginModal(null, 'business');
    },
    'partner-login'() { loginModal(null, 'business'); },
    'staff-login'() {
      const staffList = ['Ananya Sharma (Concierge Lead)', 'Rahul Verma (Relationship Manager)', 'Priya Iyer (Operations)', 'Vikram Malhotra (Executive)'];
      openModal('Staff Login', `<form data-form="staff-login" class="modal-b" style="padding:0">
        <p style="margin:0;color:var(--muted)">For VivahKart operations and concierge staff.</p>
        <label class="field">Executive name<input name="who" required list="cg-staff" autocomplete="off" placeholder="e.g. Ananya Sharma"><datalist id="cg-staff">${staffList.map(x => `<option value="${x.split(' (')[0]}">`).join('')}</datalist></label>
        <label class="field">Demo OTP<input name="code" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="____"></label>
        <button class="btn btn-primary" type="submit">Sign in</button>
        ${D.APP_MODE === 'demo' ? `<p class="note">${ic('info')}<span>Demo OTP: <b>1234</b></span></p>` : ''}</form>`);
    },
    'biz-menu-toggle'() {
      const sb = $('#biz-sidebar'), bd = $('#biz-sidebar-backdrop');
      if (sb) sb.classList.toggle('open');
      if (bd) bd.classList.toggle('open');
    },
    'biz-menu-close'() {
      const sb = $('#biz-sidebar'), bd = $('#biz-sidebar-backdrop');
      if (sb) sb.classList.remove('open');
      if (bd) bd.classList.remove('open');
    },
    'biz-nav-click'(el) {
      const sb = $('#biz-sidebar'), bd = $('#biz-sidebar-backdrop');
      if (sb) sb.classList.remove('open');
      if (bd) bd.classList.remove('open');
      const href = el.getAttribute('href');
      if (href) go(href);
    },
    'biz-media-tab'(el) {
      BIZ.photoTab = el.dataset.tab;
      render();
    },
    'biz-media-cat'(el) {
      BIZ.photoCat = el.dataset.cat;
      render();
    },
    'biz-toggle-live'(el) {
      const v = getBizVenue();
      const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
      const p = photos.find(x => x.id === el.dataset.id);
      if (!p) return;
      const isLive = p.status === 'published' || p.status === 'live';
      p.status = isLive ? 'archived' : 'live';
      save(); render();
      toast(isLive ? 'Photo moved to Archive (Hidden from customer view)' : 'Photo is now LIVE on customer page!', isLive ? 'undo' : 'check');
    },
    'biz-toggle-archive'(el) {
      const v = getBizVenue();
      const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
      const p = photos.find(x => x.id === el.dataset.id);
      if (!p) return;
      p.status = p.status === 'archived' ? 'live' : 'archived';
      save(); render();
      toast(p.status === 'archived' ? 'Photo moved to Archive' : 'Photo unarchived & LIVE on site', 'check');
    },
    'biz-delete-photo'(el) {
      const v = getBizVenue();
      const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
      const p = photos.find(x => x.id === el.dataset.id);
      openModal('Remove Photo', `<div class="modal-b" style="padding:0">
        <p style="margin:0 0 12px">Are you sure you want to permanently remove <b>${esc(p ? p.title : 'this photo')}</b> from your library?</p>
        <p class="note" style="margin:0 0 16px">${ic('alert')}<span>This action cannot be undone. It will be removed from both business media and the customer page.</span></p>
        <div class="modal-f" style="justify-content:flex-end;gap:10px">
          <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button class="btn btn-primary" style="background:#DC2626;border-color:#DC2626" data-act="biz-confirm-delete" data-id="${el.dataset.id}">Delete Permanently</button>
        </div>
      </div>`);
    },
    'biz-confirm-delete'(el) {
      const v = getBizVenue();
      if (S.business && S.business.photos && S.business.photos[v.id]) {
        S.business.photos[v.id] = S.business.photos[v.id].filter(x => x.id !== el.dataset.id);
      }
      BIZ.selectedPhotos.delete(el.dataset.id);
      save(); closeModal(); render();
      toast('Photo permanently deleted', 'trash');
    },
    'biz-check-photo'(el) {
      const id = el.dataset.id;
      if (el.checked) BIZ.selectedPhotos.add(id); else BIZ.selectedPhotos.delete(id);
      render();
    },
    'biz-select-all-photos'(el) {
      const v = getBizVenue();
      const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
      let list = photos;
      if (BIZ.photoTab === 'live') list = list.filter(p => p.status === 'published' || p.status === 'live');
      else if (BIZ.photoTab === 'archived') list = list.filter(p => p.status === 'archived');
      if (BIZ.photoCat !== 'all') list = list.filter(p => p.category === BIZ.photoCat);

      if (el.checked) list.forEach(p => BIZ.selectedPhotos.add(p.id));
      else BIZ.selectedPhotos.clear();
      render();
    },
    'biz-batch-live'() {
      if (!BIZ.selectedPhotos.size) return toast('Select photos first', 'alert');
      const v = getBizVenue();
      const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
      photos.forEach(p => { if (BIZ.selectedPhotos.has(p.id)) p.status = 'live'; });
      BIZ.selectedPhotos.clear(); save(); render();
      toast('Selected photos marked Live on customer page', 'check');
    },
    'biz-batch-archive'() {
      if (!BIZ.selectedPhotos.size) return toast('Select photos first', 'alert');
      const v = getBizVenue();
      const photos = (S.business && S.business.photos && S.business.photos[v.id]) || [];
      photos.forEach(p => { if (BIZ.selectedPhotos.has(p.id)) p.status = 'archived'; });
      BIZ.selectedPhotos.clear(); save(); render();
      toast('Selected photos moved to Archive', 'check');
    },
    'biz-batch-delete'() {
      if (!BIZ.selectedPhotos.size) return toast('Select photos first', 'alert');
      openModal('Remove Selected Photos', `<div class="modal-b" style="padding:0">
        <p style="margin:0 0 14px">Permanently remove <b>${BIZ.selectedPhotos.size}</b> selected photos from your business library?</p>
        <div class="modal-f" style="justify-content:flex-end;gap:10px">
          <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button class="btn btn-primary" style="background:#DC2626;border-color:#DC2626" data-act="biz-confirm-batch-delete">Delete Permanently</button>
        </div>
      </div>`);
    },
    'biz-confirm-batch-delete'() {
      const v = getBizVenue();
      if (S.business && S.business.photos && S.business.photos[v.id]) {
        S.business.photos[v.id] = S.business.photos[v.id].filter(x => !BIZ.selectedPhotos.has(x.id));
      }
      BIZ.selectedPhotos.clear();
      save(); closeModal(); render();
      toast('Selected photos removed', 'trash');
    },
    'biz-upload-modal'() {
      openModal('Upload Property Photos', `<form data-form="biz-upload-photo" class="modal-b" style="padding:0">
        <div class="biz-dropzone" data-act="biz-pick-file">
          <div class="biz-dropzone-icon">${ic('plus')}</div>
          <b style="color:#281448;display:block;margin-bottom:4px">Drag &amp; drop photos here or click to browse</b>
          <span style="font-size:12px;color:#7A6F91">Supports high-res JPG, PNG up to 15 MB each</span>
          <input type="file" id="biz-file-inp" style="display:none" accept="image/*" multiple data-change="biz-file-staged">
        </div>
        <div style="margin-top:14px;display:flex;flex-direction:column;gap:10px">
          <label class="field">Photo Title<input name="title" required placeholder="e.g. Mandap Floral Architecture" autocomplete="off" value="Signature Wedding Mandap Setup"></label>
          <label class="field">Category<select name="category">
            <option value="raw">1. Raw Property (Undecorated)</option>
            <option value="decor" selected>2. After Decoration (Dressed Transformation)</option>
            <option value="people">3. With Guests (Realistic Celebration)</option>
          </select></label>
          <label class="field">Caption &amp; Details<input name="caption" placeholder="e.g. Dressed with fresh crimson roses and crystal chandeliers" value="Handcrafted royal mandap styling with ambient uplighting"></label>
        </div>
        <div class="modal-f" style="justify-content:flex-end;margin-top:16px;gap:10px">
          <button type="button" class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button type="submit" class="biz-gold-btn">Upload &amp; Set Live on Site</button>
        </div>
      </form>`);
    },
    'biz-sme-stage'(el) {
      BIZ.smeStage = el.dataset.stage;
      render();
    },
    'biz-sme-lighting'(el) {
      BIZ.smeLighting = el.dataset.lighting;
      render();
    },
    'biz-view-booking'(el) {
      openBizBookingModal(el.dataset.id);
    },
    'biz-accept-booking'(el) {
      const id = String(el.dataset.id || '');
      if (id.includes('::')) {
        const [evId, svcId] = id.split('::');
        const ev = S.events.find(e => e.id === evId), s = ev && ev.services.find(x => x.id === svcId);
        if (s) {
          const byName = (S.business && S.business.auth) ? S.business.auth.name : 'Vendor';
          s.vendorApproved = { t: now(), by: byName };
          s.status = 'confirmed';
          if (liveSvcs(ev).every(x => x.vendorApproved || x.status === 'confirmed' || x.paid > 0)) {
            ev.conciergeApproved = true;
            ev.status = 'CONCIERGE_APPROVED';
            if (!gateOf(ev).unlocked) gateOf(ev).unlocked = { t: now(), by: byName };
            if (!gateOf(ev).waSent) gateOf(ev).waSent = now();
          }
          save();
        }
      } else {
        const b = BIZ.bookings.find(x => x.id === id);
        if (b) b.status = 'Confirmed';
      }
      closeModal(); render();
      toast('Booking accepted! Customer status updated to Booked.', 'check');
    },
    'biz-decline-booking'(el) {
      const id = String(el.dataset.id || '');
      if (id.includes('::')) {
        const [evId, svcId] = id.split('::');
        const ev = S.events.find(e => e.id === evId), s = ev && ev.services.find(x => x.id === svcId);
        if (s) { s.status = 'unavailable'; save(); }
      } else {
        const b = BIZ.bookings.find(x => x.id === id);
        if (b) b.status = 'Cancelled';
      }
      closeModal(); render();
      toast('Booking request declined.', 'undo');
    },
    'biz-listings-tab'(el) {
      BIZ.listingsTab = el.dataset.tab;
      render();
    },
    'biz-bookings-filter'(el) {
      BIZ.bookingsFilter = el.dataset.filter;
      render();
    },
    'biz-toggle-date'(el) {
      const day = parseInt(el.dataset.day, 10);
      if ([10, 15, 20, 28].includes(day)) {
        return toast('Date is confirmed with active booking', 'alert');
      }
      if (BIZ.blockedDates.has(day)) {
        BIZ.blockedDates.delete(day);
        toast(`Dec ${day} is now unblocked and Available`, 'check');
      } else {
        BIZ.blockedDates.add(day);
        toast(`Dec ${day} blocked for Maintenance / Private Event`, 'alert');
      }
      render();
    },
    'biz-download-invoice'(el) {
      const id = el.dataset.id || '8841';
      openModal(`GST Tax Invoice — VKP#${id}`, `<div class="receipt">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
          ${logo(true)}
          <span class="tag tag-green">${ic('check')}Settled &amp; Paid</span>
        </div>
        <dl class="kv" style="margin-top:14px">
          <dt>Invoice Ref</dt><dd>VKP#${id}</dd>
          <dt>Settlement Date</dt><dd>20 Nov 2025</dd>
          <dt>Beneficiary</dt><dd>${esc(v.name)} Pvt. Ltd.</dd>
          <dt>GSTIN</dt><dd>07AAAAA0000A1Z5</dd>
          <dt>Gross Payout</dt><dd>₹1,20,000</dd>
          <dt>TDS Withheld (1%)</dt><dd>₹1,200</dd>
          <dt>Net Transferred</dt><dd><b style="font-size:15px;color:#047857">₹1,18,800</b></dd>
          <dt>Bank Reference</dt><dd>HDFC Bank •••• 4091 (UTR #8841920)</dd>
        </dl>
        <div class="modal-f" style="justify-content:flex-end;margin-top:14px">
          <button class="btn btn-primary" data-act="close-toast" data-msg="Invoice PDF downloaded">${ic('download')} Download PDF</button>
        </div>
      </div>`);
    },
    'biz-reply-review'(el) {
      const inp = document.getElementById('reply-inp-' + el.dataset.id);
      const text = inp ? inp.value.trim() : '';
      if (!text) return toast('Type a reply message first', 'alert');
      BIZ.reviewsReplies[el.dataset.id] = text;
      render();
      toast('Reply published to customer review!', 'check');
    },
    'biz-toggle-promo'(el) {
      const p = BIZ.promotions.find(x => x.id === el.dataset.id);
      if (p) {
        p.active = !p.active;
        toast(`${p.title} is now ${p.active ? 'Active' : 'Paused'}`, p.active ? 'check' : 'undo');
        render();
      }
    },
    'biz-create-promo-modal'() {
      openModal('Create New Promotional Offer', `<form data-form="biz-create-promo" class="modal-b" style="padding:0">
        <div style="display:flex;flex-direction:column;gap:10px">
          <label class="field">Promotion Title<input name="title" required placeholder="e.g. Midweek Wedding 15% Off"></label>
          <label class="field">Offer Tag Badge<input name="tag" required placeholder="e.g. 15% OFF or SPECIAL PERK" value="15% OFF"></label>
          <label class="field">Offer Description<textarea name="desc" rows="2" required placeholder="Details of discount or complimentary services included..."></textarea></label>
        </div>
        <div class="modal-f" style="justify-content:flex-end;gap:10px;margin-top:16px">
          <button type="button" class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button class="biz-gold-btn" type="submit">Activate Campaign</button>
        </div>
      </form>`);
    },
    'biz-add-listing-modal'() {
      openModal('Add New Listing / Event Space', `<form data-form="biz-add-space" class="modal-b" style="padding:0">
        <div style="display:flex;flex-direction:column;gap:10px">
          <label class="field">Space Name<input name="name" required placeholder="e.g. Terrace Rooftop Lounge"></label>
          <label class="field">Capacity (Guests)<input name="guests" type="number" required placeholder="e.g. 300" value="300"></label>
          <label class="field">Carpet Area (sq. ft.)<input name="area" placeholder="e.g. 6,500 sq.ft" value="6,500 sq.ft"></label>
          <label class="field">Base Package Price (₹)<input name="price" type="number" required placeholder="e.g. 150000" value="150000"></label>
          <label class="field">Space Description<textarea name="desc" rows="2" placeholder="Key highlights and amenities..."></textarea></label>
        </div>
        <div class="modal-f" style="justify-content:flex-end;gap:10px;margin-top:16px">
          <button type="button" class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button class="biz-gold-btn" type="submit">Add Space to Listing</button>
        </div>
      </form>`);
    },
    'biz-edit-listing-modal'(el) {
      const spaceName = el.dataset.space || 'Grand Ballroom';
      openModal(`Edit Space — ${spaceName}`, `<form data-form="biz-edit-space" class="modal-b" style="padding:0">
        <div style="display:flex;flex-direction:column;gap:10px">
          <label class="field">Space Name<input name="name" value="${esc(spaceName)}" required></label>
          <label class="field">Capacity (Guests)<input name="guests" type="number" value="600" required></label>
          <label class="field">Status<select name="status">
            <option value="active" selected>Active on Public Listing</option>
            <option value="maintenance">Under Maintenance</option>
          </select></label>
        </div>
        <div class="modal-f" style="justify-content:flex-end;gap:10px;margin-top:16px">
          <button type="button" class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button class="biz-gold-btn" type="submit">Save Changes</button>
        </div>
      </form>`);
    },
    'biz-premium'() {
      openModal('VivahKart Verified Business Premium', `<div class="modal-b" style="padding:0;text-align:center">
        <div style="width:54px;height:54px;margin:0 auto 12px;border-radius:50%;background:#FFFBEB;color:#D97706;display:flex;align-items:center;justify-content:center">
          ${ic('crown')}
        </div>
        <h3 style="margin:0 0 6px;font-size:18px;color:#281448">Grow Your Wedding Bookings</h3>
        <p style="font-size:13px;color:#64567C;margin:0 0 18px;line-height:1.4">Upgrade to Premium to get priority listing placement across Delhi NCR, 3D venue walkthrough badge, and dedicated relationship manager support.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:left;margin-bottom:18px">
          <div style="background:#f4eefc;padding:12px;border-radius:10px;font-size:12.5px;color:#281448"><b>✔ Top 3 Search Placement</b><br><small style="color:#7A6F91">3x higher profile visits</small></div>
          <div style="background:#f4eefc;padding:12px;border-radius:10px;font-size:12.5px;color:#281448"><b>✔ Instant WhatsApp Leads</b><br><small style="color:#7A6F91">Pre-screened wedding clients</small></div>
        </div>
        <button class="biz-gold-btn" style="width:100%;padding:10px" data-act="close-toast" data-msg="Upgrade requested. Your business manager will contact you.">Upgrade for ₹4,999 / mo</button>
      </div>`);
    },
    'biz-boost'() {
      ACT['biz-premium']();
    },
    'biz-contact-support'() {
      openModal('Business Support Helpline', `<div class="modal-b" style="padding:0">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
          <div class="biz-help-avatar-wrap" style="width:50px;height:50px;background-image:url('${D.img(D.PHOTOS.supportAvatar, 150)}')"></div>
          <div>
            <h4 style="margin:0;font-size:15px;color:#281448">Our Business Support Team</h4>
            <span style="font-size:12px;color:#7A6F91">Dedicated support for verified businesses</span>
          </div>
        </div>
        <p style="font-size:13px;color:#4B3E65;margin:0 0 14px">Direct helpline: <b>${CALL_NO}</b> (Mon–Sun, 9 AM – 8 PM)</p>
        <label class="field">Message for Support Team<textarea rows="3" placeholder="How can we assist your business today?"></textarea></label>
        <div class="modal-f" style="justify-content:flex-end;gap:10px;margin-top:14px">
          <button class="btn btn-ghost" data-act="close-modal">Cancel</button>
          <button class="biz-gold-btn" data-act="close-toast" data-msg="Support request submitted. We will call you within 30 minutes.">Send Message</button>
        </div>
      </div>`);
    },
    'biz-save-settings'() {
      toast('Business profile and settings updated successfully', 'check');
    },
    'biz-payout-modal'() {
      toast('Statement downloaded for November 2026', 'check');
    },
    'biz-notif'() {
      BIZ.notifOpen = !BIZ.notifOpen;
      render();
    },
    'biz-clear-notifs'() {
      BIZ_NOTIFICATIONS.forEach(n => n.unread = false);
      render();
      toast('All notifications marked as read', 'check');
    },
    'biz-user-menu'() {
      BIZ.userMenuOpen = !BIZ.userMenuOpen;
      render();
    },
    'meet-open'(el) { const ev = S.events.find(e => e.id === el.dataset.ev); if (ev) meetingModal(ev); },
    'call-us'(el) { const ev = S.events.find(e => e.id === el.dataset.ev), g = gateOf(ev); if (g.inbound || answered(g)) return; g.inbound = { t: now() }; save(); render(); toast(`Thank you. We received your call to ${CALL_NO}.`, 'phone'); },
    'wa-open'(el) { const ev = el.dataset.ev ? S.events.find(e => e.id === el.dataset.ev) : null; if (ev) { gateOf(ev).waRequested = now(); save(); } waModal(ev); },
    'wa-chip'(el) {
      const q = el.dataset.q, rep = { 'Reschedule my meeting': 'Of course. Please tell us a date and time that suits you and we will confirm it here.', 'I have a question': 'Please type your question here. Our team replies during working hours, 10 am to 7 pm.', 'Please call me': `You can call us any day from 10 am to 7 pm on ${CALL_NO}. We will be happy to help.` }[q];
      const c = $('#wa-chat'); if (!c) return;
      c.insertAdjacentHTML('beforeend', `<div class="wa-b me"><p>${esc(q)}</p></div><div class="wa-b"><p>${esc(rep)}</p></div>`); c.scrollTop = c.scrollHeight;
    },
    'wa-copy'(el) { try { navigator.clipboard.writeText(window.__waText || ''); toast('Message copied', 'check'); } catch (e) { toast('Copy is not available here', 'alert'); } },
    pset(el) {
      const box = el.closest('[data-sets]'), i = el.dataset.i;
      box.querySelectorAll('.ps-tabs button').forEach(b => b.classList.toggle('on', b === el));
      box.querySelectorAll('.ps-panel').forEach(p => { p.hidden = p.dataset.p !== i; });
    },
    'cg-held'(el) { const g = gateOf(S.events.find(e => e.id === el.dataset.ev)); g.held = now(); save(); render(); dockRender(); toast('Meeting marked completed', 'check'); },
    'cg-inbound'(el) { const g = gateOf(S.events.find(e => e.id === el.dataset.ev)), n = $('.cg-note', el.closest('.cg-callbox')); if (!g.inbound) g.inbound = { t: now(), note: n ? n.value.trim() : '' }; save(); render(); dockRender(); toast('Inbound call logged. Customer verified.', 'phone'); },
    'cg-log-out'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), g = gateOf(ev), box = el.closest('.cg-callbox');
      g.calls.push({ n: g.calls.length + 1, t: now(), dir: 'out', result: $('.cg-out', box).value, note: $('.cg-note', box).value.trim() });
      save(); render(); dockRender(); toast('Outbound call logged', 'phone');
    },
    'cg-wa-confirm'(el) { waConfirmModal(S.events.find(e => e.id === el.dataset.ev)); },
    'demo-age'(el) { const ev = S.events.find(e => e.id === el.dataset.ev); if (!ev) return; ev.createdAt -= (+el.dataset.d) * DAY; save(); render(); toast(`Demo clock: booking is now ${el.dataset.d} day${el.dataset.d === '1' ? '' : 's'} older`, 'clock'); },
    'staff-logout'() { try { sessionStorage.removeItem(STAFF_KEY); } catch (e) { /* ignore */ } S.staff = null; render(); toast('Logged out', 'headset'); },
    'cg-bp-demo'(el) { const ev = S.events.find(e => e.id === el.dataset.ev); if (ev && !bpOk(ev)) { journeyOf(ev).blueprintApproved = now(); save(); render(); } },
    'cg-copy-pay'(el) { try { navigator.clipboard.writeText(location.href.split('#')[0] + '#checkout--' + el.dataset.ev); toast('Payment link copied', 'check'); } catch (e) { toast('Copy is not available here', 'alert'); } },
    'cg-seed'() { // TODO: MOCK demo booking, shown only when APP_MODE === 'demo'
      const pick = c => D.PARTNERS.find(v => v.cat === c && !v.busy), t = now(), guests = 150;
      const lines = ['venues', 'decor', 'photo'].map(pick).filter(Boolean).map(v => { const p = pkgOf(v, 'gold'); return { v, p, diet: 'veg', unit: unitPrice(v, p, 'veg'), price: offerPrice(v, p, 'veg', guests) }; });
      const ev = { id: 'VK-EV-' + Math.floor(10000 + Math.random() * 89999), name: 'Demo: Priya & Rohit Wedding', type: 'Wedding', date: isoPlus(45), guests, locality: 'Delhi', createdAt: t, services: [], payments: [], refunds: [], cancellations: [], reschedules: [], tickets: [], customer: { name: 'Priya Sharma', phone: '98100' + '11221' } };
      addSvcsToEvent(ev, lines, t - 5000); S.events.push(ev); save(); render(); toast('Demo booking added to the queue', 'check');
    },
    'master-approve-booking'(el) {
      if (getRole() !== 'MASTER') { toast('Unauthorized access', 'alert'); return; }
      const ev = S.events.find(e => e.id === el.dataset.ev);
      if (!ev) return;
      ev.conciergeApproved = true;
      ev.status = 'CONCIERGE_APPROVED';
      gateOf(ev).unlocked = { t: now(), by: S.masterAuth ? S.masterAuth.name : 'Master' };
      save(); render(); toast(`Booking ${ev.id} approved & confirmed`, 'check');
    },
    'master-approve-svc'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), s = ev && ev.services.find(x => x.id === el.dataset.svc);
      if (!s) return;
      s.availabilityApproved = { t: now(), by: S.masterAuth ? S.masterAuth.name : 'Master' };
      save(); render(); toast('Vendor availability approved', 'check');
    },
    'master-swap-approve'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), s = ev && ev.services.find(x => x.id === el.dataset.svc);
      const sel = $('#alt-' + el.dataset.svc);
      if (!s || !sel || !sel.value) return;
      const alt = partner(sel.value), pk = pkgOf(alt, s.pkg);
      s.partnerId = alt.id;
      s.price = offerPrice(alt, pk, s.diet || 'veg');
      s.rate = alt.perPlate ? unitPrice(alt, pk, s.diet || 'veg') : 0;
      s.status = 'confirmed';
      s.availabilityApproved = { t: now(), by: S.staff ? S.staff.name : 'Master Concierge' };
      save(); render(); toast(`Swapped to ${alt.name} and approved`, 'check');
    },
    'cg-unlock'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), g = gateOf(ev);
      if (g.unlocked) return;
      if (!g.held || !verified(g) || !bpOk(ev)) { toast('Conversation held, customer verified and blueprint approved are all required', 'alert'); return; }
      g.unlocked = { t: now(), by: S.staff ? S.staff.name : 'VivahKart executive' }; g.waSent = now(); save(); render(); dockRender(); toast('Payment unlocked for the customer', 'check');
    },
    'cg-wa-preview'(el) { waModal(S.events.find(e => e.id === el.dataset.ev)); },
    'cg-wa-send'(el) { const g = gateOf(S.events.find(e => e.id === el.dataset.ev)); g.waSent = now(); save(); render(); toast('WhatsApp catalog sent to the customer (demo)', 'message'); },
    'login-tab'(el) { loginModal(undefined, el.dataset.tab); },
    account() {
      if (!S.user && !S.partner && !(S.business && S.business.auth)) return loginModal(() => render());
      const mask = ph => '+91 ' + esc(ph.replace(/^(\d{2})\d{6}/, '$1••••••'));
      const bizId = (S.business && S.business.auth && S.business.auth.id) || (S.partner && S.partner.id);
      openModal('Your account', `${S.user ? `<h4 style="margin:0">${ic('user')} Customer</h4><dl class="kv"><dt>Name</dt><dd>${esc(S.user.name)}</dd><dt>Mobile</dt><dd>${mask(S.user.phone)}</dd><dt>City</dt><dd>${esc(S.user.city)}</dd></dl>
          <div class="modal-f" style="justify-content:flex-start"><a class="btn btn-ghost btn-sm" href="#/bookings">My Bookings</a><button class="btn btn-ghost btn-sm" data-act="logout">Log out customer</button></div>`
        : `<button class="btn btn-ghost" data-act="login">${ic('user')}Customer login</button>`}
        <hr style="border:0;border-top:1px solid var(--line);width:100%">
        ${bizId ? `<h4 style="margin:0">${ic('store')} Business Account</h4><dl class="kv"><dt>Business</dt><dd>${esc(partner(bizId).name)}</dd><dt>Status</dt><dd><span class="tag tag-green">Verified Business</span></dd></dl>
          <div class="modal-f" style="justify-content:flex-start"><a class="btn btn-primary btn-sm" href="#/business-dashboard">Business Dashboard</a><button class="btn btn-ghost btn-sm" data-act="business-logout">Log out business</button></div>`
        : `<button class="btn btn-ghost" data-act="business-login">${ic('store')}Business login</button>`}
        <div class="modal-f"><button class="btn btn-ghost btn-sm" data-act="reset">Reset demo data</button></div>`);
    },
    logout() { S.user = null; save(); closeModal(); render(); toast('Customer logged out', 'user'); },
    'business-logout'() {
      if (S.business) S.business.auth = null;
      S.partner = null;
      save(); closeModal(); go('#/'); toast('Logged out of Business Portal', 'store');
    },
    'partner-logout'() {
      if (S.business) S.business.auth = null;
      S.partner = null;
      save(); closeModal(); go('#/'); toast('Logged out of Business Portal', 'store');
    },
    dd(el) {
      const m = el.nextElementSibling, open = m.hidden;
      document.querySelectorAll('.dd-menu').forEach(x => { x.hidden = true; });
      m.hidden = !open;
      el.setAttribute('aria-expanded', String(open));
    },
    menu() {
      const isAuth = !!(S.user || S.partner || (S.business && S.business.auth));
      const authLabel = isAuth ? 'My Account' : 'Login / Sign Up';
      const cCount = cartCount();
      openModal('Menu', `<nav class="mmenu">
        <div class="mmenu-quick-cards">
          <button class="mmenu-btn-auth" data-act="account">${ic('user')}<span>${authLabel}</span></button>
          <a href="#/cart" class="mmenu-btn-cart">${ic('cart')}<span>Cart ${cCount ? `(${cCount})` : ''}</span></a>
        </div>
        <a href="#/">${ic('home')}Home</a><a href="#/categories">${ic('menu')}All categories</a><a href="#/partners">${ic('store')}Our Partners</a><a href="#/offers">${ic('sparkles')}Offers</a><a href="#/about">${ic('heart')}About Us</a>
        <a href="#/wishlist">${ic('heart')}Wishlist</a><a href="#/cart">${ic('cart')}Cart</a><a href="#/bookings">${ic('calendarCheck')}My Bookings</a>
        <button data-act="chat">${ic('message')}Chat with us</button><button data-act="journey">${ic('list')}How it works</button><button data-act="policy">${ic('undo')}Cancellation &amp; refunds</button><button data-act="contact">${ic('phone')}Contact us</button>
        </nav>
        <label class="field" style="margin-top:12px">Location<select data-change="locality">${D.LOCALITIES.map(l => `<option ${S.locality === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`);
    },
    'search-modal'() {
      openModal('Search', `<form data-form="search" class="modal-b" style="padding:0">
        <label class="field">What are you looking for?<input name="q" placeholder="Venues, photographers, decorators…"></label>
        <label class="field">Location<select name="loc"><option value="">All Delhi NCR</option>${D.LOCALITIES.map(l => `<option ${S.locality === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field">Event date<input type="date" name="date" min="${isoPlus(1)}"></label>
        <button class="btn btn-primary" type="submit">${ic('search')}Search</button></form>`);
    },
    plan(el) {
      readPlanInputs();
      const step = +el.dataset.step;
      if (step >= 3) { ACT['plan-go-cart'](); return; }
      openPlan(step);
    },
    'plan-tab'(el) { planDraft().view = el.dataset.v; openPlan(2); },
    'plan-type'(el) {
      planDraft();
      readPlanInputs();
      const was = PL.type;
      PL.type = el.dataset.type;
      S.cart.event.type = PL.type;
      if (PL.type !== was) {
        PL.guests = GUEST_DEFAULT[PL.type] || 100;
        PL.gc = false;
        PL.budget = suggestBudget(PL.type, PL.guests, PL.locality);
        PL.bm = false;
        const allowed = planAllowedIds(PL.type);
        PL.cats = PL.cats.filter(c => allowed.includes(c));
        Object.keys(PL.picks || {}).forEach(c => { if (!allowed.includes(c)) delete PL.picks[c]; });
        Object.keys(PL.pkgs || {}).forEach(c => { if (!allowed.includes(c)) delete PL.pkgs[c]; });
        PL.view = 'main';
        save();
      }
      openPlan(1);
    },
    // Screen 2 -> Screen 3: clicking a category immediately opens the Partner & Package Quick-View (openLayer).
    'plan-cat'(el) {
      const c = el.dataset.cat;
      openLayer(c);
    },
    'plan-uncheck'(el, e) {
      if (e) e.stopPropagation();
      const c = el.dataset.cat;
      const pl = planDraft();
      pl.cats = pl.cats.filter(x => x !== c);
      if (pl.picks) delete pl.picks[c];
      if (pl.pkgs) delete pl.pkgs[c];
      S.cart.items = S.cart.items.filter(it => {
        const vp = partner(it.partnerId);
        return !vp || vp.cat !== c;
      });
      save();
      header();
      if ($('#modal-root .modal')) openPlan(2);
      toast(`${catOf(c).short} removed`, 'x');
    },
    'plan-choose'(el) {
      const c = el.dataset.cat, vid = el.dataset.vid;
      if (PL.picks[c] === vid) {
        delete PL.picks[c];
        if (PL.pkgs) delete PL.pkgs[c];
      } else {
        PL.picks[c] = vid;
        PL.pkgs = PL.pkgs || {};
        if (!PL.pkgs[c]) {
          const v = partner(vid);
          PL.pkgs[c] = v ? getPartnerSelection(v) : 'silver';
        }
      }
      openPlan(2);
    },
    'plan-pick'(el) {
      const c = el.dataset.cat, vid = el.dataset.vid;
      const v = partner(vid);
      PL.picks[c] = vid;
      PL.pkgs = PL.pkgs || {};
      if (!PL.pkgs[c]) PL.pkgs[c] = v ? getPartnerSelection(v) : 'silver';
      openPlan(2);
    },
    'plan-tier'(el, e) {
      if (e) e.stopPropagation();
      const c = el.dataset.cat, vid = el.dataset.vid, t = el.dataset.t;
      PL.picks[c] = vid;
      PL.pkgs = PL.pkgs || {};
      PL.pkgs[c] = t;
      setPartnerSelection(vid, t, PL.diet);
      openPlan(2);
      toast(`${catOf(c).short}: ${partner(vid).name} (${t.toUpperCase()} tier)`, 'check');
    },
    'plan-view'(el) { openLayer(el.dataset.cat, el.dataset.vid); },
    'close-layer'() {
      closeLayer();
      if ($('#modal-root .modal') && PL) openPlan(2);
    },
    'layer-bg'(el, e) {
      if (e.target === el) {
        closeLayer();
        if ($('#modal-root .modal') && PL) openPlan(2);
      }
    },
    'lv-cat'(el) {
      LV.cat = el.dataset.cat;
      LV.vid = PL.picks[LV.cat] || planOptions(LV.cat)[0].id;
      LV.artist = 0;
      const tv = partner(LV.vid);
      LV.tier = (PL && PL.pkgs && PL.pkgs[LV.cat]) || (tv ? getPartnerSelection(tv) : 'silver');
      renderLayerKeep();
    },
    'lv-partner'(el) {
      LV.vid = el.dataset.vid;
      LV.artist = 0;
      const tv = partner(LV.vid);
      const existingTier = (tv && S.selectedPkgs && S.selectedPkgs[LV.vid] && S.selectedPkgs[LV.vid].packageId) || (PL && PL.pkgs && PL.pkgs[LV.cat]) || (tv ? getPartnerSelection(tv) : 'silver');
      LV.tier = existingTier;
      renderLayerKeep(true);
    },
    'lv-artist'(el) { LV.artist = +el.dataset.i; renderLayerKeep(); },
    'lv-tier'(el) {
      LV.tier = el.dataset.t;
      if (LV.vid) setPartnerSelection(LV.vid, LV.tier, PL && PL.diet);
      renderLayerKeep();
    },
    'lv-diet'(el) { PL.diet = el.dataset.diet; renderLayerKeep(); },
    'lv-add-cart'() {
      const pl = planDraft();
      const v = partner(LV.vid);
      if (!v) return;
      const tier = LV.tier || getPartnerSelection(v);
      const diet = pl.diet || (v.vegOnly ? 'veg' : (S.cart.diet || 'veg'));
      const pk = pkgOf(v, tier);
      const tot = offerPrice(v, pk, diet, pl.guests || S.cart.event.guests);
      // Sync event details & cart item (one active partner per category from planner quick-view, or update existing)
      S.cart.event = { ...S.cart.event, type: pl.type, date: pl.date, guests: pl.guests, gc: pl.gc, locality: pl.locality, budget: pl.budget };
      const ex = inCart(v.id);
      if (ex) {
        ex.pkg = pk.id;
        ex.diet = diet;
      } else {
        // Replace any previous partner in the same category or add new
        S.cart.items = S.cart.items.filter(it => { const vp = partner(it.partnerId); return !vp || vp.cat !== v.cat; });
        S.cart.items.push({ partnerId: v.id, pkg: pk.id, diet });
      }
      S.cart.saved = S.cart.saved.filter(s => s.partnerId !== v.id);
      pl.picks[LV.cat] = v.id;
      pl.pkgs = pl.pkgs || {};
      pl.pkgs[LV.cat] = pk.id;
      if (!pl.cats.includes(LV.cat)) pl.cats.push(LV.cat);
      setPartnerSelection(v.id, pk.id, diet);
      save();
      header();
      renderLayerKeep();
      if ($('#modal-root .modal')) openPlan(2);
      toast(`${v.name} (${pk.name}) added to cart · ${inr(tot)}`, 'cart');
    },
    'lv-add-partner'(el, e) {
      if (e) e.stopPropagation();
      const vid = el.dataset.vid;
      const v = partner(vid);
      if (!v) return;
      LV.vid = vid;
      LV.artist = 0;
      const ex = inCart(vid);
      const tier = (ex && ex.pkg) || (S.selectedPkgs && S.selectedPkgs[vid] && S.selectedPkgs[vid].packageId) || (PL && PL.pkgs && PL.pkgs[LV.cat]) || getPartnerSelection(v);
      LV.tier = tier;
      ACT['lv-add-cart']();
    },
    'lv-remove-cart'(el, e) {
      if (e) e.stopPropagation();
      const vid = el.dataset.vid, v = partner(vid);
      S.cart.items = S.cart.items.filter(i => i.partnerId !== vid);
      if (v && PL && !S.cart.items.some(i => { const vp = partner(i.partnerId); return vp && vp.cat === v.cat; })) {
        PL.cats = (PL.cats || []).filter(x => x !== v.cat);
        if (PL.picks) delete PL.picks[v.cat];
        if (PL.pkgs) delete PL.pkgs[v.cat];
      }
      save();
      header();
      renderLayerKeep();
      if ($('#modal-root .modal') && PL) openPlan(2);
      toast(`${v ? v.name : 'Item'} removed from cart`, 'trash');
    },
    'open-sub'(el, e) {
      if (e) e.preventDefault();
      const cat = el.dataset.cat, sub = el.dataset.sub || '', evtSlug = el.dataset.evt || '';
      closeLayer();
      closeModal();
      const qs = evtSlug ? `evt=${encodeURIComponent(evtSlug)}&sub=${encodeURIComponent(sub)}` : `sub=${encodeURIComponent(sub)}`;
      go(`#/category/${cat}?${qs}`);
    },
    'lv-choose'() {
      ACT['lv-add-cart']();
    },
    'plan-go-cart'() {
      planToCart();
      closeModal();
      go('#/cart');
    },
    'plan-send-concierge'() {
      planToCart();
      closeModal();
      sendRequests();
    },
    'send-concierge'() {
      if (!S.user) {
        openModal('Customer Sign-In', `<form data-form="cart-login-gate" class="modal-b" style="padding:0">
          <p style="margin:0;color:var(--muted)">Sign in to send your booking request to partners.</p>
          <label class="field">Your name<input name="name" required placeholder="e.g. Priya Sharma" autocomplete="name"></label>
          <label class="field">Email address<input name="email" type="email" required placeholder="e.g. priya@example.com" autocomplete="email"></label>
          <label class="field">Phone number<input name="phone" required inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10-digit mobile number" autocomplete="tel"></label>
          <button class="btn btn-gold btn-block" type="submit">Sign In &amp; Send Booking Request ${ic('arrowRight')}</button></form>`);
        return;
      }
      sendRequests();
    },
    'card-tier'(el, e) {
      if (e) e.stopPropagation();
      const vid = el.dataset.vid, pkgId = el.dataset.pkg;
      const v = partner(vid);
      if (!v) return;
      const diet = v.vegOnly ? 'veg' : ((inCart(vid) && inCart(vid).diet) || S.cart.diet || 'veg');
      setPartnerSelection(vid, pkgId, diet);
      render();
      const pk = pkgOf(v, pkgId);
      toast(`${v.name}: ${pk.name} package selected`, 'check');
    },
    'card-add-cart'(el) {
      const vid = el.dataset.vid, v = partner(vid);
      if (!v) return;
      if (el.dataset.evt) {
        const evCfg = resolveEvent(el.dataset.evt);
        if (evCfg) S.cart.event.type = evCfg.label;
      }
      const tier = getPartnerSelection(v);
      const pk = pkgOf(v, tier);
      const diet = v.vegOnly ? 'veg' : (S.cart.diet || 'veg');
      const tot = offerPrice(v, pk, diet, S.cart.event.guests);
      const ex = inCart(vid);
      if (ex) { ex.pkg = pk.id; ex.diet = diet; }
      else { S.cart.items.push({ partnerId: vid, pkg: pk.id, diet }); }
      S.cart.saved = S.cart.saved.filter(s => s.partnerId !== vid);
      setPartnerSelection(vid, pk.id, diet);
      save();
      render();
      toast(`${v.name} (${pk.name}) added to cart · ${inr(tot)}`, 'cart');
    },
    'select-pkg-add'(el, e) {
      if (e) e.stopPropagation();
      const vid = el.dataset.vid, pkgId = el.dataset.pkg;
      const v = partner(vid);
      if (!v) return;
      const f = $(`form[data-form="add-to-cart"][data-vid="${vid}"]`);
      const diet = f && f.diet ? f.diet.value : (v.vegOnly ? 'veg' : (S.cart.diet || 'veg'));
      const p = pkgOf(v, pkgId);
      const g = S.cart.event.guests;
      const tot = offerPrice(v, p, diet, g);
      const ex = inCart(vid);
      if (ex) {
        ex.pkg = p.id;
        ex.diet = diet;
      } else {
        S.cart.items.push({ partnerId: vid, pkg: p.id, diet });
      }
      S.cart.saved = S.cart.saved.filter(s => s.partnerId !== vid);
      setPartnerSelection(vid, p.id, diet);
      render();
      toast(`${p.name} package ${ex ? 'updated in' : 'added to'} cart · ${inr(tot)}`, 'cart');
    },
    'select-pkg'(el) {
      const vid = el.dataset.vid, pkgId = el.dataset.pkg;
      const v = partner(vid);
      if (!v) return;
      const f = $(`form[data-form="add-to-cart"][data-vid="${vid}"]`);
      const diet = f && f.diet ? f.diet.value : (v.vegOnly ? 'veg' : (S.cart.diet || 'veg'));
      const g = S.cart.event.guests;
      const p = pkgOf(v, pkgId);
      const tot = offerPrice(v, p, diet, g);
      setPartnerSelection(vid, p.id, diet);

      // 1. Update main column tier cards
      document.querySelectorAll('.pkg-tier-card').forEach(c => {
        const on = c.dataset.pkg === pkgId;
        c.classList.toggle('on', on);
        c.setAttribute('aria-checked', String(on));
        let b = c.querySelector('.tier-badge');
        if (on) {
          if (!b) {
            b = document.createElement('span');
            b.className = 'tier-badge';
            c.prepend(b);
          }
          b.innerHTML = `${ic('check')} Selected`;
          b.style = '';
        } else if (b && b.textContent.includes('Selected')) {
          if (c.dataset.pkg === 'gold') {
            b.innerHTML = 'Most Popular';
            b.style = 'background:var(--plum-100);color:var(--primary);box-shadow:none';
          } else {
            b.remove();
          }
        }
      });

      // 1b. Update CTA buttons on tier cards
      document.querySelectorAll('.ptc-cta').forEach(btn => {
        const pId = btn.dataset.pkg;
        const pObj = v.packages.find(x => x.id === pId);
        const thisTot = pObj ? offerPrice(v, pObj, diet, g) : 0;
        const isThisInCart = inCart(v.id) && inCart(v.id).pkg === pId;
        btn.className = `ptc-cta ${isThisInCart ? 'in-cart' : ''}`;
        btn.innerHTML = `${ic(isThisInCart ? 'check' : 'cart')} ${isThisInCart ? `${esc(pObj.name)} In Cart` : `Select ${esc(pObj.name)} · ${inr(thisTot)}`}`;
      });

      // 2. Update sidebar form
      if (f) {
        const rad = f.querySelector(`input[name="pkg"][value="${pkgId}"]`);
        if (rad) rad.checked = true;
        f.querySelectorAll('.pkg').forEach(l => {
          const r = l.querySelector('input[name="pkg"]');
          l.classList.toggle('on', r && r.value === pkgId);
        });
        const ppTot = f.querySelector('#pp-total');
        if (ppTot) ppTot.innerHTML = ppTotal(v, pkgId, diet, g);
        const btn = f.querySelector('#add-to-cart-btn') || f.querySelector('button[type="submit"]');
        if (btn) {
          const item = inCart(v.id);
          btn.innerHTML = `${ic('cart')}${item ? `Update ${p.name} package in cart · ${inr(tot)}` : `Add ${p.name} package to cart · ${inr(tot)}`}`;
        }
      }

      // 3. Update cart if already added
      const item = inCart(v.id);
      if (item) {
        item.pkg = pkgId;
        save();
      }

      // 4. Update menu preview if menu category
      const menuBox = $('#partner-menu-preview');
      if (menuBox && v.menu) {
        menuBox.innerHTML = `<h2>${ic('utensils')} Food &amp; Catering menu for ${esc(p.name)} package</h2>${menuHtml(v, pkgId, diet)}`;
      }

      toast(p.name + ' package selected · ' + (v.perPlate ? inr(unitPrice(v, p, diet)) + ' / plate' : inr(tot)), 'check');
    },
    'pg-diet'(el) {
      const diet = el.dataset.diet;
      document.querySelectorAll('[data-act="pg-diet"]').forEach(b => {
        b.classList.toggle('on', b.dataset.diet === diet);
      });
      const f = $('form[data-form="add-to-cart"]');
      if (f && f.diet) {
        const rad = f.querySelector(`input[name="diet"][value="${diet}"]`);
        if (rad) {
          rad.checked = true;
          f.querySelectorAll('.diet-form label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
        }
      }
      const vid = f ? f.dataset.vid : null;
      if (vid) {
        const v = partner(vid);
        const curTier = PGTIER || 'silver';
        const p = v.packages.find(x => x.id === curTier) || v.packages[0];
        const g = S.cart.event.guests;
        const tot = offerPrice(v, p, diet, g);

        document.querySelectorAll('.pkg-tier-card').forEach(c => {
          const pkg = v.packages.find(x => x.id === c.dataset.pkg);
          if (pkg) {
            const num = c.querySelector('.ptc-num');
            if (num) num.textContent = inr(unitPrice(v, pkg, diet));
            const calc = c.querySelector('.ptc-calc');
            if (calc && v.perPlate) calc.innerHTML = `<b>${inr(offerPrice(v, pkg, diet, g))}</b> estimated for ${g} guests`;
            const cta = c.querySelector('.ptc-cta');
            if (cta) {
              const thisTot = offerPrice(v, pkg, diet, g);
              const isThisInCart = inCart(v.id) && inCart(v.id).pkg === pkg.id;
              cta.className = `ptc-cta ${isThisInCart ? 'in-cart' : ''}`;
              cta.innerHTML = `${ic(isThisInCart ? 'check' : 'cart')} ${isThisInCart ? `${esc(pkg.name)} In Cart` : `Select ${esc(pkg.name)} · ${inr(thisTot)}`}`;
            }
          }
        });

        const ppTot = $('#pp-total');
        if (ppTot) ppTot.innerHTML = ppTotal(v, curTier, diet, g);

        const btn = f ? (f.querySelector('#add-to-cart-btn') || f.querySelector('button[type="submit"]')) : null;
        if (btn) {
          const item = inCart(v.id);
          btn.innerHTML = `${ic('cart')}${item ? `Update ${p.name} package in cart · ${inr(tot)}` : `Add ${p.name} package to cart · ${inr(tot)}`}`;
        }

        const menuBox = $('#partner-menu-preview');
        if (menuBox && v.menu) {
          menuBox.innerHTML = `<h2>${ic('utensils')} Food &amp; Catering menu for ${esc(p.name)} package</h2>${menuHtml(v, curTier, diet)}`;
        }

        const item = inCart(v.id);
        if (item) {
          item.diet = diet;
        }
        setPartnerSelection(v.id, curTier, diet);
      }
      toast(`Switched to ${dietLabel(diet)} menu`, 'check');
    },
    'v-lightbox'(el) {
      openLightbox(el.dataset.vid, +el.dataset.i || 0);
    },
    'lb-nav'(el) {
      if (!LB) return;
      const v = partner(LB.vid);
      if (!v) return;
      const total = v.photos.length;
      LB.idx = (LB.idx + (+el.dataset.dir || 0) + total) % total;
      renderLightbox();
    },
    'toggle-room'(el) {
      el.classList.toggle('on');
      const isSelected = el.classList.contains('on');
      const roomName = el.dataset.room;
      toast(isSelected ? `Noted: ${roomName} requirement added for concierge` : `Removed: ${roomName}`, isSelected ? 'check' : 'info');
    },
    care() {
      openModal('VivahKart Care', `<div class="care-card">${ic('medical')}<div><b>Free with every VivahKart booking</b><span>If a medical emergency happens at your wedding, VivahKart arranges priority medical help: an on-call doctor and ambulance coordination to your venue.</span></div></div>
        <ul class="care-list"><li>Activated automatically when your first booking is confirmed</li><li>Covers the wedding day at your booked venue</li><li>Shown with an emergency line in My Bookings</li></ul>
        <p class="note">${ic('info')}<span>Demo promise for this concept website. Medical partners and service terms are to be finalised before launch.</span></p>`);
    },
    chat() { document.querySelectorAll('.dd-menu').forEach(m => { m.hidden = true; }); closeModal(); chatOpen(); },
    'chat-close'() { CHAT.open = false; chatRender(); },
    'chat-q'(el) { chatSend(el.dataset.q); },
    'pg-tier'(el) {
      PGTIER = el.dataset.t;
      const f = $('form[data-form="add-to-cart"]');
      if (f && f.dataset.vid) {
        const dummyCard = document.createElement('div');
        dummyCard.dataset.vid = f.dataset.vid;
        dummyCard.dataset.pkg = PGTIER;
        ACT['select-pkg'](dummyCard);
      } else {
        render();
      }
    },
    'q-chip'(el) {
      const box = el.closest('.qfield'), ta = box.querySelector('textarea'), q = el.dataset.q;
      if (!ta.value.includes(q)) ta.value = (ta.value.trim() ? ta.value.trim() + '. ' : '') + q;
      if (ta.id === 'pl-query') PL.query = ta.value; else { S.cart.query = ta.value; save(); }
    },
    'confirm-queries'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev);
      ev.services.forEach(x => { if (svcStatus(x) === 'confirmed') x.qConfirmed = true; });
      save(); render(); toast(gateOn(ev) && !gateOf(ev).unlocked ? 'Thank you. Next, please schedule your meeting.' : 'Thank you. Payment is now open.', 'check');
    },
    'plan-diet'(el) { PL.diet = el.dataset.diet; openPlan(2); },
    'plan-book'() { planToCart(); closeModal(); ACT['send-requests'](); },
    wish(el) {
      const vid = el.dataset.vid;
      const v = partner(vid);
      if (isWished(vid)) { S.cart.saved = S.cart.saved.filter(s => s.partnerId !== vid); toast('Removed from wishlist', 'heart'); }
      else { S.cart.saved.push({ partnerId: vid, pkg: v ? getPartnerSelection(v) : 'silver' }); toast(`${v.name} added to wishlist`, 'heart'); }
      save(); render();
    },
    policy() {
      openModal('Cancellation & refunds', `<p style="margin:0">Every service is booked and cancelled on its own. Cancelling one partner never cancels the others.</p>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>When you cancel</th><th class="r">Venues</th><th class="r">Other partners</th></tr></thead><tbody>
        <tr><td>90+ days before</td><td class="r">75%</td><td class="r">90%</td></tr><tr><td>30–89 days before</td><td class="r">50%</td><td class="r">90%</td></tr><tr><td>7–29 days before</td><td class="r">0%</td><td class="r">50%</td></tr><tr><td>Under 7 days</td><td class="r">0%</td><td class="r">0%</td></tr></tbody></table></div>
        <p class="note">${ic('info')}<span>% of the amount paid. Refunds go to the original payment method in 5–7 working days. Illustrative policy.</span></p>`);
    },
    contact() {
      openModal('Contact us', `<div class="side-list">
        <div class="callout">${ic('phone')}<span><b>Phone (demo)</b><br>${CALL_NO} · 9 am – 9 pm</span></div>
        <div class="callout">${ic('message')}<span><b>Email (demo)</b><br>help@vivahkart.com</span></div>
        <div class="callout gold">${ic('info')}<span>Have a booking? Raise a ticket from My Bookings → Support so we can see your order.</span></div></div>
        <div class="modal-f"><a class="btn btn-primary" href="#/bookings/_/support">Go to Support</a></div>`);
    },
    reset() {
      openModal('Reset demo data?', `<p style="margin:0">This clears your cart, bookings and login on this browser and restores the sample wedding booking.</p>
        <div class="modal-f"><button class="btn btn-ghost" data-act="close-modal">Keep my data</button><button class="btn btn-danger" data-act="do-reset">Reset</button></div>`);
    },
    'do-reset'() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(TAB_CART_KEY); } catch (e) { /* ignore */ } S = seed(); closeModal(); go('#/'); toast('Demo data reset'); },
    cancel(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev);
      const scope = el.dataset.scope;
      const svcs = scope === 'event' ? activeSvcs(ev).filter(s => svcStatus(s) !== 'awaiting') : [ev.services.find(s => s.id === el.dataset.svc)];
      const rows = svcs.map(s => { const p = policyFor(s, ev); return { s, p, refund: Math.round(s.paid * p.pct / 100) }; });
      const paid = rows.reduce((a, r) => a + r.s.paid, 0), refund = rows.reduce((a, r) => a + r.refund, 0);
      const others = activeSvcs(ev).filter(s => !svcs.includes(s));
      openModal(scope === 'event' ? 'Cancel entire event' : `Cancel ${partner(svcs[0].partnerId).name}?`, `<form data-form="cancel" data-ev="${ev.id}" data-scope="${scope}" data-svcs="${svcs.map(s => s.id).join(',')}" class="modal-b" style="padding:0">
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Service</th><th class="r">Paid</th><th class="r">Refund</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td><b>${esc(partner(r.s.partnerId).name)}</b><br><small>${r.p.days} days before event · ${r.p.pct}% policy</small></td><td class="r">${inr(r.s.paid)}</td><td class="r"><b>${inr(r.refund)}</b></td></tr>`).join('')}
        <tr><td><b>Total</b></td><td class="r">${inr(paid)}</td><td class="r"><b style="color:var(--green)">${inr(refund)}</b></td></tr></tbody></table></div>
        ${scope === 'service' && others.length ? `<div class="callout gold">${ic('shield')}<span><b>Only this service is cancelled.</b> These stay confirmed: ${others.map(s => esc(partner(s.partnerId).name)).join(', ')}.</span></div>` : ''}
        <label class="field">Reason<select name="reason">${['Changed plans', 'Found a better option', 'Budget changed', 'Event postponed', 'Partner issue', 'Other'].map(x => `<option>${x}</option>`).join('')}</select></label>
        <p class="note">${ic('info')}<span>Refund goes back to the original payment method in 5–7 working days (illustrative). The VivahKart platform fee is non-refundable.</span></p>
        <div class="modal-f"><button type="button" class="btn btn-ghost" data-act="close-modal">Keep booking</button><button class="btn btn-danger" type="submit">Confirm cancellation</button></div></form>`);
    },
    'pay-balance'(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), s = ev.services.find(x => x.id === el.dataset.svc);
      const due = svcTotal(s) - s.paid;
      openModal('Pay balance', `<form data-form="pay-balance" data-ev="${ev.id}" data-svc="${s.id}" class="modal-b" style="padding:0">
        <div class="sum-row"><span>${esc(partner(s.partnerId).name)}</span><span>${inr(svcTotal(s))}</span></div>
        <div class="sum-row"><span>Already paid</span><span>−${inr(s.paid)}</span></div>
        <div class="sum-row total"><span>Balance to pay</span><span>${inr(due)}</span></div>
        <p class="note">${ic('info')}<span>No platform fee on the balance: it was charged once with your first payment.</span></p>
        <h3 style="margin:4px 0 0">Payment method</h3>
        ${payMethods(due)}
        <button class="btn btn-gold" type="submit">Pay ${inr(due)}</button></form>`);
    },
    receipt(el) {
      const ev = S.events.find(e => e.id === el.dataset.ev), p = ev.payments.find(x => x.id === el.dataset.pay);
      openModal('Payment receipt', `<div class="receipt">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">${logo()}<span class="tag tag-green">${ic('check')}Paid</span></div>
        <dl class="kv" style="margin-top:12px"><dt>Receipt no.</dt><dd>${p.id.replace('PAY', 'RCPT')}</dd><dt>Transaction</dt><dd>${p.id}</dd><dt>Date</dt><dd>${fmtDT(p.t)}</dd><dt>Billed to</dt><dd>${esc(S.user ? S.user.name : 'Customer')}</dd><dt>Event</dt><dd>${esc(ev.name)} · ${fmtDate(ev.date)}</dd><dt>Method</dt><dd>${esc(p.method)} · ${esc(p.kind)}</dd></dl>
        <div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Service</th><th class="r">Amount</th></tr></thead><tbody>
          ${p.items.map(i => { const s = ev.services.find(x => x.id === i.svcId), v = partner(s.partnerId); return `<tr><td>${esc(v.name)}<br><small>${esc(catOf(v.cat).short)} · ${s.confirmId}</small></td><td class="r">${inr(i.amount)}</td></tr>`; }).join('')}
          ${p.fee ? `<tr><td>VivahKart platform fee (0.5% of cart value) + 18% GST</td><td class="r">${inr(p.fee)}</td></tr>` : ''}
          <tr><td><b>Total paid</b></td><td class="r"><b>${inr(p.amount)}</b></td></tr></tbody></table></div>
        <p class="note" style="margin-top:10px">${ic('info')}<span>Demo receipt. Not a tax invoice. Partner GST invoices would be issued by each partner.</span></p></div>
        `);
    }
  };

  function toggleCompare(vid) {
    if (S.compare.includes(vid)) S.compare = S.compare.filter(x => x !== vid);
    else if (S.compare.length >= 3) { toast('You can compare up to 3 partners', 'alert'); return; }
    else S.compare.push(vid);
    save();
  }

  function simulatePayment(then) {
    openModal('Processing payment', `<div style="text-align:center;padding:16px 0"><span class="spin" style="width:34px;height:34px;color:var(--primary);border-width:3px"></span><p style="margin:12px 0 0;color:var(--muted)">Confirming with the payment partner (demo)…</p></div>`, { noClose: true });
    setTimeout(() => { closeModal(); then(); }, 1500);
  }

  const FORMS = {
    chat(f) { const m = f.m.value; f.m.value = ''; chatSend(m); },
    search(f) {
      const q = f.q.value.trim(), loc = f.loc ? f.loc.value : '', date = f.date ? f.date.value : '';
      if (date) { S.cart.event.date = date; save(); }
      closeModal();
      go('#/search?q=' + encodeURIComponent(q) + (loc ? '&loc=' + encodeURIComponent(loc) : ''));
    },
    'staff-login'(f) {
      if (f.code.value.trim() !== '1234') { toast('Incorrect OTP.', 'alert'); return; } // TODO: MOCK hardcoded demo OTP
      S.staff = { name: f.who.value.trim() }; try { sessionStorage.setItem(STAFF_KEY, JSON.stringify(S.staff)); } catch (e) { /* ignore */ } closeModal(); toast(`Welcome, ${S.staff.name}`, 'headset'); go('#/concierge');
    },
    meeting(f) {
      const ev = S.events.find(e => e.id === f.dataset.ev), g = gateOf(ev), d = f.date.value;
      if (!d || d < isoPlus(1)) { toast('Please pick a date from tomorrow onwards', 'alert'); return; }
      const m = g.meeting, next = { date: d, time: f.time.value, mode: f.mode.value };
      if (m) { if (m.date === next.date && m.time === next.time && m.mode === next.mode) { closeModal(); return; } g.meeting = { ...next, status: 'scheduled', changes: (m.changes || 0) + 1, history: [...(m.history || []), `${fmtDate(m.date)} ${m.time}`] }; }
      else g.meeting = { ...next, status: 'scheduled', changes: 0, history: [] };
      save(); closeModal(); render(); toast(m ? 'Meeting rescheduled' : 'Meeting confirmed', 'calendarCheck');
    },
    'cart-login-gate'(f) {
      const name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim();
      if (!name || !email || !/^\d{10}$/.test(phone)) { toast('Enter valid name, email, and 10-digit phone', 'alert'); return; }
      S.user = { name, email, phone, city: S.locality || 'Delhi', role: 'CUSTOMER' };
      save(); closeModal(); toast(`Signed in as ${name}`, 'check');
      sendRequests();
    },
    'business-login'(f) {
      const pid = f.pid.value, phone = f.phone.value.trim();
      if (!/^\d{10}$/.test(phone)) { toast('Enter a 10-digit mobile number', 'alert'); return; }
      if (pid === '__master__') {
        const allow = (D.MASTER_ALLOWLIST || []).find(u => u.phone === phone);
        if (!allow) { toast('Unauthorized access', 'alert'); return; }
        openModal('Master Verification', `<form data-form="business-otp" data-pid="__master__" data-phone="${esc(phone)}" class="modal-b" style="padding:0">
          <p style="margin:0;color:var(--muted)">Restricted Master access.</p>
          <label class="field">Master PIN<input name="otp" type="password" inputmode="numeric" maxlength="4" required autocomplete="one-time-code" autofocus></label>
          <button class="btn btn-primary" type="submit">Verify &amp; open Master Dashboard</button></form>`);
        return;
      }
      const v = partner(pid);
      openModal('Verify OTP', `<form data-form="business-otp" data-pid="${esc(pid)}" data-phone="${esc(phone)}" class="modal-b" style="padding:0">
        <p style="margin:0;color:var(--muted)">Business login for <b>${esc(v.name)}</b>. Enter OTP sent by VivahKart to +91 ${esc(phone.slice(0, 2))}••••••${esc(phone.slice(-2))}.</p>
        <div class="callout gold">${ic('info')}<span>Demo OTP: <b>1234</b></span></div>
        <label class="field">OTP<input name="otp" inputmode="numeric" maxlength="4" required autocomplete="one-time-code" autofocus></label>
        <button class="btn btn-primary" type="submit">Verify &amp; open Business Dashboard</button></form>`);
    },
    'business-otp'(f) {
      const pid = f.dataset.pid;
      if (pid === '__master__') {
        const allow = (D.MASTER_ALLOWLIST || []).find(u => u.phone === f.dataset.phone && u.pin === f.otp.value);
        if (!allow) { toast('Unauthorized access', 'alert'); return; }
        S.masterAuth = { id: allow.id, name: allow.name, role: 'MASTER', phone: allow.phone, t: now() };
        try {
          sessionStorage.setItem(MASTER_KEY, JSON.stringify(S.masterAuth));
        } catch (e) { /* ignore */ }
        closeModal(); toast(`Signed in as ${allow.name} (Master)`, 'check');
        go('#/master');
        return;
      }
      if (f.otp.value !== '1234') { toast('Incorrect OTP. Use 1234 in this demo.', 'alert'); return; }
      const v = partner(pid);
      if (!S.business) S.business = { auth: null, photos: {} };
      S.business.auth = { id: pid, name: v.name, phone: f.dataset.phone, email: 'owner@' + pid + '.com' };
      S.partner = { id: pid, phone: f.dataset.phone };
      save(); closeModal(); toast(`Welcome to VivahKart, ${v.name}!`, 'store');
      go('#/business-dashboard');
    },
    'partner-login'(f) { FORMS['business-login'](f); },
    'partner-otp'(f) { FORMS['business-otp'](f); },
    'biz-create-promo'(f) {
      const newPromo = {
        id: 'promo-' + Date.now(),
        title: f.title.value.trim(),
        tag: f.tag.value.trim(),
        desc: f.desc.value.trim(),
        active: true
      };
      BIZ.promotions.unshift(newPromo);
      closeModal(); render();
      toast('New promotional campaign created!', 'check');
    },
    'biz-add-space'(f) {
      closeModal(); render();
      toast('New space added to venue listing!', 'check');
    },
    'biz-edit-space'(f) {
      closeModal(); render();
      toast('Space details updated successfully', 'check');
    },
    'biz-create-ticket'(f) {
      const newTkt = {
        id: 'TKT#' + Math.floor(7000 + Math.random() * 2000),
        subject: f.subject.value.trim(),
        category: f.category.value,
        date: 'Today',
        status: 'Open'
      };
      BIZ.tickets.unshift(newTkt);
      closeModal(); render();
      toast(`Support ticket submitted! Ref: ${newTkt.id}`, 'check');
    },
    'biz-upload-photo'(f) {
      const v = getBizVenue();
      const title = (f.title.value || '').trim() || 'Signature Property Photo';
      const category = f.category.value || 'decor';
      const caption = (f.caption.value || '').trim() || '';

      const sampleUrls = {
        raw: ['photo-1768851142332-75f3d1b47452', 'photo-1779301674216-506de8607c87', 'photo-1768209373252-1819f7cc699a'],
        decor: ['photo-1519741497674-611481863552', 'photo-1519689950823-0a2251441815', 'photo-1511795409834-ef04bbd61622'],
        people: ['photo-1469371670807-013ccf25f16a', 'photo-1511795409834-ef04bbd61622', 'photo-1540575467063-178a50c2df87']
      };
      const catList = sampleUrls[category] || sampleUrls.decor;
      const url = catList[Math.floor(Math.random() * catList.length)];

      const newPhoto = {
        id: 'rb-custom-' + Date.now(),
        url,
        category,
        status: 'live',
        title,
        caption,
        uploadedAt: 'Today',
        size: '3.2 MB'
      };

      if (!S.business) S.business = { auth: null, photos: {} };
      if (!S.business.photos) S.business.photos = {};
      if (!S.business.photos[v.id]) {
        if (v.id === 'royal-banquet') S.business.photos[v.id] = JSON.parse(JSON.stringify(D.SEED_ROYAL_PHOTOS || []));
        else { const pics = (v.photos || []).slice(0, 6); S.business.photos[v.id] = pics.map((url, i) => ({ id: `${v.id}-p${i + 1}`, url, category: 'raw', status: 'published', title: `${v.name} Photo ${i + 1}`, caption: '', uploadedAt: '01 Dec 2026', size: '2.0 MB' })); }
      }

      S.business.photos[v.id].unshift(newPhoto);
      save(); closeModal(); render();
      toast('Photo uploaded and published Live to customer page!', 'check');
    },
    'add-to-cart'(f) {
      const vid = f.dataset.vid;
      const v = partner(vid);
      const rad = f.querySelector('input[name="pkg"]:checked');
      const pkg = (rad ? rad.value : (f.pkg ? f.pkg.value : null)) || (v ? getPartnerSelection(v) : PGTIER) || 'silver';
      const diet = (f.diet && f.diet.value) ? f.diet.value : (v && v.vegOnly ? 'veg' : (S.cart.diet || 'veg'));
      if (f.date && f.date.value) S.cart.event.date = f.date.value;
      const ex = inCart(vid);
      if (ex) {
        ex.pkg = pkg;
        ex.diet = diet;
      } else {
        S.cart.items.push({ partnerId: vid, pkg, diet });
      }
      S.cart.saved = S.cart.saved.filter(s => s.partnerId !== vid);
      const p = v ? pkgOf(v, pkg) : { id: pkg, name: pkg };
      setPartnerSelection(vid, p.id, diet);
      render();
      toast(ex ? `${p.name} package updated in cart` : `${v.name} (${p.name} package) added to your cart`, 'cart');
    },
    'login-phone'(f) {
      const name = f.name.value.trim(), phone = f.phone.value.trim();
      if (!/^\d{10}$/.test(phone)) { toast('Enter a 10-digit mobile number', 'alert'); return; }
      openModal('Verify OTP', `<form data-form="login-otp" data-name="${esc(name)}" data-phone="${esc(phone)}" class="modal-b" style="padding:0">
        <p style="margin:0;color:var(--muted)">Enter OTP sent by VivahKart to +91 ${esc(phone.slice(0, 2))}••••••${esc(phone.slice(-2))}.</p>
        <div class="callout gold">${ic('info')}<span>Demo OTP: <b>1234</b></span></div>
        <label class="field">OTP<input name="otp" inputmode="numeric" maxlength="4" required autocomplete="one-time-code"></label>
        <button class="btn btn-primary" type="submit">Verify &amp; continue</button></form>`);
    },
    'login-otp'(f) {
      if (f.otp.value !== '1234') { toast('Incorrect OTP. Use 1234 in this demo.', 'alert'); return; }
      S.user = { name: f.dataset.name, phone: f.dataset.phone, city: S.locality || 'Delhi' };
      save(); closeModal(); toast(`Welcome to VivahKart, ${S.user.name.split(' ')[0]}!`, 'heart');
      const fn = afterLogin; afterLogin = null;
      if (fn) fn(); else render();
    },
    pay(f) {
      const ev = S.events.find(e => e.id === f.dataset.ev);
      if (!ev || !payOpen(ev)) { toast('Payment opens after our concierge review', 'alert'); return; }
      const isBalance = f.amt.value === 'balance', full = f.amt.value === 'full', method = f.method.value;
      simulatePayment(() => {
        const svcs = liveSvcs(ev).filter(s => ['awaiting', 'confirmed', 'booked'].includes(svcStatus(s)));
        const pay = { id: 'PAY-' + Math.floor(10000 + Math.random() * 89999), t: Date.now(), method, kind: isBalance ? 'Balance payment' : full ? 'Full payment' : 'Advance (25%)', items: [] };
        svcs.forEach(s => {
          s.respondAt = 0; s.response = 'confirmed'; s.qConfirmed = true;
          const a = isBalance ? (svcTotal(s) - s.paid) : full ? (svcTotal(s) - s.paid) : Math.round(svcTotal(s) * ADV);
          s.paid += a; pay.items.push({ svcId: s.id, amount: a });
        });
        if (!ev.feePaid) { pay.fee = feeParts(svcs.reduce((a, x) => a + svcTotal(x), 0)).total; ev.feePaid = true; }
        pay.amount = pay.items.reduce((a, b) => a + b.amount, 0) + (pay.fee || 0);
        if (pay.method === 'UPI' && pay.amount > UPI_LIMIT) pay.method = 'UPI × ' + Math.ceil(pay.amount / UPI_LIMIT);
        ev.payments.push(pay); save();
        go('#/confirmed/' + ev.id);
      });
    },
    'pay-balance'(f) {
      const ev = S.events.find(e => e.id === f.dataset.ev), s = ev.services.find(x => x.id === f.dataset.svc), method = f.method.value;
      simulatePayment(() => {
        const a = svcTotal(s) - s.paid; s.paid += a;
        ev.payments.push({ id: 'PAY-' + Math.floor(10000 + Math.random() * 89999), t: Date.now(), method: method === 'UPI' && a > UPI_LIMIT ? 'UPI × ' + Math.ceil(a / UPI_LIMIT) : method, kind: 'Balance', items: [{ svcId: s.id, amount: a }], amount: a });
        save(); render(); toast(`Balance paid for ${partner(s.partnerId).name}`, 'wallet');
      });
    },
    cancel(f) {
      const ev = S.events.find(e => e.id === f.dataset.ev), scope = f.dataset.scope, ids = f.dataset.svcs.split(',');
      const t0 = Date.now(); let paid = 0, refund = 0, pct = 0, refundId = null;
      ids.forEach(id => {
        const s = ev.services.find(x => x.id === id); const p = policyFor(s, ev); const r = Math.round(s.paid * p.pct / 100);
        s.cancelledAt = t0; paid += s.paid; refund += r; pct = p.pct;
        if (r > 0) {
          const pay = ev.payments.find(x => x.items.some(i => i.svcId === id));
          const rf = { id: code('RF'), t: t0, svcIds: [id], amount: r, method: pay ? pay.method : 'UPI' };
          ev.refunds.push(rf); refundId = refundId || rf.id;
        }
      });
      ev.cancellations.push({ id: code('CN'), t: t0, scope, svcIds: ids, reason: f.reason.value, paid, pct, refundAmount: refund, refundId: scope === 'service' ? refundId : null });
      save(); closeModal();
      toast(scope === 'event' ? 'Event cancelled. Refunds initiated.' : `${partner(ev.services.find(x => x.id === ids[0]).partnerId).name} cancelled. Other services stay confirmed.`, 'undo');
      go(`#/bookings/${ev.id}/${refund > 0 ? 'refunds' : 'cancellations'}`);
    },
    reschedule(f) {
      const ev = S.events.find(e => e.id === f.dataset.ev);
      const scope = f.scope.value, to = f.to.value;
      const svcs = scope === 'event' ? activeSvcs(ev).filter(s => svcStatus(s) !== 'awaiting') : [ev.services.find(s => s.id === scope)];
      const t0 = now(), responses = {};
      svcs.forEach((s, i) => { responses[s.id] = t0 + 4000 * (i + 1); });
      ev.reschedules.push({ id: code('RS'), t: t0, from: scope === 'event' ? ev.date : svcDate(ev, svcs[0]), to, scope: scope === 'event' ? 'event' : 'service', svcIds: svcs.map(s => s.id), reason: f.reason.value.trim(), responses, applied: false });
      save(); go(`#/bookings/${ev.id}/reschedule`); render(); toast('Reschedule request sent to ' + svcs.length + ' partner' + (svcs.length > 1 ? 's' : ''), 'calendar');
    },
    ticket(f) {
      const ev = S.events.find(e => e.id === f.dataset.ev);
      ev.tickets.push({ id: 'TK-' + Math.floor(1000 + Math.random() * 8999), t: Date.now(), type: f.type.value, svcId: f.svc.value || null, subject: f.subject.value.trim(), desc: f.desc.value.trim() });
      save(); go(`#/bookings/${ev.id}/support`); render(); toast('Ticket raised. We reply within 24 hours.', 'message');
    },
    'event-details'() { /* saved on change */ },
    'evt-details'(f) {
      const evt = resolveEvent(f.dataset.evt);
      if (!S.cart.eventNames) S.cart.eventNames = {};
      S.cart.event.type = evt.label;
      if (f.name && f.name.value != null) {
        S.cart.event.name = f.name.value.trim();
        S.cart.eventNames[evt.slug] = S.cart.event.name;
      }
      if (f.date && f.date.value) S.cart.event.date = f.date.value;
      if (f.guestsSel && f.guestsSel.value === 'custom') {
        S.cart.event.gc = true;
        if (f.guests && +f.guests.value > 0) S.cart.event.guests = Math.max(1, +f.guests.value);
      } else if (f.guestsSel && +f.guestsSel.value > 0) {
        S.cart.event.gc = false;
        S.cart.event.guests = +f.guestsSel.value;
      }
      if (f.locality && f.locality.value) { S.cart.event.locality = f.locality.value; S.locality = f.locality.value; }
      if (f.budget && +f.budget.value >= 0) S.cart.event.budget = Math.max(0, +f.budget.value);
      PL = null;
      save();
      render();
      toast(`${evt.label} details updated`, 'check');
    }
  };

  const CHANGE = {
    'biz-file-staged'() { toast('Photo staged for upload (demo)', 'check'); },
    'evt-gsel'(el) {
      const f = el.closest('form');
      if (!f) return;
      const custom = el.value === 'custom';
      const wrap = f.querySelector('#evt-custom-g-wrap');
      if (wrap) wrap.hidden = !custom;
      S.cart.event.gc = custom;
      if (!custom && +el.value > 0) S.cart.event.guests = +el.value;
      const evt = resolveEvent(f.dataset.evt);
      S.cart.event.type = evt.label;
      S.cart.event.budget = suggestBudget(evt.label, S.cart.event.guests, S.cart.event.locality);
      if (f.budget) f.budget.value = S.cart.event.budget;
      PL = null;
      save();
      if (!custom) render();
    },
    'evt-details-sync'(el) {
      const f = el.closest('form');
      if (!f) return;
      const evt = resolveEvent(f.dataset.evt);
      if (!S.cart.eventNames) S.cart.eventNames = {};
      S.cart.event.type = evt.label;
      if (el.name === 'name') {
        S.cart.event.name = el.value.trim();
        S.cart.eventNames[evt.slug] = S.cart.event.name;
      }
      if (el.name === 'date' && el.value) S.cart.event.date = el.value;
      if (el.name === 'guests' && +el.value > 0) {
        S.cart.event.gc = true;
        S.cart.event.guests = Math.max(1, +el.value);
        S.cart.event.budget = suggestBudget(evt.label, S.cart.event.guests, S.cart.event.locality);
        if (f.budget) f.budget.value = S.cart.event.budget;
      }
      if (el.name === 'locality' && el.value) {
        S.cart.event.locality = el.value;
        S.locality = el.value;
        S.cart.event.budget = suggestBudget(evt.label, S.cart.event.guests, el.value);
        if (f.budget) f.budget.value = S.cart.event.budget;
      }
      if (el.name === 'budget' && +el.value >= 0) S.cart.event.budget = Math.max(0, +el.value);
      PL = null;
      save();
    },
    locality(el) { S.locality = el.value; const ev = S.cart.event; ev.locality = el.value; if (!ev.bm) ev.budget = suggestBudget(ev.type, ev.guests, ev.locality); save(); toast(`Showing partners near ${el.value}`, 'pin'); },
    compare(el) { toggleCompare(el.value); render(); },
    nav(el) { go(el.value); },
    'pl-gsel'(el) {
      const n = el.parentElement.querySelector('input'); const custom = el.value === 'custom';
      n.hidden = !custom; PL.gc = custom; PL.guests = custom ? Math.max(1, +n.value || PL.guests) : +el.value;
      if (!PL.bm) syncPlanBudget();
      if (custom) n.focus();
    },
    'cg-prompt'(el) { CG_ASKED[el.dataset.k] = el.checked; },
    'cg-pick'(el) { go('#/concierge/' + el.value); },
    'master-pick'(el) { go('#/master-availability/' + el.value); },
    'master-filter-status'(el) { masterFilter.status = el.value; render(); },
    'master-filter-type'(el) { masterFilter.type = el.value; render(); },
    'master-filter-q'(el) { masterFilter.q = el.value.trim(); render(); },
    'cg-notes'(el) { gateOf(S.events.find(e => e.id === el.dataset.ev)).notes = el.value; save(); },
    'pl-loc'(el) { PL.locality = el.value; PL.bm = false; syncPlanBudget(); },
    'pl-guests'(el) { PL.gc = true; PL.guests = Math.max(1, +el.value || PL.guests); if (!PL.bm) syncPlanBudget(); },
    'pl-budget'(el) { PL.bm = true; PL.budget = Math.max(0, +el.value || 0); },
    'pl-query'(el) { PL.query = el.value; },
    'cart-query'(el) { S.cart.query = el.value; save(); },
    'pay-amt'(el) { const f = el.closest('form'); $('#pay-methods').innerHTML = payMethods4(+el.dataset.amount, f.method ? f.method.value : ''); },
    'pp-calc'(el) {
      const f = el.closest('form'), v = partner(f.dataset.vid);
      if (!v) return;
      const diet = f.diet ? f.diet.value : 'veg';
      const pkgId = f.pkg ? f.pkg.value : 'silver';
      PGTIER = pkgId;
      f.querySelectorAll('.diet-form label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
      f.querySelectorAll('.pkg').forEach(l => {
        const r = l.querySelector('input[name="pkg"]');
        l.classList.toggle('on', r && r.value === pkgId);
      });
      const g = S.cart.event.guests;
      const p = v.packages.find(x => x.id === pkgId) || v.packages[0];
      const tot = offerPrice(v, p, diet, g);

      const ppTot = $('#pp-total');
      if (ppTot) ppTot.innerHTML = ppTotal(v, pkgId, diet, g);

      const btn = f.querySelector('#add-to-cart-btn') || f.querySelector('button[type="submit"]');
      if (btn) {
        const item = inCart(v.id);
        btn.innerHTML = `${ic('cart')}${item ? `Update ${p.name} package in cart · ${inr(tot)}` : `Add ${p.name} package to cart · ${inr(tot)}`}`;
      }

      // Sync main column cards
      document.querySelectorAll('.pkg-tier-card').forEach(c => {
        const on = c.dataset.pkg === pkgId;
        c.classList.toggle('on', on);
        c.setAttribute('aria-checked', String(on));
        let b = c.querySelector('.tier-badge');
        if (on) {
          if (!b) {
            b = document.createElement('span');
            b.className = 'tier-badge';
            c.prepend(b);
          }
          b.innerHTML = `${ic('check')} Selected`;
          b.style = '';
        } else if (b && b.textContent.includes('Selected')) {
          if (c.dataset.pkg === 'gold') {
            b.innerHTML = 'Most Popular';
            b.style = 'background:var(--plum-100);color:var(--primary);box-shadow:none';
          } else {
            b.remove();
          }
        }
      });

      // Update menu preview if menu category
      const menuBox = $('#partner-menu-preview');
      if (menuBox && v.menu) {
        menuBox.innerHTML = `<h2>${ic('utensils')} Food &amp; Catering menu for ${esc(p.name)} package</h2>${menuHtml(v, pkgId, diet)}`;
      }

      const item = inCart(v.id);
      if (item) {
        item.pkg = pkgId;
        item.diet = diet;
      }
      setPartnerSelection(v.id, pkgId, diet);
    },
    diet(el) { const it = inCart(el.dataset.vid); if (it) { it.diet = el.value; save(); render(); } }
  };

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    document.querySelectorAll('.dd-menu:not([hidden])').forEach(m => { if (!m.parentElement.contains(e.target)) m.hidden = true; });
    const a = e.target.closest('a[href^="#/"]');
    if (a && !a.dataset.act && (!a.target || a.target !== '_blank') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); closeModal(); go(a.getAttribute('href')); return; }
    const el = e.target.closest('[data-act]');
    if (!el || !ACT[el.dataset.act]) return;
    if (el.dataset.act !== 'modal-bg') e.preventDefault();
    ACT[el.dataset.act](el, e);
  });
  document.addEventListener('input', e => {
    const evtInp = e.target.closest('form[data-form="evt-details"] input[name="name"]');
    if (evtInp) {
      const f = evtInp.closest('form'), evt = resolveEvent(f.dataset.evt);
      if (!S.cart.eventNames) S.cart.eventNames = {};
      S.cart.event.type = evt.label;
      S.cart.event.name = evtInp.value.trim();
      S.cart.eventNames[evt.slug] = S.cart.event.name;
      save();
      return;
    }
    const tm = e.target.closest('[data-input="sme-time"]');
    if (tm) {
      const st = tm.closest('.sme-stage'), ev = S.events.find(x => x.id === st.dataset.ev), v = ev && smeVenue(ev);
      if (!v) return;
      const t = SME.time = +tm.value;
      st.querySelector('#sme-fpvis').innerHTML = floorVis(ev, v, t);
      st.querySelector('#sme-fpc').innerHTML = counterText(ev, t);
      st.querySelector('#sme-phase').textContent = SME_PHASE[smePhase(t)];
      st.querySelector('#sme-strip').outerHTML = silhouetteStrip(t);
      return;
    }
    const bs = e.target.closest('[data-input="biz-search"]');
    if (bs) { if (window.bizLiveSearch) window.bizLiveSearch(bs.value); return; }
    const bg = e.target.closest('[data-input="biz-guests-slider"]');
    if (bg) { if (window.updateBizGuests) window.updateBizGuests(bg.value); return; }
    const el = e.target.closest('[data-input="sme-sweep"]');
    if (!el) return;
    const w = SME.sweep = +el.value, st = el.closest('.sme-act2');
    st.querySelector('#sme-layer').style.clipPath = `inset(0 ${100 - w}% 0 0)`;
    st.querySelector('#sme-line').style.left = w + '%';
    st.querySelector('#sme-hs').hidden = w < 55;
  });

  // Touch & Mouse Drag Support for Sweep Comparison Sliders (iOS Safari & Mobile Web)
  let isDraggingSweep = false;
  let activeSweepBox = null;

  function updateSweepFromPointer(box, clientX) {
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const x = clientX - rect.left;
    const pct = Math.max(0, Math.min(100, Math.round((x / rect.width) * 100)));

    if (box.classList.contains('biz-sweep-wrap') || box.id === 'biz-sweep-container') {
      if (typeof window.updateBizSweep === 'function') {
        window.updateBizSweep(pct);
      }
    } else {
      SME.sweep = pct;
      const inp = box.querySelector('[data-input="sme-sweep"]');
      if (inp) inp.value = pct;
      const rev = box.querySelector('#sme-rev'), ln = box.querySelector('#sme-line'), hs = box.querySelector('#sme-hs'), lyr = box.querySelector('#sme-layer');
      if (rev) rev.style.width = pct + '%';
      if (ln) ln.style.left = pct + '%';
      if (lyr) lyr.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      if (hs) hs.hidden = pct < 55;
    }
  }

  document.addEventListener('touchstart', e => {
    const box = e.target.closest('.biz-sweep-wrap, .sme-sweep-box');
    if (box) {
      isDraggingSweep = true;
      activeSweepBox = box;
      const touch = e.touches[0];
      if (touch) updateSweepFromPointer(box, touch.clientX);
    }
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    if (isDraggingSweep && activeSweepBox) {
      const touch = e.touches[0];
      if (touch) {
        if (e.cancelable) e.preventDefault();
        updateSweepFromPointer(activeSweepBox, touch.clientX);
      }
    }
  }, { passive: false });

  document.addEventListener('touchend', () => {
    isDraggingSweep = false;
    activeSweepBox = null;
  });
  document.addEventListener('touchcancel', () => {
    isDraggingSweep = false;
    activeSweepBox = null;
  });

  // Desktop mouse dragging for biz-sweep-wrap
  document.addEventListener('mousedown', e => {
    const box = e.target.closest('.biz-sweep-wrap');
    if (box) {
      isDraggingSweep = true;
      activeSweepBox = box;
      updateSweepFromPointer(box, e.clientX);
    }
  });
  document.addEventListener('mousemove', e => {
    if (isDraggingSweep && activeSweepBox && e.buttons === 1) {
      updateSweepFromPointer(activeSweepBox, e.clientX);
    }
  });
  document.addEventListener('mouseup', () => {
    isDraggingSweep = false;
    activeSweepBox = null;
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (el && CHANGE[el.dataset.change]) { CHANGE[el.dataset.change](el); return; }
    const f = e.target.closest('form[data-form="event-details"]');
    if (f) {
      const ev = S.cart.event;
      const g0 = ev.guests, l0 = ev.locality, typeChanged = f.type.value !== ev.type;
      if (typeChanged) { ev.type = f.type.value; ev.guests = GUEST_DEFAULT[ev.type] || 100; ev.gc = false; f.guestsSel.value = String(ev.guests); ev.bm = false; }
      else if (f.guestsSel.value === 'custom') { ev.gc = true; ev.guests = Math.max(1, +f.guests.value || ev.guests); }
      else { ev.gc = false; ev.guests = +f.guestsSel.value; }
      ev.type = f.type.value; ev.name = f.name.value.trim(); ev.date = f.date.value || ev.date;
      ev.locality = f.locality.value;
      if (e.target.name === 'budget') { ev.bm = true; ev.budget = Math.max(0, +f.budget.value || 0); }
      else if (typeChanged || ((ev.guests !== g0 || ev.locality !== l0) && !ev.bm)) ev.budget = suggestBudget(ev.type, ev.guests, ev.locality);
      save(); render();
    }
  });
  // Two windows on the same browser (customer and Concierge) stay in sync.
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    try { const n = JSON.parse(e.newValue); if (n && n.v === 1) { n.staff = S.staff; S = n; render(); dockRender(); } } catch (err) { /* ignore */ }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    FORMS[f.dataset.form](f);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#layer-root .modal')) closeLayer(); else if ($('#modal-root .x-btn')) closeModal(); } });
  window.addEventListener('scroll', () => { $('#site-header').classList.toggle('solid', window.scrollY > 30); }, { passive: true });
  const hydrateFromStorage = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && raw.v === 1) {
        const keepCart = S.cart, keepStaff = S.staff, keepMaster = S.masterAuth;
        S = raw;
        S.cart = keepCart || seed().cart;
        S.staff = keepStaff;
        S.masterAuth = keepMaster;
        lastSig = ''; lastPath = null;
        render();
      }
    } catch (err) { /* ignore */ }
  };
  window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) hydrateFromStorage(); });
  window.addEventListener('focus', hydrateFromStorage);
  window.addEventListener('hashchange', () => {
    hydrateFromStorage();
    const qs = location.hash.includes('?') ? location.hash.split('?')[1] : '';
    curQ = nextQ || new URLSearchParams(qs);
    nextQ = null;
    render();
  });

  document.body.insertAdjacentHTML('beforeend', `<button id="chat-fab" class="chat-fab" data-act="chat" aria-label="Chat with VivahKart Assistant">${ic('message')}<span>Chat</span></button><div id="chat-root"></div>`);
  footer();
  render();
  window.VK_APP = { openLayer, renderLayer, ACT, S, D, render, go, getLV: () => LV, getPL: () => PL, cartLines, cartTotals, openPlan, planToCart, planDraft, sendRequests, planMainIds, planOthersIds, planAllowedIds };
})();
