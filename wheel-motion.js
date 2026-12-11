'use strict';
(() => {
  const wrap = document.querySelector('.wheel-wrap');
  const pointer = wrap.querySelector('.pointer');
  const hub = wrap.querySelector('.wheel-hub');
  const shadow = wrap.querySelector('.wheel-shadow');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  let rotor;
  let labels = [];
  let frame = 0;
  let clock = null;
  let generation = 0;
  const light = document.createElement('span');
  light.className = 'wheel-rim-light';
  light.setAttribute('aria-hidden', 'true');
  wrap.append(light);

  function travel(t) {
    const acceleration = 0.17, braking = 0.29;
    const area = acceleration / 2 + braking - acceleration + (1 - braking) / 3;
    if (t <= acceleration) {
      const x = t / acceleration;
      return acceleration * (x / 2 - Math.sin(Math.PI * x) / (2 * Math.PI)) / area;
    }
    const beforeBraking = acceleration / 2 + braking - acceleration;
    if (t <= braking) return (acceleration / 2 + t - acceleration) / area;
    const x = Math.min(1, (t - braking) / (1 - braking));
    return (beforeBraking + (1 - braking) * (1 - (1 - x) ** 3) / 3) / area;
  }

  // Decorative effects are optional. Wheel movement never depends on WAAPI.
  function animate(node, frames, options) {
    const noop = { finished: Promise.resolve(), cancel() {}, finish() {} };
    if (typeof node.animate !== 'function') return noop;
    try {
      const animation = node.animate(frames, options);
      if (!animation.finished) return noop;
      animations.add(animation);
      animation.finished.then(() => animations.delete(animation), () => animations.delete(animation));
      if (document.hidden) animation.pause();
      return animation;
    } catch { return noop; }
  }

  function setAngle(angle) {
    // Native SVG attributes work consistently in Firefox, Chromium and WebKit.
    rotor.setAttribute('transform', `rotate(${angle} 250 250)`);
    labels.forEach(label => label.setAttribute('transform', `rotate(${-angle})`));
  }

  // Time advances only on visible frames. A background tab pauses rather than
  // instantly revealing the prize or consuming the entire spin off screen.
  function tween(duration, draw) {
    return new Promise(resolve => {
      let elapsed = 0, last = null, done = false;
      const finish = completed => {
        if (done) return;
        done = true;
        cancelAnimationFrame(frame);
        if (clock === controller) clock = null;
        resolve(completed);
      };
      function tick(timestamp) {
        if (document.hidden || done) { last = null; return; }
        if (last !== null) elapsed += Math.min(100, Math.max(0, timestamp - last));
        last = timestamp;
        const t = duration ? Math.min(1, elapsed / duration) : 1;
        draw(t);
        if (t === 1) finish(true);
        else frame = requestAnimationFrame(tick);
      }
      const controller = {
        pause() { cancelAnimationFrame(frame); last = null; },
        resume() { if (!done) { last = null; frame = requestAnimationFrame(tick); } },
        cancel() { finish(false); }
      };
      clock = controller;
      draw(0);
      if (!document.hidden) frame = requestAnimationFrame(tick);
    });
  }

  function reset() {
    generation++;
    clock?.cancel();
    cancelAnimationFrame(frame);
    rotor ||= document.querySelector('#hero-wheel .rotor');
    labels = [...rotor.querySelectorAll('.wheel-label-copy')];
    for (const animation of animations) animation.cancel();
    animations.clear();
    // Clear legacy CSS transforms: SVG attributes are the sole rotation source.
    rotor.style.transform = '';
    rotor.style.transformOrigin = '';
    rotor.style.willChange = '';
    labels.forEach(label => { label.style.transform = ''; label.style.transformOrigin = ''; });
    wrap.classList.remove('is-spinning', 'is-winner');
    wrap.dataset.motionPhase = 'idle';
    pointer.style.transform = '';
    rotor.querySelectorAll('.is-winning').forEach(node => node.classList.remove('is-winning'));
  }

  function pointAt(index, highlight = true) {
    reset();
    setAngle((360 - index * 45) % 360);
    if (highlight) {
      rotor.querySelector(`[data-sector="${index}"]`)?.classList.add('is-winning');
      wrap.classList.add('is-winner');
    }
    wrap.dataset.motionPhase = 'finished';
  }

  async function play(index, onPhase) {
    reset();
    const run = generation;
    setAngle(0);
    wrap.classList.add('is-spinning');
    wrap.dataset.motionPhase = 'starting';
    onPhase('starting');
    try {
      // A manual spin still visibly rotates with reduced-motion enabled. Reduce
      // its distance and suppress the preload, pointer movement and light show.
      const quiet = reduced.matches;
      if (!quiet) {
        animate(hub, [{ transform: 'scale(1)' }, { transform: 'scale(.96)', offset: .55 }, { transform: 'scale(1)' }],
          { duration: 330, easing: 'ease-in-out' });
        if (!await tween(160, t => setAngle(-7 * (t * t * (3 - 2 * t))))) return;
      }
      const duration = 5200;
      const start = quiet ? 0 : -7;
      const target = (quiet ? 360 : 1440) + (360 - index * 45) % 360;
      const seating = quiet ? 0 : 0.4;
      const distance = target + seating - start;
      if (!quiet) {
        animate(light, [{ opacity: 0, transform: 'rotate(-35deg)' }, { opacity: .65, offset: .2 }, { opacity: .38, offset: .7 }, { opacity: 0, transform: 'rotate(75deg)' }], { duration, easing: 'ease-in-out' });
        animate(shadow, [{ transform: 'scaleX(1)', opacity: 1 }, { transform: 'scaleX(1.08)', opacity: .75, offset: .35 }, { transform: 'scaleX(1)', opacity: 1 }], { duration, easing: 'ease-in-out' });
      }
      let phase = '';
      const completed = await tween(duration, t => {
        const angle = start + distance * travel(t);
        setAngle(angle);
        if (!reduced.matches) {
          const boundary = ((angle + 22.5) % 45 + 45) % 45;
          const amplitude = 4 + 7 * Math.max(0, (t - .45) / .55);
          const deflection = boundary > 36 ? (boundary - 36) / 9 : boundary < 7 ? (1 - boundary / 7) ** 2 : 0;
          pointer.style.transform = `rotate(${-amplitude * deflection}deg)`;
        }
        const next = t < .29 ? 'accelerating' : t < .75 ? 'spinning' : 'slowing';
        if (next !== phase) {
          phase = next;
          wrap.dataset.motionPhase = next;
          onPhase(next);
        }
      });
      if (!completed) return;
      pointer.style.transform = '';
      if (!quiet && !await tween(180, t => setAngle(target + seating * (1 - t) ** 3))) return;
      setAngle(target);
      onPhase('finished');
      wrap.dataset.motionPhase = 'finished';
    } finally {
      if (generation === run) {
        pointer.style.transform = '';
        wrap.classList.remove('is-spinning');
      }
    }
  }

  async function reveal() {
    const sector = rotor.querySelector('.is-winning');
    if (sector) animate(sector, [{ strokeWidth: 3, strokeOpacity: .4 }, { strokeWidth: 6, strokeOpacity: 1, offset: .4 }, { strokeWidth: 3, strokeOpacity: 1 }], { duration: reduced.matches ? 140 : 580, easing: 'ease-out' });
    const card = document.querySelector('#inline-game .award-box');
    if (card) animate(card, reduced.matches
      ? [{ opacity: .5 }, { opacity: 1 }]
      : [{ opacity: 0, clipPath: 'inset(0 0 15% 0 round 5px)' }, { opacity: 1, clipPath: 'inset(0 0 0% 0 round 5px)' }],
    { duration: reduced.matches ? 140 : 340, easing: 'cubic-bezier(.16,1,.3,1)' });
    if (!reduced.matches) await animate(light, [{ opacity: 0, transform: 'rotate(-50deg)' }, { opacity: .8, offset: .4 }, { opacity: 0, transform: 'rotate(50deg)' }], { duration: 380, easing: 'ease-out' }).finished.catch(() => {});
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clock?.pause();
      for (const animation of animations) if (animation.playState === 'running') animation.pause();
    } else {
      clock?.resume();
      for (const animation of animations) if (animation.playState === 'paused') animation.play();
    }
  });
  window.OrlanWheelMotion = { play, pointAt, reveal, travel };
})();
