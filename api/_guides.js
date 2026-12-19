// Guest guides: the free hotel guide anyone gets from the room / menu QR (app.getmavis.co/g/<slug>). No login, nothing to type.
// "Got a keyring?" on the guide scans the guest's member keyring; this phone then opens their member page (/k/CODE) from the same QR.
// One entry per venue with the guest option switched on (hotels yes, restaurants and bars members-only by default).
const tr = n => '/demo-guest/p-trans-' + n + '.jpg';
// off: the day it comes down by itself (Surabaya time, from Alex 19 Dec). No off = stays up.
const G = {};
G.trans = {
  brand: 'The Trans Resort Bali', logo: '/demo-guest/p-trans-logo.png', icon: '/demo-guest/p-trans-icon',   // icon: the hotel's own tab / home-screen / link-preview icon (-192.png and -512.png)
  member: 'T7RNSB', nokey: true, short: 'The Trans Resort',   // 19 Nov: same format as Surabaya - photo tiles, floor panel, no keyring box
  tiles: [
    { label: 'Beach Pool', ic: 'umb', img: tr('pool'), go: 'open:0' }, { label: '18th Rooftop', ic: 'wine', img: tr('18sunset'), go: 'open:4' }, { label: 'The Restaurant', ic: 'food', img: tr('restoroom'), go: 'open:5' },
    { label: 'Lobby Lounge', ic: 'cup', img: tr('llroom'), go: 'open:6' }, { label: 'The Spa', ic: 'leaf', img: tr('spa'), go: 'open:3' }, { label: 'Fitness Center', ic: 'gym', img: tr('gym'), go: 'open:2' },
    { label: "Kids' Club", ic: 'smile', img: tr('kids'), go: 'open:1' }, { label: "What's on", ic: 'cal', img: tr('xmas'), go: '#whatson' }, { label: 'Ask us', ic: 'chat', img: tr('lobby'), go: 'wa' }
  ],
  floors: [   // demo levels
    { lv: '18', title: 'The 18th Rooftop Bar', line: 'Sunset views · Rooftop BBQ on Fridays' },
    { lv: '3', title: 'The Spa · Fitness Center', line: 'Treatments, gym, yoga rooms, sauna and steam' },
    { lv: '2', title: 'The Grand Ballroom', line: 'Weddings, events and Christmas Across Asia' },
    { lv: '1', title: "The Kids' Club", line: 'Arts & crafts, indoor playground, games' },
    { lv: 'G', title: 'Lobby Lounge · The Restaurant', line: 'Coffee and cocktails · all-day dining' },
    { lv: 'P', title: 'White Sandy Beach Pool', line: "Kids' pool, waterslide, poolside loungers" }
  ],   // member: whose activities show under "Today" (same as the member page)
  theme: { top: '#7A1F1F', acc: '#C9A24A', pg: '#F7F3EC' },
  title: 'Welcome to<br>The Trans Resort', sub: 'Everything for your stay, in one place.',
  geo: { lat: -8.6905, lon: 115.1652 },   // live weather and sunset
  phone: '+62 361 898 1234', wa: '6281138201212',
  // Featured at the top: what the hotel is pushing (every: days of the week, 0 = Sunday; on those days it says Tonight)
  feature: { img: tr('bbq'), title: 'Rooftop BBQ', where: 'The 18th Rooftop Bar', every: [5], price: 'IDR 400,000', ask: 'Book on WhatsApp' },
  // What's on: events and activities (date: hidden once it's passed; noteUntil: the note goes after that day)
  events: [
    { img: tr('xmas'), title: 'Christmas Across Asia', line: 'Festive buffet, live choir, Santa and a kids\' corner', date: '2026-12-25', time: '12:30 – 3:30pm', where: 'The Grand Ballroom',
      price: 'IDR 1,000,000++ per person\nIDR 350,000++ per child', note: '20% off when you book by 15 December', noteUntil: '2026-12-15', ask: 'Book on WhatsApp' },
    { img: tr('braids'), title: 'Hair braiding for kids', line: 'Colourful braids at The Kids\' Club', price: 'From IDR 450,000',
      book: 'Book ahead at The Kids\' Club or Front Office, or press the star key on your room phone' }
  ],
  // Plan an event: the sales section. Each one asks the date + guest count, then opens WhatsApp to the events team (wa; empty = the hotel's main WhatsApp)
  plan: { label: 'Plan an event with us', wa: '',
    hero: { img: tr('wedding'), tag: 'Weddings', title: 'Your wedding at The Trans', line: 'Ballroom, rooftop and garden weddings, planned with you by our wedding team', btn: 'Talk to our wedding team', what: 'a wedding', sheet: 'Plan your wedding' },
    kinds: [
      { img: tr('ballroom'), title: 'Corporate & meetings', line: 'Ballroom, meeting rooms, team dinners', what: 'a corporate event', sheet: 'Plan your corporate event' },
      { img: tr('18lounge'), title: 'Birthday party', line: 'Rooftop or private dining', what: 'a birthday party', sheet: 'Plan your birthday party' },
      { img: tr('kids'), title: "Kids' party", line: "Games, cake and The Kids' Club", what: "a kids' party", sheet: "Plan your kids' party" },
      { img: tr('18couple'), title: 'Anniversary', line: 'A private table for two', what: 'an anniversary', sheet: 'Plan your anniversary' },
      { img: tr('courtyard'), title: 'Family gathering', line: 'Reunions and get-togethers', what: 'a family gathering', sheet: 'Plan your family gathering' },
      { title: 'Your own idea', line: 'We\'ll make it happen', what: 'an event', sheet: 'Plan your event' }
    ],
    guests: ['Under 20', '20 – 50', '50 – 100', '100 – 300', '300+'] },
  // Open today: the tiles. Tap one for its own page (photo, hours, what's there, offers, ask button).
  open: [
    { name: 'Beach Pool', img: tr('pool'), opens: '07:00', closes: '19:00', title: 'White Sandy Beach Pool', line: 'Family beach pool',
      chips: ['Imported Australian sand', "Kids' pool", 'Waterslide', 'Poolside loungers'] },
    { name: "Kids' Club", img: tr('kids'), opens: '09:00', closes: '17:00', title: "The Kids' Club", ev: 1,
      chips: ['Arts & crafts', 'Indoor playground', "Children's library", 'Multimedia games', 'Air hockey'] },
    { name: 'Fitness Center', img: tr('gym'), opens: '06:00', closes: '19:00', title: 'The Fitness Center',
      chips: ['Life Fitness equipment', 'Personal training', 'Yoga rooms', 'Sauna', 'Steam room', 'Whirlpool'],
      mem: { label: 'Live in Bali? Gym membership', price: 'IDR 1,000,000++', unit: 'per person', wa: '',   // wa: the gym's own WhatsApp (button shows once it's set)
        items: [{ ic: 'gym', text: 'Gym (Life Fitness) and yoga rooms' }, { ic: 'steam', text: 'Steam room, sauna, plunge pool and whirlpool' }, { ic: 'swim', text: 'Main pool, free towels, free parking' },
          { ic: 'food', hl: '20% off', text: 'restaurants and bars' }, { ic: 'leaf', hl: '20% off', text: 'The Spa' }] } },
    { name: 'The Spa', img: tr('spa'), opens: '09:00', closes: '21:00', title: 'The Spa', offer: 0, ask: 'Book on WhatsApp' },   // offer: shows that leisure offer inside
    { name: '18th Rooftop', img: tr('18sunset'), opens: '17:00', closes: '23:00', title: 'The 18th Rooftop Bar', line: 'Sunset drinks above Seminyak', chips: ['Sunset views', 'Cocktails', 'Rooftop BBQ Fridays'], ask: 'Book a table' },
    { name: 'The Restaurant', img: tr('restoroom'), opens: '06:30', closes: '23:00', title: 'The Restaurant', line: 'All-day dining by the pool', chips: ['Breakfast', 'Lunch', 'Dinner'], ask: 'Book a table' },
    { name: 'Lobby Lounge', img: tr('llroom'), opens: '11:00', closes: '19:00', title: 'The Lobby Lounge', line: 'Coffee, tea and cocktails', chips: ['Coffee', 'Afternoon tea', 'Cocktails'] }
  ],
  offers: [
    { img: tr('spaoffer'), title: 'A Private Celebration of Love', line: 'Rose-petal Jacuzzi at The Spa', price: 'IDR 4,000,000++ per couple' },
    { img: tr('studio'), title: 'Trans Studio Bali', line: '16+ rides, 4 shows, 5 zones', price: 'Save up to 30% on tickets' }
  ],
  cards: [
    { label: 'Resort activities', img: tr('yoga'), pos: '50% 85%', title: 'Things to do', chips: ['Mini golf', 'Pool games', 'Aerobics', 'Cooking experiences', 'Table tennis', 'Outdoor movie nights'], ask: 'Ask reception on WhatsApp' }
  ],
  more: [
    { ic: 'van', title: 'Shuttle service', line: 'To Potato Head and Seminyak Square', act: 'call' },
    { ic: 'bag', title: 'ARSA Boutique', line: 'Indonesian crafts, textiles and gifts', opens: '09:00', closes: '21:00' },
    { ic: 'heart', title: 'Partner privileges', line: 'Guest offers at dining venues and attractions' },
    { ic: 'boat', title: 'The Trans Luxury Yacht', line: 'Private charter · 2 suites, 8 cabins, up to 20 guests' }
  ]
};
// The Trans Luxury Hotel Surabaya (19 Nov): photo tiles at the top, a lift-style floor guide, no keyring box (the members app is sold separately)
const s2 = n => '/demo-guest/p-sby2-' + n + '.jpg', s3 = n => '/demo-guest/p-sby3-' + n + '.jpg';
G.surabaya = {
  brand: 'The Trans Luxury Hotel Surabaya', logo: '/demo-guest/p-sby-logo-w.png', icon: '/demo-guest/p-sby-icon', appName: 'The Trans', memberName: 'Trans Members', inviteBy: 'Trans', company: '602ddfb1-4e30-4925-beb9-4513562864a9',   // the name under the icon on the phone - one app: guide now, member card later (Alex, 12 Dec)
  member: 'T6RSBY', noJoin: true /* 16 Dec: guide only over Christmas - membership from January */, noToday: true /* 16 Dec: 'Today at' was demo activities - off until Trans send real ones */, nokey: true, short: 'The Trans Surabaya', tz: 'Asia/Jakarta', city: 'Surabaya' /* doorstep cards open Google Maps */, rooms: true /* Rooms & Suites: the same rooms as the members app (T6RSBY) */,   // Surabaya is on Jakarta time (1 hour behind Bali)
  theme: { top: '#1C1C1E', acc: '#C9A96E', pg: '#ECE9E4' },
  title: 'Welcome to<br>The Trans Surabaya', sub: 'Everything for your stay, one tap away.',
  geo: { lat: -7.3389, lon: 112.7303 },
  phone: '+62 31 3000 8888', wa: '6281118888055',
  // tiles: photo buttons at the top. go: a place page (open:<n>), a section (#id), or wa (ask us)
  tiles: [
    { label: 'Sky Beach Club - 28th Level', ic: 'umb', img: s2('pool-day'), go: 'open:0' }, { label: 'Sky Beach Club - 27th Level', ic: 'wine', img: '/demo-guest/p-sby-skylounge.jpg', go: 'open:1' }, { label: 'Grand Restaurant', ic: 'food', img: s3('grand-chandelier'), go: 'open:2' },
    { label: 'The Lounge', ic: 'cup', img: s3('lounge2'), go: 'open:3' }, { label: 'The Spa', ic: 'leaf', img: s3('spa'), go: 'open:4' }, { label: 'Wet Relaxation Area', ic: 'steam', img: s3('wet'), go: 'open:5' },
    { label: 'Fitness & Movement Zone', ic: 'gym', img: s3('gym'), go: 'open:6' }, { label: 'Beauty Salon', ic: 'scis', img: s3('salon'), go: 'open:7' }, { label: 'Kids Club', ic: 'smile', img: s3('kids'), go: 'open:8' },
    { label: 'Festive Highlights', ic: 'cal', img: s2('fireworks'), go: '#whatson' }, { label: 'Snow World', ic: 'snow', img: s3('snowworld'), go: '#nearby' }, { label: 'Ask us', ic: 'bub', logo: '/demo-guest/p-sby-logo-gold.png', go: 'wa' }
  ],
  teaser: { tag: 'Coming 2027', title: 'Trans Members', line: 'Membership with perks across the hotel.', btn: 'Be the first to know', img: '/demo-guest/p-sby-logo-gold.png', card: '/demo-guest/p-sby-member-card.png' },   // Robbie 17 Dec: no data taken, just save + alerts
  // floors: the lift panel (demo levels)
  floors: [   // Trans wording, as given (Robbie 17 Dec)
    { lv: '28', title: 'Sky Beach Club - 28th level', line: 'Infinity Pool · Sunbeds · Sunset Bar' },
    { lv: '27', title: 'Sky Beach Club - 27th level', line: 'Sky dining over the city' },
    { lv: '6', title: 'The Wellness', line: 'The Spa · Beauty Salon · Kids\u00a0Club\nFitness & Movement Zone · Wet\u00a0Relaxation\u00a0Area' },
    { lv: '5', title: 'Boardrooms', line: 'Meetings and Private Events' },
    { lv: '3', title: 'Grand Ballroom', line: 'Weddings and Gala Dinners' },
    { lv: '2', title: 'Iconic Ballroom & Boardrooms', line: 'Private Celebrations and Exclusive Gatherings' },
    { lv: '1', title: 'Grand Restaurant', line: 'Breakfast and International Buffet' },
    { lv: 'G', title: 'The Lounge', line: 'Coffee, Light Bites and Refreshments' }
  ],
  events: [
    { img: s2('fireworks'), off: '2027-01-01', title: 'Fireworks Party & BBQ Dinner', line: 'Count down to midnight with DJ Katty Butterfly', date: '2026-12-31', time: '8pm – 1am', where: 'Sky Beach Club - 28th level', price: 'IDR 999,000++ per person', ask: 'Book on WhatsApp', wa: '6281118888065' },
    { img: s2('takehome'), pos: 'center top', off: '2026-12-26', title: 'Christmas Dinner & Brunch', line: 'Christmas Eve dinner, Christmas Day brunch and dinner', date: '2026-12-24', time: '6 – 9pm', where: 'Grand Restaurant', price: 'IDR 588,000++ per person', ask: 'Book on WhatsApp', wa: '6281130116021' },
    { img: s2('cocktail-centre'), pos: 'center top', off: '2026-12-26', title: 'Christmas Dinner at the Sky Beach Club', line: 'Indoors on the 27th level', date: '2026-12-25', time: 'From 6pm', where: 'Sky Beach Club - 27th level', price: 'From IDR 488,000++ per person', ask: 'Book on WhatsApp', wa: '6281118888065' },
    { img: s2('nye-table'), off: '2027-01-01', title: "The New Year's Table", line: 'Buffet, seafood, carvery and the countdown', date: '2026-12-31', time: '7pm – midnight', where: 'Grand Restaurant', price: 'IDR 628,000++ per person', ask: 'Book on WhatsApp', wa: '6281130116021' },
    { img: '/demo-guest/p-sby2-gift-lunch2.jpg', fit: 'top', off: '2027-01-01', title: 'Christmas Gift Exchange Lunch', line: 'A festive lunch with a gift exchange', where: 'Grand Restaurant', price: 'IDR 488,000++ per person · buy 1 get 1 free', ask: 'Book on WhatsApp', wa: '6281130116021' }
  ],
  plan: { label: 'Plan an event with us', wa: '',
    hero: { img: '/demo-guest/p-sby-wedding2.jpg', tag: 'Weddings', title: 'Your wedding at The Trans', line: 'From intimate ceremonies to the Grand Ballroom', btn: 'Talk to our wedding team', what: 'a wedding', sheet: 'Plan your wedding' },
    kinds: [
      { img: s3('boardroom'), title: 'Corporate & meetings', line: 'Levels 2 and 5', what: 'a corporate event', sheet: 'Plan your corporate event' },
      { img: s3('iconic-ballroom'), title: 'Celebrations', line: 'The Iconic Ballroom', what: 'a celebration', sheet: 'Plan your celebration' },
      { img: s3('ballroom-wedding'), title: 'Gala dinner', line: 'The Grand Ballroom', what: 'a gala dinner', sheet: 'Plan your gala dinner' },
      { img: '/demo-guest/p-sby-skylounge.jpg', title: 'Birthday dinner', line: 'Sky Beach Club - 27th level', what: 'a birthday dinner', sheet: 'Plan your birthday dinner' },
      { img: s3('kids'), title: "Kids' party", line: 'Games and cake', what: "a kids' party", sheet: "Plan your kids' party" },
      { title: 'Your own idea', line: 'We\'ll make it happen', what: 'an event', sheet: 'Plan your event' }
    ],
    guests: ['Under 20', '20 – 50', '50 – 100', '100 – 300', '300+'] },
  // open: each tile's own page (photo, hours, what's there)
  open: [
    { photos: [s2('pool-sunset'), s3('pool-cabanas'), s2('umbrella'), s2('dive'), s2('cocktail-sunset'), '/demo-guest/p-sby-beachclub.jpg'], know: ['A sand beach on the rooftop, with sand from Australia', 'Water slide for kids and adults (weight limit applies)', 'Poolside bar'], find: { where: 'Level 28, the rooftop', how: 'Take the lift from the lobby to level 28' }, name: 'Sky Beach Club', menu: 'https://online.fliphtml5.com/TLHSurabaya/MENU-SKY-BEACH-CLUB-LV-28/', wa: '6281118888065', img: s2('pool-day'), opens: '12:00', closes: '00:00', title: 'Sky Beach Club - 28th level', line: 'The highest beach club in Indonesia, a resort-style escape above the city', ask: 'Book a sunbed' },
    { find: { where: 'Level 27', how: 'Take the lift from the lobby to level 27' }, name: 'Sky Lounge', menu: 'https://online.fliphtml5.com/TLHSurabaya/MENU-SKY-BEACH-CLUB/', wa: '6281118888065', img: '/demo-guest/p-sby-skylounge.jpg', opens: '12:00', closes: '00:00', title: 'Sky Beach Club - 27th level', line: 'Crafted cuisine and refined conversations above the Surabaya skyline', ask: 'Book a table' },
    { photos: [s2('grand-resto'), s2('resto-window'), s2('breakfast'), s2('indo-dishes'), s2('chinese-fish'), s2('xmas-grand')], know: ['Breakfast buffet daily, 6–10am', 'Kids 6 and under eat breakfast free'], find: { where: 'Level 1', how: 'Take the lift from the lobby to level 1' }, name: 'Grand Restaurant', menu: 'https://online.fliphtml5.com/TLHSurabaya/GRAND-RESTAURANT-MENU/', wa: '6281130116021', img: s3('grand-chandelier'), opens: '06:00', closes: '23:00', title: 'Grand Restaurant', line: 'International and Asian cuisine, inspired by the seasons', ask: 'Book a table' },
    { photos: [s3('lounge-bar'), s3('lounge-stair'), s2('hightea'), s2('tea-close'), s2('coffee'), '/demo-guest/p-sby-lounge.jpg'], find: { where: 'Ground floor', how: 'By the lobby' }, name: 'The Lounge', img: s3('lounge2'), opens: '08:00', closes: '22:00', title: 'The Lounge', line: 'Artisanal coffee, light bites and curated refreshments at the heart of the hotel' },
    { know: ['Please book ahead', "Couple's treatment room", 'Aromatherapy, scrubs, facials, reflexology and nails'], find: { where: 'Level 6', how: 'Take the lift from the lobby to level 6' }, name: 'Spa', img: s3('spa'), opens: '10:00', closes: '22:00', title: 'The Spa', line: "Rejuvenating treatments to relax, unwind and restore balance", link: { label: 'See treatments', url: 'https://online.fliphtml5.com/TLHSurabaya/The-SPA-Booklet/' }, ask: 'Book a treatment' },
    { know: ['Steam room, sauna and jacuzzi'], find: { where: 'Level 6', how: 'Take the lift from the lobby to level 6' }, name: 'Sauna & steam', img: s3('wet'), opens: '06:00', closes: '22:00', title: 'Wet Relaxation Areas', line: 'Slow down, release tension and reset your senses' },
    { know: ['Technogym equipment', 'Views over the city'], find: { where: 'Level 6', how: 'Take the lift from the lobby to level 6' }, name: 'Gym', img: s3('gym'), opens: '06:00', closes: '22:00', title: 'Fitness & Movement Zone', line: 'Strength training, Pilates, yoga and mobility, with views over the city' },
    { know: ['By Irwan Team Hair Design', 'Please book ahead'], find: { where: 'Level 6', how: 'Take the lift from the lobby to level 6' }, name: 'Beauty Salon', img: s3('salon'), opens: '10:00', closes: '22:00', title: 'Beauty Salon', line: "With Irwan Team Hair Design, Jakarta's pioneering salon", ask: 'Book an appointment' },
    { know: ['Free for hotel guests'], find: { where: 'Level 6', how: 'Take the lift from the lobby to level 6' }, name: 'Kids Club', img: s3('kids'), opens: '08:00', closes: '20:00', title: 'Kids Club', line: 'Creativity and adventure in every moment' }
  ],
  offersTitle: 'Stay & Leisure Offers',   // Robbie 17 Dec
  offers: [
    { img: '/demo-guest/p-sby-holiday-fam.jpg', off: '2027-01-17', title: 'Holiday at Trans', line: "Family stay with breakfast, Sky Beach Club and kids' activities", price: 'From IDR 1,888,000++ / night',
      page: { img: '/demo-guest/p-sby-holiday-fam-wide.jpg', line: 'Per room, per night. Book and stay 19 Dec 2026 – 16 Jan 2027.',
        incl: ['Buffet breakfast for 2 adults + 2 kids at Grand Restaurant', 'Sky Beach Club: pool, a free coconut and truffle fries', '20-minute head and shoulder massage for 2', 'Festive kids activities: bouncy castle, arcade games, magic clown, animal mask making'],
        details: [['20% off', ['With Allo Paylater, Bank Mega Credit Card and Mega Syariah Card']], ['Good to know', ['Terms and conditions apply']]] } },   // from their poster (17 Dec)   // poster 17 Dec: booking & stay 19 Dec 2026 - 16 Jan 2027 (New Year Stay waits: 1 or 2 nights?)
    { img: '/demo-guest/p-sby-newyear.jpg', off: '2027-01-03', title: 'New Year Stay', line: "2 nights with New Year's Eve dinner and breakfast for 2", price: 'IDR 4,128,000++ / 2 nights',
      page: { img: '/demo-guest/p-sby-newyear-wide.jpg', line: 'Celebrate the arrival of 2027 with a stay and an evening of dining at Grand Restaurant. Price per room, for 2 nights.',
        incl: ['2 nights in a Premier Room', "New Year's Eve dinner at Grand Restaurant for 2 adults", 'Breakfast at Grand Restaurant for 2 adults', 'Festive amenities in your room', 'Fun family activities and access to the Kids Club', 'Fitness centre, powered by Technogym', 'Sky Beach Club: infinity pool and a free sun lounger'],
        details: [['20% off', ['With Allo Paylater']], ['Good to know', ['Terms and conditions apply']]] } },   // Alex 17 Dec (2 nights confirmed; no dates shown)
    { img: s2('hampers'), title: 'Festive hampers', line: 'Cookies, chocolates and coffee in a Trans gift box' }   /* '20% off until 10 December' ended (16 Dec) */,
    { img: s2('takehome'), title: 'A Feast to Take Home', line: 'Christmas dishes for your own table', price: 'From IDR 388,000++' }
  ],
  // nearby: photo cards, then a short list of further trips
  nearby: [
    { img: s3('snowworld'), title: 'Trans Snow World', line: 'Indoor snow park · 1 min walk' },
    { img: s3('mall'), title: 'Trans Icon Mall', line: 'Shopping and dining · 1 min walk' }
  ],
  trips: [['Surabaya Zoo', '10–15 min drive'], ['Kota Lama Surabaya', '18–25 min drive'], ['Tugu Pahlawan', '25 min drive']]
};
// One-app hotels (Robbie 12 Dec): a guide with company: '<Mavis company id>' is ALSO that hotel's members app.
// Member links (/k/CODE) for that company open inside the guide, so guests only ever have one icon.
const byCompany = id => { for (const k in G) if (G[k].company && String(G[k].company) === String(id)) return k; return ''; };
const byMember = code => { for (const k in G) if (G[k].member && String(G[k].member) === String(code)) return k; return ''; };
module.exports = { get: slug => G[String(slug || '').toLowerCase()] || null, byCompany, byMember };
