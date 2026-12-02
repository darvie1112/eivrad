(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /* 「動きを減らす」が途中で変わったら、読み直して最初から合わせる */
  document.documentElement.classList.toggle('kinetic', !still.matches);
  still.addEventListener('change', () => window.location.reload());
  const stage = document.querySelector('[data-stage]');
  let lookAt = null;

  /* 見出しを1文字ずつ着地させ、「驚」が跳ねた時にモルとトノルがそちらを見る */
  const title = document.querySelector('.hero h1');
  if (title && document.documentElement.classList.contains('kinetic') && !still.matches) {
    title.setAttribute('aria-label', title.textContent);
    let i = 0;
    let jump = null;
    [...title.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const box = document.createDocumentFragment();
      [...node.textContent].forEach((letter) => {
        const span = document.createElement('span');
        span.className = 'ch';
        span.setAttribute('aria-hidden', 'true');
        span.style.setProperty('--i', i);
        span.textContent = letter;
        if (letter === '驚') jump = span;
        box.append(span);
        i += 1;
      });
      node.replaceWith(box);
    });
    title.classList.add('is-split');
    if (jump) {
      window.setTimeout(() => {
        jump.classList.add('is-jump');
        if (lookAt) lookAt(jump);
      }, 1320);
    }
  }

  /* モルとトノルの目がカーソルを追う。座標はNO.33の原画（1600×900）上。 */
  if (stage && !still.matches) {
    const inner = stage.querySelector('.stage');
    const art = inner?.querySelector('img');
    const startEyes = () => {
      if (!art || art.naturalWidth !== 1600 || art.naturalHeight !== 900 || still.matches) return;
      // 座標と色は左右別。curve は閉眼線の両端と二次ベジェの制御点。
      const shapes = [
        { id: 'moru-l', x: 688, y: 333, w: 64, h: 46, cx: 36.2, cy: 17, r: 11.2, ink: '#020000',
          iris: 'M16.5 24Q25 18 36 16.2Q46 15.5 54.5 18L54.5 22.5Q50 35.5 36 35.5Q22 35.5 16.5 24Z',
          bounds: [[10,21,28],[14,17,31],[20,14,35],[28,11,39],[36,9,40],[44,9,38],[50,9,34],[55,10,29],[57,13,26]],
          curve: [11,26.5,35,42.5,56,23.5], top: [24,2,13], bottom: [27,56,24] },
        { id: 'moru-r', x: 858, y: 338, w: 65, h: 48, cx: 33.2, cy: 15.9, r: 12, ink: '#000001',
          iris: 'M13 16.5Q23 14.8 34 17.5Q44 20.5 50.5 24.5L50.5 26.5Q44 35.5 32.5 35.2Q18 34.5 13 19.5Z',
          bounds: [[14,9,30],[17,8,34],[23,7,38],[29,8,40],[35,10,40],[41,12,39],[48,15,35],[53,18,31],[56,21,28]],
          curve: [11.5,19,33,44,54.5,26.5], top: [9,4,20], bottom: [26,55,27] },
        { id: 'tono-l', x: 1122, y: 359, w: 50, h: 49, cx: 25.1, cy: 24.4, r: 9, ink: '#1c0500',
          center: [24.5,25], skin: [226,205,174], curve: [10,27.5,24.5,34.5,39,27.5] },
        { id: 'tono-r', x: 1192, y: 359, w: 51, h: 49, cx: 23.8, cy: 25.8, r: 8.9, ink: '#1a0300',
          center: [24.2,26], skin: [225,205,173], curve: [10,28.5,24.2,35.5,38.5,28.5] },
      ];
      const mix = (a, b, t) => a + (b - a) * t;
      const quad = (a, b, c, t) => mix(mix(a, b, t), mix(b, c, t), t);
      const surface = (w, h) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        return canvas.getContext('2d');
      };
      const layers = document.createDocumentFragment();
      const eyes = shapes.map((shape) => {
        const { x, y, w, h, cx, cy, r, bounds } = shape;
        const ctx = surface(w, h);
        const canvas = ctx.canvas;
        ctx.drawImage(art, x, y, w, h, 0, 0, w, h);
        const rgba = ctx.getImageData(0, 0, w, h).data;
        ctx.clearRect(0, 0, w, h);
        const rgb = (px, py) => {
          const i = 4 * (clamp(Math.round(py), 0, h - 1) * w + clamp(Math.round(px), 0, w - 1));
          return rgba.subarray(i, i + 3);
        };
        const aperture = new Path2D(shape.iris || '');
        if (shape.center) aperture.arc(...shape.center, 13.8, 0, 2 * Math.PI);
        // 元の虹彩の環から色を採る。上瞼の影は補間に混ぜない。
        const ring = [];
        for (let i = 0; i < 32; i++) {
          const angle = i * Math.PI / 16;
          const sx = cx + (r + 2.5) * Math.cos(angle), sy = cy + (r + 2.5) * Math.sin(angle);
          const color = rgb(sx, sy);
          if (ctx.isPointInPath(aperture, sx, sy) && color[0] > color[2] + 22 && color[0] > 75) ring.push([sx, sy, color]);
        }
        const irisBase = surface(w, h), pupil = surface(w, h), lid = surface(w, h);
        const basePixels = ctx.createImageData(w, h), pupilPixels = ctx.createImageData(w, h), lidPixels = ctx.createImageData(w, h);
        const average = (x, y) => [0,1,2].map((c) => (rgb(x-1,y)[c] + 2*rgb(x,y)[c] + rgb(x+1,y)[c])/4);
        const face = bounds?.map(([col, top, bottom]) => ({
          col, top, bottom, above: average(col, top - 3), below: average(col, bottom + 3),
        }));
        const put = (pixels, i, color, alpha) => {
          pixels.data.set(color, i); pixels.data[i + 3] = 255 * clamp(alpha, 0, 1);
        };
        for (let col = 0; col < w; col++) {
          const at = face?.findIndex((p) => p.col >= col + 0.5);
          const a = at > 0 && face[at - 1], b = at > 0 && face[at];
          const t = a ? (col + 0.5 - a.col) / (b.col - a.col) : 0;
          for (let row = 0; row < h; row++) {
            const i = (row * w + col) * 4, px = col + 0.5, py = row + 0.5;
            const d = Math.hypot(px - cx, py - cy);
            if (d < r + 1.6) {
              const color = [0, 0, 0];
              let weights = 0;
              for (const [sx, sy, sample] of ring) {
                const weight = 1 / (2 + (sx-px)**2 + (sy-py)**2)**2;
                weights += weight;
                for (let c = 0; c < 3; c++) color[c] += sample[c] * weight;
              }
              put(basePixels, i, color.map((v) => v / weights), r + 1.6 - d);
              const visible = ctx.isPointInPath(aperture, px, py);
              put(pupilPixels, i, visible ? rgb(col, row) : [2,1,1], r + 0.55 - d);
            }
            if (a) {
              if (shape.id === 'moru-l' && row < 8) continue; // 上瞼の二重線を保護。
              const top = mix(a.top, b.top, t), bot = mix(a.bottom, b.bottom, t);
              const depth = clamp((py - top) / (bot - top), 0, 1);
              const color = [0,1,2].map((c) => mix(mix(a.above[c], b.above[c], t), mix(a.below[c], b.below[c], t), depth));
              const side = clamp(Math.min(px - face[0].col, face.at(-1).col - px) / 2.5, 0, 1);
              const edge = Math.min(py - top, bot - py);
              // 黒線の外側に焼き込まれた明るい縁だけを、隣接する毛色につなぐ。
              const bright = rgb(col, row)[0] - color[0];
              const fringe = clamp((bright - 4) / 10, 0, 1) * clamp(edge + 3.2, 0, 1);
              put(lidPixels, i, color, side * Math.max(clamp(edge + 0.5, 0, 1), fringe));
            } else if (shape.center) {
              const [ox, oy] = shape.center;
              const radius = Math.hypot(px - ox, py - oy);
              // 本体は半径18.3。実画像に残る白いAAのみ、外枠の直近でなじませる。
              const bright = rgb(col, row)[1] - shape.skin[1];
              const fringe = clamp((bright - 3)/7, 0, 1) * clamp(20 - radius, 0, 1);
              const inside = px >= (shape.id === 'tono-l' ? 6 : 5) && px < 43.9 && py >= 6 && py < 45;
              if (inside) put(lidPixels, i, shape.skin, Math.max(18.3 - radius, fringe));
            }
          }
        }
        irisBase.putImageData(basePixels, 0, 0);
        pupil.putImageData(pupilPixels, 0, 0);
        lid.putImageData(lidPixels, 0, 0);
        canvas.className = 'home-eye';
        canvas.dataset.eye = shape.id;
        canvas.setAttribute('aria-hidden', 'true');
        Object.assign(canvas.style, { left: x / 16 + '%', top: y / 9 + '%', width: w / 16 + '%', height: h / 9 + '%' });
        layers.append(canvas);
        // 連続する上下のまぶた。両側は同じ閉眼曲線で合流する。
        const edges = [];
        for (let i = 0; i <= 24; i++) {
          const angle = Math.PI * i / 24, u = (1 - Math.cos(angle)) / 2;
          const [lx, ly, qx, qy, rx, ry] = shape.curve;
          const endX = quad(lx, qx, rx, u), endY = quad(ly, qy, ry, u);
          if (shape.center) {
            const [ox, oy] = shape.center;
            const rise = 18.3 * Math.sin(angle);
            edges.push([ox - 18.3 * Math.cos(angle), oy - rise, oy + rise, endX, endY]);
          } else {
            edges.push([endX, quad(...shape.top, u), quad(...shape.bottom, u), endX, endY]);
          }
        }
        return { ...shape, ctx, aperture, irisBase: irisBase.canvas, pupil: pupil.canvas, lid: lid.canvas, edges, dx: 0, dy: 0 };
      });
      inner.append(layers);
      stage.classList.add('stage-ready');

      const paint = (eye, blink) => {
        const { ctx, w, h } = eye;
        ctx.clearRect(0, 0, w, h);
        if (eye.dx || eye.dy) {
          ctx.save();
          ctx.clip(eye.aperture);
          ctx.drawImage(eye.irisBase, 0, 0);
          ctx.drawImage(eye.pupil, eye.dx, eye.dy);
          ctx.restore();
        }
        if (!blink) return;
        const upper = new Path2D(), lower = new Path2D(), mask = new Path2D();
        const opening = eye.edges.map(([x, top, bot, endX, endY]) => [
          mix(x, endX, blink), mix(top, endY, blink), mix(bot, endY, blink),
        ]);
        // 虹彩はそのまま残し、上下の連続した曲線で囲む開口部だけを抜く。
        mask.rect(0, 0, w, h);
        opening.forEach(([x, a, b], i) => {
          const op = i ? 'lineTo' : 'moveTo';
          upper[op](x, a); lower[op](x, b); mask[op](x, a);
        });
        for (let i = opening.length - 1; i >= 0; i--) mask.lineTo(opening[i][0], opening[i][2]);
        mask.closePath();
        ctx.save();
        ctx.clip(mask, 'evenodd');
        ctx.drawImage(eye.lid, 0, 0);
        ctx.restore();
        ctx.save();
        if (eye.bounds) {
          ctx.beginPath();
          ctx.rect(eye.bounds[0][0], 0, eye.bounds.at(-1)[0] - eye.bounds[0][0], h);
          ctx.clip();
        } else {
          ctx.beginPath(); ctx.arc(...eye.center, 18.3, 0, 2*Math.PI); ctx.clip();
        }
        ctx.strokeStyle = eye.ink;
        ctx.lineWidth = eye.iris ? 2.6 : 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = Math.min(1, blink * 3);
        ctx.stroke(upper);
        if (eye.center && blink < 1) {
          ctx.globalAlpha *= Math.min(1, 4 * (1-blink)) * 0.85;
          ctx.lineWidth = 1.7;
          ctx.stroke(lower);
        }
        ctx.restore();
      };

      let visible = true, aim = null, frame = 0, blinkStart = null;
      let until = 0, sleepTimer = 0, blinkTimer = 0, previous = 0;
      const stop = () => {
        clearTimeout(sleepTimer);
        clearTimeout(blinkTimer);
        cancelAnimationFrame(frame);
        frame = sleepTimer = blinkTimer = until = previous = 0;
        aim = blinkStart = null;
        stage.classList.remove('is-blink');
        for (const eye of eyes) {
          eye.dx = eye.dy = 0;
          eye.ctx.clearRect(0, 0, eye.w, eye.h);
        }
      };
      const sleep = () => {
        if (performance.now() >= until) stop();
        else sleepTimer = setTimeout(sleep, until - performance.now());
      };
      const draw = (now) => {
        frame = 0;
        if (!visible || document.hidden || still.matches || now >= until) { stop(); return; }
        const rate = 1 - Math.exp(-clamp(now - previous, 1, 60) / 52);
        previous = now;
        const elapsed = blinkStart === null ? -1 : Math.max(0, now - blinkStart);
        const blinking = elapsed >= 0 && elapsed < 265;
        stage.classList.toggle('is-blink', blinking);
        if (elapsed >= 265) blinkStart = null;
        let moving = false;
        for (const eye of eyes) {
          const dx = aim ? aim.x - eye.x - eye.cx : 0;
          const dy = aim ? aim.y - eye.y - eye.cy : 0;
          const distance = Math.max(160, Math.hypot(dx, dy));
          const tx = dx / distance * (eye.iris ? 1.8 : 2.0);
          const ty = dy / distance * (eye.iris ? 0.65 : 1.25);
          const near = Math.abs(eye.dx - tx) + Math.abs(eye.dy - ty) < 0.025;
          eye.dx = near ? tx : eye.dx + (tx - eye.dx) * rate;
          eye.dy = near ? ty : eye.dy + (ty - eye.dy) * rate;
          moving ||= !near;
          const phase = elapsed - (eye.iris ? 0 : 95);
          const close = phase < 0 ? 0 : clamp(Math.min(phase / 55, (165 - phase) / 82), 0, 1);
          paint(eye, close);
        }
        if (moving || blinking) frame = requestAnimationFrame(draw);
      };
      const scheduleFrame = () => {
        if (!frame) frame = requestAnimationFrame(draw);
      };
      const blink = () => {
        blinkTimer = 0;
        if (until - performance.now() < 270 || document.hidden || !visible || still.matches) return;
        blinkStart = performance.now();
        scheduleFrame();
        blinkTimer = setTimeout(blink, 3100 + Math.random() * 1600);
      };
      const wake = () => {
        if (!visible || document.hidden || still.matches) return false;
        until = performance.now() + 5000;
        if (!sleepTimer) sleepTimer = setTimeout(sleep, 5000);
        if (!blinkTimer) blinkTimer = setTimeout(blink, 2100 + Math.random() * 550);
        return true;
      };
      const point = (x, y) => {
        const r = art.getBoundingClientRect();
        if (!r.width || !r.height || !wake()) return;
        aim = { x: (x - r.left) / r.width * 1600, y: (y - r.top) / r.height * 900 };
        scheduleFrame();
      };
      lookAt = (target) => {
        const r = target.getBoundingClientRect();
        point(r.left + r.width / 2, r.top + r.height / 2);
      };
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'mouse') point(e.clientX, e.clientY);
      }, { passive: true });
      inner.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse') point(e.clientX, e.clientY);
      }, { passive: true });
      window.addEventListener('pointerout', (e) => {
        if (!e.relatedTarget && e.pointerType === 'mouse' && until) { aim = null; scheduleFrame(); }
      }, { passive: true });
      document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
      still.addEventListener('change', stop);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (!visible) stop();
        }).observe(art);
      }
      wake();
    };
    if (art && typeof art.decode === 'function') art.decode().then(startEyes).catch(() => {});
  }


  /* 動く言葉：スクロールの位置で3拍を進める */
  const verse = document.querySelector('[data-verse]');
  if (verse) {
    const wave = verse.querySelector('[data-wave]');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1200 400');
    svg.setAttribute('preserveAspectRatio', 'none');
    const lines = [0, 1, 2].map(() => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svg.append(path);
      return path;
    });
    wave.append(svg);
    const draw = (t, amp) => {
      lines.forEach((path, n) => {
        let d = '';
        for (let x = 0; x <= 1200; x += 12) {
          const u = x / 1200;
          const swell = Math.sin(u * Math.PI);
          const y = 200 + swell * amp * (Math.sin(u * 19 + t * 6 + n * 1.4) * 62 + Math.sin(u * 47 - t * 9 + n) * 26 + Math.sin(u * 7 + t * 3) * 44);
          d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
        }
        path.setAttribute('d', d);
      });
    };
    draw(0.3, 0.9);
    if (document.documentElement.classList.contains('kinetic')) {
      const stick = verse.querySelector('.verse-stick');
      const film = verse.querySelector('.verse-block--film');
      const tool = verse.querySelector('.verse-block--tool');
      const part = (block) => [...block.querySelectorAll('.v')];
      const soundWords = part(verse.querySelector('.verse-block--sound'));
      const filmWords = part(film);
      const fills = [...film.querySelectorAll('.v--fill')];
      const toolWords = part(tool);
      const icons = [...tool.querySelectorAll('.v-icon')];
      const span = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
      const out = (t) => 1 - (1 - t) ** 3;
      const sweep = (t) => {
        const a = 120 - t * 170;
        return `polygon(${a + 16}% 0,120% 0,120% 100%,${a}% 100%)`;
      };
      const land = (el, t, lift) => {
        const e = out(t);
        el.style.opacity = t <= 0 ? 0 : Math.min(1, t * 2.4);
        el.style.transform = `translateY(${((1 - e) * lift).toFixed(1)}px)`;
      };
      let pending = 0;
      const render = () => {
        pending = 0;
        const r = verse.getBoundingClientRect();
        const view = window.innerHeight;
        if (r.bottom < -40 || r.top > view + 40) return;
        const strip = fills[0].offsetHeight * (1628 / 520);
        /* 固定が解ける位置で1になる。iPhone のバーが出ていても最後の拍まで出し切る */
        const p = clamp(-r.top / (r.height - stick.offsetHeight), 0, 1);
        const enter = clamp(1 - r.top / view, 0, 1);
        soundWords.forEach((el, n) => land(el, span(enter, 0.3 + n * 0.1, 0.72 + n * 0.1), 70));
        if (p < 0.34) draw(enter * 0.8 + p * 3.4, 0.25 + out(span(enter, 0.2, 1)) * 0.75);
        film.style.clipPath = sweep(out(span(p, 0.16, 0.32)));
        filmWords.forEach((el, n) => land(el, span(p, 0.24 + n * 0.035, 0.34 + n * 0.035), 90));
        const shift = -strip * (0.08 + span(p, 0.2, 0.62) * 0.56);
        fills.forEach((el) => el.style.setProperty('--x', `${shift.toFixed(1)}px`));
        tool.style.clipPath = sweep(out(span(p, 0.56, 0.72)));
        toolWords.forEach((el, n) => land(el, span(p, 0.64 + n * 0.018, 0.72 + n * 0.018), 60));
        icons.forEach((el, n) => {
          const t = span(p, 0.8 + n * 0.035, 0.86 + n * 0.035);
          el.style.opacity = Math.min(1, t * 2);
          el.style.transform = `translateY(${((1 - out(t)) * 26).toFixed(1)}px) scale(${(0.86 + out(t) * 0.14).toFixed(3)})`;
        });
      };
      const queue = () => { if (!pending) pending = requestAnimationFrame(render); };
      window.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue, { passive: true });
      render();
    }
  }
  /* ここまで動けば、動く言葉を続けてよいという印。無ければ head の処理が静かな表示へ戻す */
  document.documentElement.setAttribute('data-home', '');

  /* 数字：見えた時に0から数え、目盛りも同じだけ伸びる */
  const facts = [...document.querySelectorAll('[data-fact]')];
  if (facts.length && !still.matches && 'IntersectionObserver' in window) {
    const run = (fact) => {
      const number = fact.querySelector('[data-count]');
      const ticks = fact.querySelector('.fact-ticks');
      const goal = Number(number.dataset.count);
      const start = performance.now() + 450;
      const time = 500 + goal * 50;
      const tick = (now) => {
        const t = clamp((now - start) / time, 0, 1);
        const e = 1 - (1 - t) ** 3;
        number.textContent = String(Math.round(goal * e));
        ticks.style.setProperty('--p', e);
        if (t < 1) requestAnimationFrame(tick);
      };
      /* 桁が減っても横の文が動かないよう、最後の値の幅で止めておく */
      number.style.minWidth = `${number.getBoundingClientRect().width}px`;
      number.textContent = '0';
      ticks.style.setProperty('--p', 0);
      requestAnimationFrame(tick);
    };
    /* 画面に入るまでは本文の数字のまま。数え始めたら必ず最後の値で止まる */
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        watcher.unobserve(entry.target);
        run(entry.target);
      });
    }, { threshold: 0.05 });
    facts.forEach((fact) => watcher.observe(fact));
  }

  /* 動く絵は見えている間だけ再生し、止めるボタンを出す */
  const loops = [...document.querySelectorAll('video[data-loop]')];
  loops.forEach((video) => {
    const cell = video.closest('.home-product-cell');
    const button = cell && cell.querySelector('[data-loop-toggle]');
    const label = button && button.querySelector('.sr-only');
    let stopped = still.matches;
    let inView = false;
    const paint = () => {
      if (!button) return;
      button.classList.toggle('is-stopped', stopped);
      if (label) label.textContent = stopped ? '絵を動かす' : '絵の動きを止める';
    };
    const sync = () => {
      if (stopped || !inView) {
        video.pause();
        return;
      }
      video.play().catch((error) => {
        if (error.name === 'AbortError') return;
        stopped = true;
        paint();
      });
    };
    if (button) {
      button.hidden = false;
      button.addEventListener('click', () => {
        stopped = !stopped;
        paint();
        sync();
      });
    }
    still.addEventListener('change', (event) => {
      if (event.matches) stopped = true;
      paint();
      sync();
    });
    paint();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        sync();
      }, { threshold: 0.25 }).observe(video);
    }
  });
})();
