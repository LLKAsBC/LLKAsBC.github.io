(() => {
  const root = document.body.dataset.root || "./";
  const year = new Date().getFullYear();

  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(year);
  });

  const escapeHTML = (value = "") => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  const resolvePath = (path = "") => {
    if (!path) return "";
    if (/^(https?:|mailto:)/i.test(path) || path.startsWith("//") || path.startsWith("/")) {
      return path;
    }
    return `${root}${path.replace(/^\.\//, "")}`;
  };

  const formatDate = (value = "") => {
    const match = String(value).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!match) return value || "待定";
    return `${match[1]}.${match[2].padStart(2, "0")}.${match[3].padStart(2, "0")}`;
  };

  const padCount = (n) => String(Number(n) || 0).padStart(2, "0");

  const loadJSON = async (path) => {
    const response = await fetch(`${root}${path}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  };

  const loadText = async (path) => {
    const response = await fetch(`${root}${path}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.text();
  };

  const renderTags = (tags = []) => (Array.isArray(tags) ? tags : [])
    .map((tag) => `<span class="tag">${escapeHTML(tag)}</span>`)
    .join("");

  const postUrl = (post) => {
    if (post.url) return resolvePath(post.url);
    if (post.slug) return `${root}blog/post.html?slug=${encodeURIComponent(post.slug)}`;
    return `${root}blog/`;
  };

  const bindImageFallbacks = (container) => {
    container.querySelectorAll("img[data-fallback-label]").forEach((img) => {
      img.addEventListener("error", () => {
        const box = document.createElement("div");
        box.className = "cover-placeholder";
        box.innerHTML = `<span>${escapeHTML(img.dataset.fallbackLabel || "COVER")}</span>`;
        img.replaceWith(box);
      }, { once: true });
    });
  };

  // Homepage Bento Data
  const initHome = async () => {
    const homeWorks = document.getElementById("home-works");
    const homePosts = document.getElementById("home-posts");
    if (!homeWorks && !homePosts) return;

    const statWorks = document.getElementById("stat-works");
    const statPosts = document.getElementById("stat-posts");

    try {
      const [worksData, postsData] = await Promise.all([
        loadJSON("content/works/works.json"),
        loadJSON("content/posts/index.json"),
      ]);

      const works = Array.isArray(worksData.works) ? worksData.works : [];
      const posts = [...(Array.isArray(postsData.posts) ? postsData.posts : [])]
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

      if (statWorks) statWorks.textContent = padCount(works.length);
      if (statPosts) statPosts.textContent = padCount(posts.length);

      if (homeWorks) {
        if (!works.length) {
          homeWorks.innerHTML = `
            <div class="empty-panel">
              <p class="empty-panel-title">作品区已就绪</p>
              <p class="empty-panel-desc">在 <code>content/works/works.json</code> 添加项目后，这里会自动展示精选作品卡片。</p>
            </div>
          `;
        } else {
          homeWorks.innerHTML = `<div class="home-work-list">${works.slice(0, 2).map((item) => `
            <a class="home-work-item" href="${escapeHTML(item.url ? resolvePath(item.url) : `${root}works/`)}" ${item.url && /^https?:/i.test(item.url) ? 'target="_blank" rel="noopener noreferrer"' : ""}>
              <div>
                <span class="status-pill" data-status="${escapeHTML(item.status || "开发中")}">${escapeHTML(item.status || "开发中")}</span>
                <h3>${escapeHTML(item.name || "未命名作品")}</h3>
                <p>${escapeHTML(item.summary || "")}</p>
              </div>
              <div class="tag-row">${renderTags((item.tags || []).slice(0, 3))}</div>
            </a>
          `).join("")}</div>`;
        }
      }

      if (homePosts) {
        if (!posts.length) {
          homePosts.innerHTML = `
            <div class="empty-panel">
              <p class="empty-panel-title">暂无日志</p>
              <p class="empty-panel-desc">将 Markdown 文件放入 <code>content/posts/</code> 并在 <code>index.json</code> 登记即可发布。</p>
            </div>
          `;
        } else {
          homePosts.innerHTML = `<div class="home-post-list">${posts.slice(0, 4).map((post) => `
            <a class="home-post-item" href="${escapeHTML(postUrl(post))}">
              <strong>${escapeHTML(post.title || "未命名文章")}</strong>
              <time datetime="${escapeHTML(post.date || "")}">${formatDate(post.date)}</time>
            </a>
          `).join("")}</div>`;
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Works Page
  const initWorks = async () => {
    const grid = document.getElementById("works-grid");
    const filterBar = document.getElementById("works-filters");
    if (!grid) return;

    try {
      const data = await loadJSON("content/works/works.json");
      const works = Array.isArray(data.works) ? data.works : [];
      let activeStatus = "全部";

      const render = () => {
        const filtered = activeStatus === "全部"
          ? works
          : works.filter((item) => (item.status || "开发中") === activeStatus);

        if (!filtered.length) {
          grid.innerHTML = `
            <div class="empty-panel" style="grid-column: 1 / -1;">
              <p class="empty-panel-title">${works.length ? "当前筛选下暂无作品" : "作品集筹备中"}</p>
              <p class="empty-panel-desc">后续在 <code>content/works/works.json</code> 添加游戏或项目条目，此处将以暗黑卡片网格展示封面、状态与入口链接。</p>
            </div>
          `;
          return;
        }

        grid.innerHTML = filtered.map((item, idx) => {
          const cover = item.cover
            ? `<img src="${escapeHTML(resolvePath(item.cover))}" alt="${escapeHTML(item.name || "作品封面")}" loading="lazy" decoding="async" data-fallback-label="${escapeHTML(item.code || "COVER")}">`
            : `<div class="cover-placeholder"><span>${escapeHTML(item.code || `WORK / ${padCount(idx + 1)}`)}</span></div>`;
          const playHref = item.url ? resolvePath(item.url) : "";
          const repoHref = item.repo ? resolvePath(item.repo) : "";
          const privacyHref = item.privacy ? resolvePath(item.privacy) : "";

          return `
            <article class="work-card">
              <div class="work-cover">${cover}</div>
              <div class="work-body">
                <div>
                  <div class="work-top">
                    <span class="work-code">${escapeHTML(item.code || `WORK / ${padCount(idx + 1)}`)}</span>
                    <span class="status-pill" data-status="${escapeHTML(item.status || "开发中")}">${escapeHTML(item.status || "开发中")}</span>
                  </div>
                  <h2>${escapeHTML(item.name || "未命名作品")}</h2>
                  <p class="work-summary">${escapeHTML(item.summary || "")}</p>
                </div>
                <div class="work-foot">
                  <div class="tag-row">${renderTags(item.tags)}</div>
                  <div class="work-actions">
                    ${playHref ? `<a class="button button-primary button-sm" href="${escapeHTML(playHref)}" target="_blank" rel="noopener noreferrer">查看 / 试玩</a>` : ""}
                    ${repoHref ? `<a class="button button-sm" href="${escapeHTML(repoHref)}" target="_blank" rel="noopener noreferrer">源码</a>` : ""}
                    ${privacyHref ? `<a class="button button-sm" href="${escapeHTML(privacyHref)}">隐私政策</a>` : ""}
                  </div>
                </div>
              </div>
            </article>
          `;
        }).join("");

        bindImageFallbacks(grid);
      };

      if (filterBar && works.length) {
        const statuses = ["全部", ...new Set(works.map((item) => item.status || "开发中"))];
        filterBar.innerHTML = statuses.map((status) => (
          `<button class="filter-chip" type="button" data-status="${escapeHTML(status)}" aria-pressed="${status === activeStatus}">${escapeHTML(status)}</button>`
        )).join("");
        filterBar.addEventListener("click", (event) => {
          const btn = event.target.closest("button[data-status]");
          if (!btn) return;
          activeStatus = btn.dataset.status;
          filterBar.querySelectorAll("button").forEach((node) => {
            node.setAttribute("aria-pressed", String(node.dataset.status === activeStatus));
          });
          render();
        });
      }

      render();
    } catch (error) {
      console.error(error);
      grid.innerHTML = `<div class="empty-panel" style="grid-column: 1 / -1;"><p class="empty-panel-title">作品数据读取失败</p><p class="empty-panel-desc">请通过本地服务或线上环境打开，并检查 <code>content/works/works.json</code>。</p></div>`;
    }
  };

  // Blog List Page
  const initBlogList = async () => {
    const list = document.getElementById("blog-list");
    const filterBar = document.getElementById("blog-filters");
    if (!list) return;

    try {
      const data = await loadJSON("content/posts/index.json");
      const posts = [...(Array.isArray(data.posts) ? data.posts : [])]
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      let activeTag = "全部";

      const render = () => {
        const filtered = activeTag === "全部"
          ? posts
          : posts.filter((post) => Array.isArray(post.tags) && post.tags.includes(activeTag));

        if (!filtered.length) {
          list.innerHTML = `
            <div class="empty-panel">
              <p class="empty-panel-title">${posts.length ? "当前标签下暂无文章" : "博客已就绪（支持 Markdown）"}</p>
              <p class="empty-panel-desc">新增文章只需将 <code>your-post.md</code> 放入 <code>content/posts/</code> 并在 <code>content/posts/index.json</code> 添加索引项。</p>
            </div>
          `;
          return;
        }

        list.innerHTML = filtered.map((post) => `
          <a class="post-row" href="${escapeHTML(postUrl(post))}">
            <time class="post-date" datetime="${escapeHTML(post.date || "")}">${formatDate(post.date)}</time>
            <span>
              <span class="post-title">${escapeHTML(post.title || "未命名文章")}</span>
              ${post.summary ? `<span class="post-summary">${escapeHTML(post.summary)}</span>` : ""}
            </span>
            <span class="tag-row">${renderTags(post.tags)}</span>
          </a>
        `).join("");
      };

      if (filterBar && posts.length) {
        const tags = ["全部", ...new Set(posts.flatMap((post) => Array.isArray(post.tags) ? post.tags : []))];
        filterBar.innerHTML = tags.map((tag) => (
          `<button class="filter-chip" type="button" data-tag="${escapeHTML(tag)}" aria-pressed="${tag === activeTag}">${escapeHTML(tag)}</button>`
        )).join("");
        filterBar.addEventListener("click", (event) => {
          const btn = event.target.closest("button[data-tag]");
          if (!btn) return;
          activeTag = btn.dataset.tag;
          filterBar.querySelectorAll("button").forEach((node) => {
            node.setAttribute("aria-pressed", String(node.dataset.tag === activeTag));
          });
          render();
        });
      }

      render();
    } catch (error) {
      console.error(error);
      list.innerHTML = `<div class="empty-panel"><p class="empty-panel-title">文章索引读取失败</p><p class="empty-panel-desc">请检查 <code>content/posts/index.json</code>。</p></div>`;
    }
  };

  // Markdown Post Reader Page
  const initPostReader = async () => {
    const container = document.getElementById("post-content");
    if (!container) return;

    const titleNode = document.getElementById("post-title");
    const metaNode = document.getElementById("post-meta");
    const params = new URLSearchParams(window.location.search);
    const slug = (params.get("slug") || "").trim();

    if (!slug || !/^[a-zA-Z0-9_-]+$/.test(slug)) {
      if (titleNode) titleNode.textContent = "未指定文章";
      container.innerHTML = `<div class="empty-panel"><p class="empty-panel-title">找不到对应的文章</p><p class="empty-panel-desc">请从博客列表重新进入。</p></div>`;
      return;
    }

    try {
      const [indexData, mdText] = await Promise.all([
        loadJSON("content/posts/index.json").catch(() => ({ posts: [] })),
        loadText(`content/posts/${slug}.md`),
      ]);
      const meta = (indexData.posts || []).find((item) => item.slug === slug) || {};

      const heading = meta.title || slug;
      if (titleNode) titleNode.textContent = heading;
      document.title = `${heading} · LLKAsBC`;

      if (metaNode) {
        const parts = [];
        if (meta.date) parts.push(`<time datetime="${escapeHTML(meta.date)}">${formatDate(meta.date)}</time>`);
        if (Array.isArray(meta.tags) && meta.tags.length) {
          parts.push(`<span class="tag-row">${renderTags(meta.tags)}</span>`);
        }
        metaNode.innerHTML = parts.join("");
      }

      container.innerHTML = typeof window.renderMarkdown === "function"
        ? window.renderMarkdown(mdText)
        : `<pre>${escapeHTML(mdText)}</pre>`;
    } catch (error) {
      console.error(error);
      if (titleNode) titleNode.textContent = "文章读取失败";
      container.innerHTML = `<div class="empty-panel"><p class="empty-panel-title">无法加载 ${escapeHTML(slug)}.md</p><p class="empty-panel-desc">请确认文件存在于 <code>content/posts/${escapeHTML(slug)}.md</code>。</p></div>`;
    }
  };

  initHome();
  initWorks();
  initBlogList();
  initPostReader();
})();
