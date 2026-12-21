/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-20 | 大模型：DeepSeek-V4.1-Flash
 * 说明：首页 canvas 背景动画 + 服务端连通性检查
 */

(function () {
  var zym_canvas = document.getElementById('zym_canvas');
  var zym_ctx = zym_canvas.getContext('2d');
  var zym_particles = [];
  var zym_colors = ['#4fd1ff', '#9b8cff', '#ff7ac6'];
  var zym_width = 0;
  var zym_height = 0;
  var zym_link_dist = 130;

  function zym_resize() {
    var zym_dpr = window.devicePixelRatio || 1;
    zym_width = window.innerWidth;
    zym_height = window.innerHeight;
    zym_canvas.width = zym_width * zym_dpr;
    zym_canvas.height = zym_height * zym_dpr;
    zym_ctx.setTransform(zym_dpr, 0, 0, zym_dpr, 0, 0);
    zym_buildParticles();
  }

  function zym_buildParticles() {
    var zym_count = Math.min(110, Math.round((zym_width * zym_height) / 14000));
    zym_particles = [];
    for (var zym_i = 0; zym_i < zym_count; zym_i++) {
      zym_particles.push({
        x: Math.random() * zym_width,
        y: Math.random() * zym_height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        r: Math.random() * 1.8 + 0.8,
        color: zym_colors[zym_i % zym_colors.length]
      });
    }
  }

  function zym_draw() {
    zym_ctx.clearRect(0, 0, zym_width, zym_height);

    for (var zym_i = 0; zym_i < zym_particles.length; zym_i++) {
      var zym_p = zym_particles[zym_i];
      zym_p.x += zym_p.vx;
      zym_p.y += zym_p.vy;

      if (zym_p.x < 0 || zym_p.x > zym_width) zym_p.vx *= -1;
      if (zym_p.y < 0 || zym_p.y > zym_height) zym_p.vy *= -1;

      zym_ctx.beginPath();
      zym_ctx.arc(zym_p.x, zym_p.y, zym_p.r, 0, Math.PI * 2);
      zym_ctx.fillStyle = zym_p.color;
      zym_ctx.globalAlpha = 0.75;
      zym_ctx.fill();
    }

    zym_ctx.globalAlpha = 1;
    zym_ctx.lineWidth = 1;
    for (var zym_a = 0; zym_a < zym_particles.length; zym_a++) {
      for (var zym_b = zym_a + 1; zym_b < zym_particles.length; zym_b++) {
        var zym_dx = zym_particles[zym_a].x - zym_particles[zym_b].x;
        var zym_dy = zym_particles[zym_a].y - zym_particles[zym_b].y;
        var zym_dist = Math.sqrt(zym_dx * zym_dx + zym_dy * zym_dy);
        if (zym_dist < zym_link_dist) {
          zym_ctx.beginPath();
          zym_ctx.moveTo(zym_particles[zym_a].x, zym_particles[zym_a].y);
          zym_ctx.lineTo(zym_particles[zym_b].x, zym_particles[zym_b].y);
          zym_ctx.strokeStyle = 'rgba(120, 170, 255, ' + (0.18 * (1 - zym_dist / zym_link_dist)).toFixed(3) + ')';
          zym_ctx.stroke();
        }
      }
    }

    window.requestAnimationFrame(zym_draw);
  }

  window.addEventListener('resize', zym_resize);
  zym_resize();
  window.requestAnimationFrame(zym_draw);

  fetch('/api/health')
    .then(function (zym_res) {
      return zym_res.json();
    })
    .then(function (zym_data) {
      console.log('[zym] 服务端响应:', zym_data);
    })
    .catch(function (zym_err) {
      console.error('[zym] 服务端连接失败:', zym_err);
    });
})();
