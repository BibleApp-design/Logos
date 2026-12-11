const CACHE = 'logos-v13';
// ملفات النص (الكتاب عربي وإنجليزي، ملف لكل سفر، + الأجبية عربي وإنجليزي): بتتخزّن وقت التثبيت عشان التطبيق يشتغل أوفلاين من أول مرة،
// وبعدها بتتقدّم من الكاش دايمًا (لو غيّرتها زوّد رقم CACHE فوق). القائمة بتتولّد من tools/split_bible.py
const BIBLE_BOOKS = ["GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA", "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO", "ECC", "SOL", "ISA", "JER", "LAM", "EZE", "DAN", "HOS", "JOE", "AMO", "OBA", "JON", "MIC", "NAH", "HAB", "ZEP", "HAG", "ZEC", "MAL", "MAT", "MAR", "LUK", "JOH", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHI", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAM", "1PE", "2PE", "1JO", "2JO", "3JO", "JUD", "REV", "TOB", "JDT", "ESG", "P151", "WIS", "SIR", "BAR", "DAG", "1MA", "2MA"];
const DATA = ['agpeya-ar.bin', 'agpeya-en.bin', ...BIBLE_BOOKS.map(k => 'bible/' + k + '.bin'), ...BIBLE_BOOKS.map(k => 'bible-en/' + k + '.bin')];
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-1024.png', './icon-maskable-1024.png', './icon.svg', ...DATA.map(f => './' + f)];
const EXTRA_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  if (!sameOrigin && !EXTRA_HOSTS.includes(url.hostname)) return; // Firestore/Auth تتعامل مع نفسها

  // الصفحة: النت أولاً (عشان التحديثات توصل)، ولو مفيش نت من الكاش
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // ملفات البيانات (عربي وإنجليزي): من الكاش لو موجود، وإلا من النت ويتخزّن
  if (sameOrigin && DATA.some(f => url.pathname.endsWith('/' + f))) {
    e.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // باقي الملفات: من الكاش فوراً وتتحدّث في الخلفية
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
