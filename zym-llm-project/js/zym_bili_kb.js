/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-12-02 | 大模型：DeepSeek-V4.1-Flash
 * 说明：酷狗音乐知识库移动端交互：文件抽屉、上传/删除、列表加载、流式问答与控制台日志
 */

(function () {
  var zym_upload_box = document.getElementById('zym_kb_upload');
  var zym_file_input = document.getElementById('zym_kb_file');
  var zym_upload_status = document.getElementById('zym_kb_upload_status');
  var zym_progress = document.getElementById('zym_kb_progress');
  var zym_progress_bar = document.getElementById('zym_kb_progress_bar');
  var zym_files_box = document.getElementById('zym_kb_files');
  var zym_count = document.getElementById('zym_kb_count');
  var zym_model_badge = document.getElementById('zym_kb_model');
  var zym_messages = document.getElementById('zym_kb_messages');
  var zym_quick = document.getElementById('zym_kb_quick');
  var zym_form = document.getElementById('zym_kb_form');
  var zym_input = document.getElementById('zym_kb_input');
  var zym_send = document.getElementById('zym_kb_send');
  var zym_tip = document.getElementById('zym_kb_tip');
  var zym_menu_btn = document.getElementById('zym_kb_menu');
  var zym_drawer = document.getElementById('zym_kb_drawer');
  var zym_mask = document.getElementById('zym_kb_mask');
  var zym_close_btn = document.getElementById('zym_kb_close');
  var zym_busy = false;

  // 接口地址错误时给出明确提示，避免把纯文本响应当 JSON 解析
  function zym_check_origin(zym_status) {
    var zym_port = window.location.port;
    if (window.location.protocol !== 'http:' || zym_port !== '8219') {
      return '接口地址不正确（HTTP ' + zym_status + '）：请通过 http://localhost:8219/bili-kb.html 打开本页，不要用静态预览服务或双击文件';
    }
    return '接口返回异常（HTTP ' + zym_status + '），请确认后端已启动';
  }

  // 读取 JSON 响应，兼容静态服务器返回纯文本的情况
  async function zym_read_json(zym_res) {
    var zym_text = await zym_res.text();
    try {
      return JSON.parse(zym_text);
    } catch (zym_err) {
      throw new Error(zym_check_origin(zym_res.status));
    }
  }

  // 文件大小格式化
  function zym_format_size(zym_bytes) {
    if (zym_bytes < 1024) {
      return zym_bytes + ' B';
    }
    if (zym_bytes < 1024 * 1024) {
      return (zym_bytes / 1024).toFixed(1) + ' KB';
    }
    return (zym_bytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  // 上传状态提示
  function zym_set_upload_status(zym_text, zym_type) {
    zym_upload_status.textContent = zym_text;
    zym_upload_status.className = 'zym_kb_status' + (zym_type ? ' zym_kb_status_' + zym_type : '');
  }

  // 上传进度条：显示、更新与隐藏
  function zym_set_progress(zym_percent) {
    if (!zym_progress || !zym_progress_bar) {
      return;
    }
    if (zym_percent === null) {
      zym_progress.hidden = true;
      zym_progress_bar.style.width = '0';
      return;
    }
    zym_progress.hidden = false;
    zym_progress_bar.style.width = zym_percent + '%';
  }

  // 追加一条消息气泡
  function zym_append_message(zym_role, zym_text) {
    var zym_msg = document.createElement('div');
    zym_msg.className = 'zym_kb_msg ' + (zym_role === 'user' ? 'zym_kb_msg_user' : 'zym_kb_msg_bot');
    var zym_bubble = document.createElement('div');
    zym_bubble.className = 'zym_kb_bubble';
    zym_bubble.textContent = zym_text || '';
    zym_msg.appendChild(zym_bubble);
    zym_messages.appendChild(zym_msg);
    zym_messages.scrollTop = zym_messages.scrollHeight;
    return zym_bubble;
  }

  // 渲染来源标签
  function zym_render_sources(zym_bubble, zym_sources) {
    if (!zym_sources || zym_sources.length === 0) {
      return;
    }
    var zym_box = document.createElement('div');
    zym_box.className = 'zym_kb_sources';
    zym_sources.forEach(function (zym_item) {
      var zym_tag = document.createElement('span');
      zym_tag.className = 'zym_kb_source';
      zym_tag.textContent = '来源：' + zym_item.zym_name;
      zym_tag.title = zym_item.zym_snippet || '';
      zym_box.appendChild(zym_tag);
    });
    zym_bubble.parentNode.appendChild(zym_box);
  }

  // 加载知识库文件列表
  async function zym_load_files() {
    try {
      console.log('[zym][KugouKB] 请求文件列表: GET /api/kugou-kb/files');
      var zym_res = await fetch('/api/kugou-kb/files');
      var zym_data = await zym_read_json(zym_res);
      console.log('[zym][KugouKB] 文件列表接口返回:', zym_res.status, zym_data);

      if (zym_data.code !== 0) {
        throw new Error(zym_data.msg || '加载失败');
      }

      var zym_list = zym_data.data.zym_list || [];
      zym_files_box.innerHTML = '';

      if (zym_list.length === 0) {
        zym_files_box.innerHTML = '<p class="zym_kb_empty">知识库还是空的，先上传一个文件吧</p>';
      } else {
        zym_list.forEach(function (zym_file) {
          var zym_item = document.createElement('div');
          zym_item.className = 'zym_kb_file';

          var zym_ext = document.createElement('span');
          zym_ext.className = 'zym_kb_file_ext';
          zym_ext.textContent = (zym_file.zym_type || '').replace('.', '');

          var zym_main = document.createElement('div');
          zym_main.className = 'zym_kb_file_main';

          var zym_name = document.createElement('p');
          zym_name.className = 'zym_kb_file_name';
          zym_name.textContent = zym_file.zym_name;
          zym_name.title = zym_file.zym_name;

          var zym_meta = document.createElement('p');
          zym_meta.className = 'zym_kb_file_meta';
          zym_meta.textContent = zym_format_size(zym_file.zym_size) + ' · ' +
            (zym_file.zym_chunk_count > 0 ? '已解析 ' : '解析失败 ') + zym_file.zym_chunk_count +
            ' 个文本块 · ' + zym_file.zym_create_time;

          zym_main.appendChild(zym_name);
          zym_main.appendChild(zym_meta);

          var zym_del = document.createElement('button');
          zym_del.type = 'button';
          zym_del.className = 'zym_kb_file_del';
          zym_del.textContent = '删除';
          zym_del.addEventListener('click', function () {
            zym_delete_file(zym_file);
          });

          zym_item.appendChild(zym_ext);
          zym_item.appendChild(zym_main);
          zym_item.appendChild(zym_del);
          zym_files_box.appendChild(zym_item);
        });
      }

      zym_count.textContent = '共 ' + zym_data.data.zym_total + ' 个文件，' + zym_data.data.zym_chunk_total + ' 个文本块';
    } catch (zym_err) {
      console.error('[zym][KugouKB] 加载文件列表失败:', zym_err.message);
      zym_files_box.innerHTML = '<p class="zym_kb_empty">加载失败，请确认后端已启动</p>';
    }
  }

  // 加载模型信息
  async function zym_load_info() {
    try {
      console.log('[zym][KugouKB] 请求知识库配置: GET /api/kugou-kb/info');
      var zym_res = await fetch('/api/kugou-kb/info');
      var zym_data = await zym_res.json();
      console.log('[zym][KugouKB] 知识库配置:', zym_res.status, zym_data);
      if (zym_data.code === 0) {
        zym_model_badge.textContent = zym_data.data.zym_model;
      }
    } catch (zym_err) {
      console.error('[zym][KugouKB] 获取知识库配置失败:', zym_err.message);
    }
  }

  // 上传文件
  async function zym_upload_file(zym_file) {
    if (!zym_file) {
      return;
    }

    var zym_form_data = new FormData();
    zym_form_data.append('zym_file', zym_file);

    zym_set_upload_status('正在上传「' + zym_file.name + '」...', '');
    console.log('[zym][KugouKB] 上传请求: POST /api/kugou-kb/upload');
    console.log('[zym][KugouKB] 上传文件:', zym_file.name, zym_file.size);

    try {
      var zym_data = await zym_upload_with_progress(zym_form_data);
      console.log('[zym][KugouKB] 上传接口返回:', zym_data);

      if (zym_data.code !== 0) {
        throw new Error(zym_data.msg || '上传失败');
      }

      zym_set_upload_status(zym_data.msg, 'ok');
      zym_load_files();
    } catch (zym_err) {
      console.error('[zym][KugouKB] 上传失败:', zym_err.message);
      zym_set_upload_status(zym_err.message, 'err');
    }
  }

  // 使用 XMLHttpRequest 上传，展示上传进度与解析状态
  function zym_upload_with_progress(zym_form_data) {
    return new Promise(function (zym_resolve, zym_reject) {
      var zym_xhr = new XMLHttpRequest();
      zym_xhr.open('POST', '/api/kugou-kb/upload');

      zym_xhr.upload.onprogress = function (zym_event) {
        if (zym_event.lengthComputable) {
          var zym_percent = Math.round(zym_event.loaded / zym_event.total * 100);
          zym_set_progress(zym_percent);
          zym_set_upload_status('上传中 ' + zym_percent + '%...', '');
        }
      };

      zym_xhr.upload.onload = function () {
        zym_set_progress(100);
        zym_set_upload_status('上传完成，正在解析文本...', '');
      };

      zym_xhr.onload = function () {
        var zym_data = null;
        try {
          zym_data = JSON.parse(zym_xhr.responseText);
        } catch (zym_parse_err) {
          zym_reject(new Error(zym_check_origin(zym_xhr.status)));
          return;
        }
        console.log('[zym][KugouKB] 上传响应状态:', zym_xhr.status, zym_data);
        if (zym_xhr.status >= 200 && zym_xhr.status < 300 && zym_data.code === 0) {
          zym_set_progress(null);
          zym_resolve(zym_data);
        } else {
          zym_set_progress(null);
          zym_reject(new Error(zym_data.msg || ('上传失败（HTTP ' + zym_xhr.status + '）')));
        }
      };

      zym_xhr.onerror = function () {
        zym_set_progress(null);
        zym_reject(new Error('网络错误，请确认后端已在 http://localhost:8219 运行'));
      };

      zym_xhr.send(zym_form_data);
    });
  }

  // 删除文件
  async function zym_delete_file(zym_file) {
    if (!window.confirm('确定删除「' + zym_file.zym_name + '」？删除后该文件的文本块将不再参与回答。')) {
      return;
    }

    try {
      console.log('[zym][KugouKB] 删除请求: DELETE /api/kugou-kb/files/' + zym_file.zym_id);
      var zym_res = await fetch('/api/kugou-kb/files/' + zym_file.zym_id, { method: 'DELETE' });
      var zym_data = await zym_read_json(zym_res);
      console.log('[zym][KugouKB] 删除接口返回:', zym_res.status, zym_data);

      if (zym_data.code !== 0) {
        throw new Error(zym_data.msg || '删除失败');
      }

      zym_set_upload_status('已删除「' + zym_file.zym_name + '」', 'ok');
      zym_load_files();
    } catch (zym_err) {
      console.error('[zym][KugouKB] 删除失败:', zym_err.message);
      zym_set_upload_status(zym_err.message, 'err');
    }
  }

  // 提问并流式接收回答
  async function zym_ask(zym_question) {
    var zym_text = (zym_question || '').trim();
    if (!zym_text || zym_busy) {
      return;
    }

    zym_busy = true;
    zym_send.disabled = true;
    zym_tip.textContent = '正在检索知识库并生成回答...';

    zym_append_message('user', zym_text);
    zym_input.value = '';
    zym_input.style.height = 'auto';

    var zym_bubble = zym_append_message('bot', '');
    var zym_payload = { zym_question: zym_text };
    console.log('[zym][KugouKB] 提问请求: POST /api/kugou-kb/ask');
    console.log('[zym][KugouKB] 发送给后端的数据:', zym_payload);

    try {
      var zym_res = await fetch('/api/kugou-kb/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zym_payload)
      });
      console.log('[zym][KugouKB] 问答响应状态:', zym_res.status, zym_res.headers.get('content-type'));

      if (!zym_res.ok || !zym_res.body) {
        var zym_err_json = null;
        try {
          zym_err_json = await zym_read_json(zym_res);
        } catch (zym_read_err) {
          zym_err_json = { msg: zym_read_err.message };
        }
        console.error('[zym][KugouKB] 问答接口异常:', zym_res.status, zym_err_json);
        zym_bubble.parentNode.className = 'zym_kb_msg zym_kb_msg_err';
        zym_bubble.textContent = (zym_err_json && zym_err_json.msg) || ('问答服务暂时不可用（HTTP ' + zym_res.status + '）');
        return;
      }

      // 非流式 JSON 分支（知识库未命中时后端直接返回 JSON）
      var zym_content_type = zym_res.headers.get('content-type') || '';
      if (zym_content_type.indexOf('application/json') !== -1) {
        var zym_json = await zym_res.json();
        console.log('[zym][KugouKB] 后端直接返回:', zym_json);
        zym_bubble.textContent = (zym_json.data && zym_json.data.zym_answer) || zym_json.msg;
        return;
      }

      var zym_reader = zym_res.body.getReader();
      var zym_decoder = new TextDecoder('utf-8');
      var zym_buffer = '';
      var zym_raw = '';
      var zym_answer = '';

      while (true) {
        var zym_chunk = await zym_reader.read();
        if (zym_chunk.done) {
          break;
        }

        var zym_piece_text = zym_decoder.decode(zym_chunk.value, { stream: true });
        zym_raw += zym_piece_text;
        zym_buffer += zym_piece_text;
        var zym_lines = zym_buffer.split('\n');
        zym_buffer = zym_lines.pop();

        for (var zym_i = 0; zym_i < zym_lines.length; zym_i++) {
          var zym_line = zym_lines[zym_i].trim();
          if (!zym_line || zym_line.indexOf('data:') !== 0) {
            continue;
          }

          var zym_data_text = zym_line.slice(5).trim();
          if (!zym_data_text || zym_data_text === '[DONE]') {
            continue;
          }

          var zym_piece = null;
          try {
            zym_piece = JSON.parse(zym_data_text);
          } catch (zym_ignore) {
            continue;
          }

          if (zym_piece.zym_meta) {
            console.log('[zym][KugouKB] 检索来源:', zym_piece.zym_meta.zym_sources);
            console.log('[zym][KugouKB] 发送给大模型的数据（完整提示词）:', JSON.stringify(zym_piece.zym_meta.zym_prompt, null, 2));
            console.log('[zym][KugouKB] 本次使用模型:', zym_piece.zym_meta.zym_model);
            zym_render_sources(zym_bubble, zym_piece.zym_meta.zym_sources);
            continue;
          }

          var zym_delta = zym_piece.choices && zym_piece.choices[0] && zym_piece.choices[0].delta;
          if (zym_delta && zym_delta.content) {
            zym_answer += zym_delta.content;
            zym_bubble.textContent = zym_answer;
            zym_messages.scrollTop = zym_messages.scrollHeight;
          }
        }
      }

      console.log('[zym][KugouKB] 接收自大模型的数据（原始 SSE 长度）:', zym_raw.length);
      console.log('[zym][KugouKB] 接收自大模型的数据（完整回答）:', zym_answer);

      if (!zym_answer) {
        zym_bubble.textContent = '没有收到有效回答，请稍后重试。';
      }
    } catch (zym_err) {
      console.error('[zym][KugouKB] 问答失败:', zym_err.message);
      zym_bubble.parentNode.className = 'zym_kb_msg zym_kb_msg_err';
      zym_bubble.textContent = '请求失败：' + zym_err.message;
    } finally {
      zym_busy = false;
      zym_send.disabled = false;
      zym_tip.textContent = '回答仅依据知识库内容生成，引用来源会标注在回答下方';
    }
  }

  // 文件抽屉开关
  function zym_open_drawer() {
    zym_drawer.classList.add('zym_kb_drawer_open');
    zym_mask.classList.add('zym_kb_mask_show');
  }

  function zym_close_drawer() {
    zym_drawer.classList.remove('zym_kb_drawer_open');
    zym_mask.classList.remove('zym_kb_mask_show');
  }

  // 上传区交互
  zym_upload_box.addEventListener('click', function () {
    zym_file_input.click();
  });

  zym_file_input.addEventListener('change', function () {
    if (zym_file_input.files && zym_file_input.files[0]) {
      zym_upload_file(zym_file_input.files[0]);
      zym_file_input.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach(function (zym_event_name) {
    zym_upload_box.addEventListener(zym_event_name, function (zym_event) {
      zym_event.preventDefault();
      zym_upload_box.classList.add('zym_kb_upload_drag');
    });
  });

  ['dragleave', 'drop'].forEach(function (zym_event_name) {
    zym_upload_box.addEventListener(zym_event_name, function (zym_event) {
      zym_event.preventDefault();
      zym_upload_box.classList.remove('zym_kb_upload_drag');
    });
  });

  zym_upload_box.addEventListener('drop', function (zym_event) {
    var zym_file = zym_event.dataTransfer && zym_event.dataTransfer.files && zym_event.dataTransfer.files[0];
    if (zym_file) {
      zym_upload_file(zym_file);
    }
  });

  // 快捷问题
  zym_quick.addEventListener('click', function (zym_event) {
    var zym_button = zym_event.target.closest('[data-zym-question]');
    if (zym_button) {
      zym_ask(zym_button.getAttribute('data-zym-question'));
    }
  });

  // 输入框自适应高度 + Enter 发送
  zym_input.addEventListener('input', function () {
    zym_input.style.height = 'auto';
    zym_input.style.height = Math.min(zym_input.scrollHeight, 120) + 'px';
  });

  zym_input.addEventListener('keydown', function (zym_event) {
    if (zym_event.key === 'Enter' && !zym_event.shiftKey) {
      zym_event.preventDefault();
      zym_form.requestSubmit();
    }
  });

  zym_form.addEventListener('submit', function (zym_event) {
    zym_event.preventDefault();
    zym_ask(zym_input.value);
  });

  zym_menu_btn.addEventListener('click', zym_open_drawer);
  zym_close_btn.addEventListener('click', zym_close_drawer);
  zym_mask.addEventListener('click', zym_close_drawer);

  zym_load_info();
  zym_load_files();
})();
