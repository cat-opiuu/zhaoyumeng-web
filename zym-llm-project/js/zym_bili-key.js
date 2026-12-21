/**
 * 核心代码：AI 助手（会话 / Markdown / 流式问答可中断）
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var msgs = $('zym_bili_messages'), input = $('zym_bili_input'), sessionsEl = $('zym_bili_sessions');
  var sessions = [], currentId = 0, history = [], streaming = false, controller = null;

  // 极简 Markdown：代码块 + 标题 + 行内样式 + 段落
  function md(raw) {
    var esc = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return esc.split('\n').map(function (l) {
      if (/^```/.test(l)) return '<pre><code>' + l.replace(/^```/, '') + '</code></pre>';
      if (/^#{1,3}\s+/.test(l)) return '<h3>' + l.replace(/^#+\s+/, '') + '</h3>';
      return '<p>' + l.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>') + '</p>';
    }).join('');
  }

  function scroll() { msgs.scrollTop = msgs.scrollHeight; }
  function bubble(role, text) {
    var d = document.createElement('div');
    d.className = 'zym_bili_msg zym_bili_msg_' + (role === 'user' ? 'user' : 'bot');
    d.innerHTML = '<div class="zym_bili_avatar_small">' + (role === 'user' ? '我' : '酷') +
      '</div><div class="zym_bili_bubble_box"><div class="zym_bili_bubble">' +
      (role === 'user' ? text : md(text)) + '</div></div>';
    msgs.appendChild(d);
    scroll();
    return d.querySelector('.zym_bili_bubble');
  }
  function setStreaming(on) {
    streaming = on;
    $('zym_bili_send').disabled = on;
    $('zym_bili_stop').hidden = !on;
  }

  // 会话：列表 / 选中 / 新建 / 保存 / 删除
  async function loadSessions(selectId) {
    var data = (await (await fetch('/api/bili/sessions')).json()).data || {};
    sessions = data.zym_list || [];
    sessionsEl.innerHTML = sessions.map(function (s) {
      return '<li class="zym_bili_session" data-zym-id="' + s.zym_id + '">' + s.zym_title + '</li>';
    }).join('');
    if (!currentId && sessions.length) await selectSession(selectId || sessions[0].zym_id);
  }
  async function selectSession(id) {
    var data = (await (await fetch('/api/bili/sessions/' + id + '/messages')).json()).data || {};
    currentId = id; history = []; msgs.innerHTML = '';
    (data.zym_list || []).forEach(function (m) {
      bubble(m.zym_role, m.zym_content);
      history.push({ zym_role: m.zym_role, zym_content: m.zym_content });
    });
    await loadSessions(id);
  }
  async function createSession(title) {
    var res = await fetch('/api/bili/sessions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zym_title: title || '新会话' })
    });
    return (await res.json()).data;
  }
  function saveMessage(role, content) {
    if (!currentId) return;
    fetch('/api/bili/sessions/' + currentId + '/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zym_role: role, zym_content: content })
    }).catch(function () {});
  }
  async function deleteSession(id) {
    if (!window.confirm('确定删除？')) return;
    await fetch('/api/bili/sessions/' + id, { method: 'DELETE' });
    if (id === currentId) { currentId = 0; history = []; msgs.innerHTML = ''; }
    await loadSessions();
  }

  // SSE：按 \n\n 切事件，返回未完成余量
  function parseSse(buf, onDelta) {
    var events = buf.split('\n\n'), rest = events.pop();
    events.forEach(function (evt) {
      evt.split('\n').forEach(function (line) {
        if (line.indexOf('data:') !== 0) return;
        var p = line.slice(5).trim();
        if (!p || p === '[DONE]') return;
        try {
          var c = JSON.parse(p).choices;
          if (c && c[0] && c[0].delta && c[0].delta.content) onDelta(c[0].delta.content);
        } catch (e) {}
      });
    });
    return rest;
  }

  // 发送并流式接收（可中断）
  async function send(text) {
    var question = (text || '').trim();
    if (!question || streaming) return;
    if (!currentId) {
      var c = await createSession(question.slice(0, 20));
      currentId = c.zym_id; history = []; msgs.innerHTML = '';
      await loadSessions(currentId);
    }
    bubble('user', question);
    history.push({ zym_role: 'user', zym_content: question });
    saveMessage('user', question);
    input.value = '';
    setStreaming(true);

    var b = bubble('bot', ''), answer = '';
    function append(delta) { answer += delta; b.innerHTML = md(answer); scroll(); }

    controller = new AbortController();
    try {
      var res = await fetch('/api/bili/chat/stream', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zym_messages: history.slice(-20) }),
        signal: controller.signal
      });
      if (!res.ok || !res.body) throw new Error('AI 服务不可用（HTTP ' + res.status + '）');
      var reader = res.body.getReader(), dec = new TextDecoder('utf-8'), buf = '';
      while (true) {
        var chunk = await reader.read();
        if (chunk.done) break;
        buf = parseSse(buf + dec.decode(chunk.value, { stream: true }), append);
      }
      parseSse(buf + dec.decode() + '\n\n', append);
      history.push({ zym_role: 'assistant', zym_content: answer });
      saveMessage('assistant', answer);
    } catch (e) {
      if (e.name === 'AbortError' && answer) {
        b.innerHTML = md(answer + '\n\n（已中断）');
        saveMessage('assistant', answer);
      } else b.textContent = e.message || '请求失败';
    } finally {
      controller = null; setStreaming(false); scroll(); input.focus();
    }
  }

  // 事件
  $('zym_bili_form').onsubmit = function (e) { e.preventDefault(); send(input.value); };
  input.onkeydown = function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
  };
  $('zym_bili_stop').onclick = function () { if (controller) controller.abort(); };
  $('zym_bili_quick').onclick = function (e) {
    if (e.target.classList.contains('zym_bili_chip')) send(e.target.dataset.zymQuestion);
  };
  $('zym_bili_new').onclick = async function () {
    var c = await createSession('新会话');
    currentId = c.zym_id; history = []; msgs.innerHTML = '';
    await loadSessions(currentId);
  };
  sessionsEl.onclick = function (e) {
    var li = e.target.closest('.zym_bili_session');
    if (li && !streaming) selectSession(Number(li.dataset.zymId));
  };

  loadSessions();
})();
