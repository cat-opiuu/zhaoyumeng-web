/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-25 | 大模型：DeepSeek-V4.1-Flash
 * 说明：图像识别页面交互：选择/预览图片、调用识别接口、控制台输出收发数据
 */

(function () {
  var zym_drop = document.getElementById('zym_vision_drop');
  var zym_file_input = document.getElementById('zym_vision_file');
  var zym_empty = document.getElementById('zym_vision_empty');
  var zym_preview = document.getElementById('zym_vision_preview');
  var zym_btn = document.getElementById('zym_vision_btn');
  var zym_reset = document.getElementById('zym_vision_reset');
  var zym_status = document.getElementById('zym_vision_status');
  var zym_result = document.getElementById('zym_vision_result');
  var zym_usage = document.getElementById('zym_vision_usage');
  var zym_model_badge = document.getElementById('zym_vision_model');
  var zym_current_file = null;
  var zym_preview_url = '';
  var zym_busy = false;

  function zym_set_status(zym_text, zym_type) {
    zym_status.textContent = zym_text;
    zym_status.className = 'zym_vision_status' + (zym_type ? ' zym_vision_status_' + zym_type : '');
  }

  // 接口地址错误时给出明确提示
  function zym_check_origin(zym_http_status) {
    if (window.location.protocol !== 'http:' || window.location.port !== '8219') {
      return '接口地址不正确（HTTP ' + zym_http_status + '）：请通过 http://localhost:8219/vision.html 打开本页';
    }
    return '接口返回异常（HTTP ' + zym_http_status + '），请确认后端已启动';
  }

  async function zym_read_json(zym_res) {
    var zym_text = await zym_res.text();
    try {
      return JSON.parse(zym_text);
    } catch (zym_err) {
      throw new Error(zym_check_origin(zym_res.status));
    }
  }

  // 加载视觉模型信息
  async function zym_load_info() {
    try {
      var zym_res = await fetch('/api/vision/info');
      var zym_data = await zym_read_json(zym_res);
      console.log('[zym][Vision] 识别配置:', zym_data);
      if (zym_data.code === 0) {
        zym_model_badge.textContent = zym_data.data.zym_model;
      }
    } catch (zym_err) {
      console.error('[zym][Vision] 获取识别配置失败:', zym_err.message);
    }
  }

  // 选择图片后预览
  function zym_pick_file(zym_file) {
    if (!zym_file) {
      return;
    }
    if (zym_file.type.indexOf('image/') !== 0) {
      zym_set_status('请选择图片文件', 'err');
      return;
    }
    if (zym_file.size > 5 * 1024 * 1024) {
      zym_set_status('图片不能超过 5MB', 'err');
      return;
    }

    zym_current_file = zym_file;
    if (zym_preview_url) {
      URL.revokeObjectURL(zym_preview_url);
    }
    zym_preview_url = URL.createObjectURL(zym_file);
    zym_preview.src = zym_preview_url;
    zym_preview.hidden = false;
    zym_empty.hidden = true;
    zym_btn.disabled = false;
    zym_reset.disabled = false;
    zym_result.innerHTML = '<p class="zym_vision_placeholder">图片已就绪，点击「开始识别」生成描述。</p>';
    zym_usage.textContent = '';
    zym_set_status('已选择：' + zym_file.name + '（' + (zym_file.size / 1024).toFixed(1) + ' KB）', 'ok');
    console.log('[zym][Vision] 已选择图片:', zym_file.name, zym_file.type, zym_file.size);
  }

  // 重置选择
  function zym_reset_pick() {
    zym_current_file = null;
    if (zym_preview_url) {
      URL.revokeObjectURL(zym_preview_url);
      zym_preview_url = '';
    }
    zym_preview.removeAttribute('src');
    zym_preview.hidden = true;
    zym_empty.hidden = false;
    zym_btn.disabled = true;
    zym_reset.disabled = true;
    zym_result.innerHTML = '<p class="zym_vision_placeholder">上传图片后点击「开始识别」，这里会显示图片描述。</p>';
    zym_usage.textContent = '';
    zym_set_status('', '');
  }

  // 调用识别接口
  async function zym_describe() {
    if (!zym_current_file || zym_busy) {
      return;
    }

    zym_busy = true;
    zym_btn.disabled = true;
    zym_reset.disabled = true;
    zym_set_status('正在识别图片，请稍候...', '');
    zym_result.innerHTML = '<p class="zym_vision_result_loading">正在让视觉模型分析图片...</p>';
    zym_usage.textContent = '';

    var zym_form_data = new FormData();
    zym_form_data.append('zym_image', zym_current_file);
    console.log('[zym][Vision] 发送给后端的文件:', zym_current_file.name, zym_current_file.size);

    try {
      var zym_res = await fetch('/api/vision/describe', {
        method: 'POST',
        body: zym_form_data
      });
      var zym_data = await zym_read_json(zym_res);
      console.log('[zym][Vision] 接口返回数据:', zym_data);

      if (zym_data.code !== 0) {
        throw new Error(zym_data.msg || '识别失败');
      }

      zym_result.textContent = zym_data.data.zym_description;
      console.log('[zym][Vision] 接收自大模型的描述:', zym_data.data.zym_description);
      if (zym_data.data.zym_usage) {
        zym_usage.textContent = '模型：' + zym_data.data.zym_model +
          ' · tokens：' + zym_data.data.zym_usage.total_tokens;
      } else {
        zym_usage.textContent = '模型：' + zym_data.data.zym_model;
      }
      zym_set_status('识别完成', 'ok');
    } catch (zym_err) {
      console.error('[zym][Vision] 识别失败:', zym_err.message);
      zym_result.innerHTML = '<p class="zym_vision_placeholder">识别失败，请重试。</p>';
      zym_set_status(zym_err.message, 'err');
    } finally {
      zym_busy = false;
      zym_btn.disabled = !zym_current_file;
      zym_reset.disabled = !zym_current_file;
    }
  }

  // 事件绑定
  zym_drop.addEventListener('click', function () {
    zym_file_input.click();
  });

  zym_file_input.addEventListener('change', function () {
    if (zym_file_input.files && zym_file_input.files[0]) {
      zym_pick_file(zym_file_input.files[0]);
      zym_file_input.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach(function (zym_event_name) {
    zym_drop.addEventListener(zym_event_name, function (zym_event) {
      zym_event.preventDefault();
      zym_drop.classList.add('zym_vision_drag');
    });
  });

  ['dragleave', 'drop'].forEach(function (zym_event_name) {
    zym_drop.addEventListener(zym_event_name, function (zym_event) {
      zym_event.preventDefault();
      zym_drop.classList.remove('zym_vision_drag');
    });
  });

  zym_drop.addEventListener('drop', function (zym_event) {
    var zym_file = zym_event.dataTransfer && zym_event.dataTransfer.files && zym_event.dataTransfer.files[0];
    if (zym_file) {
      zym_pick_file(zym_file);
    }
  });

  zym_btn.addEventListener('click', zym_describe);
  zym_reset.addEventListener('click', zym_reset_pick);

  zym_load_info();
})();
