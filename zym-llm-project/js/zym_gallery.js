/**
 * 姓名：赵予萌 | 学号：24002120219 |
 * 时间：2026-11-20 | 大模型：DeepSeek-V4.1-Flash
 * 说明：图文列表页交互，调用 /api/gallery 渲染数据；图片加载失败时显示占位色块
 */

(function () {
  var zym_grid = document.getElementById('zym_gallery_grid');
  var zym_status = document.getElementById('zym_gallery_status');
  var zym_total = document.getElementById('zym_gallery_total');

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

  function zym_createCard(zym_item) {
    var zym_li = document.createElement('li');
    zym_li.className = 'zym_gallery_card';

    var zym_figure = document.createElement('div');
    zym_figure.className = 'zym_gallery_figure';

    var zym_img = document.createElement('img');
    zym_img.className = 'zym_gallery_img';
    zym_img.src = zym_item.zym_img_url;
    zym_img.alt = zym_item.zym_title;
    zym_img.loading = 'lazy';

    // 占位色块：图片加载失败时替换，避免出现破图图标
    var zym_placeholder = document.createElement('div');
    zym_placeholder.className = 'zym_gallery_placeholder';
    zym_placeholder.textContent = zym_item.zym_category;

    zym_img.addEventListener('error', function () {
      console.error('[zym] 图片加载失败:', zym_item.zym_img_url);
      zym_img.style.display = 'none';
      zym_placeholder.className = 'zym_gallery_placeholder zym_gallery_placeholder_show';
    });

    var zym_tag = document.createElement('span');
    zym_tag.className = 'zym_gallery_tag';
    zym_tag.textContent = zym_item.zym_category;

    zym_figure.appendChild(zym_img);
    zym_figure.appendChild(zym_placeholder);
    zym_figure.appendChild(zym_tag);

    var zym_content = document.createElement('div');
    zym_content.className = 'zym_gallery_content';

    var zym_title = document.createElement('h2');
    zym_title.className = 'zym_gallery_card_title';
    zym_title.textContent = zym_item.zym_title;

    var zym_desc = document.createElement('p');
    zym_desc.className = 'zym_gallery_card_desc';
    zym_desc.textContent = zym_item.zym_description;

    var zym_meta = document.createElement('p');
    zym_meta.className = 'zym_gallery_meta';
    zym_meta.textContent = '发布：' + zym_formatTime(zym_item.zym_create_time);

    zym_content.appendChild(zym_title);
    zym_content.appendChild(zym_desc);
    zym_content.appendChild(zym_meta);

    zym_li.appendChild(zym_figure);
    zym_li.appendChild(zym_content);
    return zym_li;
  }

  fetch('/api/gallery')
    .then(function (zym_res) {
      return zym_res.json();
    })
    .then(function (zym_data) {
      console.log('[zym] 图文列表接口返回:', zym_data);

      if (zym_data.code !== 0 || !zym_data.data) {
        zym_status.className = 'zym_gallery_status zym_gallery_status_error';
        zym_status.textContent = zym_data.msg || '获取图文列表失败';
        return;
      }

      var zym_items = zym_data.data.zym_list || [];
      if (zym_items.length === 0) {
        zym_status.textContent = '数据库中暂无图文数据';
        return;
      }

      for (var zym_i = 0; zym_i < zym_items.length; zym_i++) {
        zym_grid.appendChild(zym_createCard(zym_items[zym_i]));
      }

      zym_status.style.display = 'none';
      zym_total.textContent = '共 ' + zym_items.length + ' 条';
    })
    .catch(function (zym_err) {
      console.error('[zym] 图文列表请求失败:', zym_err);
      zym_status.className = 'zym_gallery_status zym_gallery_status_error';
      zym_status.textContent = '请求失败，请确认后端服务已启动';
    });
})();
