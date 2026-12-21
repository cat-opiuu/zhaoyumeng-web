/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-25 | 大模型：DeepSeek-V4.1-Flash
 * 说明：语音识别页面交互：上传/录音、调用识别接口、控制台输出收发数据
 */

(function () {
  var zym_drop = document.getElementById('zym_asr_drop');
  var zym_file_input = document.getElementById('zym_asr_file');
  var zym_fileinfo = document.getElementById('zym_asr_fileinfo');
  var zym_record_btn = document.getElementById('zym_asr_record');
  var zym_timer = document.getElementById('zym_asr_timer');
  var zym_record_tip = document.getElementById('zym_asr_record_tip');
  var zym_btn = document.getElementById('zym_asr_btn');
  var zym_reset = document.getElementById('zym_asr_reset');
  var zym_status = document.getElementById('zym_asr_status');
  var zym_result = document.getElementById('zym_asr_result');
  var zym_usage = document.getElementById('zym_asr_usage');
  var zym_copy = document.getElementById('zym_asr_copy');
  var zym_model_badge = document.getElementById('zym_asr_model');
  var zym_current_file = null;
  var zym_audio_url = '';
  var zym_recorder = null;
  var zym_recording = false;
  var zym_timer_id = 0;
  var zym_seconds = 0;
  var zym_busy = false;

  function zym_set_status(zym_text, zym_type) {
    zym_status.textContent = zym_text;
    zym_status.className = 'zym_asr_status' + (zym_type ? ' zym_asr_status_' + zym_type : '');
  }

  function zym_check_origin(zym_http_status) {
    if (window.location.protocol !== 'http:' || window.location.port !== '8219') {
      return '接口地址不正确（HTTP ' + zym_http_status + '）：请通过 http://localhost:8219/asr.html 打开本页';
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

  async function zym_load_info() {
    try {
      var zym_res = await fetch('/api/asr/info');
      var zym_data = await zym_read_json(zym_res);
      console.log('[zym][ASR] 识别配置:', zym_data);
      if (zym_data.code === 0) {
        zym_model_badge.textContent = zym_data.data.zym_model;
      }
    } catch (zym_err) {
      console.error('[zym][ASR] 获取识别配置失败:', zym_err.message);
    }
  }

  // 显示当前音频信息与播放器
  function zym_show_audio(zym_file, zym_url) {
    zym_fileinfo.innerHTML = '';
    var zym_label = document.createElement('p');
    zym_label.textContent = '当前音频：' + zym_file.name + '（' + (zym_file.size / 1024).toFixed(1) + ' KB）';
    zym_fileinfo.appendChild(zym_label);

    var zym_audio = document.createElement('audio');
    zym_audio.controls = true;
    zym_audio.src = zym_url;
    zym_audio.style.width = '100%';
    zym_audio.style.marginTop = '8px';
    zym_fileinfo.appendChild(zym_audio);
  }

  // 选中音频文件
  function zym_pick_file(zym_file) {
    if (!zym_file) {
      return;
    }
    if (zym_file.type.indexOf('audio/') !== 0 && !/\.(wav|mp3|m4a|aac|webm|ogg|flac)$/i.test(zym_file.name)) {
      zym_set_status('请选择音频文件', 'err');
      return;
    }
    if (zym_file.size > 10 * 1024 * 1024) {
      zym_set_status('音频不能超过 10MB', 'err');
      return;
    }

    zym_current_file = zym_file;
    if (zym_audio_url) {
      URL.revokeObjectURL(zym_audio_url);
    }
    zym_audio_url = URL.createObjectURL(zym_file);
    zym_show_audio(zym_file, zym_audio_url);
    zym_btn.disabled = false;
    zym_reset.disabled = false;
    zym_result.innerHTML = '<p class="zym_asr_placeholder">音频已就绪，点击「开始识别」转写为文字。</p>';
    zym_usage.textContent = '';
    zym_copy.disabled = true;
    zym_set_status('已选择音频：' + zym_file.name, 'ok');
    console.log('[zym][ASR] 已选择音频:', zym_file.name, zym_file.type, zym_file.size);
  }

  // 清除
  function zym_reset_all() {
    zym_current_file = null;
    if (zym_audio_url) {
      URL.revokeObjectURL(zym_audio_url);
      zym_audio_url = '';
    }
    zym_fileinfo.textContent = '尚未选择音频';
    zym_btn.disabled = true;
    zym_reset.disabled = true;
    zym_result.innerHTML = '<p class="zym_asr_placeholder">上传或录制语音后点击「开始识别」，这里会显示转写文字。</p>';
    zym_usage.textContent = '';
    zym_copy.disabled = true;
    zym_set_status('', '');
  }

  // 录音计时
  function zym_start_timer() {
    zym_seconds = 0;
    zym_timer.textContent = '00:00';
    zym_timer_id = window.setInterval(function () {
      zym_seconds++;
      var zym_mm = String(Math.floor(zym_seconds / 60)).padStart(2, '0');
      var zym_ss = String(zym_seconds % 60).padStart(2, '0');
      zym_timer.textContent = zym_mm + ':' + zym_ss;
    }, 1000);
  }

  function zym_stop_timer() {
    if (zym_timer_id) {
      window.clearInterval(zym_timer_id);
      zym_timer_id = 0;
    }
  }

  // 开始/停止录音
  async function zym_toggle_record() {
    if (zym_recording) {
      if (zym_recorder && zym_recorder.state !== 'inactive') {
        zym_recorder.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      zym_set_status('当前浏览器不支持录音，请改用上传音频文件', 'err');
      return;
    }

    try {
      var zym_stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      var zym_chunks = [];
      zym_recorder = new MediaRecorder(zym_stream);

      zym_recorder.ondataavailable = function (zym_event) {
        if (zym_event.data && zym_event.data.size > 0) {
          zym_chunks.push(zym_event.data);
        }
      };

      zym_recorder.onstop = function () {
        zym_stream.getTracks().forEach(function (zym_track) {
          zym_track.stop();
        });
        zym_stop_timer();
        zym_recording = false;
        zym_record_btn.textContent = '开始录音';
        zym_record_btn.classList.remove('zym_asr_recording');
        zym_record_tip.textContent = '录制完成，可点击「开始识别」';

        var zym_blob = new Blob(zym_chunks, { type: zym_recorder.mimeType || 'audio/webm' });
        var zym_ext = zym_blob.type.indexOf('ogg') !== -1 ? 'ogg' : 'webm';
        var zym_name = 'zym_record_' + Date.now() + '.' + zym_ext;
        var zym_file = new File([zym_blob], zym_name, { type: zym_blob.type });
        console.log('[zym][ASR] 录音完成:', zym_name, zym_blob.size, zym_blob.type);
        zym_pick_file(zym_file);
      };

      zym_recorder.start();
      zym_recording = true;
      zym_record_btn.textContent = '停止录音';
      zym_record_btn.classList.add('zym_asr_recording');
      zym_record_tip.textContent = '正在录音，再次点击停止';
      zym_set_status('正在录音...', '');
      zym_start_timer();
      console.log('[zym][ASR] 开始录音');
    } catch (zym_err) {
      console.error('[zym][ASR] 录音失败:', zym_err.message);
      zym_set_status('无法访问麦克风：' + zym_err.message, 'err');
    }
  }

  // 调用识别接口
  async function zym_transcribe() {
    if (!zym_current_file || zym_busy) {
      return;
    }

    zym_busy = true;
    zym_btn.disabled = true;
    zym_reset.disabled = true;
    zym_set_status('正在识别语音，请稍候...', '');
    zym_result.innerHTML = '<p class="zym_asr_result_loading">正在调用七牛云语音识别模型...</p>';
    zym_usage.textContent = '';

    var zym_form_data = new FormData();
    zym_form_data.append('zym_audio', zym_current_file);
    console.log('[zym][ASR] 发送给后端的文件:', zym_current_file.name, zym_current_file.size);

    try {
      var zym_res = await fetch('/api/asr/transcribe', {
        method: 'POST',
        body: zym_form_data
      });
      var zym_data = await zym_read_json(zym_res);
      console.log('[zym][ASR] 接口返回数据:', zym_data);

      if (zym_data.code !== 0) {
        throw new Error(zym_data.msg || '识别失败');
      }

      zym_result.textContent = zym_data.data.zym_text;
      console.log('[zym][ASR] 接收自大模型的文字:', zym_data.data.zym_text);
      if (zym_data.data.zym_usage) {
        zym_usage.textContent = '模型：' + zym_data.data.zym_model + ' · 音频时长：' + zym_data.data.zym_usage.seconds + ' 秒';
      } else {
        zym_usage.textContent = '模型：' + zym_data.data.zym_model;
      }
      zym_copy.disabled = false;
      zym_set_status('识别完成', 'ok');
    } catch (zym_err) {
      console.error('[zym][ASR] 识别失败:', zym_err.message);
      zym_result.innerHTML = '<p class="zym_asr_placeholder">识别失败，请重试。</p>';
      zym_set_status(zym_err.message, 'err');
    } finally {
      zym_busy = false;
      zym_btn.disabled = !zym_current_file;
      zym_reset.disabled = !zym_current_file;
    }
  }

  // 复制文字
  async function zym_copy_text() {
    var zym_text = zym_result.textContent || '';
    if (!zym_text) {
      return;
    }
    try {
      await navigator.clipboard.writeText(zym_text);
      zym_set_status('文字已复制到剪贴板', 'ok');
    } catch (zym_err) {
      zym_set_status('复制失败，请手动选择文字复制', 'err');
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
      zym_drop.classList.add('zym_asr_drag');
    });
  });

  ['dragleave', 'drop'].forEach(function (zym_event_name) {
    zym_drop.addEventListener(zym_event_name, function (zym_event) {
      zym_event.preventDefault();
      zym_drop.classList.remove('zym_asr_drag');
    });
  });

  zym_drop.addEventListener('drop', function (zym_event) {
    var zym_file = zym_event.dataTransfer && zym_event.dataTransfer.files && zym_event.dataTransfer.files[0];
    if (zym_file) {
      zym_pick_file(zym_file);
    }
  });

  zym_record_btn.addEventListener('click', zym_toggle_record);
  zym_btn.addEventListener('click', zym_transcribe);
  zym_reset.addEventListener('click', zym_reset_all);
  zym_copy.addEventListener('click', zym_copy_text);

  zym_load_info();
})();
