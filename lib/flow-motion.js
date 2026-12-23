/*! Daily Flow Motion Orchestration Layer (lib/flow-motion.js v1.1.0) | Zero-Thrash 120Hz WAAPI + Spring Physics */
(function (global) {
  'use strict';

  var PROFILES = {
    hyper: {
      id: 'hyper',
      label: 'پویا (Hyper)',
      speed: 1,
      travelScale: 1,
      stiffnessScale: 1,
      dampingScale: 1,
      staggerStep: 0.024,
      maxCascade: 12,
      enableSparkles: true
    },
    balanced: {
      id: 'balanced',
      label: 'متعادل',
      speed: 1.06,
      travelScale: 0.85,
      stiffnessScale: 1.05,
      dampingScale: 1.14,
      staggerStep: 0.018,
      maxCascade: 10,
      enableSparkles: true
    },
    calm: {
      id: 'calm',
      label: 'آرام (مینیمال)',
      speed: 1.22,
      travelScale: 0.45,
      stiffnessScale: 1.12,
      dampingScale: 1.38,
      staggerStep: 0.01,
      maxCascade: 8,
      enableSparkles: false
    }
  };

  var BASE_SPRINGS = {
    snappy: { stiffness: 380, damping: 28, mass: 0.9 },
    bouncy: { stiffness: 330, damping: 20, mass: 0.95 },
    silky: { stiffness: 245, damping: 26, mass: 1 },
    gentle: { stiffness: 205, damping: 24, mass: 1 },
    flip: { stiffness: 290, damping: 28, mass: 1 }
  };

  var BEZIERS = {
    emphasized: [0.16, 1, 0.3, 1],
    decelerate: [0.2, 0.9, 0.25, 1],
    exit: [0.32, 0.72, 0, 1],
    standard: [0.2, 0, 0, 1]
  };

  var runtime = {
    profile: 'hyper',
    gpuTier: 'ultra',
    motionScale: 1,
    motionScaleSynced: false,
    reducedMotion: false
  };

  function getMotionCore() {
    return global.Motion && typeof global.Motion.animate === 'function' ? global.Motion : null;
  }

  function detectPrefersReducedMotion() {
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }
    } catch (e) {}
    return false;
  }

  /* خواندن یک‌باره متغیر CSS بدون فراخوانی مکرر getComputedStyle در هر فریم انیمیشن */
  function readCssMotionScaleOnce() {
    if (runtime.motionScaleSynced) {
      return runtime.motionScale || 1;
    }
    runtime.motionScaleSynced = true;
    try {
      if (typeof document !== 'undefined' && document.documentElement && typeof getComputedStyle === 'function') {
        var raw = getComputedStyle(document.documentElement).getPropertyValue('--motion-scale');
        var parsed = parseFloat(raw);
        if (isFinite(parsed) && parsed > 0.3 && parsed < 2.5) {
          runtime.motionScale = parsed;
        }
      }
    } catch (e) {}
    return runtime.motionScale || 1;
  }

  function isReducedMode() {
    return Boolean(runtime.reducedMotion || runtime.gpuTier === 'performance');
  }

  function getActiveProfileConfig() {
    return PROFILES[runtime.profile] || PROFILES.hyper;
  }

  function getEffectiveSpeed(customSpeed) {
    var prof = getActiveProfileConfig();
    var cssScale = readCssMotionScaleOnce();
    var base = (prof.speed || 1) / Math.max(0.65, cssScale);
    if (typeof customSpeed === 'number' && isFinite(customSpeed) && customSpeed > 0) {
      return base * customSpeed;
    }
    return base;
  }

  function syncDocumentProfileAttribute() {
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.dataset.motionProfile = runtime.profile;
      }
    } catch (e) {}
  }

  function setProfile(profileId) {
    if (!PROFILES[profileId]) return runtime.profile;
    runtime.profile = profileId;
    syncDocumentProfileAttribute();
    return runtime.profile;
  }

  function setGpuTier(tier) {
    if (tier === 'ultra' || tier === 'balanced' || tier === 'performance') {
      runtime.gpuTier = tier;
    }
    return runtime.gpuTier;
  }

  function setMotionScale(scale) {
    if (typeof scale === 'number' && isFinite(scale) && scale > 0.3 && scale < 2.5) {
      runtime.motionScale = scale;
      runtime.motionScaleSynced = true;
    }
    return runtime.motionScale;
  }

  function configure(opts) {
    if (!opts || typeof opts !== 'object') return getState();
    if (opts.profile) setProfile(opts.profile);
    if (opts.gpuTier) setGpuTier(opts.gpuTier);
    if (typeof opts.motionScale === 'number') setMotionScale(opts.motionScale);
    if (typeof opts.reducedMotion === 'boolean') runtime.reducedMotion = opts.reducedMotion;
    syncDocumentProfileAttribute();
    return getState();
  }

  function getState() {
    return {
      profile: runtime.profile,
      gpuTier: runtime.gpuTier,
      motionScale: readCssMotionScaleOnce(),
      reducedMotion: isReducedMode(),
      hasCore: Boolean(getMotionCore())
    };
  }

  function buildSpringPreset(nameOrConfig, overrides) {
    var base = typeof nameOrConfig === 'string'
      ? (BASE_SPRINGS[nameOrConfig] || BASE_SPRINGS.silky)
      : (nameOrConfig || BASE_SPRINGS.silky);
    var prof = getActiveProfileConfig();
    var extra = overrides || {};

    var cfg = {
      stiffness: Math.round((extra.stiffness || base.stiffness || 260) * prof.stiffnessScale),
      damping: Number(((extra.damping || base.damping || 26) * prof.dampingScale).toFixed(2)),
      mass: extra.mass || base.mass || 1,
      velocity: typeof extra.velocity === 'number' ? extra.velocity : (base.velocity || 0)
    };

    if (typeof extra.visualDuration === 'number') {
      cfg.visualDuration = extra.visualDuration;
      cfg.bounce = typeof extra.bounce === 'number' ? extra.bounce : (runtime.profile === 'calm' ? 0 : 0.18);
    }

    var core = getMotionCore();
    if (core && typeof core.spring === 'function') {
      return core.spring(cfg);
    }
    return Object.assign({ type: 'spring', duration: 0.36 }, cfg);
  }

  function createNoopHandle() {
    return {
      animations: [],
      finished: Promise.resolve(),
      cancel: function () {},
      stop: function () {},
      pause: function () {},
      play: function () {},
      complete: function () {}
    };
  }

  function resolveFallbackElements(target) {
    if (!target) return [];
    if (typeof target === 'string') {
      return typeof document !== 'undefined'
        ? Array.prototype.slice.call(document.querySelectorAll(target))
        : [];
    }
    if (target.nodeType === 1) return [target];
    if (typeof target.length === 'number') return Array.prototype.slice.call(target);
    return [];
  }

  /* ترکیب ایمن کلیدهای transform در لایه پشتیبان WAAPI (در صورت نبود motion.min.js) */
  function buildFallbackKeyframes(keyframes) {
    var src = keyframes || {};
    var keys = Object.keys(src);
    var kfFrom = {};
    var kfTo = {};
    var hasTransform = false;
    var tx0 = 0, tx1 = 0, ty0 = 0, ty1 = 0;
    var sx0 = 1, sx1 = 1, sy0 = 1, sy1 = 1;
    var r0 = 0, r1 = 0;

    function pickEnds(v, defVal) {
      if (Array.isArray(v) && v.length >= 2) return [v[0], v[v.length - 1]];
      if (Array.isArray(v) && v.length === 1) return [defVal, v[0]];
      return [defVal, v];
    }

    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = src[k];
      if (k === 'x') {
        var xPair = pickEnds(v, 0);
        tx0 = Number(xPair[0]) || 0;
        tx1 = Number(xPair[1]) || 0;
        hasTransform = true;
      } else if (k === 'y') {
        var yPair = pickEnds(v, 0);
        ty0 = Number(yPair[0]) || 0;
        ty1 = Number(yPair[1]) || 0;
        hasTransform = true;
      } else if (k === 'scale') {
        var scPair = pickEnds(v, 1);
        sx0 = sy0 = Number(scPair[0]);
        sx1 = sy1 = Number(scPair[1]);
        hasTransform = true;
      } else if (k === 'scaleX') {
        var sxPair = pickEnds(v, 1);
        sx0 = Number(sxPair[0]);
        sx1 = Number(sxPair[1]);
        hasTransform = true;
      } else if (k === 'scaleY') {
        var syPair = pickEnds(v, 1);
        sy0 = Number(syPair[0]);
        sy1 = Number(syPair[1]);
        hasTransform = true;
      } else if (k === 'rotate') {
        var rPair = pickEnds(v, 0);
        r0 = Number(rPair[0]) || 0;
        r1 = Number(rPair[1]) || 0;
        hasTransform = true;
      } else if (Array.isArray(v) && v.length >= 2) {
        kfFrom[k] = v[0];
        kfTo[k] = v[v.length - 1];
      } else {
        kfTo[k] = v;
      }
    }

    if (hasTransform) {
      kfFrom.transform =
        'translate3d(' + tx0 + 'px, ' + ty0 + 'px, 0) scale3d(' + sx0 + ', ' + sy0 + ', 1)' +
        (r0 ? ' rotate(' + r0 + 'deg)' : '');
      kfTo.transform =
        'translate3d(' + tx1 + 'px, ' + ty1 + 'px, 0) scale3d(' + sx1 + ', ' + sy1 + ', 1)' +
        (r1 ? ' rotate(' + r1 + 'deg)' : '');
    }

    return [kfFrom, kfTo];
  }

  function animate(target, keyframes, opts) {
    var options = Object.assign({}, opts || {});
    var core = getMotionCore();

    if (isReducedMode() && options.respectReducedMotion !== false) {
      if (options.reducedKeyframes) {
        keyframes = options.reducedKeyframes;
      }
      options.type = undefined;
      options.easing = 'ease-out';
      options.duration = Math.min(typeof options.duration === 'number' ? options.duration : 0.16, 0.16);
      options.delay = 0;
    }

    if (typeof options.spring === 'string') {
      options.easing = buildSpringPreset(options.spring, options.springOverrides);
      options.type = undefined;
      delete options.spring;
      delete options.springOverrides;
    } else if (options.spring && typeof options.spring === 'object') {
      options.easing = buildSpringPreset(options.spring);
      options.type = undefined;
      delete options.spring;
    } else if (typeof options.preset === 'string' && BEZIERS[options.preset]) {
      options.easing = BEZIERS[options.preset];
      delete options.preset;
    }

    options.speed = getEffectiveSpeed(options.speed);

    if (core) {
      return core.animate(target, keyframes, options);
    }

    /* لایه پشتیبان سبک WAAPI در صورت در دسترس نبودن motion.min.js */
    var els = resolveFallbackElements(target);
    if (!els.length) return createNoopHandle();

    var durMs = Math.max(16, Math.round(((options.duration || 0.3) * 1000) / (options.speed || 1)));
    var frames = buildFallbackKeyframes(keyframes);
    var anims = [];
    var promises = [];

    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (typeof el.animate !== 'function') continue;
      try {
        var delayMs = 0;
        if (typeof options.delay === 'function') {
          delayMs = Math.max(0, Math.round(options.delay(i, els.length) * 1000));
        } else if (typeof options.delay === 'number' && options.delay > 0) {
          delayMs = Math.round(options.delay * 1000);
        }
        var a = el.animate(frames, {
          duration: durMs,
          delay: delayMs,
          easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
          fill: options.persist === 'none' ? 'none' : 'forwards'
        });
        anims.push(a);
        promises.push(
          new Promise(function (resolve) {
            a.onfinish = function () {
              if (options.persist === 'clear') {
                try { a.cancel(); } catch (e) {}
              }
              resolve();
            };
            a.oncancel = function () { resolve(); };
          })
        );
      } catch (e) {}
    }

    var done = Promise.all(promises).then(function () {
      if (typeof options.onComplete === 'function') options.onComplete();
    });

    return {
      animations: anims,
      finished: done,
      cancel: function () { anims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); },
      stop: function () { anims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); },
      pause: function () { anims.forEach(function (a) { try { a.pause(); } catch (e) {} }); },
      play: function () { anims.forEach(function (a) { try { a.play(); } catch (e) {} }); },
      complete: function () { anims.forEach(function (a) { try { a.finish(); } catch (e) {} }); }
    };
  }

  /* توقف ایمن انیمیشن‌های WAAPI بدون لغو ناخواسته CSS Transitions بومی */
  function stop(target) {
    if (!target) return;
    var core = getMotionCore();
    var els = core && typeof core.resolveElements === 'function'
      ? core.resolveElements(target)
      : resolveFallbackElements(target);

    for (var i = 0; i < els.length; i++) {
      try {
        if (typeof els[i].getAnimations === 'function') {
          els[i].getAnimations().forEach(function (a) {
            if (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition) return;
            try { a.cancel(); } catch (e) {}
          });
        }
      } catch (e) {}
    }
  }

  /* ==================== الگوهای حرکتی اختصاصی Daily Flow ==================== */

  /* ۱) ورود جهت‌دار تب‌ها و کانال‌های روز (Tasks / Focus / Stats / Settings و دیروز / امروز / فردا) */
  function tabEnter(el, directionStep) {
    if (!el) return createNoopHandle();
    stop(el);
    var prof = getActiveProfileConfig();
    var dist = Math.round(18 * prof.travelScale);
    var fromX = (directionStep || 0) >= 0 ? -dist : dist;

    if (isReducedMode() || dist <= 0) {
      return animate(el, { opacity: [0.4, 1] }, { duration: 0.14, easing: 'ease-out', persist: 'clear' });
    }

    return animate(
      el,
      {
        opacity: [0, 1],
        x: [fromX, 0]
      },
      {
        duration: 0.24,
        preset: 'emphasized',
        persist: 'clear'
      }
    );
  }

  /* ۲) ورود پله‌ای کارت‌های لیست کارها با سقف ایمن ۱۲۰ فریم */
  function cascadeList(containerOrNodes, opts) {
    var cfg = opts || {};
    var core = getMotionCore();
    var nodes = [];

    if (!containerOrNodes) return createNoopHandle();
    if (containerOrNodes.nodeType === 1 && cfg.selector) {
      nodes = Array.prototype.slice.call(containerOrNodes.querySelectorAll(cfg.selector));
    } else if (core && typeof core.resolveElements === 'function') {
      nodes = core.resolveElements(containerOrNodes);
    } else if (typeof containerOrNodes.length === 'number') {
      nodes = Array.prototype.slice.call(containerOrNodes);
    }

    if (!nodes.length) return createNoopHandle();

    var prof = getActiveProfileConfig();
    var limit = Math.min(nodes.length, cfg.maxItems || prof.maxCascade || 12);
    var targetNodes = nodes.slice(0, limit);

    if (isReducedMode()) {
      return animate(
        targetNodes,
        { opacity: [0.35, 1] },
        { duration: 0.14, easing: 'ease-out', persist: 'clear' }
      );
    }

    var travelY = Math.round((cfg.offsetY || 14) * prof.travelScale);
    var step = typeof cfg.step === 'number' ? cfg.step : prof.staggerStep;
    var delayFn = core && typeof core.stagger === 'function'
      ? core.stagger(step, { start: cfg.startDelay || 0 })
      : function (idx) { return (cfg.startDelay || 0) + idx * step; };

    return animate(
      targetNodes,
      {
        opacity: [0, 1],
        y: [travelY, 0],
        scale: [0.986, 1]
      },
      {
        spring: 'gentle',
        delay: delayFn,
        persist: 'clear',
        samples: 36
      }
    );
  }

  /* ۳) انیمیشن FLIP فنری بدون Layout Thrashing (تفکیک کامل فاز خواندن از فاز نوشتن روی GPU) */
  function flipList(slots, firstTopsMap, opts) {
    if (!slots || !firstTopsMap || !firstTopsMap.size || isReducedMode()) {
      return createNoopHandle();
    }

    var cfg = opts || {};
    var idAttr = cfg.idAttr || 'slotTaskId';
    var maxDelta = cfg.maxDelta || 620;
    var pendingMoves = [];

    /* فاز ۱: خواندن دسته‌ای تمام مختصات پیش از ایجاد هرگونه تغییر سبک */
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      var key = slot && slot.dataset ? slot.dataset[idAttr] : null;
      if (!key || !firstTopsMap.has(key)) continue;
      var prevTop = firstTopsMap.get(key);
      if (typeof prevTop !== 'number') continue;
      var deltaY = prevTop - slot.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 2 || Math.abs(deltaY) > maxDelta) continue;
      pendingMoves.push({ slot: slot, deltaY: deltaY });
    }

    if (!pendingMoves.length) return createNoopHandle();

    /* فاز ۲: اجرای دسته‌ای انیمیشن‌های GPU بدون بازمحاسبه مجدد Layout */
    var handles = [];
    for (var j = 0; j < pendingMoves.length; j++) {
      handles.push(
        animate(
          pendingMoves[j].slot,
          { y: [pendingMoves[j].deltaY, 0] },
          {
            spring: 'flip',
            persist: 'clear',
            samples: 40
          }
        )
      );
    }

    return {
      animations: handles,
      finished: Promise.all(handles.map(function (h) { return h.finished; })),
      cancel: function () { handles.forEach(function (h) { h.cancel(); }); },
      stop: function () { handles.forEach(function (h) { h.stop(); }); }
    };
  }

  /* ۴) کشسانی مایع کپسول فعال نوبار پایین، سوییچر روزها، فیلترها و ریل دسکتاپ */
  function pillStretch(blobEl, stepDistance, axis) {
    if (!blobEl || isReducedMode()) return createNoopHandle();
    stop(blobEl);
    var dist = Math.max(1, Math.min(3, Number(stepDistance) || 1));
    var prof = getActiveProfileConfig();
    var boost = prof.travelScale;

    var primary = 1 + (dist === 1 ? 0.14 : dist === 2 ? 0.24 : 0.34) * boost;
    var secondary = 1 - (dist === 1 ? 0.07 : dist === 2 ? 0.11 : 0.14) * boost;
    var isVertical = axis === 'y';

    return animate(
      blobEl,
      {
        scaleX: isVertical ? [1, secondary, 1.02, 1] : [1, primary, 0.975, 1],
        scaleY: isVertical ? [1, primary, 0.975, 1] : [1, secondary, 1.02, 1]
      },
      {
        duration: 0.38,
        preset: 'emphasized',
        persist: 'clear'
      }
    );
  }

  /* ۵) جهش نرم اعداد و نشانگرها (درصد پیشرفت، استریک و شمارنده‌ها) */
  function metricPop(el) {
    if (!el || isReducedMode()) return createNoopHandle();
    stop(el);
    var prof = getActiveProfileConfig();
    return animate(
      el,
      {
        opacity: [0.68, 1],
        y: [Math.round(3 * prof.travelScale), 0],
        scale: [0.92, 1]
      },
      {
        spring: 'snappy',
        persist: 'clear',
        samples: 30
      }
    );
  }

  /* ۶) بازخورد فنری دکمه شناور + (FAB) */
  function fabPop(btnEl) {
    if (!btnEl || isReducedMode()) return createNoopHandle();
    stop(btnEl);
    var svg = btnEl.querySelector('svg');
    var h1 = animate(
      btnEl,
      {
        scaleX: [0.88, 1.11, 0.96, 1],
        scaleY: [0.88, 0.91, 1.04, 1]
      },
      {
        duration: 0.4,
        preset: 'emphasized',
        persist: 'clear'
      }
    );
    if (svg) {
      stop(svg);
      animate(
        svg,
        {
          rotate: [0, 90],
          scale: [0.94, 1.08, 1]
        },
        {
          duration: 0.38,
          preset: 'emphasized',
          persist: 'clear'
        }
      );
    }
    return h1;
  }

  /* ۷) پالس فنری چک‌مارک و کارت هنگام تکمیل کار */
  function checkBurst(checkEl, cardEl) {
    if (isReducedMode()) return createNoopHandle();
    var h = createNoopHandle();
    if (checkEl) {
      stop(checkEl);
      h = animate(
        checkEl,
        {
          scale: [0.76, 1.14, 1]
        },
        {
          spring: 'bouncy',
          persist: 'clear',
          samples: 32
        }
      );
    }
    if (cardEl && runtime.profile !== 'calm') {
      animate(
        cardEl,
        {
          scale: [1, 0.99, 1]
        },
        {
          duration: 0.24,
          preset: 'decelerate',
          persist: 'clear'
        }
      );
    }
    return h;
  }

  /* ۸) ورود و خروج فنری زیرصفحه‌های تنظیمات (ظاهر / داینامیک آیلند) */
  function subpageEnter(el, isBack) {
    if (!el) return createNoopHandle();
    stop(el);
    var prof = getActiveProfileConfig();
    var shift = Math.round(20 * prof.travelScale);
    var fromX = isBack ? shift : -shift;

    if (isReducedMode() || shift <= 0) {
      return animate(el, { opacity: [0.4, 1] }, { duration: 0.14, easing: 'ease-out', persist: 'clear' });
    }

    return animate(
      el,
      {
        opacity: [0, 1],
        x: [fromX, 0]
      },
      {
        spring: 'silky',
        persist: 'clear',
        samples: 36
      }
    );
  }

  /* ۹) باز و بسته شدن یکپارچه مودال‌ها و شیت‌های غیرکرکره‌ای با Shared-Element Origin */
  function readCssLengthPx(el, varName, fallback) {
    try {
      var raw = el.style.getPropertyValue(varName);
      if (!raw) return fallback;
      var parsed = parseFloat(raw);
      return isFinite(parsed) ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function modalOpen(modalEl, sheetEl, opts) {
    if (!modalEl || !sheetEl) return createNoopHandle();
    var cfg = opts || {};
    var isDesktop = typeof cfg.isDesktop === 'boolean' ? cfg.isDesktop : window.innerWidth >= 640;

    if (isReducedMode()) {
      modalEl.style.animation = 'none';
      sheetEl.style.animation = 'none';
      var hReduced = animate(modalEl, { opacity: [0, 1] }, { duration: 0.14, easing: 'ease-out', persist: 'clear' });
      sheetEl.style.opacity = '';
      sheetEl.style.transform = '';
      return hReduced;
    }

    modalEl.style.animation = 'none';
    sheetEl.style.animation = 'none';

    var hBackdrop = animate(
      modalEl,
      { opacity: [0, 1] },
      { duration: 0.24, preset: 'decelerate', persist: 'clear' }
    );

    var hSheet;
    if (isDesktop) {
      var fromX = readCssLengthPx(sheetEl, '--morph-from-x', 0);
      var fromY = readCssLengthPx(sheetEl, '--morph-from-y', 16);
      var fromScale = readCssLengthPx(sheetEl, '--morph-from-scale', 0.94);
      hSheet = animate(
        sheetEl,
        {
          opacity: [0, 1],
          x: [fromX, 0],
          y: [fromY, 0],
          scale: [fromScale, 1]
        },
        {
          spring: 'silky',
          persist: 'clear',
          samples: 42
        }
      );
    } else {
      var originX = readCssLengthPx(sheetEl, '--sheet-origin-x', 0);
      var originY = readCssLengthPx(sheetEl, '--sheet-origin-y', Math.min(window.innerHeight * 0.55, 360));
      var originScale = readCssLengthPx(sheetEl, '--sheet-origin-scale', 0.96);
      hSheet = animate(
        sheetEl,
        {
          opacity: [0.76, 1],
          x: [originX, 0],
          y: [originY, 0],
          scale: [originScale, 1]
        },
        {
          spring: 'silky',
          persist: 'clear',
          samples: 44
        }
      );
    }

    return {
      animations: [hBackdrop, hSheet],
      finished: Promise.all([hBackdrop.finished, hSheet.finished]),
      cancel: function () { hBackdrop.cancel(); hSheet.cancel(); },
      stop: function () { hBackdrop.stop(); hSheet.stop(); }
    };
  }

  function modalClose(modalEl, sheetEl, opts) {
    if (!modalEl || !sheetEl) return { durationMs: 240, finished: Promise.resolve() };
    var cfg = opts || {};
    var isDesktop = typeof cfg.isDesktop === 'boolean' ? cfg.isDesktop : window.innerWidth >= 640;

    modalEl.style.animation = 'none';
    sheetEl.style.animation = 'none';

    if (isReducedMode()) {
      var hMin = animate(modalEl, { opacity: [1, 0] }, { duration: 0.14, easing: 'ease-out', persist: 'forwards' });
      return { durationMs: 155, finished: hMin.finished, cancel: hMin.cancel };
    }

    var durSec = isDesktop ? 0.22 : 0.28;
    var hBackdrop = animate(
      modalEl,
      { opacity: [1, 0] },
      { duration: durSec, preset: 'exit', persist: 'forwards' }
    );

    var hSheet;
    if (isDesktop) {
      var toX = readCssLengthPx(sheetEl, '--morph-from-x', 0);
      var toY = readCssLengthPx(sheetEl, '--morph-from-y', 12);
      var toScale = readCssLengthPx(sheetEl, '--morph-from-scale', 0.95);
      hSheet = animate(
        sheetEl,
        {
          opacity: [1, 0],
          x: [0, toX],
          y: [0, toY],
          scale: [1, toScale]
        },
        {
          duration: durSec,
          preset: 'exit',
          persist: 'forwards'
        }
      );
    } else {
      var targetY = Math.min(window.innerHeight * 0.65, 420);
      hSheet = animate(
        sheetEl,
        {
          opacity: [1, 0.7],
          y: [0, targetY],
          scale: [1, 0.96]
        },
        {
          duration: durSec,
          preset: 'exit',
          persist: 'forwards'
        }
      );
    }

    var speed = getEffectiveSpeed();
    var durationMs = Math.max(120, Math.round((durSec * 1000) / speed) + 18);

    return {
      durationMs: durationMs,
      finished: Promise.all([hBackdrop.finished, hSheet.finished]),
      cancel: function () { hBackdrop.cancel(); hSheet.cancel(); }
    };
  }

  /* ۱۰) ذرات جشن تکمیل کار روی ترد گرافیک WAAPI با پاک‌سازی تضمین‌شده بدون نشت DOM */
  function sparkleBurst(opts) {
    var prof = getActiveProfileConfig();
    if (isReducedMode() || !prof.enableSparkles) return false;
    if (typeof document === 'undefined' || !document.body) return false;

    var cfg = opts || {};
    var colors = Array.isArray(cfg.colors) && cfg.colors.length
      ? cfg.colors
      : ['#4FD1C5', '#34D399', '#FBBF24', '#60A5FA', '#A78BFA'];
    var count = Math.min(18, Math.max(6, cfg.count || (runtime.profile === 'balanced' ? 10 : 14)));
    var cx = typeof cfg.x === 'number' ? cfg.x : window.innerWidth / 2;
    var cy = typeof cfg.y === 'number' ? cfg.y : 140;

    var frag = document.createDocumentFragment();
    var dots = [];

    for (var i = 0; i < count; i++) {
      var dot = document.createElement('span');
      dot.style.cssText =
        'position:fixed;left:' + cx + 'px;top:' + cy + 'px;width:7px;height:7px;' +
        'border-radius:999px;pointer-events:none;z-index:65;background-color:' +
        colors[i % colors.length] + ';will-change:transform,opacity;';
      frag.appendChild(dot);
      dots.push(dot);
    }

    document.body.appendChild(frag);

    for (var j = 0; j < dots.length; j++) {
      (function (el, idx) {
        var cleaned = false;
        var safetyTimer = null;
        function cleanup() {
          if (cleaned) return;
          cleaned = true;
          if (safetyTimer) {
            clearTimeout(safetyTimer);
            safetyTimer = null;
          }
          try {
            el.style.willChange = 'auto';
            el.remove();
          } catch (e) {}
        }

        var angle = (Math.PI * 2 * idx) / count + (Math.random() - 0.5) * 0.22;
        var dist = 52 + Math.random() * 78;
        var dx = Math.cos(angle) * dist;
        var dy = Math.sin(angle) * dist;
        var ctrl = animate(
          el,
          {
            x: [0, dx],
            y: [0, dy],
            scale: [1, 0.2],
            opacity: [1, 0]
          },
          {
            duration: 0.72,
            preset: 'emphasized',
            persist: 'none'
          }
        );

        safetyTimer = setTimeout(cleanup, 1100);
        if (ctrl && ctrl.finished && typeof ctrl.finished.then === 'function') {
          ctrl.finished.then(cleanup, cleanup);
        }
      })(dots[j], j);
    }

    return true;
  }

  /* رصد خودکار تغییر تنظیم سیستم‌عامل Reduced Motion */
  runtime.reducedMotion = detectPrefersReducedMotion();
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      var onChange = function (ev) {
        runtime.reducedMotion = Boolean(ev && ev.matches);
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onChange);
    }
  } catch (e) {}

  syncDocumentProfileAttribute();

  var FlowMotionAPI = {
    version: '1.1.0',
    PROFILES: PROFILES,
    BEZIERS: BEZIERS,
    configure: configure,
    getState: getState,
    getProfile: function () { return runtime.profile; },
    setProfile: setProfile,
    setGpuTier: setGpuTier,
    setMotionScale: setMotionScale,
    isReduced: isReducedMode,
    spring: buildSpringPreset,
    animate: animate,
    stop: stop,
    tabEnter: tabEnter,
    cascadeList: cascadeList,
    flipList: flipList,
    pillStretch: pillStretch,
    metricPop: metricPop,
    fabPop: fabPop,
    checkBurst: checkBurst,
    subpageEnter: subpageEnter,
    modalOpen: modalOpen,
    modalClose: modalClose,
    sparkleBurst: sparkleBurst
  };

  global.FlowMotion = FlowMotionAPI;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FlowMotionAPI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
