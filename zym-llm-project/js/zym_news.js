/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-20 | 大模型：DeepSeek-V4.1-Flash
 * 说明：科技新闻列表页交互，调用 /api/news 渲染数据，结果输出到控制台
 */

(function () {
  var zym_listBox = document.getElementById('zym_news_list');
  var zym_status = document.getElementById('zym_news_status');
  var zym_total = document.getElementById('zym_news_total');
  var zym_pre = document.getElementById('zym_news_pre');

  function zym_pad(zym_num) {
    return zym_num < 10 ? '0' + zym_num : '' + zym_num;
  }

  function zym_formatTime(zym_value) {
    var zym_date = new Date(zym_value);
    if (isNaN(zym_date.getTime())) {
      return String(zym_value);
    }
    return zym_date.getFullYear() + '-' + zym_pad(zym_date.getMonth() + 1) + '-' + zym_pad(zym_date.getDate()) +
      ' ' + zym_pad(zym_date.getHours()) + ':' + zym_pad(zym_date.getMinutes());
  }

  function zym_createMeta(zym_text) {
    var zym_span = document.createElement('span');
    zym_span.textContent = zym_text;
    return zym_span;
  }

  function zym_createItem(zym_news) {
    var zym_li = document.createElement('li');
    zym_li.className = 'zym_news_item';

    var zym_cover = document.createElement('img');
    zym_cover.className = 'zym_news_cover';
    zym_cover.src = zym_news.zym_cover_img;
    zym_cover.alt = zym_news.zym_title;
    zym_cover.loading = 'lazy';

    var zym_box = document.createElement('div');
    zym_box.className = 'zym_news_body_box';

    var zym_title = document.createElement('h2');
    zym_title.className = 'zym_news_item_title';
    zym_title.textContent = zym_news.zym_title;

    var zym_summary = document.createElement('p');
    zym_summary.className = 'zym_news_item_summary';
    zym_summary.textContent = zym_news.zym_summary;

    var zym_meta = document.createElement('div');
    zym_meta.className = 'zym_news_meta';
    zym_meta.appendChild(zym_createMeta('来源：' + zym_news.zym_source));
    zym_meta.appendChild(zym_createMeta('发布：' + zym_formatTime(zym_news.zym_publish_time)));

    zym_box.appendChild(zym_title);
    zym_box.appendChild(zym_summary);
    zym_box.appendChild(zym_meta);

    zym_li.appendChild(zym_cover);
    zym_li.appendChild(zym_box);
    return zym_li;
  }

  function zym_render(zym_data) {
    var zym_news = (zym_data && zym_data.zym_list) || [];
    zym_listBox.innerHTML = '';

    if (zym_news.length === 0) {
      zym_status.textContent = '数据库中暂无新闻数据';
      return;
    }

    for (var zym_i = 0; zym_i < zym_news.length; zym_i++) {
      zym_listBox.appendChild(zym_createItem(zym_news[zym_i]));
    }

    zym_status.textContent = '';
    zym_status.style.display = 'none';
    zym_total.textContent = '共 ' + zym_news.length + ' 条';
    zym_pre.textContent = JSON.stringify(zym_data, null, 2);
  }

  fetch('/api/news')
    .then(function (zym_res) {
      return zym_res.json();
    })
    .then(function (zym_data) {
      console.log('[zym] 新闻列表接口返回:', zym_data);

      if (zym_data.code === 0) {
        zym_render(zym_data.data);
      } else {
        zym_status.className = 'zym_news_status zym_news_status_error';
        zym_status.textContent = zym_data.msg || '获取新闻列表失败';
      }
    })
    .catch(function (zym_err) {
      console.error('[zym] 新闻列表请求失败:', zym_err);
      zym_status.className = 'zym_news_status zym_news_status_error';
      zym_status.textContent = '请求失败，请确认后端服务已启动';
    });
})();
