// Study Timer App — Effects Layer
// Particle background + confetti celebration + reduced-motion support
// Zero external dependencies. All effects degrade gracefully.

(function () {
  "use strict";

  var EFFECTS_MODE_KEY = "study-timer-effects-mode"; // "full" | "light" | "off"
  var particleCanvas = null, particleCtx = null;
  var confettiCanvas = null, confettiCtx = null;
  var particles = [];
  var animFrame = null;
  var mode = "full";
  var confettiActive = false;
  var confettiParticles = [];
  var confettiTimer = null;

  // ── Helpers ──────────────────────────────────────────────────

  function isDark() {
    return document.documentElement.dataset.theme === "dark";
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function getViewportW() { return window.innerWidth || document.documentElement.clientWidth; }

  function rng(min, max) { return Math.random() * (max - min) + min; }

  function savedMode() {
    try { return localStorage.getItem(EFFECTS_MODE_KEY) || "full"; } catch (_) { return "full"; }
  }

  function saveMode(m) {
    try { localStorage.setItem(EFFECTS_MODE_KEY, m); } catch (_) {}
  }

  function applyBodyClass() {
    if (mode === "off") {
      document.body.classList.add("effects-off");
    } else {
      document.body.classList.remove("effects-off");
    }
  }

  // ── Particle count ───────────────────────────────────────────

  function particleCount() {
    var w = getViewportW();
    if (w < 640) return 18;
    if (w < 1100) return 35;
    return 60;
  }

  // ── Particle class ───────────────────────────────────────────

  function Particle(x, y) {
    this.x = x || rng(0, particleCanvas.width);
    this.y = y || rng(0, particleCanvas.height);
    this.r = rng(2.0, 4.5);
    this.vx = rng(-0.15, 0.15);
    this.vy = rng(-0.15, 0.15);
    this.alpha = rng(0.15, 0.35);
    this.alphaDir = rng(0.001, 0.004);
  }

  Particle.prototype.update = function (w, h) {
    this.x += this.vx;
    this.y += this.vy;
    // Wrap around edges
    if (this.x < -10) this.x = w + 10;
    if (this.x > w + 10) this.x = -10;
    if (this.y < -10) this.y = h + 10;
    if (this.y > h + 10) this.y = -10;
    // Breathe alpha
    this.alpha += this.alphaDir;
    if (this.alpha > 0.4 || this.alpha < 0.08) this.alphaDir *= -1;
  };

  Particle.prototype.draw = function (ctx) {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.shadowBlur = 6; ctx.shadowColor = "rgba(129, 140, 248, 0.6)"; ctx.fillStyle = "rgba(165, 180, 255, " + Math.min(1, (this.alpha * 2.5 + 0.35)).toFixed(2) + ")";
    ctx.fill();
  };

  // ── Particle system init / destroy ───────────────────────────

  function initParticles() {
    try {
    particleCanvas = document.getElementById("particleBackground");
    if (!particleCanvas) return;

    // Resize canvas to match viewport
    var dpr = Math.min(window.devicePixelRatio || 1, 2); // cap at 2x for perf
    var w = getViewportW();
    var h = window.innerHeight || document.documentElement.clientHeight;
    particleCanvas.width = w * dpr;
    particleCanvas.height = h * dpr;
    particleCanvas.style.width = w + "px";
    particleCanvas.style.height = h + "px";

    particleCtx = particleCanvas.getContext("2d");
    particleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Create particles
    var count = particleCount();
    particles = [];
    for (var i = 0; i < count; i++) {
      particles.push(new Particle(rng(0, w), rng(0, h)));
    }
  } catch (err) {
    console.warn("Particle init failed:", err);
    particles = [];
    particleCtx = null;
  }

    // Start animation
    if (animFrame) cancelAnimationFrame(animFrame);
    animFrame = requestAnimationFrame(animateParticles);
    if (particleCanvas) particleCanvas.classList.add("loaded");
  }

  function animateParticles() {
    if (!particleCtx || !particleCanvas) return;
    if (mode === "off" || !isDark()) {
      // In light mode, hide particles entirely
      particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
      animFrame = requestAnimationFrame(animateParticles);
    if (particleCanvas) particleCanvas.classList.add("loaded");
      return;
    }

    var w = particleCanvas.width / (Math.min(window.devicePixelRatio || 1, 2));
    var h = particleCanvas.height / (Math.min(window.devicePixelRatio || 1, 2));

    particleCtx.clearRect(0, 0, w, h);

    for (var i = 0; i < particles.length; i++) {
      particles[i].update(w, h);
      particles[i].draw(particleCtx);
    }

    // Draw connecting lines for nearby particles (subtle)
    if (particles.length > 10) {
      for (var i = 0; i < particles.length; i++) {
        for (var j = i + 1; j < particles.length; j++) {
          var dx = particles[i].x - particles[j].x;
          var dy = particles[i].y - particles[j].y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            var alpha = (1 - dist / 120) * 0.35;
            particleCtx.beginPath();
            particleCtx.moveTo(particles[i].x, particles[i].y);
            particleCtx.lineTo(particles[j].x, particles[j].y);
            particleCtx.strokeStyle = "rgba(255, 255, 255, " + alpha.toFixed(3) + ")";
            particleCtx.lineWidth = 0.8;
            particleCtx.stroke();
          }
        }
      }
    }

    animFrame = requestAnimationFrame(animateParticles);
    if (particleCanvas) particleCanvas.classList.add("loaded");
  }

  function destroyParticles() {
    if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
    particles = [];
    if (particleCtx && particleCanvas) {
      particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    }
    particleCtx = null;
    particleCanvas = null;
  }

  function resizeParticles() {
    if (mode === "off" || !isDark()) return;
    destroyParticles();
    initParticles();
  }

  // ── Confetti system ──────────────────────────────────────────

  function ConfettiPiece(x, y) {
    this.x = x;
    this.y = y;
    this.vx = rng(-8, 8);
    this.vy = rng(-14, -4);
    this.gravity = rng(0.3, 0.7);
    this.r = rng(3, 7);
    this.rotation = rng(0, Math.PI * 2);
    this.rotSpeed = rng(-0.2, 0.2);
    this.alpha = 1;
    this.fadeSpeed = rng(0.008, 0.025);
    this.color = CONFETTI_COLORS[Math.floor(rng(0, CONFETTI_COLORS.length))];
  }

  var CONFETTI_COLORS = ["#4f46e5","#059669","#f59e0b","#ef4444","#6366f1","#14b8a6","#ec4899","#8b5cf6","#f97316","#06b6d4"];

  ConfettiPiece.prototype.update = function () {
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.99;
    this.rotation += this.rotSpeed;
    this.alpha = Math.max(0, this.alpha - this.fadeSpeed);
  };

  ConfettiPiece.prototype.draw = function (ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.r / 2, -this.r / 2, this.r, this.r);
    ctx.restore();
  };

  function fireConfetti(sourceX, sourceY) {
    if (mode === "off" || prefersReducedMotion()) return;

  if (confettiActive) {
    confettiActive = false;
    if (confettiTimer) { clearTimeout(confettiTimer); confettiTimer = null; }
    confettiParticles = [];
  }

    confettiCanvas = document.getElementById("confettiCanvas");
    if (!confettiCanvas) return;

    var w = getViewportW();
    var h = window.innerHeight || document.documentElement.clientHeight;
    confettiCanvas.width = w;
    confettiCanvas.height = h;
    confettiCanvas.style.width = w + "px";
    confettiCanvas.style.height = h + "px";

    confettiCtx = confettiCanvas.getContext("2d");

    var cx = sourceX || w / 2;
    var cy = sourceY || h / 2;

    confettiParticles = [];
    var count = getViewportW() < 640 ? 60 : 100;
    for (var i = 0; i < count; i++) {
      confettiParticles.push(new ConfettiPiece(cx, cy));
    }

    confettiActive = true;
    requestAnimationFrame(animateConfetti);

    // Auto-stop after 2s
    confettiTimer = setTimeout(function () {
      confettiActive = false;
      if (confettiCtx && confettiCanvas) {
        confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
      }
      confettiParticles = [];
    }, 2200);
  }

  function animateConfetti() {
    if (!confettiActive || !confettiCtx || !confettiCanvas) return;

    var w = confettiCanvas.width;
    var h = confettiCanvas.height;
    confettiCtx.clearRect(0, 0, w, h);

    var alive = false;
    for (var i = 0; i < confettiParticles.length; i++) {
      var p = confettiParticles[i];
      p.update();
      if (p.alpha > 0 && p.y < h + 20) {
        p.draw(confettiCtx);
        alive = true;
      }
    }

    if (alive && confettiActive) {
      requestAnimationFrame(animateConfetti);
    } else {
      confettiActive = false;
      confettiCtx.clearRect(0, 0, w, h);
    }
  }

  // ── Mode management ──────────────────────────────────────────

  function setMode(m) {
    mode = m;
    saveMode(m);
    applyBodyClass();
    window.dispatchEvent(new CustomEvent("study-effects-change", { detail: { mode: mode } }));

    if (mode === "off") {
      destroyParticles();
    } else if (mode === "full" || mode === "light") {
      if (isDark()) {
        destroyParticles();
        initParticles();
      }
    }
  }

  function cycleMode() {
    var next = { full: "light", light: "off", off: "full" };
    setMode(next[mode] || "full");
    return mode;
  }

  // ── Event listeners ──────────────────────────────────────────

  function onThemeChange() {
    if (mode === "off" || prefersReducedMotion()) {
      destroyParticles();
      return;
    }
    if (isDark()) {
      destroyParticles();
      initParticles();
    } else {
      destroyParticles(); // hide particles in light mode
    }
  }

  function onResize() {
    if (confettiActive) return; // don't resize during confetti
    resizeParticles();
  }

  // ── Init ─────────────────────────────────────────────────────

  function init() {
    mode = savedMode();
    if (prefersReducedMotion() && !localStorage.getItem(EFFECTS_MODE_KEY)) mode = "off";
    applyBodyClass();

    // Only init particles in dark mode + effects enabled
    if (mode !== "off" && isDark()) {
      initParticles();
    }

    // Listen for theme changes
    window.addEventListener("study-theme-change", onThemeChange);

    // Listen for completion events from timer.js
    window.addEventListener("study-completed", function (e) {
      var detail = e.detail || {};
      fireConfetti(detail.x, detail.y);
    });

    // Debounced resize
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(onResize, 200);
    });

    // Reduced motion detection
    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.addEventListener) {
      mq.addEventListener("change", function (e) {
        if (e.matches) {
          setMode("off");
        } else {
          mode = savedMode();
          applyBodyClass();
          if (isDark()) initParticles();
        }
      });
    }

    // Pause/resume particles when tab is hidden
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
      } else {
        if (mode !== "off" && isDark() && particleCtx && particleCanvas && !animFrame) {
          animFrame = requestAnimationFrame(animateParticles);
    if (particleCanvas) particleCanvas.classList.add("loaded");
        }
      }
    });
  }

  // ── Expose public API ────────────────────────────────────────

  window.studyEffects = {
    init: init,
    fireConfetti: fireConfetti,
    setMode: setMode,
    cycleMode: cycleMode,
    getMode: function () { return mode; },
    debug: function () {
      var c = document.getElementById("particleBackground");
      var ctx = c ? c.getContext("2d") : null;
      var nts = 0;
      if (c && ctx && c.width > 0 && c.height > 0) {
        try {
          var img = ctx.getImageData(0, 0, c.width, c.height).data;
          for (var i = 3; i < img.length; i += 4 * 300) {
            if (img[i] !== 0) nts++;
          }
        } catch (_) {}
      }
      return {
        mode: mode,
        isDark: isDark(),
        reducedMotion: prefersReducedMotion(),
        particleCount: particles.length,
        isCanvas: c instanceof HTMLCanvasElement,
        loaded: c ? c.classList.contains("loaded") : false,
        canvasWidth: c ? c.width : null,
        canvasHeight: c ? c.height : null,
        rect: c ? c.getBoundingClientRect() : null,
        opacity: c ? getComputedStyle(c).opacity : null,
        display: c ? getComputedStyle(c).display : null,
        visibility: c ? getComputedStyle(c).visibility : null,
        zIndex: c ? getComputedStyle(c).zIndex : null,
        blendMode: c ? getComputedStyle(c).mixBlendMode : null,
        nonTransparentSample: nts,
        animRunning: !!animFrame,
      };
    },
    forceDebugDraw: function () {
      var c = document.getElementById("particleBackground");
      if (!c) return "no canvas";
      var ctx = c.getContext("2d");
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = "rgba(0, 255, 255, 0.95)";
      ctx.shadowBlur = 12;
      ctx.shadowColor = "rgba(0, 255, 255, 0.9)";
      for (var i = 0; i < 100; i++) {
        ctx.beginPath();
        ctx.arc(
          Math.random() * (c.width / (Math.min(window.devicePixelRatio || 1, 2))),
          Math.random() * (c.height / (Math.min(window.devicePixelRatio || 1, 2))),
          8, 0, Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
      return "drew 100 cyan dots with glow";
    }
  };

  // Auto-init on DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
