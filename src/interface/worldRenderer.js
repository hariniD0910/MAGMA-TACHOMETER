/**
 * Volcanic Industrial Fantasy World Renderer
 * Renders layered dark basalt rocks, molten lava, giant rotating gears,
 * metal platforms, glowing machinery, sparks, smoke, and cinematic lighting.
 */
export function createWorldRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let animId = null;
  let time = 0;

  const sparks = [];
  const smoke = [];

  const ENVIRONMENTS = {
    1: {
      name: "The Awakening Forge",
      sky: ["#080607", "#160e0e", "#2c130c", "#4d1a09"],
      glow: ["rgba(255, 110, 35, 0.34)", "rgba(200, 55, 15, 0.14)"],
      lava: ["#ff8524", "#ff450a", "#6e1204"],
      rock: "#0c0809",
      ventColor: "255, 115, 35",
      sparkRate: 0.4,
      maxSparks: 45,
      smokeRate: 0.15,
      gearSpeedMult: 1,
    },
    2: {
      name: "The Molten Chamber",
      sky: ["#0c0404", "#220a08", "#42110a", "#6b1908"],
      glow: ["rgba(255, 70, 15, 0.45)", "rgba(230, 35, 10, 0.2)"],
      lava: ["#ff9a2e", "#ff2a00", "#800a02"],
      rock: "#120708",
      ventColor: "255, 75, 20",
      sparkRate: 0.6,
      maxSparks: 70,
      smokeRate: 0.22,
      gearSpeedMult: 1.35,
    },
    3: {
      name: "The Pressure Vault",
      sky: ["#06070a", "#11131a", "#261616", "#451810"],
      glow: ["rgba(255, 130, 50, 0.32)", "rgba(180, 50, 30, 0.16)"],
      lava: ["#ff9e3d", "#e64815", "#5c140a"],
      rock: "#090a0d",
      ventColor: "255, 155, 65",
      sparkRate: 0.35,
      maxSparks: 40,
      smokeRate: 0.32,
      gearSpeedMult: 1.6,
    },
    4: {
      name: "The Eruption Engine",
      sky: ["#0a0302", "#260804", "#541307", "#8a2108"],
      glow: ["rgba(255, 145, 30, 0.52)", "rgba(255, 50, 10, 0.24)"],
      lava: ["#ffc44d", "#ff3b00", "#910d02"],
      rock: "#100605",
      ventColor: "255, 180, 45",
      sparkRate: 0.85,
      maxSparks: 95,
      smokeRate: 0.28,
      gearSpeedMult: 2.1,
    },
    5: {
      name: "The Final Core Drive",
      sky: ["#050204", "#1c050c", "#4a0b10", "#9e2608"],
      glow: ["rgba(255, 210, 110, 0.58)", "rgba(255, 65, 20, 0.28)"],
      lava: ["#fff0a8", "#ff5e00", "#9e0b04"],
      rock: "#090406",
      ventColor: "255, 225, 120",
      sparkRate: 0.95,
      maxSparks: 120,
      smokeRate: 0.2,
      gearSpeedMult: 2.6,
    },
  };

  let activeEnv = ENVIRONMENTS[1];
  const gears = [
    { xRatio: 0.16, yRatio: 0.34, radius: 135, teeth: 16, speed: 0.08, dir: 1, alpha: 0.28 },
    { xRatio: 0.28, yRatio: 0.48, radius: 88, teeth: 12, speed: 0.12, dir: -1, alpha: 0.34 },
    { xRatio: 0.84, yRatio: 0.28, radius: 160, teeth: 18, speed: 0.06, dir: -1, alpha: 0.24 },
    { xRatio: 0.74, yRatio: 0.47, radius: 95, teeth: 12, speed: 0.1, dir: 1, alpha: 0.32 },
  ];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnSpark() {
    sparks.push({
      x: Math.random() * width,
      y: height * (0.78 + Math.random() * 0.22),
      vx: (Math.random() - 0.5) * 35,
      vy: -(45 + Math.random() * 95),
      size: 1 + Math.random() * 2.4,
      life: 0,
      maxLife: 1.8 + Math.random() * 2.6,
    });
  }

  function spawnSmoke() {
    smoke.push({
      x: Math.random() * width,
      y: height * (0.68 + Math.random() * 0.2),
      vx: (Math.random() - 0.5) * 14,
      vy: -(12 + Math.random() * 22),
      radius: 24 + Math.random() * 55,
      life: 0,
      maxLife: 4 + Math.random() * 4,
    });
  }

  function drawBackground() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, "#070506");
    skyGrad.addColorStop(0.5, "#150c0d");
    skyGrad.addColorStop(0.82, "#2b100b");
    skyGrad.addColorStop(1, "#4a1508");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Cinematic magma underglow
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.95,
      40,
      width * 0.5,
      height * 0.95,
      Math.max(width, height) * 0.75
    );
    glow.addColorStop(0, "rgba(255, 95, 25, 0.36)");
    glow.addColorStop(0.45, "rgba(210, 45, 12, 0.14)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawGear(cx, cy, radius, teeth, angle, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;

    const innerR = radius * 0.78;
    const holeR = radius * 0.28;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.22) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.72) / teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
      ctx.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();

    // Cutout center
    ctx.moveTo(holeR, 0);
    ctx.arc(0, 0, holeR, 0, Math.PI * 2, true);

    const metalGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
    metalGrad.addColorStop(0, "#3a2d2b");
    metalGrad.addColorStop(0.5, "#1a1314");
    metalGrad.addColorStop(1, "#4d2318");
    ctx.fillStyle = metalGrad;
    ctx.fill();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 115, 45, 0.35)";
    ctx.stroke();
    ctx.restore();
  }

  function drawRocksAndPlatforms() {
    // Dark jagged volcanic rock silhouettes
    ctx.fillStyle = "#0b0809";
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.62);
    ctx.lineTo(width * 0.12, height * 0.54);
    ctx.lineTo(width * 0.24, height * 0.66);
    ctx.lineTo(width * 0.36, height * 0.58);
    ctx.lineTo(width * 0.48, height * 0.72);
    ctx.lineTo(width * 0.62, height * 0.6);
    ctx.lineTo(width * 0.76, height * 0.68);
    ctx.lineTo(width * 0.9, height * 0.52);
    ctx.lineTo(width, height * 0.6);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Metal industrial platform & catwalk
    const platY = height * 0.76;
    ctx.fillStyle = "#181315";
    ctx.fillRect(0, platY, width, 16);
    ctx.fillStyle = "#2b2022";
    ctx.fillRect(0, platY, width, 3);

    // Glowing machinery vents along platform
    const pulse = 0.55 + 0.45 * Math.sin(time * 2.4);
    for (let x = 60; x < width; x += 180) {
      ctx.fillStyle = "#100c0d";
      ctx.fillRect(x, platY + 4, 48, 8);
      ctx.fillStyle = `rgba(255, 90, 24, ${0.35 + pulse * 0.45})`;
      ctx.fillRect(x + 4, platY + 6, 40, 4);
    }
  }

  function drawMoltenLava() {
    const lavaTop = height * 0.86;
    const lavaGrad = ctx.createLinearGradient(0, lavaTop, 0, height);
    lavaGrad.addColorStop(0, "#ff7b1c");
    lavaGrad.addColorStop(0.35, "#ff3c08");
    lavaGrad.addColorStop(1, "#6e0f04");

    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 24) {
      const wave = Math.sin(x * 0.015 + time * 1.6) * 5 + Math.cos(x * 0.03 - time * 1.1) * 3;
      ctx.lineTo(x, lavaTop + wave);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = lavaGrad;
    ctx.fill();

    // Hot crust highlights
    ctx.strokeStyle = "rgba(255, 220, 120, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 24) {
      const wave = Math.sin(x * 0.015 + time * 1.6) * 5 + Math.cos(x * 0.03 - time * 1.1) * 3;
      if (x === 0) ctx.moveTo(x, lavaTop + wave);
      else ctx.lineTo(x, lavaTop + wave);
    }
    ctx.stroke();
  }

  function updateAndDrawParticles(dt) {
    if (sparks.length < 55 && Math.random() < 0.45) spawnSpark();
    if (smoke.length < 22 && Math.random() < 0.15) spawnSmoke();

    // Smoke
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        smoke.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const progress = s.life / s.maxLife;
      const alpha = Math.sin(progress * Math.PI) * 0.12;
      ctx.fillStyle = `rgba(38, 28, 28, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * (0.8 + progress * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    // Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt + Math.sin(time * 3 + i) * 8 * dt;
      sp.y += sp.vy * dt;
      const alpha = 1 - sp.life / sp.maxLife;
      ctx.fillStyle = `rgba(255, ${140 + Math.floor(alpha * 90)}, 40, ${alpha})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawVignette() {
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.3,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(5, 3, 4, 0.72)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  let lastTs = 0;
  function frame(ts) {
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    time += dt;

    drawBackground();

    for (const g of gears) {
      drawGear(
        width * g.xRatio,
        height * g.yRatio,
        g.radius,
        g.teeth,
        time * g.speed * g.dir,
        g.alpha
      );
    }

    drawRocksAndPlatforms();
    drawMoltenLava();
    updateAndDrawParticles(dt);
    drawVignette();

    animId = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);
  animId = requestAnimationFrame(frame);

  return {
    setEnvironment(levelId) {
      if (ENVIRONMENTS[levelId]) {
        activeEnv = ENVIRONMENTS[levelId];
      }
    },
    destroy() {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    },
  };
}
