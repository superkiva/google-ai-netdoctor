/* Google AI NetDoctor · Frontend Controller (Live Local SSE + GitHub Pages Demo Mode) */
(() => {
  'use strict';

  // Fallback Module Catalog (used when opened statically on GitHub Pages)
  const FALLBACK_MODULES = [
    {
      id: 'local-env', icon: 'tune',
      title: '本机代理与环境健康', titleEn: 'Local Proxy & Environment',
      subtitle: '系统代理、环境变量、Mihomo 状态、连接巡检与直连基准',
      subtitleEn: 'System proxy, env vars, Mihomo runtime, active sockets & direct baseline',
      checks: [
        { id: 'env_proxy', title: '代理环境变量与系统代理一致性', titleEn: 'Proxy Env & System Proxy Consistency', desc: '检查 HTTP_PROXY / HTTPS_PROXY、WinINet 系统代理与 WinHTTP 是否冲突' },
        { id: 'mihomo_status', title: 'Clash / Mihomo 内核运行状态', titleEn: 'Clash / Mihomo Core Runtime', desc: '检测规则/全局模式、TUN 虚拟网卡状态、混合端口与 IPv6 设置' },
        { id: 'conn_audit', title: '实时代理连接与高频进程巡检', titleEn: 'Live Connections & Burst Audit', desc: '识别单节点并发过载或高频建连进程（如后台推送、国内应用误走代理）' },
        { id: 'direct_baseline', title: '本机直连并发基准对照 (12x)', titleEn: 'Direct Baseline Concurrency (12x)', desc: '直连国内 CDN 与海外白名单域名并发 12 次，验证本机网卡与 TCP 栈正常' }
      ]
    },
    {
      id: 'ip-purity', icon: 'verified_user',
      title: 'IP 纯净度与防风控画像', titleEn: 'IP Purity & Risk Profile',
      subtitle: '参考 ip125 维度：住宅/机房属性、纯净度评分、多出口漂移与 Google 防送中',
      subtitleEn: 'ip125-style residential/DC detection, purity score, IP stability & Google geo',
      checks: [
        { id: 'local_isp', title: '本地真实宽带 / 运营商识别', titleEn: 'Local Direct ISP & ASN', desc: '直连识别当前宽带/手机热点运营商，区分公寓宽带与移动热点' },
        { id: 'exit_stability', title: '代理出口 IP 与漂移稳定性 (5x)', titleEn: 'Exit IP & Drift Stability (5x)', desc: '连续 5 次探测出口 IPv4/IPv6，识别单固定 IP 还是集群多 IP 轮换' },
        { id: 'purity_score', title: 'IP 属性、原生度与纯净度评分', titleEn: 'IP Type & Purity Score (0-100)', desc: '聚合多源情报识别家宽/机房、ASN、Proxy/VPN/Abuse 风险分' },
        { id: 'google_region', title: 'Google 真实归属地与「送中」检测', titleEn: 'Google Real Geo & CHN Check', desc: '直抓 Gemini 页面地区码（JPN/CHN/USA），精准抓出假日本送中节点' },
        { id: 'scenario_matrix', title: '适用场景风控评级矩阵', titleEn: 'Scenario Suitability Matrix', desc: '综合评估 Gemini/Antigravity、账号支付风控、CAPTCHA 与流媒体适配度' }
      ]
    },
    {
      id: 'google-endpoints', icon: 'cloud_done',
      title: 'Google & Antigravity 核心接口', titleEn: 'Google AI & Antigravity Endpoints',
      subtitle: 'OAuth 鉴权、UserInfo、模型列表、实时通道与 AI 全家桶网页',
      subtitleEn: 'OAuth token, userinfo, model fetch API, backend channels & AI web suite',
      checks: [
        { id: 'oauth_token', title: 'OAuth 鉴权与 Token 刷新 (5x)', titleEn: 'OAuth2 Token Endpoint (5x)', desc: '连续测试 oauth2.googleapis.com/token，排查重启掉登录与 curl (35)' },
        { id: 'userinfo_api', title: 'Google 账号用户信息接口 (5x)', titleEn: 'UserInfo API Endpoint (5x)', desc: '连续测试 www.googleapis.com/oauth2/v2/userinfo，排查加载模型 EOF' },
        { id: 'cloudcode_api', title: 'Antigravity 拉模型与核心 API (5x)', titleEn: 'Antigravity CloudCode API (5x)', desc: '连续测试 daily-cloudcode-pa.googleapis.com，排查“没有可用模型”' },
        { id: 'antigravity_backend', title: 'Antigravity 后端实时通道检查', titleEn: 'Antigravity Realtime Channels', desc: '探测 aicode.googleapis.com 与 jetski-webchannel.googleapis.com 连通性' },
        { id: 'google_ai_web', title: 'Google AI 全家桶网页连通性', titleEn: 'Gemini / NotebookLM / Flow Web', desc: '探测 Gemini、NotebookLM、Google Flow (labs.google) 与 Antigravity 官网' }
      ]
    },
    {
      id: 'concurrency-dpi', icon: 'speed',
      title: '单端口并发抗压与流控诊断', titleEn: 'Concurrency & Gateway DPI Stress',
      subtitle: '串行 vs 并发 A/B 对照、tcping 对照、协议抗 DPI 评估与多节点对比',
      subtitleEn: 'Serial vs Parallel A/B, TCPing vs Tunnel, Protocol DPI risk & multi-node test',
      checks: [
        { id: 'serial_vs_parallel', title: '单线程串行 vs 多线程并发 (12x)', titleEn: 'Serial (8x) vs Parallel (12x) A/B', desc: '同一节点串行与并发对照，一锤定音区分线路故障还是并发流控' },
        { id: 'tcping_vs_tunnel', title: '纯 TCP 握手 vs 加密隧道对照', titleEn: 'Raw TCPing vs Encrypted Tunnel', desc: '直连节点入口发 12 并发纯 TCP 握手，区分普通防洪水与 DPI 加密流限流' },
        { id: 'protocol_dpi_risk', title: '当前节点协议与端口抗 DPI 评估', titleEn: 'Protocol & Port DPI Risk Audit', desc: '分析节点协议（SS / VLESS-Vision / AnyTLS / Hy2）与端口（443 vs 高位端口）' },
        { id: 'multi_node_compare', title: '单节点 vs 多节点并发对照', titleEn: 'Single-Node vs Multi-Node Concurrency', desc: '不切换活动节点，对比单端口 12 并发与 3 节点分摊 12 并发的通过率' }
      ]
    },
    {
      id: 'batch-nodes', icon: 'hub', isInteractive: true,
      title: '订阅节点批量体检榜单', titleEn: 'Batch Node Scanner & Tracer',
      subtitle: '按地区批量测速 + 并发 + Google 真实地区（自动恢复原节点）与规则追踪',
      subtitleEn: 'Region batch audit (auto-restores active node), top ranking & domain rule tracer',
      checks: [
        { id: 'batch_scan_region', title: '按地区一键批量体检 (自动还原节点)', titleEn: 'Region Batch Audit (Auto-Restore)', desc: '依次测试筛选节点的延迟、并发 12x、出口 IP 与 Google 真实地区码' },
        { id: 'best_node_rank', title: '智能优选推荐榜单', titleEn: 'Smart Top-Node Ranking', desc: '按 不送中 > 并发 12/12 > 低延迟 > 固定 IP 自动输出推荐排序' },
        { id: 'domain_tracer', title: '域名分流规则追踪器', titleEn: 'Domain Rule & Chain Tracer', desc: '查询核心 Google 域名或自定义域名当前命中的 Clash 规则与出口链路' }
      ]
    },
    {
      id: 'host-audit', icon: 'shield',
      title: '本机底层网络栈与驱动审计', titleEn: 'Host Network & Driver Audit',
      subtitle: '纯只读安全扫描：双层路由/PPPoE 特征、第三方内核驱动、TCP 与 Defender',
      subtitleEn: 'Read-only safe audit: NIC topology, third-party kernel drivers, TCP & Defender',
      checks: [
        { id: 'nic_topology', title: '网卡与双层路由 / 公寓网关识别', titleEn: 'NIC & Double-NAT Topology', desc: '检测活跃网卡速率、默认网关，提示双层路由/二道宽带 PPPoE 特征' },
        { id: 'third_party_drivers', title: '第三方内核网络 / 安全驱动扫描', titleEn: 'Third-Party Kernel Driver Scan', desc: '纯只读列出运行中的非微软内核驱动（WFP/NDIS/加速器/安全中心）' },
        { id: 'tcp_defender_audit', title: 'TCP 全局参数与 Defender 网络防护', titleEn: 'TCP Global & Defender Protection', desc: '只读核查 Windows TCP 全局参数、网卡硬件卸载状态与 Defender 网络保护' }
      ]
    }
  ];

  // 100% synthetic RFC 5737 demo dataset (zero real/personal data)
  const DEMO_RESULTS = {
    env_proxy: { status: 'pass', ms: 42, summary: '代理配置一致（端口 7897 · 系统代理已开）', advice: '系统代理与环境变量配置一致，无端口冲突。', detail: { detectedProxyUrl: 'http://127.0.0.1:7897', wininet: { enabled: true, server: '127.0.0.1:7897' }, winhttp: 'Direct access' } },
    mihomo_status: { status: 'pass', ms: 18, summary: 'Mihomo v1.19.x · RULE · TUN 开 (gVisor) · 端口 7897', advice: '规则模式 + TUN 运行正常，国内流量直连不挤占海外节点并发。', detail: { mode: 'rule', tunEnabled: true, tunStack: 'gVisor', mixedPort: 7897, ipv6: false, activeNode: 'JP-Tokyo-Dedicated-02' } },
    conn_audit: { status: 'pass', ms: 21, summary: '总连接 18（代理 6 / 直连 12）', advice: '当前代理连接分布健康，未发现高频建连风暴。', detail: { total: 18, proxyCount: 6, directCount: 12, byNode: { 'JP-Tokyo-Dedicated-02': 6 } } },
    direct_baseline: { status: 'pass', ms: 310, summary: '阿里云 CDN 12/12 · Apple CDN 12/12 · Bing HTTPS 12/12', advice: '本机网卡、TCP 协议栈与标准 443 直连并发完全健康。', detail: { targets: [{ name: '阿里云 CDN', ok: 12, total: 12, avgMs: 14 }, { name: 'Apple CDN', ok: 12, total: 12, avgMs: 18 }, { name: 'Bing HTTPS', ok: 12, total: 12, avgMs: 195 }] } },
    local_isp: { status: 'pass', ms: 120, summary: '198.51.100.18 (Example Residential ISP · AS64500)', advice: '记录当前本地宽带出口，方便切换热点做三网对比排除。', detail: { ip: '198.51.100.18', org: 'AS64500 Example ISP', location: 'Demo City' } },
    exit_stability: { status: 'pass', ms: 480, summary: '单固定出口 203.0.113.42 (JP · NRT) · 5/5 稳定', advice: '5 次请求出口 IP 完全一致，无 IP 漂移，最符合 Google 账号防风控要求。', detail: { primaryIp: '203.0.113.42', uniqueIps: ['203.0.113.42'], locations: ['JP'] } },
    purity_score: { status: 'pass', ms: 390, summary: '纯净度 96/100（极纯净 / 低风险）· 住宅 / 家宽 ISP (Residential) · JP Tokyo', advice: 'IP 质量优秀，适合长期绑定登录 Google / Antigravity 主力账号。', detail: { ip: '203.0.113.42', score: 96, riskLevel: '极纯净 / 低风险', ipType: '住宅 / 家宽 ISP (Residential)', country: 'JP', city: 'Tokyo', asn: 'AS64512', org: 'Example Tokyo Fiber ISP', flags: { isDatacenter: false, isProxy: false, isVpn: false, isTor: false, isAbuser: false } } },
    google_region: { status: 'pass', ms: 460, summary: 'Google 真实归属：JPN (www.google.co.jp/intl/) · 未送中', advice: '当前出口被 Google 准确识别为 JPN，可正常使用 Gemini 与 Antigravity。', detail: { primaryRegion: 'JPN', regions: ['JPN'], domain: 'www.google.co.jp/intl/', isChn: false } },
    scenario_matrix: { status: 'pass', ms: 5, summary: '全场景绿灯，极佳的 Google AI 专属环境', advice: '建议开启 Google 2FA（身份验证器 + 备用验证码）进一步稳固账号。', detail: { purityScore: 96, googleRegion: 'JPN', scenarios: [{ name: 'Gemini / Antigravity', verdict: '推荐', level: 'pass' }, { name: '账号登录与支付风控', verdict: '推荐 (稳)', level: 'pass' }, { name: '人机验证 (CAPTCHA)', verdict: '极少弹窗', level: 'pass' }, { name: '流媒体 / AI 全家桶', verdict: '原生解锁佳', level: 'pass' }, { name: '开发者 API 稳定度', verdict: '良好', level: 'pass' }] } },
    oauth_token: { status: 'pass', ms: 620, summary: '5/5 全通（HTTP 404 · 平均 195ms）', advice: 'OAuth2 Token 接口响应稳定，无 TLS 握手断开。', detail: { okCount: 5, total: 5, avgMs: 195 } },
    userinfo_api: { status: 'pass', ms: 580, summary: '5/5 全通（HTTP 401 · 平均 210ms）', advice: 'UserInfo 接口响应稳定，无 EOF 报错。', detail: { okCount: 5, total: 5, avgMs: 210 } },
    cloudcode_api: { status: 'pass', ms: 640, summary: '5/5 全通（HTTP 404 · 平均 205ms）', advice: 'Antigravity CloudCode API 响应稳定，模型列表拉取顺畅。', detail: { okCount: 5, total: 5, avgMs: 205 } },
    antigravity_backend: { status: 'pass', ms: 290, summary: 'aicode: HTTP 404 (185ms) · jetski-webchannel: HTTP 404 (192ms)', advice: 'Antigravity 核心后端通道握手正常。', detail: { endpoints: [{ name: 'aicode', ok: true, httpCode: 404, ms: 185 }, { name: 'jetski-webchannel', ok: true, httpCode: 404, ms: 192 }] } },
    google_ai_web: { status: 'pass', ms: 520, summary: 'Gemini 410ms · NotebookLM 395ms · Google Flow 440ms · Antigravity 360ms', advice: 'Google AI 全家桶网页入口均可正常访问。', detail: {} },
    serial_vs_parallel: { status: 'pass', ms: 940, summary: '串行 8/8 (62ms) vs 并发 12/12 (65ms)', advice: '单节点 12 并发满血通过，无单端口流控，适合单固定节点长期使用！', detail: { target: 'JP-Tokyo-Dedicated-02', serialOk: 8, serialTotal: 8, parallelOk: 12, parallelTotal: 12, parallelAvgMs: 65 } },
    tcping_vs_tunnel: { status: 'pass', ms: 120, summary: '入口 TCP 并发 12/12（平均 14ms · 端口 443）', advice: '纯 TCP 入口握手 12/12 正常，排除普通路由器防洪水误杀。', detail: { serverHost: 'edge-jp.example.net', port: 443, tcpOk: 12, tcpTotal: 12, tcpAvgMs: 14 } },
    protocol_dpi_risk: { status: 'pass', ms: 12, summary: 'VLESS + xtls-rprx-vision + TLS · 端口 443 · 低风险（抗 DPI 强）', advice: '该协议具备完整 TLS 1.3 伪装，能有效穿透公寓/运营商流控网关。', detail: { type: 'vless', flow: 'xtls-rprx-vision', tls: true, port: 443 } },
    multi_node_compare: { status: 'pass', ms: 420, summary: '单节点 12/12 vs 3节点分摊 12/12', advice: '单节点与多节点并发表现均健康。', detail: { singleOk: 12, multiOk: 12 } },
    nic_topology: { status: 'pass', ms: 180, summary: 'Ethernet (1 Gbps · GW 192.0.2.1)', advice: '纯只读检测完成，网卡协商速率健康。', detail: { adapters: [{ name: 'Ethernet', speed: '1 Gbps', gateway: '192.0.2.1' }] } },
    third_party_drivers: { status: 'pass', ms: 260, summary: '运行中第三方内核驱动 4 个（网络/安全相关 0 个）', advice: '未发现可疑第三方网络过滤驱动。', detail: { total: 4, netSuspects: [] } },
    tcp_defender_audit: { status: 'pass', ms: 150, summary: 'RSS enabled · AutoTuning normal · ECN disabled · Defender 网络保护 关闭', advice: 'Windows TCP 全局参数与 Defender 网络防护均为健康默认状态。', detail: { rss: 'enabled', autoTuning: 'normal', ecn: 'disabled', defenderNetProtection: 0 } }
  };

  const DEMO_BATCH_ROWS = [
    { node: 'JP-Tokyo-Dedicated-02', protocol: 'Vless', delayMs: 58, parallelOk: 12, parallelTotal: 12, exitIp: '203.0.113.42', cfLoc: 'JP', googleRegion: 'JPN', isChn: false, rankScore: 1482 },
    { node: 'JP-Tokyo-Dedicated-01', protocol: 'Vless', delayMs: 79, parallelOk: 12, parallelTotal: 12, exitIp: '203.0.113.19', cfLoc: 'JP', googleRegion: 'JPN', isChn: false, rankScore: 1461 },
    { node: 'JP-Tokyo-Hy2-03', protocol: 'Hysteria2', delayMs: 112, parallelOk: 12, parallelTotal: 12, exitIp: '203.0.113.88', cfLoc: 'JP', googleRegion: 'JPN', isChn: false, rankScore: 1428 },
    { node: 'JP-Legacy-SS-04', protocol: 'Shadowsocks', delayMs: 66, parallelOk: 5, parallelTotal: 12, exitIp: '203.0.113.104', cfLoc: 'JP', googleRegion: 'JPN', isChn: false, rankScore: 1334 },
    { node: 'JP-Flagged-05', protocol: 'Vless', delayMs: 84, parallelOk: 12, parallelTotal: 12, exitIp: '203.0.113.205', cfLoc: 'JP', googleRegion: 'CHN', isChn: true, rankScore: 456 }
  ];

  const I18N = {
    zh: {
      subtitle: 'Antigravity · Gemini · NotebookLM · Flow 代理并发与 IP 纯净度一站式自检',
      exportReport: '导出脱敏报告',
      runFullCheckup: '一键全量体检',
      running: '体检进行中...',
      modulesLabel: '诊断模块',
      safePolicyTitle: '安全自检策略',
      safePolicyDesc: '全量体检默认不切换当前活动节点、绝不修改网卡/注册表；仅在模块 5 主动点批量扫描时轮测并在结束后自动还原原节点。',
      healthScore: '健康评分',
      readyHeadline: '就绪 · 等待体检',
      readySubtext: '点击右上角「一键全量体检」或任意单项开始诊断',
      pass: '通过', warn: '警告', fail: '异常',
      ipPurityCard: 'IP 纯净度与 Google 归属',
      purityScoreLabel: 'IP 纯净度评分',
      runModule: '测试本模块',
      runSingle: '单项检测',
      details: '详情',
      demoTitle: 'GitHub Pages 在线交互预览模式',
      demoDesc: '当前展示 RFC 5737 模拟数据（不含任何个人隐私）。如需实测本机代理与驱动，请在本地运行：',
      copyCmd: '复制启动命令',
      settingsTitle: '代理与 Mihomo 控制器设置',
      proxyUrlLabel: '本地代理地址（留空则自动识别）',
      controllerLabel: 'Mihomo HTTP 控制器（留空则自动探测 Named Pipe / 9090）',
      secretLabel: 'Controller Secret（如有）',
      reset: '恢复自动探测',
      save: '保存设置',
      exportTitle: '脱敏诊断报告（已自动打码敏感 IP / 路径 / 密钥）',
      downloadMd: '下载 Markdown',
      copyReport: '复制报告'
    },
    en: {
      subtitle: 'One-click proxy concurrency, DPI & IP purity studio for Antigravity, Gemini, NotebookLM & Flow',
      exportReport: 'Export Redacted',
      runFullCheckup: 'Run Full Checkup',
      running: 'Running...',
      modulesLabel: 'Diagnostic Modules',
      safePolicyTitle: 'Safe-by-Default Policy',
      safePolicyDesc: 'Full checkup never switches your active node or alters NIC/registry settings. Batch scanner restores your original node automatically.',
      healthScore: 'Health Score',
      readyHeadline: 'Ready for Diagnostics',
      readySubtext: 'Click "Run Full Checkup" or test any individual module/check',
      pass: 'Pass', warn: 'Warn', fail: 'Fail',
      ipPurityCard: 'IP Purity & Google Region',
      purityScoreLabel: 'IP Purity Score',
      runModule: 'Run Module',
      runSingle: 'Test',
      details: 'Details',
      demoTitle: 'GitHub Pages Interactive Demo Mode',
      demoDesc: 'Showing synthetic RFC 5737 sample data (zero personal info). To diagnose your real machine, run locally:',
      copyCmd: 'Copy Command',
      settingsTitle: 'Proxy & Mihomo Controller Settings',
      proxyUrlLabel: 'Local Proxy URL (leave empty for auto-detect)',
      controllerLabel: 'Mihomo HTTP Controller (leave empty for Named Pipe / 9090)',
      secretLabel: 'Controller Secret (optional)',
      reset: 'Auto-Detect',
      save: 'Save',
      exportTitle: 'Redacted Diagnostic Report (IPs, paths & tokens masked)',
      downloadMd: 'Download .md',
      copyReport: 'Copy Report'
    }
  };

  // App State
  const state = {
    mode: 'detecting', // 'live' | 'demo'
    lang: 'zh',
    privacyMask: false,
    isRunning: false,
    modules: FALLBACK_MODULES,
    results: {},
    expanded: {},
    overrides: JSON.parse(localStorage.getItem('netdoctor_overrides') || '{}'),
    batchRows: [],
    traceRows: []
  };

  const $ = sel => document.querySelector(sel);

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || key;
  }

  function maskIpDisplay(ip) {
    if (!state.privacyMask || !ip) return ip;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
      const p = ip.split('.');
      return `${p[0]}.${p[1]}.•••.•••`;
    }
    return ip.slice(0, 8) + '••••';
  }

  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (I18N[state.lang][key]) el.textContent = I18N[state.lang][key];
    });
    $('#btnLang').textContent = state.lang === 'zh' ? 'EN' : '中文';
    renderNav();
    renderModules();
    updateDashboard();
  }

  function renderNav() {
    const nav = $('#moduleNav');
    nav.innerHTML = '';
    state.modules.forEach((mod, i) => {
      const a = document.createElement('a');
      a.className = 'nav-item' + (i === 0 ? ' active' : '');
      a.href = `#mod-${mod.id}`;

      const modResults = mod.checks.map(c => state.results[c.id]).filter(Boolean);
      let badgeText = `${mod.checks.length}`;
      let badgeCls = '';
      if (modResults.length > 0) {
        const failCnt = modResults.filter(r => r.status === 'fail').length;
        const warnCnt = modResults.filter(r => r.status === 'warn').length;
        const passCnt = modResults.filter(r => r.status === 'pass').length;
        badgeText = `${passCnt}/${mod.checks.length}`;
        badgeCls = failCnt ? 'fail' : (warnCnt ? 'warn' : 'pass');
      }

      a.innerHTML = `
        <div class="nav-item-left">
          <span class="material-symbols-rounded">${mod.icon}</span>
          <span>${state.lang === 'zh' ? mod.title : mod.titleEn}</span>
        </div>
        <span class="nav-badge ${badgeCls}">${badgeText}</span>
      `;
      a.addEventListener('click', () => {
        nav.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
        a.classList.add('active');
      });
      nav.appendChild(a);
    });
  }

  function statusIconHtml(status) {
    if (status === 'running') return '<span class="material-symbols-rounded spin">progress_activity</span>';
    if (status === 'pass') return '<span class="material-symbols-rounded">check_circle</span>';
    if (status === 'warn') return '<span class="material-symbols-rounded">warning</span>';
    if (status === 'fail') return '<span class="material-symbols-rounded">error</span>';
    if (status === 'info') return '<span class="material-symbols-rounded">info</span>';
    return '<span class="material-symbols-rounded">radio_button_unchecked</span>';
  }

  function renderModules() {
    const container = $('#modulesContainer');
    container.innerHTML = '';

    state.modules.forEach(mod => {
      const section = document.createElement('section');
      section.id = `mod-${mod.id}`;
      section.className = 'card module-card';

      const modResults = mod.checks.map(c => state.results[c.id]).filter(Boolean);
      const failCnt = modResults.filter(r => r.status === 'fail').length;
      const warnCnt = modResults.filter(r => r.status === 'warn').length;
      const passCnt = modResults.filter(r => r.status === 'pass').length;
      let modPill = `<span class="pill pill-neutral">${mod.checks.length} ${state.lang === 'zh' ? '项' : 'checks'}</span>`;
      if (modResults.length > 0) {
        const cls = failCnt ? 'pill-fail' : (warnCnt ? 'pill-warn' : 'pill-pass');
        modPill = `<span class="pill ${cls}">${passCnt} ✓ · ${warnCnt} ! · ${failCnt} ✗</span>`;
      }

      const headerHtml = `
        <div class="module-header">
          <div class="module-title-wrap">
            <div class="module-icon"><span class="material-symbols-rounded">${mod.icon}</span></div>
            <div>
              <div class="module-title">${state.lang === 'zh' ? mod.title : mod.titleEn}</div>
              <div class="module-subtitle">${state.lang === 'zh' ? mod.subtitle : mod.subtitleEn}</div>
            </div>
          </div>
          <div class="module-actions">
            ${modPill}
            ${mod.isInteractive ? '' : `
              <button class="btn btn-tonal btn-sm" data-run-module="${mod.id}" ${state.isRunning ? 'disabled' : ''}>
                <span class="material-symbols-rounded">play_arrow</span>
                <span>${t('runModule')}</span>
              </button>
            `}
          </div>
        </div>
      `;

      if (mod.isInteractive) {
        section.innerHTML = headerHtml + renderBatchWorkbench();
      } else {
        const rowsHtml = mod.checks.map(chk => {
          const r = state.results[chk.id];
          const st = r ? r.status : 'idle';
          const isOpen = Boolean(state.expanded[chk.id]);
          const sumText = r ? (state.privacyMask ? maskTextInline(r.summary) : r.summary) : (state.lang === 'zh' ? '等待检测' : 'Not tested');
          const msText = r && r.ms > 0 ? `${r.ms}ms` : '';

          return `
            <div class="check-item" id="chk-${chk.id}">
              <div class="check-row">
                <div class="status-icon ${st}">${statusIconHtml(st)}</div>
                <div>
                  <div class="check-name">${state.lang === 'zh' ? chk.title : chk.titleEn}</div>
                  <div class="check-desc">${chk.desc}</div>
                </div>
                <div class="check-summary ${st}">${escapeHtml(sumText)}</div>
                <div class="check-controls">
                  <span class="ms-badge">${msText}</span>
                  ${r && r.status !== 'running' ? `
                    <button class="btn btn-text btn-xs" data-toggle-detail="${chk.id}">
                      <span class="material-symbols-rounded">${isOpen ? 'expand_less' : 'expand_more'}</span>
                      <span>${t('details')}</span>
                    </button>
                  ` : ''}
                  <button class="btn btn-outline btn-xs" data-run-check="${chk.id}" ${state.isRunning ? 'disabled' : ''}>
                    <span class="material-symbols-rounded">refresh</span>
                    <span>${t('runSingle')}</span>
                  </button>
                </div>
              </div>
              ${r && isOpen ? `
                <div class="check-drawer">
                  ${r.advice ? `<div class="advice-box ${st}"><span class="material-symbols-rounded">lightbulb</span><span>${escapeHtml(r.advice)}</span></div>` : ''}
                  <pre class="raw-pre">${escapeHtml(JSON.stringify(state.privacyMask ? maskDetailObject(r.detail) : r.detail, null, 2))}</pre>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

        section.innerHTML = headerHtml + `<div class="check-list">${rowsHtml}</div>`;
      }

      container.appendChild(section);
    });

    // Wire buttons
    container.querySelectorAll('[data-run-module]').forEach(btn => {
      btn.addEventListener('click', () => runModuleCheckup(btn.getAttribute('data-run-module')));
    });
    container.querySelectorAll('[data-run-check]').forEach(btn => {
      btn.addEventListener('click', () => runSingleItem(btn.getAttribute('data-run-check')));
    });
    container.querySelectorAll('[data-toggle-detail]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-detail');
        state.expanded[id] = !state.expanded[id];
        renderModules();
      });
    });

    // Wire Module 5 interactive controls
    const btnBatch = $('#btnStartBatchScan');
    if (btnBatch) btnBatch.addEventListener('click', startBatchScan);
    const btnTrace = $('#btnTraceDomain');
    if (btnTrace) btnTrace.addEventListener('click', runDomainTrace);
  }

  function renderBatchWorkbench() {
    const batchTable = state.batchRows.length > 0 ? `
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>节点</th>
              <th>协议</th>
              <th>延迟</th>
              <th>并发 (12x)</th>
              <th>出口 IP</th>
              <th>Google 真实地区</th>
              <th>评估</th>
            </tr>
          </thead>
          <tbody>
            ${state.batchRows.map((row, idx) => {
              const isBest = idx === 0 && !row.isChn && row.parallelOk >= 10;
              const pct = Math.round((row.parallelOk / row.parallelTotal) * 100);
              const barCls = row.parallelOk >= 11 ? '' : (row.parallelOk >= 8 ? 'warn' : 'fail');
              const geoBadge = row.isChn
                ? `<span class="pill pill-fail">❌ CHN (送中)</span>`
                : `<span class="pill pill-pass">✅ ${escapeHtml(row.googleRegion)}</span>`;
              const verdict = isBest
                ? `<span class="pill pill-pass">⭐ 首选推荐</span>`
                : (row.isChn ? `<span class="pill pill-fail">避开</span>` : (row.parallelOk >= 10 ? `<span class="pill pill-info">可用</span>` : `<span class="pill pill-warn">并发受限</span>`));
              return `
                <tr class="${isBest ? 'top-pick' : ''}">
                  <td><strong>${escapeHtml(row.node)}</strong></td>
                  <td><span class="pill pill-neutral">${escapeHtml(row.protocol || '-')}</span></td>
                  <td style="font-family:var(--font-mono)">${row.delayMs > 0 ? row.delayMs + 'ms' : 'FAIL'}</td>
                  <td>
                    <div class="mini-bar">
                      <div class="mini-bar-track"><div class="mini-bar-fill ${barCls}" style="width:${pct}%"></div></div>
                      <span>${row.parallelOk}/${row.parallelTotal}</span>
                    </div>
                  </td>
                  <td style="font-family:var(--font-mono)">${escapeHtml(maskIpDisplay(row.exitIp))}</td>
                  <td>${geoBadge}</td>
                  <td>${verdict}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    ` : `<div class="advice-box"><span class="material-symbols-rounded">info</span><span>点击「开始批量体检」将按筛选关键词自动轮测各节点的 <b>延迟 + 12并发 + 出口IP + Google防送中地区</b>，并在结束后<b>自动还原您原来的活动节点</b>。</span></div>`;

    const traceTable = state.traceRows.length > 0 ? `
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>目标域名</th>
              <th>命中规则类型</th>
              <th>规则内容</th>
              <th>实际出口代理链</th>
            </tr>
          </thead>
          <tbody>
            ${state.traceRows.map(r => `
              <tr>
                <td style="font-family:var(--font-mono)">${escapeHtml(r.domain)}</td>
                <td><span class="pill pill-neutral">${escapeHtml(r.ruleType)}</span></td>
                <td style="font-family:var(--font-mono)">${escapeHtml(r.rulePayload)}</td>
                <td><strong>${escapeHtml(r.resolvedChain)}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : '';

    return `
      <div class="workbench">
        <div>
          <div style="font-weight:600;margin-bottom:8px;display:flex;align-items:center;gap:8px;">
            <span class="material-symbols-rounded" style="color:var(--g-blue)">radar</span>
            <span>按地区批量节点体检（含 Google 防送中 + 12x 并发）</span>
            <span id="batchStatusText" class="pill pill-neutral">待扫描</span>
          </div>
          <div class="workbench-toolbar">
            <input id="inputBatchKeyword" type="text" value="日本|JP|Tokyo" placeholder="正则筛选关键词，如 日本|JP|美国" />
            <select id="selectBatchLimit">
              <option value="5">最多测 5 个节点</option>
              <option value="8" selected>最多测 8 个节点</option>
              <option value="12">最多测 12 个节点</option>
            </select>
            <button id="btnStartBatchScan" class="btn btn-primary btn-sm" ${state.isRunning ? 'disabled' : ''}>
              <span class="material-symbols-rounded">travel_explore</span>
              <span>开始批量体检</span>
            </button>
          </div>
        </div>
        ${batchTable}

        <div style="margin-top:6px;">
          <div style="font-weight:600;margin-bottom:8px;display:flex;align-items:center;gap:8px;">
            <span class="material-symbols-rounded" style="color:var(--g-blue)">alt_route</span>
            <span>域名分流规则追踪器</span>
          </div>
          <div class="workbench-toolbar">
            <input id="inputTraceDomain" type="text" placeholder="输入域名（留空则一次追踪全部 7 个核心 Google AI 域名）" />
            <button id="btnTraceDomain" class="btn btn-tonal btn-sm">
              <span class="material-symbols-rounded">search</span>
              <span>追踪路由命中</span>
            </button>
          </div>
        </div>
        ${traceTable}
      </div>
    `;
  }

  function updateDashboard() {
    const allResults = Object.values(state.results).filter(r => r && r.status !== 'running');
    const pass = allResults.filter(r => r.status === 'pass').length;
    const warn = allResults.filter(r => r.status === 'warn').length;
    const fail = allResults.filter(r => r.status === 'fail').length;
    $('#cntPass').textContent = pass;
    $('#cntWarn').textContent = warn;
    $('#cntFail').textContent = fail;

    // Health Score Ring
    const scoredCount = pass + warn + fail;
    const ring = $('#scoreRingFg');
    const circumference = 314.16;
    if (scoredCount > 0) {
      let score = Math.round(((pass * 100) + (warn * 60) + (fail * 10)) / scoredCount);
      if (state.results.google_region?.detail?.isChn) score = Math.min(score, 42);
      $('#healthScoreVal').textContent = score;
      ring.style.strokeDashoffset = String(circumference * (1 - score / 100));
      ring.style.stroke = score >= 80 ? 'var(--g-green)' : (score >= 60 ? 'var(--g-amber-accent)' : 'var(--g-red)');
      $('#healthHeadline').textContent = score >= 85
        ? '网络环境极佳 · 满血就绪'
        : (score >= 60 ? '基本可用 · 存在优化空间' : '检测到高危瓶颈 / 送中');
      $('#healthSubtext').textContent = `已完成 ${allResults.length} 项检测 · ${fail ? `存在 ${fail} 项异常需优先处理` : (warn ? `存在 ${warn} 项提示可进一步优化` : '全部核心指标健康')}`;
    } else {
      $('#healthScoreVal').textContent = '--';
      ring.style.strokeDashoffset = String(circumference);
    }

    // IP Purity Hero Card
    const purity = state.results.purity_score?.detail;
    const exit = state.results.exit_stability?.detail;
    const geo = state.results.google_region?.detail;
    const scen = state.results.scenario_matrix?.detail;

    const ip = purity?.ip || exit?.primaryIp;
    if (ip) $('#heroExitIp').textContent = maskIpDisplay(ip);

    if (purity && typeof purity.score === 'number') {
      const typeEl = $('#heroIpType');
      typeEl.textContent = purity.ipType || '--';
      typeEl.className = 'pill ' + (purity.score >= 80 ? 'pill-pass' : (purity.score >= 60 ? 'pill-warn' : 'pill-fail'));
      $('#heroAsnOrg').textContent = `${purity.asn ? purity.asn + ' · ' : ''}${purity.org || ''} (${purity.country || '-'}${purity.city ? ' · ' + purity.city : ''})`;
      $('#heroPurityScore').textContent = `${purity.score} / 100`;
      $('#heroPurityFill').style.width = `${purity.score}%`;
    }

    if (geo && geo.primaryRegion) {
      const gb = $('#googleGeoBadge');
      if (geo.isChn) {
        gb.textContent = 'Google: ❌ CHN (送中)';
        gb.className = 'pill pill-fail';
      } else {
        gb.textContent = `Google: ✅ ${geo.primaryRegion}`;
        gb.className = 'pill pill-pass';
      }
    }

    if (scen && Array.isArray(scen.scenarios)) {
      $('#heroScenarios').innerHTML = scen.scenarios.slice(0, 4).map(s =>
        `<span class="scenario-chip ${s.level}">${escapeHtml(s.name)}: ${escapeHtml(s.verdict)}</span>`
      ).join('');
    }
  }

  function setProgress(pct, visible) {
    const track = $('#globalProgressTrack');
    const fill = $('#globalProgressFill');
    if (visible) track.classList.remove('hidden');
    else track.classList.add('hidden');
    fill.style.width = `${pct}%`;
  }

  function setRunningUI(running) {
    state.isRunning = running;
    const btn = $('#btnRunAll');
    btn.disabled = running;
    btn.querySelector('[data-i18n]').textContent = running ? t('running') : t('runFullCheckup');
    renderModules();
  }

  async function runStream(moduleId) {
    if (state.isRunning) return;
    setRunningUI(true);
    setProgress(4, true);

    if (state.mode === 'demo') {
      const mods = moduleId === 'all' ? state.modules.filter(m => !m.isInteractive) : state.modules.filter(m => m.id === moduleId);
      const ids = mods.flatMap(m => m.checks.map(c => c.id));
      for (let i = 0; i < ids.length; i++) {
        const cid = ids[i];
        state.results[cid] = { id: cid, status: 'running', summary: '检测中...', detail: {}, ms: 0 };
        renderModules();
        await new Promise(r => setTimeout(r, 110));
        state.results[cid] = Object.assign({ id: cid }, DEMO_RESULTS[cid] || { status: 'pass', summary: 'OK', detail: {}, ms: 50 });
        setProgress(Math.round(((i + 1) / ids.length) * 100), true);
        renderNav();
        renderModules();
        updateDashboard();
      }
      setRunningUI(false);
      setTimeout(() => setProgress(0, false), 500);
      showToast('预览体检完成（演示模式）');
      return;
    }

    const qs = new URLSearchParams({ module: moduleId });
    if (state.overrides.proxyUrl) qs.set('proxyUrl', state.overrides.proxyUrl);
    if (state.overrides.controllerUrl) qs.set('controllerUrl', state.overrides.controllerUrl);
    if (state.overrides.secret) qs.set('secret', state.overrides.secret);

    const es = new EventSource(`/api/stream?${qs.toString()}`);
    es.addEventListener('progress', ev => {
      const d = JSON.parse(ev.data);
      state.results[d.checkId] = { id: d.checkId, status: 'running', summary: '检测中...', detail: {}, ms: 0 };
      setProgress(Math.round(((d.index - 0.5) / d.total) * 100), true);
      renderModules();
    });
    es.addEventListener('result', ev => {
      const d = JSON.parse(ev.data);
      state.results[d.checkId] = d.result;
      setProgress(Math.round((d.index / d.total) * 100), true);
      renderNav();
      renderModules();
      updateDashboard();
    });
    es.addEventListener('done', () => {
      es.close();
      setRunningUI(false);
      setTimeout(() => setProgress(0, false), 500);
      showToast('诊断已完成');
    });
    es.onerror = () => {
      es.close();
      setRunningUI(false);
      setProgress(0, false);
      showToast('与本地服务连接中断，请确认 node server.js 正在运行');
    };
  }

  function runModuleCheckup(moduleId) {
    runStream(moduleId);
  }

  async function runSingleItem(checkId) {
    if (state.isRunning) return;
    state.results[checkId] = { id: checkId, status: 'running', summary: '检测中...', detail: {}, ms: 0 };
    renderModules();

    if (state.mode === 'demo') {
      await new Promise(r => setTimeout(r, 240));
      state.results[checkId] = Object.assign({ id: checkId }, DEMO_RESULTS[checkId]);
      renderNav();
      renderModules();
      updateDashboard();
      return;
    }

    try {
      const resp = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkId, overrides: state.overrides })
      });
      const json = await resp.json();
      if (json.ok && json.result) {
        state.results[checkId] = json.result;
      }
    } catch (err) {
      state.results[checkId] = { id: checkId, status: 'fail', summary: '请求失败: ' + err.message, detail: {}, ms: 0 };
    }
    renderNav();
    renderModules();
    updateDashboard();
  }

  async function startBatchScan() {
    if (state.isRunning) return;
    const keyword = ($('#inputBatchKeyword')?.value || '日本|JP|Tokyo').trim();
    const limit = Number($('#selectBatchLimit')?.value || 8);
    state.batchRows = [];
    setRunningUI(true);
    const badge = $('#batchStatusText');
    if (badge) { badge.textContent = '扫描中...'; badge.className = 'pill pill-info'; }

    if (state.mode === 'demo') {
      for (let i = 0; i < DEMO_BATCH_ROWS.length; i++) {
        await new Promise(r => setTimeout(r, 220));
        state.batchRows.push(DEMO_BATCH_ROWS[i]);
        renderModules();
      }
      setRunningUI(false);
      const b2 = $('#batchStatusText');
      if (b2) { b2.textContent = '已完成 · 已还原原节点 (Demo)'; b2.className = 'pill pill-pass'; }
      showToast('批量扫描预览完成');
      return;
    }

    const qs = new URLSearchParams({ keyword, limit: String(limit) });
    if (state.overrides.proxyUrl) qs.set('proxyUrl', state.overrides.proxyUrl);
    const es = new EventSource(`/api/batch-scan?${qs.toString()}`);
    es.addEventListener('progress', ev => {
      const d = JSON.parse(ev.data);
      const st = $('#batchStatusText');
      if (st) { st.textContent = `测试中 (${d.index}/${d.total}): ${d.node}`; st.className = 'pill pill-info'; }
      if (d.phase === 'done' && d.row) {
        state.batchRows.push(d.row);
        state.batchRows.sort((a, b) => b.rankScore - a.rankScore);
        renderModules();
      }
    });
    es.addEventListener('done', ev => {
      const d = JSON.parse(ev.data);
      es.close();
      if (d.rows) state.batchRows = d.rows;
      setRunningUI(false);
      const st = $('#batchStatusText');
      if (st) {
        st.textContent = d.ok ? `完成 (${d.scannedCount} 节点 · 已自动还原: ${d.restoredNode})` : (d.error || '扫描失败');
        st.className = 'pill ' + (d.ok ? 'pill-pass' : 'pill-fail');
      }
      showToast(d.ok ? `批量体检完成，已自动恢复原节点 ${d.restoredNode}` : (d.error || '扫描失败'));
    });
    es.onerror = () => {
      es.close();
      setRunningUI(false);
      showToast('批量扫描连接中断');
    };
  }

  async function runDomainTrace() {
    const raw = ($('#inputTraceDomain')?.value || '').trim();
    const domains = raw ? raw.split(/[,\s]+/).filter(Boolean) : [];

    if (state.mode === 'demo') {
      const list = domains.length ? domains : ['gemini.google.com', 'daily-cloudcode-pa.googleapis.com', 'oauth2.googleapis.com', 'notebooklm.google.com', 'labs.google'];
      state.traceRows = list.map(d => ({
        domain: d,
        ruleType: 'DomainKeyword',
        rulePayload: 'google',
        resolvedChain: 'Google → JP-Tokyo-Dedicated-02'
      }));
      renderModules();
      return;
    }

    try {
      const resp = await fetch('/api/trace-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains, overrides: state.overrides })
      });
      const json = await resp.json();
      if (json.ok) {
        state.traceRows = json.results || [];
        renderModules();
      }
    } catch (err) {
      showToast('规则追踪失败: ' + err.message);
    }
  }

  function maskTextInline(str) {
    if (typeof str !== 'string') return str;
    return str.replace(/\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g, (m, a, b) =>
      m === '127.0.0.1' ? m : `${a}.${b}.*.*`
    );
  }

  function maskDetailObject(obj) {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'string') return maskTextInline(obj);
    if (Array.isArray(obj)) return obj.map(maskDetailObject);
    if (typeof obj === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(obj)) out[k] = maskDetailObject(v);
      return out;
    }
    return obj;
  }

  async function openExportReport() {
    let reportData = {
      generatedAt: new Date().toISOString(),
      mode: state.mode,
      results: state.results,
      batchRows: state.batchRows
    };

    if (state.mode === 'live') {
      try {
        const resp = await fetch('/api/redact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: reportData })
        });
        const json = await resp.json();
        if (json.ok && json.redacted) reportData = json.redacted;
      } catch {}
    } else {
      reportData = maskDetailObject(reportData);
    }

    const lines = [
      `# Google AI NetDoctor 脱敏诊断报告`,
      ``,
      `- 生成时间：${reportData.generatedAt}`,
      `- 运行模式：${reportData.mode}`,
      `- 健康评分：${$('#healthScoreVal').textContent}`,
      ``,
      `## 检测摘要`,
      `| 模块 | 检查项 | 状态 | 摘要 | 耗时 |`,
      `|---|---|---|---|---:|`
    ];

    state.modules.forEach(mod => {
      mod.checks.forEach(c => {
        const r = reportData.results[c.id];
        if (!r) return;
        const icon = r.status === 'pass' ? '🟢 PASS' : (r.status === 'warn' ? '🟡 WARN' : (r.status === 'fail' ? '🔴 FAIL' : '🔵 INFO'));
        lines.push(`| ${mod.title} | ${c.title} | ${icon} | ${String(r.summary || '').replace(/\|/g, '/')} | ${r.ms || 0}ms |`);
      });
    });

    if (reportData.batchRows && reportData.batchRows.length) {
      lines.push('', '## 节点批量体检榜单', '| 节点 | 协议 | 延迟 | 并发 | Google 地区 |', '|---|---|---:|---:|---|');
      reportData.batchRows.forEach(row => {
        lines.push(`| ${row.node} | ${row.protocol} | ${row.delayMs}ms | ${row.parallelOk}/${row.parallelTotal} | ${row.googleRegion} |`);
      });
    }

    $('#exportTextarea').value = lines.join('\n');
    $('#exportModal').classList.remove('hidden');
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  async function boot() {
    // Restore theme
    const savedTheme = localStorage.getItem('netdoctor_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    $('#btnTheme .material-symbols-rounded').textContent = savedTheme === 'dark' ? 'light_mode' : 'dark_mode';

    // Detect live backend vs GitHub Pages static mode
    try {
      const resp = await fetch('/api/meta', { cache: 'no-store' });
      if (!resp.ok) throw new Error('no backend');
      const meta = await resp.json();
      state.mode = 'live';
      if (Array.isArray(meta.modules)) state.modules = meta.modules;
      const badge = $('#modeBadge');
      badge.textContent = `本地实测 · ${meta.detectedProxyUrl || '127.0.0.1:7897'}`;
      badge.className = 'pill pill-pass';
    } catch {
      state.mode = 'demo';
      const badge = $('#modeBadge');
      badge.textContent = '在线预览 Demo';
      badge.className = 'pill pill-info';
      $('#demoBanner').classList.remove('hidden');
    }

    // Bind topbar controls
    $('#btnRunAll').addEventListener('click', () => runStream('all'));
    $('#btnExport').addEventListener('click', openExportReport);
    $('#btnPrivacyMask').addEventListener('click', () => {
      state.privacyMask = !state.privacyMask;
      $('#btnPrivacyMask').classList.toggle('active', state.privacyMask);
      $('#btnPrivacyMask .material-symbols-rounded').textContent = state.privacyMask ? 'visibility_off' : 'visibility';
      renderModules();
      updateDashboard();
      showToast(state.privacyMask ? '已开启隐私打码显示' : '已显示完整 IP');
    });

    $('#btnTheme').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('netdoctor_theme', next);
      $('#btnTheme .material-symbols-rounded').textContent = next === 'dark' ? 'light_mode' : 'dark_mode';
    });

    $('#btnLang').addEventListener('click', () => {
      state.lang = state.lang === 'zh' ? 'en' : 'zh';
      applyI18n();
    });

    $('#btnCopyCmd').addEventListener('click', async () => {
      await navigator.clipboard.writeText($('#demoCmd').textContent);
      showToast('已复制本地启动命令');
    });

    // Settings modal
    $('#btnSettings').addEventListener('click', () => {
      $('#inputProxyUrl').value = state.overrides.proxyUrl || '';
      $('#inputControllerUrl').value = state.overrides.controllerUrl || '';
      $('#inputSecret').value = state.overrides.secret || '';
      $('#settingsModal').classList.remove('hidden');
    });
    $('#btnCloseSettings').addEventListener('click', () => $('#settingsModal').classList.add('hidden'));
    $('#btnResetSettings').addEventListener('click', () => {
      state.overrides = {};
      localStorage.removeItem('netdoctor_overrides');
      $('#settingsModal').classList.add('hidden');
      showToast('已恢复自动探测');
    });
    $('#btnSaveSettings').addEventListener('click', () => {
      state.overrides = {
        proxyUrl: $('#inputProxyUrl').value.trim(),
        controllerUrl: $('#inputControllerUrl').value.trim(),
        secret: $('#inputSecret').value.trim()
      };
      localStorage.setItem('netdoctor_overrides', JSON.stringify(state.overrides));
      $('#settingsModal').classList.add('hidden');
      showToast('代理配置已保存');
    });

    // Export modal
    $('#btnCloseExport').addEventListener('click', () => $('#exportModal').classList.add('hidden'));
    $('#btnCopyReport').addEventListener('click', async () => {
      await navigator.clipboard.writeText($('#exportTextarea').value);
      showToast('脱敏诊断报告已复制');
    });
    $('#btnDownloadReport').addEventListener('click', () => {
      const blob = new Blob([$('#exportTextarea').value], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `google-ai-netdoctor-report-${new Date().toISOString().slice(0, 10)}.md`;
      a.click();
    });

    renderNav();
    renderModules();
    updateDashboard();

    // Auto-populate demo state on GitHub Pages so visitors see the full rich UI immediately
    if (state.mode === 'demo') {
      Object.keys(DEMO_RESULTS).forEach(k => { state.results[k] = Object.assign({ id: k }, DEMO_RESULTS[k]); });
      state.batchRows = DEMO_BATCH_ROWS.slice();
      renderNav();
      renderModules();
      updateDashboard();
    }
  }

  boot();
})();
