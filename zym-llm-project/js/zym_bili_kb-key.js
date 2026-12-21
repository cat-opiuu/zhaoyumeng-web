/**
 * 核心代码：知识库移动端交互（上传 / 删除 / 流式问答）
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var filesBox = $('zym_kb_files'), messages = $('zym_kb_messages');
  var input = $('zym_kb_input'), send = $('zym_kb_send'), tip = $('zym_kb_tip');
  var progress = $('zym_kb_progress'), bar = $('zym_kb_progress_bar');
  var status = $('zym_kb_upload_status'), busy = false;

  // 读 JSON，纯文本响应给出明确报错
  async function readJson(res) {
    var text = await res.text();
    try { return JSON.parse(text); }
    catch (e) { throw new Error('接口异常（HTTP ' + res.status + '）：请用 http://localhost:8219 打开'); }
  }

  // 追加消息气泡
  function say(role, text) {
    var msg = document.createElement('div');
    msg.className = 'zym_kb_msg zym_kb_msg_' + (role === 'user' ? 'user' : 'bot');
    var bubble = document.createElement('div');
    bubble.className = 'zym_kb_bubble';
    bubble.textContent = text || '';
    msg.appendChild(bubble);
    messages.appendChild(msg);
    messages.scrollTop = messages.scrollHeight;
    return bubble;
  }

  // 文件列表
  async function loadFiles() {
    var data = await readJson(await fetch('/api/kugou-kb/files'));
    var list = (data.data && data.data.zym_list) || [];
    filesBox.innerHTML = list.length
      ? list.map(function (f) {
          return '<div class="zym_kb_file"><span class="zym_kb_file_ext">' +
            (f.zym_type || '').replace('.', '') + '</span><div class="zym_kb_file_main"><p class="zym_kb_file_name">' +
            f.zym_name + '</p><p class="zym_kb_file_meta">' + f.zym_size + ' B · ' +
            f.zym_chunk_count + ' 块</p></div><button class="zym_kb_file_del" data-id="' + f.zym_id + '">删除</button></div>';
        }).join('')
      : '<p class="zym_kb_empty">知识库还是空的</p>';
  }

  // 上传（XHR 带进度）
  function upload(file) {
    var fd = new FormData();
    fd.append('zym_file', file);
    status.textContent = '上传中...';
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/kugou-kb/upload');
    xhr.upload.onprogress = function (e) {
      if (!e.lengthComputable) return;
      var pct = Math.round(e.loaded / e.total * 100);
      progress.hidden = false;
      bar.style.width = pct + '%';
      status.textContent = '上传中 ' + pct + '%...';
    };
    xhr.onload = async function () {
      progress.hidden = true;
      var data = await readJson({ status: xhr.status, text: async function () { return xhr.responseText; } });
      status.textContent = data.code === 0 ? data.msg : (data.msg || '上传失败');
      if (data.code === 0) loadFiles();
    };
    xhr.onerror = function () { status.textContent = '网络错误'; };
    xhr.send(fd);
  }

  // 删除
  async function remove(id) {
    if (!window.confirm('确定删除？')) return;
    var data = await readJson(await fetch('/api/kugou-kb/files/' + id, { method: 'DELETE' }));
    status.textContent = data.msg || '已删除';
    if (data.code === 0) loadFiles();
  }

  // 流式问答（核心）
  async function ask(question) {
    var text = (question || '').trim();
    if (!text || busy) return;
    busy = true; send.disabled = true; tip.textContent = '生成中...';
    say('user', text);
    input.value = '';
    var bubble = say('bot', '');

    try {
      var res = await fetch('/api/kugou-kb/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zym_question: text })
      });
      if (!res.ok || !res.body) { bubble.textContent = '问答服务不可用'; return; }

      // 非流式 JSON（未命中）
      if ((res.headers.get('content-type') || '').indexOf('application/json') !== -1) {
        var json = await res.json();
        bubble.textContent = (json.data && json.data.zym_answer) || json.msg;
        return;
      }

      // SSE：按行解析 data: {...}
      var reader = res.body.getReader(), decoder = new TextDecoder('utf-8');
      var buf = '', answer = '';
      while (true) {
        var chunk = await reader.read();
        if (chunk.done) break;
        buf += decoder.decode(chunk.value, { stream: true });
        var lines = buf.split('\n');
        buf = lines.pop();
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i].trim();
          if (line.indexOf('data:') !== 0) continue;
          var payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          var piece;
          try { piece = JSON.parse(payload); } catch (e) { continue; }
          var delta = piece.choices && piece.choices[0] && piece.choices[0].delta;
          if (delta && delta.content) {
            answer += delta.content;
            bubble.textContent = answer;
            messages.scrollTop = messages.scrollHeight;
          }
        }
      }
      if (!answer) bubble.textContent = '没有收到有效回答';
    } catch (e) {
      bubble.textContent = '请求失败：' + e.message;
    } finally {
      busy = false; send.disabled = false;
      tip.textContent = '回答仅依据知识库内容生成';
    }
  }

  // 事件
  $('zym_kb_upload').onclick = function () { $('zym_kb_file').click(); };
  $('zym_kb_file').onchange = function (e) { if (e.target.files[0]) upload(e.target.files[0]); };
  filesBox.onclick = function (e) {
    var btn = e.target.closest('.zym_kb_file_del');
    if (btn) remove(btn.dataset.id);
  };
  $('zym_kb_quick').onclick = function (e) {
    var btn = e.target.closest('[data-zym-question]');
    if (btn) ask(btn.dataset.zymQuestion);
  };
  $('zym_kb_form').onsubmit = function (e) { e.preventDefault(); ask(input.value); };
  input.onkeydown = function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('zym_kb_form').requestSubmit(); }
  };

  loadFiles();
})();
