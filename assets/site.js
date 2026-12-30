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
    if (!match) return value || "";
    return `${match[1]}.${match[2].padStart(2, "0")}.${match[3].padStart(2, "0")}`;
  };

  const formatShortDate = (value = "") => {
    const match = String(value).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!match) return value || "";
    return `${match[2].padStart(2, "0")}.${match[3].padStart(2, "0")}`;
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

  const statusPriority = (item) => {
    if (item.active === false) return 0;
    if (item.status === "稳定封版") return 1;
    return 2;
  };

  const sortWorks = (works = []) => [...works].sort((a, b) => {
    const rankDiff = statusPriority(b) - statusPriority(a);
    if (rankDiff !== 0) return rankDiff;
    return String(b.updated || "").localeCompare(String(a.updated || ""));
  });

  const sortPosts = (posts = []) => [...posts].sort((a, b) => {
    const aPin = a.pinned === true ? 1 : 0;
    const bPin = b.pinned === true ? 1 : 0;
    if (bPin !== aPin) return bPin - aPin;
    return String(b.date || "").localeCompare(String(a.date || ""));
  });

  const postUrl = (post) => {
    if (post.url) return resolvePath(post.url);
    if (post.slug) return `${root}blog/post.html?slug=${encodeURIComponent(post.slug)}`;
    return `${root}blog/`;
  };

  const bindImageFallbacks = (container) => {
    container.querySelectorAll("img[data-fallback-label]").forEach((img) => {
      img.addEventListener("error", () => {
        const cover = img.closest(".work-cover");
        if (cover) cover.remove();
      }, { once: true });
    });
  };

  // Homepage Bento Data (2x2 Featured Works + Pinned/Recent Posts)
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

      const allWorks = sortWorks(Array.isArray(worksData.works) ? worksData.works : []);
      const activeWorks = allWorks.filter((item) => item.active !== false);
      const featured = allWorks.filter((item) => item.featured === true).slice(0, 4);
      const showcaseWorks = featured.length ? featured : activeWorks.slice(0, 4);

      const posts = sortPosts(Array.isArray(postsData.posts) ? postsData.posts : []);

      if (statWorks) statWorks.textContent = padCount(activeWorks.length || allWorks.length);
      if (statPosts) statPosts.textContent = padCount(posts.length);

      if (homeWorks) {
        if (!showcaseWorks.length) {
          homeWorks.innerHTML = `
            <div class="empty-panel">
              <p class="empty-panel-title">作品区已就绪</p>
              <p class="empty-panel-desc">在 <code>content/works/works.json</code> 添加项目后，这里会自动展示精选作品卡片。</p>
            </div>
          `;
        } else {
          homeWorks.innerHTML = `<div class="home-work-list">${showcaseWorks.map((item) => {
            const href = item.url
              ? resolvePath(item.url)
              : item.repo
                ? resolvePath(item.repo)
                : `${root}works/`;
            const isExternal = /^https?:/i.test(href);
            return `
              <a class="home-work-item" href="${escapeHTML(href)}" ${isExternal ? 'target="_blank" rel="noopener noreferrer"' : ""}>
                <div>
                  <div class="home-work-item-top">
                    <span class="status-pill" data-status="${escapeHTML(item.status || "维护中")}">${escapeHTML(item.status || "维护中")}</span>
                    ${item.updated ? `<span class="home-work-date">${escapeHTML(formatShortDate(item.updated))}</span>` : ""}
                  </div>
                  <h3>${escapeHTML(item.name || "未命名作品")}</h3>
                  <p>${escapeHTML(item.summary || "")}</p>
                </div>
                <div class="tag-row">${renderTags((item.tags || []).slice(0, 2))}</div>
              </a>
            `;
          }).join("")}</div>`;
        }
      }

      if (homePosts) {
        if (!posts.length) {
          homePosts.innerHTML = `
            <div class="empty-panel">
              <p class="empty-panel-title">暂无笔记</p>
              <p class="empty-panel-desc">将 Markdown 文件放入 <code>content/posts/</code> 并在 <code>index.json</code> 登记即可发布。</p>
            </div>
          `;
        } else {
          homePosts.innerHTML = `<div class="home-post-list">${posts.slice(0, 5).map((post) => `
            <a class="home-post-item" href="${escapeHTML(postUrl(post))}">
              <strong>${post.pinned ? '<span class="pin-badge">置顶</span>' : ""}${escapeHTML(post.title || "未命名文章")}</strong>
              <time datetime="${escapeHTML(post.date || "")}">${formatShortDate(post.date)}</time>
            </a>
          `).join("")}</div>`;
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Compute Bento span classes dynamically so rows always balance cleanly
  const computeBentoSpan = (item, activeIdx, activeTotal) => {
    if (item.active === false) return "work-span-12 work-card-compact";
    if (activeTotal === 1) return "work-span-12 work-card-primary";
    if (activeTotal === 2) return activeIdx === 0 ? "work-span-7 work-card-primary" : "work-span-5";
    if (activeTotal === 3) return activeIdx === 0 ? "work-span-12 work-card-primary" : "work-span-6";
    if (activeTotal % 2 === 1 && activeIdx >= activeTotal - 3) {
      return "work-span-4";
    }
    const pos = activeIdx % 4;
    if (pos === 0) return activeIdx === 0 ? "work-span-7 work-card-primary" : "work-span-7";
    if (pos === 1) return "work-span-5";
    if (pos === 2) return "work-span-5";
    return "work-span-7";
  };

  // Works Page (Bento Grid, Active First + Recent Update Desc, Category Filter)
  const initWorks = async () => {
    const grid = document.getElementById("works-grid");
    const filterBar = document.getElementById("works-filters");
    if (!grid) return;

    try {
      const data = await loadJSON("content/works/works.json");
      const works = sortWorks(Array.isArray(data.works) ? data.works : []);
      let activeCategory = "全部";

      const render = () => {
        const filtered = activeCategory === "全部"
          ? works
          : works.filter((item) => (item.category || "软件") === activeCategory);

        if (!filtered.length) {
          grid.innerHTML = `
            <div class="empty-panel work-span-12">
              <p class="empty-panel-title">${works.length ? "当前分类下暂无作品" : "作品集筹备中"}</p>
              <p class="empty-panel-desc">可在 <code>content/works/works.json</code> 添加公开作品条目。</p>
            </div>
          `;
          return;
        }

        const activeTotal = filtered.filter((item) => item.active !== false).length;
        let activeCursor = 0;

        grid.innerHTML = filtered.map((item, idx) => {
          const isCompact = item.active === false;
          const spanClass = computeBentoSpan(item, isCompact ? -1 : activeCursor, activeTotal);
          if (!isCompact) activeCursor += 1;

          const coverMarkup = item.cover
            ? `<div class="work-cover"><img src="${escapeHTML(resolvePath(item.cover))}" alt="${escapeHTML(item.name || "作品封面")}" loading="lazy" decoding="async" data-fallback-label="${escapeHTML(item.code || "COVER")}"></div>`
            : "";

          const highlights = Array.isArray(item.highlights) && item.highlights.length && !isCompact
            ? `<ul class="work-highlights">${item.highlights.map((h) => `<li>${escapeHTML(h)}</li>`).join("")}</ul>`
            : "";

          const playHref = item.url ? resolvePath(item.url) : "";
          const repoHref = item.repo ? resolvePath(item.repo) : "";
          const privacyHref = item.privacy ? resolvePath(item.privacy) : "";

          return `
            <article class="work-card ${spanClass}">
              ${coverMarkup}
              <div class="work-body">
                <div>
                  <div class="work-top">
                    <span class="work-code">${escapeHTML(item.code || `WORK / ${padCount(idx + 1)}`)}</span>
                    <div class="work-meta-right">
                      ${item.updated ? `<span class="work-updated">更新 ${escapeHTML(formatDate(item.updated))}</span>` : ""}
                      <span class="status-pill" data-status="${escapeHTML(item.status || "维护中")}">${escapeHTML(item.status || "维护中")}</span>
                    </div>
                  </div>
                  <h2>${escapeHTML(item.name || "未命名作品")}</h2>
                  <p class="work-summary">${escapeHTML(item.summary || "")}</p>
                  ${highlights}
                </div>
                <div class="work-foot">
                  ${!isCompact ? `<div class="tag-row">${renderTags(item.tags)}</div>` : ""}
                  <div class="work-actions">
                    ${playHref ? `<a class="button button-primary button-sm" href="${escapeHTML(playHref)}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.urlLabel || "查看 / 下载")}</a>` : ""}
                    ${repoHref ? `<a class="button button-sm" href="${escapeHTML(repoHref)}" target="_blank" rel="noopener noreferrer">GitHub 源码</a>` : ""}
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
        const categories = ["全部", ...new Set(works.map((item) => item.category || "软件"))];
        filterBar.innerHTML = categories.map((cat) => (
          `<button class="filter-chip" type="button" data-category="${escapeHTML(cat)}" aria-pressed="${cat === activeCategory}">${escapeHTML(cat)}</button>`
        )).join("");
        filterBar.addEventListener("click", (event) => {
          const btn = event.target.closest("button[data-category]");
          if (!btn) return;
          activeCategory = btn.dataset.category;
          filterBar.querySelectorAll("button").forEach((node) => {
            node.setAttribute("aria-pressed", String(node.dataset.category === activeCategory));
          });
          render();
        });
      }

      render();
    } catch (error) {
      console.error(error);
      grid.innerHTML = `<div class="empty-panel work-span-12"><p class="empty-panel-title">作品数据读取失败</p><p class="empty-panel-desc">请通过本地服务或线上环境打开，并检查 <code>content/works/works.json</code>。</p></div>`;
    }
  };

  // Blog List Page (Pinned First + Date Desc)
  const initBlogList = async () => {
    const list = document.getElementById("blog-list");
    const filterBar = document.getElementById("blog-filters");
    if (!list) return;

    try {
      const data = await loadJSON("content/posts/index.json");
      const posts = sortPosts(Array.isArray(data.posts) ? data.posts : []);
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
              <span class="post-title">${post.pinned ? '<span class="pin-badge">置顶</span>' : ""}${escapeHTML(post.title || "未命名文章")}</span>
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
        if (meta.pinned) parts.push('<span class="pin-badge" style="margin-right:0;">置顶</span>');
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
