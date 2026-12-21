/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-25 | 大模型：DeepSeek-V4.1-Flash
 * 说明：AI 聊天页交互，流式接收硅基流动大模型回复并逐字显示
 */

(function () {
  var zym_messages_el = document.getElementById('zym_chat_messages');
  var zym_input = document.getElementById('zym_chat_input');
  var zym_form = document.getElementById('zym_chat_form');
  var zym_send_btn = document.getElementById('zym_chat_send');
  var zym_tip = document.getElementById('zym_chat_tip');
  var zym_model_el = document.getElementById('zym_chat_model');
  var zym_quick = document.getElementById('zym_chat_quick');
  var zym_clear_btn = document.getElementById('zym_chat_clear');

  var zym_history = [];
  var zym_streaming = false;

  function zym_scroll_bottom() {
    zym_messages_el.scrollTop = zym_messages_el.scrollHeight;
  }

  function zym_add_bubble(zym_role, zym_text) {
    var zym_msg = document.createElement('div');
    zym_msg.className = 'zym_service_msg ' + (zym_role === 'user' ? 'zym_service_msg_user' : 'zym_service_msg_bot');

    var zym_bubble = document.createElement('div');
    zym_bubble.className = 'zym_service_bubble';
    zym_bubble.textContent = zym_text;

    zym_msg.appendChild(zym_bubble);
    zym_messages_el.appendChild(zym_msg);
    zym_scroll_bottom();
    return zym_bubble;
  }

  function zym_add_typing() {
    var zym_msg = document.createElement('div');
    zym_msg.className = 'zym_service_msg zym_service_msg_bot';
    var zym_bubble = document.createElement('div');
    zym_bubble.className = 'zym_service_bubble';
    zym_bubble.innerHTML = '<span class="zym_service_typing"><i></i><i></i><i></i></span>';
    zym_msg.appendChild(zym_bubble);
    zym_messages_el.appendChild(zym_msg);
    zym_scroll_bottom();
    return zym_bubble;
  }

  function zym_set_streaming(zym_on) {
    zym_streaming = zym_on;
    zym_send_btn.disabled = zym_on;
    zym_send_btn.textContent = zym_on ? '回复中' : '发送';
  }

  function zym_auto_height() {
    zym_input.style.height = 'auto';
    zym_input.style.height = Math.min(zym_input.scrollHeight, 120) + 'px';
  }

  // 从 SSE 数据流中解析增量文本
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

    zym_add_bubble('user', zym_question);
    zym_history.push({ zym_role: 'user', zym_content: zym_question });

    zym_input.value = '';
    zym_auto_height();
    zym_set_streaming(true);
    zym_tip.textContent = 'AI 正在输入...';

    var zym_bubble = zym_add_typing();
    var zym_answer = '';
    var zym_started = false;

    try {
      var zym_res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zym_messages: zym_history })
      });

      if (!zym_res.ok || !zym_res.body) {
        var zym_error_json = null;
        try {
          zym_error_json = await zym_res.json();
        } catch (zym_e) {
          zym_error_json = null;
        }
        console.error('[zym] AI 对话接口返回异常:', zym_res.status, zym_error_json);
        if (zym_res.status === 405) {
          throw new Error('请求地址不支持 POST（HTTP 405）：请通过 http://localhost:8219/chat.html 打开本页，不要用静态预览服务或双击文件');
        }
        throw new Error((zym_error_json && zym_error_json.msg) || ('AI 服务暂时不可用（HTTP ' + zym_res.status + '）'));
      }

      var zym_reader = zym_res.body.getReader();
      var zym_decoder = new TextDecoder('utf-8');
      var zym_buffer = '';

      while (true) {
        var zym_chunk = await zym_reader.read();
        if (zym_chunk.done) {
          break;
        }
        zym_buffer += zym_decoder.decode(zym_chunk.value, { stream: true });
        zym_buffer = zym_parse_sse(zym_buffer, function (zym_delta) {
          if (!zym_started) {
            zym_started = true;
            zym_bubble.textContent = '';
          }
          zym_answer += zym_delta;
          zym_bubble.textContent = zym_answer;
          zym_scroll_bottom();
        });
      }

      zym_buffer += zym_decoder.decode();
      zym_parse_sse(zym_buffer + '\n\n', function (zym_delta) {
        if (!zym_started) {
          zym_started = true;
          zym_bubble.textContent = '';
        }
        zym_answer += zym_delta;
        zym_bubble.textContent = zym_answer;
      });

      if (!zym_answer) {
        throw new Error('AI 暂时没有返回内容，请重试');
      }

      console.log('[zym] AI 回复:', zym_answer);
      zym_history.push({ zym_role: 'assistant', zym_content: zym_answer });
    } catch (zym_err) {
      console.error('[zym] AI 对话请求失败:', zym_err);
      zym_bubble.textContent = zym_err.message || 'AI 对话请求失败，请稍后再试';
      zym_bubble.classList.add('zym_service_bubble_error');
    } finally {
      zym_set_streaming(false);
      zym_tip.textContent = '回复由 AI 生成，仅用于课程作业演示';
      zym_scroll_bottom();
      zym_input.focus();
    }
  }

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

  zym_quick.addEventListener('click', function (zym_event) {
    var zym_target = zym_event.target;
    if (zym_target.classList.contains('zym_service_chip')) {
      zym_send(zym_target.getAttribute('data-zym-question'));
    }
  });

  // 清空对话，重新开始
  zym_clear_btn.addEventListener('click', function () {
    if (zym_streaming) {
      return;
    }
    zym_history = [];
    zym_messages_el.innerHTML = '';
    zym_add_bubble('bot', '对话已清空，重新开始提问吧。');
    console.log('[zym] 已清空对话历史');
  });

  // 读取对话使用的模型名称
  fetch('/api/ai/chat/info')
    .then(function (zym_res) {
      return zym_res.json();
    })
    .then(function (zym_json) {
      console.log('[zym] 对话配置:', zym_json);
      if (zym_json.code === 0 && zym_json.data) {
        zym_model_el.textContent = zym_json.data.zym_model;
      }
    })
    .catch(function (zym_err) {
      console.error('[zym] 获取对话配置失败:', zym_err);
      zym_model_el.textContent = '模型未知';
    });
})();
