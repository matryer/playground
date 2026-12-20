const $ = (s) => document.querySelector(s),
  canvas = $("#world"),
  ctx = canvas.getContext("2d"),
  mini = $("#mini"),
  map = mini.getContext("2d"),
  dialog = $("dialog");
const names = ["HART", "KIRA", "COLE", "NOOR"],
  types = ["HELI", "TANK", "BUGGY"],
  lime = "#cbfa58",
  red = "#ff7255",
  gold = "#ffce65",
  white = "#fff";
const load = (file) => {
    let i = new Image();
    i.src = file;
    return i;
  },
  field = load("field.jpg"),
  sprites = load("units.png");
let w,
  h,
  z,
  cx = 900,
  cy = 900,
  selection = [0],
  units = [],
  rides = [],
  state,
  grid,
  paused = false,
  started = false,
  last = 0,
  lastEvent = 0,
  until = 0,
  follow = false,
  audio;
var Module = {
  onRuntimeInitialized: async () => {
    await Promise.all([field.decode(), sprites.decode()]);
    Module._start(crypto.getRandomValues(new Uint32Array(1))[0]);
    Module._tick(0.001);
    grid = Module.HEAPU8.subarray(Module._grid(), Module._grid() + 32400);
    resize();
    read();
    requestAnimationFrame(loop);
  },
};
function read() {
  let ptr = Module._snapshot() / 4,
    d = Module.HEAPF32.subarray(ptr, ptr + 208);
  state = d.slice(0, 8);
  units = Array.from({ length: 8 }, (_, i) => {
    let [
      x,
      y,
      gx,
      gy,
      hp,
      dead,
      scan,
      cool,
      angle,
      ride,
      board,
      perks,
      target,
      vision,
      radius,
      visible,
    ] = d.subarray(8 + 16 * i);
    return {
      i,
      x,
      y,
      gx,
      gy,
      hp,
      dead,
      scan,
      cool,
      angle,
      ride,
      board,
      perks,
      target,
      vision,
      radius,
      visible,
    };
  });
  rides = Array.from({ length: 12 }, (_, i) => {
    let [x, y, type, hp, pilot, visible] = d.subarray(136 + i * 6);
    return { i, x, y, type, hp, pilot, visible };
  });
}
function resize() {
  w = innerWidth;
  h = innerHeight;
  let r = Math.min(devicePixelRatio, 2);
  canvas.width = w * r;
  canvas.height = h * r;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.setTransform(r, 0, 0, r, 0, 0);
  z = Math.max(w / 1800, h / 1800, Math.min(w / 580, h / 645, 1.75));
  cy = 900 + (w < 601 && h > w ? 65 : 0) / z;
}
window.onresize = resize;
function sound(freq = 620, duration = 0.09) {
  if (!audio) return;
  let o = audio.createOscillator(),
    g = audio.createGain();
  o.connect(g);
  g.connect(audio.destination);
  o.frequency.value = freq;
  g.gain.value = 0.045;
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
  o.start();
  o.stop(audio.currentTime + duration);
}
document.addEventListener(
  "pointerdown",
  () => {
    if (window.AudioContext) audio = new AudioContext();
  },
  { once: true },
);
function message(text) {
  $("#status").textContent = text;
  until = performance.now() + 3000;
}
function center() {
  let a = units[selection[0]];
  cx = a.x;
  cy = a.y + (w < 601 && h > w ? 65 : 0) / z;
  follow = true;
}
function select(i, focus = true) {
  if (units[i].dead) {
    message("Reinforcement in " + clock(units[i].dead));
    return;
  }
  selection = [i];
  if (focus) center();
  sound();
  let a = units[i],
    kit = ["Scanner", "Speed", "Optics", "Missiles"].filter(
      (_, j) => a.perks & (1 << j),
    );
  if (a.ride >= 0)
    kit.push(
      types[rides[a.ride].type] +
        " · " +
        Math.ceil(rides[a.ride].hp) +
        " armor",
    );
  if (kit.length) message(names[i] + " · " + kit.join(" + "));
}
const cards = names.map((n, i) => {
  let b = document.createElement("button");
  b.style.setProperty(
    "--pos",
    (i % 2) * 100 + "% " + Math.floor(i / 2) * 100 + "%",
  );
  b.innerHTML = "<em>" + (i + 1) + "</em><b></b><span>" + n + "</span><i></i>";
  b.onclick = () => select(i);
  $("#roster").append(b);
  return b;
});
function all() {
  let alive = units.slice(0, 4).filter((a) => !a.dead);
  if (alive.length) selection = alive.map((a) => a.i);
  sound();
}
function order(cmd, x = 0, y = 0, j = -1) {
  started = true;
  let sent = new Set();
  for (let i of selection) {
    let a = units[i];
    if (a.dead) continue;
    if (cmd !== 2 && a.ride >= 0) {
      if (sent.has(a.ride)) continue;
      sent.add(a.ride);
    }
    let spread = selection.length > 1 && j < 0 && state[2] !== -1 ? 30 : 0;
    Module._command(
      i,
      cmd,
      Math.max(7, Math.min(1793, x + spread * (i % 2 ? 1 : -1))),
      Math.max(7, Math.min(1793, y + spread * (i < 2 ? -1 : 1))),
      j,
    );
  }
  sound(cmd === 1 ? 930 : 440, cmd === 1 ? 0.55 : 0.09);
}
function menu(title = "Paused", guide = false) {
  paused = true;
  $("#guide").hidden = !guide;
  $("h1").textContent = title;
  $("#resume").hidden = !!state[1];
  dialog.showModal();
}
function resume() {
  if (!state[1]) {
    dialog.close();
    paused = false;
  }
}
dialog.oncancel = (e) => {
  e.preventDefault();
  resume();
};
$("#resume").onclick = resume;
$("#reset").onclick = () => location.reload();
$("#pause").onclick = () => menu();
$("#help").onclick = () => menu("Field guide", true);
$("#scan").onclick = () => order(1);
$("#all").onclick = all;
$("#exit").onclick = () => order(2);
$("#focus").onclick = center;
function zoom(f) {
  z = Math.max(Math.min(w, h) / 1800, Math.min(3, z * f));
}
$("#plus").onclick = () => zoom(1.25);
$("#minus").onclick = () => zoom(0.8);
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.0015));
};
mini.onclick = (e) => {
  cx = (e.offsetX / mini.clientWidth) * 1800;
  cy = (e.offsetY / mini.clientHeight) * 1800;
  follow = false;
};
onkeydown = (e) => {
  if (!state || e.repeat) return;
  if (paused) {
    if (e.key.toLowerCase() === "p") resume();
    return;
  }
  if (e.key === " ") {
    e.preventDefault();
    order(1);
  }
  if (/^[1-4]$/.test(e.key)) select(+e.key - 1);
  if (e.key === "Escape" || e.key.toLowerCase() === "p") menu();
  if (e.key.toLowerCase() === "a") all();
  if (e.key.toLowerCase() === "e") order(2);
};
document.onvisibilitychange = () => {
  if (document.hidden && state && !paused && started) menu();
};
const fingers = new Map(),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let dragged = false,
  origin;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
  origin = e;
  dragged = fingers.size > 1;
};
canvas.onpointermove = (e) => {
  let prev = fingers.get(e.pointerId);
  if (!prev) return;
  if (dist(origin, e) > 5) dragged = true;
  if (!dragged) return;
  follow = false;
  if (fingers.size === 2) {
    let other = [...fingers.values()].find((t) => t !== prev);
    zoom(dist(e, other) / Math.max(1, dist(prev, other)));
  } else {
    cx -= (e.x - prev.x) / z;
    cy -= (e.y - prev.y) / z;
  }
  fingers.set(e.pointerId, e);
};
canvas.onpointercancel = (e) => fingers.delete(e.pointerId);
canvas.onpointerup = (e) => {
  fingers.delete(e.pointerId);
  if (dragged || !state || paused) return;
  let p = { x: cx + (e.x - w / 2) / z, y: cy + (e.y - h / 2) / z };
  if (p.x < 0 || p.x > 1800 || p.y < 0 || p.y > 1800) return;
  if (state[2] === -1 && dist(p, { x: state[3], y: state[4] }) < 30 / z) {
    order(0, state[3], state[4]);
    return;
  }
  let a = units
    .slice(0, 4)
    .find(
      (t) =>
        !t.dead &&
        t.ride < 0 &&
        (dist(p, t) < Math.max(18, 18 / z) ||
          dist(p, {
            x: t.x,
            y: t.y + (t.i >= 2 ? 1 : -1) * (Math.max(19, 13 / z) + 11 / z),
          }) <
            12 / z),
    );
  if (a) {
    select(a.i, false);
    return;
  }
  let v = rides.find(
    (t) =>
      t.visible &&
      t.hp > 0 &&
      (dist(p, t) < Math.max(21 / z, t.type ? 32 : 48) ||
        dist(p, { x: t.x, y: t.y + [58, 39, 30.5][t.type] + 11 / z }) < 24 / z),
  );
  if (v) {
    if (
      v.pilot >= 0 &&
      (v.type || selection.every((i) => units[i].ride >= 0))
    ) {
      select(v.pilot, false);
      return;
    }
    if (v.type && selection.length > 1) {
      message("One seat · select one operator");
      return;
    }
    order(0, v.x, v.y, v.i);
    message("Boarding " + types[v.type]);
    return;
  }
  order(0, p.x, p.y);
};
const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((x) => ("0" + x).slice(-2))
    .join(":");
function hud(now) {
  let [elapsed, win, carrier, x, y, serial, n, i] = state;
  if (serial !== lastEvent) {
    lastEvent = serial;
    let msg = {
      1: "Scanner range increased",
      2: "Speed increased",
      4: "Vision increased",
      8: "Missiles equipped",
      16: "Scan complete",
      17: "USB located · move to collect",
      18: "Operator down · replacement in 05:00",
      19: "Vehicle unavailable",
      20: "USB collected",
    };
    message((i < 4 ? names[i] : "RIVAL") + " · " + msg[n]);
    sound(n === 18 ? 95 : 760, 0.3);
  }
  $("#status").hidden = now > until;
  $("time").textContent = clock(elapsed);
  $("#objective").textContent =
    carrier === -2
      ? "Find the buried USB"
      : carrier === -1
        ? "Collect the USB"
        : carrier < 4
          ? "Return USB to base"
          : "Stop the rival carrier";
  if (selection.every((k) => units[k].dead)) {
    let alive = units.slice(0, 4).find((a) => !a.dead);
    if (alive) selection = [alive.i];
  }
  let scanning = 0,
    aboard = false;
  cards.forEach((b, k) => {
    let a = units[k],
      r = rides[a.ride],
      active = selection.includes(k);
    if (active) {
      scanning = Math.max(scanning, (r ? units[r.pilot] : a).scan);
      aboard ||= !!r;
    }
    b.classList.toggle("active", active);
    b.style.filter = a.dead ? "grayscale(1)" : "";
    b.querySelector("span").textContent = a.dead
      ? clock(Math.ceil(a.dead))
      : names[k];
    b.querySelector("i").style.width = "calc(" + a.hp + "% - 16px)";
    b.querySelector("b").textContent =
      carrier === k
        ? "USB"
        : r
          ? types[r.type]
          : a.board >= 0
            ? "→"
            : a.perks
              ? "↑"
              : "";
  });
  $("#scan span").textContent = scanning ? scanning.toFixed(1) + "s" : "SCAN";
  $("#exit").hidden = !aboard;
  $("#all").classList.toggle("active", selection.length > 1);
  if (win && !paused)
    menu(win === 1 ? "USB extracted" : "Rivals extracted the USB");
}
const mask = document.createElement("canvas");
mask.width = mask.height = 180;
const mc = mask.getContext("2d"),
  pixels = mc.createImageData(180, 180);
let lastGrid = -1000;
function fog(now) {
  if (now - lastGrid > 160) {
    lastGrid = now;
    let scanned = 0;
    for (let i = 0; i < 32400; i++) {
      let value = grid[i];
      if (value === 2) scanned++;
      pixels.data.set(
        value === 2
          ? [113, 255, 94, 64]
          : value === 1
            ? [0, 0, 0, 0]
            : [5, 19, 26, 191],
        4 * i,
      );
    }
    mc.putImageData(pixels, 0, 0);
    $("#percent").textContent = (scanned / 324).toFixed(1) + "%";
  }
  ctx.drawImage(mask, 0, 0, 1800, 1800);
  ctx.lineWidth = 0.8 / z;
  ctx.strokeStyle = "#cfe7d51c";
  for (let x = 0; x <= 1800; x += 150) {
    line(x, 0, x, 1800);
    line(0, x, 1800);
    for (let y = 0; y <= 1800; y += 150) {
      ctx.fillStyle = "#f2ffe872";
      ctx.fillRect(x - 4 / z, y, 8 / z, 1 / z);
      ctx.fillRect(x, y - 4 / z, 1 / z, 8 / z);
    }
  }
}
function line(x, y, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
function circle(x, y, r, color, width = 1, fill = "", end = Math.PI * 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, end - Math.PI / 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width / z;
  ctx.stroke();
}
function tag(x, y, text, color = white, bg = "#0c1516ed", size = 11) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 / z, 1 / z);
  ctx.font = "bold " + size + "px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let width = ctx.measureText(text).width + 12;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -10, width, 20, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0.5);
  ctx.restore();
}
function sprite(x, y, k, angle, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.shadowColor = "#060903df";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.drawImage(
    sprites,
    (k % 2) * 384,
    Math.floor(k / 2) * 384,
    384,
    384,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  ctx.restore();
}
function draw(now) {
  if (follow) center();
  cx = Math.min(1800, Math.max(0, cx));
  cy = Math.min(1800, Math.max(0, cy));
  ctx.fillStyle = "#0b1518";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(z, z);
  ctx.translate(-cx, -cy);
  ctx.drawImage(field, 0, 0, 1800, 1800);
  fog(now);
  for (let [x, y, label, color] of [
    [900, 900, "⌂ BASE", lime],
    [1660, 145, "RIVAL HQ", red],
  ]) {
    ctx.setLineDash([6, 5]);
    circle(x, y, 62, color, 1.5, color + "18");
    ctx.setLineDash([]);
    tag(x, y, label, color);
  }
  for (let a of units) {
    if (a.dead || !a.visible) continue;
    if (a.scan > 0) {
      let r = a.radius * (1 - a.scan / (rides[a.ride]?.type === 0 ? 5 : 1.6));
      circle(a.x, a.y, r, lime, 2, "#bfff5428");
      circle(a.x, a.y, a.radius, "#d8ff8999");
    }
    if (a.i < 4 && dist(a, { x: a.gx, y: a.gy }) > 1) {
      ctx.setLineDash([5 / z, 6 / z]);
      ctx.strokeStyle = lime;
      ctx.lineWidth = 1.6 / z;
      line(a.x, a.y, a.gx, a.gy);
      ctx.setLineDash([]);
      circle(a.gx, a.gy, 6 / z, lime, 2, "#203711aa");
    }
    if (a.cool > 1.16 && a.target >= 0) {
      let t = units[a.target];
      ctx.strokeStyle = gold;
      ctx.lineWidth = (a.perks & 8 ? 4 : 1.7) / z;
      line(a.x, a.y, t.x, t.y);
      circle(t.x, t.y, 9, gold, 1, "#ff640073");
    }
  }
  for (let v of rides) {
    if (!v.visible || v.hp <= 0) continue;
    let pilot = units[v.pilot],
      size = v.type === 0 ? 116 : v.type === 1 ? 78 : 61;
    if (pilot && selection.some((i) => units[i].ride === v.i))
      circle(v.x, v.y, size * 0.52, lime, 2);
    sprite(v.x, v.y, v.type, pilot ? pilot.angle : -0.7, size);
    let passengers = units.filter((a) => a.ride === v.i).map((a) => a.i + 1);
    tag(
      v.x,
      v.y + size * 0.5 + 11 / z,
      types[v.type] + (pilot ? " · " + passengers.join(" ") : "  +"),
      pilot ? lime : white,
    );
  }
  for (let a of units) {
    if (a.dead || !a.visible || a.ride >= 0) continue;
    let active = selection.includes(a.i),
      color = a.i >= 4 ? red : active ? lime : white;
    let r = Math.max(19, 13 / z);
    circle(
      a.x,
      a.y,
      r,
      color,
      active ? 2.5 : 1.4,
      active ? "#c7ff5444" : "#10151050",
    );
    sprite(a.x, a.y, 3, a.angle, r * 1.72);
    tag(
      a.x,
      a.y + (a.i === 2 || a.i === 3 ? 1 : -1) * (r + 11 / z),
      a.i < 4 ? String(a.i + 1) : "!",
      active ? "#152016" : white,
      active ? lime : a.i < 4 ? "#111b1c" : red,
      12,
    );
    if (a.hp < 100) {
      ctx.fillStyle = red;
      ctx.fillRect(a.x - r, a.y + r + 3 / z, (r * 2 * a.hp) / 100, 3 / z);
    }
  }
  let target = state[2] === -1 ? { x: state[3], y: state[4] } : units[state[2]];
  if (target) {
    circle(target.x, target.y, 26, gold, 3);
    tag(target.x, target.y + 40 / z, "USB", "#151b10", gold);
  }
  ctx.restore();
  map.drawImage(field, 0, 0, 360, 360);
  map.drawImage(mask, 0, 0, 360, 360);
  function dot(x, y, c, r) {
    map.fillStyle = "#000";
    map.fillRect(x / 5 - r - 2, y / 5 - r - 2, r * 2 + 4, r * 2 + 4);
    map.fillStyle = c;
    map.fillRect(x / 5 - r, y / 5 - r, r * 2, r * 2);
  }
  dot(900, 900, white, 8);
  dot(1660, 145, red, 8);
  for (let a of units)
    if (a.visible && !a.dead) dot(a.x, a.y, a.i < 4 ? lime : red, 5);
  if (target) dot(target.x, target.y, gold, 10);
  map.strokeStyle = "#ffffffcf";
  map.lineWidth = 3;
  map.strokeRect(
    (cx - w / 2 / z) / 5,
    (cy - h / 2 / z) / 5,
    w / z / 5,
    h / z / 5,
  );
}
function loop(now) {
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!paused) {
    if (started)
      while (dt > 0) {
        Module._tick(Math.min(dt, 0.05));
        dt -= 0.05;
      }
    read();
    hud(now);
    draw(now);
  }
  requestAnimationFrame(loop);
}
