/* =========================================================
   くるっくstudio — main.js
   ライブラリ不要。file:// で直接開いても動くよう、
   ES Modules ではなく通常のスクリプトで構成しています。
   ========================================================= */
(function () {
  'use strict';

  var D = window.FS_DATA;
  var SIZE = window.FS_IMG_SIZE || {};
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- helpers ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function storage(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }
  function lockScroll(on) { document.body.classList.toggle('is-locked', on); }
  var WORK_IMG = 'assets/img/works/';
  function imgSize(file) { return SIZE[file] || [1440, 900]; }
  function catLabel(id) {
    for (var i = 0; i < D.CATEGORIES.length; i++) if (D.CATEGORIES[i].id === id) return D.CATEGORIES[i].label;
    return id;
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* =========================================================
     Theme
     ========================================================= */
  var themeBtn = $('.theme-toggle');
  function syncThemeBtn() {
    var dark = root.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.setAttribute('aria-label', dark ? 'ライトモードに切り替え' : 'ダークモードに切り替え');
  }
  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    storage('ks-theme', next);
    syncThemeBtn();
  });
  syncThemeBtn();

  /* =========================================================
     Mobile menu
     ========================================================= */
  var menuBtn = $('.menu-toggle');
  var nav = $('#global-nav');
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    nav.classList.toggle('is-open', open);
    document.querySelector('.header').classList.toggle('is-menu-open', open);
    lockScroll(open);
    if (open) { var first = $('.nav__link', nav); if (first) first.focus(); }
  }
  menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a') && nav.classList.contains('is-open')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); }
  });
  window.matchMedia('(min-width: 1080px)').addEventListener('change', function (m) { if (m.matches && nav.classList.contains('is-open')) setMenu(false); });

  /* =========================================================
     Scroll: header state / progress / to-top
     ========================================================= */
  var header = $('.header');
  var toTop = $('.to-top');
  var lastY = window.scrollY;
  var ticking = false;
  function onScroll() {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    root.style.setProperty('--progress', p.toFixed(4));
    header.classList.toggle('is-scrolled', y > 24);
    var hide = y > 480 && y > lastY + 4 && !nav.classList.contains('is-open');
    if (hide) header.classList.add('is-hidden');
    else if (y < lastY - 4 || y < 480) header.classList.remove('is-hidden');
    toTop.classList.toggle('is-visible', y > window.innerHeight * 0.8);
    lastY = y;
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();
  // フォーカス移動でヘッダーが隠れたままにならないように
  header.addEventListener('focusin', function () { header.classList.remove('is-hidden'); });

  toTop.addEventListener('click', function (e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    var logo = $('.logo'); if (logo) logo.focus({ preventScroll: true });
  });

  /* =========================================================
     Works
     ========================================================= */
  var grid = $('#works-grid');
  var catsEl = $('#filter-cats');
  var techWrap = $('#filter-tech');
  var state = { cat: 'all', tech: null };

  function shotSize(f) { return imgSize(f); }
  function isMobileShot(f) { var s = shotSize(f); return s[1] > s[0] * 1.3; }

  function workCard(w) {
    var media = '<img src="' + WORK_IMG + w.id + '-cover-800.webp" srcset="' + WORK_IMG + w.id + '-cover-800.webp 800w, ' + WORK_IMG + w.id + '-cover-1600.webp 1600w" sizes="(min-width: 1100px) 50vw, (min-width: 760px) 50vw, 100vw" width="1600" height="1000" alt="' + esc(w.coverAlt || (w.title + 'のトップ画面')) + '" loading="lazy" decoding="async">';
    return '<li class="work' + (w.featured ? ' work--featured' : '') + '" data-id="' + w.id + '" data-cat="' + w.category + '">' +
      '<a class="work__link" href="#works/' + w.id + '" aria-label="' + esc(w.title + '（' + w.titleJa + '）の詳細を見る') + '">' +
        '<div class="work__media">' + media +
          '<span class="work__cat">' + esc(catLabel(w.category)) + '</span>' +
        '</div>' +
        '<p class="work__industry"><span class="work__kind">コンセプト作品</span>' + (w.industry ? '想定業種：' + esc(w.industry) : '') + '</p>' +
        '<div class="work__body">' +
          '<span class="work__no">' + w.no + '</span>' +
          '<h3 class="work__title">' + esc(w.title) + '<small>' + esc(w.titleJa) + '</small></h3>' +
          '<span class="work__year">' + esc(w.year) + '</span>' +
          '<p class="work__summary">' + esc(w.summary) + '</p>' +
          '<ul class="work__tags">' + w.stack.slice(0, 5).map(function (s) { return '<li class="tag">' + esc(s) + '</li>'; }).join('') + '</ul>' +
          '<span class="work__more">詳しく見る<span aria-hidden="true">→</span></span>' +
        '</div>' +
      '</a></li>';
  }

  grid.innerHTML = D.WORKS.map(workCard).join('');
  $('#works-total').textContent = D.WORKS.length;
  $$('[data-count="works"]').forEach(function (el) { el.textContent = D.WORKS.length; });

  function matches(w) {
    return (state.cat === 'all' || w.category === state.cat) &&
      (!state.tech || w.stack.indexOf(state.tech) !== -1);
  }

  function renderCats() {
    catsEl.innerHTML = D.CATEGORIES.map(function (c) {
      var n = D.WORKS.filter(function (w) {
        return (c.id === 'all' || w.category === c.id) && (!state.tech || w.stack.indexOf(state.tech) !== -1);
      }).length;
      return '<button type="button" class="chip" data-cat="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' +
        esc(c.label) + '<span class="chip__count">' + n + '</span></button>';
    }).join('');
  }

  function applyFilter(animate) {
    var shown = 0;
    D.WORKS.forEach(function (w) {
      var li = grid.querySelector('[data-id="' + w.id + '"]');
      var ok = matches(w);
      li.classList.toggle('is-hiding', !ok);
      li.classList.remove('is-enter');
      if (ok) {
        shown++;
        if (animate && !reduceMotion) { void li.offsetWidth; li.classList.add('is-enter'); li.style.animationDelay = (shown - 1) * 0.05 + 's'; }
        li.classList.add('is-in');
      }
    });
    $('#works-count').textContent = shown;
    $('#works-empty').hidden = shown !== 0;
    techWrap.hidden = !state.tech;
    if (state.tech) $('#filter-tech-name').textContent = state.tech;
    renderCats();
  }

  catsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]');
    if (!b) return;
    state.cat = b.getAttribute('data-cat');
    applyFilter(true);
    var again = catsEl.querySelector('[data-cat="' + state.cat + '"]');
    if (again) again.focus();
  });
  $('#filter-tech-clear').addEventListener('click', function () {
    state.tech = null;
    applyFilter(true);
    var cur = catsEl.querySelector('[aria-pressed="true"]'); if (cur) cur.focus();
  });
  applyFilter(false);

  /* =========================================================
     Work detail dialog (#works/<id> で直接開ける)
     ========================================================= */
  var dlg = $('#work-dialog');
  var dlgBody = $('#work-dialog-body');
  var current = null;
  var lastFocus = null;

  function findWork(id) {
    for (var i = 0; i < D.WORKS.length; i++) if (D.WORKS[i].id === id) return i;
    return -1;
  }

  function list(items) {
    return '<ul class="wd__list">' + items.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
  }

  function renderDetail(w, idx) {
    var prev = D.WORKS[(idx - 1 + D.WORKS.length) % D.WORKS.length];
    var next = D.WORKS[(idx + 1) % D.WORKS.length];
    var s0 = shotSize(w.shots[0][0]);
    var hero = '<button type="button" class="wd__hero" data-zoom="0" aria-label="' + esc(w.title + '：' + w.shots[0][1] + 'を拡大表示') + '">' +
      '<img src="' + WORK_IMG + w.shots[0][0] + '" width="' + s0[0] + '" height="' + s0[1] + '" alt="' + esc(w.title + '：' + w.shots[0][1]) + '">' +
      '<span class="zoom-hint" aria-hidden="true">クリックで拡大</span></button>';

    // 画面：PC とスマートフォンを分けて並べる
    function thumb(sh, i) {
      var s = shotSize(sh[0]), mobile = isMobileShot(sh[0]);
      return '<li><button type="button" class="wd__thumb' + (mobile ? ' is-mobile' : '') + '" data-zoom="' + i + '" aria-label="' + esc(sh[1] + 'を拡大表示') + '">' +
        '<img src="' + WORK_IMG + sh[0] + '" width="' + s[0] + '" height="' + s[1] + '" alt="' + esc(w.title + '：' + sh[1]) + '" loading="lazy" decoding="async"></button>' +
        '<p class="wd__cap">' + esc(sh[1]) + '</p></li>';
    }
    var pcs = [], sps = [];
    w.shots.forEach(function (sh, i) { if (i === 0) return; (isMobileShot(sh[0]) ? sps : pcs).push(thumb(sh, i)); });
    var gallery = '';
    if (pcs.length) gallery += '<h4 class="wd__h4">' + (w.category === 'game' ? 'ビジュアル' : 'PC') + '</h4><ul class="wd__gallery">' + pcs.join('') + '</ul>';
    if (sps.length) gallery += '<h4 class="wd__h4">スマートフォン</h4><ul class="wd__gallery wd__gallery--sp">' + sps.join('') + '</ul>';
    if (gallery) gallery = '<section class="wd__sec"><h3 class="wd__h">画面</h3>' + gallery + '</section>';

    // ローカル（ファイルを直接開いたとき）は同じPCの作品フォルダ、公開サイトでは公開中のデモを開く
    var isLocal = location.protocol === 'file:';
    var demoUrl = w.demo ? esc(isLocal || !w.web ? D.SITE.demoBase + w.demo : D.SITE.webBase + w.id + '/index.html') : '';
    var webUrl = w.web ? D.SITE.webBase + w.id + '/' : '';
    var ghUrl = w.web ? D.SITE.githubBase + w.id : '';
    var demo = w.demo ? '<a class="btn btn--navy btn--demo" href="' + demoUrl + '" target="_blank" rel="noopener">デモを開く<span class="btn__arrow" aria-hidden="true">↗</span><span class="sr-only">（新しいタブ）</span></a>' : '';
    var demoBar = w.demo ? '<a class="wd__bar-demo" href="' + demoUrl + '" target="_blank" rel="noopener">デモを開く<span aria-hidden="true">↗</span></a>' : '';
    var links = '';
    if (webUrl) links += '<div><dt>公開 URL</dt><dd><a class="text-link" href="' + esc(webUrl) + '" target="_blank" rel="noopener">' + esc(webUrl.replace('https://', '')) + '</a></dd></div>';
    if (ghUrl) links += '<div><dt>GitHub</dt><dd><a class="text-link" href="' + esc(ghUrl) + '" target="_blank" rel="noopener">ソースを見る</a>' + (w.ghNote ? '<small>（' + esc(w.ghNote) + '）</small>' : '') + '</dd></div>';
    if (w.note) links += '<div><dt>補足</dt><dd>' + esc(w.note) + '</dd></div>';

    dlgBody.innerHTML =
      '<div class="wd">' +
        '<div class="wd__bar"><p class="wd__crumb">制作実績 / <b>' + w.no + '</b> ' + esc(w.title) + '</p>' + demoBar +
          '<button type="button" class="icon-btn" data-close aria-label="詳細を閉じる">×</button></div>' +
        '<header class="wd__head">' +
          '<p class="label">' + w.no + ' / ' + esc(catLabel(w.category)) + (w.industry ? '・' + esc(w.industry) : '') + '</p>' +
          '<h2 class="wd__title" id="wd-title">' + esc(w.title) + '<small>' + esc(w.titleJa) + '</small></h2>' +
          '<p class="wd__summary">' + esc(w.summary) + '</p>' +
          (demo ? '<div class="wd__actions">' + demo + '</div>' : '') +
        '</header>' + hero +
        '<div class="wd__cols">' +
          '<dl class="wd__meta">' +
            '<div><dt>制作区分</dt><dd>' + esc(w.kind || '自主制作（コンセプト作品）') + '<small>実在のお店・企業からの受注案件ではありません</small></dd></div>' +
            (w.industry ? '<div><dt>想定業種</dt><dd>' + esc(w.industry) + '</dd></div>' : '') +
            '<div><dt>制作年</dt><dd>' + esc(w.year) + '</dd></div>' +
            (w.status ? '<div><dt>公開</dt><dd>' + esc(w.status) + '</dd></div>' : '') +
            '<div><dt>担当</dt><dd>' + esc(w.role) + '</dd></div>' +
            '<div><dt>使用技術</dt><dd><ul class="work__tags">' + w.stack.map(function (s) { return '<li class="tag">' + esc(s) + '</li>'; }).join('') + '</ul></dd></div>' +
            links +
          '</dl>' +
          '<div class="wd__main">' +
            '<dl class="wd__brief">' +
              '<div><dt>制作の目的</dt><dd>' + esc(w.purpose) + '</dd></div>' +
              '<div><dt>想定ユーザー</dt><dd>' + esc(w.users) + '</dd></div>' +
              '<div><dt>解決したかった課題</dt><dd>' + esc(w.problem) + '</dd></div>' +
            '</dl>' +
            '<section class="wd__sec"><h3 class="wd__h">主な機能</h3>' + list(w.features) + '</section>' +
            '<section class="wd__sec"><h3 class="wd__h">デザインで工夫した点</h3>' + list(w.design) + '</section>' +
            '<section class="wd__sec"><h3 class="wd__h">' + (w.category === 'game' ? '開発で工夫した点' : '実装で工夫した点') + '</h3>' + list(w.impl) + '</section>' +
            gallery +
            '<div class="wd__cta"><p><b>「こんなサイトをうちでも」と思ったら。</b>この作品の機能やデザインを参考にしたご相談も歓迎です。</p>' +
              '<button type="button" class="btn btn--primary" data-consult="' + esc(w.title) + '">この作品を参考に相談する<span class="btn__arrow" aria-hidden="true">→</span></button></div>' +
          '</div>' +
        '</div>' +
        '<nav class="wd__nav" aria-label="ほかの作品">' +
          '<button type="button" data-goto="' + prev.id + '"><small>← 前の作品</small><strong>' + esc(prev.title) + '</strong></button>' +
          '<button type="button" data-goto="' + next.id + '"><small>次の作品 →</small><strong>' + esc(next.title) + '</strong></button>' +
        '</nav>' +
      '</div>';
  }

  function openWork(id, fromHash) {
    var idx = findWork(id);
    if (idx < 0) return;
    current = D.WORKS[idx];
    renderDetail(current, idx);
    if (!dlg.open) {
      lastFocus = document.activeElement;
      dlg.showModal();
      lockScroll(true);
    }
    dlg.scrollTop = 0;
    var closeBtn = dlg.querySelector('[data-close]'); if (closeBtn) closeBtn.focus();
    if (!fromHash && location.hash !== '#works/' + id) history.pushState(null, '', '#works/' + id);
    document.title = current.title + '｜制作実績｜くるっくstudio';
  }

  var baseTitle = document.title;
  function closeWork(fromHash) {
    if (!dlg.open) return;
    dlg.close();
  }
  dlg.addEventListener('close', function () {
    lockScroll(false);
    document.title = baseTitle;
    if (/^#works\//.test(location.hash)) history.pushState(null, '', '#works');
    var card = current && grid.querySelector('[data-id="' + current.id + '"] .work__link');
    (card || lastFocus || document.body).focus({ preventScroll: true });
    current = null;
  });

  grid.addEventListener('click', function (e) {
    var a = e.target.closest('.work__link');
    if (!a) return;
    e.preventDefault();
    openWork(a.closest('.work').getAttribute('data-id'));
  });

  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) { closeWork(); return; } // 背景クリック
    if (e.target.closest('[data-close]')) { closeWork(); return; }
    var consult = e.target.closest('[data-consult]');
    if (consult) { startConsult('制作実績の「' + consult.getAttribute('data-consult') + '」を見て、相談したいことがあります。\n'); return; }
    var go = e.target.closest('[data-goto]');
    if (go) { openWork(go.getAttribute('data-goto')); return; }
    var z = e.target.closest('[data-zoom]');
    if (z && current) openLightbox(workGallery(current), Number(z.getAttribute('data-zoom')));
  });

  function routeFromHash() {
    var m = location.hash.match(/^#works\/([\w-]+)$/);
    if (m) openWork(m[1], true);
    else if (dlg.open) dlg.close();
  }
  window.addEventListener('popstate', routeFromHash);
  window.addEventListener('hashchange', routeFromHash);

  /* =========================================================
     Lightbox
     ========================================================= */
  var lb = $('#lightbox');
  var lbImg = $('#lightbox-img');
  var lbCap = $('#lightbox-cap');
  var lbState = { work: null, i: 0 };

  function workGallery(w) {
    return {
      title: w.title, base: WORK_IMG,
      img: w.shots.map(function (s) { return s[0]; }),
      alts: w.shots.map(function (s) { return w.title + '：' + s[1]; }),
      caps: w.shots.map(function (s) { return w.title + '｜' + s[1]; })
    };
  }
  function showLb() {
    var w = lbState.work, f = w.img[lbState.i], s = w.sizes ? w.sizes[lbState.i] : imgSize(f);
    lbImg.src = (w.base || WORK_IMG) + f;
    lbImg.width = s[0]; lbImg.height = s[1];
    lbImg.alt = w.title + 'の画面 ' + (lbState.i + 1);
    lbImg.alt = w.alts ? w.alts[lbState.i] : lbImg.alt;
    lbCap.textContent = (w.caps ? w.caps[lbState.i] : w.title) + ' — ' + String(lbState.i + 1).padStart(2, '0') + ' / ' + String(w.img.length).padStart(2, '0');
    var multi = w.img.length > 1;
    $('[data-lb="prev"]', lb).hidden = !multi;
    $('[data-lb="next"]', lb).hidden = !multi;
  }
  function openLightbox(w, i) {
    if (!w.img.length) return;
    lbState.work = w; lbState.i = i;
    showLb();
    lb.showModal();
    $('[data-lb="close"]', lb).focus();
  }
  function stepLb(d) {
    var n = lbState.work.img.length;
    lbState.i = (lbState.i + d + n) % n;
    showLb();
  }
  lb.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lb]');
    if (b) {
      var a = b.getAttribute('data-lb');
      if (a === 'close') lb.close(); else stepLb(a === 'next' ? 1 : -1);
      return;
    }
    if (e.target === lb || e.target.classList.contains('lightbox__figure')) lb.close();
  });
  lb.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') stepLb(1);
    if (e.key === 'ArrowLeft') stepLb(-1);
  });
  // スワイプ
  var sx = null;
  lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) stepLb(dx < 0 ? 1 : -1);
    sx = null;
  });

  /* =========================================================
     Skills（技術名から作品を絞り込み）
     ========================================================= */
  function worksFor(s) {
    if (s.works) return D.WORKS.filter(function (w) { return s.works.indexOf(w.id) !== -1; });
    if (s.tech) return D.WORKS.filter(function (w) { return w.stack.indexOf(s.tech) !== -1; });
    return [];
  }
  $('#skills-grid').innerHTML = D.SKILLS.map(function (g) {
    return '<section class="skill-group reveal"><div class="skill-group__head"><p class="skill-group__en mono">' + esc(g.group) + '</p><h3 class="skill-group__title">' + esc(g.ja) + '</h3></div><ul class="skill-list">' +
      g.items.map(function (s) {
        var used = worksFor(s);
        var head = '<div class="skill__head"><span class="skill__name">' + esc(s.name) + '</span>' +
          (s.tech && used.length ? '<button type="button" class="skill__filter" data-tech="' + esc(s.tech) + '">' + used.length + ' 作品で絞り込む</button>' : '') + '</div>';
        var works = used.length
          ? '<ul class="skill__works" aria-label="' + esc(s.name + 'を使った作品') + '">' + used.map(function (w) { return '<li><a href="#works/' + w.id + '">' + esc(w.title) + '</a></li>'; }).join('') + '</ul>'
          : (s.evidence ? '<p class="skill__evidence">' + esc(s.evidence) + '</p>' : '');
        return '<li class="skill">' + head + '<p class="skill__note">' + esc(s.note) + '</p>' + works + '</li>';
      }).join('') + '</ul></section>';
  }).join('');

  $('#skills-grid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tech]');
    if (!b) return;
    state.tech = b.getAttribute('data-tech');
    state.cat = 'all';
    applyFilter(true);
    $('#works').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(function () { $('#filter-tech-clear').focus({ preventScroll: true }); }, reduceMotion ? 0 : 700);
  });

  /* =========================================================
     Reveal on scroll & scroll spy
     ========================================================= */
  var revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  var navLinks = $$('.nav__link');
  function setCurrent(sec) {
    var id = sec ? sec.id : '';
    navLinks.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  var sections = $$('[data-section]');
  if ('IntersectionObserver' in window) {
    var visible = {};
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
      var cur = null;
      sections.forEach(function (s) { if (visible[s.id]) cur = cur || s; });
      setCurrent(cur);
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* =========================================================
     Contact form
     ========================================================= */
  var form = $('#contact-form');
  var result = $('#form-result');
  var confirmBox = $('#form-confirm');
  var doneBox = $('#form-done');
  var errBox = $('#form-errors');
  var msg = $('#f-message');
  var count = $('#f-message-count span');
  var mailAddr = $('#mail-addr');

  mailAddr.textContent = D.SITE.email;
  mailAddr.href = 'mailto:' + D.SITE.email;
  $$('[data-mail-text]').forEach(function (el) { el.textContent = D.SITE.email; });
  $$('[data-mail-link]').forEach(function (el) { el.textContent = D.SITE.email; el.href = 'mailto:' + D.SITE.email; });

  $('#copy-mail').addEventListener('click', function () {
    var st = $('#copy-status');
    copyText(D.SITE.email).then(function () { st.textContent = 'メールアドレスをコピーしました。'; })
      .catch(function () { st.textContent = 'コピーできませんでした。アドレスを選択してコピーしてください。'; });
  });

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var rules = {
    name: function (v) { return v.trim() ? '' : 'お名前を入力してください。'; },
    email: function (v) {
      if (!v.trim()) return 'メールアドレスを入力してください。';
      return EMAIL_RE.test(v.trim()) ? '' : 'メールアドレスの形式で入力してください（例：name@example.com）。';
    },
    topic: function () { return form.querySelector('input[name="topic"]:checked') ? '' : 'ご相談の内容を選択してください。'; },
    message: function (v) {
      var n = v.trim().length;
      if (!n) return 'ご相談内容を入力してください。';
      if (n < 10) return 'ご相談内容は10文字以上で入力してください（現在 ' + n + ' 文字）。';
      if (v.length > 1000) return 'ご相談内容は1000文字以内で入力してください。';
      return '';
    }
  };
  var fieldIds = { name: 'f-name', email: 'f-email', topic: 'f-topic', message: 'f-message' };

  function validateField(name) {
    var input = form.elements[name];
    var value = input && input.value !== undefined ? input.value : '';
    var error = rules[name](value);
    var errEl = $('#' + fieldIds[name] + '-err');
    var field = errEl.closest('.field');
    errEl.textContent = error;
    field.classList.toggle('is-invalid', !!error);
    field.classList.toggle('is-valid', !error && name !== 'topic');
    var targets = name === 'topic' ? $$('input[name="topic"]', form) : [form.elements[name]];
    targets.forEach(function (t) { t.setAttribute('aria-invalid', String(!!error)); });
    return error;
  }

  // 入力済みの項目は入力中にも再チェック（未入力の段階では責めない）
  var touched = {};
  ['name', 'email', 'message'].forEach(function (n) {
    var el = form.elements[n];
    el.addEventListener('blur', function () { touched[n] = true; validateField(n); });
    el.addEventListener('input', function () { if (touched[n]) validateField(n); });
  });
  $$('input[name="topic"]', form).forEach(function (r) { r.addEventListener('change', function () { validateField('topic'); }); });
  msg.addEventListener('input', function () {
    count.textContent = msg.value.length;
    count.parentNode.classList.toggle('is-over', msg.value.length > 1000);
  });

  var LABELS = { name: 'お名前', company: '会社名・店舗名', email: 'メール', topic: 'ご相談の内容', budget: 'ご予算の目安', period: 'ご希望の時期', monitor: '初回限定・実績制作プラン', message: 'ご相談内容' };
  function values() {
    var t = form.querySelector('input[name="topic"]:checked');
    return {
      name: form.elements.name.value.trim(),
      company: form.elements.company.value.trim(),
      email: form.elements.email.value.trim(),
      topic: t ? t.value : '',
      budget: form.elements.budget.value,
      period: form.elements.period.value,
      monitor: form.elements.monitor && form.elements.monitor.checked && !form.elements.monitor.closest('[hidden]') ? '希望する' : '',
      message: form.elements.message.value.trim()
    };
  }
  function mailBody(v) {
    return 'お名前：' + v.name + '\n' + (v.company ? '会社名・店舗名：' + v.company + '\n' : '') +
      'メール：' + v.email + '\nご相談の内容：' + v.topic + '\n' + (v.budget ? 'ご予算の目安：' + v.budget + '\n' : '') + (v.period ? 'ご希望の時期：' + v.period + '\n' : '') + (v.monitor ? '初回限定・実績制作プラン：' + v.monitor + '\n' : '') +
      '\n' + v.message + '\n';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = [];
    Object.keys(rules).forEach(function (n) {
      touched[n] = true;
      var er = validateField(n);
      if (er) errors.push({ id: n === 'topic' ? form.querySelector('input[name="topic"]').id || '' : fieldIds[n], name: n, msg: er });
    });
    if (errors.length) {
      errBox.hidden = false;
      errBox.innerHTML = '<p><strong>' + errors.length + '件の項目を確認してください。</strong></p><ul>' +
        errors.map(function (er) { return '<li><a href="#' + (er.name === 'topic' ? 'f-topic-err' : fieldIds[er.name]) + '" data-focus="' + er.name + '">' + esc(er.msg) + '</a></li>'; }).join('') + '</ul>';
      errBox.focus();
      return;
    }
    errBox.hidden = true;
    var v = values();
    $('#confirm-list').innerHTML = ['name', 'company', 'email', 'topic', 'budget', 'period', 'monitor', 'message'].filter(function (k) { return v[k]; }).map(function (k) {
      return '<div><dt>' + LABELS[k] + '</dt><dd>' + esc(v[k]) + '</dd></div>';
    }).join('');
    var subject = '【くるっくstudio】' + v.topic + 'のご相談（' + v.name + ' 様）';
    $('#form-send').href = 'mailto:' + D.SITE.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(mailBody(v));
    form.hidden = true;
    result.hidden = false;
    confirmBox.hidden = false;
    doneBox.hidden = true;
    result.focus();
  });

  errBox.addEventListener('click', function (e) {
    var a = e.target.closest('[data-focus]');
    if (!a) return;
    e.preventDefault();
    var n = a.getAttribute('data-focus');
    var el = n === 'topic' ? form.querySelector('input[name="topic"]') : form.elements[n];
    el.focus();
  });

  $('#form-back').addEventListener('click', function () {
    result.hidden = true; form.hidden = false;
    form.elements.name.focus();
  });
  $('#form-send').addEventListener('click', function () {
    // mailto を開いた後、完了表示に切り替える
    setTimeout(function () { confirmBox.hidden = true; doneBox.hidden = false; result.focus(); }, 300);
  });
  $('#copy-body').addEventListener('click', function () {
    var st = $('#copy-body-status');
    copyText(mailBody(values())).then(function () { st.textContent = '本文をコピーしました。'; })
      .catch(function () { st.textContent = 'コピーできませんでした。'; });
  });
  $('#form-reset').addEventListener('click', function () {
    form.reset();
    count.textContent = '0';
    touched = {};
    $$('.field', form).forEach(function (f) { f.classList.remove('is-invalid', 'is-valid'); });
    $$('.field__err', form).forEach(function (f) { f.textContent = ''; });
    $$('[aria-invalid]', form).forEach(function (f) { f.removeAttribute('aria-invalid'); });
    $('#copy-body-status').textContent = '';
    result.hidden = true; form.hidden = false;
    form.elements.name.focus();
  });

  /* 作品詳細の「この作品を参考に相談する」：詳細を閉じてフォームへ移動し、本文に作品名を入れる */
  function startConsult(text, topic) {
    if (dlg.open) dlg.close();
    var contact = $('#contact');
    if (!result.hidden) { result.hidden = true; form.hidden = false; }
    if (!msg.value.trim()) {
      msg.value = text;
      count.textContent = msg.value.length;
    }
    if (topic && !form.querySelector('input[name="topic"]:checked')) {
      var r = form.querySelector('input[name="topic"][value="' + topic + '"]'); if (r) { r.checked = true; validateField('topic'); }
    }
    setTimeout(function () {
      contact.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      setTimeout(function () { form.elements.name.focus({ preventScroll: true }); }, reduceMotion ? 0 : 700);
    }, 60);
  }


  /* =========================================================
     Pricing（data.js の PRICING / CAMPAIGN から描画）
     ========================================================= */
  var P = D.PRICING, C = D.CAMPAIGN, PL = P.plan;
  function yen(n) { return n.toLocaleString('ja-JP') + '円'; }
  var offerOn = !!(C && C.enabled && C.remaining > 0 && Date.now() <= new Date(C.endsAt).getTime());
  var deposit = Math.round(PL.price * P.payment.depositRate);
  var balance = PL.price - deposit;
  var pct = Math.round(P.payment.depositRate * 100);

  // 本文中の金額・条件（どこに書いても同じ値になるように）
  $$('[data-plan-price]').forEach(function (el) { el.textContent = yen(PL.price); });
  $$('[data-plan-tax]').forEach(function (el) { el.textContent = PL.tax; });
  $$('[data-plan-pages]').forEach(function (el) { el.textContent = PL.maxPages; });
  $$('[data-campaign-total]').forEach(function (el) { el.textContent = C.total; });
  $$('[data-campaign-remaining]').forEach(function (el) { el.textContent = C.remaining; });
  $$('[data-campaign-ends]').forEach(function (el) { el.textContent = C.endsLabel; });
  $$('[data-campaign-ends-short]').forEach(function (el) { el.textContent = C.endsLabel.replace(/^\d+年/, '').replace(/（.）/, '').replace(/まで$/, ''); });
  $$('[data-offer]').forEach(function (el) { el.hidden = !offerOn; });

  // 初回限定・実績制作プラン
  $('#offer').classList.toggle('is-ended', !offerOn);
  $('#offer').innerHTML =
    '<div class="offer__main">' +
      '<p class="offer__badges"><span class="offer__badge">初回限定</span><span class="offer__badge offer__badge--line">' +
        (offerOn ? '先着' + C.total + '件限定・残り' + C.remaining + '件' : '受付終了') + '</span></p>' +
      '<h3 class="offer__name" id="offer-title">' + esc(PL.name) + '</h3>' +
      '<p class="offer__price"><b>' + esc(yen(PL.price)) + '</b><span>（' + esc(PL.tax) + '）</span></p>' +
      '<p class="offer__pages">最大 ' + PL.maxPages + ' ページ</p>' +
      '<p class="offer__lead">' + (offerOn ? esc(PL.lead) : 'このプランの募集は終了しました。現在の料金は、内容をうかがったうえでお見積もりにてご案内します。') + '</p>' +
      (offerOn
        ? '<dl class="offer__meta"><div><dt>募集枠</dt><dd>先着' + C.total + '件（残り' + C.remaining + '件）</dd></div><div><dt>募集期間</dt><dd>' + esc(C.endsLabel) + '</dd></div></dl>' +
          '<ul class="offer__assure"><li>お支払いは着手金50％・納品時50％の2回</li><li>追加の費用は、作業の前に必ずお見積もり</li><li>納品後はファイル一式と管理権限をお渡し。保守契約は不要です</li></ul>' +
          '<button type="button" class="btn btn--primary btn--lg offer__btn" data-consult-offer>このプランで相談する<span class="btn__arrow" aria-hidden="true">→</span></button>'
        : '<a class="btn btn--primary btn--lg offer__btn" href="#contact">お見積もりを相談する<span class="btn__arrow" aria-hidden="true">→</span></a>') +
    '</div>' +
    '<div class="offer__detail">' +
      '<h4 class="offer__sub">プランの内容</h4>' +
      '<dl class="offer__specs">' + (PL.specs || []).map(function (x) { return '<div><dt>' + esc(x.k) + '</dt><dd>' + esc(x.v) + '</dd></div>'; }).join('') + '</dl>' +
      '<h4 class="offer__sub">基本料金に含まれるもの</h4>' +
      '<ul class="offer__items">' + PL.items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      (offerOn ? '<h4 class="offer__sub">お申し込みの条件</h4><ul class="offer__conditions">' + C.conditions.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
    '</div>';

  // 追加料金・個別見積もり・別途費用
  $('#price-additional').innerHTML = P.additional.map(function (a) {
    return '<tr><th scope="row">' + esc(a.name) + '</th><td>' + esc(yen(a.price)) + '</td></tr>';
  }).join('');
  $('#price-custom').innerHTML = P.custom.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  $('#price-excludes').innerHTML = P.excludes.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  $('#price-policy').textContent = P.policy;

  // お支払いについて
  $('#payment-steps').innerHTML =
    '<li class="payment__step"><p class="payment__no">1回目</p><h4 class="payment__name">着手金<span>制作費の' + pct + '％</span></h4>' +
      '<p class="payment__when">契約・発注確定後</p><p class="payment__text">' + esc(P.payment.deposit) + '</p>' +
      '<p class="payment__example">' + esc(yen(PL.price)) + 'の場合：<b>' + esc(yen(deposit)) + '</b></p></li>' +
    '<li class="payment__step"><p class="payment__no">2回目</p><h4 class="payment__name">残金<span>残りの' + (100 - pct) + '％</span></h4>' +
      '<p class="payment__when">制作完了・内容確認後、正式納品の前</p><p class="payment__text">' + esc(P.payment.balance) + '</p>' +
      '<p class="payment__example">' + esc(yen(PL.price)) + 'の場合：<b>' + esc(yen(balance)) + '</b></p></li>';

  $('#pricing').addEventListener('click', function (e) {
    if (e.target.closest('[data-consult-offer]')) {
      var mon = form.elements.monitor; if (mon) mon.checked = true;
      startConsult(PL.name + '（' + yen(PL.price) + '・' + PL.tax + '）での制作を相談したいです。\n', 'Webサイト制作');
    }
  });

  /* =========================================================
     スマートフォン：画面下の相談ボタン（ヒーローを過ぎたら表示、お問い合わせ欄では隠す）
     ========================================================= */
  var sticky = $('#sticky-cta');
  if ('IntersectionObserver' in window) {
    var heroVisible = true, contactVisible = false;
    function syncSticky() {
      var show = !heroVisible && !contactVisible;
      sticky.classList.toggle('is-visible', show);
      sticky.setAttribute('aria-hidden', String(!show));
      $$('a', sticky).forEach(function (a) { a.tabIndex = show ? 0 : -1; });
      document.body.classList.toggle('has-sticky', show);
    }
    new IntersectionObserver(function (en) { heroVisible = en[0].isIntersecting; syncSticky(); }).observe($('.hero'));
    new IntersectionObserver(function (en) { contactVisible = en[0].isIntersecting; syncSticky(); }, { rootMargin: '0px 0px -20% 0px' }).observe($('#contact'));
  }

  /* =========================================================
     Start
     ========================================================= */
  requestAnimationFrame(function () { root.classList.add('is-ready'); });
  routeFromHash();

  // #works などで開いたとき、作品一覧などを描画し終えてから該当セクションへ移動し直す
  // （描画前にブラウザが移動すると、位置が上にずれるため）
  var initialHash = location.hash;
  function jumpToSection() {
    if (!/^#(services|works|strengths|flow|pricing|after|terms|skills|about|faq|contact)$/.test(initialHash) || location.hash !== initialHash) return;
    var target = document.querySelector(initialHash);
    if (target) target.scrollIntoView({ behavior: 'auto' });
  }
  requestAnimationFrame(jumpToSection);
  window.addEventListener('load', jumpToSection);
})();
