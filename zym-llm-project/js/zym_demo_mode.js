/**
 * 作者：赵予萌 | 学号：219
 * 使用大模型：GLM-5.3-Flash
 * 功能名称：LLM项目演示模式（接口不可用时自动切换预录数据）
 * 建立时间：2026-12-21 17:57:17
 * 说明：演示模式降级脚本（全站统一拦截层）
 *       页面部署在纯静态托管（如 GitHub Pages / 本项目 3004 静态服务器）上时，
 *       /api/* 接口不存在，本脚本会拦截失败的请求并返回按真实接口格式
 *       预录的模拟数据（JSON / SSE 流式），保证 12 个页面无后端也能完整浏览。
 *       若真实接口正常返回（res.ok），拦截层一律原样放行，不影响真后端使用。
 */
(function () {
  'use strict';

  /* ================= 基础状态 ================= */

  var zym_native_fetch = window.fetch ? window.fetch.bind(window) : null;
  var zym_demo_active = false;           // 是否已进入演示模式（静态环境 / 接口不可用）
  var zym_badge_shown = false;           // 徽标是否已插入
  var zym_demo_kb_next_id = 100;         // 知识库模拟文件的下一个 ID
  var zym_demo_session_next_id = 100;    // 酷狗 AI 模拟会话的下一个 ID
  var zym_demo_msg_next_id = 1000;       // 模拟会话消息的下一个 ID

  /* ================= 时间与通用工具 ================= */

  // 功能：生成 yyyy-MM-dd HH:mm:ss 格式的当前时间字符串，模拟接口的时间字段
  function zym_now_text() {
    var zym_d = new Date();
    function zym_pad(z) { return z < 10 ? '0' + z : '' + z; }
    return zym_d.getFullYear() + '-' + zym_pad(zym_d.getMonth() + 1) + '-' + zym_pad(zym_d.getDate()) +
      ' ' + zym_pad(zym_d.getHours()) + ':' + zym_pad(zym_d.getMinutes()) + ':' + zym_pad(zym_d.getSeconds());
  }

  // 功能：把对象包装成 HTTP 200 的 JSON Response，供拦截层返回给页面
  function zym_json_response(zym_obj) {
    try {
      return new Response(JSON.stringify(zym_obj), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    } catch (zym_err) {
      // 极老浏览器不支持 Response 构造器时，退化为 Promise 拒绝，页面走原有错误提示
      return Promise.reject(zym_err);
    }
  }

  // 功能：按关键词从预录回复库中挑选一条与提问主题呼应的回复
  function zym_pick_reply(zym_bank, zym_question, zym_default_reply) {
    var zym_text = (zym_question || '').toLowerCase();
    for (var zym_i = 0; zym_i < zym_bank.length; zym_i++) {
      var zym_item = zym_bank[zym_i];
      for (var zym_j = 0; zym_j < zym_item.zym_keys.length; zym_j++) {
        if (zym_text.indexOf(zym_item.zym_keys[zym_j]) !== -1) {
          return zym_item.zym_reply;
        }
      }
    }
    return zym_default_reply;
  }

  /* ================= 演示模式徽标与后端探测 ================= */

  // 功能：激活演示模式——置 zym_demoActive=true，并在 body 右上角插入「演示模式」橙色胶囊徽标（样式全部内联，不改动页面 CSS）
  function zym_activate_demo() {
    if (zym_demo_active) {
      return;
    }
    zym_demo_active = true;
    window.zym_demoActive = true; // 供控制台或页面脚本查询当前是否处于演示模式
    if (zym_badge_shown) {
      return;
    }
    zym_badge_shown = true;
    var zym_insert = function () {
      if (!document.body) {
        return;
      }
      var zym_badge = document.createElement('div');
      zym_badge.className = 'zym_demo_badge';
      zym_badge.textContent = '⚠️ 演示模式 · 预录数据';
      zym_badge.style.cssText =
        'position:fixed;top:12px;right:12px;z-index:2147483000;' +
        'background:linear-gradient(90deg,#ff9500,#ff6a00);color:#fff;' +
        'font:600 13px/1 "Microsoft YaHei",sans-serif;' +
        'padding:8px 16px;border-radius:999px;letter-spacing:1px;' +
        'box-shadow:0 4px 14px rgba(255,106,0,.4);' +
        'pointer-events:none;user-select:none;';
      document.body.appendChild(zym_badge);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', zym_insert);
    } else {
      zym_insert();
    }
  }

  // 功能：页面加载后用原生 fetch 探测一次真实后端（/api/health）：HTTP 状态非 2xx 或网络错误则判定为静态环境，激活演示模式
  function zym_probe_backend() {
    if (!zym_native_fetch) {
      return;
    }
    zym_native_fetch('/api/health?zym_probe=' + Date.now(), { method: 'GET' })
      .then(function (zym_res) {
        if (!zym_res || !zym_res.ok) {
          zym_activate_demo();
        }
      })
      .catch(function () {
        zym_activate_demo();
      });
  }

  /* ================= 预录数据：科技新闻 ================= */

  var zym_demo_news = [
    { zym_id: 1, zym_title: '国产大模型开源生态加速成型', zym_summary: '多家厂商陆续开放模型权重与推理工具链，开发者可在本地一键部署中小参数模型，社区评测活跃度持续上升。', zym_content: '近两个月，国产大模型开源生态明显提速：权重开放、工具链标准化、本地部署门槛持续降低，高校与个人开发者的复现和微调项目数量快速增长，推动应用层创新进入快车道。', zym_source: '科技日报', zym_publish_time: '2026-12-18 09:30:00', zym_cover_img: './images/zym_news_01.svg' },
    { zym_id: 2, zym_title: 'WebAssembly 在前端图像处理中的落地实践', zym_summary: '借助 Wasm 加速，浏览器端图像滤镜与压缩的耗时相比纯 JS 降低 60% 以上，多个图片类站点已完成迁移。', zym_content: '工程团队将图像算法核心编译为 WebAssembly 模块，配合 Worker 并行调度，在浏览器内完成了原本需要服务端处理的滤镜流水线，首屏耗时与服务器成本同步下降。', zym_source: '前端之窗', zym_publish_time: '2026-12-15 14:20:00', zym_cover_img: './images/zym_news_02.svg' },
    { zym_id: 3, zym_title: '浏览器原生支持更多流式渲染能力', zym_summary: 'ReadableStream 与 SSE 组合让打字机式界面无需依赖第三方库，长文本对话类页面体验进一步接近原生应用。', zym_content: '主流浏览器已统一支持流式读取响应体，配合 SSE 事件帧即可逐字渲染大模型输出；开发者只需 fetch + getReader 十余行代码即可实现打字机效果。', zym_source: 'InfoQ 中文站', zym_publish_time: '2026-12-12 11:05:00', zym_cover_img: './images/zym_news_03.svg' },
    { zym_id: 4, zym_title: '语音识别模型小型化：端侧实时转写成为可能', zym_summary: '参数量压缩后的 ASR 模型可在普通手机上实时转写，延迟进入 200 毫秒级，会议记录类应用率先受益。', zym_content: '通过蒸馏与量化，新一代端侧 ASR 模型在保持识别准确率的同时将体积压缩到原先的十分之一，断网场景下也能完成连续语音转写，隐私数据不出设备。', zym_source: '机器之心', zym_publish_time: '2026-12-08 16:40:00', zym_cover_img: './images/zym_news_04.svg' },
    { zym_id: 5, zym_title: '知识库 RAG 检索方案在客服场景的准确率提升', zym_summary: '关键词检索叠加语义重排后，客服机器人回答的可追溯性显著增强，回答错误率下降约三成。', zym_content: '新的 RAG 管线在召回阶段引入中文二元组分词与来源标注，回答末尾自动引用命中的资料文件，使客服答案可核对、可回滚，在企业知识库场景获得落地验证。', zym_source: '云头条', zym_publish_time: '2026-12-05 10:15:00', zym_cover_img: './images/zym_news_05.svg' },
    { zym_id: 6, zym_title: 'MySQL 8.4 LTS 版本发布：性能与安全双升级', zym_summary: '新版本优化了连接池与查询缓存策略，默认启用更严格的密码策略，迁移工具链同步更新。', zym_content: 'MySQL 8.4 作为长期支持版本，在高并发读写下吞吐提升明显；官方同时给出从 5.7 / 8.0 平滑升级的检查清单，社区建议新项目直接采用 LTS 版本。', zym_source: '开源中国', zym_publish_time: '2026-12-01 09:00:00', zym_cover_img: './images/zym_news_06.svg' },
    { zym_id: 7, zym_title: '多模态视觉模型可解释性研究取得进展', zym_summary: '新的归因方法能把模型描述与画面区域对应起来，图像识别结果不再"黑盒"，审核场景更放心。', zym_content: '研究团队提出基于注意力回传的区域归因方案，为视觉模型输出的每句话标注其依据的图像区域，在内容审核与辅助医疗阅读等高风险场景提升了可信度。', zym_source: '新智元', zym_publish_time: '2026-11-26 13:30:00', zym_cover_img: './images/zym_news_07.svg' },
    { zym_id: 8, zym_title: 'Express 5 正式版发布：路由与错误处理更简洁', zym_summary: 'Promise 风格的错误自动捕获减少 try/catch 样板代码，路由匹配性能提升，社区中间件完成兼容迁移。', zym_content: 'Express 5 将异步处理器中抛出的异常自动交给错误中间件，避免了手工包装；同时更新了 path-to-regexp 路由语法，官方文档提供了详细的迁移指南。', zym_source: 'Node 社区周刊', zym_publish_time: '2026-11-22 15:45:00', zym_cover_img: './images/zym_news_08.svg' },
    { zym_id: 9, zym_title: '静态站点托管平台全面提升边缘缓存能力', zym_summary: 'GitHub Pages 等平台加强边缘节点与缓存策略，纯静态站点的全球访问速度进一步逼近动态 CDN。', zym_content: '平台侧优化了资源指纹与缓存失效联动，静态资源命中率提升；配合"演示模式"式的纯前端降级方案，课程作业与个人项目可以零成本稳定在线展示。', zym_source: '开发者头条', zym_publish_time: '2026-11-18 08:50:00', zym_cover_img: './images/zym_news_09.svg' },
    { zym_id: 10, zym_title: '前端工程化新趋势：无构建部署与单文件组件', zym_summary: '越来越多教学项目回归"一个 HTML 即一个应用"的形态，配合原生 ES Module 免构建直接上线。', zym_content: '无构建部署强调用浏览器原生能力替代打包工具：ES Module、Import Map 与原生模板让小型项目省去依赖安装与编译环节，教学演示与静态托管场景尤其友好。', zym_source: '稀土掘金', zym_publish_time: '2026-11-14 12:00:00', zym_cover_img: './images/zym_news_10.svg' }
  ];

  /* ================= 预录数据：图文列表 ================= */

  var zym_demo_gallery = [
    { zym_id: 1, zym_title: '城市黄昏 · 天际线', zym_description: '写字楼玻璃幕墙反射出橙红色晚霞，高架桥上车流拉出光轨，天空由暖橙渐变到蓝紫。', zym_img_url: './images/zym_gallery_01.jpg', zym_category: '城市风光', zym_create_time: '2026-12-16 20:30:00' },
    { zym_id: 2, zym_title: '清晨薄雾 · 湖面', zym_description: '日出前的湖面浮着轻雾，远山只剩剪影，近处芦苇挂着露水，画面安静而通透。', zym_img_url: './images/zym_gallery_02.jpg', zym_category: '自然生态', zym_create_time: '2026-12-12 06:45:00' },
    { zym_id: 3, zym_title: '机械键盘 · 桌面一角', zym_description: '侧刻键帽与 RGB 背光在暗环境中形成冷暖对比，桌面木纹质感清晰。', zym_img_url: './images/zym_gallery_03.jpg', zym_category: '科技产品', zym_create_time: '2026-12-08 22:10:00' },
    { zym_id: 4, zym_title: '夜市烟火 · 小吃摊', zym_description: '铁板上的热气在灯下升起，摊主翻勺的瞬间被定格，充满市井烟火气。', zym_img_url: './images/zym_gallery_04.jpg', zym_category: '美食记录', zym_create_time: '2026-12-03 19:20:00' },
    { zym_id: 5, zym_title: '秋日银杏 · 林间小道', zym_description: '金黄银杏叶铺满步道，阳光穿过枝叶洒下光斑，行人脚印延伸向远处。', zym_img_url: './images/zym_gallery_05.jpg', zym_category: '自然生态', zym_create_time: '2026-11-28 15:00:00' },
    { zym_id: 6, zym_title: '极简工作台', zym_description: '白色桌面上只留显示器、笔记本与一盏台灯，线条干净，是典型的效率型布置。', zym_img_url: './images/zym_gallery_06.jpg', zym_category: '科技产品', zym_create_time: '2026-11-24 10:35:00' },
    { zym_id: 7, zym_title: '雨后街巷 · 霓虹', zym_description: '雨后路面倒映着店铺霓虹，行人撑伞走过，冷暖色在湿漉漉的石板路上交汇。', zym_img_url: './images/zym_gallery_07.jpg', zym_category: '城市风光', zym_create_time: '2026-11-19 21:05:00' },
    { zym_id: 8, zym_title: '山间云海 · 日出', zym_description: '云海在山谷间翻涌，第一缕阳光把云顶染成金色，观景台上的剪影遥望东方。', zym_img_url: './images/zym_gallery_08.jpg', zym_category: '自然生态', zym_create_time: '2026-11-15 05:55:00' }
  ];

  /* ================= 预录数据：知识库文件（内存态，支持上传/删除） ================= */

  var zym_demo_kb_store = {
    site: [
      { zym_id: 1, zym_name: 'zym_kb_website_manual.txt', zym_type: '.txt', zym_size: 2780, zym_chunk_count: 6, zym_scope: 'site', zym_create_time: '2026-11-25 10:12:30' },
      { zym_id: 2, zym_name: 'zym_kb_course_faq.txt', zym_type: '.txt', zym_size: 2814, zym_chunk_count: 5, zym_scope: 'site', zym_create_time: '2026-11-25 10:12:31' }
    ],
    bili: [
      { zym_id: 11, zym_name: '哔哩哔哩番剧与会员体系.pptx', zym_type: '.pptx', zym_size: 4076, zym_chunk_count: 8, zym_scope: 'bili', zym_create_time: '2026-12-01 09:00:00' },
      { zym_id: 12, zym_name: '哔哩哔哩社区规范与投稿指南.docx', zym_type: '.docx', zym_size: 2118, zym_chunk_count: 4, zym_scope: 'bili', zym_create_time: '2026-12-01 09:00:05' }
    ],
    kugou: [
      { zym_id: 21, zym_name: '酷狗音乐会员与音质指南.pptx', zym_type: '.pptx', zym_size: 5819, zym_chunk_count: 9, zym_scope: 'kugou', zym_create_time: '2026-12-02 08:30:00' },
      { zym_id: 22, zym_name: '酷狗音乐歌单与社区规范.docx', zym_type: '.docx', zym_size: 3457, zym_chunk_count: 5, zym_scope: 'kugou', zym_create_time: '2026-12-02 08:30:05' }
    ]
  };

  // 功能：根据接口前缀解析知识库作用域（site / bili / kugou）
  function zym_kb_scope_of(zym_path) {
    if (zym_path.indexOf('/api/bili-kb/') === 0) { return 'bili'; }
    if (zym_path.indexOf('/api/kugou-kb/') === 0) { return 'kugou'; }
    return 'site';
  }

  /* ================= 预录数据：酷狗 AI 会话（内存态，支持增删改） ================= */

  var zym_demo_sessions = [
    {
      zym_id: 1,
      zym_title: '推荐通勤歌单',
      zym_create_time: '2026-12-01 09:30:00',
      zym_update_time: '2026-12-01 09:32:10',
      zym_msgs: [
        { zym_id: 1, zym_session_id: 1, zym_role: 'user', zym_content: '推荐几首适合通勤路上听的歌，简单说明理由', zym_create_time: '2026-12-01 09:30:00' },
        { zym_id: 2, zym_session_id: 1, zym_role: 'assistant', zym_content: '按场景帮你挑了几首适合通勤路上听的歌：\n1. 《晴天》周杰伦——前奏一响，早高峰都变温柔了；\n2. 《平凡之路》朴树——节奏稳，地铁上听刚刚好；\n3. 《起风了》买辣椒也用券——副歌开口跪，堵车也不烦；\n4. 《夜空中最亮的星》逃跑计划——适合傍晚回家的路上单曲循环。\n以上推荐可以在酷狗搜索歌单「通勤必备」一键收藏～', zym_create_time: '2026-12-01 09:32:10' }
      ]
    },
    {
      zym_id: 2,
      zym_title: '会员权益咨询',
      zym_create_time: '2026-12-02 20:10:00',
      zym_update_time: '2026-12-02 20:12:30',
      zym_msgs: [
        { zym_id: 3, zym_session_id: 2, zym_role: 'user', zym_content: '酷狗会员有哪些权益？', zym_create_time: '2026-12-02 20:10:00' },
        { zym_id: 4, zym_session_id: 2, zym_role: 'assistant', zym_content: '酷狗音乐会员主要权益有：\n- 千万曲库畅听，付费歌曲随意听；\n- 蝰蛇音效、超品音质（HQ/无损/Hi-Res）解锁；\n- 无广告打扰，下载加速；\n- K 歌伴奏、沉浸式听歌模式等增值功能。\n具体价格与活动以酷狗 App 内实际显示为准～', zym_create_time: '2026-12-02 20:12:30' }
      ]
    }
  ];

  // 功能：模拟 GET /api/bili/sessions，返回会话列表（附消息条数）
  function zym_session_list() {
    var zym_list = zym_demo_sessions.map(function (zym_s) {
      return {
        zym_id: zym_s.zym_id,
        zym_title: zym_s.zym_title,
        zym_create_time: zym_s.zym_create_time,
        zym_update_time: zym_s.zym_update_time,
        zym_message_count: zym_s.zym_msgs.length
      };
    });
    return { code: 0, msg: '获取会话列表成功（演示模式）', data: { zym_total: zym_list.length, zym_list: zym_list } };
  }

  // 功能：模拟 GET /api/bili/sessions/:id/messages，返回某会话历史消息
  function zym_session_messages(zym_id) {
    var zym_target = zym_demo_sessions.filter(function (z) { return z.zym_id === zym_id; })[0];
    if (!zym_target) {
      return { code: 404, msg: '会话不存在（演示模式）', data: null };
    }
    return { code: 0, msg: '获取历史消息成功（演示模式）', data: { zym_total: zym_target.zym_msgs.length, zym_list: zym_target.zym_msgs } };
  }

  /* ================= 预录回复库：在线客服（中华美食街 · 小萌） ================= */

  var zym_service_replies = [
    { zym_keys: ['营业', '几点', '时间', '开门'], zym_reply: '您好，我是中华美食街在线客服小萌～我们每天 10:00 到 22:00 营业，周五、周六延长至 23:00；春节除夕当天 17:00 提前打烊，其余节假日正常营业。欢迎到时候来店里品尝美食！' },
    { zym_keys: ['招牌菜', '菜', '多少钱', '吃', '推荐', '香锅', '炸酱面'], zym_reply: '招牌菜有这些哦：麻辣香锅 38 元（可选微辣、中辣、特辣）、老北京炸酱面 22 元、广式肠粉 18 元、长沙臭豆腐 15 元、手工酸梅汤 8 元。招牌菜均可堂食与外卖，欢迎品尝！' },
    { zym_keys: ['配送', '送', '外卖', '范围', '运费', '起送', '多久'], zym_reply: '我们门店周边 5 公里内支持配送，起送价 30 元，配送费 5 元，满 88 元免配送费，一般 30 到 40 分钟送达；超出 5 公里暂不支持配送，欢迎到店自取～' }
  ];
  var zym_service_default = '您好，我是客服小萌～我可以帮您解答营业时间、招牌菜和配送范围三类问题；菜单以外的内容我暂时无法解答，您可以留下称呼和联系方式，门店会在营业时间内回电。';

  /* ================= 预录回复库：AI 聊天（通用助手） ================= */

  var zym_ai_replies = [
    { zym_keys: ['防抖', 'debounce'], zym_reply: '防抖（debounce）指事件停止触发一段时间后才真正执行一次，适合搜索框输入、窗口缩放等高频场景。示例：\nfunction debounce(fn, delay) {\n  var timer = null;\n  return function () {\n    var args = arguments;\n    clearTimeout(timer);\n    timer = setTimeout(function () { fn.apply(null, args); }, delay);\n  };\n}\n用法：把输入框的回调包成 debounce(搜索, 300)，用户停止输入 300 毫秒后才发起请求。' },
    { zym_keys: ['restful', 'rest'], zym_reply: 'RESTful API 是一种基于 HTTP 动词（GET/POST/PUT/DELETE）对资源 URL 进行增删改查的接口设计风格，特点是无状态、语义清晰，例如 GET /api/news 获取新闻列表、DELETE /api/kb/files/1 删除文件。' },
    { zym_keys: ['介绍', '你是谁', ' yourself', '你自己'], zym_reply: '我是一个乐于助人的中文 AI 助手，可以回答问题、解释概念、给出代码示例，也可以帮你梳理思路。当前处于演示模式，回复为预录内容；真实部署时会由大模型实时生成。' }
  ];
  var zym_ai_default = '这是一条演示模式的预录回复：当前后端未启动，无法调用真实大模型，但页面的流式输出与交互逻辑与真实接口完全一致。你可以试试下方的快捷提问按钮，或换一个问题继续体验。';

  /* ================= 预录回复库：酷狗音乐 AI 小助手（小酷） ================= */

  var zym_bili_replies = [
    { zym_keys: ['通勤', '路上', '开车', '地铁', '推荐几首'], zym_reply: '按场景帮你挑了几首适合通勤路上听的歌：\n1. 《晴天》周杰伦——前奏一响，早高峰都变温柔了；\n2. 《平凡之路》朴树——节奏稳，地铁上听刚刚好；\n3. 《起风了》买辣椒也用券——副歌开口跪，堵车也不烦；\n4. 《夜空中最亮的星》逃跑计划——适合傍晚回家的路上单曲循环。\n以上推荐可以在酷狗搜索歌单「通勤必备」一键收藏～' },
    { zym_keys: ['起名', '名字', '歌单名', '起五个'], zym_reply: '「深夜写作业」主题歌单名字来啦：\n1. 夜色掩护做题法\n2. 凌晨两点的台灯\n3. 笔尖与月光\n4. 熬夜冠军 BGM\n5. 作业未半而中道崩阻（谨慎使用）\n喜欢哪个直接拿去用，也可以让小酷再想一批～' },
    { zym_keys: ['开口跪', '梗', '弹幕', '热梗'], zym_reply: '「开口跪」是听歌弹幕里的高频热梗：形容一首歌刚开口唱第一句，就直接把听众“唱跪了”，意思是歌手开口第一句就非常惊艳、唱功炸裂。类似的还有“开口脆”“一开口就是老江湖了”，都用来夸赞开口第一句的表现～' },
    { zym_keys: ['会员', '权益', '音质', 'vip'], zym_reply: '酷狗音乐会员主要权益有：\n- 千万曲库畅听，付费歌曲随意听；\n- 蝰蛇音效、超品音质（HQ/无损/Hi-Res）解锁；\n- 无广告打扰，下载加速；\n- K 歌伴奏、沉浸式听歌模式等增值功能。\n具体价格与活动以酷狗 App 内实际显示为准～' }
  ];
  var zym_bili_default = '你好呀，我是酷狗音乐 AI 小助手小酷～可以帮你推荐歌曲和歌单、给歌单起名字、解释听歌热梗，也可以聊聊会员与音质权益。试试下方快捷按钮，或者直接提问吧！';

  /* ================= 预录回复库：知识库问答（本站 site） ================= */

  var zym_kb_sources_site = [
    { zym_name: 'zym_kb_website_manual.txt', zym_score: 9, zym_snippet: '本站页面结构与功能说明：首页、数据库、新闻、图文、客服、AI 聊天、知识库、图像/语音识别等。' },
    { zym_name: 'zym_kb_course_faq.txt', zym_score: 6, zym_snippet: '常见问题：技术栈为原生 HTML/CSS/JS + Node.js + Express + MySQL。' }
  ];
  var zym_kb_replies_site = [
    { zym_keys: ['页面', '网站有哪些', '有哪些页面'], zym_reply: '本站目前共有 12 个页面：首页、数据库连接测试、科技新闻、图文列表、在线客服、AI 聊天、知识库问答、图像识别、语音识别、酷狗音乐 AI 小助手、酷狗音乐知识库、LLM 实践测试展示。可以从首页的卡片入口进入各页面。\n【来源：zym_kb_website_manual.txt】' },
    { zym_keys: ['技术栈', '技术', '框架', '什么语言'], zym_reply: '前端使用原生 HTML + CSS + JavaScript（无框架），后端使用 Node.js + Express，数据存储使用 MySQL（mysql2 连接池），大模型能力通过硅基流动与七牛云 API 接入，知识库采用关键词检索的 RAG 方案。\n【来源：zym_kb_course_faq.txt】' },
    { zym_keys: ['json', '格式'], zym_reply: '接口统一返回 JSON：{ "code": 0, "msg": "提示信息", "data": { ... } }。code 为 0 表示成功，非 0 表示业务失败；data 里携带具体数据，例如 /api/news 返回 { zym_total, zym_list }。\n【来源：zym_kb_website_manual.txt】' },
    { zym_keys: ['启动', '后端', '运行', '部署'], zym_reply: '启动后端：进入 backend 目录执行 node server.js，服务监听 8219 端口，需提前在 .env 配置 MySQL 与各家 API Key；然后通过 http://localhost:8219/页面名.html 访问。使用演示版时无需启动后端，页面会自动降级展示预录内容。\n【来源：zym_kb_course_faq.txt】' }
  ];
  var zym_kb_default_site = '这是演示模式的预录回答：知识库检索到与问题最相关的资料后，会交给大模型生成 200 字以内的回答，并在下方标注来源文件。真实部署时回答完全基于上传的资料生成。\n【来源：zym_kb_website_manual.txt】';

  /* ================= 预录回复库：知识库问答（酷狗 / bili 作用域） ================= */

  var zym_kb_sources_kugou = [
    { zym_name: '酷狗音乐会员与音质指南.pptx', zym_score: 10, zym_snippet: '会员权益：曲库畅听、蝰蛇音效、无损/Hi-Res 音质、无广告等。' },
    { zym_name: '酷狗音乐歌单与社区规范.docx', zym_score: 7, zym_snippet: '歌单创建与管理：我的页创建歌单、添加歌曲、排序与隐私设置。' }
  ];
  var zym_kb_replies_kugou = [
    { zym_keys: ['会员', '权益', '音质'], zym_reply: '酷狗会员权益包括：千万曲库畅听、付费歌曲免费下载、蝰蛇音效与无损/Hi-Res 音质解锁、无广告、K 歌伴奏等；会员分豪华 VIP 与音乐包两档，价格以 App 内为准。\n【来源：酷狗音乐会员与音质指南.pptx】' },
    { zym_keys: ['蝰蛇', '音效'], zym_reply: '蝰蛇音效是酷狗自研的音效系统：在播放页点击「音效」图标，可选择 3D、环绕、超重低音等数十种音效，部分耳机还支持专属调音；会员可解锁全部音效与音质。\n【来源：酷狗音乐会员与音质指南.pptx】' },
    { zym_keys: ['歌单', '创建', '管理'], zym_reply: '创建歌单：在「我的」页点击「创建歌单」，填写名称与简介即可；管理时可在歌单详情页添加或删除歌曲、调整排序、设为公开或私密。\n【来源：酷狗音乐歌单与社区规范.docx】' },
    { zym_keys: ['识曲', '听歌识曲', '识别歌曲'], zym_reply: '听歌识曲：打开 App 侧边栏的「听歌识曲」，让它“听”当前播放的音乐，几秒内即可识别歌名与歌手；录屏或哼唱也可以识别，结果可直接加入收藏。\n【来源：酷狗音乐歌单与社区规范.docx】' }
  ];
  var zym_kb_default_kugou = '这是演示模式的预录回答：酷狗知识库基于上传的会员指南与社区规范文档做关键词检索，再由大模型生成简要回答并标注来源。\n【来源：酷狗音乐会员与音质指南.pptx】';

  /* ================= SSE 流式模拟 ================= */

  // 功能：构造可流式读取的 SSE Response：先下发 zym_meta 事件，再按 30~60ms/字 逐段输出预录回复，最后发送 [DONE]
  function zym_sse_response(zym_meta, zym_reply_text) {
    var zym_encoder = new TextEncoder();
    var zym_index = 0;
    var zym_stream = new ReadableStream({
      start: function (zym_controller) {
        // 先下发元信息（模型 / 来源 / 完整提示词），与真实后端的首帧一致
        try {
          zym_controller.enqueue(zym_encoder.encode('data: ' + JSON.stringify({ zym_meta: zym_meta }) + '\n\n'));
        } catch (zym_ignore) { /* 流已被取消则直接结束 */ }

        // 功能：逐字输出预录回复，模拟大模型打字机效果
        var zym_step = function () {
          if (zym_index >= zym_reply_text.length) {
            try {
              zym_controller.enqueue(zym_encoder.encode('data: [DONE]\n\n'));
              zym_controller.close();
            } catch (zym_ignore) { /* 流已被取消则忽略 */ }
            return;
          }
          var zym_char = zym_reply_text.charAt(zym_index);
          zym_index++;
          var zym_frame = { choices: [{ delta: { content: zym_char } }] };
          try {
            zym_controller.enqueue(zym_encoder.encode('data: ' + JSON.stringify(zym_frame) + '\n\n'));
          } catch (zym_ignore) { /* 流已被取消则停止输出 */ return; }
          setTimeout(zym_step, 30 + Math.round(Math.random() * 30));
        };
        setTimeout(zym_step, 220);
      }
    });
    return new Response(zym_stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' }
    });
  }

  // 功能：从聊天类请求体中取出最后一条用户提问，用于挑选主题呼应的预录回复
  function zym_last_user_message(zym_body) {
    if (zym_body && Array.isArray(zym_body.zym_messages)) {
      for (var zym_i = zym_body.zym_messages.length - 1; zym_i >= 0; zym_i--) {
        if (zym_body.zym_messages[zym_i] && zym_body.zym_messages[zym_i].zym_role === 'user') {
          return zym_body.zym_messages[zym_i].zym_content || '';
        }
      }
    }
    return '';
  }

  // 功能：根据流式接口路径返回对应的 SSE 模拟响应（客服 / AI 聊天 / 酷狗小酷）
  function zym_mock_chat_stream(zym_path, zym_body) {
    var zym_question = zym_last_user_message(zym_body);
    if (zym_path.indexOf('/api/ai/chat/stream') === 0) {
      return zym_sse_response(
        { zym_provider: '硅基流动（演示）', zym_model: 'Qwen/Qwen2.5-7B-Instruct', zym_prompt: [{ role: 'system', content: '通用 AI 聊天（演示模式预录）' }] },
        zym_pick_reply(zym_ai_replies, zym_question, zym_ai_default)
      );
    }
    if (zym_path.indexOf('/api/bili/chat/stream') === 0) {
      return zym_sse_response(
        { zym_provider: '硅基流动（演示）', zym_model: 'Qwen/Qwen2.5-7B-Instruct', zym_prompt: [{ role: 'system', content: '酷狗音乐 AI 小助手（演示模式预录）' }] },
        zym_pick_reply(zym_bili_replies, zym_question, zym_bili_default)
      );
    }
    return zym_sse_response(
      { zym_provider: '七牛云（演示）', zym_model: 'qiniu/conatus-free', zym_prompt: [{ role: 'system', content: '中华美食街在线客服（演示模式预录）' }] },
      zym_pick_reply(zym_service_replies, zym_question, zym_service_default)
    );
  }

  // 功能：根据知识库作用域返回问答用的预录回复与检索来源
  function zym_mock_kb_ask(zym_path, zym_body) {
    var zym_question = (zym_body && zym_body.zym_question) || '';
    var zym_is_kugou = zym_kb_scope_of(zym_path) !== 'site';
    return zym_sse_response(
      { zym_sources: zym_is_kugou ? zym_kb_sources_kugou : zym_kb_sources_site, zym_model: 'Qwen/Qwen2.5-7B-Instruct', zym_prompt: [{ role: 'system', content: '知识库 RAG 问答（演示模式预录）' }] },
      zym_pick_reply(zym_is_kugou ? zym_kb_replies_kugou : zym_kb_replies_site, zym_question, zym_is_kugou ? zym_kb_default_kugou : zym_kb_default_site)
    );
  }

  /* ================= 各接口的 JSON 模拟 ================= */

  // 功能：从 FormData 里取出指定字段的文件名（演示时显示“识别到了哪个文件”）
  function zym_form_filename(zym_form, zym_key, zym_fallback) {
    if (zym_form && typeof zym_form.get === 'function') {
      var zym_file = zym_form.get(zym_key);
      if (zym_file && zym_file.name) {
        return zym_file.name;
      }
    }
    return zym_fallback;
  }

  // 功能：根据请求方法与路径构造模拟 JSON 数据（流式接口单独走 zym_mock_chat_stream / zym_mock_kb_ask）
  function zym_mock_json(zym_method, zym_path, zym_body, zym_form) {
    // 健康检查
    if (zym_path === '/api/health') {
      return { code: 0, msg: '服务运行正常（演示模式）', data: { zym_status: 'ok', zym_time: new Date().toISOString() } };
    }
    // 数据库连接测试
    if (zym_path === '/api/database/default') {
      return { code: 0, msg: '获取默认连接信息成功（演示模式）', data: { zym_host: 'localhost', zym_user: 'root', zym_password: '', zym_database: 'zym_llm' } };
    }
    if (zym_path === '/api/database/connect') {
      var zym_user = zym_body && String(zym_body.zym_user || '').trim();
      if (!zym_user) {
        return { code: 400, msg: '用户名不能为空', data: null };
      }
      return {
        code: 0,
        msg: '数据库连接成功（演示模式模拟数据）',
        data: { zym_version: '8.0.36', zym_databases: ['information_schema', 'mysql', 'performance_schema', 'sys', 'zym_llm'] }
      };
    }
    // 科技新闻 / 图文列表
    if (zym_path === '/api/news') {
      return { code: 0, msg: '获取新闻列表成功（演示模式预录数据）', data: { zym_total: zym_demo_news.length, zym_list: zym_demo_news } };
    }
    if (zym_path === '/api/gallery') {
      return { code: 0, msg: '获取图文列表成功（演示模式预录数据）', data: { zym_total: zym_demo_gallery.length, zym_list: zym_demo_gallery } };
    }
    // 各页 info 配置接口
    if (zym_path === '/api/chat/info') {
      return { code: 0, msg: '获取客服配置成功（演示模式）', data: { zym_provider: '七牛云 Qiniu（演示）', zym_model: 'qiniu/conatus-free' } };
    }
    if (zym_path === '/api/ai/chat/info') {
      return { code: 0, msg: '获取 AI 聊天配置成功（演示模式）', data: { zym_provider: '硅基流动 SiliconFlow（演示）', zym_model: 'Qwen/Qwen2.5-7B-Instruct' } };
    }
    if (zym_path === '/api/bili/info') {
      return { code: 0, msg: '获取酷狗音乐 AI 助手配置成功（演示模式）', data: { zym_provider: '硅基流动 SiliconFlow（演示）', zym_model: 'Qwen/Qwen2.5-7B-Instruct', zym_name: '酷狗音乐 AI 小助手' } };
    }
    // 酷狗 AI 会话管理
    if (zym_path === '/api/bili/sessions' && zym_method === 'GET') {
      return zym_session_list();
    }
    if (zym_path === '/api/bili/sessions' && zym_method === 'POST') {
      var zym_title = (zym_body && String(zym_body.zym_title || '').trim()) || '新会话';
      var zym_new_session = { zym_id: zym_demo_session_next_id++, zym_title: zym_title, zym_create_time: zym_now_text(), zym_update_time: zym_now_text(), zym_msgs: [] };
      zym_demo_sessions.unshift(zym_new_session);
      return { code: 0, msg: '新建会话成功（演示模式）', data: { zym_id: zym_new_session.zym_id, zym_title: zym_new_session.zym_title } };
    }
    var zym_session_match = zym_path.match(/^\/api\/bili\/sessions\/(\d+)$/);
    if (zym_session_match) {
      var zym_sid = parseInt(zym_session_match[1], 10);
      var zym_session = zym_demo_sessions.filter(function (z) { return z.zym_id === zym_sid; })[0];
      if (zym_method === 'PATCH') {
        if (!zym_session) { return { code: 404, msg: '会话不存在（演示模式）', data: null }; }
        zym_session.zym_title = (zym_body && String(zym_body.zym_title || '').trim()) || zym_session.zym_title;
        zym_session.zym_update_time = zym_now_text();
        return { code: 0, msg: '重命名成功（演示模式）', data: { zym_id: zym_session.zym_id, zym_title: zym_session.zym_title } };
      }
      if (zym_method === 'DELETE') {
        if (!zym_session) { return { code: 404, msg: '会话不存在（演示模式）', data: null }; }
        zym_demo_sessions = zym_demo_sessions.filter(function (z) { return z.zym_id !== zym_sid; });
        return { code: 0, msg: '删除会话成功（演示模式）', data: { zym_id: zym_sid } };
      }
    }
    var zym_msg_match = zym_path.match(/^\/api\/bili\/sessions\/(\d+)\/messages$/);
    if (zym_msg_match) {
      var zym_mid = parseInt(zym_msg_match[1], 10);
      var zym_owner = zym_demo_sessions.filter(function (z) { return z.zym_id === zym_mid; })[0];
      if (zym_method === 'GET') {
        return zym_session_messages(zym_mid);
      }
      if (zym_method === 'POST' && zym_owner) {
        var zym_role = (zym_body && zym_body.zym_role) || 'user';
        var zym_content = (zym_body && typeof zym_body.zym_content === 'string') ? zym_body.zym_content : '';
        var zym_msg_id = zym_demo_msg_next_id++;
        zym_owner.zym_msgs.push({ zym_id: zym_msg_id, zym_session_id: zym_mid, zym_role: zym_role, zym_content: zym_content, zym_create_time: zym_now_text() });
        zym_owner.zym_update_time = zym_now_text();
        return { code: 0, msg: '保存消息成功（演示模式）', data: { zym_id: zym_msg_id } };
      }
    }
    // 知识库：info / files / upload / delete
    if (/^\/api\/(kb|bili-kb|kugou-kb)\/info$/.test(zym_path)) {
      var zym_scope_info = zym_kb_scope_of(zym_path);
      var zym_files_info = zym_demo_kb_store[zym_scope_info];
      var zym_chunks_info = zym_files_info.reduce(function (zym_sum, zym_f) { return zym_sum + zym_f.zym_chunk_count; }, 0);
      return {
        code: 0,
        msg: '获取知识库配置成功（演示模式）',
        data: {
          zym_provider: '硅基流动（演示）',
          zym_model: 'Qwen/Qwen2.5-7B-Instruct',
          zym_file_total: zym_files_info.length,
          zym_chunk_total: zym_chunks_info,
          zym_support: ['.txt', '.md', '.pdf', '.docx', '.pptx', '.doc', '.ppt']
        }
      };
    }
    if (/^\/api\/(kb|bili-kb|kugou-kb)\/files$/.test(zym_path) && zym_method === 'GET') {
      var zym_scope_files = zym_kb_scope_of(zym_path);
      var zym_files = zym_demo_kb_store[zym_scope_files];
      var zym_chunk_total = zym_files.reduce(function (zym_sum, zym_f) { return zym_sum + zym_f.zym_chunk_count; }, 0);
      return { code: 0, msg: '获取知识库文件成功（演示模式）', data: { zym_total: zym_files.length, zym_chunk_total: zym_chunk_total, zym_list: zym_files } };
    }
    if (/^\/api\/(kb|bili-kb|kugou-kb)\/upload$/.test(zym_path) && zym_method === 'POST') {
      var zym_scope_up = zym_kb_scope_of(zym_path);
      var zym_up_name = zym_form_filename(zym_form, 'zym_file', 'zym_demo_knowledge.txt');
      var zym_up_ext = (zym_up_name.match(/\.[a-z0-9]+$/i) || ['.txt'])[0].toLowerCase();
      var zym_up_chunks = 3 + Math.floor(Math.random() * 4);
      var zym_up_file = { zym_id: zym_demo_kb_next_id++, zym_name: zym_up_name, zym_type: zym_up_ext, zym_size: 2048 + Math.floor(Math.random() * 3000), zym_chunk_count: zym_up_chunks, zym_scope: zym_scope_up, zym_create_time: zym_now_text() };
      zym_demo_kb_store[zym_scope_up].push(zym_up_file);
      return { code: 0, msg: '上传成功，已解析 ' + zym_up_chunks + ' 个文本块（演示模式）', data: { zym_id: zym_up_file.zym_id, zym_name: zym_up_file.zym_name, zym_type: zym_up_file.zym_type, zym_size: zym_up_file.zym_size, zym_chunk_count: zym_up_file.zym_chunk_count } };
    }
    var zym_kb_del_match = zym_path.match(/^\/api\/(kb|bili-kb|kugou-kb)\/files\/(\d+)$/);
    if (zym_kb_del_match && zym_method === 'DELETE') {
      var zym_scope_del = zym_kb_scope_of(zym_path);
      var zym_del_id = parseInt(zym_kb_del_match[2], 10);
      var zym_before = zym_demo_kb_store[zym_scope_del].length;
      zym_demo_kb_store[zym_scope_del] = zym_demo_kb_store[zym_scope_del].filter(function (z) { return z.zym_id !== zym_del_id; });
      if (zym_demo_kb_store[zym_scope_del].length === zym_before) {
        return { code: 404, msg: '文件不存在或已删除（演示模式）', data: null };
      }
      return { code: 0, msg: '删除成功（演示模式）', data: { zym_id: zym_del_id } };
    }
    // 图像识别
    if (zym_path === '/api/vision/info') {
      return { code: 0, msg: '获取图像识别配置成功（演示模式）', data: { zym_provider: '硅基流动（演示）', zym_model: 'Qwen/Qwen3-VL-8B-Instruct', zym_support: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'] } };
    }
    if (zym_path === '/api/vision/describe') {
      return {
        code: 0,
        msg: '图像识别成功（演示模式预录描述）',
        data: {
          zym_name: zym_form_filename(zym_form, 'zym_image', 'zym_demo.jpg'),
          zym_model: 'Qwen/Qwen3-VL-8B-Instruct',
          zym_description: '画面主体是一座城市天际线的黄昏景色：前景是几栋高低错落的写字楼，玻璃幕墙反射出橙红色的晚霞；中景有一条横穿画面的高架桥，桥上的车流拉出长长的光轨；远景天空由橙黄渐变到蓝紫色，几朵云被夕阳镶上金边。整体色调温暖，画面层次分明，属于典型的城市风光摄影风格，氛围宁静而富有生活气息。（演示模式预录描述，真实部署时由视觉模型根据上传图片生成）',
          zym_usage: { prompt_tokens: 856, completion_tokens: 198, total_tokens: 1054 }
        }
      };
    }
    // 语音识别
    if (zym_path === '/api/asr/info') {
      return { code: 0, msg: '获取语音识别配置成功（演示模式）', data: { zym_provider: '七牛云 Qiniu（演示）', zym_model: 'qwen-audio-3.0-asr-flash', zym_support: ['.wav', '.mp3', '.m4a', '.aac', '.webm', '.ogg', '.flac'] } };
    }
    if (zym_path === '/api/asr/transcribe') {
      return {
        code: 0,
        msg: '语音识别成功（演示模式预录文本）',
        data: {
          zym_name: zym_form_filename(zym_form, 'zym_audio', 'record.wav'),
          zym_model: 'qwen-audio-3.0-asr-flash',
          zym_text: '今天我们要讲的主题是前端页面降级方案：当后端服务不可用时，可以通过拦截网络请求返回预录数据，让静态页面依然保持完整可浏览的状态。以上就是这段演示音频的转写内容。',
          zym_usage: { seconds: 12 }
        }
      };
    }
    // 其余未预录的接口：统一给出业务失败提示，避免页面把 HTML 当 JSON 解析报未捕获异常
    return { code: 1, msg: '演示模式：该接口暂未提供预录数据（' + zym_method + ' ' + zym_path + '）', data: null };
  }

  // 功能：拦截层总入口——返回某个 /api/ 请求的模拟 Response（JSON 或 SSE 流式）
  function zym_mock_response(zym_method, zym_path, zym_body, zym_form) {
    zym_activate_demo();
    if (zym_path.indexOf('/api/chat/stream') === 0 || zym_path.indexOf('/api/ai/chat/stream') === 0 || zym_path.indexOf('/api/bili/chat/stream') === 0) {
      return zym_mock_chat_stream(zym_path, zym_body);
    }
    if (/^\/api\/(kb|bili-kb|kugou-kb)\/ask$/.test(zym_path)) {
      return zym_mock_kb_ask(zym_path, zym_body);
    }
    return zym_json_response(zym_mock_json(zym_method, zym_path, zym_body, zym_form));
  }

  /* ================= fetch 拦截层 ================= */

  // 功能：包装 window.fetch——非 /api/ 请求原样放行；/api/ 请求先走真实网络，
  //       成功（res.ok）时原样放行；网络错误或 !ok（404 / 5xx 等）时降级返回模拟响应
  if (zym_native_fetch) {
    window.fetch = function (zym_input, zym_init) {
      var zym_url = typeof zym_input === 'string' ? zym_input : (zym_input && zym_input.url) || '';
      if (zym_url.indexOf('/api/') === -1) {
        return zym_native_fetch(zym_input, zym_init);
      }
      var zym_method = 'GET';
      if (zym_input && typeof zym_input === 'object' && zym_input.method) {
        zym_method = String(zym_input.method).toUpperCase();
      } else if (zym_init && zym_init.method) {
        zym_method = String(zym_init.method).toUpperCase();
      }
      var zym_body_obj = null;
      var zym_form = null;
      if (zym_init && typeof zym_init.body === 'string') {
        try { zym_body_obj = JSON.parse(zym_init.body); } catch (zym_ignore) { zym_body_obj = null; }
      } else if (zym_init && zym_init.body && typeof FormData !== 'undefined' && zym_init.body instanceof FormData) {
        zym_form = zym_init.body;
      }
      var zym_path = zym_url.split('?')[0];

      return zym_native_fetch(zym_input, zym_init).then(function (zym_res) {
        if (zym_res && zym_res.ok) {
          return zym_res; // 真实接口正常：一律原样放行，绝不影响真后端
        }
        return zym_mock_response(zym_method, zym_path, zym_body_obj, zym_form); // 404 / 5xx 等：降级模拟
      }).catch(function (zym_err) {
        // 用户主动中断时不做模拟，保持中断语义
        if (zym_init && zym_init.signal && zym_init.signal.aborted) {
          throw zym_err;
        }
        return zym_mock_response(zym_method, zym_path, zym_body_obj, zym_form); // 网络错误：降级模拟
      });
    };
  }

  // 页面加载后立即探测真实后端可用性：静态环境（404 / 网络错误）下直接点亮演示徽标
  zym_probe_backend();

  /* ================= XMLHttpRequest 拦截层（知识库上传走 XHR） ================= */

  var zym_native_open = XMLHttpRequest.prototype.open;
  var zym_native_send = XMLHttpRequest.prototype.send;

  // 功能：包装 XHR.open——记录请求方法与地址，供 send 判断是否需要演示降级
  XMLHttpRequest.prototype.open = function (zym_method, zym_url) {
    this.zym_req_method = String(zym_method || 'GET').toUpperCase();
    this.zym_req_url = String(zym_url || '');
    return zym_native_open.apply(this, arguments);
  };

  // 功能：向 XHR 实例就地注入演示模式的模拟 JSON（改写实例上的 status / responseText 后，页面处理器即可读到模拟数据）
  function zym_inject_xhr_mock(zym_xhr, zym_form) {
    var zym_mock = zym_mock_json(zym_xhr.zym_req_method, zym_xhr.zym_req_url.split('?')[0], null, zym_form);
    var zym_text = JSON.stringify(zym_mock);
    // 用实例自身属性遮蔽原型上的只读 getter，让页面处理器读到模拟数据
    try {
      Object.defineProperty(zym_xhr, 'readyState', { value: 4, configurable: true });
      Object.defineProperty(zym_xhr, 'status', { value: 200, configurable: true });
      Object.defineProperty(zym_xhr, 'responseText', { value: zym_text, configurable: true });
      Object.defineProperty(zym_xhr, 'response', { value: zym_text, configurable: true });
    } catch (zym_ignore) { /* 老浏览器注入失败时保持原错误提示 */ }
  }

  // 功能：包装 XHR.send——/api/ 请求完成时若状态异常（404 等）或发生网络错误（含用 file:// 双击打开页面的场景），
  //       就地注入演示模式的模拟 JSON，再回调页面原本的 onload 处理器
  XMLHttpRequest.prototype.send = function (zym_body) {
    var zym_xhr = this;
    var zym_is_api = zym_xhr.zym_req_url && zym_xhr.zym_req_url.indexOf('/api/') !== -1;
    var zym_page_onload = null;
    var zym_page_onerror = null;

    if (zym_is_api) {
      var zym_form = (zym_body && typeof FormData !== 'undefined' && zym_body instanceof FormData) ? zym_body : null;
      zym_page_onload = zym_xhr.onload;
      zym_page_onerror = zym_xhr.onerror;
      zym_xhr.onload = function (zym_event) {
        var zym_need_mock = zym_xhr.status === 0 || zym_xhr.status >= 400;
        if (zym_need_mock) {
          zym_inject_xhr_mock(zym_xhr, zym_form);
        }
        if (typeof zym_page_onload === 'function') {
          return zym_page_onload.call(zym_xhr, zym_event);
        }
      };
      zym_xhr.onerror = function (zym_event) {
        if (typeof zym_page_onload === 'function') {
          // 网络层失败：注入模拟数据后改走页面的 onload 处理器，保证上传演示在任何环境都能出结果
          zym_inject_xhr_mock(zym_xhr, zym_form);
          return zym_page_onload.call(zym_xhr, zym_event);
        }
        if (typeof zym_page_onerror === 'function') {
          return zym_page_onerror.call(zym_xhr, zym_event);
        }
      };
    }
    return zym_native_send.apply(zym_xhr, arguments);
  };
})();
