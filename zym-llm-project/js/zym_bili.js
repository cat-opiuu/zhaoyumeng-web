/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-12-02 | 大模型：DeepSeek-V4.1-Flash
 * 说明：酷狗音乐 AI 小助手移动端交互：会话抽屉、Markdown 渲染、流式回复与中断
 */

(function () {
  var zym_messages_el = document.getElementById('zym_bili_messages');
  var zym_input = document.getElementById('zym_bili_input');
  var zym_form = document.getElementById('zym_bili_form');
  var zym_send_btn = document.getElementById('zym_bili_send');
  var zym_stop_btn = document.getElementById('zym_bili_stop');
  var zym_tip = document.getElementById('zym_bili_tip');
  var zym_model_el = document.getElementById('zym_bili_model');
  var zym_quick = document.getElementById('zym_bili_quick');
  var zym_clear_btn = document.getElementById('zym_bili_clear');
  var zym_new_btn = document.getElementById('zym_bili_new');
  var zym_sessions_el = document.getElementById('zym_bili_sessions');
  var zym_menu_btn = document.getElementById('zym_bili_menu');
  var zym_drawer = document.getElementById('zym_bili_drawer');
  var zym_mask = document.getElementById('zym_bili_mask');
  var zym_close_btn = document.getElementById('zym_bili_close');

  var zym_sessions = [];
  var zym_current_id = 0;
  var zym_current_title = '';
  var zym_history = [];
  var zym_streaming = false;
  var zym_controller = null;

  /* ---------------- Markdown 渲染 ---------------- */

  function zym_escape_html(zym_text) {
    return zym_text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function zym_inline(zym_text) {
    return zym_text
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }

  // 轻量 Markdown 渲染：代码块、标题、列表、引用、表格、段落、行内样式
  function zym_markdown(zym_raw) {
    var zym_lines = zym_escape_html(zym_raw).split('\n');
    var zym_html = [];
    var zym_i = 0;

    while (zym_i < zym_lines.length) {
      var zym_line = zym_lines[zym_i];

      if (/^```/.test(zym_line)) {
        var zym_code = [];
        zym_i++;
        while (zym_i < zym_lines.length && !/^```/.test(zym_lines[zym_i])) {
          zym_code.push(zym_lines[zym_i]);
          zym_i++;
        }
        zym_i++;
        zym_html.push('<pre><code>' + zym_code.join('\n') + '</code></pre>');
        continue;
      }

      if (/^#{1,3}\s+/.test(zym_line)) {
        var zym_level = zym_line.match(/^#+/)[0].length;
        zym_html.push('<h' + zym_level + '>' + zym_inline(zym_line.replace(/^#{1,3}\s+/, '')) + '</h' + zym_level + '>');
        zym_i++;
        continue;
      }

      if (/^(\-|\*)\s+/.test(zym_line)) {
        var zym_items = [];
        while (zym_i < zym_lines.length && /^(\-|\*)\s+/.test(zym_lines[zym_i])) {
          zym_items.push('<li>' + zym_inline(zym_lines[zym_i].replace(/^(\-|\*)\s+/, '')) + '</li>');
          zym_i++;
        }
        zym_html.push('<ul>' + zym_items.join('') + '</ul>');
        continue;
      }

      if (/^\d+\.\s+/.test(zym_line)) {
        var zym_ol_items = [];
        while (zym_i < zym_lines.length && /^\d+\.\s+/.test(zym_lines[zym_i])) {
          zym_ol_items.push('<li>' + zym_inline(zym_lines[zym_i].replace(/^\d+\.\s+/, '')) + '</li>');
          zym_i++;
        }
        zym_html.push('<ol>' + zym_ol_items.join('') + '</ol>');
        continue;
      }

      if (/^&gt;\s?/.test(zym_line)) {
        zym_html.push('<blockquote>' + zym_inline(zym_line.replace(/^&gt;\s?/, '')) + '</blockquote>');
        zym_i++;
        continue;
      }

      if (/\|/.test(zym_line) && zym_i + 1 < zym_lines.length && /^\|?[\s:|-]+\|/.test(zym_lines[zym_i + 1])) {
        var zym_head = zym_line.split('|').filter(function (z) { return z.trim(); });
        zym_i += 2;
        var zym_rows = [];
        while (zym_i < zym_lines.length && /\|/.test(zym_lines[zym_i])) {
          zym_rows.push(zym_lines[zym_i].split('|').filter(function (z) { return z.trim(); }));
          zym_i++;
        }
        var zym_table = '<table><thead><tr>' + zym_head.map(function (z) { return '<th>' + zym_inline(z.trim()) + '</th>'; }).join('') + '</tr></thead><tbody>';
        zym_rows.forEach(function (zym_row) {
          zym_table += '<tr>' + zym_row.map(function (z) { return '<td>' + zym_inline(z.trim()) + '</td>'; }).join('') + '</tr>';
        });
        zym_html.push(zym_table + '</tbody></table>');
        continue;
      }

      if (!zym_line.trim()) {
        zym_i++;
        continue;
      }

      var zym_para = [];
      while (zym_i < zym_lines.length && zym_lines[zym_i].trim() &&
        !/^```|^#{1,3}\s+|^(\-|\*)\s+|^\d+\.\s+|^&gt;\s?/.test(zym_lines[zym_i])) {
        zym_para.push(zym_inline(zym_lines[zym_i]));
        zym_i++;
      }
      zym_html.push('<p>' + zym_para.join('<br>') + '</p>');
    }

    return zym_html.join('');
  }

  /* ---------------- 通用工具 ---------------- */

  function zym_scroll_bottom() {
    zym_messages_el.scrollTop = zym_messages_el.scrollHeight;
  }

  function zym_set_tip(zym_text, zym_is_error) {
    zym_tip.textContent = zym_text;
    zym_tip.classList.toggle('zym_bili_tip_error', !!zym_is_error);
  }

  function zym_format_time(zym_value) {
    if (!zym_value) {
      return '';
    }
    var zym_d = new Date(zym_value);
    if (isNaN(zym_d.getTime())) {
      return '';
    }
    var zym_pad = function (z) { return z < 10 ? '0' + z : '' + z; };
    return (zym_d.getMonth() + 1) + '-' + zym_pad(zym_d.getDate()) + ' ' + zym_pad(zym_d.getHours()) + ':' + zym_pad(zym_d.getMinutes());
  }

  function zym_set_streaming(zym_on) {
    zym_streaming = zym_on;
    zym_send_btn.disabled = zym_on;
    zym_send_btn.textContent = zym_on ? '回复中' : '发送';
    zym_stop_btn.hidden = !zym_on;
  }

  function zym_auto_height() {
    zym_input.style.height = 'auto';
    zym_input.style.height = Math.min(zym_input.scrollHeight, 120) + 'px';
  }

  function zym_open_drawer() {
    zym_drawer.classList.add('zym_bili_drawer_open');
    zym_mask.classList.add('zym_bili_mask_show');
  }

  function zym_close_drawer() {
    zym_drawer.classList.remove('zym_bili_drawer_open');
    zym_mask.classList.remove('zym_bili_mask_show');
  }

  function zym_welcome() {
    zym_messages_el.innerHTML =
      '<div class="zym_bili_msg zym_bili_msg_bot">' +
      '<div class="zym_bili_avatar_small">酷</div>' +
      '<div class="zym_bili_bubble_box"><div class="zym_bili_bubble">' +
      '你好呀，我是酷狗音乐 AI 小助手小酷。可以帮你推荐歌曲和歌单、给歌单起名字、解释听歌热梗，也可以聊聊会员与音质。' +
      '</div></div></div>';
  }

  function zym_add_bubble(zym_role, zym_text) {
    var zym_msg = document.createElement('div');
    zym_msg.className = 'zym_bili_msg ' + (zym_role === 'user' ? 'zym_bili_msg_user' : 'zym_bili_msg_bot');

    var zym_avatar = document.createElement('div');
    zym_avatar.className = 'zym_bili_avatar_small';
    zym_avatar.textContent = zym_role === 'user' ? '我' : '酷';

    var zym_box = document.createElement('div');
    zym_box.className = 'zym_bili_bubble_box';

    var zym_bubble = document.createElement('div');
    zym_bubble.className = 'zym_bili_bubble';
    if (zym_role === 'user') {
      zym_bubble.textContent = zym_text;
    } else {
      zym_bubble.innerHTML = zym_markdown(zym_text);
    }

    zym_box.appendChild(zym_bubble);
    if (zym_role === 'user') {
      zym_msg.appendChild(zym_box);
      zym_msg.appendChild(zym_avatar);
    } else {
      zym_msg.appendChild(zym_avatar);
      zym_msg.appendChild(zym_box);
    }
    zym_messages_el.appendChild(zym_msg);
    zym_scroll_bottom();
    return zym_bubble;
  }

  /* ---------------- 会话管理 ---------------- */

  function zym_render_sessions() {
    zym_sessions_el.innerHTML = '';
    if (!zym_sessions.length) {
      zym_sessions_el.innerHTML = '<li class="zym_bili_side_empty">还没有会话，点「新会话」开始聊天</li>';
      return;
    }

    zym_sessions.forEach(function (zym_item) {
      var zym_li = document.createElement('li');
      zym_li.className = 'zym_bili_session' + (zym_item.zym_id === zym_current_id ? ' zym_bili_session_active' : '');
      zym_li.setAttribute('data-zym-id', zym_item.zym_id);

      var zym_name = document.createElement('div');
      zym_name.className = 'zym_bili_session_name';
      zym_name.textContent = zym_item.zym_title;

      var zym_meta = document.createElement('div');
      zym_meta.className = 'zym_bili_session_meta';
      zym_meta.textContent = zym_item.zym_message_count + ' 条消息 · ' + zym_format_time(zym_item.zym_update_time);

      var zym_ops = document.createElement('div');
      zym_ops.className = 'zym_bili_session_ops';

      var zym_rename = document.createElement('button');
      zym_rename.type = 'button';
      zym_rename.className = 'zym_bili_op';
      zym_rename.title = '重命名';
      zym_rename.textContent = '✎';
      zym_rename.setAttribute('data-zym-op', 'rename');

      var zym_del = document.createElement('button');
      zym_del.type = 'button';
      zym_del.className = 'zym_bili_op zym_bili_op_danger';
      zym_del.title = '删除';
      zym_del.textContent = '✕';
      zym_del.setAttribute('data-zym-op', 'delete');

      zym_ops.appendChild(zym_rename);
      zym_ops.appendChild(zym_del);
      zym_li.appendChild(zym_name);
      zym_li.appendChild(zym_meta);
      zym_li.appendChild(zym_ops);
      zym_sessions_el.appendChild(zym_li);
    });
  }

  async function zym_load_sessions(zym_select_id) {
    try {
      var zym_res = await fetch('/api/bili/sessions');
      console.log('[zym] 请求会话列表: GET /api/bili/sessions');
      var zym_json = await zym_res.json();
      console.log('[zym] 会话列表响应:', zym_res.status, zym_json);
      if (zym_json.code !== 0) {
        throw new Error(zym_json.msg || '获取会话列表失败');
      }
      zym_sessions = zym_json.data.zym_list || [];
      zym_render_sessions();

      if (!zym_current_id && zym_sessions.length) {
        await zym_select_session(zym_select_id || zym_sessions[0].zym_id);
      }
    } catch (zym_err) {
      console.error('[zym] 加载会话列表失败:', zym_err);
      zym_sessions_el.innerHTML = '<li class="zym_bili_side_empty">会话加载失败，请确认后端已启动</li>';
      if (!zym_messages_el.children.length) {
        zym_welcome();
      }
      zym_set_tip('无法连接后端接口：请通过 http://localhost:8219/bili.html 打开本页，并确认后端已启动', true);
    }
  }

  async function zym_select_session(zym_id) {
    try {
      var zym_res = await fetch('/api/bili/sessions/' + zym_id + '/messages');
      console.log('[zym] 请求历史消息: GET /api/bili/sessions/' + zym_id + '/messages');
      var zym_json = await zym_res.json();
      console.log('[zym] 历史消息响应:', zym_res.status, zym_json);
      if (zym_json.code !== 0) {
        throw new Error(zym_json.msg || '加载历史消息失败');
      }

      zym_current_id = zym_id;
      var zym_target = zym_sessions.filter(function (z) { return z.zym_id === zym_id; })[0];
      zym_current_title = zym_target ? zym_target.zym_title : '';

      zym_messages_el.innerHTML = '';
      zym_history = [];
      (zym_json.data.zym_list || []).forEach(function (zym_msg) {
        zym_add_bubble(zym_msg.zym_role, zym_msg.zym_content);
        zym_history.push({ zym_role: zym_msg.zym_role, zym_content: zym_msg.zym_content });
      });
      if (!zym_history.length) {
        zym_welcome();
      }

      zym_render_sessions();
      zym_scroll_bottom();
      zym_close_drawer();
      zym_set_tip('已加载「' + zym_current_title + '」的历史消息');
    } catch (zym_err) {
      console.error('[zym] 加载历史消息失败:', zym_err);
      zym_set_tip('历史消息加载失败：' + zym_err.message, true);
    }
  }

  async function zym_create_session(zym_title) {
    var zym_payload = { zym_title: zym_title || '新会话' };
    console.log('[zym] 新建会话请求: POST /api/bili/sessions', zym_payload);
    var zym_res = await fetch('/api/bili/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zym_payload)
    });
    var zym_raw = await zym_res.text();
    var zym_json;
    try {
      zym_json = JSON.parse(zym_raw);
    } catch (zym_parse_err) {
      console.error('[zym] 新建会话响应不是 JSON:', zym_res.status, zym_raw.slice(0, 120));
      throw new Error('接口返回异常（HTTP ' + zym_res.status + '）：请通过 http://localhost:8219/bili.html 打开本页并确认后端已启动');
    }
    console.log('[zym] 新建会话响应:', zym_res.status, zym_json);
    if (zym_json.code !== 0) {
      throw new Error(zym_json.msg || '新建会话失败');
    }
    return zym_json.data;
  }

  async function zym_save_message(zym_role, zym_content) {
    if (!zym_current_id) {
      return;
    }
    try {
      var zym_payload = { zym_role: zym_role, zym_content: zym_content };
      console.log('[zym] 保存消息请求: POST /api/bili/sessions/' + zym_current_id + '/messages', zym_payload);
      var zym_res = await fetch('/api/bili/sessions/' + zym_current_id + '/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zym_payload)
      });
      var zym_json = await zym_res.json();
      console.log('[zym] 保存消息响应:', zym_res.status, zym_json);
    } catch (zym_err) {
      console.error('[zym] 保存消息失败:', zym_err);
    }
  }

  async function zym_rename_current(zym_id, zym_old_title) {
    var zym_title = window.prompt('重命名会话', zym_old_title);
    if (zym_title === null) {
      return;
    }
    zym_title = zym_title.trim();
    if (!zym_title) {
      zym_set_tip('标题不能为空', true);
      return;
    }
    try {
      console.log('[zym] 重命名请求: PATCH /api/bili/sessions/' + zym_id, { zym_title: zym_title });
      var zym_res = await fetch('/api/bili/sessions/' + zym_id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zym_title: zym_title })
      });
      var zym_json = await zym_res.json();
      console.log('[zym] 重命名响应:', zym_res.status, zym_json);
      if (zym_json.code !== 0) {
        throw new Error(zym_json.msg || '重命名失败');
      }
      await zym_load_sessions(zym_current_id);
      zym_set_tip('已重命名为「' + zym_title + '」');
    } catch (zym_err) {
      console.error('[zym] 重命名失败:', zym_err);
      zym_set_tip('重命名失败：' + zym_err.message, true);
    }
  }

  async function zym_delete_session(zym_id, zym_title) {
    if (!window.confirm('确定删除会话「' + zym_title + '」吗？该会话的历史消息将一并删除。')) {
      return;
    }
    try {
      console.log('[zym] 删除会话请求: DELETE /api/bili/sessions/' + zym_id);
      var zym_res = await fetch('/api/bili/sessions/' + zym_id, { method: 'DELETE' });
      var zym_json = await zym_res.json();
      console.log('[zym] 删除会话响应:', zym_res.status, zym_json);
      if (zym_json.code !== 0) {
        throw new Error(zym_json.msg || '删除失败');
      }
      if (zym_id === zym_current_id) {
        zym_current_id = 0;
        zym_current_title = '';
        zym_history = [];
        zym_messages_el.innerHTML = '';
      }
      await zym_load_sessions();
      if (!zym_current_id) {
        zym_welcome();
      }
      zym_set_tip('会话已删除');
    } catch (zym_err) {
      console.error('[zym] 删除会话失败:', zym_err);
      zym_set_tip('删除失败：' + zym_err.message, true);
    }
  }

  /* ---------------- 发送与流式接收 ---------------- */

  function zym_parse_sse(zym_buffer, zym_on_delta) {
    var zym_events = zym_buffer.split('\n\n');
    var zym_rest = zym_events.pop();

    zym_events.forEach(function (zym_event) {
      zym_event.split('\n').forEach(function (zym_line) {
        if (zym_line.indexOf('data:') !== 0) {
          return;
        }
        var zym_payload = zym_line.slice(5).trim();
        if (!zym_payload || zym_payload === '[DONE]') {
          return;
        }
        try {
          var zym_json = JSON.parse(zym_payload);

          // 后端下发的完整提示词与模型信息
          if (zym_json.zym_meta) {
            console.log('[zym] 发送给大模型的数据（完整提示词）:', JSON.stringify(zym_json.zym_meta.zym_prompt, null, 2));
            console.log('[zym] 本次使用模型:', zym_json.zym_meta.zym_provider + ' / ' + zym_json.zym_meta.zym_model);
            return;
          }

          var zym_choices = zym_json.choices || [];
          if (zym_choices[0] && zym_choices[0].delta && zym_choices[0].delta.content) {
            zym_on_delta(zym_choices[0].delta.content);
          }
        } catch (zym_parse_err) {
          console.error('[zym] SSE 数据解析失败:', zym_parse_err, zym_payload);
        }
      });
    });

    return zym_rest;
  }

  async function zym_send(zym_text) {
    if (zym_streaming) {
      return;
    }
    var zym_question = zym_text.trim();
    if (!zym_question) {
      return;
    }

    try {
      if (!zym_current_id) {
        var zym_created = await zym_create_session(zym_question.slice(0, 20));
        zym_current_id = zym_created.zym_id;
        zym_current_title = zym_created.zym_title;
        zym_history = [];
        zym_messages_el.innerHTML = '';
        await zym_load_sessions(zym_current_id);
      }
    } catch (zym_err) {
      console.error('[zym] 创建会话失败:', zym_err);
      zym_set_tip('创建会话失败：' + zym_err.message, true);
      return;
    }

    // 首个问题自动作为会话标题
    if (zym_history.length === 0 && zym_current_title === '新会话') {
      var zym_new_title = zym_question.slice(0, 20);
      zym_current_title = zym_new_title;
      fetch('/api/bili/sessions/' + zym_current_id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zym_title: zym_new_title })
      }).then(function (z) { return z.json(); })
        .then(function (z) { console.log('[zym] 自动命名响应:', z); })
        .catch(function (z) { console.error('[zym] 自动命名失败:', z); });
    }

    zym_add_bubble('user', zym_question);
    zym_history.push({ zym_role: 'user', zym_content: zym_question });
    zym_save_message('user', zym_question);
    zym_load_sessions(zym_current_id);

    zym_input.value = '';
    zym_auto_height();
    zym_set_streaming(true);
    zym_set_tip('小酷正在输入，可点击「停止」中断');

    var zym_bubble = zym_add_bubble('bot', '');
    zym_bubble.classList.add('zym_bili_bubble_typing');
    var zym_answer = '';
    var zym_started = false;

    var zym_payload = {
      zym_messages: zym_history.slice(-20)
    };
    console.log('[zym] 请求 AI 对话: POST /api/bili/chat/stream');
    console.log('[zym] 发送给大模型的请求数据（前端消息）:', zym_payload);

    zym_controller = new AbortController();

    try {
      var zym_res = await fetch('/api/bili/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zym_payload),
        signal: zym_controller.signal
      });

      if (!zym_res.ok || !zym_res.body) {
        var zym_error_json = null;
        try {
          zym_error_json = await zym_res.json();
        } catch (zym_e) {
          zym_error_json = null;
        }
        console.error('[zym] AI 接口返回异常:', zym_res.status, zym_error_json);
        if (zym_res.status === 405) {
          throw new Error('请求地址不支持 POST（HTTP 405）：请通过 http://localhost:8219/bili.html 打开本页');
        }
        throw new Error((zym_error_json && zym_error_json.msg) || ('AI 服务暂时不可用（HTTP ' + zym_res.status + '）'));
      }

      var zym_reader = zym_res.body.getReader();
      var zym_decoder = new TextDecoder('utf-8');
      var zym_buffer = '';
      var zym_raw = '';
      console.log('[zym] AI 接口响应状态:', zym_res.status, zym_res.headers.get('content-type'));

      while (true) {
        var zym_chunk = await zym_reader.read();
        if (zym_chunk.done) {
          break;
        }
        var zym_piece_text = zym_decoder.decode(zym_chunk.value, { stream: true });
        zym_raw += zym_piece_text;
        zym_buffer += zym_piece_text;
        zym_buffer = zym_parse_sse(zym_buffer, function (zym_delta) {
          if (!zym_started) {
            zym_started = true;
            zym_bubble.classList.remove('zym_bili_bubble_typing');
          }
          zym_answer += zym_delta;
          zym_bubble.innerHTML = zym_markdown(zym_answer);
          zym_scroll_bottom();
        });
      }

      zym_buffer += zym_decoder.decode();
      zym_parse_sse(zym_buffer + '\n\n', function (zym_delta) {
        if (!zym_started) {
          zym_started = true;
          zym_bubble.classList.remove('zym_bili_bubble_typing');
        }
        zym_answer += zym_delta;
        zym_bubble.innerHTML = zym_markdown(zym_answer);
      });

      if (!zym_answer) {
        throw new Error('小酷暂时没有返回内容，请重试');
      }

      console.log('[zym] 接收自大模型的数据（原始 SSE 长度）:', zym_raw.length);
      console.log('[zym] 接收自大模型的回答:', zym_answer);
      zym_history.push({ zym_role: 'assistant', zym_content: zym_answer });
      zym_save_message('assistant', zym_answer);
      zym_set_tip('回复完成');
    } catch (zym_err) {
      zym_bubble.classList.remove('zym_bili_bubble_typing');
      if (zym_err.name === 'AbortError') {
        if (zym_answer) {
          zym_answer += '\n\n（已中断）';
          zym_bubble.innerHTML = zym_markdown(zym_answer);
          zym_history.push({ zym_role: 'assistant', zym_content: zym_answer });
          zym_save_message('assistant', zym_answer);
        } else {
          zym_bubble.textContent = '已停止生成';
        }
        console.log('[zym] 用户中断生成，已保留部分回答:', zym_answer);
        zym_set_tip('已停止生成');
      } else {
        console.error('[zym] 酷狗 AI 请求失败:', zym_err);
        zym_bubble.textContent = zym_err.message || 'AI 服务请求失败，请稍后再试';
        zym_bubble.style.background = '#ffecef';
        zym_bubble.style.color = '#d63a5c';
        zym_set_tip('请求失败：' + (zym_err.message || '请稍后重试'), true);
      }
    } finally {
      zym_controller = null;
      zym_set_streaming(false);
      zym_scroll_bottom();
      zym_input.focus();
      zym_load_sessions(zym_current_id);
    }
  }

  /* ---------------- 事件绑定 ---------------- */

  zym_form.addEventListener('submit', function (zym_event) {
    zym_event.preventDefault();
    zym_send(zym_input.value);
  });

  zym_input.addEventListener('keydown', function (zym_event) {
    if (zym_event.key === 'Enter' && !zym_event.shiftKey) {
      zym_event.preventDefault();
      zym_send(zym_input.value);
    }
  });

  zym_input.addEventListener('input', zym_auto_height);

  zym_menu_btn.addEventListener('click', zym_open_drawer);
  zym_close_btn.addEventListener('click', zym_close_drawer);
  zym_mask.addEventListener('click', zym_close_drawer);

  zym_quick.addEventListener('click', function (zym_event) {
    var zym_target = zym_event.target;
    if (zym_target.classList.contains('zym_bili_chip')) {
      zym_send(zym_target.getAttribute('data-zym-question'));
    }
  });

  zym_stop_btn.addEventListener('click', function () {
    if (zym_controller) {
      zym_controller.abort();
    }
  });

  zym_new_btn.addEventListener('click', async function () {
    if (zym_streaming) {
      zym_set_tip('请先停止当前回复', true);
      return;
    }
    try {
      var zym_created = await zym_create_session('新会话');
      zym_current_id = zym_created.zym_id;
      zym_current_title = zym_created.zym_title;
      zym_history = [];
      zym_messages_el.innerHTML = '';
      zym_welcome();
      await zym_load_sessions(zym_current_id);
      zym_close_drawer();
      zym_set_tip('已新建会话，开始提问吧');
      zym_input.focus();
    } catch (zym_err) {
      console.error('[zym] 新建会话失败:', zym_err);
      zym_set_tip('新建会话失败：' + zym_err.message, true);
    }
  });

  zym_sessions_el.addEventListener('click', function (zym_event) {
    var zym_li = zym_event.target.closest('.zym_bili_session');
    if (!zym_li) {
      return;
    }
    var zym_id = Number(zym_li.getAttribute('data-zym-id'));
    var zym_target = zym_sessions.filter(function (z) { return z.zym_id === zym_id; })[0];
    if (!zym_target) {
      return;
    }

    var zym_op_btn = zym_event.target.closest('[data-zym-op]');
    if (zym_op_btn) {
      var zym_op = zym_op_btn.getAttribute('data-zym-op');
      if (zym_op === 'rename') {
        zym_rename_current(zym_id, zym_target.zym_title);
      } else if (zym_op === 'delete') {
        zym_delete_session(zym_id, zym_target.zym_title);
      }
      return;
    }

    if (zym_streaming) {
      zym_set_tip('请先停止当前回复，再切换会话', true);
      return;
    }
    zym_select_session(zym_id);
  });

  zym_clear_btn.addEventListener('click', function () {
    if (zym_streaming) {
      zym_set_tip('请先停止当前回复', true);
      return;
    }
    if (!zym_current_id) {
      return;
    }
    if (!window.confirm('清空会删除当前会话及其历史消息，确定继续吗？')) {
      return;
    }
    zym_delete_session(zym_current_id, zym_current_title).then(function () {
      zym_current_id = 0;
      zym_history = [];
      zym_messages_el.innerHTML = '';
      zym_welcome();
    });
  });

  /* ---------------- 初始化 ---------------- */

  fetch('/api/bili/info')
    .then(function (zym_res) {
      console.log('[zym] 请求 AI 配置: GET /api/bili/info');
      return zym_res.json();
    })
    .then(function (zym_json) {
      console.log('[zym] 酷狗 AI 配置:', zym_json);
      if (zym_json.code === 0 && zym_json.data) {
        zym_model_el.textContent = zym_json.data.zym_model;
      }
    })
    .catch(function (zym_err) {
      console.error('[zym] 获取酷狗 AI 配置失败:', zym_err);
      zym_model_el.textContent = '模型未知';
    });

  zym_load_sessions();
})();
