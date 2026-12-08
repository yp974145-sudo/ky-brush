const TAU = 2 * Math.PI;
const palette = [
  ['#fff9dc', '255, 191, 73'],
  ['#ffe5a1', '255, 151, 53'],
  ['#d7fbc5', '122, 255, 155'],
  ['#fff0dc', '255, 104, 90'],
  ['#d3fff0', '72, 248, 198'],
  ['#ffe9bd', '247, 190, 94'],
];

function sprite(core, halo) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, core);
  glow.addColorStop(.10, '#ffffff');
  glow.addColorStop(.29, `rgba(${halo}, .76)`);
  glow.addColorStop(.62, `rgba(${halo}, .23)`);
  glow.addColorStop(1, `rgba(${halo}, 0)`);
  context.fillStyle = glow;
  context.fillRect(0, 0, 48, 48);
  return canvas;
}

function seededRandom() {
  let seed = 39173;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function branchRadius(level) {
  return (.018 + .285 * level ** .93) * (.88 + .12 * Math.cos(level * TAU * 9 - .65));
}

function createPoints() {
  const random = seededRandom();
  const points = [];
  function add(x, y, z, color, size, alpha) {
    const angle = random() * TAU;
    const radius = Math.sqrt(random());
    points.push({
      x, y, z, color, size, alpha,
      scatterX: (random()*2-1)*.98,
      scatterY: (random()*2-1)*.98,
      scatterDepth: random() - .5,
      phase: random() * TAU,
    });
  }

  for (let i = 0; i < 11600; i++) {
    const level = random() ** .69;
    const angle = random() * TAU;
    const branch = branchRadius(level);
    const needles = 1 + .07 * Math.sin(angle * 8 + level * 89);
    const radius = branch * (.46 + .54 * random() ** .38) * needles;
    const color = random();
    add(
      Math.cos(angle) * radius,
      level + (random() - .5) * .027,
      Math.sin(angle) * radius,
      color < .44 ? 0 : color < .69 ? 1 : color < .9 ? 2 : 4,
      .78 + random() ** 3 * 2.5,
      .24 + random() * .58,
    );
  }

  for (let i = 0; i < 1900; i++) {
    const level = i / 1900 * .98 + .02;
    const angle = level * TAU * 5.4;
    const radius = (.019 + .29 * level) * (1.01 + random() * .08);
    add(
      Math.cos(angle) * radius,
      level + (random() - .5) * .013,
      Math.sin(angle) * radius,
      random() < .55 ? 5 : 0,
      1 + random() ** 2 * 3.3,
      .52 + random() * .4,
    );
  }

  for (let i = 0; i < 380; i++) {
    const level = .11 + .87 * random() ** .68;
    const angle = random() * TAU;
    const radius = branchRadius(level) * (1 + random() * .13);
    add(Math.cos(angle) * radius, level, Math.sin(angle) * radius, i % 5 < 2 ? 3 : i % 5 === 2 ? 4 : 5, 4.4 + random() * 4.5, .83);
  }

  const snow = Array.from({ length: 420 }, () => ({
    x: random(), y: random(), phase: random() * TAU, speed: 3 + random() * 13, size: .45 + random() ** 3 * 2.3,
  }));

  const gifts = Array.from({ length: 48 }, (_, i) => ({
    angle: (i / 48 + random() * .038) * TAU,
    radius: .13 + random() * .19,
    size: 12 + random() * 24,
    color: ['#dc3244', '#dca52c', '#159879', '#b92860'][i % 4],
  }));

  return { points, snow, gifts };
}

export function createScene(canvas, { letter, gesturePanel }) {
  const context = canvas.getContext('2d', { alpha: true });
  const sprites = palette.map(([core, halo]) => sprite(core, halo));
  const { points, snow, gifts } = createPoints();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, mobile, centerX, treeTop, treeHeight;
  let rotation = .55;
  let target = 0;
  let spread = 0;
  let pointerId = null;
  let lastX = 0;
  let previousTime = 0;
  let needsRender = true;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    mobile = width <= 650;
    const density = Math.min(devicePixelRatio, mobile ? 1.6 : 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    centerX = width * .5;
    treeHeight = Math.min(height * (mobile ? .61 : .70), width * 1.14);
    treeTop = (height - treeHeight) * .45;
    needsRender = true;
  }

  function ground(time, baseY, alpha) {
    const horizonWidth = treeHeight * .45;
    const glow = context.createRadialGradient(centerX, 0, 3, centerX, 0, horizonWidth);
    glow.addColorStop(0, 'rgba(245, 173, 70, .32)');
    glow.addColorStop(.54, 'rgba(192, 140, 73, .14)');
    glow.addColorStop(1, 'rgba(154, 108, 60, 0)');
    context.save();
    context.globalAlpha = alpha;
    context.translate(0, baseY);
    context.scale(1, .23);
    context.fillStyle = glow;
    context.fillRect(centerX - horizonWidth, -horizonWidth, horizonWidth * 2, horizonWidth * 2);
    context.restore();

    context.globalAlpha = alpha;
    for (let ring = 0; ring < 4; ring++) {
      const radius = treeHeight * (.286 + ring * .04);
      context.beginPath();
      context.ellipse(centerX, baseY + 8, radius, radius * .19, 0, .4 + ring, 5.65 + ring);
      context.lineWidth = .65;
      context.strokeStyle = `rgba(250, 205, 130, ${.29 - ring * .055})`;
      context.stroke();
    }

    for (let i = 0; i < 50; i++) {
      const angle = i * 2.39996 + time * ((i % 3) - 1) * .023;
      const radius = treeHeight * (.23 + (i % 17) * .012);
      const x = centerX + Math.cos(angle) * radius;
      const y = baseY + 6 + Math.sin(angle) * radius * .19;
      const size = (i % 6) + 2.75;
      context.globalAlpha = alpha * (.4 + (i % 5) * .11);
      context.drawImage(sprites[i % 3], x - size / 2, y - size / 2, size, size);
    }
  }

  function renderGift(gift, baseY, alpha, t=0) {
    const angle = gift.angle + rotation;
    const depth = Math.sin(angle) * gift.radius;
    const size = gift.size * treeHeight / 530 * (1 + depth * .5);
    const x = centerX + Math.cos(angle) * treeHeight * gift.radius * (1-spread) + Math.sin(gift.angle*9.3+t*.23)*width*.46*spread;
    const y = baseY + depth * treeHeight * .19 + 1 + (height*.5-baseY+Math.cos(gift.angle*7.1+t*.21)*height*.43)*spread;
    context.globalAlpha = alpha * (.71 + depth * .6);
    context.drawImage(sprites[1],x-size*1.8,y-size*2.3,size*3.6,size*3.6);
    const wrap=context.createLinearGradient(x-size/2,y-size,x+size/2,y);wrap.addColorStop(0,'#fff1b6');wrap.addColorStop(.18,gift.color);wrap.addColorStop(1,'#551b26');context.fillStyle=wrap;
    context.fillRect(x - size / 2, y - size * .72, size, size * .75);
    context.fillStyle = '#37222d';
    context.fillRect(x + size * .23, y - size * .69, size * .27, size * .72);
    context.fillStyle = '#ffe4a0';
    context.fillRect(x - size * .54, y - size * .74, size * 1.08, Math.max(1, size * .17));
    context.fillRect(x - size * .11, y - size * .8, size * .12, size * .81);
    context.beginPath();
    context.ellipse(x - size * .1, y - size * .84, size * .18, size * .075, .55, 0, TAU);
    context.ellipse(x + size * .06, y - size * .84, size * .18, size * .075, -.55, 0, TAU);
    context.strokeStyle = '#f0c683';
    context.lineWidth = .75;
    context.stroke();
  }

  function drawStar(time, alpha) {
    const size = Math.max(14, treeHeight * .044);
    const x = centerX;
    const y = treeTop - size * .12;
    const shine = .82 + .18 * Math.sin(time * 2.1);
    context.globalAlpha = alpha * shine;
    context.drawImage(sprites[1], x - size * 3.1, y - size * 3.1, size * 6.2, size * 6.2);
    context.globalAlpha = alpha;
    context.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10 - .25) * TAU;
      const radius = size * (i % 2 ? .38 : .74);
      const vertexX = x + Math.cos(angle) * radius;
      const vertexY = y + Math.sin(angle) * radius;
      if (i === 0) context.moveTo(vertexX, vertexY);
      else context.lineTo(vertexX, vertexY);
    }
    context.closePath();
    const fill = context.createLinearGradient(x, y - size, x, y + size);
    fill.addColorStop(0, '#fffef0');
    fill.addColorStop(.6, '#ffdfa1');
    fill.addColorStop(1, '#e69e4c');
    context.fillStyle = fill;
    context.fill();
    context.globalAlpha = alpha * shine;
    context.drawImage(sprites[0], x - size, y - size, size * 2, size * 2);
  }

  function render(timestamp) {
    requestAnimationFrame(render);
    const elapsed = timestamp - previousTime;
    if (elapsed < 28 || document.hidden || (reducedMotion.matches && !needsRender)) return;
    previousTime = timestamp;
    needsRender = false;
    const time = reducedMotion.matches ? 0 : timestamp / 1000;
    if (reducedMotion.matches) spread = target;
    else spread += (target - spread) * (1 - Math.exp(-elapsed * .0036));
    if (Math.abs(target - spread) < .0007) spread = target;

    if (pointerId === null && !reducedMotion.matches) rotation += Math.min(elapsed, 40) * .00016;
    rotation %= TAU;
    const cosine = Math.cos(rotation);
    const sine = Math.sin(rotation);
    const baseY = treeTop + treeHeight;
    const spreadWidth = width * .51;
    const spreadHeight = height * .52;
    const spreadCenterY = height * .5;
    const groundAlpha = Math.max(0, 1 - spread * 2.2);
    const starAlpha = Math.max(0, 1 - spread * 2.6);
    context.clearRect(0, 0, width, height);

    for (const flake of snow) {
      const x = flake.x * width + Math.sin(time * .39 + flake.phase) * 14;
      const y = (flake.y * height + time * flake.speed) % height;
      context.globalAlpha = .18 + .3 * (.5 + Math.sin(flake.phase + time) * .5);
      const size = flake.size * 4;
      context.drawImage(sprites[4], x - size / 2, y - size / 2, size, size);
    }

    if (groundAlpha > 0) {
      ground(time, baseY, groundAlpha);
      for (const gift of gifts) {
        if (Math.sin(gift.angle + rotation) < 0) renderGift(gift, baseY, groundAlpha);
      }
    }

    context.globalCompositeOperation = 'lighter';
    for (const point of points) {
      const depth = point.x * sine + point.z * cosine;
      const cameraX = (point.x * cosine - point.z * sine) * (1 + depth * .31);
      const treeX = centerX + cameraX * treeHeight;
      const treeY = treeTop + treeHeight * (point.y + depth * .155);
      const drift = time * (.12 + point.scatterDepth * .11) + point.phase;
      const cloudX = centerX + point.scatterX * spreadWidth + Math.sin(drift) * 17;
      const cloudY = spreadCenterY + point.scatterY * spreadHeight + Math.cos(drift) * 15;
      const x = treeX + (cloudX - treeX) * spread;
      const y = treeY + (cloudY - treeY) * spread;
      const size = Math.max(.7, point.size * treeHeight / 600) * (1 + depth * .65 + spread * .24);
      const glimmer = .52 + .48 * Math.pow(.5+.5*Math.sin(time*3.2+point.phase),2);
      context.globalAlpha = Math.min(1,point.alpha * glimmer * (1.25 + depth * .5));
      context.drawImage(sprites[point.color], x - size * 2, y - size * 2, size * 4, size * 4);
    }

    context.globalCompositeOperation = 'source-over';
    for (const gift of gifts) {
      if (spread>.02 || Math.sin(gift.angle + rotation)>=0) renderGift(gift,baseY,Math.max(groundAlpha,spread),time);
    }
    if (starAlpha > 0) drawStar(time, starAlpha);
    context.globalAlpha = 1;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointerId = event.pointerId;
    lastX = event.clientX;
    canvas.setPointerCapture(pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointerId) return;
    rotation += (event.clientX - lastX) * .009;
    lastX = event.clientX;
    needsRender = true;
  });
  canvas.addEventListener('lostpointercapture', () => { pointerId = null; });
  reducedMotion.addEventListener('change', () => { needsRender = true; });
  const resizeObserver = new ResizeObserver(resize);
  for (const element of [canvas, letter, gesturePanel]) resizeObserver.observe(element);
  resize();
  requestAnimationFrame(render);
  return {
    rotateBy(delta) { rotation += delta; needsRender = true; },
    setScattered(value) {
      target = Number(value);
      needsRender = true;
    },
  };
}
