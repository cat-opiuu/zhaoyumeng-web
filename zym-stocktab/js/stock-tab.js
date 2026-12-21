/*
  作者：赵予萌
  建立时间：2026-11-04 14:04:36
  使用大模型：GLM-5.3-Flash
  功能名称：股票行情选项卡交互（点击页签切换行情数据）
*/

// 功能：四个页签对应的行情数据（沪强、沪跌数据来自设计图1，深涨数据来自设计图2，沪跌、深跌为同风格演示数据）
var zym_data = {
  zym_shqiang: [
    { zym_name: '智新能', zym_price: '8.88', zym_change: '+3.35', zym_range: '60.58%' },
    { zym_name: '天津松江', zym_price: '6.16', zym_change: '+0.65', zym_range: '8.66%' },
    { zym_name: '金瑞科技', zym_price: '8.79', zym_change: '+0.42', zym_range: '5.02%' },
    { zym_name: '宏发股份', zym_price: '17.22', zym_change: '+0.82', zym_range: '5.00%' },
    { zym_name: '杭齿前进', zym_price: '7.23', zym_change: '+0.34', zym_range: '4.93%' }
  ],
  zym_shdie: [
    { zym_name: '华仪电气', zym_price: '5.43', zym_change: '-0.61', zym_range: '-10.09%' },
    { zym_name: '申华控股', zym_price: '3.28', zym_change: '-0.36', zym_range: '-9.89%' },
    { zym_name: '大有能源', zym_price: '4.51', zym_change: '-0.48', zym_range: '-9.61%' },
    { zym_name: '金山股份', zym_price: '6.02', zym_change: '-0.62', zym_range: '-9.34%' },
    { zym_name: '华锐风电', zym_price: '2.96', zym_change: '-0.29', zym_range: '-8.93%' }
  ],
  zym_shenzhang: [
    { zym_name: '天顺风能', zym_price: '10.52', zym_change: '+0.95', zym_range: '10.04%' },
    { zym_name: '兴源过滤', zym_price: '16.02', zym_change: '+1.46', zym_range: '10.03%' },
    { zym_name: '北京君正', zym_price: '36.92', zym_change: '+3.36', zym_range: '10.01%' },
    { zym_name: '美盛文化', zym_price: '32.87', zym_change: '+2.99', zym_range: '10.01%' },
    { zym_name: '骅威股份', zym_price: '15.16', zym_change: '+1.38', zym_range: '10.01%' }
  ],
  zym_shendie: [
    { zym_name: '熔盛重工', zym_price: '3.15', zym_change: '-0.35', zym_range: '-10.00%' },
    { zym_name: '中润资源', zym_price: '6.48', zym_change: '-0.72', zym_range: '-10.00%' },
    { zym_name: '山东如意', zym_price: '8.11', zym_change: '-0.90', zym_range: '-9.99%' },
    { zym_name: '潜能恒信', zym_price: '12.36', zym_change: '-1.37', zym_range: '-9.98%' },
    { zym_name: '贤成矿业', zym_price: '4.22', zym_change: '-0.47', zym_range: '-9.83%' }
  ]
};

// 功能：根据页签 key 渲染表体五行行情数据，涨为红字、跌为绿字
function zym_renderRows(zym_key) {
  var zym_body = document.getElementById('zym_stock_body');
  var zym_rows = zym_data[zym_key];
  var zym_html = '';
  zym_rows.forEach(function (zym_row, zym_i) {
    var zym_colorClass = zym_row.zym_change.charAt(0) === '-' ? 'zym_down' : 'zym_up';
    zym_html += '<tr>'
      + '<td class="zym_name"><span class="zym_no">' + (zym_i + 1) + '.</span>' + zym_row.zym_name + '</td>'
      + '<td class="zym_num">' + zym_row.zym_price + '</td>'
      + '<td class="zym_num ' + zym_colorClass + '">' + zym_row.zym_change + '</td>'
      + '<td class="zym_num ' + zym_colorClass + '">' + zym_row.zym_range + '</td>'
      + '</tr>';
  });
  zym_body.innerHTML = zym_html;
}

// 功能：为表头页签绑定点击监听事件（事件委托），切换选中的页签
function zym_initTabs() {
  var zym_table = document.getElementById('zym_stock_table');
  var zym_tabs = zym_table.querySelectorAll('.zym_tab');

  zym_table.querySelector('thead').addEventListener('click', function (zym_event) {
    var zym_target = zym_event.target.closest('.zym_tab');
    if (!zym_target) { return; }

    // 先清除所有页签的选中状态
    zym_tabs.forEach(function (zym_tab) {
      zym_tab.classList.remove('zym_active');
    });

    // 再设置当前元素的选中状态，并渲染对应数据
    zym_target.classList.add('zym_active');
    zym_renderRows(zym_target.getAttribute('data-zym-tab'));
  });
}

// 功能：页面加载后渲染默认页签「深涨」并初始化事件
zym_renderRows('zym_shenzhang');
zym_initTabs();
