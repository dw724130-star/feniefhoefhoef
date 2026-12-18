// Settle elapsed time before switching sides, even if browser timers were throttled.
export function createClock(nodes, onFlag, now = () => performance.now()) {
  let remaining;
  let active;
  let since;
  let interval;

  function stop() {
    clearInterval(interval);
    active = null;
    for (const node of Object.values(nodes)) node.classList.remove('running');
  }

  function paint(side) {
    const seconds = Math.ceil(remaining[side] / 1000);
    const label = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (nodes[side].textContent !== label) nodes[side].textContent = label;
  }

  function tick() {
    if (!active) return true;
    const time = now();
    remaining[active] = Math.max(0, remaining[active] - (time - since));
    since = time;
    paint(active);
    if (remaining[active]) return true;
    const loser = active;
    stop();
    onFlag(loser);
    return false;
  }

  function start(side) {
    if (!remaining) return;
    active = side;
    since = now();
    for (const color of ['w', 'b']) nodes[color].classList.toggle('running', color === side);
  }

  function reset(times) {
    stop();
    remaining = times ? { ...times } : null;
    for (const color of ['w', 'b']) {
      nodes[color].hidden = !remaining;
      if (remaining) paint(color);
    }
    if (remaining) {
      start('w');
      interval = setInterval(tick, 100);
    }
  }

  return {
    reset, start, tick, stop,
    snapshot: () => remaining && { ...remaining },
    budget: () => remaining ? Math.max(30, remaining.b / 25) : undefined
  };
}
