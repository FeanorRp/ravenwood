// Animations : poussiere doree + livres qui bougent (toujours actives, choix du proprietaire du site).
(function () {
  "use strict";

  // Poussiere doree : quelques particules qui montent lentement en scintillant.
  var c = document.createElement("canvas");
  c.id = "dust";
  document.body.appendChild(c);
  var dust = "255,226,150";
  function readDust() { var v = getComputedStyle(document.documentElement).getPropertyValue("--dust").trim(); dust = v || "255,226,150"; }
  readDust(); addEventListener("rw-palette", readDust);
  var ctx = c.getContext("2d"), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), P = [];
  function size() { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function spawn(y) {
    return { x: Math.random() * W, y: y === undefined ? Math.random() * H : y, r: .6 + Math.random() * 1.6,
             vy: .12 + Math.random() * .35, vx: (Math.random() - .5) * .15, ph: Math.random() * 6.28, sp: .01 + Math.random() * .03 };
  }
  size();
  for (var i = 0; i < 46; i++) P.push(spawn());
  addEventListener("resize", size);
  function tick() {
    if (!document.hidden && !document.documentElement.classList.contains("rw-calme")) {
      ctx.clearRect(0, 0, W, H);
      P.forEach(function (p, k) {
        p.y -= p.vy; p.x += p.vx + Math.sin(p.ph) * .12; p.ph += p.sp;
        if (p.y < -10) P[k] = spawn(H + 10);
        var a = .25 + .35 * (1 + Math.sin(p.ph * 2)) / 2;
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        g.addColorStop(0, "rgba(" + dust + "," + a + ")");
        g.addColorStop(1, "rgba(" + dust + ",0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, 6.283); ctx.fill();
      });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // De temps en temps, un livre bouge sur son etagere.
  setInterval(function () {
    var books = document.querySelectorAll(".book");
    if (!books.length || document.hidden || document.documentElement.classList.contains("rw-calme")) return;
    var b = books[Math.floor(Math.random() * books.length)];
    b.classList.remove("nudge"); void b.offsetWidth; b.classList.add("nudge");
    setTimeout(function () { b.classList.remove("nudge"); }, 1200);
  }, 2600);
})();
