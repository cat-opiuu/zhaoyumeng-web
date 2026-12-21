/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-20 | 大模型：DeepSeek-V4.1-Flash
 * 说明：数据库连接测试页交互，服务端数据与错误输出到控制台
 */

(function () {
  var zym_form = document.getElementById('zym_db_form');
  var zym_userInput = document.getElementById('zym_db_user');
  var zym_passwordInput = document.getElementById('zym_db_password');
  var zym_submit = document.getElementById('zym_db_submit');
  var zym_status = document.getElementById('zym_db_status');
  var zym_result = document.getElementById('zym_db_result');
  var zym_version = document.getElementById('zym_db_version');
  var zym_count = document.getElementById('zym_db_count');

  function zym_setStatus(zym_text, zym_type) {
    zym_status.textContent = zym_text;
    zym_status.className = 'zym_db_status' + (zym_type ? ' zym_db_status_' + zym_type : '');
  }

  // 读取后端 .env 中的默认连接账号
  fetch('/api/database/default')
    .then(function (zym_res) {
      return zym_res.json();
    })
    .then(function (zym_data) {
      console.log('[zym] 默认连接信息:', zym_data);
      if (zym_data.code === 0 && zym_data.data) {
        zym_userInput.value = zym_data.data.zym_user || 'root';
        zym_passwordInput.value = zym_data.data.zym_password || '';
      }
    })
    .catch(function (zym_err) {
      console.error('[zym] 获取默认连接信息失败:', zym_err);
      zym_setStatus('无法获取默认账号，请手动输入用户名与密码', 'error');
    });

  zym_form.addEventListener('submit', function (zym_event) {
    zym_event.preventDefault();

    var zym_user = zym_userInput.value.trim();
    var zym_password = zym_passwordInput.value;

    if (!zym_user) {
      zym_setStatus('请输入用户名', 'error');
      return;
    }

    zym_submit.disabled = true;
    zym_result.hidden = true;
    zym_setStatus('正在连接数据库...', 'loading');

    fetch('/api/database/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zym_user: zym_user, zym_password: zym_password })
    })
      .then(function (zym_res) {
        return zym_res.json();
      })
      .then(function (zym_data) {
        console.log('[zym] 数据库连接结果:', zym_data);

        if (zym_data.code === 0 && zym_data.data) {
          zym_setStatus(zym_data.msg, 'success');
          zym_version.textContent = zym_data.data.zym_version || '-';
          zym_count.textContent = (zym_data.data.zym_databases || []).length + ' 个';
          zym_result.hidden = false;
        } else {
          zym_setStatus(zym_data.msg || '连接失败', 'error');
        }
      })
      .catch(function (zym_err) {
        console.error('[zym] 数据库连接请求失败:', zym_err);
        zym_setStatus('请求失败，请确认后端服务已启动', 'error');
      })
      .then(function () {
        zym_submit.disabled = false;
      });
  });
})();
