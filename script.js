// ===== Arc's Atelier — Extraordinary Script v3 =====
(function () {
    'use strict';

    // ======================== CANVAS NEEDLE INTRO ========================
    const canvas = document.getElementById('needleCanvas');
    const ctx = canvas.getContext('2d');
    const intro = document.getElementById('intro');
    const introBrand = document.getElementById('introBrand');
    const nav = document.getElementById('nav');

    let W, H, dpr;
    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth; H = window.innerHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // Needle
    const ndl = {
        x: W / 2, y: -150,
        targetY: H * 0.45,
        w: 3.5, len: 120, tipLen: 22,
        speed: 0, gravity: 0.32,
        bounceCount: 0,
        phase: 0, // 0=fall, 1=bounce, 2=settle, 3=glow, 4=fadeBrand
        alpha: 0, glowAlpha: 0,
        rotation: 0 // very subtle rotation
    };

    // Thread trail (follows needle eye)
    const thread = [];
    const maxThread = 120;
    // Ripple rings
    const rings = [];
    // Spark particles
    const sparks = [];
    // Ambient dust
    const dust = [];
    for (let i = 0; i < 40; i++) {
        dust.push({
            x: Math.random() * W, y: Math.random() * H,
            vx: (Math.random() - .5) * .2, vy: (Math.random() - .5) * .15,
            size: Math.random() * 1.5 + .3,
            alpha: Math.random() * .12 + .02
        });
    }

    const gold = '#D4AF37';
    const goldRgb = '212,175,55';

    function drawDust() {
        dust.forEach(d => {
            d.x += d.vx; d.y += d.vy;
            if (d.x < 0) d.x = W; if (d.x > W) d.x = 0;
            if (d.y < 0) d.y = H; if (d.y > H) d.y = 0;
            ctx.fillStyle = `rgba(${goldRgb},${d.alpha})`;
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    function drawThread() {
        if (thread.length < 3) return;
        ctx.save();
        for (let i = 1; i < thread.length; i++) {
            const t = i / thread.length;
            ctx.strokeStyle = `rgba(${goldRgb},${t * 0.5})`;
            ctx.lineWidth = 1 + t * 0.8;
            ctx.beginPath();
            ctx.moveTo(thread[i - 1].x, thread[i - 1].y);
            ctx.lineTo(thread[i].x, thread[i].y);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawNeedle() {
        ctx.save();
        ctx.translate(ndl.x, ndl.y);
        ctx.rotate(ndl.rotation);
        ctx.globalAlpha = ndl.alpha;

        // Shadow glow
        ctx.shadowBlur = 20 + ndl.glowAlpha * 30;
        ctx.shadowColor = `rgba(${goldRgb},${0.3 + ndl.glowAlpha * 0.4})`;

        // Shaft gradient
        const sg = ctx.createLinearGradient(0, 0, 0, ndl.len);
        sg.addColorStop(0, '#ddd');
        sg.addColorStop(0.3, '#f5f5f5');
        sg.addColorStop(0.6, '#ccc');
        sg.addColorStop(1, '#999');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.roundRect(-ndl.w / 2, 0, ndl.w, ndl.len, 1.5);
        ctx.fill();

        // Gold tip
        ctx.shadowColor = `rgba(${goldRgb},${0.5 + ndl.glowAlpha * 0.5})`;
        const tg = ctx.createLinearGradient(0, ndl.len, 0, ndl.len + ndl.tipLen);
        tg.addColorStop(0, gold);
        tg.addColorStop(1, '#F5E6A3');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(-ndl.w / 2 - 1, ndl.len);
        ctx.lineTo(ndl.w / 2 + 1, ndl.len);
        ctx.lineTo(0, ndl.len + ndl.tipLen);
        ctx.closePath();
        ctx.fill();

        // Eye
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(180,180,180,${ndl.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 12, 3, 6, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }

    function drawRings() {
        rings.forEach(r => {
            ctx.save();
            ctx.strokeStyle = `rgba(${goldRgb},${r.alpha})`;
            ctx.lineWidth = r.lw;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        });
    }

    function drawSparks() {
        sparks.forEach(s => {
            ctx.save();
            ctx.globalAlpha = s.alpha;
            ctx.shadowBlur = 8;
            ctx.shadowColor = `rgba(245,230,163,.6)`;
            ctx.fillStyle = gold;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    function spawnImpact() {
        const bx = ndl.x, by = ndl.y + ndl.len + ndl.tipLen;
        for (let i = 0; i < 5; i++) {
            rings.push({ x: bx, y: by, r: 3, alpha: .7 - i * .1, lw: 2 - i * .3, speed: 1.8 + i * .6 });
        }
        for (let i = 0; i < 28; i++) {
            const a = (Math.PI * 2 / 28) * i + Math.random() * .4;
            const v = 2 + Math.random() * 4;
            sparks.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, size: .8 + Math.random() * 2.5, alpha: 1 });
        }
    }

    let t0 = null, done = false;

    function loop(ts) {
        if (!t0) t0 = ts;
        const dt = ts - t0;
        ctx.clearRect(0, 0, W, H);

        drawDust();

        // Phase 0: Falling
        if (ndl.phase === 0) {
            ndl.alpha = Math.min(1, dt / 300);
            ndl.speed += ndl.gravity;
            ndl.y += ndl.speed;
            ndl.rotation = Math.sin(dt * 0.003) * 0.015; // tiny sway

            // Thread follows eye
            if (dt > 150) {
                thread.push({ x: ndl.x + Math.sin(dt * 0.006) * 18, y: ndl.y + 5 });
                if (thread.length > maxThread) thread.shift();
            }

            const tipY = ndl.y + ndl.len + ndl.tipLen;
            if (tipY >= ndl.targetY) {
                ndl.y = ndl.targetY - ndl.len - ndl.tipLen;
                ndl.speed = -ndl.speed * 0.3; // bounce
                ndl.phase = 1;
                ndl.bounceCount++;
                spawnImpact();
            }
        }

        // Phase 1: Bouncing
        if (ndl.phase === 1) {
            ndl.speed += ndl.gravity * 0.5;
            ndl.y += ndl.speed;
            ndl.rotation *= 0.9;

            const tipY = ndl.y + ndl.len + ndl.tipLen;
            if (tipY >= ndl.targetY) {
                ndl.y = ndl.targetY - ndl.len - ndl.tipLen;
                ndl.bounceCount++;
                if (ndl.bounceCount >= 3) {
                    ndl.phase = 2;
                    ndl.speed = 0;
                    ndl.rotation = 0;
                } else {
                    ndl.speed = -ndl.speed * 0.25;
                }
            }
        }

        // Phase 2: Settled — glow up
        if (ndl.phase === 2) {
            ndl.glowAlpha = Math.min(1, ndl.glowAlpha + 0.015);
            if (ndl.glowAlpha >= 0.95) {
                ndl.phase = 3;
                // Start fading needle, show brand
                introBrand.classList.add('show');
            }
        }

        // Phase 3: Fade needle, brand visible
        if (ndl.phase === 3) {
            ndl.alpha = Math.max(0, ndl.alpha - 0.012);
            // Thread fades
            thread.forEach(t => { if (t.alpha === undefined) t.alpha = 0.5; t.alpha -= 0.005; });
        }

        // Update rings
        rings.forEach(r => { r.r += r.speed; r.alpha -= 0.008; r.lw = Math.max(.3, r.lw - .005); });
        // Update sparks
        sparks.forEach(s => { s.x += s.vx; s.y += s.vy; s.vy += 0.06; s.alpha -= 0.015; s.vx *= 0.99; });

        // Draw
        drawThread();
        drawNeedle();
        drawRings();
        drawSparks();

        if (!done) requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // Auto enter after full intro
    setTimeout(() => { if (!done) enterSite(); }, 6500);

    // Click anywhere on intro to skip
    intro.addEventListener('click', () => { if (!done && ndl.phase >= 2) enterSite(); });

    function enterSite() {
        if (done) return;
        done = true;
        intro.classList.add('gone');
        nav.classList.add('show');
        revealHero();
        typewriter();
        heroParticles();
    }

    // ======================== HERO ========================
    function revealHero() {
        document.querySelectorAll('.hero .anim').forEach(el => {
            const d = parseInt(el.dataset.delay || 0);
            setTimeout(() => el.classList.add('vis'), 300 + d);
        });
    }

    // ======================== TYPEWRITER ========================
    function typewriter() {
        const el = document.getElementById('typewriter');
        if (!el) return;
        const texts = [
            'Embroidery · Aari Work · Couture',
            'Rooted in Mughal Heritage',
            'Where every stitch tells a story',
            'Crafted with passion & precision'
        ];
        let ti = 0, ci = 0, del = false;
        function tick() {
            const cur = texts[ti];
            if (!del) {
                el.textContent = cur.substring(0, ci + 1);
                ci++;
                if (ci === cur.length) { del = true; setTimeout(tick, 2500); return; }
                setTimeout(tick, 50 + Math.random() * 40);
            } else {
                el.textContent = cur.substring(0, ci - 1);
                ci--;
                if (ci === 0) { del = false; ti = (ti + 1) % texts.length; setTimeout(tick, 300); return; }
                setTimeout(tick, 25);
            }
        }
        setTimeout(tick, 600);
    }

    // ======================== HERO PARTICLES (canvas) ========================
    function heroParticles() {
        const hc = document.getElementById('heroCanvas');
        if (!hc) return;
        const hx = hc.getContext('2d');
        const pdpr = Math.min(window.devicePixelRatio || 1, 2);
        function rz() {
            hc.width = hc.parentElement.offsetWidth * pdpr;
            hc.height = hc.parentElement.offsetHeight * pdpr;
            hc.style.width = hc.parentElement.offsetWidth + 'px';
            hc.style.height = hc.parentElement.offsetHeight + 'px';
            hx.setTransform(pdpr, 0, 0, pdpr, 0, 0);
        }
        rz();
        window.addEventListener('resize', rz);

        const pw = hc.parentElement.offsetWidth;
        const ph = hc.parentElement.offsetHeight;
        const pts = [];
        for (let i = 0; i < 50; i++) {
            pts.push({
                x: Math.random() * pw, y: Math.random() * ph,
                vx: (Math.random() - .5) * .3,
                vy: -Math.random() * .4 - .1,
                size: Math.random() * 2 + .5,
                alpha: Math.random() * .25 + .05,
                pulse: Math.random() * Math.PI * 2
            });
        }
        function draw() {
            hx.clearRect(0, 0, pw, ph);
            pts.forEach(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.pulse += .02;
                if (p.y < -10) { p.y = ph + 10; p.x = Math.random() * pw; }
                if (p.x < -10) p.x = pw + 10;
                if (p.x > pw + 10) p.x = -10;
                const a = p.alpha * (0.6 + Math.sin(p.pulse) * 0.4);
                hx.fillStyle = `rgba(212,175,55,${a})`;
                hx.beginPath();
                hx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                hx.fill();
            });
            requestAnimationFrame(draw);
        }
        draw();
    }

    // ======================== SCROLL REVEALS ========================
    const obs = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (e.isIntersecting) {
                const d = parseInt(e.target.dataset.delay || 0);
                setTimeout(() => e.target.classList.add('vis'), d);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('.anim').forEach(el => obs.observe(el));

    // ======================== NAV ========================
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('navMenu');
    hamburger.addEventListener('click', () => {
        hamburger.classList.toggle('open');
        navMenu.classList.toggle('open');
    });
    navMenu.querySelectorAll('.nav-a').forEach(a => {
        a.addEventListener('click', () => { hamburger.classList.remove('open'); navMenu.classList.remove('open'); });
    });
    window.addEventListener('scroll', () => {
        nav.classList.toggle('scrolled', window.scrollY > 60);
        document.querySelectorAll('section[id]').forEach(sec => {
            const link = document.querySelector(`.nav-a[href="#${sec.id}"]`);
            if (link) link.classList.toggle('active', window.scrollY >= sec.offsetTop - 120 && window.scrollY < sec.offsetTop + sec.offsetHeight - 120);
        });
    });

    // ======================== COUNTERS ========================
    const cObs = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (e.isIntersecting) {
                e.target.querySelectorAll('.a-num[data-to]').forEach(c => {
                    const to = +c.dataset.to;
                    let cur = 0;
                    const step = to / 50;
                    const iv = setInterval(() => {
                        cur += step;
                        if (cur >= to) { c.textContent = to; clearInterval(iv); }
                        else c.textContent = Math.floor(cur);
                    }, 30);
                });
                cObs.unobserve(e.target);
            }
        });
    }, { threshold: 0.4 });
    const stats = document.querySelector('.a-stats');
    if (stats) cObs.observe(stats);

    // ======================== CONTACT FORM ========================
    const form = document.getElementById('contactForm');
    const cfOk = document.getElementById('cfOk');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const btn = document.getElementById('cfSub');
            btn.disabled = true;
            btn.style.opacity = '.5';
            btn.querySelector('span').textContent = 'Stitching...';
            setTimeout(() => {
                form.style.display = 'none';
                cfOk.classList.add('show');
            }, 1500);
        });
    }

    // ======================== SMOOTH SCROLL ========================
    document.querySelectorAll('a[href^="#"]').forEach(a => {
        a.addEventListener('click', (e) => {
            e.preventDefault();
            const t = document.querySelector(a.getAttribute('href'));
            if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    // ======================== EASTER EGG ========================
    let eggClicks = 0;
    const eggTrigger = document.getElementById('eggTrigger');
    const eggOverlay = document.getElementById('eggOverlay');
    const eggClose = document.getElementById('eggClose');

    if (eggTrigger) {
        eggTrigger.addEventListener('click', () => {
            eggClicks++;
            // Playful shake on each click
            eggTrigger.style.transform = `rotate(${eggClicks * 25}deg) scale(${1 + eggClicks * 0.08})`;
            if (eggClicks >= 7) {
                eggOverlay.classList.add('show');
                eggClicks = 0;
                eggTrigger.style.transform = '';
            }
        });
    }
    if (eggClose) {
        eggClose.addEventListener('click', () => eggOverlay.classList.remove('show'));
    }
    if (eggOverlay) {
        eggOverlay.addEventListener('click', (e) => {
            if (e.target === eggOverlay) eggOverlay.classList.remove('show');
        });
    }


    // ======================== SECTION PARTICLES (all sections) ========================
    function initSectionParticles(canvas) {
        if (!canvas) return;
        const section = canvas.parentElement;
        const sx = canvas.getContext('2d');
        const pdpr = Math.min(window.devicePixelRatio || 1, 2);
        let sw, sh;

        function resize() {
            sw = section.offsetWidth;
            sh = section.offsetHeight;
            canvas.width = sw * pdpr;
            canvas.height = sh * pdpr;
            canvas.style.width = sw + 'px';
            canvas.style.height = sh + 'px';
            sx.setTransform(pdpr, 0, 0, pdpr, 0, 0);
        }
        resize();
        window.addEventListener('resize', resize);

        const count = Math.min(35, Math.floor(sw * sh / 20000));
        const pts = [];
        for (let i = 0; i < count; i++) {
            pts.push({
                x: Math.random() * sw, y: Math.random() * sh,
                vx: (Math.random() - .5) * .25,
                vy: -Math.random() * .3 - .05,
                size: Math.random() * 1.8 + .4,
                alpha: Math.random() * .2 + .03,
                pulse: Math.random() * Math.PI * 2
            });
        }

        let animId = null;
        let isVisible = false;

        function draw() {
            if (!isVisible) { animId = null; return; }
            sx.clearRect(0, 0, sw, sh);
            pts.forEach(p => {
                p.x += p.vx;
                p.y += p.vy;
                p.pulse += .015;
                if (p.y < -10) { p.y = sh + 10; p.x = Math.random() * sw; }
                if (p.x < -10) p.x = sw + 10;
                if (p.x > sw + 10) p.x = -10;
                const a = p.alpha * (0.5 + Math.sin(p.pulse) * 0.5);
                sx.fillStyle = `rgba(212,175,55,${a})`;
                sx.beginPath();
                sx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                sx.fill();
            });
            animId = requestAnimationFrame(draw);
        }

        // Only animate when section is visible
        const sObs = new IntersectionObserver((entries) => {
            entries.forEach(e => {
                isVisible = e.isIntersecting;
                if (isVisible && !animId) {
                    resize();
                    draw();
                }
            });
        }, { threshold: 0.05 });
        sObs.observe(section);
    }

    // Init all section particle canvases
    document.querySelectorAll('.section-particles').forEach(c => initSectionParticles(c));

    // ======================== CURSOR TRAIL (desktop only) ========================
    if (window.matchMedia('(pointer: fine)').matches) {
        const trail = [];
        const trailCount = 12;
        for (let i = 0; i < trailCount; i++) {
            const d = document.createElement('div');
            d.style.cssText = `position:fixed;pointer-events:none;width:${4 - i * .25}px;height:${4 - i * .25}px;background:rgba(212,175,55,${.2 - i * .015});border-radius:50%;z-index:99998;transition:transform ${60 + i * 15}ms ease;will-change:transform;`;
            document.body.appendChild(d);
            trail.push(d);
        }
        let mx = 0, my = 0;
        document.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; });
        function updateTrail() {
            trail.forEach((d, i) => {
                setTimeout(() => { d.style.transform = `translate(${mx - 2}px, ${my - 2}px)`; }, i * 20);
            });
            requestAnimationFrame(updateTrail);
        }
        updateTrail();
    }

})();
