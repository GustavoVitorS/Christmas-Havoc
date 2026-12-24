// Arquivo gerado. Edite src/ e data/ e execute npm run build.
(() => {
  "use strict";
  const modules = {};

  // src/services/music.js
  modules["src/services/music.js"] = (() => {
    // Arquivos locais de áudio são carregados como dados de um script clássico.
    // Assim, o navegador pode decodificar o MP3 mesmo ao abrir index.html por file://.
    class Music {
      constructor(effects, volume) {
        this.effects = effects;
        this.volume = volume;
        this.chapter = 'prologue';
        this.enabled = false;
        this.loading = new Set();
        window.havocMusic = (id, data) => this.decode(id, data);
        const activate = () => {
          this.enabled = true;
          this.effects.unlock();
          this.sync();
        };
        for (const action of ['pointerdown', 'keydown', 'touchend']) {
          document.addEventListener(action, activate, { capture: true, passive: true });
        }
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) this.effects.ctx?.suspend().catch(() => {});
          else if (this.enabled) activate();
        });
      }
      select(chapter, paused) {
        this.chapter = chapter;
        this.paused = paused;
        this.sync();
      }
      setVolume(value) {
        this.volume = value;
        this.sync();
      }
      sync() {
        const ctx = this.effects.ctx;
        if (!this.enabled || !ctx || document.hidden) return;
        if (!this.master) {
          this.master = ctx.createGain();
          this.master.gain.value = 0;
          this.master.connect(ctx.destination);
        }
        this.master.gain.setTargetAtTime(
          this.volume * (this.paused ? 0.55 : 1),
          ctx.currentTime,
          0.08,
        );
        const id = this.chapter;
        if (!this.volume || this.current?.id === id || this.loading.has(id)) return;
        this.loading.add(id);
        const script = document.createElement('script');
        script.src = 'assets/music/' + id + '.js';
        script.onload = () => script.remove();
        script.onerror = () => {
          script.remove();
          this.loading.delete(id);
        };
        document.head.append(script);
      }
      async decode(id, data) {
        const ctx = this.effects.ctx;
        try {
          const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
          const buffer = await ctx.decodeAudioData(bytes.buffer);
          // O jogador pode voltar ao menu enquanto a faixa do epílogo carrega.
          if (this.chapter !== id) return;
          const source = ctx.createBufferSource(),
            gain = ctx.createGain(),
            now = ctx.currentTime;
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain).connect(this.master);
          gain.gain.setValueAtTime(0, now);
          gain.gain.linearRampToValueAtTime(1, now + 0.65);
          source.start();
          const prev = this.current;
          this.current = { id, source, gain };
          if (prev) {
            prev.gain.gain.cancelScheduledValues(now);
            prev.gain.gain.setTargetAtTime(0, now, 0.14);
            prev.source.onended = () => {
              prev.source.disconnect();
              prev.gain.disconnect();
            };
            prev.source.stop(now + 0.8);
          }
        } catch (error) {
          // Uma falha de áudio não deve bloquear a partida.
          console.warn('Não foi possível decodificar a música.', error);
        } finally {
          this.loading.delete(id);
        }
      }
    }
    return { Music };
  })();

  // src/services/display.js
  modules["src/services/display.js"] = (() => {
    // O campo mantém sua orientação lógica quando o sistema bloqueia a rotação física.
    function fitLandscape(app, touch) {
      const rotated = touch && window.innerHeight > window.innerWidth;
      document.body.classList.toggle('sideways', rotated);
      document.body.classList.toggle('touch-device', touch);
      app.style.width = (rotated ? innerHeight : innerWidth) + 'px';
      app.style.height = (rotated ? innerWidth : innerHeight) + 'px';
      return rotated;
    }
    async function requestLandscape() {
      const orientation = window.screen.orientation;
      if (!orientation?.lock || !document.fullscreenEnabled) return;
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
        await orientation.lock('landscape');
      } catch {
        // Em iframes e navegadores restritos, o CSS continua em paisagem.
      }
    }
    // Inversa da rotação de 90 graus aplicada ao jogo. Usa pixels CSS, nunca o DPR.
    function worldPoint(canvas, event) {
      const rect = canvas.getBoundingClientRect();
      const view = canvas.playViewport;
      if (canvas.rotated)
        return {
          x: ((event.clientY - rect.top) * 1280) / rect.height,
          y: ((rect.right - event.clientX) * 720) / rect.width,
        };
      return {
        x: ((event.clientX - rect.left) * 1280) / rect.width,
        y: ((event.clientY - rect.top - view.y) * 720) / view.h,
      };
    }
    return { fitLandscape, requestLandscape, worldPoint };
  })();

  // data/game.js
  modules["data/game.js"] = (() => {
    // Medidas lógicas, armas, campanhas e regras de progressão compartilhadas.
    const WORLD = { width: 1280, height: 720, hz: 60 };
    const DELIVERY_LIMIT = 25;
    const MAX_HEARTS = 10;
    const CHIMNEYS = [
      { x: 130, y: 435 },
      { x: 385, y: 390 },
      { x: 640, y: 420 },
      { x: 895, y: 380 },
      { x: 1150, y: 445 },
    ];
    const HOUSES = CHIMNEYS.map((p, i) => ({
      x: p.x,
      y: 720,
      w: 242,
      h: 720 - p.y - 50,
      color: ['#9c3f4b', '#955333', '#287964', '#79549a', '#a65b49'][i],
      sprite: ['red-house', 'wood-house', 'green-house', 'wood-house', 'red-house'][i],
    }));
    const PERFORMANCE = {
      eco: { fps: 30, width: 2560, pixels: 2800000 },
      balanced: { fps: 45, width: 3200, pixels: 3700000 },
      high: { fps: 60, width: 3840, pixels: 5000000 },
    };
    const ACTS = [
      { name: 'Telhados de Canela', speed: 135, interval: 3.2, fall: 3 },
      { name: 'Vento Norte', speed: 155, interval: 3, fall: 2.8 },
      { name: 'Sinos Gêmeos', speed: 175, interval: 2.8, fall: 2.6 },
      { name: 'Aurora', speed: 195, interval: 2.6, fall: 2.4 },
      { name: 'Meia-noite', speed: 215, interval: 2.4, fall: 2.2 },
    ];
    const WEAPONS = [
      { key: 'snow', name: 'Neve', capacity: 12, interval: 0.23, reload: 0.65 },
      { key: 'mint', name: 'Hortelã', capacity: 12, interval: 0.16, reload: 0.85 },
      { key: 'aurora', name: 'Aurora', capacity: 12, interval: 0.32, reload: 0.48 },
    ];
    const STORY = {
      intro: [
        ['01 / A vila', 'Uma vila iluminada aguarda a noite de Natal.', 'village'],
        ['02 / A meia vazia', 'Na torre sem lareira, uma meia roxa continua vazia.', 'stocking'],
        [
          '03 / O plano',
          'Brum: “Todo ano ele passa por cima da minha casa. Hoje ninguém recebe nada!” O sino mágico permite ao Noel voltar 25 vezes. Interrompa a noite antes da vigésima quinta entrega.',
          'brum',
        ],
      ],
      acts: [
        ['Uma etiqueta roxa cai.', 'Brum: “Essa letra é minha...”', 'label'],
        ['Noel mostra uma carta.', 'Noel: “Você esqueceu de pôr o endereço!”', 'letter'],
        [
          'Brum olha a torre.',
          'Brum: “Como se entrega um presente onde não existe chaminé?”',
          'stocking',
        ],
        ['Noel aponta a última caixa.', 'Noel: “Essa eu entrego em mãos.”', 'incoming'],
      ],
      victory: [
        'O sino se cala. O trenó pousa.',
        'Noel entrega a Brum uma chaminé portátil embrulhada. “Ano que vem, tenta deixar um biscoito.” Brum ri e devolve as caixas.',
      ],
      defeat: [
        'As janelas acendem. O sino volta ao início.',
        'Brum: “Talvez amanhã eu tente uma placa com meu nome.”',
      ],
    };
    const TUTORIAL = [
      'Intercepte o presente: toque ou clique no pacote.',
      'Acerte o Noel no trenó.',
      'Quando a faixa vermelha travar, saia dela com A/D ou ←/→.',
      'Recarregue com R ou o botão de recarga.',
    ];

    // One difficulty curve, shared by both renderers. Values are per incarnation.
    const CURVE = Array.from({ length: 25 }, (_, d) => {
      const act = Math.floor(d / 5),
        p = d / 24;
      return Object.freeze({
        hp: 3 + d * 0.25 + act * 0.5 + (d === 24 ? 2 : 0),
        armor: d === 24 ? 0.3 : p * 0.24,
        speed: 135 + 5 * d + 9 * act,
        interval: 3.2 - 1.15 * p,
        fall: 3 - 0.45 * p,
        burst: 1 + (d >= 10 ? 1 : 0) + (d >= 24 ? 1 : 0),
        giftCap: 3 + act,
        volley: 1 + (d >= 5 ? 1 : 0) + (d >= 15 ? 1 : 0) + (d >= 24 ? 1 : 0),
        attackInterval: 4.5 - 2.1 * p,
        flight: 1.24 - 0.24 * p,
        radius: 100 + 15 * p,
      });
    });
    function difficulty(defeats) {
      return CURVE[Math.max(0, Math.min(24, Math.floor(defeats)))];
    }
    const BUFFS = {
      damage: {
        name: 'Impacto mágico',
        icon: '×2',
        color: '#ffcb66',
        seconds: 12,
        description: 'Dano direto multiplicado conforme o nível',
      },
      ammo: {
        name: 'Munição infinita',
        icon: '∞',
        color: '#82eaff',
        seconds: 10,
        description: 'Sem consumir munição nem recarregar',
      },
      frost: {
        name: 'Gelo corrosivo',
        icon: '❄',
        color: '#c4a0ff',
        seconds: 14,
        description: 'Cada acerto aplica dano contínuo, escalado por nível',
      },
      breaker: {
        name: 'Quebra-pacotes',
        icon: '✦',
        color: '#ffa0a7',
        seconds: 12,
        description: 'Atire nos pacotes hostis para destruí-los',
      },
      shield: {
        name: 'Escudo',
        icon: '◇',
        color: '#86f6b6',
        seconds: 8,
        description: 'Imunidade a impactos hostis',
      },
      chimney: {
        name: 'Purificar chaminé',
        icon: '−',
        color: '#ffe18a',
        seconds: 15,
        description: 'Atire numa chaminé marcada para remover entregas já realizadas',
      },
      reins: {
        name: 'Freio mágico',
        icon: 'Ⅱ',
        color: '#a5f6ff',
        seconds: 15,
        description: 'Atire numa rena marcada para parar o trenó e novas entregas',
      },
    };

    const EPILOGUE = {
      intro: [
        [
          '01 / A máscara cai',
          'O trenó pousa. O falso Noel ri: a pele humana era apenas um disfarce. Os olhos dourados de Brum começam a brilhar.',
          'reveal',
        ],
        [
          '02 / A maldição',
          'As renas perdem a aparência viva, revelando esqueletos. O monstro havia trocado de forma com o verdadeiro Papai Noel para espalhar presentes amaldiçoados.',
          'skeletons',
        ],
        [
          '03 / O verdadeiro Noel',
          'A maldição se desfaz. Brum recupera sua forma original: ele é o verdadeiro Papai Noel! Destrua o impostor antes que 25 presentes falsos cheguem às casas.',
          'trueNoel',
        ],
      ],
      acts: [
        ['A vila descobre a verdade.', 'Noel: “Nenhum presente falso vai passar!”', 'trueNoel'],
        [
          'O monstro revela seus poderes.',
          'As renas de ossos carregam mais caixas amaldiçoadas.',
          'skeletons',
        ],
        [
          'A magia do Natal resiste.',
          'Noel: “Ainda há esperança. Preciso proteger todas as casas.”',
          'trueNoel',
        ],
        [
          'A última badalada.',
          'O impostor reúne toda a sua força. É hora de acabar com a maldição.',
          'reveal',
        ],
      ],
      victory: [
        'O Natal está salvo!',
        'O impostor se desfaz em neve e as renas esqueléticas desaparecem. O verdadeiro Papai Noel recupera o trenó e a vila celebra um Natal de verdade.',
      ],
      defeat: [
        'O Natal está em perigo.',
        'O impostor venceu esta noite. Recomece a tentativa e impeça a maldição.',
      ],
    };
    STORY.victory = [
      'O sino se cala. O trenó pousa.',
      'Brum venceu o falso Noel. Mas algo estranho acontece: o sorriso do Papai Noel se transforma. A verdade espera no epílogo.',
    ];

    // Encounter is 1..25, not the five narrative acts. Powers are recalculated on each pickup.
    function powerTier(defeats) {
      const level = Math.max(1, Math.min(25, Math.floor(defeats) + 1)),
        act = Math.floor((level - 1) / 5),
        late = level >= 18 ? 1 : 0;
      return {
        level,
        act,
        cap: 4 + act,
        orbSeconds: 8 + act * 2 + late * 2,
        extraChance: 0.12 + act * 0.19,
        extraGuaranteed: level >= 18 ? 1 : 0,
        duration: 1 + act * 0.25 + late * 0.15,
        damage: 2 + act * 0.25 + late * 0.25,
        frost: 0.25 + act * 0.075 + late * 0.05,
        frostSeconds: 3 + act * 0.5,
        cleanse: level >= 18 ? 4 : level >= 10 ? 2 : 1,
        stopSeconds: 3.5 + act * 1.1 + late * 0.5,
        types: Object.keys(BUFFS)
          .filter((k) => k !== 'chimney' || level >= 3)
          .filter((k) => k !== 'reins' || level >= 6),
      };
    }
    const buffSeconds = (type, defeats) =>
      Math.round(BUFFS[type].seconds * powerTier(defeats).duration);
    return { WORLD, DELIVERY_LIMIT, MAX_HEARTS, CHIMNEYS, HOUSES, PERFORMANCE, ACTS, WEAPONS, STORY, TUTORIAL, difficulty, BUFFS, EPILOGUE, powerTier, buffSeconds };
  })();

  // src/models/game.js
  modules["src/models/game.js"] = (() => {
    const {
      ACTS,
      WEAPONS,
      CHIMNEYS,
      BUFFS,
      difficulty,
      DELIVERY_LIMIT,
      MAX_HEARTS,
      powerTier,
      buffSeconds,
    } = modules["data/game.js"];
    const ticks = (s) => Math.ceil(s * 60 - 1e-8),
      clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const MOVEMENT = {
      min: 155,
      max: 1125,
      step: 240,
      ticks: 18,
      radius: 125,
      impactY: 555,
    };
    function attacks(s) {
      return s.phase === 'tutorial' ? (s.reaction ? [s.reaction] : []) : s.reactions;
    }
    function reactionPosition(s, r = s.reaction) {
      const p = clamp((r.age - r.teleg) / r.duration, 0, 1),
        target = r.targetX ?? s.player.x;
      return {
        p,
        x: (r.originX ?? s.santa.x) + (target - (r.originX ?? s.santa.x)) * p,
        y: (r.originY ?? s.santa.y) + (MOVEMENT.impactY - (r.originY ?? s.santa.y)) * p,
        size: 48 + 202 * p * p,
        target,
      };
    }
    function danger(s, r) {
      return (r ? [r] : attacks(s)).some(
        (a) => Math.abs(s.player.x - (a.targetX ?? s.player.x)) <= (a.radius ?? MOVEMENT.radius),
      );
    }
    function safeDirection(s) {
      const x = s.player.x,
        rs = attacks(s).filter((r) => r.targetX != null);
      const score = (v) =>
        rs.length
          ? Math.min(...rs.map((r) => Math.abs(v - r.targetX) - (r.radius ?? MOVEMENT.radius)))
          : 0;
      return score(clamp(x - MOVEMENT.step, MOVEMENT.min, MOVEMENT.max)) >=
        score(clamp(x + MOVEMENT.step, MOVEMENT.min, MOVEMENT.max))
        ? -1
        : 1;
    }
    function orbPosition(o) {
      const t = Math.min(1, o.age / 32);
      return {
        x: clamp(o.x + o.drift * t + Math.sin(o.age / 24) * 7, 82, 1198),
        y:
          o.targetY == null
            ? Math.min(465, o.y + o.age * 0.78) + Math.sin(o.age / 15) * 5
            : o.y + (o.targetY - o.y) * t + Math.sin(o.age / 15) * 4,
      };
    }
    function chimneyTargets(s) {
      return CHIMNEYS.map((p, i) => ({
        x: p.x,
        y: p.y - 12,
        index: i,
        count: s.deliveredByChimney?.[i] || 0,
      })).filter((p) => p.count > 0);
    }
    function reindeerTargets(s) {
      let n = s.santa;
      return [137, 255]
        .map((dx, i) => ({ x: n.x + n.dir * dx, y: n.y + (i ? -1 : 8), index: i }))
        .filter((p) => p.x >= 36 && p.x <= 1244);
    }

    function giftPosition(g) {
      const p = clamp(g.age / g.duration, 0, 1),
        d = CHIMNEYS[g.target];
      return {
        x: g.x + (d.x - g.x) * p + Math.sin(p * Math.PI) * g.arc,
        y: g.y + (d.y - g.y) * (p * 0.42 + p * p * 0.58),
      };
    }
    // O modelo é determinístico. Só recebe comandos e publica eventos para as outras camadas.
    class Game {
      constructor(seed = 20261215) {
        this.reset(seed);
      }
      reset(seed = this.seed, chapter = this.state?.chapter || 'prologue') {
        this.seed = seed >>> 0;
        this.rng = this.seed || 1;
        this.events = [];
        this.queue = [];
        this.state = {
          chapter: chapter === 'epilogue' ? 'epilogue' : 'prologue',
          lossReason: null,
          tick: 0,
          phase: 'ready',
          act: 0,
          defeats: 0,
          deliveries: 0,
          hearts: MAX_HEARTS,
          weapon: 0,
          ammo: WEAPONS[0].capacity,
          reload: 0,
          cooldown: 0,
          aim: { x: 640, y: 300 },
          santa: { x: 180, y: 170, dir: 1, hp: 3, max: 3 },
          gifts: [],
          reaction: null,
          reactions: [],
          orbs: [],
          buffs: {},
          deliveredByChimney: CHIMNEYS.map(() => 0),
          cleansed: 0,
          stops: 0,
          stall: 0,
          brakeLock: 0,
          powerValues: {},
          buffCount: 0,
          broken: 0,
          blocked: 0,
          attackClock: 180,
          volleyQueue: [],
          giftQueue: [],
          hurtGrace: 0,
          frost: 0,
          frostClock: 0,
          spawn: ticks(3.2),
          pair: null,
          respawn: 0,
          player: { x: 640, from: 640, to: 640 },
          moveDir: 0,
          shot: null,
          feedback: null,
          dodge: 0,
          dodgeDir: 0,
          lastDodge: -999,
          shots: 0,
          hits: 0,
          intercepts: 0,
          evades: 0,
          knockouts: 0,
          serial: 0,
          tutorial: -1,
          story: 0,
          flash: 0,
          landed: 0,
        };
      }
      random() {
        let x = this.rng;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.rng = x >>> 0;
        return this.rng / 4294967296;
      }
      emit(type, extra = {}) {
        this.events.push({ type, ...extra });
      }
      drain() {
        return this.events.splice(0);
      }
      command(c) {
        if (c.type === 'aim' && this.queue.at(-1)?.type === 'aim')
          this.queue[this.queue.length - 1] = c;
        else this.queue.push(c);
      }
      clear() {
        this.queue.length = 0;
        this.state.moveDir = 0;
      }
      snapshot() {
        return structuredClone({ ...this.state, rng: this.rng });
      }
      startTutorial() {
        let weapon = this.state.weapon;
        this.reset();
        let s = this.state;
        s.weapon = weapon;
        s.ammo = WEAPONS[weapon].capacity;
        s.phase = 'tutorial';
        s.tutorial = 0;
        s.santa.x = 600;
        s.gifts = [
          { id: ++s.serial, x: 425, y: 285, target: 0, age: 0, duration: 180, arc: 0, color: 0 },
        ];
        this.emit('tutorial');
      }
      start() {
        let weapon = this.state.weapon;
        this.reset();
        this.state.weapon = weapon;
        this.state.ammo = WEAPONS[weapon].capacity;
        this.state.phase = 'play';
        this.emit('first');
      }
      nextAct() {
        if (this.state.phase === 'interlude') {
          this.state.phase = 'play';
          this.state.spawn = Math.max(this.state.spawn, 35);
          this.state.attackClock = Math.max(this.state.attackClock, 45);
        }
      }
      newSanta() {
        let s = this.state,
          max = difficulty(s.defeats).hp,
          dir = s.stall ? s.santa.dir : -s.santa.dir;
        s.santa = {
          x: clamp(s.santa.x, 150, 1130),
          y: s.stall ? s.santa.y : 170,
          dir,
          hp: max,
          max,
        };
        s.frost = 0;
        s.frostClock = 0;
      }
      spawnGift(target) {
        let s = this.state,
          d = difficulty(s.defeats);
        if (s.gifts.length >= d.giftCap) return;
        s.gifts.push({
          id: ++s.serial,
          x: clamp(s.santa.x - 35 * s.santa.dir, 32, 1248),
          y: s.santa.y + 45,
          target,
          age: 0,
          duration: ticks(d.fall),
          arc: s.act === 0 ? 0 : (this.random() < 0.5 ? -1 : 1) * (65 + s.act * 14),
          color: Math.floor(this.random() * 3),
        });
        this.emit('drop');
      }
      spawnOrb() {
        let s = this.state,
          t = powerTier(s.defeats);
        if (s.orbs.length >= t.cap) s.orbs.shift();
        let keys = t.types,
          weights = keys.map(
            (k) =>
              (k === 'chimney' && s.deliveries >= 5 ? 3 : k === 'reins' && t.level >= 15 ? 2 : 1) *
              (s.buffs[k] ? 0.45 : 1),
          ),
          roll = this.random() * weights.reduce((a, b) => a + b, 0),
          type = keys.at(-1);
        for (let i = 0; i < keys.length; i++) {
          roll -= weights[i];
          if (roll < 0) {
            type = keys[i];
            break;
          }
        }
        // Spread across distinct slots so simultaneous drops remain individually shootable.
        let slots = Array.from({ length: 12 }, (_, i) => ({
          x: 100 + (i % 6) * 216,
          y: 310 + Math.floor(i / 6) * 116,
        }));
        let positions = s.orbs.map((o) => ({ x: o.x + o.drift, y: o.targetY ?? orbPosition(o).y }));
        let score = (p) =>
          positions.length
            ? Math.min(...positions.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))
            : Math.abs(p.x - s.santa.x) * -0.5;
        slots.sort((a, b) => score(b) - score(a));
        let slot = slots[0],
          x = s.santa.x,
          y = s.santa.y + 55;
        s.orbs.push({
          id: ++s.serial,
          type,
          x,
          y,
          drift: slot.x - x,
          targetY: slot.y,
          age: 0,
          duration: ticks(t.orbSeconds),
        });
        this.emit('orb');
      }
      dropOnDamage() {
        let t = powerTier(this.state.defeats);
        this.spawnOrb();
        if (t.extraGuaranteed || this.random() < t.extraChance) this.spawnOrb();
        if (t.level >= 21 && this.random() < 0.45) this.spawnOrb();
      }
      activateBuff(type) {
        let s = this.state,
          t = powerTier(s.defeats);
        s.buffs[type] = ticks(buffSeconds(type, s.defeats));
        s.powerValues[type] =
          type === 'damage'
            ? t.damage
            : type === 'frost'
              ? t.frost
              : type === 'chimney'
                ? t.cleanse
                : type === 'reins'
                  ? ticks(t.stopSeconds)
                  : 1;
        s.buffCount++;
        if (type === 'ammo') {
          s.reload = 0;
          s.ammo = WEAPONS[s.weapon].capacity;
        }
        s.feedback = {
          kind: 'buff',
          label: BUFFS[type].name.toUpperCase() + '!',
          ticks: 75,
          x: s.player.x,
        };
        this.emit('buff');
      }
      has(type) {
        return (this.state.buffs[type] || 0) > 0;
      }
      consume(type) {
        delete this.state.buffs[type];
        delete this.state.powerValues[type];
      }
      damageSanta(amount) {
        let s = this.state,
          old = s.santa.hp;
        s.santa.hp = Math.max(0, old - amount * (1 - difficulty(s.defeats).armor));
        if (s.santa.hp < 1e-6) s.santa.hp = 0;
        if (s.phase === 'play' && s.santa.hp < old) this.dropOnDamage();
      }
      cleanse(index) {
        let s = this.state,
          n = Math.min(s.deliveries, s.powerValues.chimney || powerTier(s.defeats).cleanse),
          left = n;
        if (!n) return false;
        for (let i of [index, ...CHIMNEYS.map((_, i) => i).filter((i) => i !== index)]) {
          let count = Math.min(left, s.deliveredByChimney[i]);
          s.deliveredByChimney[i] -= count;
          left -= count;
          if (!s.deliveredByChimney[i]) s.landed &= ~(1 << i);
        }
        let removed = n - left;
        if (!removed) return false;
        s.deliveries -= removed;
        s.cleansed += removed;
        this.consume('chimney');
        s.feedback = { kind: 'buff', label: `−${removed} ENTREGA(S)!`, ticks: 100, x: s.player.x };
        this.emit('buff');
        return true;
      }
      brake() {
        let s = this.state;
        s.stall = Math.max(s.stall, s.powerValues.reins || ticks(powerTier(s.defeats).stopSeconds));
        s.brakeLock = s.stall + ticks(6);
        this.consume('reins');
        s.stops++;
        s.feedback = { kind: 'buff', label: 'TRENÓ PARADO!', ticks: 100, x: s.player.x };
        this.emit('buff');
      }
      startVolley(last = false) {
        let s = this.state,
          d = difficulty(s.defeats);
        if ((s.santa.hp <= 0 && !last) || s.reactions.length + s.volleyQueue.length >= 5) return;
        let count = Math.min(d.volley, 5 - s.reactions.length - s.volleyQueue.length);
        for (let i = 0; i < count; i++)
          s.volleyQueue.push({
            wait: i * 24,
            offset: i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 215,
          });
      }
      advanceAttacks() {
        let s = this.state,
          d = difficulty(s.defeats);
        for (let item of s.volleyQueue) {
          if (item.wait-- <= 0) {
            let r = {
              id: ++s.serial,
              age: 0,
              teleg: 21,
              duration: ticks(d.flight),
              targetX: null,
              originX: null,
              originY: null,
              offset: item.offset,
              radius: d.radius,
            };
            s.reactions.push(r);
            item.done = true;
          }
        }
        s.volleyQueue = s.volleyQueue.filter((q) => !q.done);
        for (let r of s.reactions) {
          r.age++;
          if (r.age >= r.teleg && r.targetX == null) {
            r.targetX = clamp(s.player.x + r.offset, MOVEMENT.min, MOVEMENT.max);
            r.originX = s.santa.x;
            r.originY = s.santa.y;
            this.emit('warning');
          }
          if (r.age < r.teleg + r.duration) continue;
          r.done = true;
          if (!danger(s, r)) {
            s.evades++;
            s.feedback = { kind: 'evade', ticks: 75, x: s.player.x };
            this.emit('evade');
          } else if (this.has('shield')) {
            s.blocked++;
            s.feedback = { kind: 'shield', label: 'ESCUDO BLOQUEOU!', ticks: 75, x: s.player.x };
            this.emit('buff');
          } else if (!s.hurtGrace) {
            s.hearts = Math.max(0, s.hearts - 1);
            s.hurtGrace = 27;
            s.flash = 20;
            s.feedback = { kind: 'damage', ticks: 85, x: s.player.x };
            this.emit('damage');
          }
        }
        s.reactions = s.reactions.filter((r) => !r.done);
        s.reaction = s.reactions[0] || null;
      }
      dodge(dir) {
        let s = this.state;
        dir = dir < 0 ? -1 : 1;
        if (s.dodge > 0 && s.dodgeDir === dir) return;
        const p = s.player,
          to = clamp(p.x + dir * MOVEMENT.step, MOVEMENT.min, MOVEMENT.max);
        if (Math.abs(to - p.x) < 1) return;
        p.from = p.x;
        p.to = to;
        s.dodge = MOVEMENT.ticks;
        s.dodgeDir = dir;
        s.lastDodge = s.tick;
        this.emit('dodge');
      }
      move() {
        let s = this.state,
          p = s.player;
        if (s.dodge) {
          let t = (MOVEMENT.ticks - s.dodge + 1) / MOVEMENT.ticks;
          p.x = p.from + (p.to - p.from) * (t * t * (3 - 2 * t));
          s.dodge--;
          if (!s.dodge) p.x = p.to;
        }
        if (!s.dodge && s.moveDir) this.dodge(s.moveDir);
      }
      reactionStart(final) {
        return {
          age: 0,
          teleg: 21,
          duration: 60,
          final,
          targetX: null,
          originX: null,
          originY: null,
        };
      }
      reload() {
        let s = this.state,
          w = WEAPONS[s.weapon];
        if (!this.has('ammo') && s.reload === 0 && s.ammo < w.capacity) {
          s.reload = ticks(w.reload);
          this.emit('reload');
        }
      }
      // A ordem dos alvos evita que o mesmo tiro ative dois efeitos.
      fire(x, y) {
        let s = this.state,
          w = WEAPONS[s.weapon];
        s.aim = { x, y };
        if (s.cooldown || s.reload) return;
        if (!s.ammo && !this.has('ammo')) {
          this.reload();
          return;
        }
        if (!this.has('ammo')) s.ammo--;
        s.shots++;
        s.cooldown = ticks(w.interval);
        s.shot = { x, y, age: 0 };
        this.emit('shot', { x, y });
        if (s.phase === 'play') {
          if (this.has('chimney')) {
            let p = chimneyTargets(s).find(
              (p) => Math.abs(x - p.x) <= 49 && Math.abs(y - p.y) <= 25,
            );
            if (p && this.cleanse(p.index)) {
              s.hits++;
              return;
            }
          }
          if (this.has('reins') && !s.brakeLock && !s.stall && s.santa.hp > 0) {
            let p = reindeerTargets(s).find((p) => Math.hypot(x - p.x, y - p.y) <= 40);
            if (p) {
              this.brake();
              s.hits++;
              return;
            }
          }
        }
        const hit = s.gifts
          .filter((g) => {
            let p = giftPosition(g);
            return Math.abs(x - p.x) <= 30 && Math.abs(y - p.y) <= 30;
          })
          .sort((a, b) => b.age / b.duration - a.age / a.duration);
        if (hit.length) {
          let g = hit[0];
          s.gifts = s.gifts.filter((o) => o !== g);
          s.hits++;
          s.intercepts++;
          this.emit('confetti', { ...giftPosition(g), color: g.color });
          return;
        }
        if (s.phase === 'play') {
          if (this.has('breaker')) {
            let r = s.reactions.find((r) => {
              if (r.targetX == null) return false;
              let p = reactionPosition(s, r);
              return Math.abs(x - p.x) <= p.size / 2 && Math.abs(y - p.y) <= p.size / 2;
            });
            if (r) {
              s.reactions = s.reactions.filter((a) => a !== r);
              s.reaction = s.reactions[0] || null;
              s.hits++;
              s.broken++;
              s.feedback = { kind: 'buff', label: 'PACOTE DESTRUÍDO!', ticks: 65, x: s.player.x };
              this.emit('confetti', { x, y, color: 0 });
              return;
            }
          }
          let orb = s.orbs.find((o) => {
            let p = orbPosition(o);
            return Math.hypot(x - p.x, y - p.y) <= 29;
          });
          if (orb) {
            s.orbs = s.orbs.filter((o) => o !== orb);
            s.hits++;
            this.activateBuff(orb.type);
            return;
          }
        }
        if (
          !(s.phase === 'tutorial' && (s.tutorial === 0 || s.reaction)) &&
          s.santa.hp > 0 &&
          Math.abs(x - s.santa.x) <= 47 &&
          Math.abs(y - s.santa.y) <= 54
        ) {
          s.hits++;
          this.emit('hit', { x, y });
          if (s.phase === 'tutorial') {
            s.santa.hp--;
            s.reaction = this.reactionStart(false);
            return;
          }
          this.damageSanta(this.has('damage') ? s.powerValues.damage : 1);
          if (this.has('frost')) {
            if (!s.frost) s.frostClock = 0;
            s.frost = ticks(powerTier(s.defeats).frostSeconds);
            s.frostDamage = s.powerValues.frost;
          }
          if (
            s.santa.hp > 0 &&
            !s.reactions.length &&
            !s.volleyQueue.length &&
            s.attackClock > 65
          ) {
            this.startVolley();
            s.attackClock = ticks(difficulty(s.defeats).attackInterval);
          }
          if (s.santa.hp === 0 && !s.reactions.length && !s.volleyQueue.length) {
            // last counterattack before returning
            this.startVolley(true);
          }
        }
      }
      apply(c) {
        let s = this.state;
        if (c.type === 'aim') {
          s.aim = { x: clamp(c.x, 0, 1280), y: clamp(c.y, 0, 720) };
          return;
        }
        if (c.type === 'fire') this.fire(clamp(c.x, 0, 1280), clamp(c.y, 0, 720));
        if (c.type === 'dodge') this.dodge(c.dir);
        if (c.type === 'move') {
          s.moveDir = c.dir || 0;
          if (s.moveDir) this.dodge(s.moveDir);
        }
        if (c.type === 'reload') this.reload();
      }
      timers() {
        let s = this.state;
        for (let k of Object.keys(s.buffs)) {
          if (--s.buffs[k] <= 0) this.consume(k);
        }
        for (let k of ['cooldown', 'flash', 'hurtGrace', 'stall', 'brakeLock'])
          if (s[k] > 0) s[k]--;
        if (s.shot && ++s.shot.age >= 12) s.shot = null;
        if (s.feedback && --s.feedback.ticks <= 0) s.feedback = null;
        if (s.reload > 0 && !--s.reload) {
          s.ammo = WEAPONS[s.weapon].capacity;
          this.emit('loaded');
        }
      }
      resolveReaction() {
        let s = this.state,
          r = s.reaction;
        if (!r) return false;
        r.age++;
        if (r.age >= r.teleg && r.targetX == null) {
          r.targetX = s.player.x;
          r.originX = s.santa.x;
          r.originY = s.santa.y;
          this.emit('warning');
        }
        if (r.age < r.teleg + r.duration) return false;
        const avoided = !danger(s);
        s.feedback = { kind: avoided ? 'evade' : 'damage', ticks: 85, x: s.player.x };
        if (avoided) {
          s.evades++;
          this.emit('evade');
        } else if (s.phase !== 'tutorial') {
          s.hearts--;
          s.flash = 20;
          this.emit('damage');
        }
        if (s.santa.max === 4) s.santa.dir *= -1;
        s.reaction = null;
        return r.final;
      }
      // O freio congela a patrulha sem interromper ataques já iniciados.
      patrol() {
        let s = this.state;
        if (s.stall) return;
        let a = ACTS[s.act],
          n = s.santa;
        n.x += (n.dir * (s.phase === 'tutorial' ? a.speed : difficulty(s.defeats).speed)) / 60;
        if (n.x >= 1130) {
          n.x = 1130;
          n.dir = -1;
        } else if (n.x <= 150) {
          n.x = 150;
          n.dir = 1;
        }
        n.y = s.act >= 3 ? 175 + 30 * Math.sin(s.tick / 100) : 175 + 8 * Math.sin(s.tick / 120);
      }
      tutorialStep(commands) {
        let s = this.state;
        s.tick++;
        this.timers();
        for (let c of commands) {
          if (
            c.type === 'aim' ||
            (s.tutorial <= 1 && c.type === 'fire') ||
            ['dodge', 'move'].includes(c.type) ||
            (s.tutorial === 3 && c.type === 'reload')
          )
            this.apply(c);
        }
        this.move();
        if (s.tutorial >= 1) this.patrol();
        if (s.tutorial <= 1 && s.ammo === 0 && !s.reload) {
          s.ammo = WEAPONS[s.weapon].capacity;
        }
        if (s.tutorial === 0 && !s.gifts.length) {
          s.tutorial = 1;
          s.ammo = WEAPONS[s.weapon].capacity;
          s.cooldown = 0;
          this.emit('tutorial');
        }
        if (s.tutorial === 1 && s.reaction) {
          s.tutorial = 2;
          this.emit('tutorial');
        }
        if (s.tutorial === 2 && s.reaction) {
          this.resolveReaction();
          if (!s.reaction) {
            if (s.evades > 0) {
              s.tutorial = 3;
              s.ammo = 3;
              this.emit('tutorial');
            } else {
              s.reaction = this.reactionStart(false);
            }
          }
        }
        if (s.tutorial === 3 && s.ammo === WEAPONS[s.weapon].capacity && !s.reload) {
          this.start();
        }
      }
      // Um passo equivale a 1/60 s, independente do FPS escolhido.
      step() {
        let s = this.state;
        const commands = this.queue.splice(0);
        if (s.phase === 'tutorial') {
          this.tutorialStep(commands);
          return;
        }
        if (s.phase !== 'play') return;
        s.tick++;
        this.timers();
        for (const c of commands) this.apply(c);
        this.move();
        this.patrol();
        const d = difficulty(s.defeats);
        for (let o of s.orbs) o.age++;
        s.orbs = s.orbs.filter((o) => o.age < o.duration);
        if (s.frost > 0 && s.santa.hp > 0) {
          s.frost--;
          if (++s.frostClock >= 30) {
            s.frostClock = 0;
            this.damageSanta(s.frostDamage || 0.25);
          }
        }
        for (let g of s.gifts) g.age++;
        let landed = s.gifts.filter((g) => g.age >= g.duration);
        for (let g of landed) {
          s.deliveries++;
          s.deliveredByChimney[g.target]++;
          s.landed |= 1 << g.target;
          this.emit('delivery', { target: g.target });
        }
        s.gifts = s.gifts.filter((g) => g.age < g.duration);
        if (s.deliveries >= DELIVERY_LIMIT) {
          s.deliveries = DELIVERY_LIMIT;
          s.lossReason = 'deliveries';
          s.phase = 'defeat';
          this.emit('defeat');
          return;
        }
        // Gift cadence never resets on a hit, retaliation, or incarnation change.
        if (!s.stall && --s.spawn <= 0 && s.santa.hp > 0) {
          let target = Math.floor(this.random() * CHIMNEYS.length);
          for (let i = 0; i < d.burst; i++)
            s.giftQueue.push({ wait: i * 32, target: (target + i) % CHIMNEYS.length });
          s.spawn = ticks(d.interval);
        }
        if (!s.stall)
          for (let q of s.giftQueue) {
            if (q.wait-- <= 0) {
              this.spawnGift(q.target);
              q.done = true;
            }
          }
        s.giftQueue = s.giftQueue.filter((q) => !q.done);
        if (--s.attackClock <= 0 && s.santa.hp > 0) {
          this.startVolley();
          s.attackClock = ticks(d.attackInterval);
        }
        this.advanceAttacks();
        if (s.hearts <= 0) {
          s.hearts = 0;
          s.knockouts++;
          s.buffs = {};
          s.lossReason = 'hearts';
          s.phase = 'defeat';
          this.emit('defeat');
          return;
        }
        let interlude = false;
        if (s.santa.hp <= 0 && !s.reactions.length && !s.volleyQueue.length) {
          s.defeats++;
          this.emit('defeated');
          if (s.defeats === 25) {
            s.phase = 'victory';
            s.santa.x = 680;
            s.santa.y = 330;
            this.emit('victory');
            return;
          }
          if (s.defeats % 5 === 0) {
            s.act++;
            s.story = s.act - 1;
            interlude = true;
          }
          this.newSanta();
        }
        if (interlude) {
          s.phase = 'interlude';
          return;
        }
      }
    }
    return { MOVEMENT, attacks, reactionPosition, danger, safeDirection, orbPosition, chimneyTargets, reindeerTargets, giftPosition, Game };
  })();

  // src/views/procedural.js
  modules["src/views/procedural.js"] = (() => {
    const { CHIMNEYS, WEAPONS, BUFFS, difficulty, HOUSES, powerTier } = modules["data/game.js"];
    const {
      giftPosition,
      reactionPosition,
      danger,
      safeDirection,
      MOVEMENT,
      attacks,
      orbPosition,
      chimneyTargets,
      reindeerTargets,
    } = modules["src/models/game.js"];
    const W = 1280,
      H = 720,
      TAU = Math.PI * 2;
    const colors = [
      ['#e53e58', '#ffdc55'],
      ['#24b66b', '#ffcb45'],
      ['#8d53d9', '#d9f56c'],
    ];
    function rr(c, x, y, w, h, r, fill, stroke, l = 3) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = l;
        c.stroke();
      }
    }
    function ellipse(c, x, y, rx, ry, fill) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, TAU);
      c.fillStyle = fill;
      c.fill();
    }
    function line(c, pts, color, width = 3) {
      c.beginPath();
      c.moveTo(...pts[0]);
      for (let p of pts.slice(1)) c.lineTo(...p);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function poly(c, pts, color) {
      c.beginPath();
      c.moveTo(...pts[0]);
      for (let p of pts.slice(1)) c.lineTo(...p);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    function rand(i) {
      return (((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1) + 1) % 1;
    }
    // Shared first-person pose and combat overlays for both renderers.
    // A pose é compartilhada com o modo HD. As colisões continuam no modelo.
    function weaponPose(s, reduced = false) {
      const w = WEAPONS[s.weapon],
        p = s.reload ? 1 - s.reload / Math.ceil(w.reload * 60) : 0;
      const reload = s.reload ? Math.sin(Math.PI * p) : 0,
        recoil = s.shot ? Math.max(0, 1 - s.shot.age / 9) : 0;
      const x = s.player.x,
        y = 714 + (reduced ? 0 : reload * 19 + recoil * 20),
        scale = 0.7;
      const angle =
        Math.max(
          -0.86,
          Math.min(0.86, Math.atan2(s.aim.x - x, Math.max(95, 714 - s.aim.y)) + 0.08),
        ) + (reduced ? 0 : reload * 0.6 - recoil * 0.14);
      return {
        x,
        y,
        scale,
        angle,
        reload,
        recoil,
        p,
        reduced,
        mx: x + scale * (-21 * Math.cos(angle) + 245 * Math.sin(angle)),
        my: y + scale * (-21 * Math.sin(angle) - 245 * Math.cos(angle)),
      };
    }
    function drawBossHealth(c, s) {
      // No celular o HP fica fixo no HUD, fora da trajetória do trenó.
      if (c.canvas.touchLayout) return;
      if (!['play', 'tutorial'].includes(s.phase)) return;
      let n = s.santa,
        d = difficulty(s.defeats),
        x = n.x,
        y = n.y - 83;
      rr(c, x - 63, y, 126, 11, 5, '#151b3e', '#a8b5d9', 1);
      if (n.hp > 0) rr(c, x - 61, y + 2, (122 * n.hp) / n.max, 7, 3, '#ffce6b');
      c.font = 'bold 15px system-ui';
      c.textAlign = 'center';
      c.fillStyle = '#fff2c2';
      c.fillText(
        `${Math.ceil(n.hp * 10) / 10}/${n.max} HP${d.armor > 0 ? ' • ' + Math.round(d.armor * 100) + '% ARM' : ''}`,
        x,
        y - 6,
      );
      if (s.frost > 0) {
        c.strokeStyle = '#c4a0ff';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(x, n.y, 49, 0, TAU);
        c.stroke();
      }
    }
    // Shared luminous, high-contrast delivery guide; layered strokes instead of runtime blur.
    function drawDeliveryGuide(c, g, p) {
      const target = CHIMNEYS[g.target],
        x = target.x,
        y = target.y - 13,
        remaining = Math.max(0, (g.duration - g.age) / 60),
        urgent = remaining < 0.85;
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const path = () => {
        c.beginPath();
        c.moveTo(p.x, p.y + 26); // Trace the actual remaining arc, not a misleading straight line.
        for (let i = 1; i <= 8; i++) {
          let q = giftPosition({ ...g, age: g.age + ((g.duration - g.age) * i) / 8 });
          c.lineTo(q.x, q.y + 26 * (1 - i / 8) + ((y - target.y) * i) / 8);
        }
      };
      c.setLineDash([]);
      path();
      c.strokeStyle = '#0a1025';
      c.lineWidth = 9;
      c.stroke();
      c.strokeStyle = urgent ? '#ff9b40' : '#ffca59';
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = '#fffbd7';
      c.lineWidth = 3;
      c.setLineDash([14, 4]);
      c.stroke();
      c.setLineDash([]);
      ellipse(c, x, y + 8, 48, 11, urgent ? '#ff903866' : '#ffc64a66');
      c.strokeStyle = '#fff2a5';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(x, y + 8, 47, 10, 0, 0, TAU);
      c.stroke();
      line(
        c,
        [
          [x - 12, y - 16],
          [x, y - 3],
          [x + 12, y - 16],
        ],
        '#fffbe6',
        4,
      );
      rr(c, x - 43, y - 43, 86, 22, 5, '#101537', '#ffd36b', 1);
      c.font = 'bold 14px system-ui';
      c.textAlign = 'center';
      c.fillStyle = '#fff4bd';
      c.fillText(`CH ${g.target + 1} • ${remaining.toFixed(1)}s`, x, y - 27);
      c.restore();
    }
    function drawOrbs(c, s) {
      for (let o of s.orbs) {
        let p = orbPosition(o),
          b = BUFFS[o.type];
        c.save();
        c.globalAlpha = o.duration - o.age < 60 ? 0.65 + 0.35 * Math.sin(o.age / 4) : 1;
        ellipse(c, p.x, p.y, 33, 33, b.color + '44');
        ellipse(c, p.x, p.y, 28, 28, b.color);
        ellipse(c, p.x, p.y, 23, 23, '#203561');
        ellipse(c, p.x - 9, p.y - 11, 6, 6, '#ffffffa0');
        c.font = 'bold 25px system-ui';
        c.textAlign = 'center';
        c.fillStyle = b.color;
        c.fillText(b.icon, p.x, p.y + 9);
        c.strokeStyle = b.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(p.x, p.y, 32, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - o.age / o.duration));
        c.stroke();
        c.font = 'bold 14px system-ui';
        rr(c, p.x - 78, p.y + 33, 156, 22, 6, '#101537e8');
        c.fillStyle = '#fff';
        c.fillText(b.name, p.x, p.y + 48);
        c.restore();
      }
    }
    function drawPowerTargets(c, s) {
      if (s.phase !== 'play') return;
      const mark = (p, label, color, rx, ry) => {
        c.save();
        c.strokeStyle = '#101537';
        c.lineWidth = 8;
        c.beginPath();
        c.ellipse(p.x, p.y, rx, ry, 0, 0, TAU);
        c.stroke();
        c.strokeStyle = color;
        c.lineWidth = 3;
        c.stroke();
        for (let d of [-1, 1]) {
          line(
            c,
            [
              [p.x + d * (rx + 9), p.y],
              [p.x + d * (rx - 5), p.y],
            ],
            color,
            3,
          );
          line(
            c,
            [
              [p.x, p.y + d * (ry + 9)],
              [p.x, p.y + d * (ry - 5)],
            ],
            color,
            3,
          );
        }
        rr(c, p.x - 60, p.y + ry + 8, 120, 22, 5, '#101537', color, 1);
        c.fillStyle = color;
        c.font = 'bold 14px system-ui';
        c.textAlign = 'center';
        c.fillText(label, p.x, p.y + ry + 24);
        c.restore();
      };
      if (s.buffs.chimney)
        for (let p of chimneyTargets(s))
          mark(
            p,
            `PURIFICAR −${Math.min(s.deliveries, s.powerValues.chimney || powerTier(s.defeats).cleanse)}`,
            '#ffe18a',
            49,
            25,
          );
      if (s.buffs.reins && !s.brakeLock && !s.stall && s.santa.hp > 0)
        for (let p of reindeerTargets(s)) mark(p, 'FREAR', '#a5f6ff', 39, 35);
      if (s.stall) {
        let n = s.santa;
        rr(c, n.x - 68, n.y + 57, 136, 25, 6, '#101537', '#a5f6ff', 2);
        c.fillStyle = '#a5f6ff';
        c.font = 'bold 15px system-ui';
        c.textAlign = 'center';
        c.fillText(`PARADO ${(s.stall / 60).toFixed(1)}s`, n.x, n.y + 75);
      }
    }
    function drawCombat(c, s, o, drawGift) {
      if (!['play', 'tutorial', 'respawn'].includes(s.phase) || o.story) return;
      const x = s.player.x,
        rs = attacks(s),
        locked = rs.filter((r) => r.targetX != null),
        y = o.touch ? 510 : 620;
      rr(c, 145, y - 7, 990, 14, 7, '#101738bc', '#c6d8fa88', 1);
      for (let r of rs) {
        let a = reactionPosition(s, r),
          fixed = r.targetX != null,
          rad = r.radius ?? MOVEMENT.radius,
          left = Math.max(145, a.target - rad),
          right = Math.min(1135, a.target + rad);
        rr(c, left, y - 12, right - left, 24, 5, fixed ? '#f34b61dd' : '#ffbd5688');
        c.save();
        c.strokeStyle = fixed ? '#ff697e' : '#ffe0a2';
        c.lineWidth = 3;
        c.setLineDash([10, 8]);
        c.beginPath();
        c.moveTo(fixed ? a.x : s.santa.x, fixed ? a.y : s.santa.y);
        c.lineTo(a.target, MOVEMENT.impactY);
        c.stroke();
        c.setLineDash([]);
        ellipse(c, a.target, MOVEMENT.impactY, rad, 14, '#f03c554d');
        c.strokeStyle = fixed ? '#ff6d7c' : '#ffe0a2';
        c.beginPath();
        c.ellipse(a.target, MOVEMENT.impactY, rad, 14, 0, 0, TAU);
        c.stroke();
        if (fixed) {
          drawGift(a);
          if (s.buffs.breaker) {
            c.strokeStyle = '#a4f5ff';
            c.lineWidth = 3;
            c.beginPath();
            c.arc(a.x, a.y, a.size * 0.54, 0, TAU);
            c.stroke();
          }
        } else {
          c.strokeStyle = '#ffcd75';
          c.lineWidth = 4;
          c.beginPath();
          c.arc(s.santa.x, s.santa.y, 65, 0, (TAU * r.age) / r.teleg);
          c.stroke();
        }
        c.restore();
      }
      const unsafe = locked.some((r) => danger(s, r)),
        shield = s.buffs.shield > 0;
      if (shield) {
        c.strokeStyle = '#86f6b6';
        c.lineWidth = 5;
        c.beginPath();
        c.ellipse(x, 655, 92, 85, 0, Math.PI, TAU);
        c.stroke();
      }
      poly(
        c,
        [
          [x - 13, y + 20],
          [x + 13, y + 20],
          [x, y - 9],
        ],
        shield || (locked.length && !unsafe) ? '#8ff6c7' : '#fff0ac',
      );
      if (s.feedback && !o.touch) {
        let bad = s.feedback.kind === 'damage',
          fx = Math.max(185, Math.min(1095, s.feedback.x));
        rr(c, fx - 145, 520, 290, 36, 10, '#101537eb', bad ? '#ff697d' : '#8ff6c7', 2);
        c.font = 'bold 20px system-ui';
        c.textAlign = 'center';
        c.fillStyle = bad ? '#ff8291' : '#8ff6c7';
        c.fillText(s.feedback.label || (bad ? 'ATINGIDO!' : 'ESQUIVOU!'), fx, 545);
      }
    }
    function drawWeaponEffects(c, s, o, pose) {
      if (s.shot && s.shot.age < 7) {
        const a = 1 - s.shot.age / 7;
        c.save();
        c.globalAlpha = a;
        line(
          c,
          [
            [pose.mx, pose.my],
            [s.shot.x, s.shot.y],
          ],
          '#c4f9ff',
          o.reduced ? 2 : 5,
        );
        ellipse(c, pose.mx, pose.my, 19, 19, '#fff6ab');
        ellipse(c, pose.mx, pose.my, 9, 9, '#ffffff');
        ellipse(c, s.shot.x, s.shot.y, 7, 7, '#d2faff');
        c.restore();
      }
    }
    class ProceduralRenderer {
      constructor() {
        this.cache = document.createElement('canvas');
        this.cache.width = W;
        this.cache.height = H;
        this.build();
        this.aurora = document.createElement('canvas');
        this.aurora.width = W;
        this.aurora.height = 300;
        this.buildAurora();
        this.giftCache = new Map();
        this.sleighCache = new Map();
        this.particles = [];
        this.shots = [];
        this.snow = Array.from({ length: 55 }, (_, i) => ({
          x: rand(i + 300) * W,
          y: rand(i + 400) * H,
          r: 1.2 + (i % 3) * 0.65,
          vx: 10 + (i % 7),
          vy: 11 + (i % 13),
        }));
      }
      setResolution(width, height = Math.round((width * H) / W)) {
        const bw = Math.max(1, Math.round(width)),
          bh = Math.max(1, Math.round(height));
        if (this.cache.width === bw && this.cache.height === bh) return;
        this.cache.width = bw;
        this.cache.height = bh;
        this.build();
        this.spriteScale = Math.min(3, Math.max(1.5, bw / W, bh / H));
        this.sleighCache.clear();
      }
      build() {
        let c = this.cache.getContext('2d');
        c.setTransform(this.cache.width / W, 0, 0, this.cache.height / H, 0, 0);
        let g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#151353');
        g.addColorStop(0.55, '#4b5dc6');
        g.addColorStop(1, '#a0b9e9');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 115; i++) {
          let x = rand(i) * W,
            y = rand(i + 200) * 430;
          ellipse(
            c,
            x,
            y,
            i % 11 === 0 ? 2.5 : 1.2,
            i % 11 === 0 ? 2.5 : 1.2,
            i % 3 ? '#c9d5fa' : '#fff6c7',
          );
        }
        for (let [r, a] of [
          [117, 0.08],
          [95, 0.11],
          [77, 0.16],
        ])
          ellipse(c, 171, 144, r, r, `rgba(255,248,199,${a})`);
        ellipse(c, 171, 144, 66, 66, '#fff1c5');
        ellipse(c, 150, 125, 12, 9, '#f2dfb4');
        ellipse(c, 194, 158, 17, 10, '#f4e2b9');
        for (let layer = 0; layer < 3; layer++) {
          let base = 355 + layer * 83;
          c.beginPath();
          c.moveTo(0, H);
          for (let x = 0; x <= W; x += 10)
            c.lineTo(
              x,
              base + Math.sin(x / (125 - layer * 17) + layer) * 24 + Math.sin(x / 52 + layer) * 10,
            );
          c.lineTo(W, H);
          c.closePath();
          c.fillStyle = ['#354ca7', '#2e4089', '#25376f'][layer];
          c.fill();
          for (let i = 0; i < 13; i++) {
            let x = rand(i + layer * 21 + 500) * W,
              y = base + 35 + rand(i + 100) * 34;
            this.tree(c, x, y, 25 + layer * 19 + rand(i + 60) * 30, layer);
          }
        }
        for (let i = 0; i < 13; i++) {
          let x = 28 + i * 96,
            y = 360 + rand(i + 900) * 65;
          rr(c, x, y, 35, 30, 2, '#263572');
          poly(
            c,
            [
              [x - 6, y],
              [x + 18, y - 20],
              [x + 40, y],
            ],
            '#1c2e64',
          );
          for (let j = 0; j < 2; j++) rr(c, x + 7 + j * 15, y + 9, 7, 10, 1, '#ffdb79');
        }
        rr(c, 1040, 346, 53, 126, 3, '#283866');
        poly(
          c,
          [
            [1028, 346],
            [1066, 294],
            [1105, 346],
          ],
          '#172653',
        );
        ellipse(c, 1066, 370, 12, 12, '#ffe49a');
        line(
          c,
          [
            [1066, 362],
            [1066, 370],
            [1072, 373],
          ],
          '#443659',
          2,
        );
        for (const h of HOUSES) {
          this.house(c, h.x, h.y, h.w, h.h, h.color);
          for (let j = 0; j < 9; j++) {
            let f = j / 8;
            ellipse(
              c,
              h.x + (f - 0.5) * h.w * 0.9,
              h.y - h.h + Math.abs(f - 0.5) * h.h * 0.84,
              4,
              4,
              ['#ffdb67', '#ea6076', '#6fe4c8', '#a3dc6e'][j % 4],
            );
          }
        }
        for (const p of CHIMNEYS) this.chimney(c, p); // roofs overlaid behind chimney body by foreground snow lip
        c.fillStyle = '#dbe9ff';
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += 8)
          c.lineTo(x, 692 + Math.sin(x / 24) * 6 + Math.sin(x / 67) * 4);
        c.lineTo(W, H);
        c.fill();
      }
      buildAurora() {
        let c = this.aurora.getContext('2d');
        let g = c.createLinearGradient(0, 0, W, 300);
        g.addColorStop(0, '#44eac300');
        g.addColorStop(0.4, '#61edbd55');
        g.addColorStop(1, '#8a5eff00');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(0, 60);
        c.bezierCurveTo(390, 0, 740, 220, W, 45);
        c.lineTo(W, 110);
        c.bezierCurveTo(740, 280, 390, 70, 0, 110);
        c.fill();
      }
      tree(c, x, y, h, layer) {
        let col = ['#283d83', '#20336d', '#192d58'][layer];
        rr(c, x - 3, y - h * 0.2, 6, h * 0.24, 1, col);
        for (let j = 0; j < 3; j++) {
          let top = y - h + j * h * 0.23;
          poly(
            c,
            [
              [x, top],
              [x - h * 0.24 - j * 3, top + h * 0.52],
              [x + h * 0.24 + j * 3, top + h * 0.52],
            ],
            col,
          );
        }
      }
      house(c, x, y, w, h, fill) {
        let left = x - w * 0.43,
          top = y - h * 0.58;
        rr(c, left, top, w * 0.86, h * 0.58, 9, fill);
        poly(
          c,
          [
            [x - w * 0.5, top],
            [x, y - h],
            [x + w * 0.5, top],
          ],
          fill,
        );
        line(
          c,
          [
            [x - w * 0.51, top],
            [x, y - h],
            [x + w * 0.51, top],
          ],
          '#412d50',
          24,
        );
        line(
          c,
          [
            [x - w * 0.51, top - 5],
            [x, y - h - 5],
            [x + w * 0.51, top - 5],
          ],
          '#f5f5ff',
          18,
        );
        line(
          c,
          [
            [left + 18, y],
            [left + 18, top + 9],
            [x, y - h + 22],
            [x + w * 0.38, top + 9],
            [x + w * 0.38, y],
          ],
          '#4a304e',
          9,
        );
        let ww = w * 0.3,
          wy = y - h * 0.42;
        rr(c, x - ww / 2 - 7, wy - 7, ww + 14, h * 0.37 + 14, 8, '#51334b');
        let g = c.createLinearGradient(0, wy, 0, wy + h * 0.37);
        g.addColorStop(0, '#ffeaa5');
        g.addColorStop(1, '#ffac39');
        rr(c, x - ww / 2, wy, ww, h * 0.37, 5, g);
        line(
          c,
          [
            [x, wy],
            [x, wy + h * 0.37],
          ],
          '#a45a39',
          5,
        );
        line(
          c,
          [
            [x - ww / 2, wy + h * 0.18],
            [x + ww / 2, wy + h * 0.18],
          ],
          '#a45a39',
          5,
        );
        ellipse(c, x, y - 30, 34, 20, '#267749');
        ellipse(c, x - 10, y - 30, 13, 9, '#df3955');
        ellipse(c, x + 10, y - 30, 13, 9, '#df3955');
      }
      chimney(c, p) {
        let { x, y } = p;
        rr(c, x - 42, y, 84, 100, 3, '#a34a4f', '#69384b', 4);
        for (let j = 0; j < 4; j++) {
          line(
            c,
            [
              [x - 40, y + 21 + j * 23],
              [x + 40, y + 21 + j * 23],
            ],
            '#c26363',
            3,
          );
          line(
            c,
            [
              [x + (j % 2 ? 15 : -9), y + j * 23],
              [x + (j % 2 ? 15 : -9), y + 21 + j * 23],
            ],
            '#783b4b',
            3,
          );
        }
        rr(c, x - 57, y - 13, 114, 26, 13, '#f4f4ff');
        rr(c, x - 45, y - 6, 90, 12, 6, '#26223d');
      }
      gift(c, x, y, size, color = 0, angle = 0) {
        let img = this.giftCache.get(color);
        if (!img) {
          img = document.createElement('canvas');
          img.width = img.height = 384;
          this.drawGiftShape(img.getContext('2d'), 192, 216, 240, color);
          this.giftCache.set(color, img);
        }
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.drawImage(
          img,
          (-192 * size) / 240,
          (-216 * size) / 240,
          (384 * size) / 240,
          (384 * size) / 240,
        );
        c.restore();
      }
      drawGiftShape(c, x, y, size, color = 0, angle = 0) {
        const [body, ribbon] = colors[color];
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        let h = size / 2;
        rr(c, -h, -h, size, size, 6, body, '#462b56', 2);
        rr(c, -h - 3, -h, size + 6, size * 0.24, 4, body);
        rr(c, -size * 0.08, -h, size * 0.16, size, 1, ribbon);
        rr(c, -h, -size * 0.075, size, size * 0.15, 1, ribbon);
        c.strokeStyle = ribbon;
        c.lineWidth = Math.max(2, size * 0.07);
        for (let d of [-1, 1]) {
          c.beginPath();
          c.moveTo(0, -h);
          c.bezierCurveTo(d * h * 1.1, -h * 1.8, d * h * 1.05, -h * 0.65, 0, -h);
          c.stroke();
        }
        c.restore();
      }
      skeletonDeer(c, x, y, t) {
        c.save();
        c.translate(x, y);
        const bone = '#e6e1ce',
          shade = '#9ca0ad';
        line(
          c,
          [
            [-34, -3],
            [20, -3],
            [32, -25],
          ],
          shade,
          9,
        );
        line(
          c,
          [
            [-34, -5],
            [20, -5],
            [32, -26],
          ],
          bone,
          5,
        );
        for (let i = 0; i < 5; i++) {
          let xx = -25 + i * 10;
          line(
            c,
            [
              [xx, -5],
              [xx - 4, 8],
              [xx + 4, 15],
            ],
            bone,
            4,
          );
        }
        ellipse(c, -32, -3, 8, 12, bone);
        ellipse(c, 37, -29, 17, 11, bone);
        rr(c, 38, -28, 20, 9, 3, bone);
        ellipse(c, 37, -33, 6, 5, '#302344');
        ellipse(c, 37, -33, 2, 2, '#ff6a91');
        ellipse(c, 55, -24, 3, 3, '#302344');
        for (let j = 0; j < 4; j++) {
          let xx = -26 + j * 15,
            dx = Math.sin(t * 7 + j * 2) * 12;
          line(
            c,
            [
              [xx, 3],
              [xx + dx, 22],
              [xx + dx + 9, 35],
            ],
            bone,
            4,
          );
          ellipse(c, xx + dx, 22, 4, 4, shade);
          line(
            c,
            [
              [xx + dx + 5, 35],
              [xx + dx + 14, 35],
            ],
            shade,
            5,
          );
        }
        line(
          c,
          [
            [29, -36],
            [25, -51],
            [14, -60],
          ],
          bone,
          4,
        );
        line(
          c,
          [
            [25, -51],
            [12, -49],
          ],
          bone,
          3,
        );
        line(
          c,
          [
            [42, -37],
            [44, -54],
            [55, -62],
          ],
          bone,
          4,
        );
        line(
          c,
          [
            [44, -54],
            [57, -51],
          ],
          bone,
          3,
        );
        c.restore();
      }
      monsterFace(c) {
        ellipse(c, 3, -29, 26, 25, '#8751b4');
        poly(
          c,
          [
            [-17, -40],
            [-32, -65],
            [-4, -48],
          ],
          '#eee2c6',
        );
        poly(
          c,
          [
            [19, -40],
            [38, -64],
            [34, -33],
          ],
          '#eee2c6',
        );
        ellipse(c, -6, -32, 8, 10, '#ffe27a');
        ellipse(c, 15, -32, 8, 10, '#ffe27a');
        ellipse(c, -5, -32, 3, 6, '#2e1642');
        ellipse(c, 16, -32, 3, 6, '#2e1642');
        rr(c, -12, -15, 35, 11, 5, '#351c49');
        poly(
          c,
          [
            [-8, -14],
            [-2, -5],
            [2, -14],
          ],
          '#fff4da',
        );
        poly(
          c,
          [
            [11, -14],
            [15, -5],
            [20, -14],
          ],
          '#fff4da',
        );
      }
      trueNoel(c, x, y, k = 1) {
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        rr(c, -42, 0, 84, 100, 24, '#d23b51', '#722b53', 4);
        rr(c, -45, 76, 90, 17, 8, '#fff4e5');
        rr(c, -42, 44, 84, 16, 4, '#30293f');
        rr(c, -12, 43, 24, 18, 3, '#ffd36b');
        ellipse(c, 0, -30, 49, 47, '#f6c5a3');
        ellipse(c, 0, -8, 46, 34, '#fff6e9');
        ellipse(c, -16, -36, 4, 6, '#352a41');
        ellipse(c, 16, -36, 4, 6, '#352a41');
        ellipse(c, 0, -23, 9, 7, '#e9a38c');
        poly(
          c,
          [
            [-49, -58],
            [-21, -106],
            [30, -86],
            [51, -59],
          ],
          '#e44660',
        );
        rr(c, -50, -69, 100, 17, 8, '#fff4e5');
        ellipse(c, -21, -106, 10, 10, '#fff4e5');
        line(
          c,
          [
            [-40, 16],
            [-59, 37],
          ],
          '#d23b51',
          23,
        );
        ellipse(c, -60, 39, 15, 13, '#fff4e5');
        line(
          c,
          [
            [40, 16],
            [59, 37],
          ],
          '#d23b51',
          23,
        );
        ellipse(c, 60, 39, 15, 13, '#fff4e5');
        c.restore();
      }
      deer(c, x, y, t) {
        c.save();
        c.translate(x, y);
        ellipse(c, 0, 0, 37, 17, '#c18453');
        ellipse(c, -2, -4, 29, 12, '#e2a46e');
        line(
          c,
          [
            [20, 0],
            [34, -27],
          ],
          '#be8051',
          13,
        );
        ellipse(c, 38, -29, 17, 12, '#dca064');
        ellipse(c, 50, -26, 8, 6, '#e94052');
        ellipse(c, 41, -32, 3, 3, '#30243d');
        line(
          c,
          [
            [29, -35],
            [25, -50],
            [17, -59],
          ],
          '#a06b42',
          5,
        );
        line(
          c,
          [
            [25, -50],
            [12, -48],
          ],
          '#a06b42',
          4,
        );
        line(
          c,
          [
            [38, -37],
            [41, -54],
            [51, -60],
          ],
          '#a06b42',
          5,
        );
        line(
          c,
          [
            [41, -54],
            [53, -51],
          ],
          '#a06b42',
          4,
        );
        for (let j = 0; j < 4; j++) {
          let x0 = -23 + j * 15,
            dx = Math.sin(t * 7 + j * 2) * 12;
          line(
            c,
            [
              [x0, 10],
              [x0 + dx, 25],
              [x0 + dx + 11, 34],
            ],
            j % 2 ? '#ae7045' : '#e8ac79',
            6,
          );
          line(
            c,
            [
              [x0 + dx + 7, 34],
              [x0 + dx + 14, 34],
            ],
            '#49334b',
            5,
          );
        }
        line(
          c,
          [
            [31, -15],
            [37, -8],
          ],
          '#f3bf48',
          8,
        );
        ellipse(c, 34, -8, 5, 5, '#ffe381');
        c.restore();
      }
      santa(c, s, t) {
        let n = s.santa,
          frame = s.stall ? 0 : Math.floor(((t * 7) / (2 * Math.PI)) * 8) % 8,
          key = `${frame}:${!!s.reaction}:${n.max === 4}:${s.chapter}:${s.skin || ''}`;
        let img = this.sleighCache.get(key);
        if (!img) {
          img = document.createElement('canvas');
          let scale = this.spriteScale || 2;
          img.width = Math.ceil(450 * scale);
          img.height = Math.ceil(150 * scale);
          let fake = {
            santa: { x: 105, y: 80, dir: 1, max: n.max },
            reaction: s.reaction,
            chapter: s.chapter,
            skin: s.skin,
            phase: 'cache',
          };
          let spriteCtx = img.getContext('2d');
          spriteCtx.scale(scale, scale);
          this.drawSantaShape(spriteCtx, fake, (frame * 2 * Math.PI) / (8 * 7));
          if (this.sleighCache.size >= 36)
            this.sleighCache.delete(this.sleighCache.keys().next().value);
          this.sleighCache.set(key, img);
        }
        c.save();
        c.translate(n.x, n.y + (s.stall ? 0 : Math.sin(t * 3) * 3));
        c.scale(n.dir, 1);
        c.drawImage(img, -105, -80, 450, 150);
        c.restore();
        if (s.phase === 'play' || s.phase === 'tutorial') {
          drawBossHealth(c, s);
          if (s.reaction) {
            c.strokeStyle = '#ffbf63';
            c.lineWidth = 2;
            c.setLineDash([6, 6]);
            c.strokeRect(n.x - 47, n.y - 54, 94, 108);
            c.setLineDash([]);
          }
        }
      }
      drawSantaShape(c, s, t) {
        let n = s.santa;
        c.save();
        c.translate(n.x, n.y);
        c.scale(n.dir, 1);
        line(
          c,
          [
            [-30, 22],
            [85, 37],
            [178, 12],
            [285, 12],
          ],
          '#ecca5c',
          3,
        );
        let monster = s.chapter === 'epilogue',
          skeleton = monster && s.skin !== 'reveal';
        if (skeleton) {
          this.skeletonDeer(c, 137, 8, t);
          this.skeletonDeer(c, 255, -1, t + 0.2);
        } else {
          this.deer(c, 137, 8, t);
          this.deer(c, 255, -1, t + 0.2);
        }
        this.gift(c, -65, -4, 30, 1, -0.2);
        this.gift(c, -46, -21, 26, 0, 0.12);
        poly(
          c,
          [
            [-89, 4],
            [-56, 23],
            [50, 23],
            [68, 0],
            [81, 3],
            [69, 42],
            [-68, 42],
          ],
          '#d92f4d',
        );
        line(
          c,
          [
            [-87, 2],
            [-56, 23],
            [50, 23],
            [68, 0],
            [80, 3],
          ],
          '#ffcf50',
          5,
        );
        line(
          c,
          [
            [-70, 40],
            [-62, 55],
            [72, 55],
            [89, 42],
            [85, 34],
          ],
          '#ffce55',
          6,
        );
        ellipse(c, -50, 29, 13, 13, '#2e9761');
        ellipse(c, -50, 29, 6, 6, '#ca3851');
        rr(c, -25, -10, 56, 43, 17, '#d93351');
        ellipse(c, 3, -29, 23, 23, '#f9caa3');
        ellipse(c, 9, -17, 24, 17, '#fff7e6');
        ellipse(c, 10, -30, 3, 3, '#3d2a42');
        ellipse(c, 21, -23, 6, 5, '#f29382');
        poly(
          c,
          [
            [-27, -39],
            [-13, -70],
            [16, -60],
            [31, -38],
          ],
          '#e93b53',
        );
        rr(c, -27, -42, 58, 10, 5, '#fff5e9');
        ellipse(c, -14, -68, 9, 9, '#fff5e9');
        line(
          c,
          [
            [25, 0],
            [45, -13],
            [55, -18],
          ],
          '#d93550',
          13,
        );
        ellipse(c, 57, -19, 8, 8, monster ? '#a36bd5' : '#fff6e8');
        if (monster) this.monsterFace(c);
        if (s.reaction) {
          c.globalAlpha = 0.8;
          ellipse(c, 1, -24, 29, 29, '#ff595936');
          c.globalAlpha = 1;
          line(
            c,
            [
              [1, -33],
              [7, -28],
              [15, -33],
            ],
            '#9b2941',
            3,
          );
        }
        if (n.max === 4) {
          ellipse(c, -48, -47, 12, 12, '#ffcf55');
          ellipse(c, -48, -36, 4, 4, '#fff1a2');
        }
        c.restore();
        if (s.phase === 'play' || s.phase === 'tutorial') {
          drawBossHealth(c, s);
          if (s.reaction) {
            c.strokeStyle = '#ffbf63';
            c.lineWidth = 2;
            c.setLineDash([6, 6]);
            c.strokeRect(n.x - 47, n.y - 54, 94, 108);
            c.setLineDash([]);
          }
        }
      }
      hand(c, s, t, pose) {
        let hero = s.chapter === 'epilogue',
          glove = hero ? '#fff3df' : '#8649c0',
          gloveLight = hero ? '#fff9ed' : '#a46ad5',
          gloveDark = hero ? '#bca8a5' : '#563587',
          accentGlove = hero ? '#d4c9ba' : '#6d3c9e';
        let w = WEAPONS[s.weapon],
          accent = w.key === 'mint' ? '#39cba2' : w.key === 'aurora' ? '#af73ef' : '#f04658';
        c.save();
        c.translate(pose.x, pose.y);
        c.rotate(pose.angle);
        c.scale(pose.scale, pose.scale);
        rr(c, -90, -24, 117, 145, 28, '#d63d55', '#9e2a48', 4);
        rr(c, -102, -38, 127, 34, 16, '#fff4e8');
        rr(c, -92, -97, 80, 79, 24, glove, gloveDark, 4);
        for (let j = 0; j < 3; j++)
          rr(c, -112 + j * 7, -99 + j * 16, 49, 23, 11, gloveLight, accentGlove, 3);
        rr(c, -93, -160, 127, 82, 19, accent, '#a12f54', 5);
        rr(c, -136, -147, 67, 56, 15, '#ef425a', '#ffc95c', 6);
        for (let j = 0; j < 3; j++) rr(c, -130 + j * 19, -147, 8, 56, 3, '#fff1de');
        rr(c, 8, -168, 25, 90, 10, '#f9c453'); // Detachable snow-cell cartridge: release, extract, insert, lock.
        let q = pose.p,
          loading = !!s.reload,
          step = (a, b) => {
            let u = Math.max(0, Math.min(1, (q - a) / (b - a)));
            return u * u * (3 - 2 * u);
          };
        ellipse(c, -21, -198, 54, 51, '#26788c');
        ellipse(c, -21, -198, 45, 42, '#173b57');
        let out = loading ? (q < 0.44 ? step(0.1, 0.38) : 1 - step(0.49, 0.82)) : 0;
        let dx = out * 100,
          dy = out * 76,
          filled = loading && q >= 0.44 ? w.capacity : s.ammo;
        // During the middle of the exchange the empty cell exits and the replacement enters from below.
        if (!loading || q < 0.4 || q >= 0.47) {
          c.save();
          c.translate(dx, dy);
          c.rotate(out * 0.2);
          ellipse(c, -21, -198, 46, 43, '#32b8db');
          ellipse(c, -21, -198, 39, 35, '#89e2f0');
          rr(c, -58, -221, 74, 54, 12, '#326785', '#b8f2ff', 2);
          for (let j = 0; j < Math.min(w.capacity, filled); j++)
            ellipse(c, -49 + (j % 4) * 16, -214 + Math.floor(j / 4) * 17, 5.5, 6.5, '#f5fcff');
          rr(c, 9, -209, 17, 25, 5, '#ffcc60', '#a26e3b', 2);
          c.restore();
        }
        if (loading && !pose.reduced) {
          let approach = step(0, 0.14) * (1 - step(0.83, 1)),
            hx = 115 + (dx - 132) * approach,
            hy = -35 + (-165 + dy + 35) * approach;
          line(
            c,
            [
              [145, 100],
              [hx + 20, hy + 50],
              [hx, hy + 16],
            ],
            '#a12e49',
            43,
          );
          line(
            c,
            [
              [hx + 20, hy + 50],
              [hx, hy + 16],
            ],
            '#d63d55',
            34,
          );
          rr(c, hx - 16, hy + 4, 38, 25, 9, '#fff4e8');
          ellipse(c, hx, hy - 7, 24, 18, glove);
          for (let i = 0; i < 3; i++)
            rr(c, hx - 18 + i * 12, hy - 24, 12, 27, 6, gloveLight, accentGlove, 1);
        }
        let latch = loading ? step(0.02, 0.14) * (1 - step(0.84, 0.98)) : 0;
        rr(c, 14, -234 + latch * 18, 21, 33, 6, '#f9c453', '#9f673d', 3);
        rr(c, -45, -254, 48, 18, 7, '#ffd36a');
        line(
          c,
          [
            [-32, -160],
            [-17, -143],
            [-32, -126],
            [-47, -143],
            [-32, -160],
          ],
          '#ffdc75',
          3,
        );
        line(
          c,
          [
            [-32, -159],
            [-32, -127],
          ],
          '#ffdc75',
          3,
        );
        c.restore();
      }
      brum(c, x, y, k = 1) {
        c.save();
        c.translate(x, y);
        c.scale(k, k);
        rr(c, -35, -4, 70, 103, 24, '#d23b51', '#722b53', 4);
        rr(c, -43, 76, 86, 19, 9, '#f9eadf');
        ellipse(c, 0, -33, 49, 51, '#8951be');
        poly(
          c,
          [
            [-39, -56],
            [-57, -90],
            [-17, -73],
          ],
          '#fff0bf',
        );
        poly(
          c,
          [
            [39, -56],
            [57, -90],
            [17, -73],
          ],
          '#fff0bf',
        );
        poly(
          c,
          [
            [-49, -65],
            [-18, -110],
            [28, -87],
            [50, -61],
          ],
          '#e44660',
        );
        rr(c, -50, -71, 100, 17, 9, '#fff4e5');
        ellipse(c, -18, -110, 10, 10, '#fff4e5');
        ellipse(c, -18, -36, 11, 14, '#ffd86b');
        ellipse(c, 18, -36, 11, 14, '#ffd86b');
        ellipse(c, -15, -34, 4, 8, '#3b2457');
        ellipse(c, 21, -34, 4, 8, '#3b2457');
        line(
          c,
          [
            [-17, -8],
            [0, -2],
            [19, -8],
          ],
          '#4a2a66',
          4,
        );
        line(
          c,
          [
            [-34, 16],
            [-58, 38],
          ],
          '#dc445e',
          23,
        );
        ellipse(c, -60, 40, 16, 13, '#9258c2');
        line(
          c,
          [
            [34, 16],
            [57, 38],
          ],
          '#dc445e',
          23,
        );
        ellipse(c, 59, 40, 16, 13, '#9258c2');
        c.restore();
      }
      storyScene(c, kind, t) {
        if (kind === 'victory') {
          this.brum(c, 1005, 480, 1.1);
          this.gift(c, 890, 538, 110, 0, 0.06);
          this.chimney(c, { x: 890, y: 445 });
          ellipse(c, 890, 565, 90, 17, '#ffdf7033');
        } else {
          this.brum(c, 1060, 485, 1.15);
          for (let p of CHIMNEYS) ellipse(c, p.x, p.y, 42, 8, '#ffce6b');
        }
      }
      event(e, low = false) {
        if (e.type === 'confetti' && !low) {
          for (let i = 0; i < 18; i++)
            this.particles.push({
              x: e.x,
              y: e.y,
              vx: (rand(i + e.x) - 0.5) * 180,
              vy: -rand(i + e.y) * 150,
              life: 0.65,
              color: colors[e.color][i % 2],
            });
          this.particles = this.particles.slice(-100);
        }
      }
      reset() {
        this.particles = [];
        this.shots = [];
      }
      draw(c, s, opts = {}) {
        const t = opts.time ?? s.tick / 60,
          reduced = opts.reduced,
          fx = opts.effects !== 'low',
          dt = opts.dt || 0;
        c.save();
        if (!opts.skipBackground) {
          c.drawImage(this.cache, 0, 0, W, H);
          if (s.act >= 3) c.drawImage(this.aurora, 0, 0);
        }
        for (let [i, p] of CHIMNEYS.entries()) {
          if (s.landed & (1 << i)) ellipse(c, p.x, p.y + 4, 39, 6, '#ffd06b');
        }
        if (s.phase === 'interlude' || opts.story) {
          c.save();
          c.fillStyle = '#21174688';
          c.fillRect(0, 0, W, H);
          c.restore();
        }
        if (['reveal', 'skeletons', 'trueNoel', 'saved'].includes(opts.story)) {
          let ns = {
            ...s,
            chapter: opts.story === 'saved' ? 'prologue' : 'epilogue',
            skin: opts.story === 'reveal' ? 'reveal' : '',
            santa: { ...s.santa, x: 850, y: 165, dir: 1 },
            phase: 'ready',
          };
          if (opts.story !== 'saved') this.santa(c, ns, reduced ? 0 : t);
          if (opts.story === 'reveal') this.brum(c, 1055, 490, 1.15);
          else if (opts.story === 'skeletons') this.brum(c, 1055, 490, 1.15);
          else this.trueNoel(c, 1055, 490, 1.15);
          if (opts.story === 'saved') {
            for (let p of CHIMNEYS) ellipse(c, p.x, p.y, 40, 8, '#fff0ad');
            for (let i = 0; i < 42; i++) {
              let x = 890 + (rand(i + 22) - 0.5) * 260,
                y = 240 + (rand(i + 84) - 0.5) * 180;
              ellipse(c, x, y, 2 + (i % 4), 2 + (i % 4), i % 3 ? '#e5f6ff' : '#b68bed');
            }
          }
          c.restore();
          return;
        }
        if (opts.story === 'victory' || opts.story === 'defeat') {
          this.santa(c, s, reduced ? 0 : t);
          if (s.chapter === 'epilogue') this.trueNoel(c, 1055, 490, 1.15);
          else this.storyScene(c, opts.story, t);
          c.restore();
          return;
        }
        this.santa(c, s, reduced ? 0 : t);
        for (let g of s.gifts) drawDeliveryGuide(c, g, giftPosition(g));
        for (let g of s.gifts) {
          let p = giftPosition(g);
          this.gift(c, p.x, p.y, 55, g.color, reduced ? 0 : Math.sin(t * 2 + g.id) * 0.15);
        }

        if (fx) {
          for (let p of this.snow) {
            let x = (p.x + (reduced ? 0 : t * p.vx)) % W,
              y = (p.y + (reduced ? 0 : t * p.vy)) % H;
            ellipse(c, x, y, p.r, p.r, '#f4f8ffc7');
          }
          for (let p of this.particles) {
            p.life -= dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 210 * dt;
            rr(c, p.x, p.y, 5, 7, 1, p.color);
          }
          this.particles = this.particles.filter((p) => p.life > 0);
        } else if (this.particles.length) this.particles.length = 0;
        if (
          !opts.story &&
          opts.scene !== 'menu' &&
          opts.scene !== 'chapters' &&
          s.phase !== 'ready'
        ) {
          drawOrbs(c, s);
          drawPowerTargets(c, s);
          let pose = weaponPose(s, reduced);
          this.hand(c, s, t, pose);
          drawWeaponEffects(c, s, opts, pose);
          drawCombat(c, s, opts, (a) =>
            this.gift(c, a.x, a.y, a.size, 0, reduced ? 0 : 0.1 + 0.12 * a.p),
          );
        }
        if (s.flash && !reduced) {
          c.fillStyle = '#fb44502a';
          c.fillRect(0, 0, W, H);
        }
        if (opts.aim) {
          let { x, y } = s.aim;
          c.strokeStyle = '#fff9db';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(x, y, 14, 0, TAU);
          c.stroke();
          line(
            c,
            [
              [x - 22, y],
              [x - 8, y],
            ],
            '#fff9db',
            2,
          );
          line(
            c,
            [
              [x + 8, y],
              [x + 22, y],
            ],
            '#fff9db',
            2,
          );
          line(
            c,
            [
              [x, y - 22],
              [x, y - 8],
            ],
            '#fff9db',
            2,
          );
          line(
            c,
            [
              [x, y + 8],
              [x, y + 22],
            ],
            '#fff9db',
            2,
          );
        }
        if (opts.story === 'brum') this.brum(c, 1030, 425, 1.2);
        if (opts.story === 'village') {
          ellipse(c, 1066, 370, 37, 37, '#ffdc7d26');
        }
        if (opts.story === 'incoming') this.gift(c, 1020, 330, 140, 0, 0.12);
        if (opts.story === 'stocking') {
          c.save();
          c.translate(1010, 260);
          rr(c, 0, 0, 70, 100, 16, '#8752c1');
          rr(c, -6, -9, 82, 20, 7, '#f7e9ff');
          rr(c, 0, 65, 100, 40, 22, '#8752c1');
          c.restore();
        }
        if (opts.story === 'label' || opts.story === 'letter') {
          rr(
            c,
            970,
            260,
            155,
            100,
            12,
            opts.story === 'label' ? '#9c69ce' : '#ffebbd',
            '#765b98',
            4,
          );
          line(
            c,
            [
              [970, 260],
              [1047, 312],
              [1125, 260],
            ],
            '#704b86',
            4,
          );
        }
        c.restore();
      }
    }
    return { weaponPose, drawBossHealth, drawDeliveryGuide, drawOrbs, drawPowerTargets, drawCombat, drawWeaponEffects, ProceduralRenderer };
  })();

  // src/views/hd.js
  modules["src/views/hd.js"] = (() => {
    const { CHIMNEYS, HOUSES, BUFFS } = modules["data/game.js"];
    const { giftPosition, attacks, orbPosition } = modules["src/models/game.js"];
    const {
      weaponPose,
      drawCombat,
      drawWeaponEffects,
      drawBossHealth,
      drawDeliveryGuide,
      drawPowerTargets,
    } = modules["src/views/procedural.js"];

    const tau = Math.PI * 2,
      keys = Object.keys(BUFFS);
    function ring(c, x, y, r, color, progress = 1, w = 3) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.arc(x, y, r, -Math.PI / 2, tau * progress - Math.PI / 2);
      c.stroke();
    }
    function burst(c, x, y, r, color, n = 8) {
      c.fillStyle = color;
      for (let i = 0; i < n; i++) {
        let t = (tau * i) / n,
          d = r * (i % 2 ? 0.75 : 1);
        c.fillRect(Math.round(x + d * Math.cos(t)) - 3, Math.round(y + d * Math.sin(t)) - 3, 6, 6);
      }
    }
    class HDRenderer {
      constructor(images) {
        this.images = images;
        this.reset();
      }
      reset() {
        this.ghost = null;
        this.hit = this.drop = -100;
        this.fx = [];
        this.previous = null;
      }
      event(e, low, s) {
        if (e.type === 'hit') this.hit = s.tick;
        if (e.type === 'drop') this.drop = s.tick;
        if (e.type === 'defeated' && this.previous)
          this.ghost = { ...this.previous, start: s.tick };
        const pos =
          e.type === 'delivery' ? CHIMNEYS[e.target] : e.type === 'buff' ? s.shot || s.player : e;
        if (['hit', 'confetti', 'delivery', 'buff', 'evade'].includes(e.type)) {
          this.fx.push({
            x: pos.x ?? s.player.x,
            y: pos.y ?? 540,
            start: s.tick,
            color: e.type === 'delivery' ? '#ffbd4e' : e.type === 'buff' ? '#79ffdd' : '#fff6c9',
          });
          if (this.fx.length > (low || s.defeats >= 17 ? 4 : 10)) this.fx.shift();
        }
      }
      // Recorta uma célula do atlas e alinha o pivô ao ponto lógico da arena.
      tile(c, key, i, x, y, w, h, ax = 0.5, ay = 0.5, inset = 0) {
        const a = this.images.get(key);
        if (!a) throw Error('Missing ' + key);
        c.drawImage(
          a.image,
          (i % a.cols) * a.w + inset,
          Math.floor(i / a.cols) * a.h + inset,
          a.w - inset * 2,
          a.h - inset * 2,
          Math.round(x - w * ax),
          Math.round(y - h * ay),
          w,
          h,
        );
      }
      background(c, s, scene, pad = 0, bottom = pad) {
        c.imageSmoothingEnabled = false;
        const layer = (k, y, h) => this.tile(c, k, 0, 0, y, 1280, h, 0, 0);
        if (pad > 1) {
          c.save();
          c.scale(1, -1);
          layer('sky-extension', -1, pad + 1);
          c.restore();
        }
        if (bottom > 1) {
          if (scene === 'menu' || ['intro', 'interlude', 'victory', 'defeat'].includes(scene)) {
            c.fillStyle = '#0e1231';
            c.fillRect(0, 715, 1280, bottom + 10);
            if (pad > 0) c.fillRect(0, -pad, 1280, pad + 2);
          } else layer('snow-extension', 719, bottom + 2);
        }
        if (scene === 'menu' && bottom > 1) {
          c.drawImage(this.images.get('menu').image, 438, 0, 842, 720, 0, 0, 1280, 1060);
          return;
        }
        if (
          scene === 'menu' ||
          (s.phase === 'ready' && scene !== 'intro' && scene !== 'settings')
        ) {
          layer('menu', 0, 720);
          return;
        }
        layer('sky', 0, 720);
        if (s.act >= 3) layer('aurora', 0, 300);
        this.tile(
          c,
          'items',
          6,
          169,
          144,
          120 * Math.min(1.5, c.getTransform().d / c.getTransform().a),
          120,
        );
        layer('village', 0, 720);
        layer('pines', 0, 720);
        for (const h of HOUSES) this.tile(c, h.sprite, 0, h.x, 720, h.w + 28, h.h + 42, 0.5, 1);
        for (const p of CHIMNEYS) this.tile(c, 'chimney', 0, p.x, p.y, 108, 130, 0.5, 0.125);
        layer('foreground-snow', 592, 128);
      }
      snow(c, t, n) {
        c.fillStyle = '#daefffaa';
        for (let i = 0; i < n; i++)
          c.fillRect(
            Math.floor((i * 653 + t * (7 + (i % 13))) % 1280),
            Math.floor((i * 217 + t * (21 + (i % 17))) % 720),
            2 + (i % 3),
            2 + (i % 3),
          );
      }
      story(c, s, o) {
        const e = s.chapter === 'epilogue',
          i =
            o.scene === 'intro'
              ? o.intro
              : o.scene === 'interlude'
                ? 3 + s.story
                : o.scene === 'victory'
                  ? 7
                  : 8;
        const [frame, key, id] = (
          e
            ? [
                [5, 'impostor', 0],
                [7, 'flight', 4],
                [8, 'true-noel', 0],
                [0, 'true-noel', 0],
                [7, 'items', 5],
                [8, 'items', 12],
                [6, 'items', 3],
                [8, 'flight', 0],
                [6, 'items', 2],
              ]
            : [
                [0],
                [1, 'items', 7],
                [2],
                [3, 'items', 15],
                [3, 'items', 15],
                [1, 'brum-lookout', 0],
                [4],
                [5, 'items', 3],
                [0, 'brum', 0],
              ]
        )[i];
        c.fillStyle = '#070c29ad';
        c.fillRect(0, 0, 1280, 720);
        const portrait = document.body.classList.contains('portrait-ui'),
          x = portrait ? 640 : 935,
          y = 360,
          d = portrait ? 676 : 540;
        if (portrait) {
          c.translate(x, 0);
          c.scale(Math.min(1.55, c.getTransform().d / c.getTransform().a), 1);
          c.translate(-x, 0);
        }
        c.fillStyle = '#15102c';
        c.fillRect(x - d / 2 - 10, y - d / 2 - 10, d + 20, d + 20);
        c.fillStyle = '#edc178';
        c.fillRect(x - d / 2 - 4, y - d / 2 - 4, d + 8, d + 8);
        this.tile(c, 'story', frame, x, y, d, d, 0.5, 0.5, 12);
        if (e && i === 0) {
          c.save();
          c.beginPath();
          c.moveTo(x + 50, y - d / 2);
          c.lineTo(x + d / 2, y - d / 2);
          c.lineTo(x + d / 2, y + d / 2);
          c.lineTo(x - 90, y + d / 2);
          c.lineTo(x + 40, y);
          c.lineTo(x - 22, y - 12);
          c.clip();
          this.tile(c, 'story', 6, x, y, d, d, 0.5, 0.5, 12);
          c.restore();
        }
        if (e && i === 7) {
          // The defeated figure breaks into snow on the far edge of the illustration.
          const a = this.images.get('monster'),
            left = x + d * 0.24,
            top = y - d * 0.12;
          c.save();
          for (let j = 0; j < 16; j++) {
            c.globalAlpha = (16 - j) / 17;
            c.drawImage(
              a.image,
              576,
              256 + j * 16,
              192,
              16,
              left + Math.round(j * j * 0.25),
              top + j * 9,
              108,
              9,
            );
          }
          c.globalAlpha = 0.87;
          burst(c, left + 82, top + 97, 54, '#fff8e8', 13);
          burst(c, left + 90, top + 117, 34, '#adfaff', 7);
          c.restore();
        }
        if (key) {
          c.save();
          c.translate(x + 185, y + 185);
          if (!e && i === 3) {
            c.rotate(-0.26);
            c.fillStyle = '#713f95';
            c.fillRect(-78, -44, 156, 88);
            c.fillStyle = '#ffe7b9';
            c.fillRect(-70, -36, 140, 72);
            ring(c, -52, 0, 7, '#783785');
            this.tile(c, key, id, 10, 0, 66, 66);
          } else
            this.tile(
              c,
              key,
              id,
              0,
              0,
              key === 'flight' ? 224 : key === 'items' ? 138 : 168,
              key === 'flight' ? 126 : key === 'items' ? 138 : 210,
            );
          c.restore();
        }
      }
      team(c, s, o, menu) {
        let n = s.santa,
          e = s.chapter === 'epilogue',
          t = o.reduced ? 0 : o.time,
          beat = Math.floor(t * 8) % 8;
        c.save();
        c.translate(n.x, n.y);
        c.scale(n.dir * (menu ? 0.76 : 1), menu ? 0.76 : 1);
        c.strokeStyle = e ? '#c794ff' : '#f8bc65';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(55, 12);
        c.quadraticCurveTo(112, 48, 150, 8);
        c.quadraticCurveTo(203, 36, 266, -2);
        c.stroke();
        for (let j = 0; j < 2; j++) {
          const x = 137 + 118 * j,
            y = j ? -1 : 8,
            b = s.stall || o.reduced ? 1 : (Math.floor(t * 6) + j) % 2;
          this.tile(c, 'flight', 2 + (e ? 2 : 0) + b, x, y, 119, 70);
          if (s.stall) {
            ring(c, x, y, 39, '#92ecff');
            burst(c, x, y, 42, '#ebffff');
          }
        }
        const r = attacks(s).find((a) => a.age < a.teleg + 10),
          dt = s.tick - this.drop,
          hit = s.tick - this.hit;
        let key = e ? 'impostor-idle' : 'noel-idle',
          f = beat;
        let until = s.stall ? 999 : Math.min(s.spawn, ...s.giftQueue.map((q) => q.wait + 1));
        if (!menu) {
          if (r) {
            key = 'noel-aim-throw';
            f =
              r.age < r.teleg
                ? Math.floor((r.age * 5) / r.teleg)
                : Math.min(7, 5 + Math.floor((r.age - r.teleg) / 4));
          } else if ((dt >= 0 && dt < 10) || (until <= 17 && s.phase === 'play')) {
            key = 'noel-drop';
            f =
              dt >= 0 && dt < 10
                ? Math.min(7, 5 + Math.floor(dt / 3))
                : Math.max(0, 4 - Math.floor((until - 1) / 3.4));
          } else if (hit >= 0 && hit < 12) {
            key = 'noel-hit';
            f = Math.floor(hit / 2);
          }
        }
        if (e && key !== 'impostor-idle') {
          const idx = {
            'noel-aim-throw': [-1, 2, 3, 3, 4, 5, 6, -1],
            'noel-drop': [-1, 0, 0, 0, 1, 1, 6, -1],
            'noel-hit': [-1, 2, 2, 2, 6, -1],
          }[key][f];
          if (idx >= 0) this.tile(c, 'monster', idx, 0, 0, 84, 112);
          else this.tile(c, 'impostor', 0, -12, 38, 186, 186, 0.5, 230 / 256);
        } else {
          if (o.reduced && !e && key !== 'noel-idle') {
            key =
              key === 'noel-drop'
                ? 'drop'
                : key === 'noel-hit'
                  ? 'stunned'
                  : f < 5
                    ? 'angry'
                    : 'throw';
            f = 0;
          }
          if (o.reduced && key.endsWith('-idle')) {
            key = e ? 'impostor' : 'noel';
            f = 0;
          }
          this.tile(c, key, f, -12, 38, 186, 186, 0.5, 230 / 256);
        }
        this.tile(c, 'flight', +e, 0, 51, 177, 90);
        this.tile(c, 'items', 3, -65, 17, 27, 27);
        if (s.frost) burst(c, 0, 0, 58, '#89f6ff', 12);
        if (hit >= 0 && hit < 9 && !menu) burst(c, 0, -12, 32 + hit * 4, '#fffcdc');
        c.restore();
        if (!menu) this.previous = { ...n };
      }
      // Recuo, recarga e clarão compartilham o mesmo referencial da arma.
      weapon(c, s, o) {
        const pose = weaponPose(s, o.reduced),
          { x, y, p, reload, recoil } = pose;
        const e = s.chapter === 'epilogue',
          i = s.weapon + 3 * e,
          a = Math.max(-0.22, Math.min(0.96, pose.angle * 0.68 + 0.42 - reload * 0.42));
        c.save();
        c.translate(x, y + 42);
        c.rotate(a);
        const mx = -94,
          my = -219;
        pose.mx = x + mx * Math.cos(a) - my * Math.sin(a);
        pose.my = y + 42 + mx * Math.sin(a) + my * Math.cos(a);
        this.tile(c, 'guns', i, 0, 0, 250, 250, 0.5, 1);
        if (s.reload && p > 0.05 && p < 0.96) {
          let open = Math.min(1, p * 5, (1 - p) * 5),
            shift = Math.max(0, 0.65 - p) * 242;
          const light = ['#9be2ff', '#68ffdd', '#d299ff'][s.weapon];
          c.translate(34, -165);
          c.fillStyle = '#241739';
          c.fillRect(-31, -24, 62, 48);
          c.strokeStyle = '#efb95c';
          c.lineWidth = 5;
          c.strokeRect(-32, -25, 64, 50);
          c.save();
          c.translate(0, -25);
          c.scale(1, 1 - 1.85 * open);
          c.fillStyle = '#963749';
          c.fillRect(-31, 0, 62, 48);
          c.strokeRect(-31, 0, 62, 48);
          c.restore();
          if (p > 0.14 && p < 0.8) {
            const distance = p < 0.52 ? (0.52 - p) * 420 : Math.max(0, p - 0.62) * 850;
            c.translate(distance, distance * 0.32);
            c.rotate(-a * 0.7);
            this.tile(c, 'hand', i, 0, 0, 182, 182, 0.25, 0.26);
          }
        }
        if (recoil > 0)
          burst(c, mx, my, 16 + recoil * 16, ['#cdfaff', '#8affa7', '#feaaff'][s.weapon]);
        c.restore();
        drawWeaponEffects(c, s, o, pose);
      }
      draw(c, s, o = {}) {
        c.save();
        c.imageSmoothingEnabled = false;
        if (!o.skipBackground) this.background(c, s, 'game');
        if (o.story) {
          this.story(c, s, o);
          c.restore();
          return;
        }
        const t = o.reduced ? 0 : o.time,
          menu = o.scene === 'menu';
        if (menu || (s.phase === 'ready' && o.scene && o.scene !== 'settings')) {
          if (document.body.classList.contains('portrait-ui')) {
            c.save();
            c.translate(0, 100);
            this.team(
              c,
              { ...s, santa: { ...s.santa, x: 240 + (s.santa.x - 560) * 1.4 } },
              o,
              true,
            );
            c.restore();
          } else this.team(c, s, o, true);
          const mobile = document.body.classList.contains('portrait-ui');
          this.tile(
            c,
            o.reduced ? 'brum-lookout' : 'brum-idle',
            Math.floor(t * 7) % 8,
            mobile ? 938 : 1060,
            mobile ? 790 : 530,
            mobile ? 327 : 254,
            mobile ? 436 : 339,
            0.5,
            480 / 512,
          );
          this.snow(c, t, 42);
          c.restore();
          return;
        }
        if (s.feedback?.label?.includes('BLOQUEOU')) ring(c, s.player.x, 608, 82, '#91ffde', 1, 6);
        if (s.flash) {
          c.strokeStyle = '#f5445b';
          c.lineWidth = 16;
          c.strokeRect(0, 0, 1280, 720);
        }
        const low = o.effects === 'low' || s.defeats >= 17;
        this.snow(c, t, low ? 15 : 44);
        const g = this.ghost,
          age = g ? s.tick - g.start : 999;
        if (age >= 0 && age < 24 && !o.reduced) {
          c.save();
          c.globalAlpha = 0.63 * (1 - age / 24);
          c.translate(g.x, g.y - age * 3);
          c.scale(g.dir, 1);
          if (s.chapter === 'epilogue') {
            this.tile(c, 'monster', 7, 0, 0, 84, 112);
            burst(c, 0, 0, age * 3, '#daafff');
          } else
            this.tile(c, 'noel-defeated', Math.floor(age / 3), -12, 38, 186, 186, 0.5, 230 / 256);
          c.restore();
        }
        this.team(c, s, o, false);
        drawBossHealth(c, s);
        for (const gift of s.gifts) drawDeliveryGuide(c, gift, giftPosition(gift));
        for (const b of s.orbs) {
          let { x, y } = orbPosition(b);
          ring(c, x, y, 33, '#0b0929', 1, 6);
          this.tile(c, 'items', 8 + keys.indexOf(b.type), x, y, 59, 59);
          ring(c, x, y, 33, BUFFS[b.type].color, 1 - b.age / b.duration);
        }
        for (let gift of s.gifts) {
          let p = giftPosition(gift);
          this.tile(c, 'items', gift.color, p.x, p.y, 61, 61);
        }
        drawPowerTargets(c, s);
        for (let f of this.fx) {
          let d = s.tick - f.start;
          if (d >= 0 && d < 17) burst(c, f.x, f.y, 10 + 2 * d, f.color, low ? 5 : 10);
        }
        c.save();
        c.beginPath();
        c.rect(0, 0, 1280, 720);
        c.clip();
        this.weapon(c, s, o);
        c.restore();
        drawCombat(c, s, o, (a) =>
          this.tile(c, 'items', s.chapter === 'epilogue' ? 5 : 4, a.x, a.y, a.size, a.size),
        );
        if (o.aim) {
          let { x, y } = s.aim;
          ring(c, x, y, 14, '#14112c', 1, 5);
          ring(c, x, y, 14, '#fff8db', 1, 2);
          c.fillStyle = '#fff9db';
          c.fillRect(x - 2, y - 2, 4, 4);
          for (let d of [-1, 1]) {
            c.fillRect(x + d * 19 - 4, y - 1, 9, 3);
            c.fillRect(x - 1, y + d * 19 - 4, 3, 9);
          }
        }
        c.restore();
      }
    }
    return { HDRenderer };
  })();

  // src/views/ui.js
  modules["src/views/ui.js"] = (() => {
    const {
      ACTS,
      difficulty,
      WEAPONS,
      TUTORIAL,
      BUFFS,
      DELIVERY_LIMIT,
      MAX_HEARTS,
      powerTier,
    } = modules["data/game.js"];
    const { danger, safeDirection, attacks } = modules["src/models/game.js"];
    // O HUD guarda os valores anteriores para evitar escritas desnecessárias no DOM.
    class UI {
      constructor() {
        this.overlay = document.querySelector('#overlay');
        this.hud = document.querySelector('#hud');
        this.touch = document.querySelector('#touch');
        this.el = Object.fromEntries(
          [
            'hearts',
            'bossname',
            'boss-health',
            'noel',
            'act',
            'deliveries',
            'boxes',
            'ammo',
            'weapon',
            'reloadbar',
            'status',
            'buffs',
          ].map((id) => [id, document.getElementById(id)]),
        );
        this.prev = {};
      }
      setTouchLayout(touch) {
        this.mobile = touch;
        if (touch) {
          this.el.hearts.after(this.el.ammo.closest('.ammo'));
          this.touch.querySelector('.directions').after(this.el.status);
        }
      }
      show(html, kind = '') {
        this.overlay.className = 'overlay ' + kind;
        this.overlay.innerHTML = html;
        this.overlay.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
      }
      hide() {
        this.overlay.innerHTML = '';
        this.overlay.className = 'overlay';
        document.activeElement?.blur();
      }
      set(k, v) {
        if (this.prev[k] === v) return;
        this.prev[k] = v;
        this.el[k].textContent = v;
      }
      update(s) {
        this.set('bossname', s.chapter === 'epilogue' ? 'IMPOSTOR' : 'NOEL');
        this.set(
          'hearts',
          '♥'.repeat(Math.max(0, s.hearts)) +
            '♡'.repeat(Math.max(0, MAX_HEARTS - Math.max(0, s.hearts))),
        );
        if (this.mobile) {
          const hp = s.santa.hp;
          const armor = Math.round(100 * difficulty(s.defeats).armor);
          this.set(
            'boss-health',
            Math.ceil(hp * 10) / 10 +
              '/' +
              s.santa.max +
              ' HP' +
              (armor ? ' · ' + armor + '% ARM' : ''),
          );
        }
        this.set('noel', String(s.defeats).padStart(2, '0') + '/25');
        this.set(
          'act',
          s.phase === 'tutorial'
            ? 'TREINAMENTO'
            : `ATO ${s.act + 1} • NÍVEL ${Math.min(25, s.defeats + 1)}/25`,
        );
        this.set('deliveries', s.deliveries + '/' + DELIVERY_LIMIT);
        if (this.prev.boxes !== s.deliveries) {
          this.prev.boxes = s.deliveries;
          this.el.boxes.style.setProperty(
            '--progress',
            `${(100 * s.deliveries) / DELIVERY_LIMIT}%`,
          );
          this.el.boxes.setAttribute('aria-label', `${s.deliveries} de ${DELIVERY_LIMIT} entregas`);
        }
        let w = WEAPONS[s.weapon];
        this.set('ammo', s.buffs.ammo ? '∞ / ' + w.capacity : `${s.ammo}/${w.capacity}`);
        this.set(
          'weapon',
          this.mobile
            ? s.reload
              ? 'Recarga'
              : w.name
            : w.name + (s.reload ? ' • recarregando' : ' • R'),
        );
        let progress = s.reload
          ? Math.round(100 * (1 - s.reload / Math.ceil(w.reload * 60))) + '%'
          : '0%';
        if (this.prev.progress !== progress) {
          this.prev.progress = progress;
          this.el.reloadbar.style.width = progress;
        }
        let rs = attacks(s),
          locked = rs.filter((r) => r.targetX != null),
          unsafe = locked.some((r) => danger(s, r));
        let status =
          s.phase === 'respawn'
            ? 'BRUM CAIU! • Novo lançador…'
            : locked.length
              ? (s.buffs.shield
                  ? 'ESCUDO ATIVO'
                  : unsafe
                    ? safeDirection(s) < 0
                      ? '← A: SAIA DAS FAIXAS'
                      : 'D: SAIA DAS FAIXAS →'
                    : 'FORA DO IMPACTO') + ` • ${rs.length} pacote(s)`
              : rs.length
                ? s.chapter === 'epilogue'
                  ? 'IMPOSTOR ESTÁ MIRANDO…'
                  : 'NOEL ESTÁ MIRANDO…'
                : s.feedback
                  ? s.feedback.label ||
                    (s.feedback.kind === 'evade' ? 'ESQUIVA CONFIRMADA!' : 'ATINGIDO!')
                  : s.phase === 'tutorial'
                    ? TUTORIAL[s.tutorial]
                    : s.stall
                      ? `TRENÓ PARADO • ${Math.ceil(s.stall / 60)}s`
                      : s.buffs.chimney && s.deliveries
                        ? 'ATIRE NA CHAMINÉ MARCADA!'
                        : s.buffs.reins
                          ? s.brakeLock
                            ? `FREIO DISPONÍVEL EM ${Math.ceil(s.brakeLock / 60)}s`
                            : 'ATIRE NA RENA MARCADA!'
                          : s.orbs.length
                            ? 'ATIRE NAS BOLAS DE NEVE!'
                            : s.ammo === 0
                              ? 'SEM CARGA • R PARA RECARREGAR'
                              : '';
        let buffs = Object.entries(s.buffs)
          .map(
            ([k, v]) =>
              `<span style="--buff:${BUFFS[k].color}"><i style="background-position:${(((8 + Object.keys(BUFFS).indexOf(k)) % 4) * 100) / 3}% ${(Math.floor((8 + Object.keys(BUFFS).indexOf(k)) / 4) * 100) / 3}%">${BUFFS[k].icon}</i> <em>${k === 'damage' ? `Impacto ×${s.powerValues.damage || 2}` : k === 'chimney' ? `Purificar −${s.powerValues.chimney || 1}` : BUFFS[k].name}</em> <b>${Math.ceil(v / 60)}s</b></span>`,
          )
          .join('');
        if (this.prev.buffs !== buffs) {
          this.prev.buffs = buffs;
          this.el.buffs.innerHTML = buffs;
        }
        if (this.mobile) {
          if (s.phase === 'tutorial' && !s.feedback && !rs.length) {
            status =
              [
                'Toque no presente',
                'Acerte Noel • segure MIRA para atirar',
                'Use as setas para sair da faixa',
                'Toque em ↻ para recarregar',
              ][s.tutorial] || status;
          }
          status = status
            .replace('← A: SAIA DAS FAIXAS', '← DESVIE')
            .replace('D: SAIA DAS FAIXAS →', 'DESVIE →')
            .replace('SEM CARGA • R PARA RECARREGAR', 'RECARREGUE ↻');
          this.el.status.classList.toggle('hurt', s.feedback?.kind === 'damage' && !rs.length);
        }
        this.set('status', status);
      }
    }
    const button = (id, label, cls = '') =>
      `<button data-action="${id}" class="${cls}">${label}</button>`;
    const panel = (content) => `<section class="panel">${content}</section>`;
    return { UI, button, panel };
  })();

  // src/controllers/aim-pad.js
  modules["src/controllers/aim-pad.js"] = (() => {
    const { worldPoint } = modules["src/services/display.js"];

    // O polegar trabalha perto da borda direita. O cursor mantém sua posição entre gestos.
    function dragAim(aim, previous, current) {
      const clamp = (value, limit) => Math.min(limit, Math.max(0, value));
      return {
        x: clamp(aim.x + (current.x - previous.x) * 3.4, 1280),
        y: clamp(aim.y + (current.y - previous.y) * 3.2, 720),
      };
    }

    class AimPad {
      constructor(button, canvas, send, state, canStart) {
        this.button = button;
        this.send = send;
        this.gesture = null;
        const update = (event) => {
          const g = this.gesture;
          if (!g || event.pointerId !== g.id) return;
          const next = worldPoint(canvas, event);
          g.aim = dragAim(g.aim, g.last, next);
          g.last = next;
          send({ type: 'aim', ...g.aim });
        };
        button.addEventListener('pointerdown', (event) => {
          event.preventDefault();
          if (!canStart() || this.gesture || event.button !== 0) return;
          this.gesture = {
            id: event.pointerId,
            aim: { ...state().aim },
            last: worldPoint(canvas, event),
            ticks: 0,
            fired: false,
          };
          button.setPointerCapture(event.pointerId);
          button.classList.add('tracking');
        });
        button.addEventListener('pointermove', update);
        button.addEventListener('pointerup', (event) => {
          const g = this.gesture;
          if (!g || g.id !== event.pointerId) return;
          update(event);
          if (!g.fired && canStart()) send({ type: 'fire', ...g.aim });
          this.cancel();
        });
        for (const type of ['pointercancel', 'lostpointercapture']) {
          button.addEventListener(type, (event) => {
            if (this.gesture?.id === event.pointerId) this.cancel();
          });
        }
        button.addEventListener('click', (event) => {
          if (event.detail === 0 && canStart() && !this.gesture)
            send({ type: 'fire', ...state().aim });
        });
      }

      // Os primeiros 15 ticks permitem ajustar a mira sem gastar uma bala.
      // O relógio e os limites de cadência vêm do modelo, sem timers paralelos.
      step(s) {
        const g = this.gesture;
        if (!g || ++g.ticks < 16 || s.cooldown > 1 || s.reload) return;
        this.send({ type: 'fire', ...g.aim });
        g.fired = true;
        this.button.classList.add('firing');
      }

      cancel() {
        const id = this.gesture?.id;
        this.gesture = null;
        this.button.classList.remove('tracking', 'firing');
        if (id !== undefined && this.button.hasPointerCapture(id))
          this.button.releasePointerCapture(id);
      }
    }
    return { dragAim, AimPad };
  })();

  // src/controllers/input.js
  modules["src/controllers/input.js"] = (() => {
    const { AimPad } = modules["src/controllers/aim-pad.js"];
    const { worldPoint } = modules["src/services/display.js"];
    class Input {
      constructor(canvas, send, active, pause, unlock, state) {
        this.canvas = canvas;
        this.send = send;
        this.active = active;
        this.pointers = new Map();
        this.held = new Map();
        this.pad = new AimPad(
          document.querySelector('#aim-pad'),
          canvas,
          send,
          state,
          () => active() && this.pointers.size === 0,
        );
        const coord = (e) => worldPoint(canvas, e);
        // Cada dedo mantém sua própria ação. Soltar a mira não solta a seta.
        const movement = () => {
          if (active()) send({ type: 'move', dir: [...this.held.values()].at(-1) || 0 });
        };
        const press = (id, dir) => {
          if (!this.held.has(id)) {
            this.held.set(id, dir);
            movement();
          }
        };
        const release = (id) => {
          if (this.held.delete(id)) movement();
        };
        canvas.addEventListener('pointerdown', (e) => {
          if (!active() || this.pad.gesture || this.pointers.size || e.button > 0) return;
          e.preventDefault();
          unlock();
          let p = coord(e);
          if (p.y < 0 || p.y > 720) return;
          if (e.pointerType === 'mouse') {
            send({ type: 'fire', ...p });
            return;
          }
          this.pointers.set(e.pointerId, true);
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {}
          send({ type: 'aim', ...p });
        });
        canvas.addEventListener('pointermove', (e) => {
          if (!active() || this.pad.gesture) return;
          let p = this.pointers.get(e.pointerId);
          if (e.pointerType !== 'mouse' && !p) return;
          const at = coord(e);
          if (at.y >= 0 && at.y <= 720) send({ type: 'aim', ...at });
        });
        canvas.addEventListener('pointerup', (e) => {
          let p = this.pointers.get(e.pointerId);
          this.pointers.delete(e.pointerId);
          const at = coord(e);
          if (p && active() && at.y >= 0 && at.y <= 720) send({ type: 'fire', ...at });
        });
        for (let t of ['pointercancel', 'lostpointercapture'])
          canvas.addEventListener(t, (e) => this.pointers.delete(e.pointerId));
        const dir = (k) =>
          ['a', 'arrowleft'].includes(k) ? -1 : ['d', 'arrowright'].includes(k) ? 1 : 0;
        window.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            if (!e.repeat) pause();
            return;
          }
          if (!active() || /INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement?.tagName))
            return;
          let k = e.key.toLowerCase(),
            d = dir(k);
          if (d) {
            e.preventDefault();
            press(k, d);
          } else if (k === 'r' && !e.repeat) {
            e.preventDefault();
            send({ type: 'reload' });
          }
        });
        window.addEventListener('keyup', (e) => {
          const k = e.key.toLowerCase();
          if (dir(k)) {
            release(k);
            if (active()) e.preventDefault();
          }
        });
        for (let b of document.querySelectorAll('[data-dodge],#touchreload')) {
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (!active()) return;
            unlock();
            if (b.dataset.dodge) {
              press('p' + e.pointerId, Number(b.dataset.dodge));
              try {
                b.setPointerCapture(e.pointerId);
              } catch {}
            } else send({ type: 'reload' });
          });
          for (let t of ['pointerup', 'pointercancel', 'lostpointercapture'])
            b.addEventListener(t, (e) => release('p' + e.pointerId));
          b.addEventListener('click', (e) => {
            if (e.detail === 0 && active())
              send(
                b.dataset.dodge
                  ? { type: 'dodge', dir: Number(b.dataset.dodge) }
                  : { type: 'reload' },
              );
          });
        }
      }
      clear() {
        this.pad.cancel();
        for (let id of this.pointers.keys()) {
          try {
            this.canvas.releasePointerCapture(id);
          } catch {}
        }
        this.pointers.clear();
        this.held.clear();
      }
    }
    return { Input };
  })();

  // src/services/loop.js
  modules["src/services/loop.js"] = (() => {
    // Fixed 60 Hz simulation, independent capped rendering. Idle/hidden screens do not animate.
    class Loop {
      constructor(update, draw, active = () => true, fps = () => 30) {
        Object.assign(this, {
          update,
          draw,
          active,
          fps,
          acc: 0,
          last: null,
          lastDraw: null,
          renderAcc: 0,
          running: false,
          pending: 0,
          dirty: true,
          drawCount: 0,
          updateCount: 0,
        });
        this.frame = this.frame.bind(this);
      }
      start() {
        if (this.running) return;
        this.running = true;
        this.invalidate();
      }
      reset() {
        this.acc = 0;
        this.last = null;
        this.lastDraw = null;
        this.renderAcc = 0;
      }
      schedule() {
        if (this.running && !this.pending && !document.hidden)
          this.pending = requestAnimationFrame(this.frame);
      }
      invalidate() {
        this.dirty = true;
        this.schedule();
      }
      frame(now) {
        this.pending = 0;
        if (!this.running || document.hidden) {
          this.reset();
          return;
        }
        const active = this.active(),
          dt = this.last === null ? 0 : Math.min(100, Math.max(0, now - this.last));
        this.last = now;
        if (active) {
          this.acc += dt;
          while (this.acc + 1e-6 >= 1000 / 60 && this.active()) {
            this.update();
            this.updateCount++;
            this.acc -= 1000 / 60;
          }
          this.renderAcc += dt;
        } else this.acc = 0;
        const interval = 1000 / this.fps();
        if (this.dirty || (active && this.renderAcc + 0.25 >= interval)) {
          this.dirty = false;
          this.renderAcc = active ? Math.max(0, this.renderAcc - interval) % interval : 0;
          this.draw(now, this.lastDraw === null ? 0 : Math.min(100, now - this.lastDraw));
          this.drawCount++;
          this.lastDraw = now;
        }
        if (this.active()) this.schedule();
        else this.reset();
      }
    }
    return { Loop };
  })();

  // data/manifest.js
  modules["data/manifest.js"] = (() => {
    const manifest = {
      "flight": ["assets/atlas/flight.png", 640, 540, 2, 3],
      "guns": ["assets/atlas/guns.png", 960, 640, 3, 2],
      "hand": ["assets/atlas/hand.png", 576, 384, 3, 2],
      "items": ["assets/atlas/items.png", 640, 640, 4, 4],
      "monster": ["assets/atlas/monster.png", 768, 512, 4, 2],
      "story": ["assets/atlas/story.png", 1260, 1260, 3, 3],
      "brum": ["assets/images/characters/brum.png", 384, 512, 1, 1],
      "impostor-idle": ["assets/images/characters/impostor-idle.png", 1024, 512, 4, 2],
      "impostor": ["assets/images/characters/impostor.png", 256, 256, 1, 1],
      "noel-aim-throw": ["assets/images/characters/noel-aim-throw.png", 1024, 512, 4, 2],
      "noel-defeated": ["assets/images/characters/noel-defeated.png", 1024, 512, 4, 2],
      "noel-drop": ["assets/images/characters/noel-drop.png", 1024, 512, 4, 2],
      "noel-hit": ["assets/images/characters/noel-hit.png", 768, 512, 3, 2],
      "noel-idle": ["assets/images/characters/noel-idle.png", 1024, 512, 4, 2],
      "true-noel": ["assets/images/characters/true-noel.png", 384, 512, 1, 1],
      "aurora": ["assets/images/environment/aurora.png", 1280, 300, 1, 1],
      "foreground-snow": ["assets/images/environment/foreground-snow.png", 1280, 128, 1, 1],
      "sky-extension": ["assets/images/environment/sky-extension.png", 720, 1280, 1, 1],
      "snow-extension": ["assets/images/environment/snow-extension.png", 720, 512, 1, 1],
      "menu": ["assets/images/lot-01/menu.png", 1280, 720, 1, 1],
      "sky": ["assets/images/lot-02/sky.png", 1280, 720, 1, 1],
      "pines": ["assets/images/lot-03/pines.png", 1280, 720, 1, 1],
      "village": ["assets/images/lot-03/village.png", 1280, 720, 1, 1],
      "green-house": ["assets/images/lot-04/green-house.png", 384, 320, 1, 1],
      "red-house": ["assets/images/lot-04/red-house.png", 384, 320, 1, 1],
      "wood-house": ["assets/images/lot-04/wood-house.png", 384, 320, 1, 1],
      "chimney": ["assets/images/lot-05/chimney.png", 160, 192, 1, 1],
      "angry": ["assets/images/lot-08/angry.png", 256, 256, 1, 1],
      "drop": ["assets/images/lot-08/drop.png", 256, 256, 1, 1],
      "noel": ["assets/images/lot-08/noel.png", 256, 256, 1, 1],
      "stunned": ["assets/images/lot-08/stunned.png", 256, 256, 1, 1],
      "throw": ["assets/images/lot-08/throw.png", 256, 256, 1, 1],
      "brum-idle": ["assets/images/menu/brum-idle.png", 1536, 1024, 4, 2],
      "brum-lookout": ["assets/images/menu/brum-lookout.png", 384, 512, 1, 1],
      "favicon": ["assets/images/menu/favicon.png", 128, 128, 1, 1],
      "logo": ["assets/images/menu/logo.png", 1024, 512, 1, 1]
    };
    return { manifest };
  })();

  // src/services/assets.js
  modules["src/services/assets.js"] = (() => {
    const { manifest } = modules["data/manifest.js"];
    class Assets {
      constructor() {
        this.images = new Map();
        this.manifest = manifest;
      }
      // O menu exige apenas parte das imagens. Os demais arquivos entram no primeiro uso.
      async loadAll(menu = false) {
        const tasks = Object.entries(manifest).filter(
          ([k]) =>
            !menu ||
            [
              'logo',
              'menu',
              'brum-idle',
              'brum-lookout',
              'noel',
              'noel-idle',
              'flight',
              'items',
              'sky-extension',
              'snow-extension',
            ].includes(k),
        );
        const worker = async () => {
          while (tasks.length) {
            const [key, [path, w, h, cols, rows]] = tasks.shift();
            if (this.images.has(key)) continue;
            const image = new Image();
            image.src = path;
            try {
              await image.decode();
              if (image.naturalWidth !== w || image.naturalHeight !== h) throw Error();
            } catch {
              throw Error('Falha na arte HD • ' + path);
            }
            this.images.set(key, { image, w: w / cols, h: h / rows, cols, rows });
          }
        };
        await Promise.all(Array.from({ length: 5 }, worker));
        this.complete = !menu;
        return this.images;
      }
    }
    return { Assets };
  })();

  // src/services/audio.js
  modules["src/services/audio.js"] = (() => {
    class AudioService {
      constructor() {
        this.ctx = null;
        this.volume = 0.55;
      }
      unlock() {
        try {
          this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
          if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        } catch {}
      }
      play(type) {
        if (!this.ctx || this.ctx.state !== 'running' || !this.volume) return;
        let tunes = {
          orb: [790, 0.13, 'sine'],
          buff: [1320, 0.24, 'triangle'],
          shot: [660, 0.09, 'triangle'],
          hit: [250, 0.15, 'square'],
          confetti: [880, 0.17, 'sine'],
          drop: [420, 0.08, 'sine'],
          warning: [1000, 0.18, 'square'],
          dodge: [190, 0.12, 'triangle'],
          evade: [1050, 0.15, 'sine'],
          damage: [100, 0.25, 'sawtooth'],
          reload: [310, 0.18, 'triangle'],
          loaded: [710, 0.12, 'sine'],
          delivery: [120, 0.28, 'triangle'],
          defeated: [880, 0.22, 'triangle'],
          knockout: [90, 0.35, 'triangle'],
          revive: [520, 0.3, 'sine'],
          victory: [1047, 0.65, 'triangle'],
          defeat: [110, 0.5, 'sine'],
        };
        let t = tunes[type];
        if (!t) return;
        let a = this.ctx,
          o = a.createOscillator(),
          g = a.createGain(),
          now = a.currentTime;
        o.type = t[2];
        o.frequency.setValueAtTime(t[0], now);
        o.frequency.exponentialRampToValueAtTime(
          t[0] * (type === 'shot' ? 0.55 : 1.25),
          now + t[1],
        );
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.105 * this.volume + 0.0001, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + t[1]);
        o.connect(g);
        g.connect(a.destination);
        o.start();
        o.stop(now + t[1] + 0.01);
        o.onended = () => {
          o.disconnect();
          g.disconnect();
        };
      }
    }
    return { AudioService };
  })();

  // src/services/persistence.js
  modules["src/services/persistence.js"] = (() => {
    const KEY = 'christmas-havoc-v1';
    const defaults = {
      music: 0.42,
      volume: 0.55,
      reduced: false,
      effects: 'low',
      performance: 'eco',
      visual: 'hd',
      record: 0,
      epilogueRecord: 0,
      prologueWon: false,
      epilogueWon: false,
      portrait: true,
    };
    function load() {
      try {
        const p = JSON.parse(localStorage.getItem(KEY) || '{}');
        return {
          ...defaults,
          ...p,
          music: Number.isFinite(p.music) ? Math.max(0, Math.min(1, p.music)) : defaults.music,
          volume: Number.isFinite(p.volume) ? Math.max(0, Math.min(1, p.volume)) : defaults.volume,
          visual: p.visual === 'pure' ? 'pure' : 'hd',
          performance: ['eco', 'balanced', 'high'].includes(p.performance) ? p.performance : 'eco',
          effects: !p.performance ? 'low' : p.effects === 'normal' ? 'normal' : 'low',
          record: Math.max(0, Math.min(25, Number(p.record) || 0)),
          epilogueRecord: Math.max(0, Math.min(25, Number(p.epilogueRecord) || 0)),
          prologueWon:
            p.prologueWon === true || (p.prologueWon === undefined && Number(p.record) >= 25),
          epilogueWon: p.epilogueWon === true,
        };
      } catch {
        return { ...defaults };
      }
    }
    function save(p) {
      try {
        localStorage.setItem(KEY, JSON.stringify(p));
        return true;
      } catch {
        return false;
      }
    }
    return { load, save };
  })();

  // src/main.js
  modules["src/main.js"] = (() => {
    const { Music } = modules["src/services/music.js"];
    const { fitLandscape, requestLandscape } = modules["src/services/display.js"];
    const { Game } = modules["src/models/game.js"];
    const { ProceduralRenderer } = modules["src/views/procedural.js"];
    const { HDRenderer } = modules["src/views/hd.js"];
    const { UI, button, panel } = modules["src/views/ui.js"];
    const { Input } = modules["src/controllers/input.js"];
    const { Loop } = modules["src/services/loop.js"];
    const { Assets } = modules["src/services/assets.js"];
    const { AudioService } = modules["src/services/audio.js"];
    const { load, save } = modules["src/services/persistence.js"];
    const { STORY, EPILOGUE, PERFORMANCE, DELIVERY_LIMIT } = modules["data/game.js"];
    const canvas = document.querySelector('#world'),
      stage = document.querySelector('#stage'),
      ctx = canvas.getContext('2d', { alpha: true }),
      backdrop = document.querySelector('#backdrop'),
      backCtx = backdrop.getContext('2d', { alpha: false }),
      app = document.querySelector('#app');
    const game = new Game(Math.floor(Math.random() * 4294967296)),
      pure = new ProceduralRenderer(),
      ui = new UI(),
      assets = new Assets(),
      audio = new AudioService();
    let chapter = 'prologue',
      startingWeapon = 0,
      viewport = { y: 0, h: 720 },
      prefs = load(),
      renderer = pure,
      screen = 'menu',
      returnScreen = 'menu',
      intro = 0,
      storyArt = '',
      isTouch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0,
      portrait = false,
      loading = false,
      menuClock = 0,
      hd = null,
      settingsError = '',
      epoch = 0,
      preferred = prefs.visual,
      backgroundKey = '';
    canvas.touchLayout = isTouch;
    ui.setTouchLayout(isTouch);
    const music = new Music(audio, prefs.music);
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) prefs.reduced = true;
    audio.volume = prefs.volume;
    document.body.classList.toggle('reduce', prefs.reduced);
    const active = () => screen === 'game' && ['play', 'tutorial'].includes(game.state.phase);
    const menuAnimated = () => screen === 'menu' && !prefs.reduced;
    const input = new Input(
      canvas,
      (c) => game.command(c),
      active,
      togglePause,
      () => audio.unlock(),
      () => game.state,
    );
    // A troca de tela limpa entradas antigas sem avançar o relógio da partida.
    function setScreen(name) {
      epoch++;
      screen = name;
      document.body.dataset.scene = name;
      document.body.classList.toggle('hd', renderer !== pure);
      game.clear();
      input.clear();
      storyArt = '';
      ui.hud.hidden = !(
        name === 'game' ||
        (['pause', 'settings', 'confirm'].includes(name) && game.state.phase !== 'ready')
      );
      layout();
      music.select(chapter, ['pause', 'settings', 'confirm'].includes(name));
      loop.invalidate();
    }

    // O mesmo retângulo controla a projeção do desenho e a transformação inversa do toque.
    function layout() {
      canvas.rotated = fitLandscape(app, isTouch);
      document.body.classList.toggle('eco', prefs.performance === 'eco');
      let aw = Math.max(1, app.clientWidth),
        ah = Math.max(1, app.clientHeight);
      portrait = ah > aw;
      let controls = screen === 'game' && isTouch;
      stage.style.width = aw + 'px';
      stage.style.height = ah + 'px';
      let dpr = Math.min(2, window.devicePixelRatio || 1),
        profile = PERFORMANCE[prefs.performance],
        ratio = Math.min(dpr, profile.width / aw, Math.sqrt(profile.pixels / (aw * ah))),
        bw = Math.max(1, Math.round(aw * ratio)),
        bh = Math.max(1, Math.round(ah * ratio));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        backdrop.width = bw;
        backdrop.height = bh;
        backgroundKey = '';
      }
      let vh = portrait ? Math.min(ah, aw * 0.88) : ah;
      viewport = { y: (ah - vh) / 2, h: vh };
      canvas.playViewport = viewport;
      pure.setResolution(bw, Math.round((vh * bh) / ah));
      ui.touch.hidden = !controls;
      ui.touch.classList.add('overlay-controls');
      document.body.classList.toggle('portrait-ui', portrait);
    }

    function menu() {
      chapter = 'prologue';
      game.reset(undefined, chapter);
      renderer.reset();
      setScreen('menu');
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">Vigu Studio • Arcade de Natal</p>
            <h1 class="logo">
              ${renderer === pure ? 'CHRISTMAS<em>HAVOC</em>' : '<img src="assets/images/menu/logo.png" alt="Christmas Havoc">'}
            </h1>
            <p class="subtitle">
              The Cursed Christmas • Uma noite. 25 retornos. Vinte e cinco entregas.
            </p>
            <div class="actions">
              ${button('play', '▶ Jogar', 'primary')}${button('help', 'Como jogar')}${button('settings', 'Configurações')}${button('credits', 'Créditos')}
            </div>
            <div class="foot">
              ${settingsError ? 'HD indisponível • ' : ''}v0.8.2 •
              ${renderer === pure ? 'Código puro' : 'Pixel Art HD'} · Recorde:
              ${prefs.record}/25${prefs.prologueWon ? ' · Epílogo desbloqueado' : ''}
            </div>`,
        ),
        'menu',
      );
    }
    function chooseChapter() {
      setScreen('chapters');
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">Christmas Havoc • Campanha</p>
            <h2>Escolha sua história</h2>
            <div class="chapter-choice">
              <div>
                <h3>Prólogo — The Cursed Christmas</h3>
                <p>Reviva a noite em que Brum enfrenta Noel.</p>
                ${button('prologue', 'Jogar prólogo', 'primary')}
              </div>
              <div>
                <h3>Epílogo — O verdadeiro Natal</h3>
                <p>A máscara cai. Descubra a verdade e salve a vila.</p>
                ${button('epilogue', prefs.epilogueWon ? 'Jogar novamente' : 'Jogar epílogo', 'primary')}
              </div>
            </div>
            ${button('menu', 'Voltar', 'ghost')}`,
        ),
      );
    }
    function selectChapter(requestedChapter) {
      chapter = requestedChapter === 'epilogue' && prefs.prologueWon ? 'epilogue' : 'prologue';
      game.reset(undefined, chapter);
      intro = 0;
      introScreen();
    }
    function introScreen() {
      setScreen('intro');
      let story = chapter === 'epilogue' ? EPILOGUE : STORY,
        [title, body, art] = story.intro[intro];
      storyArt = art;
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">
              ${chapter === 'epilogue' ? 'Epílogo' : 'Prólogo'} • ${intro + 1}/3
            </p>
            <h2>${title}</h2>
            <p>${body}</p>
            <label class="setting"
              >Lançador
              <select id="startingWeapon">
                <option value="0" ${startingWeapon === 0 ? 'selected' : ''}>Neve</option>
                <option value="1" ${startingWeapon === 1 ? 'selected' : ''}>Hortelã</option>
                <option value="2" ${startingWeapon === 2 ? 'selected' : ''}>Aurora</option>
              </select></label
            >
            <div class="actions horizontal">
              ${button('introNext', intro === 2 ? (chapter === 'epilogue' ? 'Salvar o Natal' : 'Treinamento') : 'Continuar', 'primary')}${button('skipIntro', 'Pular', 'ghost')}
            </div>`,
        ),
      );
      document.getElementById('startingWeapon').onchange = (e) => {
        startingWeapon = Number(e.target.value);
      };
    }
    // A seleção do lançador persiste durante o treinamento e o reinício.
    function begin() {
      game.reset(Math.floor(Math.random() * 4294967296), chapter);
      game.state.weapon = startingWeapon;
      if (chapter === 'epilogue') game.start();
      else game.startTutorial();
      renderer.reset();
      playScreen();
    }
    function playScreen() {
      setScreen('game');
      ui.hide();
    }
    function pause() {
      if (!active()) return;
      setScreen('pause');
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">Tempo congelado</p>
            <h2>Pausa</h2>
            <div class="actions">
              ${button('resume', 'Continuar', 'primary')}${button('settings', 'Configurações')}${button('restart', 'Reiniciar')}${button('menuConfirm', 'Menu inicial', 'ghost')}
            </div>`,
        ),
      );
    }
    function togglePause() {
      if (active()) pause();
      else if (screen === 'pause') playScreen();
      else if (screen === 'settings' || screen === 'help' || screen === 'credits') back();
      else if (screen === 'confirm') pauseFromConfirm();
    }
    function pauseFromConfirm() {
      screen = 'game';
      pause();
    }
    function confirmScreen(menuTarget) {
      setScreen('confirm');
      ui.show(
        panel(
          /* HTML */ `<h2>${menuTarget ? 'Voltar ao menu?' : 'Reiniciar tentativa?'}</h2>
            <p>
              O progresso da tentativa será perdido. O recorde e as configurações serão mantidos.
            </p>
            <div class="actions horizontal">
              ${button(menuTarget ? 'menu' : 'restartYes', 'Confirmar', 'primary')}${button('cancel', 'Cancelar', 'ghost')}
            </div>`,
        ),
      );
    }
    function interlude() {
      setScreen('interlude');
      let [title, body, art] = (chapter === 'epilogue' ? EPILOGUE : STORY).acts[game.state.story];
      storyArt = art;
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">${game.state.defeats}/25 • Intervalo entre atos</p>
            <h2>${title}</h2>
            <p>${body}</p>
            <div class="actions horizontal">
              ${button('nextAct', 'Continuar', 'primary')}${button('nextAct', 'Pular', 'ghost')}
            </div>`,
        ),
      );
    }
    function terminal() {
      let s = game.state,
        win = s.phase === 'victory',
        epi = chapter === 'epilogue';
      if (win) {
        if (epi) prefs.epilogueWon = true;
        else prefs.prologueWon = true;
        save(prefs);
      }
      setScreen(s.phase);
      const [title, body] = (epi ? EPILOGUE : STORY)[s.phase];
      storyArt = win ? (epi ? 'saved' : 'victory') : 'defeat';
      let reason =
        s.lossReason === 'hearts' ? 'Você perdeu as 10 vidas.' : 'Os 25 presentes foram entregues.';
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">
              ${win ? (epi ? 'Vitória • Feliz Natal!' : 'Vitória • Epílogo desbloqueado') : 'GAME OVER • ' + (epi ? 'Epílogo' : 'Prólogo')}
            </p>
            <h2>${win ? title : 'Fim da tentativa'}</h2>
            <p>
              ${win ? body : reason + ' ' + body + ' O progresso da tentativa será reiniciado.'}
            </p>
            <div class="stats">
              <div><b>${s.defeats}/25</b>${epi ? 'Impostor' : 'Noel'}</div>
              <div><b>${s.deliveries}/${DELIVERY_LIMIT}</b>Entregas</div>
              <div><b>${s.hearts}/10</b>Vidas restantes</div>
              <div><b>${s.intercepts}</b>Interceptações</div>
              <div><b>${s.evades}</b>Esquivas</div>
              <div><b>${s.buffCount}</b>Buffs coletados</div>
              <div><b>${s.broken}</b>Pacotes hostis destruídos</div>
              <div><b>${s.cleansed}</b>Entregas purificadas</div>
              <div><b>${s.stops}</b>Trenó parado</div>
              <div><b>${s.shots ? Math.round((s.hits / s.shots) * 100) : 0}%</b>Precisão</div>
              <div><b>${epi ? prefs.epilogueRecord : prefs.record}/25</b>Recorde</div>
            </div>
            <div class="actions horizontal">
              ${win && !epi ? button('epilogue', 'Conhecer o epílogo', 'primary') : button('restartYes', 'Recomeçar', 'primary')}${win && !epi ? button('restartYes', 'Rejogar prólogo', 'ghost') : ''}${button('menu', 'Menu', 'ghost')}
            </div>`,
        ),
      );
    }
    function help() {
      returnScreen = screen;
      setScreen('help');
      ui.show(
        panel(
          /* HTML */ `<h2>Como jogar</h2>
            <p>
              Impeça vinte e cinco entregas e derrote Noel 25 vezes. Intercepte caixas comuns e
              acerte Noel, que ganha vida, resistência e velocidade a cada retorno. Ele continua
              entregando mesmo sob fogo. Desvie das faixas vermelhas; as rajadas ficam maiores.
              Atire nas bolas de neve para ativar impacto, munição infinita, gelo corrosivo,
              quebra-pacotes ou escudo. Cada dano gera drops, e os poderes ganham força e duração
              conforme os retornos. A partir do 3º retorno, Purificar chaminé permite disparar na
              marca dourada para remover entregas já realizadas (1, 2 a partir do nível 10, 4 a
              partir do 18). A partir do 6º, Freio mágico permite atirar na rena marcada: o trenó
              para e novas entregas são suspensas, mas os presentes já no ar e os ataques hostis
              continuam. Após a parada, aguarde 6 segundos para frear novamente. Buffs diferentes
              acumulam; repetir renova a duração. Você perde a tentativa ao perder as dez vidas ou
              permitir 25 entregas. Recomece do primeiro ato. O epílogo é desbloqueado após a
              vitória no prólogo.
            </p>
            <p>
              <b>PC:</b> mouse para mirar e clicar, A/D ou ←/→ para mover lateralmente (segure para
              continuar), R para recarregar, Esc para pausar.<br /><b>Celular:</b> toque no alvo
              para atirar. Para alcançar o lado esquerdo com o polegar direito, deslize sobre MIRA.
              Solte para um tiro ou mantenha pressionado para repetir. Segure uma seta com o outro
              dedo para desviar. Use ↻ para recarregar.
            </p>
            ${button('back', 'Voltar', 'primary')}`,
        ),
      );
    }
    function credits() {
      returnScreen = screen;
      setScreen('credits');
      ui.show(
        panel(
          /* HTML */ `<p class="eyebrow">Vigu Studio</p>
            <h2>Créditos</h2>
            <p>
              Christmas Havoc — The Cursed Christmas<br />Conceito e direção: Vigu Studio.<br />Implementação
              web original: HTML5, CSS3, JavaScript, Canvas 2D e Web Audio.
            </p>
            <p>
              Referências técnicas: Grand Theft Alliance e Jumping Game. Arte original em dois modos
              gráficos • Edição de Natal v0.8.2.
            </p>
            ${button('back', 'Voltar', 'primary')}`,
        ),
      );
    }

    // As duas prévias usam uma cópia do mesmo instante da partida.
    function settings(from = screen) {
      returnScreen = from === 'settings' ? returnScreen : from;
      setScreen('settings');
      let hdReady = !!hd;
      ui.show(
        panel(
          /* HTML */ `<h2>Configurações</h2>
            <p class="eyebrow">Visual • mesma cena, mesmas regras</p>
            <p>A escolha vale para os dois capítulos.</p>
            <div class="previews">
              <button class="preview" data-action="pure" aria-pressed="${prefs.visual === 'pure'}">
                <canvas id="previewPure" width="320" height="180"></canvas><b>Código puro</b
                ><small>Formas e gradientes</small></button
              ><button
                class="preview"
                data-action="hd"
                aria-pressed="${prefs.visual === 'hd'}"
                ${loading ? 'disabled' : ''}
              >
                <canvas id="previewHD" width="320" height="180"></canvas
                >${hdReady ? '' : '<span class="pending">HD indisponível</span>'}<b>Pixel Art HD</b
                ><small>${hdReady ? 'Sprites nítidos' : 'Tentar novamente'}</small>
              </button>
            </div>
            <div id="settingsMsg" role="status">
              ${loading ? 'Validando assets…' : settingsError || (!hdReady ? 'Falha ao carregar imagens.' : '')}
            </div>
            <label class="setting"
              >Música
              <input
                type="range"
                id="music"
                min="0"
                max="100"
                value="${Math.round(prefs.music * 100)}" /></label
            ><label class="setting"
              >Efeitos sonoros
              <input
                type="range"
                id="volume"
                min="0"
                max="100"
                value="${Math.round(prefs.volume * 100)}" /></label
            ><label class="setting"
              >Movimento reduzido
              <input type="checkbox" id="reduced" ${prefs.reduced ? 'checked' : ''} /></label
            ><label class="setting"
              >Desempenho
              <select id="performance">
                <option value="eco" ${prefs.performance === 'eco' ? 'selected' : ''}>
                  Econômico nítido • 30 FPS
                </option>
                <option value="balanced" ${prefs.performance === 'balanced' ? 'selected' : ''}>
                  Equilibrado • 45 FPS
                </option>
                <option value="high" ${prefs.performance === 'high' ? 'selected' : ''}>
                  Fluido • 60 FPS
                </option>
              </select></label
            ><label class="setting"
              >Efeitos
              <select id="effects">
                <option value="normal" ${prefs.effects === 'normal' ? 'selected' : ''}>
                  Normal
                </option>
                <option value="low" ${prefs.effects === 'low' ? 'selected' : ''}>Leve</option>
              </select></label
            >${button('back', 'Voltar', 'primary')}`,
        ),
      );
      let snapshot = game.snapshot();
      for (let [id, r] of [
        ['previewPure', pure],
        ['previewHD', hd || pure],
      ]) {
        let c = document.getElementById(id).getContext('2d');
        c.scale(0.25, 0.25);
        r.draw(c, snapshot, { reduced: true, effects: 'low', time: 0 });
      }
      document.getElementById('music').oninput = (e) => {
        prefs.music = Number(e.target.value) / 100;
        music.setVolume(prefs.music);
        save(prefs);
      };
      document.getElementById('volume').oninput = (e) => {
        prefs.volume = Number(e.target.value) / 100;
        audio.volume = prefs.volume;
        save(prefs);
      };
      document.getElementById('reduced').onchange = (e) => {
        prefs.reduced = e.target.checked;
        document.body.classList.toggle('reduce', prefs.reduced);
        save(prefs);
        loop.invalidate();
      };
      document.getElementById('performance').onchange = (e) => {
        prefs.performance = e.target.value;
        save(prefs);
        layout();
        loop.invalidate();
      };
      document.getElementById('effects').onchange = (e) => {
        prefs.effects = e.target.value;
        save(prefs);
        loop.invalidate();
      };
    }
    function back() {
      if (returnScreen === 'pause') {
        screen = 'game';
        pause();
      } else menu();
    }
    async function selectHD() {
      if (loading) return;
      if (hd) {
        renderer = hd;
        prefs.visual = 'hd';
        save(prefs);
        settingsError = '';
        settings();
        return;
      }
      loading = true;
      settings();
      let token = epoch;
      try {
        let map = await assets.loadAll();
        hd = new HDRenderer(map);
        if (screen === 'settings' && token === epoch) {
          renderer = hd;
          prefs.visual = 'hd';
          save(prefs);
          settingsError = '';
        }
      } catch (e) {
        settingsError = e.message;
      } finally {
        loading = false;
        if (screen === 'settings') settings();
      }
    }
    function resize() {
      input.clear();
      game.clear();
      layout();
      loop.invalidate();
    }
    for (let e of ['resize', 'orientationchange', 'fullscreenchange'])
      window.addEventListener(e, resize);
    document.addEventListener('fullscreenchange', resize);
    window.visualViewport?.addEventListener('resize', resize);
    window.addEventListener('blur', () => {
      if (active()) pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && active()) pause();
      loop.reset();
      loop.invalidate();
    });
    document.getElementById('pause').onclick = pause;
    ui.overlay.addEventListener('click', async (e) => {
      let a = e.target.closest('[data-action]')?.dataset.action;
      if (!a) return;
      if (a === 'play' && isTouch && canvas.rotated) requestLandscape();
      if ((a === 'settings' || (a === 'play' && renderer !== pure)) && !assets.complete) {
        if (loading) return;
        loading = true;
        const trigger = e.target.closest('button');
        trigger.setAttribute('aria-busy', 'true');
        try {
          const map = await assets.loadAll();
          hd ??= new HDRenderer(map);
        } catch (err) {
          settingsError = err.message;
          renderer = pure;
          prefs.visual = 'pure';
          hd = null;
          if (a !== 'settings') {
            menu();
            return;
          }
        } finally {
          loading = false;
          trigger.removeAttribute('aria-busy');
        }
      }
      switch (a) {
        case 'play':
          if (prefs.prologueWon) chooseChapter();
          else selectChapter('prologue');
          break;
        case 'prologue':
          selectChapter('prologue');
          break;
        case 'epilogue':
          selectChapter('epilogue');
          break;
        case 'introNext':
          if (++intro >= 3) begin();
          else introScreen();
          break;
        case 'skipIntro':
          begin();
          break;
        case 'resume':
          playScreen();
          break;
        case 'settings':
          settings();
          break;
        case 'help':
          help();
          break;
        case 'credits':
          credits();
          break;
        case 'back':
          back();
          break;
        case 'restart':
          confirmScreen(false);
          break;
        case 'menuConfirm':
          confirmScreen(true);
          break;
        case 'cancel':
          pauseFromConfirm();
          break;
        case 'restartYes':
          game.reset(Math.floor(Math.random() * 4294967296), chapter);
          game.state.weapon = startingWeapon;
          game.start();
          renderer.reset();
          playScreen();
          break;
        case 'menu':
          menu();
          break;
        case 'nextAct':
          game.nextAct();
          playScreen();
          break;
        case 'pure':
          renderer = pure;
          prefs.visual = 'pure';
          settingsError = '';
          save(prefs);
          settings();
          break;
        case 'hd':
          selectHD();
          break;
      }
    });
    // O modelo roda a 60 Hz. A segunda função só desenha e pode usar outro FPS.
    const loop = new Loop(
      () => {
        if (!active()) return;
        input.pad.step(game.state);
        game.step();
        let s = game.state;
        for (let e of game.drain()) {
          audio.play(e.type);
          renderer.event(e, prefs.effects === 'low', s);
        }
        let key = chapter === 'epilogue' ? 'epilogueRecord' : 'record';
        if (s.defeats > prefs[key]) {
          prefs[key] = s.defeats;
          save(prefs);
        }
        if (s.phase === 'interlude') interlude();
        else if (s.phase === 'victory' || s.phase === 'defeat') terminal();
      },
      (now, dt) => {
        let s = active() ? game.state : game.snapshot();
        if (screen === 'intro') {
          s.santa.x = 800;
          s.santa.y = 180;
        }
        if (screen === 'defeat') {
          s.santa.x = 870;
          s.santa.y = 145;
        }
        if (screen === 'menu') {
          menuClock = prefs.reduced ? 0 : now / 1000;
          let q = (menuClock * 0.105 + 0.5) % 2,
            dir = q < 1 ? 1 : -1;
          s.santa.x = 560 + 430 * (q < 1 ? q : 2 - q);
          s.santa.dir = dir;
          s.santa.y = 145 + Math.sin(menuClock * 1.2) * 30;
        }
        let y = (viewport.y * canvas.height) / app.clientHeight,
          h = (viewport.h * canvas.height) / app.clientHeight;
        let r = renderer;
        if (portrait && r === hd && (screen === 'menu' || storyArt)) {
          h =
            screen === 'menu'
              ? canvas.height * 0.39
              : Math.min(canvas.height * 0.44, canvas.width * 0.64);
          y = screen === 'menu' ? 0 : Math.max(0, (canvas.height * 0.46 - h) / 2);
        }
        // O cenário estático só precisa ser redesenhado quando a projeção ou a arte muda.
        let key = `${screen}:${canvas.width}:${canvas.height}:${y}:${h}:${s.act >= 3}:${r === pure}`;
        if (key !== backgroundKey) {
          backgroundKey = key;
          backCtx.setTransform(1, 0, 0, 1, 0, 0);
          backCtx.fillStyle = '#151353';
          backCtx.fillRect(0, 0, canvas.width, canvas.height);
          if (y > 0) {
            let sky = backCtx.createLinearGradient(0, 0, 0, y);
            sky.addColorStop(0, '#090e2d');
            sky.addColorStop(1, '#151353');
            backCtx.fillStyle = sky;
            backCtx.fillRect(0, 0, canvas.width, y + 1);
            backCtx.fillStyle = '#d5e5fb';
            for (let i = 0; i < 28; i++) {
              let x = (i * 113 + 31) % canvas.width,
                sy = (i * 67 + 9) % Math.max(1, y);
              backCtx.fillRect(x, sy, 1.5, 1.5);
            }
            let ground = backCtx.createLinearGradient(0, y + h, 0, canvas.height);
            ground.addColorStop(0, '#dbe9ff');
            ground.addColorStop(1, '#9db4db');
            backCtx.fillStyle = ground;
            backCtx.fillRect(0, y + h - 1, canvas.width, canvas.height - y - h + 1);
            backCtx.fillStyle = '#c7d9f3';
            backCtx.beginPath();
            backCtx.moveTo(0, canvas.height);
            backCtx.quadraticCurveTo(
              canvas.width * 0.25,
              y + h + y * 0.55,
              canvas.width * 0.55,
              y + h + y * 0.82,
            );
            backCtx.quadraticCurveTo(
              canvas.width * 0.8,
              y + h + y * 0.6,
              canvas.width,
              canvas.height,
            );
            backCtx.fill();
          }
          if (r === pure) {
            backCtx.drawImage(pure.cache, 0, y, canvas.width, h);
            if (s.act >= 3) {
              backCtx.setTransform(canvas.width / 1280, 0, 0, h / 720, 0, y);
              backCtx.drawImage(pure.aurora, 0, 0);
            }
          } else {
            backCtx.setTransform(canvas.width / 1280, 0, 0, h / 720, 0, y);
            hd.background(backCtx, s, screen, (y * 720) / h, ((canvas.height - y - h) * 720) / h);
          }
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(canvas.width / 1280, 0, 0, h / 720, 0, y);
        r.draw(ctx, s, {
          time: screen === 'menu' ? menuClock : s.tick / 60,
          dt: screen === 'game' ? dt / 1000 : 0,
          reduced: prefs.reduced,
          effects: prefs.effects,
          performance: prefs.performance,
          touch: isTouch,
          aim: screen === 'game',
          story: storyArt,
          scene: screen,
          intro,
          skipBackground: true,
        });
        if (!ui.hud.hidden) ui.update(s);
      },
      () => active() || menuAnimated(),
      () => (screen === 'menu' ? 15 : PERFORMANCE[prefs.performance].fps),
    );
    async function boot() {
      ui.show(
        panel(
          '<p class="eyebrow">VIGU STUDIO</p><h2>Christmas Havoc</h2><p>Preparando a vila…</p>',
        ),
      );
      try {
        if (preferred === 'hd') {
          hd = new HDRenderer(await assets.loadAll(true));
          renderer = hd;
        }
      } catch (e) {
        settingsError = e.message;
        prefs.visual = 'pure';
      }
      menu();
      loop.start();
      if (window.__HAVOC_TEST__ === true)
        window.__havoc = {
          game,
          ui,
          pure,
          audio,
          music,
          get hd() {
            return hd;
          },
          get renderer() {
            return renderer;
          },
          get screen() {
            return screen;
          },
          get chapter() {
            return chapter;
          },
          get viewport() {
            return viewport;
          },
          get prefs() {
            return prefs;
          },
          assets,
          loop,
          playScreen,
          pause,
          settings,
          resize,
        };
    }
    boot();
    return {  };
  })();
})();
