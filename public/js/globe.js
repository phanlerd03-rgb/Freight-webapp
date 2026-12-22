/* ===== PIT FREIGHT — Hero Globe (canvas, orthographic) =====
 * ลูกโลกจุดหมุนช้าๆ + เส้นทางขนส่งจากกรุงเทพฯ ไปท่าเรือ/สนามบินหลัก
 * หยุดวาดเมื่อเลื่อนพ้น hero และเคารพ prefers-reduced-motion
 */
(function () {
  const holder = document.querySelector('.hero-globe');
  if (!holder) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-globe-canvas';
  holder.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const RAD = Math.PI / 180;
  const GOLD = '201,168,76';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── พื้นที่แผ่นดิน (polygon หยาบ [lon,lat]) → แปลงเป็นจุด ──
  const LAND = [
    [[-10,36],[-9,43],[-1,46],[-5,48],[3,51],[8,54],[10,58],[5,62],[15,69],[30,71],[60,69],[80,73],[110,77],[140,72],[170,70],[180,66],[160,60],[155,52],[142,46],[135,43],[130,35],[122,30],[122,24],[110,20],[108,10],[105,9],[100,13],[100,2],[104,1],[98,8],[94,16],[88,22],[80,15],[77,8],[73,18],[67,25],[57,25],[56,27],[50,30],[48,29],[51,24],[56,26],[59,22],[52,16],[43,13],[35,28],[35,33],[27,37],[30,41],[26,40],[24,37],[20,40],[19,42],[13,45],[16,41],[16,38],[12,42],[9,44],[3,43],[-1,37],[-6,36]],
    [[-17,21],[-10,30],[-6,36],[10,37],[11,33],[32,31],[35,28],[43,12],[51,12],[42,0],[40,-10],[35,-25],[20,-35],[18,-30],[12,-17],[9,-1],[9,4],[-8,4],[-17,14]],
    [[-168,66],[-140,70],[-95,72],[-80,73],[-60,60],[-55,50],[-70,43],[-76,35],[-81,25],[-97,26],[-97,18],[-88,14],[-83,9],[-78,8],[-90,15],[-105,20],[-110,24],[-118,32],[-125,42],[-125,50],[-140,60],[-165,60]],
    [[-78,8],[-60,10],[-50,0],[-35,-6],[-40,-22],[-58,-38],[-66,-55],[-75,-50],[-72,-30],[-80,-5]],
    [[114,-22],[122,-18],[136,-12],[142,-11],[146,-19],[153,-27],[150,-37],[140,-38],[130,-32],[115,-34]],
    [[130,31],[132,34],[140,36],[142,41],[140,40],[135,35]],
    [[95,5],[105,-6],[115,-8],[120,-2],[110,2],[100,3]],
  ];

  function inPoly(lon, lat, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  const dots = [];
  for (let lat = -58; lat <= 78; lat += 3.2) {
    const step = 3.2 / Math.max(Math.cos(lat * RAD), 0.25);
    for (let lon = -180; lon < 180; lon += step) {
      if (LAND.some(p => inPoly(lon, lat, p))) dots.push([lon, lat]);
    }
  }

  // ── เมืองท่า / สนามบิน ──
  const HUB = { name: 'Bangkok', lon: 100.5, lat: 13.75 };
  const PORTS = [
    { name: 'Shanghai',  lon: 121.5, lat: 31.2 },
    { name: 'Tokyo',     lon: 139.7, lat: 35.7 },
    { name: 'Singapore', lon: 103.8, lat: 1.3 },
    { name: 'Mumbai',    lon: 72.9,  lat: 19.1 },
    { name: 'Dubai',     lon: 55.3,  lat: 25.2 },
    { name: 'Rotterdam', lon: 4.5,   lat: 51.9 },
    { name: 'Sydney',    lon: 151.2, lat: -33.9 },
  ];

  const toVec = (lon, lat) => {
    const la = lat * RAD, lo = lon * RAD;
    return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
  };

  let size = 0, R = 0, cx = 0, cy = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = holder.clientWidth;
    canvas.width = canvas.height = size * dpr;
    canvas.style.width = canvas.style.height = size + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = size * 0.44;
    cx = cy = size / 2;
  }

  // หมุนจุดให้ศูนย์กลางมองที่ (lon0, lat0) แล้วฉายแบบ orthographic
  function project(v, lon0, lat0) {
    const l0 = lon0 * RAD, p0 = lat0 * RAD;
    const x1 = v[0] * Math.cos(l0) - v[2] * Math.sin(l0);
    const z1 = v[0] * Math.sin(l0) + v[2] * Math.cos(l0);
    const y2 = v[1] * Math.cos(p0) - z1 * Math.sin(p0);
    const z2 = v[1] * Math.sin(p0) + z1 * Math.cos(p0);
    return { x: cx + x1 * R, y: cy - y2 * R, z: z2 };
  }

  function arcPoint(a, b, t, lift) {
    const dot = Math.max(-1, Math.min(1, a[0]*b[0] + a[1]*b[1] + a[2]*b[2]));
    const om = Math.acos(dot), s = Math.sin(om) || 1;
    const k1 = Math.sin((1 - t) * om) / s, k2 = Math.sin(t * om) / s;
    const p = [k1*a[0] + k2*b[0], k1*a[1] + k2*b[1], k1*a[2] + k2*b[2]];
    const h = 1 + lift * Math.sin(Math.PI * t) * Math.min(om, 1.6);
    return { base: p, lifted: [p[0]*h, p[1]*h, p[2]*h] };
  }

  const hubVec = toVec(HUB.lon, HUB.lat);
  const routes = PORTS.map((p, i) => ({ port: p, vec: toVec(p.lon, p.lat), phase: i * 0.7 }));

  function draw(time) {
    const t = time / 1000;
    const lon0 = reduceMotion ? 75 : 78 + 38 * Math.sin(t * 0.12);
    const lat0 = 18;
    ctx.clearRect(0, 0, size, size);

    // ทรงกลม
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, 'rgba(20,52,84,.55)');
    g.addColorStop(1, 'rgba(4,16,30,.85)');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(${GOLD},.35)`; ctx.stroke();

    // เส้นละติจูด/ลองจิจูด
    ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(120,170,220,.10)';
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath(); let pen = false;
      for (let lat = -90; lat <= 90; lat += 5) {
        const p = project(toVec(lon, lat), lon0, lat0);
        if (p.z > 0) { pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; } else pen = false;
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath(); let pen = false;
      for (let lon = -180; lon <= 180; lon += 5) {
        const p = project(toVec(lon, lat), lon0, lat0);
        if (p.z > 0) { pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; } else pen = false;
      }
      ctx.stroke();
    }

    // แผ่นดิน (จุด)
    for (const d of dots) {
      const p = project(toVec(d[0], d[1]), lon0, lat0);
      if (p.z <= 0) continue;
      ctx.fillStyle = `rgba(150,195,235,${0.18 + p.z * 0.34})`;
      ctx.fillRect(p.x - 0.9, p.y - 0.9, 1.8, 1.8);
    }

    // เส้นทางขนส่ง
    const hub = project(hubVec, lon0, lat0);
    for (const r of routes) {
      const steps = 48;
      ctx.beginPath(); let pen = false;
      for (let i = 0; i <= steps; i++) {
        const q = arcPoint(hubVec, r.vec, i / steps, 0.22);
        const pp = project(q.lifted, lon0, lat0);
        const vis = project(q.base, lon0, lat0).z > -0.05;
        if (vis) { pen ? ctx.lineTo(pp.x, pp.y) : ctx.moveTo(pp.x, pp.y); pen = true; } else pen = false;
      }
      ctx.lineWidth = 1.3; ctx.strokeStyle = `rgba(${GOLD},.55)`; ctx.stroke();

      // จุดสินค้าวิ่งตามเส้นทาง
      const prog = ((t * 0.16 + r.phase) % 1);
      const q = arcPoint(hubVec, r.vec, prog, 0.22);
      if (project(q.base, lon0, lat0).z > 0) {
        const pp = project(q.lifted, lon0, lat0);
        ctx.beginPath(); ctx.arc(pp.x, pp.y, 5, 0, 7);
        ctx.fillStyle = `rgba(${GOLD},.18)`; ctx.fill();
        ctx.beginPath(); ctx.arc(pp.x, pp.y, 2.2, 0, 7);
        ctx.fillStyle = '#ffe9a8'; ctx.fill();
      }

      // ปลายทาง
      const e = project(r.vec, lon0, lat0);
      if (e.z > 0.05) {
        ctx.beginPath(); ctx.arc(e.x, e.y, 3, 0, 7);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.font = '600 11px Sarabun, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillText(r.port.name, e.x + 7, e.y + 3);
      }
    }

    // ฮับกรุงเทพฯ (วงพัลส์)
    if (hub.z > 0) {
      const pulse = (t * 0.8) % 1;
      ctx.beginPath(); ctx.arc(hub.x, hub.y, 4 + pulse * 16, 0, 7);
      ctx.strokeStyle = `rgba(${GOLD},${0.6 * (1 - pulse)})`; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(hub.x, hub.y, 4.5, 0, 7);
      ctx.fillStyle = '#c9a84c'; ctx.fill();
      ctx.font = '800 12px Sarabun, sans-serif';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('BANGKOK · PIT HUB', hub.x + 10, hub.y - 8);
    }
  }

  let running = false, rafId = 0;
  function loop(ts) { draw(ts); if (running && !reduceMotion) rafId = requestAnimationFrame(loop); }
  function start() { if (running) return; running = true; rafId = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(rafId); }

  resize();
  draw(0);
  window.addEventListener('resize', () => { resize(); draw(performance.now()); });

  if (!reduceMotion && 'IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? start() : stop())), { threshold: 0.05 })
      .observe(document.getElementById('home') || holder);
  } else if (!reduceMotion) {
    start();
  }
})();
