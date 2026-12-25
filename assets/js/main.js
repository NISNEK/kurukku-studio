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
     Scroll: header state / to-top
     ========================================================= */
  var header = $('.header');
  var toTop = $('.to-top');
  var lastY = window.scrollY;
  var ticking = false;
  function onScroll() {
    var y = window.scrollY;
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
     Works（作品カードは index.html に直接書いています。詳細の中身は data.js）
     ========================================================= */
  var grid = $('#works-list'); // 作品の情報の正本（画面には出さない）
  var reelEl = $('#works');    // 最初の画面の流れる作品
  // 詳細の「前の作品・次の作品」は、流れている順番に合わせる
  var ORDER = $$('.reel__item', reelEl).map(function (li) { return li.getAttribute('data-work'); });

  function shotSize(f) { return imgSize(f); }
  function isMobileShot(f) { var s = shotSize(f); return s[1] > s[0] * 1.3; }

  /* カードから表示用の情報を読む（作品名・想定業種・概要は index.html が正本） */
  function cardInfo(id) {
    var li = grid.querySelector('[data-id="' + id + '"]');
    if (!li) return null;
    var t = $('.work__title', li);
    var sub = $('small', t);
    return {
      id: id,
      title: t.firstChild.textContent.trim(),
      sub: sub ? sub.textContent.trim() : '',
      industry: $('.work__industry-name', li).textContent.trim(),
      summary: $('.work__summary', li).textContent.trim(),
      tags: $$('.tag', li).map(function (x) { return x.textContent; })
    };
  }

  /* =========================================================
     Work detail dialog (#works/<id> で直接開ける)
     ========================================================= */
  var dlg = $('#work-dialog');
  var dlgBody = $('#work-dialog-body');
  var current = null;
  var lastFocus = null;

  function list(items) {
    return '<ul class="wd__list">' + items.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
  }

  function renderDetail(c, w) {
    var idx = ORDER.indexOf(c.id);
    var prev = cardInfo(ORDER[(idx - 1 + ORDER.length) % ORDER.length]);
    var next = cardInfo(ORDER[(idx + 1) % ORDER.length]);
    var s0 = shotSize(w.shots[0][0]);
    var hero = '<button type="button" class="wd__hero" data-zoom="0" aria-label="' + esc(c.title + '：' + w.shots[0][1] + 'を拡大表示') + '">' +
      '<img src="' + WORK_IMG + w.shots[0][0] + '" width="' + s0[0] + '" height="' + s0[1] + '" alt="' + esc(c.title + '：' + w.shots[0][1]) + '">' +
      '<span class="zoom-hint" aria-hidden="true">クリックで拡大</span></button>';

    // 画面：PC とスマートフォンを分けて並べる
    function thumb(sh, i) {
      var s = shotSize(sh[0]), mobile = isMobileShot(sh[0]);
      return '<li><button type="button" class="wd__thumb' + (mobile ? ' is-mobile' : '') + '" data-zoom="' + i + '" aria-label="' + esc(sh[1] + 'を拡大表示') + '">' +
        '<img src="' + WORK_IMG + sh[0] + '" width="' + s[0] + '" height="' + s[1] + '" alt="' + esc(c.title + '：' + sh[1]) + '" loading="lazy" decoding="async"></button>' +
        '<p class="wd__cap">' + esc(sh[1]) + '</p></li>';
    }
    var pcs = [], sps = [];
    w.shots.forEach(function (sh, i) { if (i === 0) return; (isMobileShot(sh[0]) ? sps : pcs).push(thumb(sh, i)); });
    var gallery = '';
    if (pcs.length) gallery += '<h4 class="wd__h4">PC</h4><ul class="wd__gallery">' + pcs.join('') + '</ul>';
    if (sps.length) gallery += '<h4 class="wd__h4">スマートフォン</h4><ul class="wd__gallery wd__gallery--sp">' + sps.join('') + '</ul>';
    if (gallery) gallery = '<section class="wd__sec"><h3 class="wd__h">画面</h3>' + gallery + '</section>';

    // ローカル（ファイルを直接開いたとき）は同じPCの作品フォルダ、公開サイトでは公開中のデモを開く
    var isLocal = location.protocol === 'file:';
    var demoUrl = w.demo ? esc(isLocal || !w.web ? D.SITE.demoBase + w.demo : w.url || D.SITE.webBase + c.id + '/index.html') : '';
    var demo = w.demo ? '<a class="btn btn--navy btn--demo" href="' + demoUrl + '" target="_blank" rel="noopener">実際に操作してみる（デモ）<span class="btn__arrow" aria-hidden="true">↗</span><span class="sr-only">（新しいタブ）</span></a>' : '';
    var demoBar = w.demo ? '<a class="wd__bar-demo" href="' + demoUrl + '" target="_blank" rel="noopener">デモを開く<span aria-hidden="true">↗</span></a>' : '';

    dlgBody.innerHTML =
      '<div class="wd">' +
        '<div class="wd__bar"><p class="wd__crumb">制作サンプル / <b>' + esc(c.title) + '</b></p>' + demoBar +
          '<button type="button" class="icon-btn" data-close aria-label="詳細を閉じる">×</button></div>' +
        '<header class="wd__head">' +
          '<p class="label">サンプル作品・想定業種：' + esc(c.industry) + '</p>' +
          '<h2 class="wd__title" id="wd-title">' + esc(c.title) + '<small>' + esc(c.sub) + '</small></h2>' +
          '<p class="wd__summary">' + esc(c.summary) + '</p>' +
          (demo ? '<div class="wd__actions">' + demo + '</div>' : '') +
        '</header>' + hero +
        '<div class="wd__cols">' +
          '<dl class="wd__meta">' +
            '<div><dt>制作区分</dt><dd>自主制作のサンプル（コンセプト作品）<small>実在のお店・企業・施設からのご依頼ではありません</small></dd></div>' +
            '<div><dt>想定業種</dt><dd>' + esc(c.industry) + '</dd></div>' +
            '<div><dt>対応画面</dt><dd>PC・スマートフォン</dd></div>' +
            (w.note ? '<div><dt>補足</dt><dd>' + esc(w.note) + '</dd></div>' : '') +
          '</dl>' +
          '<div class="wd__main">' +
            '<dl class="wd__brief">' +
              '<div><dt>想定した利用者</dt><dd>' + esc(w.users) + '</dd></div>' +
              '<div><dt>想定した課題</dt><dd>' + esc(w.problem) + '</dd></div>' +
            '</dl>' +
            '<section class="wd__sec"><h3 class="wd__h">このサイトでできること</h3>' + list(w.features) + '</section>' +
            '<section class="wd__sec"><h3 class="wd__h">デザインの工夫</h3>' + list(w.design) + '</section>' +
            gallery +
            '<div class="wd__cta"><p>この作品のデザインや機能を参考に、ご希望の内容をお知らせください。</p>' +
              '<button type="button" class="btn btn--primary" data-consult="' + esc(c.title) + '">この作品を参考に相談する<span class="btn__arrow" aria-hidden="true">→</span></button></div>' +
          '</div>' +
        '</div>' +
        '<nav class="wd__nav" aria-label="ほかの作品">' +
          '<button type="button" data-goto="' + prev.id + '"><small>← 前の作品</small><strong>' + esc(prev.title) + '</strong></button>' +
          '<button type="button" data-goto="' + next.id + '"><small>次の作品 →</small><strong>' + esc(next.title) + '</strong></button>' +
        '</nav>' +
      '</div>';
  }

  function openWork(id, fromHash) {
    var c = cardInfo(id), w = D.WORKS[id];
    if (!c || !w) return;
    current = { id: id, title: c.title, detail: w };
    renderDetail(c, w);
    if (!dlg.open) {
      lastFocus = document.activeElement;
      dlg.showModal();
      lockScroll(true);
    }
    dlg.scrollTop = 0;
    var closeBtn = dlg.querySelector('[data-close]'); if (closeBtn) closeBtn.focus();
    if (!fromHash && location.hash !== '#works/' + id) history.pushState(null, '', '#works/' + id);
    document.title = c.title + '｜制作サンプル｜くるっくstudio';
  }

  var baseTitle = document.title;
  function closeWork() {
    if (!dlg.open) return;
    dlg.close();
  }
  dlg.addEventListener('close', function () {
    lockScroll(false);
    document.title = baseTitle;
    if (/^#works\//.test(location.hash)) history.pushState(null, '', '#works');
    // 開いた場所（流れる作品・業種の例・よくある質問）へ戻す。URL から直接開いたときは、流れる作品へ
    var item = current && reelEl.querySelector('[data-work="' + current.id + '"] .reel__link');
    var back = lastFocus && lastFocus !== document.body ? lastFocus : item;
    (back || document.body).focus({ preventScroll: true });
    current = null;
  });

  // ページ内の作品リンク（カード・ピックアップ・業種カードなど）はすべて詳細を開く
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#works/"]');
    if (!a || dlg.contains(a)) return;
    e.preventDefault();
    openWork(a.getAttribute('href').slice(7));
  });

  dlg.addEventListener('click', function (e) {
    if (e.target === dlg) { closeWork(); return; } // 背景クリック
    if (e.target.closest('[data-close]')) { closeWork(); return; }
    var consult = e.target.closest('[data-consult]');
    if (consult) { startConsult('制作サンプルの「' + consult.getAttribute('data-consult') + '」を見て、相談したいことがあります。\n'); return; }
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

  function workGallery(cur) {
    var w = cur.detail;
    return {
      title: cur.title, base: WORK_IMG,
      img: w.shots.map(function (s) { return s[0]; }),
      alts: w.shots.map(function (s) { return cur.title + '：' + s[1]; }),
      caps: w.shots.map(function (s) { return cur.title + '｜' + s[1]; })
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
     Reveal on scroll & scroll spy
     ========================================================= */
  var revealEls = $$('.reveal');
  // 並んだ要素（カード・手順など）は、上から順に少しずつ表示する（4つごとに遅れをリセット）
  revealEls.forEach(function (el) {
    var sibs = $$(':scope > .reveal', el.parentNode);
    var i = sibs.indexOf(el);
    if (sibs.length > 1 && i > 0) el.style.setProperty('--i', i % 4);
  });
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

  // 送信先のメールアドレスは index.html の「メールアドレス」欄が正本
  var EMAIL = mailAddr.textContent.trim();

  $('#copy-mail').addEventListener('click', function () {
    var st = $('#copy-status');
    copyText(EMAIL).then(function () { st.textContent = 'メールアドレスをコピーしました。'; })
      .catch(function () { st.textContent = 'コピーできませんでした。アドレスを選択してコピーしてください。'; });
  });

  function picked(name) {
    return $$('input[name="' + name + '"]:checked', form).map(function (i) { return i.value; }).join('、');
  }
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var rules = {
    name: function (v) { return v.trim() ? '' : 'お名前を入力してください。'; },
    email: function (v) {
      if (!v.trim()) return 'メールアドレスを入力してください。';
      return EMAIL_RE.test(v.trim()) ? '' : 'メールアドレスの形式で入力してください（例：name@example.com）。';
    },
    message: function (v) {
      var n = v.trim().length;
      if (v.length > 1000) return 'くわしい内容は1000文字以内で入力してください。';
      if (picked('topic')) return ''; // 「相談したいこと」を選んでいれば、文章は任意
      if (!n) return '「相談したいこと」を選ぶか、くわしい内容を入力してください。';
      if (n < 10) return 'くわしい内容は10文字以上で入力してください（現在 ' + n + ' 文字）。';
      return '';
    }
  };
  var fieldIds = { name: 'f-name', email: 'f-email', message: 'f-message' };

  function validateField(name) {
    var input = form.elements[name];
    var value = input && input.value !== undefined ? input.value : '';
    var error = rules[name](value);
    var errEl = $('#' + fieldIds[name] + '-err');
    var field = errEl.closest('.field');
    errEl.textContent = error;
    field.classList.toggle('is-invalid', !!error);
    field.classList.toggle('is-valid', !error);
    input.setAttribute('aria-invalid', String(!!error));
    return error;
  }

  // 入力済みの項目は入力中にも再チェック（未入力の段階では責めない）
  var touched = {};
  ['name', 'email', 'message'].forEach(function (n) {
    var el = form.elements[n];
    el.addEventListener('blur', function () { touched[n] = true; validateField(n); });
    el.addEventListener('input', function () { if (touched[n]) validateField(n); });
  });
  $$('input[name="topic"]', form).forEach(function (i) {
    i.addEventListener('change', function () { if (touched.message) validateField('message'); });
  });
  msg.addEventListener('input', function () {
    count.textContent = msg.value.length;
    count.parentNode.classList.toggle('is-over', msg.value.length > 1000);
  });

  var LABELS = { topic: '相談したいこと', way: '今お使いのもの', name: 'お名前', company: '会社名・店舗名', email: 'メール', monitor: '実績制作特別価格', message: 'くわしい内容' };
  function values() {
    return {
      topic: picked('topic'),
      way: picked('way'),
      name: form.elements.name.value.trim(),
      company: form.elements.company.value.trim(),
      email: form.elements.email.value.trim(),
      monitor: form.elements.monitor && form.elements.monitor.checked && !form.elements.monitor.closest('[hidden]') ? '希望する' : '',
      message: form.elements.message.value.trim()
    };
  }
  function mailBody(v) {
    return 'お名前：' + v.name + '\n' + (v.company ? '会社名・店舗名：' + v.company + '\n' : '') +
      'メール：' + v.email + '\n' + (v.monitor ? '実績制作特別価格：' + v.monitor + '\n' : '') +
      (v.topic ? '\n相談したいこと：' + v.topic + '\n' : '') + (v.way ? '今お使いのもの：' + v.way + '\n' : '') +
      (v.message ? '\n' + v.message + '\n' : '');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errors = [];
    Object.keys(rules).forEach(function (n) {
      touched[n] = true;
      var er = validateField(n);
      if (er) errors.push({ name: n, msg: er });
    });
    if (errors.length) {
      errBox.hidden = false;
      errBox.innerHTML = '<p><strong>' + errors.length + '件の項目を確認してください。</strong></p><ul>' +
        errors.map(function (er) { return '<li><a href="#' + fieldIds[er.name] + '" data-focus="' + er.name + '">' + esc(er.msg) + '</a></li>'; }).join('') + '</ul>';
      errBox.focus();
      return;
    }
    errBox.hidden = true;
    var v = values();
    $('#confirm-list').innerHTML = ['topic', 'way', 'name', 'company', 'email', 'monitor', 'message'].filter(function (k) { return v[k]; }).map(function (k) {
      return '<div><dt>' + LABELS[k] + '</dt><dd>' + esc(v[k]) + '</dd></div>';
    }).join('');
    var subject = '【くるっくstudio】ご相談（' + v.name + ' 様）';
    $('#form-send').href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(mailBody(v));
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
    form.elements[n].focus();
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
  function startConsult(text) {
    if (dlg.open) dlg.close();
    var contact = $('#contact');
    if (!result.hidden) { result.hidden = true; form.hidden = false; }
    if (!msg.value.trim()) {
      msg.value = text;
      count.textContent = msg.value.length;
    }
    setTimeout(function () {
      contact.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      setTimeout(function () { form.elements.name.focus({ preventScroll: true }); }, reduceMotion ? 0 : 700);
    }, 60);
  }


  /* =========================================================
     募集状況（料金・条件は index.html の料金セクションが正本）
     ・#pricing の data-campaign-ends を過ぎる、または残り枠が 0 になると「受付終了」表示に切り替え
     ========================================================= */
  var pricing = $('#pricing');
  var remainEl = $('[data-campaign-remaining]');
  var remaining = remainEl ? parseInt(remainEl.textContent, 10) : 0;
  var endsAt = new Date(pricing.getAttribute('data-campaign-ends')).getTime();
  var offerOn = remaining > 0 && !(Date.now() > endsAt);
  // ファーストビューなどの「残り○件」を、料金セクションの数字（正本）にそろえる
  $$('[data-campaign-remaining-copy]').forEach(function (el) { el.textContent = String(remaining); });
  root.classList.toggle('is-offer-ended', !offerOn);
  $$('[data-offer]').forEach(function (el) { el.hidden = !offerOn; });

  // 金額の書き間違い防止：ページ内の料金表示がすべて同じか確認（開発者ツールに警告）
  var prices = $$('[data-plan-price]').map(function (el) { return el.getAttribute('data-plan-price') || el.textContent.trim(); });
  // 画面の「¥98,000」と、相談文に使う data-plan-price の「98,000円」が同じ金額かも確かめる
  $$('[data-plan-price]').forEach(function (el) { if (el.textContent.replace(/\D/g, '') !== (el.getAttribute('data-plan-price') || el.textContent).replace(/\D/g, '')) console.warn('[くるっくstudio] 料金の表示と data-plan-price が違います：', el); });
  if (prices.some(function (p) { return p !== prices[0]; })) console.warn('[くるっくstudio] ページ内の料金表示が一致していません：', prices);

  pricing.addEventListener('click', function (e) {
    var b = e.target.closest('[data-consult-offer]');
    if (!b) return;
    e.preventDefault();
    var mon = form.elements.monitor; if (mon && offerOn) mon.checked = true;
    startConsult(offerOn ? '実績制作特別価格（' + prices[0] + '・税込）での制作を相談したいです。\n' : 'ホームページの制作を相談したいです。\n');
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
     最初の画面：横に流れる制作サンプル
     ・ゆっくり自動で流れ、つなぎ目なく繰り返す（一覧をもう1組、後ろに複製する）
     ・マウスを乗せている間は止まり、ドラッグ・スワイプ・横スクロール・矢印ボタンでも動かせる
     ・画面の外、裏のタブ、詳細を開いている間は計算しない
     ・動きを減らす設定では何もしない（CSS の普通の横スクロールのまま）
     ========================================================= */
  function startReel(reel) {
    var view = $('.reel__view', reel), track = $('.reel__track', reel);
    var originals = $$('.reel__item', track);
    originals.forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      $$('a', c).forEach(function (a) { a.tabIndex = -1; });
      $$('img', c).forEach(function (m) { m.loading = 'lazy'; m.removeAttribute('fetchpriority'); });
      track.appendChild(c);
    });
    reel.classList.add('is-live');

    var setW = 0, starts = [], x = 0, v = 0, base = 0;
    var hover = false, paused = false, focused = false, onScreen = true, drag = null, glide = null;
    var raf = 0, last = 0, moved = false;

    function measure() {
      var all = track.children;
      setW = all[originals.length].offsetLeft - all[0].offsetLeft;
      starts = originals.map(function (li) { return li.offsetLeft - all[0].offsetLeft; });
      base = window.innerWidth < 900 ? 24 : 38; // 1秒あたりに進む幅（px）
    }
    // 見出しの左端とそろえる（CSS の .container と同じ計算）
    function gutter() {
      var w = document.documentElement.clientWidth;
      return Math.max(20, Math.min(56, window.innerWidth * 0.04)) + Math.max(0, (w - 1240) / 2);
    }
    // x は「左へ進んだ量」。0〜1組の幅の中で回し続ける
    function wrap(n) { return setW ? ((n % setW) + setW) % setW : 0; }
    function paint() { track.style.transform = 'translate3d(' + (-wrap(x)).toFixed(2) + 'px,0,0)'; }
    function idle() { return paused || focused || hover; }

    function needsFrame() {
      if (!onScreen || document.hidden || dlg.open) return false;
      return !!(drag || glide || Math.abs(v) > 0.4 || !idle());
    }
    function run() { if (!raf && needsFrame()) raf = requestAnimationFrame(frame); }
    function wake() { last = performance.now(); run(); }
    function frame(t) {
      raf = 0;
      var dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
      if (glide) {
        var k = Math.max(0, Math.min(1, (t - glide.t0) / 700)), e = 1 - Math.pow(1 - k, 4);
        x = glide.from + (glide.to - glide.from) * e;
        if (k === 1) { glide = null; v = 0; }
      } else if (!drag) {
        // 急に止まったり動いたりせず、なめらかに速さを変える。ドラッグの勢いもここで落ち着く
        var target = idle() ? 0 : base;
        v += (target - v) * (1 - Math.exp(-dt * (Math.abs(v) > base * 1.5 ? 2.6 : 5)));
        x += v * dt;
      }
      paint();
      run();
    }

    /* マウスを乗せている間は止める（タッチでは対象外） */
    view.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
    view.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; wake(); } });

    /* ドラッグ・スワイプ。縦方向の動きはブラウザに任せる（touch-action: pan-y） */
    view.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      glide = null; moved = false; v = 0;
      drag = { id: e.pointerId, x0: e.clientX, from: x, lastX: e.clientX, lastT: e.timeStamp };
      wake();
    });
    view.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x0;
      if (!moved && Math.abs(dx) > 6) {
        moved = true;
        reel.classList.add('is-dragging');
        try { view.setPointerCapture(e.pointerId); } catch (err) { /* 指やボタンがすでに離れている場合 */ }
      }
      if (!moved) return;
      x = drag.from - dx;
      var dt = Math.max(1, e.timeStamp - drag.lastT);
      v = 0.7 * (-(e.clientX - drag.lastX) / dt * 1000) + 0.3 * v;
      drag.lastX = e.clientX; drag.lastT = e.timeStamp;
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.timeStamp - drag.lastT > 90) v = 0; // 止めてから離したときは、勢いをつけない
      v = Math.max(-2600, Math.min(2600, v));
      if (moved && e.pointerType !== 'mouse') paused = true; // 指で送ったあとは、勝手に動かさない
      drag = null;
      reel.classList.remove('is-dragging');
      wake();
      setTimeout(function () { moved = false; }, 0);
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    view.addEventListener('dragstart', function (e) { e.preventDefault(); });
    // ドラッグして離したときに、作品の詳細が開かないようにする
    view.addEventListener('click', function (e) {
      if (!moved) return;
      e.preventDefault(); e.stopPropagation(); moved = false;
    }, true);
    // トラックパッドの横スクロール
    view.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      glide = null; v = 0; x += e.deltaX; paint();
    }, { passive: false });

    /* キーボード */
    function glideTo(to) { glide = { from: x, to: to, t0: performance.now() }; v = 0; last = glide.t0; run(); }
    // Tab キーで作品を選んだときは止めて、その作品を画面内に出す
    track.addEventListener('focusin', function (e) {
      if (!e.target.matches(':focus-visible')) return;
      focused = true; view.scrollLeft = 0;
      var i = originals.indexOf(e.target.closest('.reel__item'));
      if (i < 0) return;
      var d = Math.max(1, starts[i] - gutter()) - wrap(x); // 先頭の作品は、複製ではなく本体が見える位置まで
      if (d > setW / 2) d -= setW; else if (d < -setW / 2) d += setW;
      glideTo(x + d);
    });
    track.addEventListener('focusout', function () { focused = false; wake(); });

    /* 見えていないときは止める */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { onScreen = en[en.length - 1].isIntersecting; wake(); }).observe(view);
    }
    document.addEventListener('visibilitychange', wake);
    dlg.addEventListener('close', function () { hover = false; wake(); });
    window.addEventListener('resize', function () {
      var r = setW ? wrap(x) / setW : 0;
      measure(); x = r * setW; paint();
    });

    measure(); x = -gutter(); paint(); wake();
  }
  if (reelEl && !reduceMotion && window.PointerEvent) startReel(reelEl);

  /* =========================================================
     Instagramとの使い分け：読んでいる項目に合わせて、2つの画面を切り替える
     ========================================================= */
  var duo = $('.duo');
  if (duo) {
    var duoSteps = $$('.duo-step', duo), duoStage = $('.duo-stage', duo), duoTick = false;
    var syncDuo = function () {
      duoTick = false;
      var box = duo.getBoundingClientRect(), vh = window.innerHeight;
      if (box.bottom < 0 || box.top > vh) return;
      // 画面が上に固定される幅では、その下の読む範囲の中ほどを基準にする
      var side = duoStage.getBoundingClientRect().right <= duoSteps[0].getBoundingClientRect().left;
      var line = side ? vh * 0.5 : vh * 0.62;
      var now = 0;
      duoSteps.forEach(function (li, i) { if (li.getBoundingClientRect().top <= line) now = i; });
      duoSteps.forEach(function (li, i) {
        var r = li.getBoundingClientRect();
        li.style.setProperty('--p', Math.max(0, Math.min(1, (line - r.top) / r.height)).toFixed(3));
        li.classList.toggle('is-now', i === now);
      });
      if (duo.getAttribute('data-step') !== String(now + 1)) duo.setAttribute('data-step', String(now + 1));
    };
    var askDuo = function () { if (!duoTick) { duoTick = true; requestAnimationFrame(syncDuo); } };
    window.addEventListener('scroll', askDuo, { passive: true });
    window.addEventListener('resize', askDuo);
    syncDuo();
  }

  /* =========================================================
     構成例：業種のタブと、ページの項目で画面を切り替える
     ・自動では切り替えない。次の画像は、読み込みが終わってから重ねて入れ替える
     ・マウスでは項目に乗せたとき、スマートフォンでは押したときに切り替わる
     ========================================================= */
  (function () {
    var wrap = $('#examples');
    if (!wrap) return;
    var tabs = $$('[role="tab"]', wrap), panels = $$('.pr-ex', wrap);
    var DIR = 'assets/img/samples/';

    function file(p, i, sp) { return p.id.slice(3) + '-' + (i + 1) + (sp ? '-sp' : '') + '.webp'; }
    function pageName(p, i) { return $$('.pr-ex__pages button > span', p)[i].firstChild.textContent; }

    // 画像の入れ替え（クロスフェード）
    function swap(box, src, alt) {
      var old = $('img:last-of-type', box), img = old.cloneNode();
      box.exSrc = src;
      img.loading = 'eager'; img.src = src; img.alt = alt;
      function put() {
        if (box.exSrc !== src) return; // 読み込み中に別の項目が選ばれた
        $$('img', box).slice(0, -1).forEach(function (m) { m.remove(); });
        var prev = $('img', box);
        prev.setAttribute('aria-hidden', 'true');
        box.appendChild(img);
        if (reduceMotion || !img.animate) { prev.remove(); return; }
        img.animate({ opacity: [0, 1], transform: ['translateY(10px)', 'none'] }, { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
          .onfinish = function () { if (prev.parentNode) prev.remove(); };
      }
      if (img.decode) img.decode().then(put, function () {}); else { img.onload = put; }
    }
    function select(p, i) {
      if (p.exPage === i) return;
      p.exPage = i;
      $$('.pr-ex__pages button', p).forEach(function (b, j) { b.setAttribute('aria-pressed', String(i === j)); });
      $('[data-ex-name]', p).textContent = pageName(p, i);
      swap($('[data-ex-pc]', p), DIR + file(p, i), p.getAttribute('data-ex') + 'の「' + pageName(p, i) + '」ページの制作イメージ');
      swap($('[data-ex-sp]', p), DIR + file(p, i, true), '');
    }
    // 見えている業種の残りの画像だけ、先に読み込んでおく（通信量を抑える設定では行わない）
    function preload(p) {
      if (p.exReady || (navigator.connection && navigator.connection.saveData)) return;
      p.exReady = true;
      for (var i = 0; i < 5; i++) { new Image().src = DIR + file(p, i); new Image().src = DIR + file(p, i, true); }
    }

    panels.forEach(function (p) {
      p.exPage = 0;
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', 'ex-tab-' + p.id.slice(3));
      $$('.pr-ex__pages button', p).forEach(function (b, i) {
        var timer = 0;
        b.addEventListener('click', function () { select(p, i); });
        // 通り過ぎただけでは切り替えない
        b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') timer = setTimeout(function () { select(p, i); }, 130); });
        b.addEventListener('pointerleave', function () { clearTimeout(timer); });
      });
      // マウスの位置に合わせて、画面がわずかに傾く
      var stage = $('.pr-ex__stage', p), scene = $('.pr-ex__scene', p);
      if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
        stage.addEventListener('pointermove', function (e) {
          var r = stage.getBoundingClientRect();
          scene.style.setProperty('--ry', ((e.clientX - r.left) / r.width * 6 - 3).toFixed(2) + 'deg');
          scene.style.setProperty('--rx', (3 - (e.clientY - r.top) / r.height * 6).toFixed(2) + 'deg');
        });
        stage.addEventListener('pointerleave', function () { scene.style.removeProperty('--ry'); scene.style.removeProperty('--rx'); });
      }
      var zoom = $('[data-ex-zoom]', p);
      if (zoom) zoom.addEventListener('click', function () {
        var idx = [0, 1, 2, 3, 4];
        openLightbox({
          title: p.getAttribute('data-ex'), base: DIR,
          img: idx.map(function (i) { return file(p, i); }),
          sizes: idx.map(function () { return [1120, 640]; }),
          alts: idx.map(function (i) { return pageName(p, i) + 'ページの制作イメージ'; }),
          caps: idx.map(function (i) { return '制作イメージ（架空の会社の見本）｜' + pageName(p, i); })
        }, p.exPage);
      });
    });

    function show(i, focus) {
      tabs.forEach(function (t, j) { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1; });
      panels.forEach(function (p, j) { p.classList.toggle('is-on', i === j); });
      wrap.style.setProperty('--tab', i);
      preload(panels[i]);
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(1 - i, true); }
      });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { io.disconnect(); preload($('.pr-ex.is-on', wrap)); }
      });
      io.observe(wrap);
    }
  })();

  /* =========================================================
     料金の折りたたみ：高さをなめらかに変えて開閉する（動きを減らす設定では、すぐに開閉）
     ========================================================= */
  $$('.pr-fold').forEach(function (d) {
    var body = $('.pr-fold__body', d), anim = null;
    if (reduceMotion || !body.animate) return;
    $('summary', d).addEventListener('click', function (e) {
      e.preventDefault();
      var from = d.open ? body.offsetHeight : 0;
      var closing = d.open && !d.classList.contains('is-closing');
      if (anim) anim.cancel();
      d.open = true;
      d.classList.toggle('is-closing', closing);
      anim = body.animate({ height: [from + 'px', (closing ? 0 : body.scrollHeight) + 'px'] }, { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      anim.onfinish = function () { if (closing) d.open = false; d.classList.remove('is-closing'); anim = null; };
    });
  });

  /* =========================================================
     業種別のご依頼例：カードを押すと、その行の下に詳しい内容を開く（開くのは1つだけ）
     ========================================================= */
  (function () {
    var btns = $$('.tc__btn');
    if (!btns.length) return;
    var headerH = function () { return $('.header').offsetHeight; };
    function panelOf(b) { return document.getElementById(b.getAttribute('aria-controls')); }
    function grow(p, from, to, done) {
      if (p._anim) p._anim.cancel();
      if (reduceMotion || !p.animate) { if (done) done(); return; }
      p.classList.add('is-moving');
      p._anim = p.animate({ height: [from + 'px', to + 'px'] }, { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      p._anim.onfinish = function () { p._anim = null; p.classList.remove('is-moving'); if (done) done(); };
      p._anim.oncancel = function () { p.classList.remove('is-moving'); };
    }
    function shut(b) { b.setAttribute('aria-expanded', 'false'); panelOf(b).classList.remove('is-open'); }
    function close(b) {
      var p = panelOf(b);
      b.setAttribute('aria-expanded', 'false');
      grow(p, p.offsetHeight, 0, function () { p.classList.remove('is-open'); });
    }
    function open(b) {
      var y = b.getBoundingClientRect().top, from = 0;
      btns.forEach(function (o) {
        var p = panelOf(o);
        if (o === b || !p.classList.contains('is-open')) return;
        // 同じ行なら、今の高さから続けて入れ替える
        if (Math.abs(o.getBoundingClientRect().top - y) < 4) from = p.offsetHeight;
        if (p._anim) p._anim.cancel();
        shut(o);
      });
      var panel = panelOf(b);
      panel.classList.add('is-open');
      b.setAttribute('aria-expanded', 'true');
      // 上の行が閉じても、押したカードの位置は動かさない
      window.scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' });
      var h = panel.offsetHeight, top = panel.getBoundingClientRect().top;
      grow(panel, from, h);
      // 開いた内容がほとんど見えないときだけ、カードの下のほうが上に残る位置まで送る
      if (window.innerHeight - top < Math.min(h, window.innerHeight * 0.6)) {
        window.scrollBy({ top: top - headerH() - Math.min(120, b.offsetHeight), behavior: reduceMotion ? 'instant' : 'smooth' });
      }
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () { if (b.getAttribute('aria-expanded') === 'true') close(b); else open(b); });
      $('.tp__close', panelOf(b)).addEventListener('click', function () {
        close(b);
        b.focus({ preventScroll: true });
        var r = b.getBoundingClientRect();
        if (r.top < headerH()) window.scrollBy({ top: r.top - headerH() - 16, behavior: reduceMotion ? 'instant' : 'smooth' });
      });
    });
    // 「会社サイトの構成例」へのリンクは、料金欄の見本を会社の例に切り替えてから移動する
    $$('[data-ex-tab]').forEach(function (a) {
      a.addEventListener('click', function () { var t = document.getElementById('ex-tab-' + a.getAttribute('data-ex-tab')); if (t) t.click(); });
    });
  })();

  /* =========================================================
     制作の流れ：押した段階を強調し、そこまで線を伸ばして説明を入れ替える
     ========================================================= */
  (function () {
    var list = $('.fl');
    if (!list) return;
    var steps = $$('.fl__step', list), btns = $$('.fl__btn', list);
    function select(n) {

      steps.forEach(function (s, i) {
        s.classList.toggle('is-on', i === n);
        s.classList.toggle('is-done', i <= n);
        s.classList.toggle('is-past', i < n);
        btns[i].setAttribute('aria-expanded', String(i === n));
      });
      list.style.setProperty('--n', n + 1);
      list.toggleAttribute('data-end', n === steps.length - 1);

    }
    btns.forEach(function (b, n) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-expanded') === 'true') return;
        select(n);
        // スマートフォン：上の説明が閉じて、押した段階が画面の上に隠れたら見える位置へ戻す
        setTimeout(function () {
          var top = b.getBoundingClientRect().top, h = $('.header').offsetHeight;
          if (top < h) window.scrollBy({ top: top - h - 12, behavior: reduceMotion ? 'instant' : 'smooth' });
        }, reduceMotion ? 0 : 460);
      });
      b.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d && btns[n + d]) { e.preventDefault(); btns[n + d].focus(); btns[n + d].click(); }
      });
    });
  })();

  /* =========================================================
     Start
     ========================================================= */
  requestAnimationFrame(function () { root.classList.add('is-ready'); });
  routeFromHash();

  // #works などで開いたとき、作品一覧などを描画し終えてから該当セクションへ移動し直す
  // （描画前にブラウザが移動すると、位置が上にずれるため）
  var initialHash = location.hash;
  function jumpToSection() {
    if (!/^#(reasons|services|instagram|industries|works|flow|pricing|after|terms|about|faq|contact)$/.test(initialHash) || location.hash !== initialHash) return;
    var target = document.querySelector(initialHash);
    if (target) target.scrollIntoView({ behavior: 'auto' });
  }
  // 折りたたみ（追加料金・お支払い・ご契約）へのリンクは、開いてから移動する
  function openFold() {
    var t = /^#(payment|terms|after|extra)$/.test(location.hash) && document.querySelector(location.hash === '#after' ? '#terms' : location.hash);
    if (t) { (t.closest('details') || t).open = true; t.scrollIntoView({ behavior: 'auto' }); }
  }
  window.addEventListener('hashchange', openFold);
  document.addEventListener('click', function (e) { if (e.target.closest('a[href="#terms"], a[href="#payment"], a[href="#extra"]')) setTimeout(openFold, 0); });
  openFold();
  requestAnimationFrame(jumpToSection);
  window.addEventListener('load', jumpToSection);
})();
