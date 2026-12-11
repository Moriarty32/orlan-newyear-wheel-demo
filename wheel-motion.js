'use strict';
(() => {
  const wrap = document.querySelector('.wheel-wrap');
  let rotor;
  let labels = [];
  const pointer = wrap.querySelector('.pointer');
  const hub = wrap.querySelector('.wheel-hub');
  const shadow = wrap.querySelector('.wheel-shadow');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  let frame = 0;

  const light = document.createElement('span');
  light.className = 'wheel-rim-light';
  light.setAttribute('aria-hidden', 'true');
  wrap.append(light);

  // Integrate a continuous velocity curve: sinusoidal acceleration, short
  // constant speed, then a quadratic decline to rest. No random near misses.
  function travel(t) {
    const acceleration = 0.17;
    const braking = 0.29;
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

  function animate(node, frames, options) {
    const animation = node.animate(frames, options);
    animations.add(animation);
    animation.finished.then(() => { if (options.fill !== 'forwards') animations.delete(animation); }, () => animations.delete(animation));
    if (document.hidden) animation.finish();
    return animation;
  }

  function reset() {
    rotor ||= document.querySelector('#hero-wheel .rotor');
    labels = [...rotor.querySelectorAll('.wheel-label-copy')];
    cancelAnimationFrame(frame);
    frame = 0;
    for (const animation of animations) animation.cancel();
    animations.clear();
    wrap.classList.remove('is-spinning', 'is-winner');
    wrap.dataset.motionPhase = 'idle';
    pointer.style.transform = '';
    rotor.style.willChange = '';
    labels.forEach(label => { label.style.transformOrigin = '0 0'; label.style.transform = 'rotate(0deg)'; });
    rotor.querySelectorAll('.is-winning').forEach(node => node.classList.remove('is-winning'));
  }

  function pointAt(index, highlight = true) {
    reset();
    rotor.style.transformOrigin = '250px 250px';
    const angle = (360 - index * 45) % 360;
    rotor.style.transform = `rotate(${angle}deg)`;
    labels.forEach(label => { label.style.transform = `rotate(${-angle}deg)`; });
    if (highlight) {
      rotor.querySelector(`[data-sector="${index}"]`)?.classList.add('is-winning');
      wrap.classList.add('is-winner');
    }
    wrap.dataset.motionPhase = 'finished';
  }

  function animateRotation(frames, options) {
    const animation = animate(rotor, frames, options);
    // Counter-rotate each label about its own centre: the wheel moves while
    // all prize captions stay horizontal, including the final selected sector.
    const counterFrames = frames.map(frame => ({
      ...frame,
      transform: `rotate(${-Number.parseFloat(frame.transform.slice(7))}deg)`
    }));
    labels.forEach(label => animate(label, counterFrames, options));
    return animation;
  }

  async function play(index, onPhase) {
    reset();
    rotor.style.transformOrigin = '250px 250px';
    rotor.style.transform = 'rotate(0deg)';
    wrap.classList.add('is-spinning');
    rotor.style.willChange = 'transform';
    wrap.dataset.motionPhase = 'starting';
    onPhase('starting');

    if (reduced.matches || document.hidden) {
      await animate(hub, [{ opacity: 0.75 }, { opacity: 1 }], { duration: 140 }).finished.catch(() => {});
      wrap.classList.remove('is-spinning');
      rotor.style.willChange = '';
      return;
    }

    // A restrained mechanical preload before the wheel picks up speed.
    animate(hub, [
      { transform: 'scale(1)' },
      { transform: 'scale(.96)', offset: 0.55 },
      { transform: 'scale(1)' }
    ], { duration: 330, easing: 'ease-in-out' });
    await animateRotation([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-7deg)' }], {
      duration: 160, easing: 'cubic-bezier(.3,0,.7,1)', fill: 'forwards'
    }).finished.catch(() => {});

    const duration = 5200;
    const target = 1440 + (360 - index * 45) % 360;
    const distance = target + 7 + 0.4;
    const frames = Array.from({ length: 181 }, (_, i) => {
      const t = i / 180;
      return { transform: `rotate(${-7 + distance * travel(t)}deg)`, offset: t };
    });
    const spin = animateRotation(frames, { duration, easing: 'linear', fill: 'forwards' });
    animate(light, [
      { opacity: 0, transform: 'rotate(-35deg)' },
      { opacity: 0.65, offset: 0.2 },
      { opacity: 0.38, offset: 0.7 },
      { opacity: 0, transform: 'rotate(75deg)' }
    ], { duration, easing: 'ease-in-out' });
    animate(shadow, [
      { transform: 'scaleX(1)', opacity: 1 },
      { transform: 'scaleX(1.08)', opacity: 0.75, offset: 0.35 },
      { transform: 'scaleX(1)', opacity: 1 }
    ], { duration, easing: 'ease-in-out' });

    let phase = '';
    function tick() {
      if (document.hidden || reduced.matches) {
        spin.finish();
        return;
      }
      const t = Math.min(1, Number(spin.currentTime || 0) / duration);
      const angle = -7 + distance * travel(t);
      const boundary = ((angle + 22.5) % 45 + 45) % 45;
      const amplitude = 4 + 7 * Math.max(0, (t - 0.45) / 0.55);
      // The pointer bends as a divider approaches, then releases after it passes.
      const deflection = boundary > 36 ? (boundary - 36) / 9
        : boundary < 7 ? (1 - boundary / 7) ** 2 : 0;
      pointer.style.transform = `rotate(${-amplitude * deflection}deg)`;
      const next = t < 0.29 ? 'accelerating' : t < 0.75 ? 'spinning' : 'slowing';
      if (next !== phase) {
        phase = next;
        wrap.dataset.motionPhase = next;
        onPhase(next);
      }
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    try {
      await spin.finished.catch(() => {});
      cancelAnimationFrame(frame);
      pointer.style.transform = '';
      // Less than one degree of seating, always within the same winning sector.
      const seating = animateRotation([
        { transform: `rotate(${target + 0.4}deg)` },
        { transform: `rotate(${target}deg)` }
      ], { duration: reduced.matches ? 0 : 180, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
      await seating.finished.catch(() => {});
      onPhase('finished');
      wrap.dataset.motionPhase = 'finished';
    } finally {
      cancelAnimationFrame(frame);
      pointer.style.transform = '';
      wrap.classList.remove('is-spinning');
      rotor.style.willChange = '';
    }
  }

  async function reveal() {
    const sector = rotor.querySelector('.is-winning');
    if (sector) animate(sector, [
      { strokeWidth: 3, strokeOpacity: 0.4 },
      { strokeWidth: 6, strokeOpacity: 1, offset: 0.4 },
      { strokeWidth: 3, strokeOpacity: 1 }
    ], { duration: reduced.matches ? 140 : 580, easing: 'ease-out' });
    const card = document.querySelector('#inline-game .award-box');
    if (card) animate(card, reduced.matches
      ? [{ opacity: 0.5 }, { opacity: 1 }]
      : [{ opacity: 0, clipPath: 'inset(0 0 15% 0 round 5px)' }, { opacity: 1, clipPath: 'inset(0 0 0% 0 round 5px)' }],
    { duration: reduced.matches ? 140 : 340, easing: 'cubic-bezier(.16,1,.3,1)' });
    if (!reduced.matches) {
      await animate(light, [
        { opacity: 0, transform: 'rotate(-50deg)' },
        { opacity: 0.8, offset: 0.4 },
        { opacity: 0, transform: 'rotate(50deg)' }
      ], { duration: 380, easing: 'ease-out' }).finished.catch(() => {});
    }
  }

  function finishWhenHidden() {
    if (document.hidden || reduced.matches) for (const animation of animations) {
      if (animation.playState !== 'finished') animation.finish();
    }
  }
  document.addEventListener('visibilitychange', finishWhenHidden);
  reduced.addEventListener('change', finishWhenHidden);
  window.OrlanWheelMotion = { play, pointAt, reveal, travel };
})();
