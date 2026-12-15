/* VivahKart concept demo — illustrative data only.
   Photos: Unsplash (free licence), StockSnap/Openverse (CC0), Wikimedia Commons (CC BY-SA 4.0: Pithi_(Haldi_Ceremony_).jpg by Sarvika22; Mom-to-Be_Cake.jpg by Sannidhishetty [cropped]; Baby_shower_ceremony_according_to_Hindu_tradition.jpg by Yakshitha [cropped]), and Openverse/Flickr (CC BY 2.0: The Cortile by avlxyz; LeanUX NYC 2014 by semanticwill), bundled in img/. */
(function () {
  const img = id => `img/${id}.jpg`;

  // One place for the brand. Swap the logo by replacing files in img/brand/ (see img/brand/README.md).
  const BRAND = {
    name: 'VivahKart',
    parts: ['Vivah', 'Kart'],                 // two-tone wordmark used when no fullLogo is set
    tagline: 'Plan, Book, and Celebrate.',
    mark: 'img/brand/logo-mark.svg',           // icon-only logo (square)
    fullLogo: 'img/brand/vivahkart-logo-final.png',  // optional full lockup, e.g. 'img/brand/logo-full.svg'
    fullLogoOnDark: 'img/brand/vivahkart-logo-final.png' // optional light version of the lockup for purple backgrounds
  };

  // Load modular /config/events/*.json registry (from events-bundle.js in browser or fs/require in Node tests)
  let RAW_EVENTS = Array.isArray(window.VK_EVENTS) ? window.VK_EVENTS : [];
  if (!RAW_EVENTS.length && typeof require === 'function') {
    try {
      const _fs = require('fs'), _path = require('path');
      const _cands = [_path.join(process.cwd(), 'config', 'events'), _path.join(process.cwd(), '04_Website', 'vivahkart-demo', 'config', 'events')];
      const _dir = _cands.find(d => _fs.existsSync(d));
      if (_dir) {
        RAW_EVENTS = _fs.readdirSync(_dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(_fs.readFileSync(_path.join(_dir, f), 'utf8'))).sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99));
      }
    } catch (_) { /* ignore */ }
  }
  const EVENTS = RAW_EVENTS.slice().sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99));
  const EVENT_CONFIGS = {};
  EVENTS.forEach(e => { EVENT_CONFIGS[e.slug] = e; EVENT_CONFIGS[e.label] = e; if (e.id) EVENT_CONFIGS[e.id] = e; });

  const PHOTOS = {
    hero: 'vivahkart-hero-palace',
    couple: 'photo-1722952934661-dde241aeb591',
    indiaGate: 'photo-1587474260584-136574528ed5',
    sunset: 'photo-1591969851586-adbbd4accf81',
    supportAvatar: 'photo-1544785349-c4a5301826fd',
    events: {
      Wedding: 'photo-1587271636175-90d58cdad458',
      Engagement: 'photo-1774024050561-4ee0148c8526',
      Anniversary: 'photo-1529516222410-a269d812f320',
      Corporate: 'photo-1526568929-7cdd510e77fd',
      Birthday: 'bday-party',
      'Baby Shower': 'baby-shower-decor',
      'Kitty Party': 'kitty-hightea-lounge',
      Haldi: 'haldi-celebration',
      Mehendi: 'photo-1621801306185-8c0ccf9c8eb8',
      'Other / More Events': 'photo-1527529482837-4698179dc6ce',
      'Haldi & Mehendi': 'haldi-celebration',
      'Tilak & Roka': 'photo-1774024050561-4ee0148c8526',
      Sangeet: 'photo-1758810409996-583f3bad7d51',
      Reception: 'photo-1527529482837-4698179dc6ce',
      'Griha Pravesh': 'photo-1774024051976-7b5a15542a05',
      Annaprashan: 'photo-1558301211-0d8c8ddee6ec'
    }
  };
  EVENTS.forEach(e => { if (e.tilePhoto) PHOTOS.events[e.label] = e.tilePhoto; });

  // 16 Hindu wedding categories (`tile` = full-bleed photo).
  const CATEGORIES = [
    { id: 'venues', tile: 'photo-1587271407850-8d438ca9fdf2', name: 'Venues & Properties', short: 'Venues', sub: 'Rajwada Halls, Farmhouses & Lawns', icon: 'landmark', img: 'photo-1768851142332-75f3d1b47452',
      subs: ['Marriage & banquet halls', 'Farmhouses & lawns', 'Hotels & resorts', 'Terrace mandapams', 'Sports grounds', 'Destination & heritage halls'] },
    { id: 'decor', tile: 'photo-1757589227072-0dd17af42433', name: 'Decoration & Setup', short: 'Decor', sub: 'Mandap, Floral & Lighting Styling', icon: 'flower', img: 'photo-1757589227072-0dd17af42433',
      subs: ['Wedding decorators', 'Mandap & stage', 'Balloon & floral', 'Lighting & theme setup'] },
    { id: 'photo', tile: 'photo-1611550287705-7ff8b459c8eb', name: 'Photography & Videography', short: 'Photo & Video', sub: 'Candid Shoots, Cinema & Drones', icon: 'camera', img: 'photo-1611550287705-7ff8b459c8eb',
      subs: ['Photographers & cinematographers', 'Pre-wedding shoots', 'Drone photography', 'Live streaming', 'Album & video editing'] },
    { id: 'catering', tile: 'photo-1742281257687-092746ad6021', name: 'Food & Catering', short: 'Catering', sub: 'Veg / Non-Veg Buffets & Live Counters', icon: 'utensils', img: 'photo-1742281257687-092746ad6021',
      subs: ['Catering companies', 'Veg / non-veg menus', 'Live food counters', 'Sweets, bakeries & cakes', 'Beverage counters'] },
    { id: 'entertainment', tile: 'photo-1758810409996-583f3bad7d51', name: 'Entertainment', short: 'DJ & Entertainment', sub: 'DJs, Live Bands & Anchors', icon: 'music', img: 'photo-1470225620780-dba8ba36b745',
      subs: ['DJ & sound', 'Live singers & bands', 'Dance performers', 'Anchors & hosts', 'Celebrity artists', 'Fireworks (where permitted)'] },
    { id: 'beauty', tile: 'photo-1610173827043-9db50e0d8ef9', name: 'Beauty & Personal Services', short: 'Beauty & Makeup', sub: 'Bridal Makeup, Hair & Grooming', icon: 'sparkles', img: 'photo-1610173827043-9db50e0d8ef9',
      subs: ['Makeup artists', 'Bridal & groom styling', 'Hair & salon packages', 'Pre-bridal grooming'] },
    { id: 'mehendi', tile: 'photo-1621801306185-8c0ccf9c8eb8', name: 'Mehendi', short: 'Mehendi', sub: 'Bridal & Guest Henna Artists', icon: 'mehendi', img: 'photo-1621801306185-8c0ccf9c8eb8',
      subs: ['Bridal henna artists', 'Guest mehendi artists', 'Natural organic cones', 'Sangeet & family packs'] },
    { id: 'haldi', tile: 'haldi-celebration', name: 'Haldi', short: 'Haldi', sub: 'Haldi Decor, Floral Jewelry & Ceremony Setup', icon: 'flower', img: 'haldi-marigold-urli',
      subs: ['Haldi ceremony decor', 'Floral jewelry & garlands', 'Genda phool backdrops', 'Haldi seating & props'] },
    { id: 'spiritual', tile: 'photo-1774024051976-7b5a15542a05', name: 'Pandit Ji & Spiritual', short: 'Pandit Ji', sub: 'Vedic Rituals, Kundli & Muhurat', icon: 'flame', img: 'photo-1774025108494-3e596e9b9683',
      subs: ['Pandit Ji for wedding rituals', 'Kundli matching', 'Astrology consultation', 'Muhurat & date fixing', 'Griha Shanti & Havan', 'Pooja samagri', 'Mandir weddings'] },
    { id: 'kitty', tile: 'kitty-hightea-lounge', name: 'Sakhi Milan & Sangeet', short: 'Sakhi Milan', sub: 'Ladies Sangeet, Dholak & Gatherings', icon: 'gift', img: 'photo-1674495982400-f0a484a92174',
      subs: ['Ladies Sangeet lounges', 'Dholak & folk games', 'Prasad & mithai feast', 'Lounge + decor combos'] },
    { id: 'planner', tile: 'photo-1744804298431-57953e4eaba0', name: 'Event Management', short: 'Planner', sub: 'Vivah Coordinators & Ritual Run-of-Show', icon: 'calendarCheck', img: 'photo-1511795409834-ef04bbd61622',
      subs: ['Full Vivah & mandap planners', 'Tilak, Sangeet & reception planners', 'Logistics & coordinators'] },
    { id: 'invites', tile: 'photo-1763414902882-4e9d4f8e6275', name: 'Invitations & Gifting', short: 'Invites', sub: 'Patrika Cards, Video Invites & Shagun', icon: 'gift', img: 'photo-1763414902882-4e9d4f8e6275',
      subs: ['Digital & printed invitations', 'Shagun return gifts', 'Custom mithai & dry-fruit hampers'] },
    { id: 'transport', tile: 'photo-1777227953254-9f543992f739', name: 'Transportation', short: 'Transport', sub: 'Rath Cars, Baraat & Family Coaches', icon: 'car', img: 'photo-1570907870057-e1e338bc0665',
      subs: ['Luxury & vintage cars', 'Baraat & family buses', 'Guest transport', 'Airport pickup & drop'] },
    { id: 'furniture', tile: 'photo-1759124650320-d629a3d73d9f', name: 'Furniture & Rental', short: 'Rentals', sub: 'Mandap Seating, Shamiana & Power', icon: 'armchair', img: 'photo-1759124650320-d629a3d73d9f',
      subs: ['Chairs, tables & sofas', 'Crockery & silverware', 'Tents & shamianas', 'Generators & lighting'] },
    { id: 'essentials', tile: 'photo-1617627143750-d86bc21e42bb', name: 'Wedding Essentials', short: 'Essentials', sub: 'Bridal Lehengas, Sherwanis & Jewellery', icon: 'shirt', img: 'photo-1722952934708-749c22eb2e58',
      subs: ['Bridal & groom wear', 'Kundan jewellery rental', 'Kalire, chuda & safas', 'Pooja arrangements'] },
    { id: 'sports', tile: 'photo-1675693303492-9a5bc898bf94', name: 'Pre-Wedding Cricket & Games', short: 'Vivah Games', sub: 'Family Cricket Matches & Utsav Grounds', icon: 'trophy', img: 'photo-1675693303492-9a5bc898bf94',
      subs: ['Cricket & turf grounds', 'Family friendly tournaments', 'Private gathering lawns', 'Relatives team-building games'] }
  ];

  const LOCALITIES = ['Delhi', 'Gurugram', 'Noida', 'Ghaziabad', 'Faridabad'];
  const EVENT_TYPES = EVENTS.length
    ? EVENTS.map(e => e.label)
    : ['Wedding', 'Engagement', 'Anniversary', 'Corporate', 'Birthday', 'Baby Shower', 'Kitty Party', 'Haldi', 'Mehendi', 'Other / More Events'];

  // Config-driven Event-Type-to-Category mapping from /config/events/*.json + sub-occasion fallbacks
  const EVENT_CATEGORIES = {
    Wedding: {
      main: ['venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi', 'haldi'],
      others: ['entertainment', 'spiritual', 'planner', 'invites', 'transport', 'furniture', 'essentials', 'sports']
    },
    'Haldi & Mehendi': {
      main: ['haldi', 'mehendi', 'venues', 'decor', 'photo', 'catering', 'beauty'],
      others: ['entertainment', 'invites', 'essentials', 'transport', 'furniture', 'spiritual']
    },
    'Tilak & Roka': {
      main: ['venues', 'catering', 'decor', 'photo', 'spiritual', 'invites', 'essentials'],
      others: ['beauty', 'entertainment', 'planner', 'transport', 'furniture']
    },
    Sangeet: {
      main: ['entertainment', 'venues', 'decor', 'photo', 'catering', 'beauty', 'mehendi'],
      others: ['kitty', 'planner', 'invites', 'transport', 'furniture', 'essentials']
    },
    Reception: {
      main: ['venues', 'decor', 'photo', 'catering', 'beauty', 'entertainment', 'planner'],
      others: ['invites', 'transport', 'furniture', 'essentials']
    },
    'Griha Pravesh': {
      main: ['spiritual', 'catering', 'decor', 'photo', 'invites', 'essentials', 'furniture'],
      others: ['venues', 'transport']
    },
    Annaprashan: {
      main: ['spiritual', 'catering', 'decor', 'photo', 'venues', 'invites', 'planner'],
      others: ['essentials', 'furniture', 'transport']
    },
    Anniversary: {
      main: ['venues', 'decor', 'catering', 'photo', 'entertainment', 'invites'],
      others: ['beauty', 'planner', 'transport', 'furniture', 'spiritual']
    }
  };
  EVENTS.forEach(e => {
    EVENT_CATEGORIES[e.label] = { main: e.mainCategories.slice(), others: e.otherCategories.slice() };
    EVENT_CATEGORIES[e.slug] = EVENT_CATEGORIES[e.label];
  });

  // [id, category, name, area, locality, rating, reviews, basePrice, unit, photos[], busyDemo?]
  const RAW = [
    ['royal-banquet', 'venues', 'Rajwada Palace Banquets', 'Chhatarpur', 'Delhi', 4.7, 212, 150000, 'per event', ['photo-1768851142332-75f3d1b47452', 'photo-1526568929-7cdd510e77fd', 'photo-1542665952-14513db15293']],
    ['grand-lawns', 'venues', 'Utsav Vatika Lawns', 'Sohna Road', 'Gurugram', 4.6, 168, 220000, 'per event', ['photo-1783314867628-220ab03cac99', 'photo-1523438885200-e635ba2c371e', 'photo-1768209373252-1819f7cc699a']],
    ['shubh-vivah', 'venues', 'Shubh Vivah Farmhouse', 'Sector 135', 'Noida', 4.5, 97, 180000, 'per event', ['photo-1675247488725-22d1b78e75db', 'photo-1757589227072-0dd17af42433', 'photo-1524824267900-2fa9cbf7a506']],
    ['neelkamal', 'venues', 'Neelkamal Mandapam', 'Rajouri Garden', 'Delhi', 4.4, 143, 120000, 'per event', ['photo-1542665952-14513db15293', 'photo-1768851142332-75f3d1b47452', 'photo-1779301674216-506de8607c87']],
    ['aangan-rooftop', 'venues', 'Aangan Utsav Terrace', 'Saket', 'Delhi', 4.3, 61, 80000, 'per event', ['photo-1779301674216-506de8607c87', 'photo-1653821355736-0c2598d0a63e', 'photo-1574482211311-45a2169db57c']],

    ['phoolwari', 'decor', 'Phoolwari Mandap Decor', 'Kirti Nagar', 'Delhi', 4.7, 188, 65000, 'per event', ['photo-1757589227072-0dd17af42433', 'photo-1469371670807-013ccf25f16a', 'photo-1529636798458-92182e662485']],
    ['mandap-magic', 'decor', 'Shubh Mandap Decor', 'DLF Phase 3', 'Gurugram', 4.6, 120, 85000, 'per event', ['photo-1587271636175-90d58cdad458', 'photo-1769812343353-ae6ca1250bc2', 'photo-1757589227072-0dd17af42433']],
    ['gulmohar-decor', 'decor', 'Gulmohar Pushp Decor', 'Indirapuram', 'Ghaziabad', 4.4, 74, 55000, 'per event', ['photo-1769812343353-ae6ca1250bc2', 'photo-1523438885200-e635ba2c371e', 'photo-1469371670807-013ccf25f16a']],
    ['rangoli-theme', 'decor', 'Rangoli Sanskar Decor', 'Sector 18', 'Noida', 4.3, 52, 40000, 'per event', ['photo-1530103862676-de8c9debad1d', 'photo-1529636798458-92182e662485', 'photo-1653821355736-0c2598d0a63e']],

    ['wedding-stories', 'photo', 'Vivah Chitra Studio', 'Lajpat Nagar', 'Delhi', 4.8, 236, 35000, 'per day', ['photo-1630526720753-aa4e71acf67d', 'photo-1611550287705-7ff8b459c8eb', 'photo-1519741497674-611481863552']],
    ['candid-frames', 'photo', 'Mangal Drishti Films', 'Golf Course Road', 'Gurugram', 4.7, 159, 45000, 'per day', ['photo-1629756048377-09540f52caa1', 'photo-1519741497674-611481863552', 'photo-1630526720753-aa4e71acf67d']],
    ['drone-diaries', 'photo', 'Akash Darshan Aerials', 'Sector 62', 'Noida', 4.5, 66, 25000, 'per day', ['photo-1519689950823-0a2251441815', 'photo-1757647630063-dd5cd82271f3', 'photo-1630526720753-aa4e71acf67d']],
    ['reel-ritual', 'photo', 'Sanskar Vivah Films', 'Vasant Kunj', 'Delhi', 4.6, 88, 60000, 'per day', ['photo-1774024051727-499f15bff4c9', 'photo-1629756048377-09540f52caa1', 'photo-1758810409996-583f3bad7d51']],

    ['swaad-caterers', 'catering', 'Utsav Royal Catering', 'Karol Bagh', 'Delhi', 4.6, 301, 120000, '300 guests', ['photo-1742281257687-092746ad6021', 'photo-1742281258189-3b933879867a', 'photo-1779301674216-506de8607c87']],
    ['annapurna', 'catering', 'Annapurna Vivah Bhoj', 'Sector 14', 'Faridabad', 4.4, 112, 95000, '300 guests', ['photo-1742281258189-3b933879867a', 'photo-1742281257707-0c7f7e5ca9c6', 'photo-1742281257687-092746ad6021']],
    ['live-counter', 'catering', 'Rasoi Live Counters', 'Sushant Lok', 'Gurugram', 4.5, 79, 70000, '300 guests', ['photo-1742281257707-0c7f7e5ca9c6', 'photo-1779301674216-506de8607c87', 'photo-1742281258189-3b933879867a']],
    ['mithaas', 'catering', 'Mithaas Shagun Mithai', 'Chandni Chowk', 'Delhi', 4.7, 205, 25000, 'per order', ['photo-1558301211-0d8c8ddee6ec', 'photo-1577998474517-7eeeed4e448a', 'photo-1742281257687-092746ad6021']],

    ['beat-factory', 'entertainment', 'Dhol & Sangeet Beats', 'Pitampura', 'Delhi', 4.5, 134, 18000, 'per night', ['photo-1541126274323-dbac58d14741', 'photo-1571266028243-d220c6a7edbf', 'photo-1533174072545-7a4b6ad7a6c3'], true],
    ['sufi-nights', 'entertainment', 'Sangeet & Shehnai Ensemble', 'Hauz Khas', 'Delhi', 4.8, 91, 45000, 'per night', ['photo-1533174072545-7a4b6ad7a6c3', 'photo-1470225620780-dba8ba36b745', 'photo-1758810409996-583f3bad7d51']],
    ['sound-wave', 'entertainment', 'Taal Sangeet DJs', 'Sector 29', 'Gurugram', 4.6, 103, 22000, 'per night', ['photo-1571266028243-d220c6a7edbf', 'photo-1544785349-c4a5301826fd', 'photo-1541126274323-dbac58d14741']],
    ['anchor-aman', 'entertainment', 'Sutradhar Aman Tiwari', 'Sector 50', 'Noida', 4.6, 58, 15000, 'per event', ['photo-1758810409996-583f3bad7d51', 'corp-keynote-stage', 'photo-1533174072545-7a4b6ad7a6c3']],

    ['glam-neha', 'beauty', 'Kalyani Bridal Studio', 'Rajouri Garden', 'Delhi', 4.8, 177, 15000, 'bridal look', ['photo-1610173827043-9db50e0d8ef9', 'photo-1600685890506-593fdf55949b', 'photo-1617627143750-d86bc21e42bb']],
    ['groom-room', 'beauty', 'Dulha Tilak Grooming', 'MG Road', 'Gurugram', 4.5, 49, 8000, 'groom look', ['photo-1722952934708-749c22eb2e58', 'photo-1744804298431-57953e4eaba0', 'photo-1774024051727-499f15bff4c9']],
    ['kesar-salon', 'beauty', 'Kesar Bridal Shringaar', 'Sector 18', 'Noida', 4.4, 67, 12000, 'family pack', ['photo-1617627143750-d86bc21e42bb', 'photo-1600685890506-593fdf55949b', 'photo-1621801306185-8c0ccf9c8eb8']],

    ['mehendi-mela', 'mehendi', 'Shagun Mehendi Arts', 'Lajpat Nagar', 'Delhi', 4.8, 154, 9000, 'bride + family', ['photo-1770346279037-89853a3e8c60', 'photo-1621801306185-8c0ccf9c8eb8', 'photo-1770823218239-996df9afcff0']],
    ['mehendi-ruksana', 'mehendi', 'Kalyani Henna Arts', 'South Ex', 'Delhi', 4.7, 142, 6000, 'bride + 10', ['photo-1621801306185-8c0ccf9c8eb8', 'photo-1676134014048-bcc764ea015d', 'photo-1770823218239-996df9afcff0']],
    ['henna-house', 'mehendi', 'Vrinda Mehendi Kutir', 'Sector 29', 'Gurugram', 4.5, 48, 7500, 'bride + family', ['photo-1676134014048-bcc764ea015d', 'photo-1621801306185-8c0ccf9c8eb8', 'photo-1770346279037-89853a3e8c60']],

    ['haldi-rang', 'haldi', 'Haldi Rang Studio', 'Karol Bagh', 'Delhi', 4.7, 96, 18000, 'per ceremony', ['haldi-celebration', 'haldi-marigold-urli', 'photo-1681717166573-f71589207785']],
    ['peeli-chunri', 'haldi', 'Peeli Chunri Celebrations', 'Sector 18', 'Noida', 4.6, 61, 24000, 'per event', ['haldi-marigold-urli', 'haldi-celebration', 'photo-1681717075175-19feb7a6f664']],
    ['marigold-ubtan', 'haldi', 'Genda Phool & Ubtan Studio', 'DLF Phase 2', 'Gurugram', 4.8, 74, 21000, 'per ceremony', ['photo-1681717075175-19feb7a6f664', 'haldi-marigold-urli', 'haldi-celebration']],
    ['kitty-lounge', 'kitty', 'Sakhi Milan Lounge', 'Connaught Place', 'Delhi', 4.7, 83, 18000, 'package', ['kitty-hightea-lounge', 'photo-1674495982400-f0a484a92174', 'photo-1653821355736-0c2598d0a63e']],
    ['sakhi-parties', 'kitty', 'Sakhi Utsav Mandali', 'Sector 15', 'Noida', 4.6, 57, 15000, 'package', ['photo-1530103862676-de8c9debad1d', 'photo-1577998474517-7eeeed4e448a', 'kitty-hightea-lounge']],
    ['bloom-brunch', 'kitty', 'Pushp Vihar Gathering', 'DLF Phase 4', 'Gurugram', 4.8, 72, 22000, 'package', ['photo-1674495982400-f0a484a92174', 'photo-1558301211-0d8c8ddee6ec', 'kitty-hightea-lounge']],
    ['tambola-house', 'kitty', 'Anand Utsav Sabha', 'Raj Nagar', 'Ghaziabad', 4.4, 39, 12000, 'package', ['photo-1530103862676-de8c9debad1d', 'kitty-hightea-lounge', 'photo-1577998474517-7eeeed4e448a']],

    ['pandit-sharma', 'spiritual', 'Vedic Vivah Purohit Services · Pt. Ramesh Sharma', 'Rajouri Garden', 'Delhi', 4.9, 184, 11000, 'per ceremony', ['photo-1774024051976-7b5a15542a05', 'photo-1774024050561-4ee0148c8526', 'photo-1774025108494-3e596e9b9683']],
    ['kundli-kendra', 'spiritual', 'Kundli Milan Kendra', 'Lajpat Nagar', 'Delhi', 4.7, 126, 1100, 'per match', ['photo-1774025108494-3e596e9b9683', 'photo-1774024050561-4ee0148c8526', 'photo-1774024051976-7b5a15542a05']],
    ['jyotish-talk', 'spiritual', 'Jyotish Talk · Vedic Astrology Call', 'Online', 'Delhi', 4.6, 212, 501, '30-min call', ['photo-1774024050561-4ee0148c8526', 'photo-1774025108494-3e596e9b9683', 'photo-1774024051976-7b5a15542a05']],
    ['shubh-muhurat', 'spiritual', 'Shubh Muhurat Consultants', 'Sector 15', 'Noida', 4.6, 74, 2100, 'date report', ['photo-1587271636175-90d58cdad458', 'photo-1774024051976-7b5a15542a05', 'photo-1774024050561-4ee0148c8526']],
    ['havan-seva', 'spiritual', 'Griha Shanti & Havan Seva', 'DLF Phase 1', 'Gurugram', 4.7, 88, 5100, 'per havan', ['photo-1774025108494-3e596e9b9683', 'photo-1774024051976-7b5a15542a05', 'photo-1587271636175-90d58cdad458']],

    ['shaadi-sutra', 'planner', 'Vivah Sutra Planners', 'Greater Kailash', 'Delhi', 4.7, 84, 75000, 'full event', ['photo-1511795409834-ef04bbd61622', 'photo-1768055105012-4c53791b2877', 'photo-1587271636175-90d58cdad458']],
    ['utsav-events', 'planner', 'Utsav Vivah Planners', 'Sector 44', 'Gurugram', 4.5, 63, 50000, 'full event', ['photo-1653821355736-0c2598d0a63e', 'photo-1511795409834-ef04bbd61622', 'photo-1768508950719-4d76978fdf44']],
    ['little-party', 'planner', 'Mangal Utsav Planners', 'Raj Nagar', 'Ghaziabad', 4.4, 41, 20000, 'per event', ['photo-1530103862676-de8c9debad1d', 'photo-1513151233558-d860c5398176', 'photo-1577998474517-7eeeed4e448a']],

    ['kagaz-invites', 'invites', 'Nimantran Patrika Prints', 'Chawri Bazar', 'Delhi', 4.6, 118, 12000, '300 cards', ['photo-1763414902882-4e9d4f8e6275', 'photo-1738898179451-b5fc497f9f8e', 'photo-1516617442634-75371039cb3a']],
    ['digital-nimantran', 'invites', 'Digital Nimantran', 'Sector 63', 'Noida', 4.5, 92, 3000, 'video invite', ['photo-1738898179451-b5fc497f9f8e', 'photo-1763414902882-4e9d4f8e6275', 'photo-1516617442634-75371039cb3a']],
    ['sougaat-hampers', 'invites', 'Shagun Thali & Hampers', 'Khan Market', 'Delhi', 4.7, 76, 25000, '50 hampers', ['photo-1516617442634-75371039cb3a', 'photo-1763414902882-4e9d4f8e6275', 'photo-1558301211-0d8c8ddee6ec']],

    ['vintage-wheels', 'transport', 'Rath & Vintage Cars Delhi', 'Mehrauli', 'Delhi', 4.7, 55, 15000, 'per day', ['photo-1570907870057-e1e338bc0665', 'photo-1777227953254-9f543992f739', 'photo-1507309270028-9121e9937409']],
    ['doli-cars', 'transport', 'Doli & Varmala Cars', 'Udyog Vihar', 'Gurugram', 4.5, 47, 12000, 'per day', ['photo-1777227953254-9f543992f739', 'photo-1507309270028-9121e9937409', 'photo-1570907870057-e1e338bc0665']],
    ['baraati-bus', 'transport', 'Baraat Coach Yatra', 'Sector 15', 'Faridabad', 4.3, 38, 18000, '2 coaches', ['photo-1507309270028-9121e9937409', 'photo-1570907870057-e1e338bc0665', 'photo-1777227953254-9f543992f739']],

    ['shamiana', 'furniture', 'Rajwada Tent & Shamiana', 'Najafgarh', 'Delhi', 4.4, 89, 30000, 'per event', ['photo-1782567531550-22e74704f7e3', 'photo-1759124650320-d629a3d73d9f', 'photo-1768209373252-1819f7cc699a']],
    ['royal-crockery', 'furniture', 'Kansa & Silverware Rentals', 'Sector 37', 'Faridabad', 4.3, 44, 10000, '300 guests', ['photo-1759124650320-d629a3d73d9f', 'photo-1727931301188-55b23fa9672e', 'photo-1524824267900-2fa9cbf7a506']],
    ['powerplus', 'furniture', 'Tejas Power & Lighting', 'Okhla', 'Delhi', 4.5, 36, 8000, 'per event', ['photo-1727931301188-55b23fa9672e', 'photo-1782567531550-22e74704f7e3', 'photo-1768209373252-1819f7cc699a']],

    ['shringaar', 'essentials', 'Shringaar Bridal Couture', 'Karol Bagh', 'Delhi', 4.6, 131, 60000, 'bridal lehenga', ['photo-1600685890506-593fdf55949b', 'photo-1610173827043-9db50e0d8ef9', 'photo-1617627143750-d86bc21e42bb']],
    ['sherwani-house', 'essentials', 'Rajputana Sherwani Kendra', 'Chandni Chowk', 'Delhi', 4.5, 97, 25000, 'groom set', ['photo-1722952934708-749c22eb2e58', 'photo-1744804298431-57953e4eaba0', 'photo-1722952934661-dde241aeb591']],
    ['pooja-seva', 'essentials', 'Pooja Samagri Seva', 'Sector 31', 'Gurugram', 4.7, 64, 5000, 'full kit', ['photo-1774025108494-3e596e9b9683', 'photo-1774024051976-7b5a15542a05', 'photo-1774024050561-4ee0148c8526']],

    ['turf-arena', 'sports', 'Noida Krida Turf', 'Sector 75', 'Noida', 4.5, 72, 6000, '4 hours', ['photo-1774600551165-547a9cc22264', 'photo-1675693303492-9a5bc898bf94', 'photo-1512719994953-eabf50895df7']],
    ['dwarka-ground', 'sports', 'Dwarka Krida Maidan', 'Dwarka', 'Delhi', 4.4, 58, 15000, 'full day', ['photo-1675693303492-9a5bc898bf94', 'photo-1512719994953-eabf50895df7', 'photo-1774600551165-547a9cc22264']],
    ['teamup', 'sports', 'Utsav Khel & Milan', 'Cyber City', 'Gurugram', 4.6, 40, 25000, '50 people', ['photo-1774600551165-547a9cc22264', 'photo-1768508950790-3bbdfe3973c1', 'photo-1512719994953-eabf50895df7']]
  ];

  const INCLUDES = {
    venues: ['Hall / lawn + in-house food', 'Basic stage and seating', 'Power backup and parking', 'Bridal room'],
    decor: ['Entrance and stage decor', 'Fresh floral mandap', 'Lighting and drapes', 'Setup and teardown'],
    photo: ['Candid and traditional photography', 'Edited high-resolution photos', 'Highlight film', 'Online gallery'],
    catering: ['Welcome drinks and starters', 'Main course buffet', 'Desserts counter', 'Service staff'],
    entertainment: ['Sound system and console', 'Dance floor lights', 'Performer for the event', 'Setup crew'],
    beauty: ['Trial session', 'HD / airbrush look', 'Hair styling and draping', 'Touch-up kit'],
    planner: ['Partner coordination', 'Event-day run sheet', 'On-site coordinators', 'Guest assistance'],
    invites: ['Design with 2 revisions', 'Printing / digital delivery', 'Name personalisation', 'Packaging'],
    transport: ['Decorated vehicle', 'Chauffeur', 'Fuel included', 'Fixed hours'],
    furniture: ['Delivery and pickup', 'Setup crew', 'Cleaning', 'Damage cover'],
    essentials: ['Fitting session', 'Alterations', 'Accessories', 'Delivery'],
    sports: ['Ground booking', 'Floodlights', 'Equipment', 'Refreshments area'],
    mehendi: ['Full bridal & portrait henna', 'Natural Rajasthani organic cones', 'Guest & family henna team', 'After-care lemon-sugar sealing'],
    haldi: ['Haldi stage & yellow drapes', 'Fresh marigold & floral jewelry', 'Urlis, matkis & ubtan setup', 'Setup, teardown & photo corner'], kitty: ['Private sangeet lounge for 3 hours', 'Festive snacks and beverages', 'Traditional dholak & group games', 'Floral theme decor'],
    spiritual: ['Experienced Vedic pandit', 'Rituals as per your family tradition', 'Samagri checklist', 'Muhurat guidance']
  };

  const REVIEWERS = [
    ['Ananya Kulkarni', 'Everything was as discussed for our pheras and varmala. The team was punctual and courteous.'],
    ['Rohit & Megha Sharma', 'Clear quote with no hidden charges. We would happily book again for our next family Vivah ceremony.'],
    ['Saurabh Gupta', 'Excellent value and seamless WhatsApp coordination throughout our Haldi and Sangeet functions.'],
    ['Priyanka Mishra', 'Our relatives loved the mandap and hospitality arrangements. Truly stress-free planning.']
  ];

  // Per-plate pricing (illustrative): venues quote hall + in-house food; caterers quote food only. ₹ per guest.
  const PLATE = {
    'royal-banquet': { veg: 1100, nonveg: 1350, cap: [150, 500], kind: 'Banquet hall' },
    'grand-lawns': { veg: 1500, nonveg: 1800, cap: [300, 1200], kind: 'Wedding lawn' },
    'shubh-vivah': { veg: 1300, nonveg: 1600, cap: [200, 800], kind: 'Farmhouse' },
    'neelkamal': { veg: 950, nonveg: 1200, cap: [150, 600], kind: 'Convention hall' },
    'aangan-rooftop': { veg: 1600, nonveg: 1900, cap: [50, 150], kind: 'Rooftop' },
    'swaad-caterers': { veg: 700, nonveg: 900 },
    'annapurna': { veg: 550, nonveg: 750 },
    'live-counter': { veg: 850, nonveg: 1050 }
  };
  const VEG_ONLY = ['mithaas'];
  const r50 = n => Math.round(n / 50) * 50;

  // Illustrative launch offers: % off every package of that partner.
  const OFFERS = { 'royal-banquet': 10, 'grand-lawns': 15, 'phoolwari': 15, 'wedding-stories': 20, 'swaad-caterers': 12, 'sufi-nights': 10, 'glam-neha': 10, 'kagaz-invites': 20, 'vintage-wheels': 15, 'shamiana': 10 };

  // See My Event, Act 1: where things sit in each venue photo (percent of photo width and height).
  // celebrationPhoto: Photorealistic Stage 3 visual showing the venue decorated with guests celebrating, dining and socializing.
  // scenes: Photorealistic 3-scene triplets (Arrival, Dining, Celebration) anchored to the actual venue architecture and guest density.
  // rawGallery & decorGallery: Curated architectural photo sets of actual venue areas before and after decoration.
  const VENUE_ANCHORS = {
    'royal-banquet': {
      id: 'royal-banquet', kind: 'Banquet hall', stageX: 50, stageY: 38,
      tableZone: { x: 12, y: 58, w: 76, h: 30 },
      rooms: [{ name: 'Bridal room', x: 12, y: 30 }, { name: 'Groom room', x: 88, y: 30 }],
      photo: 'photo-1768851142332-75f3d1b47452',
      celebrationPhoto: 'photo-1519689950823-0a2251441815',
      rawGallery: [
        { photo: 'photo-1768851142332-75f3d1b47452', caption: 'Main Marriage Hall', note: 'Central hall with chandeliers & polished granite flooring before decoration.' },
        { photo: 'photo-1526568929-7cdd510e77fd', caption: 'Undecorated Stage & Mandap Platform', note: 'Elevated ceremonial stage ready for custom mandap fabrication.' },
        { photo: 'photo-1542665952-14513db15293', caption: 'Dedicated Dining & Food Area', note: 'Spacious indoor dining section ready for buffet islands and tables.' }
      ],
      decorGallery: [
        { photo: 'photo-1519741497674-611481863552', caption: 'Transformed Entrance Foyer', note: 'Grand floral archway and velvet draping at the main doorway.' },
        { photo: 'photo-1587271636175-90d58cdad458', caption: 'Decorated Mandap & Stage', note: 'Floral mandap with brass pillars, lighting and peach-gold accents.' },
        { photo: 'photo-1511795409834-ef04bbd61622', caption: 'Dressed Dining Tables & Setup', note: 'Banquet round tables with linen, floral centerpieces & cutlery.' }
      ],
      scenes: {
        arrival: { photo: 'photo-1519741497674-611481863552', caption: 'Guests arriving at Rajwada Palace reception lobby with welcome drinks and floral entrance' },
        dining: { photo: 'photo-1511795409834-ef04bbd61622', caption: 'Guests dining at dressed round banquet tables with royal silver service catering' },
        celebration: { photo: 'photo-1519689950823-0a2251441815', caption: 'Hindu wedding celebration in full swing under chandelier lighting with couple on mandap stage' }
      }
    },
    'grand-lawns': {
      id: 'grand-lawns', kind: 'Open lawn', stageX: 50, stageY: 42,
      tableZone: { x: 8, y: 62, w: 84, h: 28 },
      rooms: [{ name: 'Bridal suite', x: 14, y: 36 }, { name: 'Family rooms', x: 86, y: 36 }],
      photo: 'photo-1783314867628-220ab03cac99',
      celebrationPhoto: 'photo-1469371670807-013ccf25f16a',
      rawGallery: [
        { photo: 'photo-1783314867628-220ab03cac99', caption: 'Expansive Wedding Lawn', note: 'Manicured green lawn with perimeter trees before setup.' },
        { photo: 'photo-1523438885200-e635ba2c371e', caption: 'Open Stage Platform', note: 'Dedicated wide stage base for wedding celebrations.' },
        { photo: 'photo-1768209373252-1819f7cc699a', caption: 'Dining & Catering Enclosure', note: 'Paved side area dedicated to live catering stalls.' }
      ],
      decorGallery: [
        { photo: 'photo-1529636798458-92182e662485', caption: 'Illuminated Entry Archway', note: 'Fairy light tunnel and floral entryway.' },
        { photo: 'photo-1469371670807-013ccf25f16a', caption: 'Canopy Stage Setup', note: 'Floral mandap under a grand star-lit fairy canopy.' },
        { photo: 'photo-1759124650320-d629a3d73d9f', caption: 'Dressed Lawn Dining Tables', note: 'Round banquet tables with umbrellas and festive runners.' }
      ],
      scenes: {
        arrival: { photo: 'photo-1529636798458-92182e662485', caption: 'Illuminated walkway and floral archway welcoming guests onto The Grand Lawns' },
        dining: { photo: 'photo-1759124650320-d629a3d73d9f', caption: 'Open-air lawn dining setup with live barbecue buffet and seated family tables' },
        celebration: { photo: 'photo-1469371670807-013ccf25f16a', caption: 'Grand outdoor celebration under fairy-light canopy with fireworks and music' }
      }
    },
    'shubh-vivah': {
      id: 'shubh-vivah', kind: 'Farmhouse lawn', stageX: 52, stageY: 40,
      tableZone: { x: 10, y: 60, w: 80, h: 30 },
      rooms: [{ name: 'Bridal room', x: 15, y: 32 }, { name: 'Guest rooms', x: 85, y: 34 }],
      photo: 'photo-1675247488725-22d1b78e75db',
      celebrationPhoto: 'photo-1511795409834-ef04bbd61622',
      rawGallery: [
        { photo: 'photo-1675247488725-22d1b78e75db', caption: 'Farmhouse Courtyard', note: 'Open brick and grass courtyard before decoration.' },
        { photo: 'photo-1757589227072-0dd17af42433', caption: 'Central Mandap Ground', note: 'Traditional circular platform for pheras.' },
        { photo: 'photo-1524824267900-2fa9cbf7a506', caption: 'Rustic Dining Veranda', note: 'Covered veranda area for buffet setup.' }
      ],
      decorGallery: [
        { photo: 'photo-1782567531550-22e74704f7e3', caption: 'Marigold Welcome Gate', note: 'Vibrant marigold and jasmine entrance decor.' },
        { photo: 'photo-1511795409834-ef04bbd61622', caption: 'Traditional Mandap Setup', note: 'Draped floral mandap with havan kund seating.' },
        { photo: 'photo-1530103862676-de8c9debad1d', caption: 'Village-Themed Dining Setup', note: 'Festive dining tables with colorful earthen centerpieces.' }
      ],
      scenes: {
        arrival: { photo: 'photo-1782567531550-22e74704f7e3', caption: 'Traditional dhol welcome and rose petal shower at Shubh Vivah Farmhouse gate' },
        dining: { photo: 'photo-1530103862676-de8c9debad1d', caption: 'Farmhouse lawn buffet counter with chaat stalls and village-theme dining tables' },
        celebration: { photo: 'photo-1511795409834-ef04bbd61622', caption: 'Vibrant farmhouse celebration with joyous dancing around the illuminated mandap' }
      }
    },
    'neelkamal': {
      id: 'neelkamal', kind: 'Convention hall', stageX: 50, stageY: 36,
      tableZone: { x: 14, y: 56, w: 72, h: 32 },
      rooms: [{ name: 'Green room', x: 14, y: 28 }, { name: 'Bridal room', x: 86, y: 28 }],
      photo: 'photo-1542665952-14513db15293',
      celebrationPhoto: 'photo-1527529482837-4698179dc6ce',
      rawGallery: [
        { photo: 'photo-1542665952-14513db15293', caption: 'Pillarless Convention Hall', note: 'Vast pillarless hall with high acoustic ceilings before decor.' },
        { photo: 'photo-1768851142332-75f3d1b47452', caption: 'Grand Main Stage', note: 'Full-width platform with backstage entry doors.' },
        { photo: 'photo-1779301674216-506de8607c87', caption: 'Adjoining Dining Pavilion', note: 'Adjoining air-conditioned food court and dining room.' }
      ],
      decorGallery: [
        { photo: 'photo-1526568929-7cdd510e77fd', caption: 'Contemporary Foyer Setup', note: 'Digital registration and floral archway in foyer.' },
        { photo: 'photo-1527529482837-4698179dc6ce', caption: 'Royal Stage Transformation', note: 'LED video backdrop with fresh floral canopy.' },
        { photo: 'photo-1769812343353-ae6ca1250bc2', caption: 'Dressed Dining Pavilion', note: 'Formal banquet dining layout with silver chafing counters.' }
      ],
      scenes: {
        arrival: { photo: 'photo-1526568929-7cdd510e77fd', caption: 'Grand foyer entrance at Neelkamal Convention with digital escort displays and host desk' },
        dining: { photo: 'photo-1769812343353-ae6ca1250bc2', caption: 'High-capacity banquet dining hall with twin central buffet islands and seating' },
        celebration: { photo: 'photo-1527529482837-4698179dc6ce', caption: 'Convention stage celebration with LED video walls, floral backdrop, and guests gathering' }
      }
    },
    'aangan-rooftop': {
      id: 'aangan-rooftop', kind: 'Rooftop terrace', stageX: 48, stageY: 40,
      tableZone: { x: 16, y: 60, w: 68, h: 28 },
      rooms: [{ name: 'Lounge', x: 84, y: 34 }],
      photo: 'photo-1779301674216-506de8607c87',
      celebrationPhoto: 'photo-1768508950719-4d76978fdf44',
      rawGallery: [
        { photo: 'photo-1779301674216-506de8607c87', caption: 'Skyline Terrace Deck', note: 'Polished open terrace with panoramic city views.' },
        { photo: 'photo-1653821355736-0c2598d0a63e', caption: 'Terrace Center Stage Area', note: 'Open focal point for intimate ceremony stage.' },
        { photo: 'photo-1574482211311-45a2169db57c', caption: 'Terrace Bar & Dining Zone', note: 'Perimeter section ready for cocktail and buffet setup.' }
      ],
      decorGallery: [
        { photo: 'photo-1727931301188-55b23fa9672e', caption: 'Boutique Terrace Entry', note: 'Fairy lights and floral pedestals welcoming guests.' },
        { photo: 'photo-1768508950719-4d76978fdf44', caption: 'Boho Sunset Mandap', note: 'Pampas grass, warm string lights and pastel mandap.' },
        { photo: 'photo-1769812343353-ae6ca1250bc2', caption: 'Ambient Skyline Dining', note: 'Warm Edison bulb dining tables overlooking the city.' }
      ],
      scenes: {
        arrival: { photo: 'photo-1727931301188-55b23fa9672e', caption: 'Elevator foyer reception stepping out onto panoramic Saket skyline terrace' },
        dining: { photo: 'photo-1769812343353-ae6ca1250bc2', caption: 'Boutique terrace dining with cocktail tables, ambient string lights, and skyline views' },
        celebration: { photo: 'photo-1768508950719-4d76978fdf44', caption: 'Intimate sunset celebration with fairy lights, acoustic music, and golden hour vibes' }
      }
    }
  };

  const PARTNERS = RAW.map(r => {
    const [id, cat, name, area, locality, rating, reviews, base, unit, photos, busy] = r;
    return {
      id, cat, name, area, locality, rating, reviews, base, unit, photos, busy: !!busy,
      verified: true,
      offer: OFFERS[id] || 0,
      perPlate: !!PLATE[id], cap: PLATE[id] ? PLATE[id].cap : null, kind: PLATE[id] ? PLATE[id].kind : '',
      vegOnly: VEG_ONLY.includes(id),
      responseHrs: 2 + (reviews % 5),
      confirmedAgo: 1 + (reviews % 9),
      packages: PLATE[id] ? [
        { id: 'silver', name: 'Silver', veg: PLATE[id].veg, nonveg: PLATE[id].nonveg, price: PLATE[id].veg, includes: INCLUDES[cat].slice(0, 2) },
        { id: 'gold', name: 'Gold', veg: r50(PLATE[id].veg * 1.25), nonveg: r50(PLATE[id].nonveg * 1.25), price: r50(PLATE[id].veg * 1.25), includes: INCLUDES[cat].slice(0, 3) },
        { id: 'platinum', name: 'Platinum', veg: r50(PLATE[id].veg * 1.6), nonveg: r50(PLATE[id].nonveg * 1.6), price: r50(PLATE[id].veg * 1.6), includes: INCLUDES[cat] }
      ] : [
        { id: 'silver', name: 'Silver', price: base, includes: INCLUDES[cat].slice(0, 2) },
        { id: 'gold', name: 'Gold', price: Math.round(base * 1.4 / 500) * 500, includes: INCLUDES[cat].slice(0, 3) },
        { id: 'platinum', name: 'Platinum', price: Math.round(base * 1.9 / 500) * 500, includes: INCLUDES[cat] }
      ],
      reviewList: [0, 1, 2].map(i => {
        const rv = REVIEWERS[(reviews + i) % REVIEWERS.length];
        return { name: rv[0], text: rv[1], stars: i === 2 ? 4 : 5, verified: true };
      })
    };
  });

  // Illustrative artists and portfolios for the partner popup (demo data; names and work are made up).
  const ROLES = {
    venues: ['Event Manager', 'Banquet Chef', 'Décor Coordinator'], decor: ['Lead Designer', 'Floral Artist', 'Lighting Designer'],
    photo: ['Lead Photographer', 'Cinematographer', 'Drone Pilot'], catering: ['Head Chef', 'Live Counter Chef', 'Pastry Chef'],
    entertainment: ['Lead DJ / Singer', 'Sound Engineer', 'Host & Anchor'], beauty: ['Bridal Makeup Artist', 'Hair Stylist', 'Mehendi Artist'],
    spiritual: ['Pandit Ji', 'Assistant Pandit', 'Astrologer'], planner: ['Lead Planner', 'Logistics Lead', 'Guest Coordinator'],
    invites: ['Card Designer', 'Calligrapher', 'Gifting Curator'], transport: ['Chauffeur', 'Fleet Manager', 'Vehicle Decorator'],
    furniture: ['Setup Lead', 'Tent Specialist', 'Decor Stylist'], essentials: ['Stylist', 'Tailor', 'Jewellery Expert'],
    sports: ['Ground Manager', 'Coach', 'Event Host'], mehendi: ['Lead Henna Artist', 'Guest Mehendi Specialist', 'Cones & After-care Lead'], haldi: ['Haldi Decor Lead', 'Floral Jewelry Stylist', 'Props Coordinator'], kitty: ['Party Host', 'Theme Designer', 'Games Coordinator']
  };
  const NAMES = ['Aarav Sharma', 'Isha Kapoor', 'Rohan Bhatia', 'Meera Nair', 'Pranav Joshi', 'Simran Kaur', 'Vikram Chauhan', 'Ananya Iyer', 'Dev Arora', 'Tara Sethi', 'Nikhil Mishra', 'Pooja Verma', 'Arjun Khanna', 'Riya Bansal', 'Raghavendra Kulkarni', 'Neha Saxena', 'Karan Oberoi', 'Aditi Deshmukh', 'Harsh Vardhan', 'Mitali Das'];
  const PANDITS = ['Pt. Ramesh Sharma', 'Pt. Dinesh Tiwari', 'Acharya Sunita Joshi', 'Pt. Mohan Dubey'];
  const WORK = ['Vivah & Pheras · New Delhi', 'Tilak & Roka · Gurugram', 'Sangeet Sandhya · Noida', 'Reception · New Delhi', 'Mehendi Utsav · Ghaziabad', 'Haldi Ceremony · Faridabad'];
  // Verified photo sets (raw / after decoration / with guests) for space and decor partners. Stock photos, illustrative.
  const SET_CATS = ['venues', 'decor', 'haldi', 'kitty'];
  const SET_RAW = ['photo-1768209373252-1819f7cc699a', 'photo-1727931301188-55b23fa9672e', 'photo-1779301674216-506de8607c87', 'photo-1783314867628-220ab03cac99'];
  const SET_DECOR = ['photo-1469371670807-013ccf25f16a', 'photo-1523438885200-e635ba2c371e', 'photo-1529636798458-92182e662485', 'photo-1757589227072-0dd17af42433', 'photo-1524824267900-2fa9cbf7a506', 'photo-1769812343353-ae6ca1250bc2', 'photo-1759124650320-d629a3d73d9f'];
  const SET_PEOPLE = ['photo-1587271636175-90d58cdad458', 'photo-1527529482837-4698179dc6ce', 'photo-1768508950719-4d76978fdf44', 'photo-1768508950790-3bbdfe3973c1', 'photo-1744804298431-57953e4eaba0', 'photo-1758810409996-583f3bad7d51'];
  // Photo library: every image is tagged by what it really shows, so a heading and its photo always agree.
  const LIB = {
    havan: ['photo-1774024051727-499f15bff4c9', 'photo-1774024051976-7b5a15542a05', 'photo-1774025108494-3e596e9b9683'], hall: ['photo-1675247488725-22d1b78e75db', 'photo-1768851142332-75f3d1b47452', 'photo-1783314867628-220ab03cac99', 'photo-1653821355736-0c2598d0a63e'],
    ceremony: ['photo-1587271636175-90d58cdad458', 'photo-1774024051727-499f15bff4c9', 'photo-1774024051976-7b5a15542a05', 'photo-1774024050561-4ee0148c8526', 'photo-1774025108494-3e596e9b9683'], mandap: ['photo-1587271636175-90d58cdad458', 'photo-1587271407850-8d438ca9fdf2', 'photo-1523438885200-e635ba2c371e', 'hero-mandap'], couple: ['photo-1591969851586-adbbd4accf81', 'photo-1630526720753-aa4e71acf67d', 'photo-1757647630063-dd5cd82271f3', 'photo-1629756048377-09540f52caa1', 'photo-1722952934661-dde241aeb591', 'photo-1722952934708-749c22eb2e58'], portrait: ['photo-1722952934661-dde241aeb591', 'photo-1722952934708-749c22eb2e58', 'photo-1630526720753-aa4e71acf67d'], bride: ['photo-1600685890506-593fdf55949b', 'photo-1610173827043-9db50e0d8ef9', 'photo-1617627143750-d86bc21e42bb'], makeup: ['photo-1600685890506-593fdf55949b', 'photo-1610173827043-9db50e0d8ef9', 'photo-1617627143750-d86bc21e42bb'],
    mehendi: ['photo-1621801306185-8c0ccf9c8eb8', 'photo-1676134014048-bcc764ea015d', 'photo-1770346279037-89853a3e8c60', 'photo-1770823218239-996df9afcff0'], haldi: ['haldi-celebration', 'haldi-marigold-urli', 'photo-1681717075175-19feb7a6f664', 'photo-1681717166573-f71589207785'], sangeet: ['photo-1758810409996-583f3bad7d51', 'photo-1653821355736-0c2598d0a63e'], reception: ['photo-1527529482837-4698179dc6ce', 'photo-1768508950719-4d76978fdf44', 'photo-1768508950790-3bbdfe3973c1', 'photo-1675247488725-22d1b78e75db', 'photo-1768851142332-75f3d1b47452', 'photo-1783314867628-220ab03cac99'],
    venueIn: ['photo-1524824267900-2fa9cbf7a506', 'photo-1526568929-7cdd510e77fd', 'photo-1542665952-14513db15293', 'photo-1768851142332-75f3d1b47452', 'photo-1779301674216-506de8607c87', 'photo-1783314867628-220ab03cac99', 'photo-1587271407850-8d438ca9fdf2', 'photo-1675247488725-22d1b78e75db'], lawn: ['photo-1768209373252-1819f7cc699a', 'photo-1574482211311-45a2169db57c', 'photo-1469371670807-013ccf25f16a', 'photo-1782567531550-22e74704f7e3', 'photo-1523438885200-e635ba2c371e'], floral: ['photo-1529636798458-92182e662485', 'photo-1757589227072-0dd17af42433', 'photo-1523438885200-e635ba2c371e', 'photo-1469371670807-013ccf25f16a'], aisle: ['photo-1469371670807-013ccf25f16a', 'photo-1757589227072-0dd17af42433'], table: ['photo-1511795409834-ef04bbd61622', 'photo-1759124650320-d629a3d73d9f', 'photo-1769812343353-ae6ca1250bc2'], stage: ['photo-1653821355736-0c2598d0a63e', 'photo-1675247488725-22d1b78e75db', 'photo-1744804298431-57953e4eaba0'],
    food: ['photo-1742281257687-092746ad6021', 'photo-1742281257707-0c7f7e5ca9c6', 'photo-1742281258189-3b933879867a'], buffet: ['photo-1779301674216-506de8607c87'], cake: ['photo-1558301211-0d8c8ddee6ec', 'photo-1577998474517-7eeeed4e448a'], dj: ['photo-1470225620780-dba8ba36b745', 'photo-1544785349-c4a5301826fd', 'photo-1571266028243-d220c6a7edbf', 'photo-1541126274323-dbac58d14741'], concert: ['photo-1533174072545-7a4b6ad7a6c3', 'photo-1758810409996-583f3bad7d51'], car: ['photo-1570907870057-e1e338bc0665', 'photo-1777227953254-9f543992f739', 'photo-1507309270028-9121e9937409'], invites: ['photo-1738898179451-b5fc497f9f8e', 'photo-1763414902882-4e9d4f8e6275'], notes: ['photo-1768055105012-4c53791b2877'],
    balloons: ['photo-1530103862676-de8c9debad1d', 'photo-1513151233558-d860c5398176', 'photo-1558301211-0d8c8ddee6ec'], party: ['photo-1768508950790-3bbdfe3973c1', 'photo-1527529482837-4698179dc6ce', 'photo-1758810409996-583f3bad7d51'], shoot: ['photo-1611550287705-7ff8b459c8eb', 'photo-1629756048377-09540f52caa1', 'photo-1519689950823-0a2251441815'], lounge: ['photo-1727931301188-55b23fa9672e'], sports: ['photo-1512719994953-eabf50895df7', 'photo-1675693303492-9a5bc898bf94', 'photo-1774600551165-547a9cc22264'], night: ['photo-1574482211311-45a2169db57c', 'photo-1527529482837-4698179dc6ce']
  };
  const WORKS = {
    photo: [['Wedding coverage', 'ceremony'], ['Pre-wedding shoot', 'couple'], ['Bridal portraits', 'bride'], ['Mehendi shoot', 'mehendi'], ['Haldi shoot', 'haldi'], ['Couple portraits', 'portrait'], ['Reception highlights', 'reception'], ['Behind the lens', 'shoot']],
    venues: [['Grand ballroom', 'venueIn'], ['Wedding lawn', 'lawn'], ['Reception hall', 'hall'], ['Mandap setup', 'mandap'], ['Dining hall', 'venueIn'], ['Evening function', 'night']],
    decor: [['Floral mandap', 'mandap'], ['Aisle decor', 'aisle'], ['Table styling', 'table'], ['Sangeet stage', 'stage'], ['Floral arch', 'floral'], ['Lawn setup', 'lawn']],
    catering: [['Thali and main course', 'food'], ['Wedding buffet', 'buffet'], ['Dinner tables', 'table'], ['Dessert and cake', 'cake'], ['Live counters', 'buffet']],
    entertainment: [['DJ night', 'dj'], ['Sangeet dance floor', 'sangeet'], ['Live concert feel', 'concert'], ['Reception party', 'party']],
    beauty: [['Bridal makeup', 'makeup'], ['Bridal look', 'bride'], ['Mehendi for the bride', 'mehendi'], ['Hair and styling', 'bride'], ['Engagement look', 'portrait']],
    spiritual: [['Vivah ceremony', 'ceremony'], ['Havan and pooja', 'havan'], ['Mandap rituals', 'mandap'], ['Wedding rituals', 'ceremony']],
    planner: [['Full wedding planning', 'mandap'], ['Run-of-show', 'notes'], ['Guest welcome', 'reception'], ['Event setup', 'floral']],
    invites: [['Wedding invitations', 'invites'], ['Hand-written details', 'notes'], ['Save-the-date cards', 'invites']],
    transport: [['Vintage bridal car', 'car'], ['Baraat car', 'car'], ['Decorated convertible', 'car']],
    furniture: [['Lawn seating', 'lawn'], ['Lounge setup', 'lounge'], ['Mandap and stage', 'mandap']],
    essentials: [['Bridal styling', 'bride'], ['Groom sherwani and turban', 'portrait'], ['Bangles and jewellery', 'mehendi']],
    sports: [['Cricket ground', 'sports'], ['Family match', 'sports'], ['Vivah cricket day', 'sports']],
    mehendi: [['Bridal henna', 'mehendi'], ['Mehendi sangeet', 'mehendi'], ['Intricate motif design', 'mehendi'], ['Family mehendi', 'mehendi']],
    haldi: [['Haldi ceremony', 'haldi'], ['Haldi floral decor', 'haldi'], ['Marigold backdrop', 'haldi'], ['Haldi ubtan setup', 'haldi']],
    kitty: [['Ladies sangeet', 'party'], ['Dholak lounge', 'party'], ['Prasad & celebration', 'cake']]
  };
  // Past-work titles and the photo kind that really shows them.
  const TITLE_KEY = { 'Wedding coverage': 'ceremony', 'Pre-wedding shoot': 'couple', 'Reception highlights': 'reception', 'Wedding · full property': 'venueIn', 'Tilak & Roka dinner': 'hall', 'Family ceremony': 'venueIn', 'Floral mandap': 'mandap', 'Sangeet stage': 'stage', 'Entrance and aisle': 'aisle', 'Wedding buffet': 'buffet', 'Tilak feast': 'food', 'Sangeet dinner': 'table', 'Sangeet night': 'sangeet', 'Reception': 'party', 'Sangeet & Bhajan evening': 'party', 'Bridal makeup': 'makeup', 'Mehendi for bride and family': 'mehendi', 'Tilak look': 'portrait', 'Vivah ceremony': 'ceremony', 'Griha pravesh pooja': 'havan', 'Kundli matching': 'notes', 'Haldi ceremony': 'haldi', 'Mehendi evening': 'mehendi', 'Haldi + mehendi combo': 'haldi', 'Bridal portrait henna': 'mehendi', 'Mehendi sangeet': 'mehendi', 'Family mehendi lounge': 'mehendi', 'Genda phool courtyard': 'haldi', 'Morning ubtan setup': 'haldi', 'Ladies Sangeet Sandhya': 'sangeet', 'Sakhi Milan gathering': 'party', 'Shagun & Mehendi Utsav': 'cake',
    'Destination wedding planning': 'mandap', 'Sangeet and reception': 'stage', 'Tilak & Roka ceremony': 'reception', 'Wedding invitation suite': 'invites', 'Save-the-date cards': 'invites', 'Hand-written details': 'notes', 'Bridal car': 'car', 'Baraat car': 'car', 'Guest shuttles': 'car', 'Wedding lawn seating': 'lawn', 'Lounge setup': 'lounge', 'Mandap and stage': 'mandap', 'Bridal outfit styling': 'bride', 'Groom sherwani': 'portrait', 'Bangles and jewellery': 'mehendi', 'Family cricket match': 'sports', 'Groom vs Bride XI': 'sports', 'Utsav sports day': 'sports' };
  const hashOf = str => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  PARTNERS.forEach(p => {
    const h = hashOf(p.id), cat = CATEGORIES.find(c => c.id === p.cat), roles = ROLES[p.cat] || ['Lead', 'Associate', 'Coordinator'];
    const pool = [...new Set([...p.photos, cat.img, cat.tile].filter(Boolean))];
    p.artists = [0, 1, 2].map(i => {
      const tpl = WORKS[p.cat] || WORKS.venues, PLACES = ['New Delhi', 'Gurugram', 'Noida', 'Ghaziabad', 'Faridabad'];
      const works = Array.from({ length: Math.min(6, tpl.length) }, (_, j) => { const [title, key] = tpl[(h + i * 2 + j) % tpl.length]; const arr = LIB[key]; return { img: arr[(h + i + j) % arr.length], caption: `${title} · ${PLACES[(h + i + j) % PLACES.length]}` }; });
      const name = p.cat === 'spiritual' ? PANDITS[(h + i) % PANDITS.length] : NAMES[(h + i * 7) % NAMES.length];
      return { name, role: roles[i], years: 4 + ((h >> i) % 11), rating: Math.min(4.9, 4.5 + ((h >> (i + 2)) % 5) / 10).toFixed(1), photo: works[0].img, works };
    });
  });

  // Tiers, menus, rooms and work history (illustrative demo data).
  const TIERS = ['Silver', 'Gold', 'Platinum'];
  const MENU = {
    silver: { 'Welcome drinks': ['Jaljeera', 'Lemon mint cooler'], Starters: ['Paneer tikka', 'Veg spring rolls', 'Hara bhara kebab'], 'Main course': ['Dal makhani', 'Shahi paneer', 'Seasonal vegetable', 'Jeera rice'], Breads: ['Butter naan', 'Tawa roti'], Desserts: ['Gulab jamun', 'Vanilla ice cream'] },
    gold: { 'Welcome drinks': ['Jaljeera', 'Lemon mint cooler', 'Fresh fruit punch'], Starters: ['Paneer tikka', 'Veg seekh kebab', 'Crispy corn', 'Dahi ke kebab', 'Veg spring rolls'], 'Main course': ['Dal makhani', 'Shahi paneer', 'Kadhai paneer', 'Malai kofta', 'Veg biryani', 'Jeera rice'], Breads: ['Butter naan', 'Lachha paratha', 'Tawa roti', 'Stuffed kulcha'], Desserts: ['Gulab jamun', 'Rasmalai', 'Jalebi with rabri', 'Ice cream'], 'Live counters': ['Chaat counter', 'Pasta counter'] },
    platinum: { 'Welcome drinks': ['Virgin mojito', 'Blue lagoon', 'Fresh fruit punch', 'Masala chaas'], Starters: ['Paneer tikka', 'Veg galouti kebab', 'Crispy corn', 'Dahi ke kebab', 'Mushroom duplex', 'Veg spring rolls', 'Cheese balls'], 'Main course': ['Dal bukhara', 'Paneer lababdar', 'Kadhai paneer', 'Malai kofta', 'Exotic vegetables', 'Hyderabadi veg biryani', 'Peas pulao', 'Jeera rice'], Breads: ['Butter naan', 'Lachha paratha', 'Tawa roti', 'Stuffed kulcha', 'Missi roti', 'Garlic naan'], Desserts: ['Gulab jamun', 'Rasmalai', 'Live jalebi with rabri', 'Kulfi falooda', 'Moong dal halwa', 'Ice cream'], 'Live counters': ['Chaat counter', 'Dosa station', 'Pasta station', 'Live tandoor', 'Chinese station', 'Dessert bar'] }
  };
  const MENU_NV = { silver: { Starters: ['Chicken tikka'], 'Main course': ['Butter chicken'] }, gold: { Starters: ['Chicken tikka', 'Fish amritsari'], 'Main course': ['Butter chicken', 'Mutton rogan josh', 'Chicken biryani'] }, platinum: { Starters: ['Chicken tikka', 'Fish amritsari', 'Tandoori prawns', 'Lamb chops'], 'Main course': ['Butter chicken', 'Mutton rogan josh', 'Chicken biryani', 'Mutton biryani', 'Fish curry'] } };
  const SWEET_MENU = {
    silver: { 'Mithai boxes': ['Kaju katli', 'Motichoor ladoo', 'Rasgulla', 'Besan barfi'], Cakes: ['1 kg designer cake'] },
    gold: { 'Mithai boxes': ['Kaju katli', 'Motichoor ladoo', 'Rasgulla', 'Besan barfi', 'Soan papdi', 'Pista roll'], Cakes: ['2 kg designer cake', 'Cupcake box'], 'Chaat & namkeen': ['Dahi bhalla', 'Papdi chaat'] },
    platinum: { 'Mithai boxes': ['Kaju katli', 'Motichoor ladoo', 'Rasgulla', 'Besan barfi', 'Soan papdi', 'Pista roll', 'Anjeer barfi', 'Sandesh'], Cakes: ['3 kg tiered cake', 'Cupcake box', 'Cake pops'], 'Live counters': ['Live jalebi', 'Rabri falooda', 'Hot chocolate fondue'] }
  };
  const ROOMS = {
    'royal-banquet': { total: 36, comp: 4, types: [['Deluxe AC', 24, 4500, 2], ['Family suite', 8, 8500, 4], ['Bridal suite', 4, 12000, 2]] },
    'grand-lawns': { total: 20, comp: 2, types: [['Deluxe AC', 14, 5000, 2], ['Garden cottage', 6, 9000, 4]] },
    'shubh-vivah': { total: 12, comp: 2, types: [['Farm cottage', 12, 6500, 3]] },
    'neelkamal': { total: 30, comp: 3, types: [['Standard AC', 20, 3500, 2], ['Deluxe AC', 10, 5000, 2]] }
  };
  const HIST = {
    photo: [['Wedding coverage', '2 photographers, 1 cinematographer · 1,100 photos · delivered in 21 days'], ['Pre-wedding shoot', 'Half-day outdoor shoot · 150 edited photos · teaser film'], ['Reception highlights', 'Cinematic highlight film (4 min) · same-day sneak peek']],
    venues: [['Wedding · full property', '3 functions in 2 days · mandap, stage, dining hall and rooms'], ['Tilak & Roka dinner', 'Evening ceremony · themed seating · live counters'], ['Family ceremony', 'Banquet hall and lawn · dhol welcome · valet parking']],
    decor: [['Floral mandap', 'Rose and marigold mandap · pastel drapes · 200 guests'], ['Sangeet stage', 'LED backdrop · fairy-light canopy · dance floor'], ['Entrance and aisle', 'Floral gate · lantern aisle · welcome counter']],
    catering: [['Wedding buffet', '6 live counters · veg and non-veg · 450 guests'], ['Tilak feast', 'Premium veg menu · 150 guests · chaat and dosa counters'], ['Sangeet dinner', 'Festive menu · thandai bar · dessert station']],
    entertainment: [['Sangeet night', '4-hour set · live dhol · dance floor lights'], ['Reception', 'Classic Vivah & retro mix · sound for 400 guests'], ['Sangeet & Bhajan evening', 'Devotional & folk ensemble · MC hosting']],
    beauty: [['Bridal makeup', 'HD airbrush look · hair styling · trial included'], ['Mehendi for bride and family', 'Intricate bridal design · 12 family members'], ['Tilak look', 'Soft festive glam · hair styling · saree draping']],
    spiritual: [['Vivah ceremony', 'Full Vedic rituals as per family tradition · muhurat guidance'], ['Griha pravesh pooja', 'Havan, kalash sthapana, samagri list shared'], ['Kundli matching', 'Detailed guna milan report · call with both families']],
    mehendi: [['Bridal portrait henna', 'Intricate Rajasthani & dulha-dulhan motifs · 6 hours'], ['Mehendi sangeet', '4 artists · 35 guests · organic chemical-free cones'], ['Family mehendi lounge', 'Custom floral & mandala wrist cuffs for 15 relatives']],
    haldi: [['Haldi ceremony', 'Marigold canopy · floral jewelry · photo corner · 80 guests'], ['Genda phool courtyard', 'Fresh marigold backdrops · brass urlis & chowkis'], ['Morning ubtan setup', 'Seating platters, flower showers & full teardown']],
    planner: [['Destination wedding planning', 'Venue, partners and guest logistics · 3 days'], ['Sangeet and reception', 'Run-of-show and ceremony coordination'], ['Tilak & Roka ceremony', 'Full planning · 120 guests']],
    invites: [['Wedding invitation suite', 'Gold-foil patrika cards · envelope liners · RSVP'], ['Save-the-date cards', 'Traditional Ganesh motif design'], ['Hand-written details', 'Calligraphy on patrikas and mithai boxes']],
    transport: [['Bridal car', 'Vintage car with floral decor and chauffeur'], ['Baraat car', 'Decorated convertible for the groom'], ['Guest shuttles', 'Coordinated pick-up and drop for families']],
    furniture: [['Wedding lawn seating', 'Mandap chairs and shamiana tents for 300 guests'], ['Lounge setup', 'Sofas and coffee tables for the reception'], ['Mandap and stage', 'Platform, drapes and vedi seating']],
    essentials: [['Bridal outfit styling', 'Lehenga, jewellery and dupatta draping'], ['Groom sherwani', 'Sherwani and safa styling'], ['Bangles and jewellery', 'Chuda, bangles and accessories']],
    sports: [['Family cricket match', 'Ground booking, umpires and refreshments'], ['Groom vs Bride XI', 'Floodlit ground · family friendly match'], ['Utsav sports day', 'Pre-wedding family host and equipment']],
    kitty: [['Ladies Sangeet Sandhya', '25 guests · marigold decor · dholak · thandai'], ['Sakhi Milan gathering', 'Bridal family lounge · folk songs · snacks'], ['Shagun & Mehendi Utsav', '20 guests · host · shagun return gifts']]
  };
  const GENERIC_HIST = [['Shubh Vivah', 'Full-service delivery · on time · family praised the coordination'], ['Tilak Ceremony', 'Smooth setup and teardown'], ['Family Utsav', 'Repeat family booking']];
  const QUOTES = ['Everything was seamless.', 'Exactly as promised.', 'Our families are still talking about it.'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
  const FAMS = ['Mehta–Kapoor', 'Sharma–Verma', 'Bhatia–Nair', 'Kulkarni–Iyer', 'Khanna–Sethi', 'Gupta–Arora', 'Joshi–Bansal', 'Chauhan–Saxena'];
  PARTNERS.forEach(p => {
    const h = hashOf(p.id), pool = [...new Set([...p.photos, CATEGORIES.find(c => c.id === p.cat).img])];
    if (p.perPlate || p.id === 'mithaas') p.packages.forEach((k, i) => { k.name = TIERS[i]; });
    if (p.perPlate) { p.menu = MENU; p.menuNV = MENU_NV; } else if (p.id === 'mithaas') { p.menu = SWEET_MENU; }
    if (p.cat === 'kitty') {
      const nm = ['Silver · up to 15 guests', 'Gold · up to 25 guests', 'Platinum · up to 40 guests'];
      const inc = [['Private sangeet lounge for 3 hours', 'Festive snacks and 2 beverages', 'Dholak & 1 family game'], ['Everything in Silver', 'Floral theme decor and mithai', 'Games host and folk music'], ['Everything in Gold', 'DJ and photographer (1 hour)', 'Shagun gifts and live chaat counter']];
      p.packages.forEach((k, i) => { k.name = nm[i]; k.includes = inc[i]; });
    }
    if (SET_CATS.includes(p.cat)) {
      const pick = (arr, n) => [0, 1, 2].map(i => arr[(h + i + n) % arr.length]);
      const va = VENUE_ANCHORS[p.id];
      if (va && va.rawGallery) {
        p.sets = [
          { key: 'raw', label: '1. Raw (Original Space)', title: 'Original Property Condition', note: 'Authentic architectural photographs of the venue spaces before any wedding decoration.', photos: va.rawGallery.map(x => x.photo), captions: va.rawGallery.map(x => x.caption), details: va.rawGallery.map(x => x.note) },
          { key: 'decor', label: '2. After Decoration (Dressed For You)', title: 'Wedding Transformation Preview', note: 'The exact same venue spaces transformed with mandap, ambient lighting and banquet dining setup.', photos: va.decorGallery.map(x => x.photo), captions: va.decorGallery.map(x => x.caption), details: va.decorGallery.map(x => x.note) },
          { key: 'people', label: '3. With Guests (Realistic Celebration)', title: 'Realistic Wedding Celebration', note: 'The decorated property populated with natural Indian wedding guest distribution across zones.', photos: [va.scenes.arrival.photo, va.scenes.dining.photo, va.scenes.celebration.photo], captions: ['Arrival & Welcome Foyer', 'Banquet Dining & Buffet Area', 'Mandap Ceremony & Celebration Stage'], details: [va.scenes.arrival.caption, va.scenes.dining.caption, va.scenes.celebration.caption] }
        ];
      } else {
        p.sets = [
          { key: 'raw', label: '1. Raw (Original Space)', title: 'Original Property Condition', note: 'The space as it is before any decoration.', photos: pick(SET_RAW, 0) },
          { key: 'decor', label: '2. After Decoration (Dressed For You)', title: 'Wedding Transformation Preview', note: 'The same kind of setup once decor is complete.', photos: pick(p.cat === 'haldi' ? [LIB.haldi[2], LIB.haldi[3], LIB.haldi[0]] : p.cat === 'kitty' ? [LIB.balloons[0], LIB.cake[0], LIB.balloons[1]] : SET_DECOR, 1) },
          { key: 'people', label: '3. With Guests (Realistic Celebration)', title: 'Realistic Wedding Celebration', note: 'The setup during a real event with guests gathered.', photos: pick(p.cat === 'haldi' ? [LIB.haldi[1], LIB.haldi[0], LIB.haldi[2]] : p.cat === 'kitty' ? LIB.party : SET_PEOPLE, 2) }
        ];
      }
      p.setsVerified = MONTHS[(h + 5) % MONTHS.length] + ' 2026';
    }
    if (ROOMS[p.id]) p.rooms = { ...ROOMS[p.id], checkin: '12 pm', checkout: '11 am', amenities: ['Air conditioning', 'Wi-Fi', 'Breakfast included', 'Lift', 'Power backup'] };
    p.history = (HIST[p.cat] || GENERIC_HIST).map(([title, note], i) => ({ title, note, date: MONTHS[(h + i * 3) % MONTHS.length] + ' 2026', place: p.area, client: FAMS[(h + i) % FAMS.length] + ' family', img: (() => { const arr = LIB[TITLE_KEY[title] || 'mandap']; return arr[(h + i) % arr.length]; })(), quote: QUOTES[(h + i) % QUOTES.length] }));
  });

  // Hydrate event-isolated partners defined in modular /config/events/*.json files
  EVENTS.forEach(evCfg => {
    (evCfg.partners || []).forEach(ep => {
      if (PARTNERS.some(x => x.id === ep.id)) return;
      const h = hashOf(ep.id), roles = ROLES[ep.cat] || ['Lead Coordinator', 'Production Specialist', 'Operations Manager'];
      const baseInc = ep.includes || INCLUDES[ep.cat] || ['Setup and coordination', 'Dedicated team', 'Quality assurance'];
      const pObj = {
        id: ep.id,
        cat: ep.cat,
        name: ep.name,
        area: ep.area || 'NCR',
        locality: ep.locality || 'Delhi',
        rating: ep.rating || 4.7,
        reviews: ep.reviews || 64,
        base: ep.basePrice || 50000,
        unit: ep.unit || 'per event',
        photos: ep.photos && ep.photos.length ? ep.photos : [evCfg.tilePhoto, evCfg.heroPhoto, evCfg.tilePhoto],
        busy: !!ep.busy,
        verified: true,
        eventScope: [evCfg.slug],
        offer: ep.offer || 0,
        perPlate: false,
        cap: null,
        kind: evCfg.label,
        vegOnly: false,
        responseHrs: 2 + ((ep.reviews || 50) % 4),
        confirmedAgo: 1 + ((ep.reviews || 50) % 6),
        packages: (ep.packages || []).map((pk, idx) => ({
          id: pk.id,
          name: pk.name,
          price: pk.price,
          desc: pk.desc || '',
          includes: pk.includes && pk.includes.length ? pk.includes : (idx === 0 ? baseInc.slice(0, 2) : idx === 1 ? [...baseInc.slice(0, 3), pk.desc].filter(Boolean) : [...baseInc, pk.desc].filter(Boolean))
        })),
        reviewList: [0, 1, 2].map(i => {
          const rv = REVIEWERS[((ep.reviews || 60) + i) % REVIEWERS.length];
          return { name: rv[0], text: rv[1], stars: i === 2 ? 4 : 5, verified: true };
        }),
        artists: [0, 1, 2].map(i => ({
          name: NAMES[(h + i * 7) % NAMES.length],
          role: roles[i],
          years: 5 + ((h >> i) % 10),
          rating: '4.8',
          photo: (ep.photos && ep.photos[i % ep.photos.length]) || evCfg.tilePhoto,
          works: (ep.photos || [evCfg.tilePhoto]).map((ph, wi) => ({ img: ph, caption: `${evCfg.label} · ${['Setup', 'Highlights', 'Execution'][wi % 3]}` }))
        })),
        history: [
          { title: `${evCfg.label} Showcase`, note: ep.packages && ep.packages[1] ? ep.packages[1].desc : 'Full-service execution on schedule', date: MONTHS[(h + 2) % MONTHS.length] + ' 2026', place: ep.area || 'Delhi NCR', client: `${evCfg.label} Client`, img: (ep.photos && ep.photos[0]) || evCfg.tilePhoto, quote: 'Seamless coordination and crisp execution.' }
        ]
      };
      PARTNERS.push(pObj);
    });
  });

  // Illustrative cancellation policy — % of amount paid that is refunded, by days before event.
  const POLICY = {
    venues: [{ minDays: 90, pct: 75 }, { minDays: 30, pct: 50 }, { minDays: 0, pct: 0 }],
    default: [{ minDays: 30, pct: 90 }, { minDays: 7, pct: 50 }, { minDays: 0, pct: 0 }]
  };

  // Real Arya Samaj Mandirs (public info only, not VivahKart partners). Research: 03_Research/Arya_Samaj_Mandirs_DelhiNCR_2026-11-10.md
  const MANDIR_CHECKED = '10 Nov 2026';
  const MANDIR_COST = { range: '₹5,000 – ₹15,000', note: 'Typical Arya Samaj wedding fee: ceremony, priest and mandir certificate. Food, decor, photography and dakshina are extra. Varies by temple.',
    sources: [['itzeazy (Feb 2026)', 'https://itzeazy.in/blog/2026/02/09/arya-samaj-marriage-fees/'], ['Weddingz (2018)', 'https://weddingz.in/blog/arya-samaj-mandir-in-mumbai-delhi-arya-samaj-marriage-fees/']] };
  const MANDIRS = [
    { name: 'Arya Samaj Mandir, Hanuman Road', area: 'Connaught Place', address: '15, Hanuman Road, Connaught Place, New Delhi 110001', weddings: 'yes',
      facts: ['Lawn up to 200 guests · hall up to 100', 'Booking amount listed: ₹10,000', 'Vegetarian only · outside caterers allowed · havan allowed'],
      sources: [['Weddingz venue listing', 'https://weddingz.in/delhi/arya-samaj-mandir-connaught-place/']] },
    { name: 'Arya Samaj Mandir, Janakpuri', area: 'Janakpuri', address: '24, Arya Samaj Road, Janakpuri, Delhi 110058', weddings: 'yes',
      facts: ['Listed for Arya Samaj marriages'], sources: [['Weddingz (2018)', 'https://weddingz.in/blog/arya-samaj-mandir-in-mumbai-delhi-arya-samaj-marriage-fees/']] },
    { name: 'Arya Samaj Mandir, Civil Lines', area: 'North Delhi', address: 'Mall Road, Khyber Pass, near Vidhan Sabha Metro, Civil Lines, Delhi 110054', weddings: 'yes',
      facts: ['Listed for Arya Samaj marriages'], sources: [['Weddingz (2018)', 'https://weddingz.in/blog/arya-samaj-mandir-in-mumbai-delhi-arya-samaj-marriage-fees/']] },
    { name: 'Arya Samaj Mandir, Ashok Vihar', area: 'Ashok Vihar', address: 'Shakti Nagar Extension, Ashok Vihar Phase-3, New Delhi', weddings: 'ask',
      facts: ['Registered with Delhi Arya Pratinidhi Sabha'], sources: [['Bhakti Bharat', 'https://www.bhaktibharat.com/en/mandir/arya-samaj-mandir-ashok-vihar']] },
    { name: 'Arya Samaj Mandir, Punjabi Bagh', area: 'Punjabi Bagh', address: 'Road No. 18, Punjabi Bagh Extension, New Delhi 110026', weddings: 'ask',
      facts: ['Temple office 11 am – 7 pm'], sources: [['Bhakti Bharat', 'https://www.bhaktibharat.com/en/mandir/arya-samaj-mandir-punjabi-bagh']] },
    { name: 'Arya Samaj Mandir, Mayur Vihar Phase 1', area: 'Mayur Vihar', address: 'Satyam Palace, Khudi Ram Bose Marg, Mayur Vihar Phase 1, New Delhi', weddings: 'ask',
      facts: ['Open 5 am – 9 pm'], sources: [['Bhakti Bharat', 'https://www.bhaktibharat.com/amp/en/mandir/arya-samaj-mandir-mayur-vihar']] }
  ];

  // See My Event, Act 2: how each decor partner dresses a space. overlayPhoto is the partner's own work.
  const DECOR_PROFILES = {
    'phoolwari': { id: 'phoolwari', partnerId: 'phoolwari', palette: ['#e8638c', '#f7c548', '#fff6dc'], elements: ['mandap', 'floral arch', 'aisle florals', 'drapes', 'lighting glow'], overlayPhoto: 'photo-1757589227072-0dd17af42433' },
    'mandap-magic': { id: 'mandap-magic', partnerId: 'mandap-magic', palette: ['#c0392b', '#eea73a', '#fff1d6'], elements: ['mandap', 'floral arch', 'aisle florals', 'drapes', 'lighting glow'], overlayPhoto: 'photo-1587271636175-90d58cdad458' },
    'gulmohar-decor': { id: 'gulmohar-decor', partnerId: 'gulmohar-decor', palette: ['#e4572e', '#76b041', '#fff4e0'], elements: ['mandap', 'floral arch', 'aisle florals', 'drapes', 'lighting glow'], overlayPhoto: 'photo-1769812343353-ae6ca1250bc2' },
    'rangoli-theme': { id: 'rangoli-theme', partnerId: 'rangoli-theme', palette: ['#4a22b0', '#f7c548', '#f4eefc'], elements: ['mandap', 'floral arch', 'aisle florals', 'drapes', 'lighting glow'], overlayPhoto: 'photo-1530103862676-de8c9debad1d' }
  };

  // Business Portal: Temporary background image until reference photograph is uploaded.
  const BUSINESS_LOGIN_BG = 'photo-1519741497674-611481863552';

  // Business Photo Management: Seed 50 photos for Royal Banquet (30 Published, 10 Draft, 10 Archived)
  const SEED_ROYAL_PHOTOS = [
    // 16 RAW Photos: 10 Published, 3 Draft, 3 Archived
    { id: 'rb-raw-1', url: 'photo-1768851142332-75f3d1b47452', category: 'raw', status: 'published', title: 'Grand Vivah Hall Interior', caption: 'Polished granite flooring, high ceiling, central chandelier.', uploadedAt: '02 Nov 2026', size: '3.4 MB' },
    { id: 'rb-raw-2', url: 'photo-1526568929-7cdd510e77fd', category: 'raw', status: 'published', title: 'Ceremonial Stage Platform', caption: 'Bare raised stage platform ready for custom mandap fabrication.', uploadedAt: '02 Nov 2026', size: '2.8 MB' },
    { id: 'rb-raw-3', url: 'photo-1542665952-14513db15293', category: 'raw', status: 'published', title: 'Dedicated Banquet Dining Wing', caption: 'Spacious food service area ready for twin buffet islands.', uploadedAt: '03 Nov 2026', size: '3.1 MB' },
    { id: 'rb-raw-4', url: 'photo-1524824267900-2fa9cbf7a506', category: 'raw', status: 'published', title: 'North Corridor & Walkway', caption: 'Covered guest arrival corridor with glass frontage.', uploadedAt: '03 Nov 2026', size: '2.4 MB' },
    { id: 'rb-raw-5', url: 'photo-1779301674216-506de8607c87', category: 'raw', status: 'published', title: 'Main Foyer & Reception Lobby', caption: 'High ceiling marble foyer with guest registration desk.', uploadedAt: '04 Nov 2026', size: '2.9 MB' },
    { id: 'rb-raw-6', url: 'photo-1768209373252-1819f7cc699a', category: 'raw', status: 'published', title: 'Outdoor Spillover Lawn Entry', caption: 'Paved courtyard connecting main hall to lawn section.', uploadedAt: '04 Nov 2026', size: '3.5 MB' },
    { id: 'rb-raw-7', url: 'photo-1727931301188-55b23fa9672e', category: 'raw', status: 'published', title: 'VIP Lounge Pre-function Area', caption: 'Private air-conditioned lounge for intimate family gatherings.', uploadedAt: '05 Nov 2026', size: '2.7 MB' },
    { id: 'rb-raw-8', url: 'photo-1783314867628-220ab03cac99', category: 'raw', status: 'published', title: 'East Wing Dining Space', caption: 'Secondary seating hall for dessert counters and tea lounge.', uploadedAt: '05 Nov 2026', size: '3.2 MB' },
    { id: 'rb-raw-9', url: 'photo-1675247488725-22d1b78e75db', category: 'raw', status: 'published', title: 'Central Courtyard Pillars', caption: 'Architectural arches and carved sandstone pillars.', uploadedAt: '06 Nov 2026', size: '2.6 MB' },
    { id: 'rb-raw-10', url: 'photo-1653821355736-0c2598d0a63e', category: 'raw', status: 'published', title: 'Backstage Dressing Room Access', caption: 'Secure green room corridor with dedicated air conditioning.', uploadedAt: '06 Nov 2026', size: '2.1 MB' },
    { id: 'rb-raw-11', url: 'photo-1523438885200-e635ba2c371e', category: 'raw', status: 'draft', title: 'Service Entry & Kitchen Dock', caption: 'Dedicated service freight entrance for live catering crew.', uploadedAt: '07 Nov 2026', size: '2.9 MB' },
    { id: 'rb-raw-12', url: 'photo-1574482211311-45a2169db57c', category: 'raw', status: 'draft', title: 'Perimeter Wall Lighting Conduit', caption: 'Architectural electrical points for ambient uplighting.', uploadedAt: '07 Nov 2026', size: '2.3 MB' },
    { id: 'rb-raw-13', url: 'photo-1512719994953-eabf50895df7', category: 'raw', status: 'draft', title: 'Valet Parking Drop Zone', caption: 'Covered porch and 200-car valet staging area.', uploadedAt: '08 Nov 2026', size: '3.8 MB' },
    { id: 'rb-raw-14', url: 'photo-1782567531550-22e74704f7e3', category: 'raw', status: 'archived', title: 'Generator Backup Compound', caption: 'Acoustic silent generator bay (250 kVA redundancy).', uploadedAt: '01 Oct 2026', size: '2.2 MB' },
    { id: 'rb-raw-15', url: 'photo-1675693303492-9a5bc898bf94', category: 'raw', status: 'archived', title: 'Basement Storage Facility', caption: 'Vendor loading dock and decor staging basement.', uploadedAt: '01 Oct 2026', size: '3.0 MB' },
    { id: 'rb-raw-16', url: 'photo-1774600551165-547a9cc22264', category: 'raw', status: 'archived', title: 'Rear Garden Service Path', caption: 'Exterior pathway for waste management and sanitation.', uploadedAt: '01 Oct 2026', size: '2.5 MB' },

    // 18 DECOR Photos: 11 Published, 4 Draft, 3 Archived
    { id: 'rb-dec-1', url: 'photo-1519741497674-611481863552', category: 'decor', status: 'published', title: 'Floral Arch Entrance Foyer', caption: 'Grand entryway with white orchid and peach drape styling.', uploadedAt: '02 Nov 2026', size: '4.2 MB' },
    { id: 'rb-dec-2', url: 'photo-1587271636175-90d58cdad458', category: 'decor', status: 'published', title: 'Royal Mandap Stage Setup', caption: 'Carved brass pillars with fresh tuberose and marigold canopy.', uploadedAt: '02 Nov 2026', size: '4.8 MB' },
    { id: 'rb-dec-3', url: 'photo-1511795409834-ef04bbd61622', category: 'decor', status: 'published', title: 'Dressed Banquet Dining Tables', caption: 'Gold chiavari chairs, satin runners, and brass candelabras.', uploadedAt: '03 Nov 2026', size: '3.9 MB' },
    { id: 'rb-dec-4', url: 'photo-1469371670807-013ccf25f16a', category: 'decor', status: 'published', title: 'Canopy Stage with Fairy Lights', caption: 'Thousands of micro-LED fairy lights illuminating the aisle.', uploadedAt: '03 Nov 2026', size: '4.5 MB' },
    { id: 'rb-dec-5', url: 'photo-1523438885200-e635ba2c371e', category: 'decor', status: 'published', title: 'Central Mandap Havan Kund', caption: 'Traditional havan square with silk gaddi and flower borders.', uploadedAt: '04 Nov 2026', size: '3.6 MB' },
    { id: 'rb-dec-6', url: 'photo-1529636798458-92182e662485', category: 'decor', status: 'published', title: 'Welcome Lobby Floral Urns', caption: 'Brass urlis with floating lotus flowers and scented candles.', uploadedAt: '04 Nov 2026', size: '3.1 MB' },
    { id: 'rb-dec-7', url: 'photo-1757589227072-0dd17af42433', category: 'decor', status: 'published', title: 'Marigold Aisle Floral Walkway', caption: 'Yellow and saffron marigold borders lining the central bride walk.', uploadedAt: '05 Nov 2026', size: '3.7 MB' },
    { id: 'rb-dec-8', url: 'photo-1759124650320-d629a3d73d9f', category: 'decor', status: 'published', title: 'Lawn Buffet Umbrella Tables', caption: 'Swagat seating tables with festive parasols and garden florals.', uploadedAt: '05 Nov 2026', size: '3.3 MB' },
    { id: 'rb-dec-9', url: 'photo-1529636798458-92182e662485', category: 'decor', status: 'published', title: 'Illuminated Tunnel Gate', caption: 'Full tunnel arch with crystal drops and warm tungsten glow.', uploadedAt: '06 Nov 2026', size: '4.6 MB' },
    { id: 'rb-dec-10', url: 'photo-1769812343353-ae6ca1250bc2', category: 'decor', status: 'published', title: 'Pastel Draped Mandap Backdrop', caption: 'Blush pink and ivory velvet drape cascade behind couple stage.', uploadedAt: '06 Nov 2026', size: '3.5 MB' },
    { id: 'rb-dec-11', url: 'photo-1759124650320-d629a3d73d9f', category: 'decor', status: 'published', title: 'Sweet Counter Floral Framing', caption: 'Live jalebi and mithai station framed with fresh jasmine.', uploadedAt: '07 Nov 2026', size: '3.0 MB' },
    { id: 'rb-dec-12', url: 'photo-1530103862676-de8c9debad1d', category: 'decor', status: 'draft', title: 'Village Theme Earthen Pot Decor', caption: 'Terracotta lamps and hand-painted matkis for rustic wedding.', uploadedAt: '08 Nov 2026', size: '2.8 MB' },
    { id: 'rb-dec-13', url: 'photo-1782567531550-22e74704f7e3', category: 'decor', status: 'draft', title: 'Rose Petal Welcome Carpet', caption: 'Deep red velvet runner layered with fresh red rose petals.', uploadedAt: '08 Nov 2026', size: '3.4 MB' },
    { id: 'rb-dec-14', url: 'photo-1526568929-7cdd510e77fd', category: 'decor', status: 'draft', title: 'Modern Tilak Stage Arch', caption: 'Contemporary floral arch for Tilak and Roka ceremonies.', uploadedAt: '09 Nov 2026', size: '3.2 MB' },
    { id: 'rb-dec-15', url: 'photo-1527529482837-4698179dc6ce', category: 'decor', status: 'draft', title: 'LED Wall Visual Stage Backdrop', caption: 'Dynamic visual graphics screen for Sangeet and Reception.', uploadedAt: '09 Nov 2026', size: '4.1 MB' },
    { id: 'rb-dec-16', url: 'photo-1769812343353-ae6ca1250bc2', category: 'decor', status: 'archived', title: 'Silver Bhoj Table Dressing', caption: 'Silver tableware setting from previous winter wedding season.', uploadedAt: '15 Sep 2026', size: '2.9 MB' },
    { id: 'rb-dec-17', url: 'photo-1727931301188-55b23fa9672e', category: 'decor', status: 'archived', title: 'Crimson Silk Mandap Drapes', caption: 'Deep crimson silk fabric backdrop used in 2025 Vivah ceremonies.', uploadedAt: '15 Sep 2026', size: '3.3 MB' },
    { id: 'rb-dec-18', url: 'photo-1769812343353-ae6ca1250bc2', category: 'decor', status: 'archived', title: 'Outdoor Diya & Lamp String', caption: 'Warm tungsten filament bulbs for evening lawn bhoj dinners.', uploadedAt: '15 Sep 2026', size: '2.7 MB' },

    // 16 PEOPLE Photos: 9 Published, 3 Draft, 4 Archived
    { id: 'rb-peop-1', url: 'photo-1519741497674-611481863552', category: 'people', status: 'published', title: 'Guests Arriving at Foyer', caption: 'Traditional dhol welcome and guests receiving welcome drinks.', uploadedAt: '02 Nov 2026', size: '4.4 MB' },
    { id: 'rb-peop-2', url: 'photo-1511795409834-ef04bbd61622', category: 'people', status: 'published', title: 'Banquet Hall Dining Crowd', caption: 'Family and friends enjoying silver thali service at dining tables.', uploadedAt: '02 Nov 2026', size: '4.6 MB' },
    { id: 'rb-peop-3', url: 'photo-1519689950823-0a2251441815', category: 'people', status: 'published', title: 'Ceremonial Mandap Celebration', caption: 'Bride, groom and elders gathered for sacred pheras.', uploadedAt: '03 Nov 2026', size: '5.1 MB' },
    { id: 'rb-peop-4', url: 'photo-1527529482837-4698179dc6ce', category: 'people', status: 'published', title: 'Reception Stage Toast', caption: 'Couples and wedding guests gathering on stage for portraits.', uploadedAt: '03 Nov 2026', size: '4.2 MB' },
    { id: 'rb-peop-5', url: 'photo-1768508950719-4d76978fdf44', category: 'people', status: 'published', title: 'Swagat Lounge Mingling', caption: 'Family seating lounge with relatives socializing before the pheras.', uploadedAt: '04 Nov 2026', size: '3.9 MB' },
    { id: 'rb-peop-6', url: 'photo-1768508950790-3bbdfe3973c1', category: 'people', status: 'published', title: 'Sangeet Dance Floor Crowd', caption: 'Relatives and friends performing choreographies on the Sangeet stage.', uploadedAt: '04 Nov 2026', size: '4.7 MB' },
    { id: 'rb-peop-7', url: 'photo-1744804298431-57953e4eaba0', category: 'people', status: 'published', title: 'Family Blessings at Mandap', caption: 'Grandparents and parents gifting shagun to the newly-weds.', uploadedAt: '05 Nov 2026', size: '3.8 MB' },
    { id: 'rb-peop-8', url: 'photo-1758810409996-583f3bad7d51', category: 'people', status: 'published', title: 'Baraat Procession Entry', caption: 'Festive baraat dance at main driveway entrance.', uploadedAt: '05 Nov 2026', size: '4.5 MB' },
    { id: 'rb-peop-9', url: 'photo-1587271636175-90d58cdad458', category: 'people', status: 'published', title: 'Vedic Pheras Ritual', caption: 'Solemn fire ceremony surrounded by close family members.', uploadedAt: '06 Nov 2026', size: '4.0 MB' },
    { id: 'rb-peop-10', url: 'photo-1511795409834-ef04bbd61622', category: 'people', status: 'draft', title: 'Buffet Line Queue', caption: 'Guests sampling starters at live chaat stall.', uploadedAt: '07 Nov 2026', size: '3.6 MB' },
    { id: 'rb-peop-11', url: 'photo-1782567531550-22e74704f7e3', category: 'people', status: 'draft', title: 'Varmala Stage Moment', caption: 'Garland exchange with rose petals shower.', uploadedAt: '07 Nov 2026', size: '4.3 MB' },
    { id: 'rb-peop-12', url: 'photo-1530103862676-de8c9debad1d', category: 'people', status: 'draft', title: 'Haldi Morning Celebration', caption: 'Traditional haldi ceremony with bridesmaids.', uploadedAt: '08 Nov 2026', size: '3.7 MB' },
    { id: 'rb-peop-13', url: 'photo-1591969851586-adbbd4accf81', category: 'people', status: 'archived', title: 'Pre-wedding Couple Stroll', caption: 'Couple portrait session in courtyard pavilion.', uploadedAt: '20 Sep 2026', size: '3.2 MB' },
    { id: 'rb-peop-14', url: 'photo-1630526720753-aa4e71acf67d', category: 'people', status: 'archived', title: 'Bridal Entry with Phoolon Ki Chadar', caption: 'Brothers escorting bride under floral canopy.', uploadedAt: '20 Sep 2026', size: '4.1 MB' },
    { id: 'rb-peop-15', url: 'photo-1757647630063-dd5cd82271f3', category: 'people', status: 'archived', title: 'Baraat Entry on Vintage Rath', caption: 'Groom baraat sequence at main entrance gate.', uploadedAt: '20 Sep 2026', size: '3.9 MB' },
    { id: 'rb-peop-16', url: 'photo-1629756048377-09540f52caa1', category: 'people', status: 'archived', title: 'Sangeet Celebration Moments', caption: 'Family blessings and portraits after varmala.', uploadedAt: '20 Sep 2026', size: '3.5 MB' }
  ];

  const SUB_PHOTOS = {
    'Marriage & banquet halls': 'photo-1768851142332-75f3d1b47452',
    'Farmhouses & lawns': 'photo-1675247488725-22d1b78e75db',
    'Hotels & resorts': 'room-suite',
    'Party halls & rooftops': 'photo-1779301674216-506de8607c87',
    'Terrace mandapams': 'photo-1779301674216-506de8607c87',
    'Sports grounds': 'photo-1675693303492-9a5bc898bf94',
    'Destination & heritage halls': 'photo-1542665952-14513db15293',
    'Wedding decorators': 'photo-1757589227072-0dd17af42433',
    'Mandap & stage': 'photo-1587271636175-90d58cdad458',
    'Balloon & floral': 'photo-1530103862676-de8c9debad1d',
    'Lighting & theme setup': 'photo-1469371670807-013ccf25f16a',
    'Photographers & cinematographers': 'photo-1611550287705-7ff8b459c8eb',
    'Pre-wedding shoots': 'photo-1591969851586-adbbd4accf81',
    'Drone photography': 'photo-1519689950823-0a2251441815',
    'Live streaming': 'photo-1769798643237-8642a3fbe5bc',
    'Album & video editing': 'photo-1630526720753-aa4e71acf67d',
    'Catering companies': 'photo-1742281257687-092746ad6021',
    'Veg / non-veg menus': 'food-main-course',
    'Live food counters': 'photo-1779301674216-506de8607c87',
    'Sweets, bakeries & cakes': 'food-mithai',
    'Beverage counters': 'food-welcome-drinks',
    'DJ & sound': 'photo-1470225620780-dba8ba36b745',
    'Live singers & bands': 'photo-1533174072545-7a4b6ad7a6c3',
    'Dance performers': 'photo-1758810409996-583f3bad7d51',
    'Anchors & hosts': 'corp-keynote-stage',
    'Celebrity artists': 'photo-1571266028243-d220c6a7edbf',
    'Fireworks (where permitted)': 'photo-1527529482837-4698179dc6ce',
    'Makeup artists': 'photo-1610173827043-9db50e0d8ef9',
    'Bridal & groom styling': 'photo-1617627143750-d86bc21e42bb',
    'Hair & salon packages': 'photo-1600685890506-593fdf55949b',
    'Pre-bridal grooming': 'photo-1722952934708-749c22eb2e58',
    'Bridal henna artists': 'photo-1621801306185-8c0ccf9c8eb8',
    'Guest mehendi artists': 'photo-1676134014048-bcc764ea015d',
    'Natural organic cones': 'photo-1770346279037-89853a3e8c60',
    'Sangeet & family packs': 'photo-1770823218239-996df9afcff0',
    'Haldi ceremony decor': 'haldi-celebration',
    'Floral jewelry & garlands': 'photo-1681717166573-f71589207785',
    'Genda phool backdrops': 'haldi-marigold-urli',
    'Haldi seating & props': 'photo-1759124650320-d629a3d73d9f',
    'Pandit Ji for wedding rituals': 'photo-1774024051976-7b5a15542a05',
    'Kundli matching': 'photo-1774024050561-4ee0148c8526',
    'Astrology consultation': 'photo-1768055105012-4c53791b2877',
    'Muhurat & date fixing': 'photo-1587271636175-90d58cdad458',
    'Griha Shanti & Havan': 'photo-1774025108494-3e596e9b9683',
    'Pooja samagri': 'photo-1774024051727-499f15bff4c9',
    'Mandir weddings': 'photo-1774024051976-7b5a15542a05',
    'Ladies Sangeet lounges': 'kitty-hightea-lounge',
    'Dholak & folk games': 'photo-1530103862676-de8c9debad1d',
    'Prasad & mithai feast': 'food-mithai',
    'Lounge + decor combos': 'photo-1674495982400-f0a484a92174',
    'Full Vivah & mandap planners': 'photo-1511795409834-ef04bbd61622',
    'Tilak, Sangeet & reception planners': 'photo-1653821355736-0c2598d0a63e',
    'Logistics & coordinators': 'photo-1744804298431-57953e4eaba0',
    'Digital & printed invitations': 'photo-1763414902882-4e9d4f8e6275',
    'Shagun return gifts': 'photo-1516617442634-75371039cb3a',
    'Custom mithai & dry-fruit hampers': 'food-mithai',
    'Luxury & vintage cars': 'photo-1570907870057-e1e338bc0665',
    'Baraat & family buses': 'photo-1507309270028-9121e9937409',
    'Guest transport': 'photo-1777227953254-9f543992f739',
    'Airport pickup & drop': 'photo-1570907870057-e1e338bc0665',
    'Chairs, tables & sofas': 'photo-1759124650320-d629a3d73d9f',
    'Crockery & silverware': 'cat-crockery',
    'Tents & shamianas': 'photo-1782567531550-22e74704f7e3',
    'Generators & lighting': 'photo-1727931301188-55b23fa9672e',
    'Bridal & groom wear': 'photo-1617627143750-d86bc21e42bb',
    'Kundan jewellery rental': 'photo-1600685890506-593fdf55949b',
    'Kalire, chuda & safas': 'photo-1722952934708-749c22eb2e58',
    'Pooja arrangements': 'photo-1774025108494-3e596e9b9683',
    'Cricket & turf grounds': 'photo-1512719994953-eabf50895df7',
    'Family friendly tournaments': 'photo-1675693303492-9a5bc898bf94',
    'Private gathering lawns': 'photo-1774600551165-547a9cc22264',
    'Relatives team-building games': 'photo-1774600551165-547a9cc22264'
  };

  // Food menu course & venue room tile photos (full-bleed HD photography per section name)
  const MENU_PHOTOS = {
    'Welcome drinks': 'food-welcome-drinks',
    Starters: 'food-starters',
    'Main course': 'food-main-course',
    Breads: 'food-breads',
    Desserts: 'food-desserts',
    'Live counters': 'photo-1779301674216-506de8607c87',
    'Mithai boxes': 'food-mithai',
    Cakes: 'photo-1558301211-0d8c8ddee6ec',
    'Chaat & namkeen': 'food-chaat'
  };

  const ROOM_PHOTOS = {
    'Deluxe AC': 'room-deluxe',
    'Standard AC': 'room-deluxe',
    'Family suite': 'room-suite',
    'Bridal suite': 'room-suite',
    'Garden cottage': 'room-cottage',
    'Farm cottage': 'room-cottage'
  };

  // 'demo' shows the demo OTP hint and the Seed Demo Booking button in the concierge console.
  const APP_MODE = 'demo';
  const buildWhatsAppLink = (phone, message) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(message || '')}`;
  const SLOT_TIMES = ['10:00', '11:30', '15:00', '17:30'];
  const getDemoDays = (from = new Date(), count = 14) => Array.from({ length: count }, (_, i) => { const x = new Date(from); x.setDate(x.getDate() + i + 1); return x.toISOString().slice(0, 10); });

  // Strict 2-person Master allowlist (update Vikash & Vaibhav credentials here).
  const MASTER_ALLOWLIST = [
    { id: 'vikash', name: 'Vikash', phone: '9811000001', pin: '9999' },
    { id: 'vaibhav', name: 'Vaibhav', phone: '9811000002', pin: '9999' }
  ];

  window.VK_DATA = {
    APP_MODE, buildWhatsAppLink, SLOT_TIMES, getDemoDays, MASTER_ALLOWLIST,
    img, BRAND, PHOTOS, EVENTS, EVENT_CONFIGS, CATEGORIES, SUB_PHOTOS, MENU_PHOTOS, ROOM_PHOTOS, LOCALITIES, EVENT_TYPES, EVENT_CATEGORIES, PARTNERS, POLICY,
    MANDIRS, MANDIR_COST, MANDIR_CHECKED, VENUE_ANCHORS, DECOR_PROFILES,
    BUSINESS_LOGIN_BG, SEED_ROYAL_PHOTOS
  };
})();
