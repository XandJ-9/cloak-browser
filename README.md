# CloakBrowser

> 基于 Chromium 内核的反指纹隐私浏览器 - 实现真正的"淹没在人群中"

## 简介

CloakBrowser 是一个基于 Electron 和 Chromium 内核开发的桌面浏览器应用，核心目标是实现 **"Crowd-blending"（淹没在人群中）** 的隐私保护理念。通过强制统一的浏览器环境特征、屏蔽个性化硬件指纹，并保障不同身份间的存储隔离，有效防止浏览器指纹识别追踪。

## 核心特性

### 🔐 存储隔离
- 每个标签页使用独立的 `partition`，确保 Cookie、LocalStorage、Cache 完全隔离
- 防止不同会话间的数据交叉污染
- 支持多标签页同时运行，互不干扰

### 🎭 指纹伪装
- **Navigator 对象伪装**：统一 User-Agent、Platform、硬件并发数等
- **Canvas 噪声注入**：防止 Canvas 指纹识别
- **WebGL 指纹控制**：伪装 GPU 供应商和渲染器信息
- **屏幕属性统一**：标准化分辨率、色深等特征
- **实时指纹修改**：通过 Preload Script 在渲染进程中实施实时掩盖

### 🛡️ 安全强化
- 禁用 WebRTC 真实 IP 泄露
- 权限请求拦截（媒体、地理位置、通知等）
- 支持 DNS over HTTPS (DoH)
- Context Isolation 和 Sandbox 强制开启
- 所有同步请求强制 HTTPS

### 🌐 代理管理
- 支持为每个会话配置独立代理
- 防止真实 IP 泄露
- 灵活的代理规则配置

### 🔄 指纹同步
- 远程指纹配置自动同步
- 内置安全回退机制
- 配置热更新支持

## 技术栈

- **运行时**：Electron 35.x
- **渲染引擎**：Chromium（内置）
- **开发语言**：TypeScript 5.7
- **构建工具**：electron-builder 26.x
- **配置格式**：JSON

## 项目结构

```
cloak-browser/
├── src/
│   ├── main.ts                    # 主进程入口
│   ├── preload.ts                 # 内容页预加载脚本（指纹注入）
│   ├── browser-ui-preload.ts      # 浏览器UI预加载脚本
│   ├── browser-ui.ts              # 浏览器UI逻辑
│   ├── types.ts                   # TypeScript 类型定义
│   ├── fingerprint-sync.ts        # 指纹配置同步服务
│   ├── proxy-manager.ts           # 代理管理器
│   ├── config/
│   │   └── default-fingerprint.json  # 默认指纹配置
│   └── ui/
│       ├── browser.html           # 浏览器UI外壳
│       └── browser.css            # 样式文件
├── dist/                          # 编译输出目录
├── release/                       # 打包输出目录
├── package.json
├── tsconfig.json
└── 设计方案.md                     # 详细设计文档
```

## 快速开始

### 环境要求

- Node.js >= 16.x
- npm 或 yarn

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 构建

```bash
npm run build
```

### 打包应用

```bash
# 打包到目录（不生成安装包）
npm run pack

# 生成完整安装包
npm run dist
```

## 使用说明

### 启动应用

1. 运行 `npm run dev` 或 `npm start`
2. 应用启动后会自动加载默认指纹配置
3. 默认打开 Bing 首页

### 创建新标签页

- 点击地址栏右侧的 "+" 按钮
- 或使用快捷键 `Ctrl+T`（如已实现）

### 切换标签页

- 点击标签栏中的标签进行切换
- 每个标签页的浏览数据完全隔离

### 配置代理

编辑代理配置（具体配置方式待实现）

## 架构设计

```
┌─────────────────────────────────────────────────────────┐
│                     Main Process                        │
│  ┌──────────────────────────────────────────────────┐  │
│  │         Fingerprint Sync Service                 │  │
│  │    (定时拉取远程配置，本地持久化)                  │  │
│  └──────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │         Proxy Manager                            │  │
│  │    (根据 Profile 设置代理)                        │  │
│  └──────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │         BrowserWindow (隔离 Session)              │  │
│  │    ┌────────────────────────────────────────┐    │  │
│  │    │  WebContentsView (Tab 1)               │    │  │
│  │    │    - partition: persist:tab_uuid1      │    │  │
│  │    │    - Preload Script (指纹注入)          │    │  │
│  │    └────────────────────────────────────────┘    │  │
│  │    ┌────────────────────────────────────────┐    │  │
│  │    │  WebContentsView (Tab 2)               │    │  │
│  │    │    - partition: persist:tab_uuid2      │    │  │
│  │    │    - Preload Script (指纹注入)          │    │  │
│  │    └────────────────────────────────────────┘    │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

## 开发路线图

### ✅ 已完成
- [x] Electron 基础窗口启动
- [x] 多标签页支持与存储隔离
- [x] Preload Script 指纹注入框架
- [x] 基础 UI 外壳
- [x] IPC 通信架构

### 🚧 进行中
- [ ] 完整指纹配置项实现
- [ ] Canvas/WebGL 噪声注入
- [ ] 代理管理完善

### 📋 计划中
- [ ] 远程配置同步服务
- [ ] WebRTC IP 泄露防护
- [ ] DoH (DNS over HTTPS) 支持
- [ ] 指纹配置管理 UI
- [ ] 多语言支持
- [ ] 性能优化与测试

## 浏览器指纹测试

推荐使用以下网站测试指纹伪装效果：

- [BrowserLeaks](https://browserleaks.com/) - 综合指纹测试
- [AmIUnique](https://amiunique.org/) - 指纹唯一性检测
- [Cover Your Tracks](https://coveryourtracks.eff.org/) - EFF 隐私测试

## 安全注意事项

### ⚠️ 重要提示

1. **指纹一致性**：确保 User-Agent 版本号与 Platform 逻辑匹配，避免出现 Windows UA 配 Mac Platform 的情况
2. **回退机制**：同步服务器故障时，必须使用内置安全配置回退，否则应用应拒绝联网
3. **HTTPS 强制**：所有同步请求必须强制 HTTPS，生产环境建议实现 Certificate Pinning
4. **定期更新**：指纹配置需要定期更新以应对新型识别技术

## 开发贡献

欢迎提交 Issue 和 Pull Request！

在提交 PR 前，请确保：
1. 代码通过 TypeScript 编译
2. 遵循现有代码风格
3. 添加必要的注释
4. 测试新功能

## 许可证

本项目采用 MIT 许可证。详见 LICENSE 文件。

## 作者

CloakBrowser Team

## 相关资源

- [Electron 官方文档](https://www.electronjs.org/docs)
- [Chromium 文档](https://www.chromium.org/developers)
- [浏览器指纹识别研究](https://panopticlick.eff.org/)

---

**注意**：本项目仅用于合法的隐私保护目的。请遵守当地法律法规，不得用于任何非法活动。
