/* K5 Dog Services · site behavior
   - Mobile menu
   - Live litters from the K5 portal (Supabase function get_public_litters)
   - Instagram strip from a Behold JSON feed, with a built-in photo fallback
   - Resource Library waitlist (Supabase table website_waitlist) */
(function () {
  'use strict';

  var CFG = window.K5_CONFIG || {};
  var IMG = '/assets/img/';

  /* ---------- helpers ---------- */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === 'text') node.textContent = attrs[key];
      else if (key === 'className') node.className = attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    (children || []).forEach(function (child) { if (child) node.appendChild(child); });
    return node;
  }

  function supabaseReady() {
    return Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
  }

  function supabaseHeaders(extra) {
    var headers = {
      apikey: CFG.SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + CFG.SUPABASE_ANON_KEY,
      'Content-Type': 'application/json'
    };
    Object.keys(extra || {}).forEach(function (key) { headers[key] = extra[key]; });
    return headers;
  }

  function formatDate(value) {
    if (!value) return '';
    var date = new Date(value + (String(value).length === 10 ? 'T12:00:00' : ''));
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  /* ---------- menu: highlight the section you're reading ---------- */
  (function () {
    var links = Array.prototype.slice.call(document.querySelectorAll('.site-nav a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('is-active'); a.removeAttribute('aria-current'); });
        var hit = byId[e.target.id];
        if (hit) { hit.classList.add('is-active'); hit.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  })();

  /* ---------- mobile menu ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.tagName === 'A') {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- live litters ---------- */
  // Photos used when the portal has no photo for a dog or litter.
  var DAM_PHOTOS = { penn: 'pennee.jpg', bail: 'bailee.jpg', myl: 'mylee.jpg', koko: 'koko.jpg', khlo: 'koko.jpg' };
  var PUPPY_PHOTOS = ['newborn-pair.jpg', 'newborn-nap.jpg', 'paws.jpg', 'newborn-held.jpg', 'newborn-dark.jpg'];
  var GROUP_LABEL = { available: 'Available to reserve', soon: 'Coming soon', planned: 'Planned' };
  var GROUP_ORDER = { available: 0, soon: 1, planned: 2 };

  var SAMPLE_LITTERS = [
    { status: 'available', dam_name: 'Pennee', sire_name: 'Stetson', born_date: null, expected_date: null, note: 'Sample litter' },
    { status: 'expecting', dam_name: 'Bailee', sire_name: 'Grizz', born_date: null, expected_date: null, note: 'Sample litter' },
    { status: 'planned', dam_name: 'KoKo', sire_name: '', born_date: null, expected_date: null, note: 'Sample litter' }
  ];

  // Maps the portal's litter status to the three website groups.
  // Statuses that mean the litter is finished return null and are hidden.
  function groupFor(status) {
    var s = String(status || '').toLowerCase();
    if (!s) return null;
    if (/(complete|closed|gone|sold out|archiv|cancel)/.test(s)) return null;
    if (/plan/.test(s)) return 'planned';
    if (/(expect|pregnan|confirm|bred|due|upcoming)/.test(s)) return 'soon';
    if (/(born|whelp|avail|nursing|reserv|open|current|active)/.test(s)) return 'available';
    return 'soon';
  }

  function damPhoto(name) {
    var key = String(name || '').toLowerCase();
    var match = Object.keys(DAM_PHOTOS).filter(function (k) { return key.indexOf(k) === 0 || key.indexOf(' ' + k) > -1; })[0];
    return match ? IMG + DAM_PHOTOS[match] : null;
  }

  function parentCircle(name, photo, role) {
    var circle = el('div', { className: 'parent', title: role + ': ' + (name || 'to be announced') });
    if (photo) {
      var img = el('img', { src: photo, alt: role + ' ' + (name || ''), loading: 'lazy' });
      img.addEventListener('error', function () {
        circle.textContent = name ? name.trim().charAt(0).toUpperCase() : '?';
      });
      circle.appendChild(img);
    } else {
      circle.textContent = name ? name.trim().charAt(0).toUpperCase() : '?';
      circle.setAttribute('aria-label', role + ' ' + (name || 'to be announced'));
    }
    return circle;
  }

  function litterCard(litter, index) {
    var group = litter.group;
    var damName = litter.dam_name || 'Our girl';
    var sireName = litter.sire_name || '';
    var title = sireName ? damName + ' & ' + sireName : damName + "'s litter";

    var sub = [];
    if (group === 'available' && litter.born_date) sub.push('Born ' + formatDate(litter.born_date));
    if (group === 'soon' && litter.expected_date) sub.push('Expected ' + formatDate(litter.expected_date));
    if (group === 'planned') sub.push(litter.expected_date ? 'Planned for ' + formatDate(litter.expected_date) : 'Planned pairing');
    if (litter.note) sub.push(litter.note);
    if (!sub.length) sub.push(GROUP_LABEL[group]);

    var puppyImg = litter.litter_photo_url || IMG + PUPPY_PHOTOS[index % PUPPY_PHOTOS.length];
    var damTag = 'k5' + String(damName).split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    var photoAttrs = { src: puppyImg, alt: 'Puppies from ' + title, loading: 'lazy' };
    // Instagram wins over the portal. Order of preference for the card photo:
    //   1. the post Katie pinned in the portal (instagram_pin_url)
    //   2. the newest post with this litter's own tag (instagram_tag, e.g. #k5mylee27)
    //   3. no litter tag set: the newest post tagged with the mom's name (#k5mylee)
    //   4. the portal photo; with no portal photo, the newest #k5puppies post
    var litterTag = cleanTag(litter.instagram_tag);
    var tagList = litterTag ? [litterTag] : [damTag];
    if (!litter.litter_photo_url) tagList.push('k5puppies');
    photoAttrs['data-ig-tag'] = tagList.join(' ');
    if (litter.instagram_pin_url) photoAttrs['data-ig-pin'] = litter.instagram_pin_url;

    return el('article', { className: 'litter', 'data-group': group }, [
      el('div', { className: 'litter-photo' }, [
        el('img', photoAttrs),
        el('span', { className: 'chip chip-' + group, text: GROUP_LABEL[group] })
      ]),
      el('div', { className: 'litter-body' }, [
        el('div', { className: 'parents' }, [
          parentCircle(damName, litter.dam_photo_url || damPhoto(damName), 'Mom'),
          parentCircle(sireName, litter.sire_photo_url || null, 'Dad')
        ]),
        el('div', {}, [
          el('div', { className: 'litter-name', text: title }),
          el('div', { className: 'litter-sub', text: sub.join(' · ') })
        ])
      ])
    ]);
  }

  var litterGrid = document.getElementById('litter-grid');
  var litterNote = document.getElementById('litter-note');
  var activeFilter = 'all';
  var litters = [];

  function renderLitters() {
    if (!litterGrid) return;
    litterGrid.textContent = '';
    var shown = litters.filter(function (l) { return activeFilter === 'all' || l.group === activeFilter; });
    if (!shown.length) {
      var message = litters.length
        ? 'Nothing in this group right now. Check the other tabs, or join the waitlist to hear first.'
        : 'New litters are announced here first. Apply now to join the waitlist and we\'ll reach out when one is on the way.';
      litterGrid.appendChild(el('p', { className: 'litter-empty', text: message }));
      return;
    }
    shown.forEach(function (litter, i) { litterGrid.appendChild(litterCard(litter, i)); });
    applyTags(litterGrid);
  }

  function setLitters(rows, isSample) {
    litters = (rows || [])
      .map(function (row) { return Object.assign({}, row, { group: groupFor(row.status) }); })
      .filter(function (row) { return row.group; })
      // Katie's website_order (1, 2, 3…) comes first; unnumbered litters follow, grouped by status.
      .sort(function (a, b) {
        var ao = a.website_order == null ? Infinity : Number(a.website_order);
        var bo = b.website_order == null ? Infinity : Number(b.website_order);
        if (ao !== bo) return ao - bo;
        return GROUP_ORDER[a.group] - GROUP_ORDER[b.group];
      });
    if (litterNote) {
      litterNote.textContent = isSample
        ? 'Sample litters shown for preview. Live litters come from the K5 portal.'
        : 'Updated automatically from the K5 portal.';
    }
    renderLitters();
  }

  function loadLitters() {
    if (!litterGrid) return;
    if (!supabaseReady()) {
      setLitters(CFG.SHOW_SAMPLE_LITTERS ? SAMPLE_LITTERS : [], CFG.SHOW_SAMPLE_LITTERS);
      return;
    }
    fetch(CFG.SUPABASE_URL + '/rest/v1/rpc/get_public_litters', {
      method: 'POST',
      headers: supabaseHeaders(),
      body: '{}'
    })
      .then(function (res) { if (!res.ok) throw new Error('litters ' + res.status); return res.json(); })
      .then(function (rows) {
        if ((!rows || !rows.length) && CFG.SHOW_SAMPLE_LITTERS) setLitters(SAMPLE_LITTERS, true);
        else setLitters(rows, false);
      })
      .catch(function () { setLitters(CFG.SHOW_SAMPLE_LITTERS ? SAMPLE_LITTERS : [], CFG.SHOW_SAMPLE_LITTERS); });
  }

  document.querySelectorAll('.filter').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeFilter = btn.getAttribute('data-filter');
      document.querySelectorAll('.filter').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderLitters();
    });
  });

  /* ---------- Instagram strip ---------- */
  var FALLBACK_POSTS = ['katie-nose', 'newborn-held', 'nursing', 'two-goldens', 'newborn-dark', 'katie-outdoor', 'paws', 'newborn-pair']
    .map(function (name) {
      return { image: IMG + name + '.jpg', full: IMG + name + '.jpg', link: 'https://www.instagram.com/the.doggie.doula', video: null, isReel: false, caption: '' };
    });

  var igStrip = document.getElementById('ig-strip');
  var dialog = document.getElementById('ig-dialog');
  var dialogMedia = document.getElementById('ig-dialog-media');
  var dialogLink = document.getElementById('ig-dialog-link');

  function openPost(post) {
    if (!dialog || typeof dialog.showModal !== 'function') { window.open(post.link, '_blank', 'noopener'); return; }
    dialogMedia.textContent = '';
    if (post.video) {
      dialogMedia.appendChild(el('video', { src: post.video, poster: post.full, controls: '', autoplay: '', playsinline: '' }));
    } else {
      dialogMedia.appendChild(el('img', { src: post.full, alt: post.caption || 'Instagram post from @the.doggie.doula' }));
    }
    dialogLink.href = post.link;
    dialog.showModal();
  }

  if (dialog) {
    document.getElementById('ig-dialog-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('close', function () { dialogMedia.textContent = ''; });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
  }

  function postTile(post) {
    var tile = el('button', { type: 'button', className: 'ig-tile', 'aria-label': post.isReel ? 'Play Reel' : 'Open post' }, [
      el('img', { src: post.image, alt: post.caption ? post.caption.slice(0, 120) : 'Instagram post from @the.doggie.doula', loading: 'lazy' })
    ]);
    if (post.isReel || post.video) {
      var badge = el('span', { className: 'reel', 'aria-hidden': 'true' });
      badge.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>Reel';
      tile.appendChild(badge);
    }
    tile.addEventListener('click', function () { openPost(post); });
    return tile;
  }

  function renderPosts(container, posts) {
    if (!container) return;
    container.textContent = '';
    posts.forEach(function (post) { container.appendChild(postTile(post)); });
  }

  function cleanTag(tag) {
    return String(tag || '').replace(/^#/, '').trim().toLowerCase();
  }

  // Reads a Behold v2 JSON feed: { posts: [{ permalink, mediaType, mediaUrl, thumbnailUrl, sizes, isReel, caption, hashtags }] }
  function fromBehold(data) {
    var posts = Array.isArray(data) ? data : (data && data.posts) || [];
    return posts.map(function (p) {
      var sizes = p.sizes || {};
      var medium = (sizes.medium && sizes.medium.mediaUrl) || (sizes.small && sizes.small.mediaUrl);
      var large = (sizes.large && sizes.large.mediaUrl) || (sizes.full && sizes.full.mediaUrl);
      var isVideo = p.mediaType === 'VIDEO';
      var still = medium || p.thumbnailUrl || (isVideo ? null : p.mediaUrl);
      var tags = Array.isArray(p.hashtags) && p.hashtags.length
        ? p.hashtags
        : (String(p.caption || '').match(/#[\w]+/g) || []);
      return {
        image: still,
        full: large || still,
        link: p.permalink || 'https://www.instagram.com/the.doggie.doula',
        video: isVideo && p.mediaUrl ? p.mediaUrl : null,
        isReel: Boolean(p.isReel) || isVideo,
        caption: p.prunedCaption || p.caption || '',
        tags: tags.map(cleanTag)
      };
    }).filter(function (p) { return p.image; });
  }

  /* Tag placement
     Any element on the page can ask for Instagram posts by hashtag:
       <img data-ig-tag="k5whelping">          shows the newest post tagged #k5whelping
       <img data-ig-tag="k5pennee k5puppies">  tries #k5pennee first, then #k5puppies
       <div data-ig-strip="k5tips">           fills a scrolling strip with every #k5tips post
     Several images asking for the same tag get the newest, the next newest, and so on.
     If no post has the tag yet, the built-in photo stays. */
  var igPosts = [];

  function postsWith(tag) {
    var t = cleanTag(tag);
    return igPosts.filter(function (p) { return p.tags.indexOf(t) > -1; });
  }

  // "https://www.instagram.com/reel/ABC123/?igsh=..." -> "abc123"
  function postCode(url) {
    var m = String(url || '').match(/instagram\.com\/(?:[^\/]+\/)?(?:p|reel|reels|tv)\/([^\/?#]+)/i);
    return m ? m[1].toLowerCase() : '';
  }

  function showPost(img, post) {
    img.src = post.full || post.image;
    img.removeAttribute('srcset');
    if (post.caption) img.alt = post.caption.slice(0, 120);
  }

  function applyTags(root) {
    if (!igPosts.length) return;
    var scope = root || document;
    var used = {};
    scope.querySelectorAll('img[data-ig-tag], img[data-ig-pin]').forEach(function (img) {
      var pin = postCode(img.getAttribute('data-ig-pin'));
      if (pin) {
        var pinned = igPosts.filter(function (p) { return postCode(p.link) === pin; })[0];
        if (pinned) { showPost(img, pinned); return; }
      }
      var wanted = (img.getAttribute('data-ig-tag') || '').split(/\s+/).filter(Boolean);
      for (var i = 0; i < wanted.length; i++) {
        var key = cleanTag(wanted[i]);
        var matches = postsWith(key);
        var n = used[key] || 0;
        if (matches[n]) {
          used[key] = n + 1;
          showPost(img, matches[n]);
          return;
        }
      }
    });
    scope.querySelectorAll('[data-ig-strip]').forEach(function (strip) {
      var matches = postsWith(strip.getAttribute('data-ig-strip'));
      if (matches.length) renderPosts(strip, matches);
    });
  }

  function loadInstagram() {
    if (!igStrip) return;
    renderPosts(igStrip, FALLBACK_POSTS);
    if (!CFG.INSTAGRAM_FEED_URL) return;
    fetch(CFG.INSTAGRAM_FEED_URL)
      .then(function (res) { if (!res.ok) throw new Error('feed ' + res.status); return res.json(); })
      .then(function (data) {
        igPosts = fromBehold(data);
        var hide = cleanTag(CFG.INSTAGRAM_HIDE_TAG || 'k5hide');
        var latest = igPosts.filter(function (p) { return p.tags.indexOf(hide) === -1; })
          .slice(0, CFG.INSTAGRAM_POST_COUNT || 10);
        if (latest.length) renderPosts(igStrip, latest);
        applyTags(document);
      })
      .catch(function () { /* keep the built-in photos */ });
  }

  /* ---------- waitlist ---------- */
  var form = document.getElementById('waitlist');
  var statusEl = document.getElementById('wl-status');
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = document.getElementById('wl-email');
      var email = (input.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        statusEl.textContent = 'Please enter a valid email address.';
        input.focus();
        return;
      }
      if (!supabaseReady()) {
        window.location.href = 'mailto:katie@k5dogservices.com?subject=Resource%20Library%20waitlist&body=' + encodeURIComponent('Please add ' + email + ' to the waitlist.');
        return;
      }
      statusEl.textContent = 'Adding you…';
      fetch(CFG.SUPABASE_URL + '/rest/v1/website_waitlist', {
        method: 'POST',
        headers: supabaseHeaders({ Prefer: 'return=minimal' }),
        body: JSON.stringify({ email: email, interest: 'resource_library', source: 'website' })
      })
        .then(function (res) {
          if (!res.ok && res.status !== 409) throw new Error('waitlist ' + res.status);
          form.reset();
          statusEl.textContent = "You're on the list! We'll email you when the library opens.";
        })
        .catch(function () {
          statusEl.textContent = 'Something went wrong. Please email katie@k5dogservices.com and we\'ll add you.';
        });
    });
  }

  loadLitters();
  loadInstagram();
})();
