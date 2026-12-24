# LLKAsBC.github.io

LLKAsBC 的个人站点（作品集 + Markdown 博客 + 应用隐私政策），纯静态 HTML / CSS / 原生 JavaScript 构建，托管于 GitHub Pages。

## 在线地址

https://llkasbc.github.io/

## 目录结构

```text
.
├── index.html                  # 首页（暗黑独立工作室 + Bento 网格）
├── 404.html                    # 404 页面
├── assets/
│   ├── style.css               # 全局暗黑设计系统与排版样式
│   ├── markdown.js             # 零依赖原生 Markdown 渲染器
│   └── site.js                 # 作品与博客数据加载逻辑
├── works/
│   └── index.html              # 作品集页
├── blog/
│   ├── index.html              # 博客文章列表页
│   └── post.html               # Markdown 文章阅读页（?slug=xxx）
├── privacy/
│   ├── index.html              # 隐私政策索引页
│   └── powertower.html         # PowerTower 隐私政策页
├── content/
│   ├── works/works.json        # 作品数据配置
│   └── posts/index.json        # 博客索引（Markdown 正文放同目录 .md）
└── deploy/                     # systemd 定时发布配置
```

## 内容维护方式

- **新增作品**：在 `content/works/works.json` 的 `works` 数组中添加条目（参考同文件 `_example`）。
- **新增博客**：在 `content/posts/` 下新建 `<slug>.md`，并在 `content/posts/index.json` 的 `posts` 数组登记。
- **新增隐私政策**：在 `privacy/` 下新建 `<game>.html` 并在 `privacy/index.html` 中添加链接。
