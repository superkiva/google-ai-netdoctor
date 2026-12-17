const os = require('os');
const {
  discoverMihomo,
  mihomoRequest,
  testNodeDelay,
  extractNodeMetaFromYaml,
  resolveActiveNode
} = require('./mihomo');
const {
  curlProbe,
  tcpConnectOnce,
  resolveIPv4,
  runPowerShell
} = require('./http-probe');

/**
 * Catalog of all 6 modules and 24 diagnostic checks.
 */
const MODULES = [
  {
    id: 'local-env',
    icon: 'tune',
    title: '本机代理与环境健康',
    titleEn: 'Local Proxy & Environment',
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
    id: 'ip-purity',
    icon: 'verified_user',
    title: 'IP 纯净度与防风控画像',
    titleEn: 'IP Purity & Risk Profile',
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
    id: 'google-endpoints',
    icon: 'cloud_done',
    title: 'Google & Antigravity 核心接口',
    titleEn: 'Google AI & Antigravity Endpoints',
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
    id: 'concurrency-dpi',
    icon: 'speed',
    title: '单端口并发抗压与流控诊断',
    titleEn: 'Concurrency & Gateway DPI Stress',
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
    id: 'batch-nodes',
    icon: 'hub',
    title: '订阅节点批量体检榜单',
    titleEn: 'Batch Node Scanner & Tracer',
    subtitle: '按地区批量测速 + 并发 + Google 真实地区（自动恢复原节点）与规则追踪',
    subtitleEn: 'Region batch audit (auto-restores active node), top ranking & domain rule tracer',
    isInteractive: true,
    checks: [
      { id: 'batch_scan_region', title: '按地区一键批量体检 (自动还原节点)', titleEn: 'Region Batch Audit (Auto-Restore)', desc: '依次测试筛选节点的延迟、并发 12x、出口 IP 与 Google 真实地区码' },
      { id: 'best_node_rank', title: '智能优选推荐榜单', titleEn: 'Smart Top-Node Ranking', desc: '按 不送中 > 并发 12/12 > 低延迟 > 固定 IP 自动输出推荐排序' },
      { id: 'domain_tracer', title: '域名分流规则追踪器', titleEn: 'Domain Rule & Chain Tracer', desc: '查询核心 Google 域名或自定义域名当前命中的 Clash 规则与出口链路' }
    ]
  },
  {
    id: 'host-audit',
    icon: 'shield',
    title: '本机底层网络栈与驱动审计',
    titleEn: 'Host Network & Driver Audit',
    subtitle: '纯只读安全扫描：双层路由/PPPoE 特征、第三方内核驱动、TCP 与 Defender',
    subtitleEn: 'Read-only safe audit: NIC topology, third-party kernel drivers, TCP & Defender',
    checks: [
      { id: 'nic_topology', title: '网卡与双层路由 / 公寓网关识别', titleEn: 'NIC & Double-NAT Topology', desc: '检测活跃网卡速率、默认网关，提示双层路由/二道宽带 PPPoE 特征' },
      { id: 'third_party_drivers', title: '第三方内核网络 / 安全驱动扫描', titleEn: 'Third-Party Kernel Driver Scan', desc: '纯只读列出运行中的非微软内核驱动（WFP/NDIS/加速器/安全中心）' },
      { id: 'tcp_defender_audit', title: 'TCP 全局参数与 Defender 网络防护', titleEn: 'TCP Global & Defender Protection', desc: '只读核查 Windows TCP 全局参数、网卡硬件卸载状态与 Defender 网络保护' }
    ]
  }
];

function makeResult(id, status, summary, detail = {}, advice = '', ms = 0) {
  return {
    id,
    status, // 'pass' | 'warn' | 'fail' | 'info'
    summary,
    detail,
    advice,
    ms,
    timestamp: new Date().toISOString()
  };
}

function parseGoogleRegion(html) {
  if (!html || typeof html !== 'string') return { regions: [], domain: '' };
  const regs = Array.from(new Set(
    (html.match(/"(CHN|JPN|USA|SGP|HKG|TWN|KOR|GBR|DEU|NLD|FRA|CAN|AUS|MYS|IND|TUR|BRA)"/g) || [])
      .map(s => s.replace(/"/g, ''))
  ));
  const doms = Array.from(new Set(html.match(/www\.google\.[a-z.]+\/intl\//g) || []));
  return { regions: regs, domain: doms[0] || '' };
}

function avgValid(arr) {
  const valid = arr.filter(x => typeof x === 'number' && x >= 0);
  if (!valid.length) return 0;
  return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
}

/**
 * Shared context cache within a single checkup session so dependent checks
 * (like scenario_matrix) can reuse purity/region results without re-fetching.
 */
function createContext(overrides = {}) {
  const mihomo = discoverMihomo(overrides);
  return {
    mihomo,
    cache: {}
  };
}

async function getProxiesMap(ctx) {
  if (ctx.cache.proxiesMap) return ctx.cache.proxiesMap;
  const res = await mihomoRequest(ctx.mihomo, 'GET', '/proxies', null, 5000);
  if (res.ok && res.body && res.body.proxies) {
    ctx.cache.proxiesMap = res.body.proxies;
    return res.body.proxies;
  }
  return null;
}

/* ==================== MODULE 1: LOCAL ENV ==================== */

async function check_env_proxy(ctx) {
  const t0 = Date.now();
  const procEnv = {
    HTTP_PROXY: process.env.HTTP_PROXY || process.env.http_proxy || '',
    HTTPS_PROXY: process.env.HTTPS_PROXY || process.env.https_proxy || '',
    NO_PROXY: process.env.NO_PROXY || process.env.no_proxy || ''
  };

  let wininet = null;
  let userEnv = null;
  let machineEnv = null;
  let winhttp = '';

  if (process.platform === 'win32') {
    const ps = `
      $uHttp = [Environment]::GetEnvironmentVariable('HTTP_PROXY','User')
      $uHttps = [Environment]::GetEnvironmentVariable('HTTPS_PROXY','User')
      $uNo = [Environment]::GetEnvironmentVariable('NO_PROXY','User')
      $mHttp = [Environment]::GetEnvironmentVariable('HTTP_PROXY','Machine')
      $mHttps = [Environment]::GetEnvironmentVariable('HTTPS_PROXY','Machine')
      $inet = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -ErrorAction SilentlyContinue
      $wh = (netsh winhttp show proxy) -join ' '
      [PSCustomObject]@{
        userHttp = $uHttp; userHttps = $uHttps; userNo = $uNo;
        machineHttp = $mHttp; machineHttps = $mHttps;
        proxyEnable = $inet.ProxyEnable; proxyServer = $inet.ProxyServer;
        winhttp = $wh
      } | ConvertTo-Json -Compress
    `;
    const r = await runPowerShell(ps);
    if (r.ok && r.stdout.trim()) {
      try {
        const j = JSON.parse(r.stdout.trim());
        userEnv = { HTTP_PROXY: j.userHttp || '', HTTPS_PROXY: j.userHttps || '', NO_PROXY: j.userNo || '' };
        machineEnv = { HTTP_PROXY: j.machineHttp || '', HTTPS_PROXY: j.machineHttps || '' };
        wininet = { enabled: Boolean(j.proxyEnable), server: j.proxyServer || '' };
        winhttp = j.winhttp || '';
      } catch {}
    }
  }

  const expectedPort = String(ctx.mihomo.mixedPort);
  const issues = [];
  if (machineEnv && (machineEnv.HTTP_PROXY || machineEnv.HTTPS_PROXY) && userEnv && userEnv.HTTPS_PROXY && machineEnv.HTTPS_PROXY !== userEnv.HTTPS_PROXY) {
    issues.push('系统级与用户级 HTTPS_PROXY 不一致');
  }
  if (wininet && wininet.enabled && wininet.server && !wininet.server.includes(expectedPort)) {
    issues.push(`系统代理 (${wininet.server}) 与探测到的代理端口 (${expectedPort}) 不一致`);
  }
  if (userEnv && userEnv.HTTPS_PROXY && !userEnv.HTTPS_PROXY.includes(expectedPort)) {
    issues.push(`用户级 HTTPS_PROXY (${userEnv.HTTPS_PROXY}) 与代理端口 (${expectedPort}) 不一致`);
  }

  const status = issues.length ? 'warn' : 'pass';
  const summary = issues.length
    ? `发现 ${issues.length} 处代理配置冲突`
    : `代理配置一致（端口 ${expectedPort}${wininet?.enabled ? ' · 系统代理已开' : ''}）`;
  const advice = issues.length
    ? issues.join('；') + '。建议统一指向本地代理端口或改用规则模式 + TUN。'
    : '系统代理与环境变量配置一致，无端口冲突。';

  return makeResult('env_proxy', status, summary, {
    detectedProxyUrl: ctx.mihomo.proxyUrl,
    wininet,
    userEnv,
    machineEnv,
    processEnv: procEnv,
    winhttp: winhttp.includes('Direct access') ? 'Direct access' : winhttp.slice(0, 120)
  }, advice, Date.now() - t0);
}

async function check_mihomo_status(ctx) {
  const t0 = Date.now();
  const [cfgRes, verRes] = await Promise.all([
    mihomoRequest(ctx.mihomo, 'GET', '/configs', null, 4000),
    mihomoRequest(ctx.mihomo, 'GET', '/version', null, 4000)
  ]);

  if (!cfgRes.ok) {
    return makeResult('mihomo_status', 'warn', '未检测到本地 Mihomo / Clash 控制接口', {
      proxyUrl: ctx.mihomo.proxyUrl,
      error: cfgRes.error || `HTTP ${cfgRes.status}`
    }, '如果你使用的是 v2rayN / sing-box / 其他代理客户端，请忽略此项或点击右上角设置手动填写代理端口。', Date.now() - t0);
  }

  const cfg = cfgRes.body || {};
  const mode = cfg.mode || 'unknown';
  const tunEnabled = Boolean(cfg.tun && cfg.tun.enable);
  const stack = cfg.tun?.stack || '-';
  const ipv6 = Boolean(cfg.ipv6);
  const version = verRes.ok && verRes.body ? (verRes.body.version || '') : '';

  const proxies = await getProxiesMap(ctx);
  const active = resolveActiveNode(proxies);

  let status = 'pass';
  let advice = '规则模式运行正常，国内流量直连不挤占海外节点并发。';
  if (mode === 'global') {
    status = 'warn';
    advice = '当前为「全局模式 (Global)」，国内高频软件连接会全部涌入单一海外节点，极易触发并发熔断，强烈建议切回「规则模式 (Rule)」。';
  } else if (!tunEnabled) {
    advice = '规则模式正常。如遇部分 C++ 桌面端（如桌面 Gemini）忽略系统代理超时，可开启 TUN 模式。';
  }

  return makeResult('mihomo_status', status,
    `Mihomo ${version} · ${mode.toUpperCase()} · TUN ${tunEnabled ? '开 (' + stack + ')' : '关'} · 端口 ${cfg['mixed-port'] || ctx.mihomo.mixedPort}`,
    {
      version,
      mode,
      tunEnabled,
      tunStack: stack,
      mixedPort: cfg['mixed-port'] || ctx.mihomo.mixedPort,
      ipv6,
      activeGroup: active.group,
      activeNode: active.node,
      chain: active.chain
    },
    advice,
    Date.now() - t0
  );
}

async function check_conn_audit(ctx) {
  const t0 = Date.now();
  const res = await mihomoRequest(ctx.mihomo, 'GET', '/connections', null, 4000);
  if (!res.ok || !res.body) {
    return makeResult('conn_audit', 'info', '无法读取实时连接列表（需 Mihomo 控制接口）', { error: res.error }, '如非 Mihomo/Clash Verge 内核可跳过此项。', Date.now() - t0);
  }

  const conns = res.body.connections || [];
  let directCount = 0;
  let proxyCount = 0;
  const byNode = {};
  const byProcProxy = {};
  const byProcAll = {};

  for (const c of conns) {
    const chains = c.chains || [];
    const node = chains[0] || 'UNKNOWN';
    const proc = c.metadata?.process || '(unknown)';
    byProcAll[proc] = (byProcAll[proc] || 0) + 1;
    if (chains.includes('DIRECT') || node === 'DIRECT') {
      directCount++;
    } else {
      proxyCount++;
      byNode[node] = (byNode[node] || 0) + 1;
      byProcProxy[proc] = (byProcProxy[proc] || 0) + 1;
    }
  }

  const topNodes = Object.entries(byNode).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const topProcs = Object.entries(byProcAll).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxNode = topNodes[0];

  let status = 'pass';
  let advice = '当前代理连接分布健康，未发现高频建连风暴。';
  if (proxyCount > 60) {
    status = 'warn';
    advice = `代理总连接数较高 (${proxyCount})，请检查是否有国内软件误走代理或在全局模式下运行。`;
  } else if (maxNode && maxNode[1] >= 15) {
    status = 'warn';
    advice = `节点「${maxNode[0]}」当前承载 ${maxNode[1]} 条连接；如果使用裸 SS/高位端口遇到公寓网关流控，建议升级至带真 TLS 伪装的协议或分流隔离。`;
  }

  return makeResult('conn_audit', status,
    `总连接 ${conns.length}（代理 ${proxyCount} / 直连 ${directCount}）`,
    {
      total: conns.length,
      proxyCount,
      directCount,
      byNode: Object.fromEntries(topNodes),
      topProcesses: Object.fromEntries(topProcs)
    },
    advice,
    Date.now() - t0
  );
}

async function check_direct_baseline(ctx) {
  const t0 = Date.now();
  const targets = [
    { name: '阿里云 CDN', url: 'https://www.aliyun.com' },
    { name: 'Apple CDN', url: 'https://www.apple.com' },
    { name: 'Bing HTTPS', url: 'https://www.bing.com' }
  ];

  const results = [];
  for (const t of targets) {
    const arr = await Promise.all(Array.from({ length: 12 }, () => curlProbe(t.url, { direct: true, maxTime: 6 })));
    const ok = arr.filter(r => r.ok).length;
    const avg = avgValid(arr.filter(r => r.ok).map(r => r.ms));
    results.push({ name: t.name, url: t.url, ok, total: 12, avgMs: avg });
  }

  const minOk = Math.min(...results.map(r => r.ok));
  const status = minOk >= 11 ? 'pass' : (minOk >= 8 ? 'warn' : 'fail');
  const summary = results.map(r => `${r.name} ${r.ok}/12`).join(' · ');
  const advice = status === 'pass'
    ? '本机网卡、Windows TCP 协议栈与标准 443 直连并发完全健康，可排除本机系统底层限制。'
    : '直连基准并发出现丢包，建议优先检查本机网卡、杀毒软件网络防护或宽带物理线路。';

  return makeResult('direct_baseline', status, summary, { targets: results }, advice, Date.now() - t0);
}

/* ==================== MODULE 2: IP PURITY ==================== */

async function check_local_isp(ctx) {
  const t0 = Date.now();
  const [ipinfoRes, ipipRes] = await Promise.all([
    curlProbe('https://ipinfo.io/json', { direct: true, body: true, maxTime: 6 }),
    curlProbe('https://myip.ipip.net', { direct: true, body: true, maxTime: 5 })
  ]);

  let info = {};
  if (ipinfoRes.ok) {
    try { info = JSON.parse(ipinfoRes.body); } catch {}
  }
  const ipipText = ipipRes.ok ? ipipRes.body.trim() : '';
  const ip = info.ip || (ipipText.match(/(\d+\.\d+\.\d+\.\d+)/) || [])[1] || 'Unknown';
  const org = info.org || '';
  const loc = [info.country, info.region, info.city].filter(Boolean).join(' · ');

  ctx.cache.localIsp = { ip, org, loc, ipipText };

  const status = ip !== 'Unknown' ? 'pass' : 'warn';
  const summary = ipipText
    ? ipipText.replace(/^当前\s*IP[:：]\s*/i, '')
    : `${ip} (${org || loc || 'Direct'})`;

  return makeResult('local_isp', status, summary, {
    ip,
    org,
    location: loc,
    rawIpip: ipipText
  }, '记录当前本地宽带/热点出口，方便切换手机热点做三网对比排除。', Date.now() - t0);
}

async function check_exit_stability(ctx) {
  const t0 = Date.now();
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const r = await curlProbe('https://www.cloudflare.com/cdn-cgi/trace', {
      proxyUrl: ctx.mihomo.proxyUrl,
      body: true,
      maxTime: 6
    });
    if (r.ok) {
      const ip = (r.body.match(/^ip=(.*)$/m) || [])[1] || '';
      const loc = (r.body.match(/^loc=(.*)$/m) || [])[1] || '';
      const colo = (r.body.match(/^colo=(.*)$/m) || [])[1] || '';
      samples.push({ round: i + 1, ok: true, ip, loc, colo, ms: r.ms });
    } else {
      samples.push({ round: i + 1, ok: false, error: r.error, ms: r.ms });
    }
  }

  const okSamples = samples.filter(s => s.ok && s.ip);
  const uniqueIps = Array.from(new Set(okSamples.map(s => s.ip)));
  const uniqueV4 = uniqueIps.filter(ip => !ip.includes(':'));
  const locs = Array.from(new Set(okSamples.map(s => s.loc).filter(Boolean)));
  const primaryIp = uniqueV4[0] || uniqueIps[0] || '';

  ctx.cache.exitIp = {
    primaryIp,
    uniqueIps,
    locs,
    colo: okSamples[0]?.colo || '',
    okCount: okSamples.length
  };

  if (okSamples.length === 0) {
    return makeResult('exit_stability', 'fail', '代理出口无法连通 Cloudflare Trace', { samples }, '请检查代理客户端是否启动及代理端口是否正确。', Date.now() - t0);
  }

  let status = 'pass';
  let summary = '';
  let advice = '';

  if (uniqueV4.length <= 1 && uniqueIps.length <= 1) {
    summary = `单固定出口 ${primaryIp} (${locs.join('/') || '-'} · ${okSamples[0].colo}) · ${okSamples.length}/5 稳定`;
    advice = '5 次请求出口 IP 完全一致，无 IP 漂移，最符合 Google 账号防风控要求。';
  } else if (uniqueV4.length <= 1 && uniqueIps.length === 2) {
    status = 'pass';
    summary = `同机双栈出口 ${primaryIp} (+IPv6) · ${locs.join('/')} · ${okSamples.length}/5`;
    advice = 'IPv4 固定且仅伴随同机 IPv6，整体稳定；如需绝对单栈可在 Clash 中关闭 IPv6。';
  } else {
    status = 'warn';
    summary = `检测到多出口 IP 漂移（${uniqueIps.length} 个不同 IP · ${locs.join('/')}）`;
    advice = '节点后端存在集群轮换或负载均衡，登录 Google 支付/主力账号时建议换用单固定出口节点。';
  }

  return makeResult('exit_stability', status, summary, {
    primaryIp,
    uniqueIps,
    locations: locs,
    samples
  }, advice, Date.now() - t0);
}

async function check_purity_score(ctx) {
  const t0 = Date.now();
  if (!ctx.cache.exitIp) {
    await check_exit_stability(ctx);
  }
  const targetIp = ctx.cache.exitIp?.primaryIp;
  if (!targetIp) {
    return makeResult('purity_score', 'fail', '未获取到代理出口 IP，无法评估纯净度', {}, '请先确保代理出口可连通。', Date.now() - t0);
  }

  // Query multiple free no-key IP intelligence sources via proxy (with graceful fallback)
  const [ipapiIsRes, ipinfoRes] = await Promise.all([
    curlProbe(`https://api.ipapi.is/?q=${encodeURIComponent(targetIp)}`, { proxyUrl: ctx.mihomo.proxyUrl, body: true, maxTime: 7 }),
    curlProbe(`https://ipinfo.io/${encodeURIComponent(targetIp)}/json`, { proxyUrl: ctx.mihomo.proxyUrl, body: true, maxTime: 6 })
  ]);

  let apiIs = null;
  let info = null;
  if (ipapiIsRes.ok) {
    try { apiIs = JSON.parse(ipapiIsRes.body); } catch {}
  }
  if (ipinfoRes.ok) {
    try { info = JSON.parse(ipinfoRes.body); } catch {}
  }

  // Compute ip125-style purity score (0-100, higher = cleaner)
  let score = 82;
  const factors = [];
  const isDatacenter = Boolean(apiIs?.is_datacenter);
  const isProxy = Boolean(apiIs?.is_proxy);
  const isVpn = Boolean(apiIs?.is_vpn);
  const isTor = Boolean(apiIs?.is_tor);
  const isAbuser = Boolean(apiIs?.is_abuser);
  const isBogon = Boolean(apiIs?.is_bogon);
  const companyType = apiIs?.company?.type || apiIs?.asn?.type || '';
  const asnOrg = apiIs?.asn?.org || info?.org || 'Unknown ASN';
  const asnNum = apiIs?.asn?.asn ? `AS${apiIs.asn.asn}` : '';
  const country = apiIs?.location?.country_code || info?.country || ctx.cache.exitIp?.locs?.[0] || '-';
  const city = apiIs?.location?.city || info?.city || '';
  const abuserScoreRaw = apiIs?.company?.abuser_score || apiIs?.asn?.abuser_score || '';

  let ipType = '未知属性';
  if (companyType === 'isp' && !isDatacenter) {
    ipType = '住宅 / 家宽 ISP (Residential)';
    score += 14;
    factors.push({ label: 'ISP 住宅/家宽网络', delta: '+14' });
  } else if (companyType === 'business' && !isDatacenter) {
    ipType = '商业宽带 (Business)';
    score += 6;
    factors.push({ label: '商业宽带属性', delta: '+6' });
  } else if (isDatacenter || companyType === 'hosting') {
    ipType = '数据中心 / 机房 (Datacenter)';
    score -= 18;
    factors.push({ label: '机房数据中心 IP', delta: '-18' });
  } else {
    ipType = '常规网络';
  }

  if (isProxy) { score -= 18; factors.push({ label: '命中公开代理标记 (Proxy)', delta: '-18' }); }
  if (isVpn) { score -= 12; factors.push({ label: '命中 VPN 标记', delta: '-12' }); }
  if (isAbuser) { score -= 22; factors.push({ label: '命中历史滥用/黑名单 (Abuser)', delta: '-22' }); }
  if (isTor) { score -= 35; factors.push({ label: '命中 Tor 节点', delta: '-35' }); }
  if (isBogon) { score -= 40; factors.push({ label: '异常 Bogon IP', delta: '-40' }); }

  const uniqueV4 = (ctx.cache.exitIp?.uniqueIps || []).filter(x => !x.includes(':'));
  if (uniqueV4.length > 1) {
    score -= 10;
    factors.push({ label: `检测到 ${uniqueV4.length} 个多出口 IP`, delta: '-10' });
  } else {
    factors.push({ label: '单固定出口 IP', delta: '+0 (稳)' });
  }

  score = Math.max(5, Math.min(100, score));
  const riskLevel = score >= 80 ? '极纯净 / 低风险' : (score >= 60 ? '中等风险 / 可用' : '高风险 / 易弹验证');
  const status = score >= 75 ? 'pass' : (score >= 55 ? 'warn' : 'fail');

  const purityData = {
    ip: targetIp,
    score,
    riskLevel,
    ipType,
    country,
    city,
    asn: asnNum,
    org: asnOrg,
    flags: { isDatacenter, isProxy, isVpn, isTor, isAbuser },
    abuserScore: abuserScoreRaw || 'N/A',
    factors
  };
  ctx.cache.purity = purityData;

  const summary = `纯净度 ${score}/100（${riskLevel}）· ${ipType} · ${country}${city ? ' ' + city : ''}`;
  const advice = score >= 75
    ? 'IP 质量优秀，适合长期绑定登录 Google / Antigravity 主力账号。'
    : '该 IP 带有数据中心或代理风险标签，访问 Google 时更容易弹人机验证，建议搭配 2FA 并避免频繁切换地区。';

  return makeResult('purity_score', status, summary, purityData, advice, Date.now() - t0);
}

async function check_google_region(ctx) {
  const t0 = Date.now();
  const r = await curlProbe('https://gemini.google.com', {
    proxyUrl: ctx.mihomo.proxyUrl,
    followRedirects: true,
    body: true,
    maxTime: 8
  });

  if (!r.ok) {
    return makeResult('google_region', 'fail', `无法访问 gemini.google.com (${r.error})`, { error: r.error }, '代理无法打开 Gemini 首页，请检查节点连通性或并发限流。', Date.now() - t0);
  }

  const { regions, domain } = parseGoogleRegion(r.body);
  const cfLoc = ctx.cache.exitIp?.locs?.[0] || '';
  const isChn = regions.includes('CHN') || domain.includes('google.cn');
  const primaryRegion = regions[0] || (domain.includes('.jp') ? 'JPN' : (domain.includes('.cn') ? 'CHN' : 'UNKNOWN'));

  ctx.cache.googleRegion = {
    primaryRegion,
    regions,
    domain,
    cfLoc,
    isChn
  };

  if (isChn) {
    return makeResult('google_region', 'fail',
      `严重警告：Google 识别为「CHN 送中」(${domain || 'google.cn'})${cfLoc ? `（Cloudflare 显示 ${cfLoc}）` : ''}`,
      { primaryRegion: 'CHN', regions, domain, cfLoc, isChn: true },
      '该节点 IP 已被 Google 位置库标成中国大陆（送中），Gemini 会提示“不支持你所在的地区”！请立刻更换其他不送中的节点。',
      Date.now() - t0
    );
  }

  const status = primaryRegion !== 'UNKNOWN' ? 'pass' : 'warn';
  const summary = `Google 真实归属：${primaryRegion} (${domain || 'google.com'}) · 未送中`;
  const advice = `当前出口被 Google 准确识别为 ${primaryRegion}，可正常使用 Gemini 与 Antigravity（请确保与你的账号注册区一致，避免跨区乱跳）。`;

  return makeResult('google_region', status, summary, {
    primaryRegion,
    regions,
    domain,
    cfLoc,
    isChn: false
  }, advice, Date.now() - t0);
}

async function check_scenario_matrix(ctx) {
  const t0 = Date.now();
  if (!ctx.cache.purity) await check_purity_score(ctx);
  if (!ctx.cache.googleRegion) await check_google_region(ctx);

  const p = ctx.cache.purity || { score: 50, flags: {} };
  const g = ctx.cache.googleRegion || { primaryRegion: 'UNKNOWN', isChn: false };
  const uniqueV4 = (ctx.cache.exitIp?.uniqueIps || []).filter(x => !x.includes(':'));

  const geminiStatus = g.isChn ? '受限 (送中)' : (p.score >= 60 ? '推荐' : '可用');
  const accountRisk = g.isChn ? '高危 (不建议)' : (p.score >= 78 && uniqueV4.length <= 1 ? '推荐 (稳)' : '谨慎');
  const captchaRisk = p.flags?.isAbuser || p.score < 50 ? '高频弹窗' : (p.flags?.isDatacenter ? '偶发验证' : '极少弹窗');
  const streaming = g.isChn ? '受限' : (!p.flags?.isDatacenter && p.score >= 75 ? '原生解锁佳' : '视节点而定');
  const devApi = g.isChn ? '受限' : '良好';

  const scenarios = [
    { name: 'Gemini / Antigravity', verdict: geminiStatus, level: g.isChn ? 'fail' : 'pass' },
    { name: '账号登录与支付风控', verdict: accountRisk, level: g.isChn ? 'fail' : (accountRisk.includes('推荐') ? 'pass' : 'warn') },
    { name: '人机验证 (CAPTCHA)', verdict: captchaRisk, level: captchaRisk === '极少弹窗' ? 'pass' : (captchaRisk === '偶发验证' ? 'warn' : 'fail') },
    { name: '流媒体 / AI 全家桶', verdict: streaming, level: streaming.includes('佳') ? 'pass' : (streaming === '受限' ? 'fail' : 'warn') },
    { name: '开发者 API 稳定度', verdict: devApi, level: g.isChn ? 'fail' : 'pass' }
  ];

  const hasFail = scenarios.some(s => s.level === 'fail');
  const hasWarn = scenarios.some(s => s.level === 'warn');
  const status = hasFail ? 'fail' : (hasWarn ? 'warn' : 'pass');
  const summary = hasFail
    ? '不适合 Google AI（命中送中或高危标记）'
    : (hasWarn ? '日常 AI 可用，敏感支付/改密建议选更高纯净度家宽' : '全场景绿灯，极佳的 Google AI 专属环境');

  return makeResult('scenario_matrix', status, summary, {
    purityScore: p.score,
    googleRegion: g.primaryRegion,
    scenarios
  }, hasFail ? '建议立刻使用模块 5 扫描并更换为不送中的节点。' : '建议开启 Google 2FA（身份验证器 + 备用验证码）进一步稳固账号。', Date.now() - t0);
}

/* ==================== MODULE 3: GOOGLE AI ENDPOINTS ==================== */

async function probeEndpointSeries(ctx, id, url, expectLabel, count = 5) {
  const t0 = Date.now();
  const rounds = [];
  for (let i = 0; i < count; i++) {
    const r = await curlProbe(url, { proxyUrl: ctx.mihomo.proxyUrl, maxTime: 6 });
    rounds.push({ round: i + 1, ok: r.ok, httpCode: r.httpCode, ms: r.ms, error: r.error });
  }
  const okCount = rounds.filter(r => r.ok).length;
  const avg = avgValid(rounds.filter(r => r.ok).map(r => r.ms));
  const status = okCount === count ? 'pass' : (okCount >= Math.ceil(count * 0.6) ? 'warn' : 'fail');
  const codes = Array.from(new Set(rounds.filter(r => r.ok).map(r => r.httpCode))).join('/');
  const firstErr = (rounds.find(r => !r.ok)?.error || '').slice(0, 90);
  const summary = okCount === count
    ? `${okCount}/${count} 全通（HTTP ${codes} · 平均 ${avg}ms）`
    : `${okCount}/${count} 成功（失败：${firstErr || 'EOF/超时'}）`;

  const advice = status === 'pass'
    ? `${expectLabel} 响应稳定，无 TLS 握手断开。`
    : `出现 TLS 握手失败或 EOF（常见 curl 35），请运行「模块 4 并发抗压诊断」确认是否撞上单端口并发上限。`;

  return makeResult(id, status, summary, { url, okCount, total: count, avgMs: avg, rounds }, advice, Date.now() - t0);
}

async function check_oauth_token(ctx) {
  return probeEndpointSeries(ctx, 'oauth_token', 'https://oauth2.googleapis.com/token', 'OAuth2 Token 接口', 5);
}

async function check_userinfo_api(ctx) {
  return probeEndpointSeries(ctx, 'userinfo_api', 'https://www.googleapis.com/oauth2/v2/userinfo', 'UserInfo 接口', 5);
}

async function check_cloudcode_api(ctx) {
  return probeEndpointSeries(ctx, 'cloudcode_api', 'https://daily-cloudcode-pa.googleapis.com', 'Antigravity CloudCode API', 5);
}

async function check_antigravity_backend(ctx) {
  const t0 = Date.now();
  const urls = [
    { name: 'aicode', url: 'https://aicode.googleapis.com' },
    { name: 'jetski-webchannel', url: 'https://jetski-webchannel.googleapis.com' }
  ];
  const results = await Promise.all(urls.map(async u => {
    const r = await curlProbe(u.url, { proxyUrl: ctx.mihomo.proxyUrl, maxTime: 6 });
    return { name: u.name, url: u.url, ok: r.ok, httpCode: r.httpCode, ms: r.ms, error: r.error };
  }));
  const okCount = results.filter(r => r.ok).length;
  const status = okCount === results.length ? 'pass' : (okCount > 0 ? 'warn' : 'fail');
  const summary = results.map(r => `${r.name}: ${r.ok ? `HTTP ${r.httpCode} (${r.ms}ms)` : 'FAIL'}`).join(' · ');
  return makeResult('antigravity_backend', status, summary, { endpoints: results },
    status === 'pass' ? 'Antigravity 核心后端通道握手正常。' : '部分后端通道握手失败，可能导致对话断流或无法连接 Agent。',
    Date.now() - t0
  );
}

async function check_google_ai_web(ctx) {
  const t0 = Date.now();
  const sites = [
    { name: 'Gemini', url: 'https://gemini.google.com' },
    { name: 'NotebookLM', url: 'https://notebooklm.google.com' },
    { name: 'Google Flow', url: 'https://labs.google' },
    { name: 'Antigravity', url: 'https://antigravity.google' }
  ];
  const results = await Promise.all(sites.map(async s => {
    const r = await curlProbe(s.url, { proxyUrl: ctx.mihomo.proxyUrl, maxTime: 7 });
    return { name: s.name, url: s.url, ok: r.ok, httpCode: r.httpCode, ms: r.ms, error: r.error };
  }));
  const okCount = results.filter(r => r.ok).length;
  const status = okCount === sites.length ? 'pass' : (okCount >= 2 ? 'warn' : 'fail');
  const summary = results.map(r => `${r.name} ${r.ok ? r.ms + 'ms' : '✗'}`).join(' · ');
  return makeResult('google_ai_web', status, summary, { sites: results },
    status === 'pass' ? 'Google AI 全家桶网页入口均可正常访问。' : '部分 AI 网页入口异常，请检查对应域名是否命中代理规则（如 labs.google）。',
    Date.now() - t0
  );
}

/* ==================== MODULE 4: CONCURRENCY & DPI ==================== */

async function check_serial_vs_parallel(ctx) {
  const t0 = Date.now();
  const proxies = await getProxiesMap(ctx);
  const active = resolveActiveNode(proxies);
  const url = 'https://daily-cloudcode-pa.googleapis.com';

  let serialOk = 0, serialAvg = 0, parOk = 0, parAvg = 0;
  let modeLabel = '';

  if (active.node && proxies) {
    modeLabel = active.node;
    const serialArr = [];
    for (let i = 0; i < 8; i++) {
      const r = await testNodeDelay(ctx.mihomo, active.node, url, 5000);
      serialArr.push(r.delay);
    }
    serialOk = serialArr.filter(x => x >= 0).length;
    serialAvg = avgValid(serialArr);

    const parRes = await Promise.all(Array.from({ length: 12 }, () => testNodeDelay(ctx.mihomo, active.node, url, 5000)));
    const parArr = parRes.map(r => r.delay);
    parOk = parArr.filter(x => x >= 0).length;
    parAvg = avgValid(parArr);
  } else {
    modeLabel = ctx.mihomo.proxyUrl;
    const serialArr = [];
    for (let i = 0; i < 8; i++) {
      const r = await curlProbe(url, { proxyUrl: ctx.mihomo.proxyUrl, maxTime: 6 });
      serialArr.push(r.ok ? r.ms : -1);
    }
    serialOk = serialArr.filter(x => x >= 0).length;
    serialAvg = avgValid(serialArr);

    const parRes = await Promise.all(Array.from({ length: 12 }, () => curlProbe(url, { proxyUrl: ctx.mihomo.proxyUrl, maxTime: 6 })));
    const parArr = parRes.map(r => r.ok ? r.ms : -1);
    parOk = parArr.filter(x => x >= 0).length;
    parAvg = avgValid(parArr);
  }

  ctx.cache.concurrency = { node: modeLabel, serialOk, parOk, parAvg };

  let status = 'pass';
  let advice = '单节点 12 并发满血通过，无单端口流控，适合单固定节点长期使用！';
  if (parOk <= 8 && serialOk >= 6) {
    status = 'fail';
    advice = '经典并发流控特征（串行正常、一并发即砍半）！常见于公寓二道宽带 PPPoE 网关或运营商对裸 SS/高位端口的 DPI 限流，建议换用带真 TLS 伪装的 VLESS-Vision / AnyTLS / Hysteria2 节点，或切换手机热点验证。';
  } else if (parOk < 11) {
    status = 'warn';
    advice = '高并发存在轻度丢包，晚高峰建议留意节点波动或换用更稳的专线节点。';
  }

  return makeResult('serial_vs_parallel', status,
    `串行 ${serialOk}/8 (${serialAvg}ms) vs 并发 ${parOk}/12 (${parAvg}ms)`,
    { target: modeLabel, serialOk, serialTotal: 8, serialAvgMs: serialAvg, parallelOk: parOk, parallelTotal: 12, parallelAvgMs: parAvg },
    advice,
    Date.now() - t0
  );
}

async function check_tcping_vs_tunnel(ctx) {
  const t0 = Date.now();
  const proxies = await getProxiesMap(ctx);
  const active = resolveActiveNode(proxies);
  const meta = extractNodeMetaFromYaml(ctx.mihomo.rawYaml, active.node);

  if (!meta || !meta.server || !meta.port) {
    return makeResult('tcping_vs_tunnel', 'info', '未从本地配置解析到当前节点的入口 IP 与端口', { activeNode: active.node || '-' }, '仅在可读取 Clash/Mihomo 配置文件时自动执行纯 TCP 入口对照。', Date.now() - t0);
  }

  const resolvedIp = await resolveIPv4(meta.server);
  const arr = await Promise.all(Array.from({ length: 12 }, () => tcpConnectOnce(resolvedIp, meta.port, 4500)));
  const tcpOk = arr.filter(r => r.ok).length;
  const tcpAvg = avgValid(arr.filter(r => r.ok).map(r => r.ms));
  const parOk = ctx.cache.concurrency?.parOk;

  let status = tcpOk >= 11 ? 'pass' : 'warn';
  let advice = '纯 TCP 入口握手 12/12 正常，排除普通路由器 SYN 防洪水误杀。';
  if (tcpOk >= 11 && typeof parOk === 'number' && parOk <= 8) {
    status = 'warn';
    advice = `入口纯 TCP 握手 ${tcpOk}/12 全通（${tcpAvg}ms），但加密隧道并发掉成 ${parOk}/12——直接实锤是上游网关 DPI 针对加密载荷的特征限流，而非物理断网！`;
  } else if (tcpOk < 10) {
    status = 'fail';
    advice = '连纯 TCP 入口握手都在丢包，请检查本地路由防洪水开关、宽带线路或节点服务器是否离线。';
  }

  return makeResult('tcping_vs_tunnel', status,
    `入口 TCP 并发 ${tcpOk}/12（平均 ${tcpAvg}ms · 端口 ${meta.port}）`,
    { node: active.node, serverHost: meta.server, resolvedIp, port: meta.port, tcpOk, tcpTotal: 12, tcpAvgMs: tcpAvg, tunnelParallelOk: parOk ?? null },
    advice,
    Date.now() - t0
  );
}

async function check_protocol_dpi_risk(ctx) {
  const t0 = Date.now();
  const proxies = await getProxiesMap(ctx);
  const active = resolveActiveNode(proxies);
  const meta = extractNodeMetaFromYaml(ctx.mihomo.rawYaml, active.node);

  if (!meta) {
    return makeResult('protocol_dpi_risk', 'info', '未能解析当前节点协议详情', { activeNode: active.node || '-' }, '如需查看抗 DPI 评估，请确认 Mihomo 配置文件可读。', Date.now() - t0);
  }

  const proto = (meta.type || '').toLowerCase();
  const isStdPort = meta.port === 443 || meta.port === 8443;
  const hasStrongTls = (proto === 'vless' && meta.tls && /vision/i.test(meta.flow || ''))
    || proto === 'anytls'
    || proto === 'hysteria2'
    || proto === 'trojan'
    || proto === 'tuic';

  let status = 'pass';
  let riskLabel = '低风险（抗 DPI 强）';
  let advice = '该协议具备完整 TLS 伪装或单隧道多路复用能力，能有效穿透公寓/运营商流控网关。';

  if (proto === 'ss' || proto === 'shadowsocks') {
    status = 'warn';
    riskLabel = '高风险（裸 SS 高熵特征明显）';
    advice = '传统 Shadowsocks 无标准 TLS 握手，在长租公寓 PPPoE 网关或严格省网下极易被 DPI 识别为未知加密协议并限制并发，建议升级至 VLESS-Vision-TLS / AnyTLS / Hysteria2。';
  } else if (!hasStrongTls && !isStdPort) {
    status = 'warn';
    riskLabel = '中风险（高位端口）';
    advice = '建议优先选择带完整 TLS 1.3 (Vision/Reality/AnyTLS) 或 443 端口的节点。';
  }

  return makeResult('protocol_dpi_risk', status,
    `${proto.toUpperCase()}${meta.flow ? ' + ' + meta.flow : ''}${meta.reality ? ' + Reality' : (meta.tls ? ' + TLS' : '')} · 端口 ${meta.port} · ${riskLabel}`,
    meta,
    advice,
    Date.now() - t0
  );
}

async function check_multi_node_compare(ctx) {
  const t0 = Date.now();
  const proxies = await getProxiesMap(ctx);
  if (!proxies) {
    return makeResult('multi_node_compare', 'info', '需 Mihomo 控制接口支持多节点并发对照', {}, '非 Mihomo 环境跳过此项。', Date.now() - t0);
  }
  const groupTypes = new Set(['Selector', 'URLTest', 'Fallback', 'LoadBalance', 'Relay', 'Direct', 'Reject', 'RejectDrop', 'Compatible', 'Pass', 'PassRule']);
  const active = resolveActiveNode(proxies);
  const candidates = Object.values(proxies)
    .filter(p => !groupTypes.has(p.type) && !/流量|到期|官网|更新|返利|Expire|Traffic|Sync/i.test(p.name))
    .filter(p => /日本|JP|Tokyo|新加坡|SG|美国|US|台湾|TW/i.test(p.name))
    .slice(0, 3);

  if (candidates.length < 3) {
    return makeResult('multi_node_compare', 'info', '可用对照节点不足 3 个', { found: candidates.length }, '订阅需包含至少 3 个可用节点才能执行单/多节点并发对照。', Date.now() - t0);
  }

  const url = 'https://www.cloudflare.com/cdn-cgi/trace';
  const singleNode = active.node && proxies[active.node] ? active.node : candidates[0].name;
  const singleArr = await Promise.all(Array.from({ length: 12 }, () => testNodeDelay(ctx.mihomo, singleNode, url, 5000)));
  const singleOk = singleArr.filter(r => r.ok).length;

  const multiTasks = [];
  for (const c of candidates) {
    for (let i = 0; i < 4; i++) multiTasks.push(testNodeDelay(ctx.mihomo, c.name, url, 5000).then(r => ({ node: c.name, ok: r.ok })));
  }
  const multiRes = await Promise.all(multiTasks);
  const multiOk = multiRes.filter(r => r.ok).length;

  let status = 'pass';
  let advice = '单节点与多节点并发表现均健康。';
  if (singleOk <= 7 && multiOk >= singleOk + 3) {
    status = 'warn';
    advice = `单节点 12 并发仅过 ${singleOk}/12，但分散到 3 个节点后提升至 ${multiOk}/12——实锤存在「单端口/单节点并发上限」！`;
  } else if (singleOk <= 7 && multiOk <= 7) {
    status = 'fail';
    advice = '单节点与多节点并发均受限，可能存在全账号级或全设备级连接数上限。';
  }

  return makeResult('multi_node_compare', status,
    `单节点 ${singleOk}/12 vs 3节点分摊 ${multiOk}/12`,
    { singleNode, singleOk, multiNodes: candidates.map(c => c.name), multiOk },
    advice,
    Date.now() - t0
  );
}

/* ==================== MODULE 5: BATCH NODE SCANNER & TRACER ==================== */

async function runBatchScan(overrides = {}, options = {}, onProgress = null) {
  const ctx = createContext(overrides);
  const proxies = await getProxiesMap(ctx);
  if (!proxies) {
    return { ok: false, error: '无法连接本地 Mihomo 控制接口，无法执行批量节点扫描。', rows: [] };
  }

  const active = resolveActiveNode(proxies);
  const groupName = options.group || active.group;
  const groupObj = proxies[groupName];
  if (!groupObj || groupObj.type !== 'Selector') {
    return { ok: false, error: `未找到可切换的策略组 (${groupName || '空'})`, rows: [] };
  }

  const originalNode = groupObj.now;
  const keyword = (options.keyword || '日本|JP|Tokyo').trim();
  const limit = Math.max(1, Math.min(20, Number(options.limit) || 8));
  let re;
  try { re = new RegExp(keyword, 'i'); } catch { re = /日本|JP/i; }

  const groupTypes = new Set(['Selector', 'URLTest', 'Fallback', 'LoadBalance', 'Relay', 'Direct', 'Reject', 'RejectDrop', 'Compatible', 'Pass', 'PassRule']);
  const candidates = (groupObj.all || [])
    .filter(name => proxies[name] && !groupTypes.has(proxies[name].type))
    .filter(name => !/流量|到期|官网|更新|返利|Expire|Traffic|Sync/i.test(name))
    .filter(name => !keyword || re.test(name))
    .slice(0, limit);

  const rows = [];
  try {
    for (let idx = 0; idx < candidates.length; idx++) {
      const node = candidates[idx];
      if (onProgress) onProgress({ index: idx + 1, total: candidates.length, node, phase: 'testing' });

      await mihomoRequest(ctx.mihomo, 'PUT', `/proxies/${encodeURIComponent(groupName)}`, { name: node }, 4000);

      // Parallel 12x concurrency test
      const parRes = await Promise.all(
        Array.from({ length: 12 }, () => testNodeDelay(ctx.mihomo, node, 'https://daily-cloudcode-pa.googleapis.com', 5000))
      );
      const parOk = parRes.filter(r => r.ok).length;
      const delayMs = avgValid(parRes.map(r => r.delay));

      // Exit IP + Google Real Region
      const [cfRes, gemRes] = await Promise.all([
        curlProbe('https://www.cloudflare.com/cdn-cgi/trace', { proxyUrl: ctx.mihomo.proxyUrl, body: true, maxTime: 5 }),
        curlProbe('https://gemini.google.com', { proxyUrl: ctx.mihomo.proxyUrl, followRedirects: true, body: true, maxTime: 7 })
      ]);

      const ip = cfRes.ok ? ((cfRes.body.match(/^ip=(.*)$/m) || [])[1] || '-') : 'ERR';
      const cfLoc = cfRes.ok ? ((cfRes.body.match(/^loc=(.*)$/m) || [])[1] || '-') : '-';
      const { regions, domain } = gemRes.ok ? parseGoogleRegion(gemRes.body) : { regions: [], domain: '' };
      const isChn = regions.includes('CHN') || domain.includes('google.cn');
      const googleRegion = isChn ? 'CHN' : (regions[0] || (domain.includes('.jp') ? 'JPN' : 'UNKNOWN'));

      // Score formula: not-CHN (+1000) + concurrency (parOk*20) + speed bonus
      let rankScore = (isChn ? 0 : 1000) + (parOk * 20) + (delayMs > 0 ? Math.max(0, 300 - delayMs) : 0);
      if (parOk === 0) rankScore = 0;

      const row = {
        node,
        protocol: proxies[node]?.type || '',
        delayMs: delayMs || -1,
        parallelOk: parOk,
        parallelTotal: 12,
        exitIp: ip,
        cfLoc,
        googleRegion,
        googleDomain: domain || '-',
        isChn,
        rankScore
      };
      rows.push(row);
      if (onProgress) onProgress({ index: idx + 1, total: candidates.length, node, phase: 'done', row });
    }
  } finally {
    // ALWAYS restore original active node!
    if (originalNode) {
      await mihomoRequest(ctx.mihomo, 'PUT', `/proxies/${encodeURIComponent(groupName)}`, { name: originalNode }, 4000);
    }
  }

  rows.sort((a, b) => b.rankScore - a.rankScore);
  return {
    ok: true,
    groupName,
    restoredNode: originalNode,
    scannedCount: rows.length,
    bestNode: rows.find(r => !r.isChn && r.parallelOk >= 10) || rows[0] || null,
    rows
  };
}

async function traceDomains(overrides = {}, domains = []) {
  const ctx = createContext(overrides);
  const targets = domains.length ? domains : [
    'gemini.google.com',
    'daily-cloudcode-pa.googleapis.com',
    'oauth2.googleapis.com',
    'www.googleapis.com',
    'accounts.google.com',
    'notebooklm.google.com',
    'labs.google'
  ];

  const rulesRes = await mihomoRequest(ctx.mihomo, 'GET', '/rules', null, 5000);
  const proxies = await getProxiesMap(ctx);
  const rules = (rulesRes.ok && rulesRes.body && Array.isArray(rulesRes.body.rules)) ? rulesRes.body.rules : [];

  const matched = targets.map(domain => {
    const clean = domain.trim().replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
    let hit = null;
    for (const r of rules) {
      const t = (r.type || '').toLowerCase();
      const payload = (r.payload || '').toLowerCase();
      if (t === 'domain' && clean === payload) { hit = r; break; }
      if (t === 'domainsuffix' && (clean === payload || clean.endsWith('.' + payload))) { hit = r; break; }
      if (t === 'domainkeyword' && clean.includes(payload)) { hit = r; break; }
      if (t === 'match') { hit = r; break; }
    }
    const targetProxy = hit ? hit.proxy : 'UNKNOWN';
    // Resolve chain
    const chain = [];
    if (proxies && targetProxy) {
      let cur = targetProxy;
      const seen = new Set();
      while (cur && !seen.has(cur)) {
        seen.add(cur);
        chain.push(cur);
        const obj = proxies[cur];
        if (!obj || !obj.now) break;
        cur = obj.now;
      }
    }
    return {
      domain: clean,
      ruleType: hit ? hit.type : 'No Match',
      rulePayload: hit ? hit.payload : '-',
      targetProxy,
      resolvedChain: chain.length ? chain.join(' → ') : targetProxy
    };
  });

  return { ok: true, results: matched };
}

/* ==================== MODULE 6: HOST AUDIT (READ-ONLY) ==================== */

async function check_nic_topology(ctx) {
  const t0 = Date.now();
  if (process.platform !== 'win32') {
    const ifaces = os.networkInterfaces();
    const active = Object.entries(ifaces)
      .map(([name, list]) => ({ name, ipv4: (list || []).find(x => x.family === 'IPv4' && !x.internal)?.address || '' }))
      .filter(x => x.ipv4);
    return makeResult('nic_topology', 'pass', `检测到 ${active.length} 个活跃网络接口`, { adapters: active }, '非 Windows 系统显示基础网卡列表。', Date.now() - t0);
  }

  const ps = `
    $up = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object {
      $ipcfg = Get-NetIPConfiguration -InterfaceAlias $_.Name -ErrorAction SilentlyContinue
      [PSCustomObject]@{
        name = $_.Name
        desc = $_.InterfaceDescription
        speed = $_.LinkSpeed
        driver = $_.DriverVersion
        ipv4 = ($ipcfg.IPv4Address.IPAddress -join ',')
        gateway = ($ipcfg.IPv4DefaultGateway.NextHop -join ',')
      }
    }
    @($up) | ConvertTo-Json -Compress
  `;
  const r = await runPowerShell(ps);
  let adapters = [];
  if (r.ok && r.stdout.trim()) {
    try {
      const parsed = JSON.parse(r.stdout.trim());
      adapters = Array.isArray(parsed) ? parsed : [parsed];
    } catch {}
  }

  const physical = adapters.filter(a => !/mihomo|wintun|tunnel|meta/i.test(a.desc || a.name));
  const hasDoubleNatHint = physical.some(a => /^10\.|^192\.168\./.test(a.gateway || ''));
  const summary = physical.length
    ? physical.map(a => `${a.name} (${a.speed} · GW ${a.gateway || '-'})`).join(' | ')
    : '未检测到活跃物理网卡';

  return makeResult('nic_topology', 'pass', summary, { adapters, doubleNatHint: hasDoubleNatHint },
    '纯只读检测完成。若路由器 WAN 口拿到 10.x.x.x 内网 PPPoE 地址，通常说明处于公寓/社区二道宽带流控网关下，请结合模块 4 排查。',
    Date.now() - t0
  );
}

async function check_third_party_drivers(ctx) {
  const t0 = Date.now();
  if (process.platform !== 'win32') {
    return makeResult('third_party_drivers', 'info', '仅 Windows 系统支持内核网络驱动审计', {}, 'macOS/Linux 跳过此项。', Date.now() - t0);
  }

  const ps = `
    $list = Get-CimInstance Win32_SystemDriver | Where-Object { $_.State -eq 'Running' -and $_.PathName } | ForEach-Object {
      $p = $_.PathName -replace '^\\\\\\?\\?\\\\','' -replace '^\\\\SystemRoot\\\\','C:\\Windows\\'
      if (Test-Path $p) {
        $v = (Get-Item $p).VersionInfo
        if ($v.CompanyName -and $v.CompanyName -notmatch 'Microsoft|NVIDIA|AMD|Advanced Micro|Intel|Realtek') {
          [PSCustomObject]@{ name = $_.Name; startMode = $_.StartMode; company = $v.CompanyName; desc = $v.FileDescription }
        }
      }
    }
    @($list) | ConvertTo-Json -Compress
  `;
  const r = await runPowerShell(ps, 15000);
  let drivers = [];
  if (r.ok && r.stdout.trim()) {
    try {
      const parsed = JSON.parse(r.stdout.trim());
      drivers = Array.isArray(parsed) ? parsed : [parsed];
    } catch {}
  }

  const netSuspects = drivers.filter(d => /wfp|npcap|filter|safe|center|accel|net|vpn|guard|huorong/i.test(`${d.name} ${d.desc} ${d.company}`));
  const status = netSuspects.length > 0 ? 'info' : 'pass';
  const summary = `运行中第三方内核驱动 ${drivers.length} 个（网络/安全相关 ${netSuspects.length} 个）`;
  const advice = netSuspects.length > 0
    ? `检测到 ${netSuspects.map(d => d.name).join(', ')}。若模块 1 直连基准异常或所有网络均复现断流，可逐一排查这些驱动；若模块 1 直连 12/12 正常，则通常无辜。`
    : '未发现可疑第三方网络过滤驱动。';

  return makeResult('third_party_drivers', status, summary, { total: drivers.length, netSuspects, drivers }, advice, Date.now() - t0);
}

async function check_tcp_defender_audit(ctx) {
  const t0 = Date.now();
  if (process.platform !== 'win32') {
    return makeResult('tcp_defender_audit', 'info', '仅 Windows 系统支持 TCP/Defender 审计', {}, 'macOS/Linux 跳过此项。', Date.now() - t0);
  }

  const ps = `
    $tcp = (netsh int tcp show global) -join "\`n"
    $mp = Get-MpPreference -ErrorAction SilentlyContinue | Select-Object EnableNetworkProtection, DisableRealtimeMonitoring
    [PSCustomObject]@{
      rss = if ($tcp -match 'Receive-Side Scaling State\\s*:\\s*(\\S+)') { $Matches[1] } else { '-' }
      autoTuning = if ($tcp -match 'Receive Window Auto-Tuning Level\\s*:\\s*(\\S+)') { $Matches[1] } else { '-' }
      ecn = if ($tcp -match 'ECN Capability\\s*:\\s*(\\S+)') { $Matches[1] } else { '-' }
      rsc = if ($tcp -match 'Receive Segment Coalescing State\\s*:\\s*(\\S+)') { $Matches[1] } else { '-' }
      fastOpen = if ($tcp -match 'Fast Open\\s*:\\s*(\\S+)') { $Matches[1] } else { '-' }
      defenderNetProtection = $mp.EnableNetworkProtection
      defenderRealtimeOff = $mp.DisableRealtimeMonitoring
    } | ConvertTo-Json -Compress
  `;
  const r = await runPowerShell(ps);
  let data = {};
  if (r.ok && r.stdout.trim()) {
    try { data = JSON.parse(r.stdout.trim()); } catch {}
  }

  const netProt = Number(data.defenderNetProtection) || 0;
  const status = netProt === 1 ? 'warn' : 'pass';
  const summary = `RSS ${data.rss || '-'} · AutoTuning ${data.autoTuning || '-'} · ECN ${data.ecn || '-'} · Defender 网络保护 ${netProt === 1 ? '开启' : '关闭'}`;
  const advice = netProt === 1
    ? 'Windows Defender 网络保护处于启用状态，若遇到代理握手异常可将其加入排除或临时验证。'
    : 'Windows TCP 全局参数与 Defender 网络防护均为健康默认状态（全程只读未修改）。';

  return makeResult('tcp_defender_audit', status, summary, data, advice, Date.now() - t0);
}

/* ==================== DISPATCHER ==================== */

const CHECK_RUNNERS = {
  env_proxy: check_env_proxy,
  mihomo_status: check_mihomo_status,
  conn_audit: check_conn_audit,
  direct_baseline: check_direct_baseline,
  local_isp: check_local_isp,
  exit_stability: check_exit_stability,
  purity_score: check_purity_score,
  google_region: check_google_region,
  scenario_matrix: check_scenario_matrix,
  oauth_token: check_oauth_token,
  userinfo_api: check_userinfo_api,
  cloudcode_api: check_cloudcode_api,
  antigravity_backend: check_antigravity_backend,
  google_ai_web: check_google_ai_web,
  serial_vs_parallel: check_serial_vs_parallel,
  tcping_vs_tunnel: check_tcping_vs_tunnel,
  protocol_dpi_risk: check_protocol_dpi_risk,
  multi_node_compare: check_multi_node_compare,
  nic_topology: check_nic_topology,
  third_party_drivers: check_third_party_drivers,
  tcp_defender_audit: check_tcp_defender_audit
};

async function runSingleCheck(checkId, overrides = {}, existingCtx = null) {
  const ctx = existingCtx || createContext(overrides);
  if (checkId === 'domain_tracer') {
    const t0 = Date.now();
    const res = await traceDomains(overrides);
    return makeResult('domain_tracer', 'pass', `已追踪 ${res.results.length} 个核心 Google 域名路由`, res, '确认所有 Google AI 域名均命中同一固定地区节点，未误走直连或其他地区。', Date.now() - t0);
  }
  if (checkId === 'batch_scan_region' || checkId === 'best_node_rank') {
    return makeResult(checkId, 'info', '请在「模块 5 批量节点体检」中点击「开始批量扫描」触发', {}, '为保护当前会话不中断，全量体检默认不切换活动节点；批量扫描结束后会自动恢复原节点。', 0);
  }
  const fn = CHECK_RUNNERS[checkId];
  if (!fn) {
    return makeResult(checkId, 'fail', `未知检测项: ${checkId}`, {}, '', 0);
  }
  try {
    return await fn(ctx);
  } catch (err) {
    return makeResult(checkId, 'fail', `执行异常: ${err.message}`, { stack: err.message }, '请检查本地网络与代理端口配置。', 0);
  }
}

module.exports = {
  MODULES,
  createContext,
  runSingleCheck,
  runBatchScan,
  traceDomains
};
