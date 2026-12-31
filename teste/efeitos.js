(() => {
  // Carrossel da loja: funciona mesmo com as animações desligadas
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const street = document.querySelector('.street');
  document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () =>
    street.scrollBy({ left: b.dataset.step * street.firstElementChild.offsetWidth, behavior: calm ? 'auto' : 'smooth' })));
  if (calm) return;

  const root = document.documentElement;
  const rand = (a, b) => a + Math.random() * (b - a);

  // Filtro da borda elétrica
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="electric" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="turbulence" baseFrequency=".035" numOctaves="2" result="n"><animate attributeName="seed" values="1;5;9;2;7;4;8;3" dur=".7s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="12" xChannelSelector="R" yChannelSelector="G"/>
    </filter></svg>`);

  // Brasas, faíscas e raios
  const canvas = Object.assign(document.createElement('canvas'), { className: 'fx-canvas' });
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const c = canvas.getContext('2d');
  let w, h, embers = [], sparks = [], bolts = [];
  const ember = y => ({ x: rand(0, w), y, r: rand(.6, 2.2), v: rand(14, 46), s: rand(0, 6), a: rand(.25, .9) });
  const resize = () => {
    const d = Math.min(devicePixelRatio, 1.5);
    w = innerWidth; h = innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.min(90, Math.round(w / 12));
    embers = Array.from({ length: n }, () => ember(rand(0, h)));
  };
  addEventListener('resize', resize);
  resize();

  const jag = (x1, y1, x2, y2) => {
    let p = [[x1, y1], [x2, y2]];
    for (let off = Math.hypot(x2 - x1, y2 - y1) / 7; off > 3; off /= 2)
      p = p.flatMap((a, i) => i ? [[(a[0] + p[i - 1][0]) / 2 + rand(-off, off), (a[1] + p[i - 1][1]) / 2 + rand(-off, off)], a] : [a]);
    return p;
  };
  const strike = (x1, y1, x2, y2, power = 1) => bolts.push({ p: jag(x1, y1, x2, y2), t: 0, power });
  const burst = (x, y, n = 26) => {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(60, 340); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, t: 0 }); }
  };

  let last = performance.now(), next = 6, lastY = scrollY, skew = 0;
  const frame = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ff3b50';
    for (const e of embers) {
      e.y -= e.v * dt; e.x += Math.sin(now / 900 + e.s) * 12 * dt;
      if (e.y < -5) Object.assign(e, ember(h + 5));
      c.globalAlpha = e.a * (.6 + .4 * Math.sin(now / 200 + e.s));
      c.beginPath(); c.arc(e.x, e.y, e.r, 0, 6.28); c.fill();
    }
    sparks = sparks.filter(s => (s.t += dt) < .7);
    c.strokeStyle = '#ff8a96'; c.lineWidth = 2;
    for (const s of sparks) {
      s.vy += 620 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      c.globalAlpha = 1 - s.t / .7;
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * .035, s.y - s.vy * .035); c.stroke();
    }
    bolts = bolts.filter(b => (b.t += dt) < .55);
    c.lineJoin = 'round';
    for (const b of bolts) {
      const a = (1 - b.t / .55) * b.power;
      for (const [width, color, k] of [[22, '#e52b40', .12], [9, '#e52b40', .35], [2.5, '#ffe3e6', 1]]) {
        c.globalAlpha = a * k; c.lineWidth = width * b.power; c.strokeStyle = color;
        c.beginPath(); b.p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke();
      }
    }
    c.globalAlpha = 1;
    if ((next -= dt) < 0) { next = rand(6, 11); const x = rand(0, w); strike(x, -10, x + rand(-200, 200), rand(h * .4, h * .9), .55); }

    // As faixas inclinam com a velocidade da rolagem
    const target = Math.max(-16, Math.min(16, (scrollY - lastY) * -.5)); lastY = scrollY;
    const eased = skew + (target - skew) * .12;
    if (Math.abs(eased - skew) > .01) root.style.setProperty('--skew', (skew = eased).toFixed(2) + 'deg');
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Sons: gerados no ElevenLabs e cortados para as cenas. Tempos em segundos
  const clips = {};
  const loadClips = () => Promise.all(['coracao', 'trovao', 'guitarra', 'impacto', 'rasgo', 'skate', 'feixe', 'mergulho'].map(async n => {
    try {
      const file = await (await fetch(`assets/som/${n}.mp3`)).arrayBuffer();
      clips[n] = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(file);
    } catch {} // Sem um som, a cena segue sem ele
  }));
  let clipsReady;
  try { if (root.classList.contains('intro') || sessionStorage.som) clipsReady = loadClips(); } catch {}

  const studio = (ctx, t0) => {
    const master = ctx.createGain(), limiter = ctx.createDynamicsCompressor(), out = ctx.createGain();
    limiter.threshold.value = -9; limiter.ratio.value = 12; limiter.attack.value = .002;
    out.gain.value = .6;
    master.connect(limiter).connect(out).connect(ctx.destination);
    // from: onde começa dentro do som; dur: corta antes do fim
    const clip = (name, at, { g = 1, rate = 1, from = 0, dur } = {}) => {
      if (!clips[name]) return;
      const src = ctx.createBufferSource(), v = ctx.createGain(), t = t0 + at;
      src.buffer = clips[name]; src.playbackRate.value = rate;
      src.start(t, from);
      v.gain.setValueAtTime(g, t);
      if (dur) { v.gain.setValueAtTime(g, t + dur); v.gain.linearRampToValueAtTime(0, t + dur + .08); src.stop(t + dur + .1); }
      src.connect(v).connect(master);
    };
    return { master, clip };
  };

  // Trilha da abertura; os tempos seguem as cenas abaixo
  const score = (ctx, t0) => {
    const { master, clip } = studio(ctx, t0);
    clip('coracao', 0, { dur: 1.3 });
    clip('mergulho', .25, { g: .45 });
    clip('trovao', 1.3, { dur: 1.6 });
    [1, 1, 1.19, 1.33].forEach((rate, i) => clip('guitarra', 2.15 + i * .3, { rate, dur: i < 3 ? .26 : .9 }));
    clip('mergulho', 2.8, { g: .8 });
    clip('impacto', 3.85, { g: 1.1 });
    clip('rasgo', 4.9);
    clip('skate', 5.25);
    return master;
  };

  // Abertura: toca uma vez por visita; ?abertura no endereço repete
  if (root.classList.contains('intro')) {
    document.body.insertAdjacentHTML('beforeend', `<div id="intro">
      <i></i><i></i>
      <div class="eyes" aria-hidden="true"><img src="assets/ozzy-bracos.png" alt=""></div>
      <div class="cuts" aria-hidden="true"><img alt=""><b></b></div>
      <div class="mark" aria-hidden="true"><span><img src="assets/logo.png?v=2" alt=""><img src="assets/logo.png?v=2" alt=""></span><strong>${[...'Krypt'].map((l, i) => `<em style="--i:${i}">${l}</em>`).join('')}</strong></div>
      <div class="gate"><button type="button">Entrar com som</button><button type="button">Entrar sem som</button></div>
      <button class="skip" type="button" aria-label="Pular abertura">Pular</button></div>`);
    const intro = document.getElementById('intro'), [loud, quiet] = intro.querySelectorAll('.gate button');
    const page = document.querySelectorAll('main, footer');
    const [cutImg, cutWord] = intro.querySelectorAll('.cuts > *');
    const cuts = [['Anime', 'skate'], ['Rock', 'rock'], ['Dark', 'bracos'], ['Streetwear', 'skate']].map(([t, f]) => [t, `assets/ozzy-${f}.png`]);
    let timers = [], done = false, audio, volume;
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const scene = s => { intro.dataset.scene = s; };
    const open = ended => {
      if (done) return;
      done = true;
      // Pulou: o som some junto
      if (volume && ended !== true) volume.gain.setTargetAtTime(0, audio.currentTime, .05);
      if (audio) setTimeout(() => audio.close(), 4000);
      timers.forEach(clearTimeout);
      strike(-20, h + 20, w + 20, -20);
      scene('open');
      root.classList.add('play');
      page.forEach(p => { p.inert = false; });
      setTimeout(() => { intro.remove(); root.classList.remove('intro-on'); }, 800);
    };
    const start = async withSound => {
      // Os cliques do site respeitam a mesma escolha
      try { sessionStorage.som = withSound ? 1 : ''; } catch {}
      if (withSound) {
        // Sem suporte a som, a abertura segue muda
        try {
          audio = new AudioContext();
          await Promise.race([Promise.all([audio.resume(), clipsReady]), new Promise(r => setTimeout(r, 1500))]);
          volume = score(audio, audio.currentTime + .03);
        } catch { audio = null; }
      }
      if (done) return;
      scene('eyes');
      at(1300, () => { scene('lit'); strike(w * .2, -10, w * .32, h); strike(w * .85, -10, w * .7, h, .8); });
      cuts.forEach(([t, src], i) => at(2150 + i * 300, () => {
        scene('cuts');
        cutWord.textContent = cutWord.dataset.text = t;
        cutWord.style.setProperty('--n', t.length);
        cutImg.src = src;
        const from = i % 2 ? 1 : -1;
        cutImg.animate([{ transform: `translateX(${from * 40}vw) rotate(${from * 12}deg) scale(1.3)` }, { transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: 300, easing: 'cubic-bezier(.1,.9,.2,1)', fill: 'both' });
        cutWord.animate([{ transform: `translateX(${from * -30}vw) skewX(${from * 25}deg)` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.1,.9,.2,1)' });
      }));
      at(3450, () => scene('mark'));
      at(3850, () => {
        const m = intro.querySelector('.mark span').getBoundingClientRect(), o = m.width * .5;
        strike(m.right + o, m.top + m.height * .07 - o * .86, m.left - o, m.top + m.height * .93 + o * .86);
        burst(m.left + m.width / 2, m.top + m.height / 2, 70);
      });
      at(5000, () => open(true));
    };
    page.forEach(p => { p.inert = true; });
    intro.addEventListener('click', e => {
      if (intro.dataset.scene !== 'gate' || e.target.closest('.skip')) return open();
      const choice = e.target.closest('.gate button');
      if (!choice || choice.disabled) return;
      loud.disabled = quiet.disabled = true;
      start(choice === loud);
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') open(); });
    // Espera imagens e fontes, no máximo 2 segundos
    const ready = [...cuts.map(x => x[1]), 'assets/logo.png?v=2'].map(src => Object.assign(new Image(), { src }).decode().catch(() => {}));
    Promise.race([Promise.all([...ready, document.fonts.ready]), new Promise(r => setTimeout(r, 2000))]).then(() => {
      if (done) return;
      root.classList.replace('intro', 'intro-on');
      scene('gate');
      loud.focus({ preventScroll: true });
    });
  }

  // Cliques: cada destino tem sua animação antes de trocar de página
  const word = { loja: 'Loja', portfolio: 'Portfólio', pessoal: 'Pessoal', pedir: 'Pedir', inicio: '' };
  const length = { loja: 2350, portfolio: 1500, pessoal: 1450, pedir: 1400, inicio: 1300 };
  const slamAt = { portfolio: 640, pessoal: 380, pedir: 620 };
  const shirts = ['guitarrista', 'skatista-rua', 'samurai', 'mago-rua', 'motociclista', 'rei-do-som-rua', 'skatista', 'guitarrista-rua', 'mago', 'samurai-rua', 'rei-do-som', 'motociclista-rua'].map(n => `assets/loja/${n}.jpg`);
  const kindOf = a => a.matches('.btn') ? 'pedir' : a.matches('.back') ? 'inicio' : a.href.includes('loja') ? 'loja' : a.href.includes('behance') ? 'portfolio' : 'pessoal';
  const imgs = list => list.map(src => `<img src="${src}" alt="">`).join('');
  const sounds = {
    loja(clip) { clip('feixe', .18); clip('rasgo', .5, { g: .7 }); clip('guitarra', 1.2); clip('skate', .85); clip('mergulho', 1.3, { g: .8 }); },
    portfolio(clip) { clip('rasgo', .1); clip('guitarra', .64); clip('rasgo', 1, { rate: 1.2 }); },
    pessoal(clip) { clip('coracao', .15, { dur: .6 }); clip('trovao', .2, { g: .6, dur: .8 }); clip('mergulho', .35); },
    pedir(clip) { clip('rasgo', 0, { g: .7 }); clip('impacto', .56, { g: .8 }); clip('feixe', .6, { g: .6 }); },
    inicio(clip) { clip('mergulho', 0, { from: .65, g: .8 }); clip('impacto', .4); },
  };

  const go = (a, kind) => {
    const box = document.createElement('div'), page = document.querySelectorAll('main, footer');
    const photo = kind === 'pedir' && a.closest('.product').querySelector('img');
    const stage = {
      loja: () => `<div class="wall"><div>${[0, 5, 2, 7, 4].map(k => `<span>${imgs([...shirts.slice(k), ...shirts].slice(0, 5))}</span>`).join('')}</div></div>${'<u class="beam"></u>'.repeat(5)}${imgs(['assets/ozzy-skate.png'])}`,
      portfolio: () => imgs(Array(7).fill('assets/ozzy-rock.png')),
      pessoal: () => imgs(['assets/ozzy-bracos.png']),
      pedir: () => `<span class="product">${imgs([photo.src])}</span>`,
      inicio: () => `<div class="mark"><span>${imgs(['assets/logo.png?v=2', 'assets/logo.png?v=2'])}</span><strong>Krypt</strong></div>`,
    }[kind]();
    box.id = 'go';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<i></i><i></i><div class="${kind}">${stage}</div>${word[kind] && `<b data-text="${word[kind]}" style="--n:${word[kind].length}">${kind === 'loja' ? [...word.loja].map(l => `<em>${l}</em>`).join('') : word[kind]}</b>`}`;
    // Mede a foto antes de cobrir a página
    const from = photo && photo.getBoundingClientRect();
    document.body.append(box);
    root.classList.add('going');
    page.forEach(p => { p.inert = true; });

    let audio, left = false;
    const timers = [], at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const leave = () => {
      if (left) return;
      left = true;
      try { if (kind === 'loja' || kind === 'inicio') sessionStorage.vem = 1; } catch {}
      location.href = a.href;
      // Se a outra página não abrir, devolve o site
      setTimeout(back, 8000);
    };
    const back = () => {
      timers.forEach(clearTimeout);
      removeEventListener('keydown', esc); removeEventListener('pageshow', restored);
      box.remove(); root.classList.remove('going');
      page.forEach(p => { p.inert = false; });
      if (audio && audio.state !== 'closed') audio.close();
    };
    const esc = e => { if (e.key === 'Escape') leave(); };
    // Botão "voltar" do navegador: a página volta sem a animação por cima
    const restored = e => { if (e.persisted) back(); };
    addEventListener('keydown', esc); addEventListener('pageshow', restored);
    box.addEventListener('click', leave);

    let loud; try { loud = sessionStorage.som; } catch {}
    if (loud) try {
      audio = new AudioContext();
      sounds[kind](studio(audio, audio.currentTime + .03).clip);
    } catch { audio = null; }

    const move = (el, frames, delay, duration, easing = 'cubic-bezier(.1,.9,.2,1)', fill = 'both') => el.animate(frames, { delay, duration, easing, fill });
    const [b1, b2] = box.querySelectorAll('i'), pics = [...box.querySelectorAll('img')], big = box.querySelector('b');
    move(b1, [{ transform: 'translate(-70%,-70%)' }, { transform: 'none' }], 0, 240, 'ease-in');
    move(b2, [{ transform: 'translate(70%,70%)' }, { transform: 'none' }], 0, 240, 'ease-in');
    at(230, () => { if (kind !== 'loja') strike(-20, h + 20, w + 20, -20); move(box, [0, -9, 8, -5, 0].map(x => ({ transform: `translate(${x}px,${-x * .6}px)` })), 0, 260, 'linear'); });
    if (slamAt[kind]) {
      move(big, [{ opacity: 0, transform: 'scale(3.4)' }, { opacity: 1, transform: 'none' }], slamAt[kind], 170, 'ease-in');
      at(slamAt[kind] + 160, () => burst(w / 2, h / 2, 60));
    }

    if (kind === 'loja') {
      const skater = pics.at(-1), wall = box.querySelector('.wall'), tilt = 'rotateX(34deg) rotateZ(-14deg)';
      // O feixe corta a tela, vira faixas e abre a parede de camisetas
      box.querySelectorAll('.beam').forEach((beam, i) => {
        move(beam, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 180, 260);
        move(beam, [{ transform: 'none' }, { transform: `translateX(${(i - 2) * 24}vw)`, offset: .45 }, { transform: `translateX(${(i - 2 || .01) * 70}vw)`, opacity: i === 2 ? 0 : 1 }], 460, 620, 'ease-in-out', 'forwards');
      });
      move(wall, [{ clipPath: 'inset(0 50%)' }, { clipPath: 'inset(0 0%)' }], 640, 420, 'ease-in-out');
      const grid = wall.firstElementChild;
      move(grid, [{ transform: `${tilt} scale(1.5)` }, { transform: `${tilt} scale(1)`, offset: .75, easing: 'ease-in' }, { transform: 'rotateX(0deg) rotateZ(0deg) scale(3.2)' }], 640, 1760, 'ease-out');
      [...grid.children].forEach((col, i) => move(col, [{ transform: `translateY(${i % 2 ? -16 : 16}%)` }, { transform: `translateY(${i % 2 ? 14 : -14}%)` }], 640, 1760, 'linear'));
      move(wall, [{ filter: 'brightness(1)' }, { filter: 'brightness(.35)' }], 1150, 250, 'ease-out', 'forwards');
      // A palavra nasce letra por letra, em brasa
      big.querySelectorAll('em').forEach((l, i) => move(l, [{ opacity: 0, color: '#ff2a42', transform: 'translateY(18%) scale(1.25)' }, { opacity: 1, color: '#ff8a96', transform: 'none', offset: .4 }, { opacity: 1, color: '#fff', transform: 'none' }], 1200 + i * 80, 420));
      move(skater, [{ transform: 'translateX(-130vw) rotate(-14deg)' }, { transform: 'translateX(0) rotate(8deg)', offset: .5 }, { transform: 'translateX(130vw) rotate(-10deg)' }], 1480, 820, 'linear');
      [.25, .5, .75].forEach((x, i) => at(1740 + i * 130, () => burst(w * x, h * .72, 26)));
    }
    if (kind === 'portfolio') pics.forEach((p, i) => {
      const side = i % 2 ? 120 : -120;
      p.style.clipPath = `inset(${i * 100 / 7}% 0 ${(6 - i) * 100 / 7 - .3}% 0)`;
      move(p, [{ transform: `translateX(${side}vw)` }, { transform: 'none' }], 240 + i * 35, 330);
      move(p, [{ transform: 'none' }, { transform: `translateX(${-side}vw)` }], 1130 + i * 20, 300, 'ease-in', 'forwards');
    });
    if (kind === 'pessoal') {
      move(pics[0], [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], 200, 260);
      // Mergulha no olho do Ozzy
      move(pics[0], [{ transform: 'none' }, { transform: 'translate(14%,-2.7%) scale(26)' }], 800, 620, 'cubic-bezier(.8,0,.9,.5)', 'forwards');
      move(big, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(5)' }], 800, 420, 'ease-in', 'forwards');
      at(200, () => { strike(w * .15, -10, w * .25, h, .8); strike(w * .85, -10, w * .75, h, .8); });
    }
    if (kind === 'pedir') {
      const card = pics[0].parentElement, to = card.getBoundingClientRect();
      const start = `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`;
      move(card, [{ transform: `perspective(1200px) ${start}` }, { transform: 'perspective(1200px) translate(0,0) scale(1) rotateY(360deg)' }], 80, 480, 'cubic-bezier(.3,0,.2,1)');
      move(card, [{ transform: 'perspective(1200px) rotateY(0deg)' }, { transform: 'perspective(1200px) rotateY(-16deg) rotateX(7deg)', offset: .45 }, { transform: 'perspective(1200px) rotateY(12deg) scale(1.12)' }], 560, 860, 'ease-in-out', 'forwards');
      at(560, () => { card.classList.add('charged'); strike(w / 2, -10, w / 2, h * .25); strike(w * .1, h, w * .3, h * .65, .8); strike(w * .9, h, w * .7, h * .65, .8); });
    }
    if (kind === 'inicio') at(400, () => {
      const m = box.querySelector('.mark span').getBoundingClientRect(), o = m.width * .5;
      strike(m.right + o, m.top - o * .8, m.left - o, m.bottom + o * .8);
      burst(m.left + m.width / 2, m.top + m.height / 2, 70);
    });
    at(length[kind], leave);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('main a, footer a');
    // Abrir em outra aba continua funcionando como sempre
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(a, kindOf(a));
  });
  // Deixa as imagens prontas depois que a página já abriu
  if (!navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => {
    const need = document.querySelector('.card') ? [...shirts, 'assets/ozzy-rock.png'] : ['assets/logo.png?v=2'];
    need.forEach(src => { new Image().src = src; });
  }, 1500));

  // Ozzy faz manobra ao toque
  const ozzy = document.querySelector('.ozzy');
  ozzy?.addEventListener('click', () => {
    const b = ozzy.getBoundingClientRect();
    burst(b.left + b.width / 2, b.bottom - 10);
    ozzy.animate([{ transform: 'none' }, { transform: 'translateY(-34%) rotate(-190deg) scale(1.08)', easing: 'ease-in' }, { transform: 'rotate(-360deg)' }], { duration: 850, easing: 'ease-out' });
  });

  // Profundidade com o mouse e camisetas em 3D
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', e => {
      root.style.setProperty('--px', (e.clientX / w * 2 - 1).toFixed(3));
      root.style.setProperty('--py', (e.clientY / h * 2 - 1).toFixed(3));
    }, { passive: true });
    document.querySelectorAll('.product').forEach(p => {
      p.addEventListener('pointermove', e => {
        const b = p.getBoundingClientRect();
        p.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 14 + 'deg');
        p.style.setProperty('--rx', (.5 - (e.clientY - b.top) / b.height) * 10 + 'deg');
      });
      p.addEventListener('pointerleave', () => { p.style.removeProperty('--rx'); p.style.removeProperty('--ry'); });
    });
  } else {
    // No toque, o cartão no meio da tela fica eletrizado
    const mid = new IntersectionObserver(l => l.forEach(e => e.target.classList.toggle('charged', e.isIntersecting)), { rootMargin: '-49% 0px -50% 0px' });
    document.querySelectorAll('.card, .product').forEach(e => mid.observe(e));
  }

  // Títulos sobem palavra por palavra; blocos entram ao rolar
  document.querySelectorAll('.about h2, .end h2, .how h2, .street-title').forEach(t => {
    t.innerHTML = t.textContent.trim().split(/\s+/).map((p, i) => `<span class="word"><span style="--i:${i}">${p}</span></span>`).join(' ');
  });
  const seen = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .15 });
  document.querySelectorAll('.about .mascot, .about div, .end > *, .product, .how, .street-title').forEach(e => { e.classList.add('reveal'); seen.observe(e); });
})();
