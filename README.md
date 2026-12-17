<div align="center">

# 🩺 Google AI NetDoctor

**面向 Google AI（Antigravity · Gemini · NotebookLM · Flow）的一站式本地网络诊断与 IP 纯净度自检台**

[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-1e8e3e?style=flat-square)](./package.json)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-1a73e8?style=flat-square)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-5f6368?style=flat-square)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-ea4335?style=flat-square)](https://superkiva.github.io/google-ai-netdoctor/)

*零第三方依赖 · Google Material 3 审美 · 6 大模块 24 项深度体检 · SSE 实时流式进度 · 一键脱敏导出*

[在线交互预览 (Demo)](https://superkiva.github.io/google-ai-netdoctor/) · [快速开始](#-快速开始) · [24 项诊断矩阵](#-6-大诊断模块--24-项检查矩阵) · [安全与隐私设计](#-安全与隐私承诺)

</div>

---

## ✨ 为什么做这个工具？

在使用 **Google Antigravity**、**Gemini**、**NotebookLM** 和 **Google Flow** 时，最令人崩溃的往往不是软件本身，而是极其隐蔽的代理与网络层故障：

- **拉模型报错 `EOF` / `curl: (35)`**：单线程测速明明 `60ms` 飞快，一开 IDE 建立 5~6 条并发长连接就疯狂断流？
- **“假日本 / 送中”陷阱**：第三方 IP 网站和 Cloudflare 明明显示 `JP`，一打开 Gemini 却弹出 *“目前不支持你所在的地区”*？
- **公寓二道宽带 / 运营商 DPI 流控**：插公寓网线卡成 `4/12`，切手机热点却瞬间 `12/12`？到底是电脑驱动、路由器、网关还是协议的锅？
- **日区 / 美区主力号防风控**：不知道当前节点是单固定住宅 IP 还是多人轮换机房 IP，生怕频繁跳 IP 触发账号验证？

**Google AI NetDoctor** 将一整套网络工程级的排除法封装成 **开箱即用的本地 Web 工作台**：点一下按钮，30 秒内用硬数据精准定位根因。

---

## 🎨 核心亮点

- **Google Material 3 / AI Studio 级极简界面**：支持浅色 / 深色双主题、中英双语切换、SVG 健康评分环与 `ip125` 风格的 IP 纯净度画像卡片。
- **零 `npm install`，开箱即跑**：纯 Node.js 标准库编写，不依赖任何第三方包；克隆下来双击 `start.bat`（或 `node server.js`）1 秒启动。
- **全量 / 分模块 / 单项灵活调度**：支持顶部「一键全量体检」、单模块一键运行、任意单项重测，底层通过 SSE 实时流式推送结果。
- **增强版订阅节点批量体检**：按关键词（如 `日本|JP`）批量测速 + `parallel=12` 并发压测 + 抓取 **Google 真实地区码（`JPN` / `CHN` / `TWN`）**，**测完自动还原您原有的活动节点**。
- **内置隐私脱敏引擎**：右上角一键隐藏界面 IP，导出 Markdown 报告时自动打码公网 IP、本地用户名、UUID 与控制器密钥。

---

## 🧭 工作架构

```mermaid
flowchart LR
    UI["Google Material 3 Web UI<br/>(SSE 实时流 / 浅深主题 / 隐私打码)"]
    SRV["本地零依赖引擎 server.js<br/>(127.0.0.1:18900)"]
    MIH["Clash Verge / Mihomo API<br/>(自动发现 Named Pipe / HTTP)"]
    NET["Google AI & IP 情报探测<br/>(OAuth / CloudCode / Gemini / ipapi.is)"]
    SYS["本机网络栈只读审计<br/>(网卡 / TCP / 驱动 · 绝不改配置)"]

    UI <-->|HTTP / SSE| SRV
    SRV --> MIH
    SRV --> NET
    SRV --> SYS
```

---

## 📋 6 大诊断模块 · 24 项检查矩阵

| 模块 | 细分检查项 | 核心定位目标 |
|---|---|---|
| **1. 本机代理与环境健康** | 代理环境变量与系统代理一致性 · Mihomo 内核运行状态 · 实时连接与高频进程巡检 · 本机直连并发基准 (12x) | 排除全局模式打爆节点、端口冲突与本机系统异常 |
| **2. IP 纯净度与防风控画像** | 本地真实运营商识别 · 出口 IP 与漂移稳定性 (5x) · IP 属性与纯净度评分 (0-100) · **Google 真实归属地与「送中」检测** · 5 大场景风控评级矩阵 | 识别家宽 vs 机房、多出口漂移、假日本送中 (`CHN`) |
| **3. Google & Antigravity 核心接口** | `oauth2.googleapis.com/token` (5x) · `userinfo` (5x) · `daily-cloudcode-pa` (5x) · `aicode / jetski-webchannel` · Gemini / NotebookLM / Flow 网页 | 精准复现掉登录、拉不出模型、对话 `EOF` |
| **4. 单端口并发抗压与流控诊断** | 单线程串行 (8x) vs 多线程并发 (12x) A/B · 纯 TCP 握手 (`tcping`) vs 加密隧道 · 协议与端口抗 DPI 评估 · 单节点 vs 多节点并发对照 | 一锤定音区分线路故障、防洪水还是公寓/运营商 DPI 并发限流 |
| **5. 订阅节点批量体检榜单** | 按地区批量体检（延迟 + 12并发 + 出口IP + Google地区）· 智能优选排行榜 · 域名分流规则追踪器 | 10 秒找出订阅里「不送中 + 12/12 满血 + 最低延迟」的首选节点 |
| **6. Windows 本机网络栈与驱动审计** | 网卡与双层路由/PPPoE 拓扑 · 第三方内核网络/安全驱动扫描 · TCP 全局参数与 Defender 状态 | 纯只读安全排查，绝不修改网卡、绝不断网 |

---

## 🚀 快速开始

### 环境要求
- **Node.js `>= 18.0.0`**（无需安装任何 npm 依赖）
- 系统自带 `curl`（Windows 10/11、macOS、Linux 均已内置）
- 可选：Clash Verge Rev / Mihomo（自动探测 Named Pipe 或 `127.0.0.1:9090`，也支持在界面右上角设置手动指定任意代理端口如 v2rayN `10808`）

### Windows 一键启动
```powershell
git clone https://github.com/superkiva/google-ai-netdoctor.git
cd google-ai-netdoctor
# 双击 start.bat，或直接运行：
node server.js
```
浏览器会自动打开 **`http://127.0.0.1:18900`**。

### macOS / Linux 启动
```bash
git clone https://github.com/superkiva/google-ai-netdoctor.git
cd google-ai-netdoctor
chmod +x start.sh && ./start.sh
```

### 在线界面预览（GitHub Pages）
直接访问 **[https://superkiva.github.io/google-ai-netdoctor/](https://superkiva.github.io/google-ai-netdoctor/)** 即可体验完整 UI 与交互动效（在线版因浏览器安全沙箱限制仅使用 RFC 5737 虚构演示数据，真实体检请在本地运行 `node server.js`）。

---

## 🛡️ 安全与隐私承诺

1. **全量体检不切换活动节点**：点击「一键全量体检」绝不会改动你的代理节点，不打断正在进行的会话与下载；
2. **批量扫描自动还原**：仅当你主动在模块 5 点击「开始批量体检」时才依次轮测候选节点，并通过 `try ... finally` 确保测试结束或中断后**立即恢复原有节点**；
3. **本机审计 100% 纯只读**：模块 6 仅读取网卡、驱动与 TCP 参数，**绝不修改任何网卡属性、注册表、防火墙或 Clash 配置文件**，远程桌面操控同样零断线风险；
4. **本地闭环 + 报告脱敏**：所有数据仅保存在本地内存，点击「导出脱敏报告」自动掩码 IPv4/IPv6、系统用户名、邮箱、UUID 与控制密钥，安全分享排查日志。

---

## 📄 License

本项目基于 [MIT License](./LICENSE) 开源。欢迎提交 Issue 与 PR！
