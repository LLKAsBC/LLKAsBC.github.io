这里是 **LLKAsBC** 的开发笔记目录，主要记录个人软件工具与独立游戏开发过程中的设计取舍、跨平台踩坑与版本复盘。

---

## 当前主要项目

| 项目 | 类型 | 状态 | 说明 | 入口 |
| --- | --- | --- | --- | --- |
| **AIHub** | 桌面软件 | 持续更新 | 轻量原生本地 AI 总控台（LLM / 生图 / TTS 显存调度） | [GitHub](https://github.com/LLKAsBC/AIHub) · [Releases](https://github.com/LLKAsBC/AIHub/releases) |
| **PowerTower · 战力高塔** | 独立游戏 | 可试玩 | Godot 4 策略数值爬塔解谜小游戏（中/英/日三语，准备商用发行） | [itch.io 在线试玩](https://llkasbc.itch.io/powertower) |
| **JadeSheet** | 跨端软件 | 稳定封版 | 本地微软办公文档（Word / Excel / PPT / Visio）无损修改器与网页 PPT / MCP 工具链（仅做必要维护） | [GitHub](https://github.com/LLKAsBC/JadeSheet) · [Releases](https://github.com/LLKAsBC/JadeSheet/releases) |
| **ButterRunner** | Linux 软件 | 稳定封版 | 零配置视觉小说与同人 RPG 启动器，含防乱码解压、MTool 伴随启动与 Wayland AI 屏幕翻译（仅做必要维护） | [GitHub](https://github.com/LLKAsBC/ButterRunner) · [Releases](https://github.com/LLKAsBC/ButterRunner/releases) |
| **FluxConv** | 跨端软件 | 稳定封版 | 内置 FFmpeg 与 Pdfium 的三端离线全能格式转换工具（仅做必要维护） | [GitHub](https://github.com/LLKAsBC/FluxConv) · [Releases](https://github.com/LLKAsBC/FluxConv/releases) |
| **Lite2FA** | 跨端软件 | 稳定封版 | Linux / Windows / Android 三端完全离线 TOTP 2FA 验证器（仅做必要维护） | [GitHub](https://github.com/LLKAsBC/Lite2FA) · [Releases](https://github.com/LLKAsBC/Lite2FA/releases) |

完整作品卡片与筛选视图请前往 [作品集](/works/)。

---

## 后续开发笔记计划

博客不会追求日更，只记录真正踩过坑或值得沉淀的设计细节。近期优先整理以下两篇：

- **FluxConv 开发笔记**：Tauri 2 + Rust 跨三端（Linux / Windows / Android）打包内置 FFmpeg 与 Pdfium、以及针对 Linux 达芬奇转码预设的实践。
- **Lite2FA 开发笔记**：离线 2FA 的便携优先存储方案、`Ctrl+V` 截图扫码（Wayland / X11 / Windows 兼容）以及 Argon2id + AES-256-GCM 加密导出设计。

> 正在早期开发中的项目暂不放进作品集，待达到可稳定使用或公开试玩阶段后再同步更新。
