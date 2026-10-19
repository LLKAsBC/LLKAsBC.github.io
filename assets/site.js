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

  const normalizeDate = (value) => {
    const match = String(value || "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return String(value || "");
    return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  };

  const parseDate = (value) => {
    if (!value) return null;
    const text = String(value);
    let date;
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(text)) {
      date = new Date(`${normalizeDate(text)}T00:00:00+08:00`);
    } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) {
      date = new Date(`${text}:00+08:00`);
    } else {
      date = new Date(text);
    }
    return Number.isNaN(date.getTime()) ? null : date;
  };

  const formatDate = (value) => {
    const date = parseDate(value);
    if (!date) return "待定";
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date).replaceAll("/", ".");
  };

  const formatDateTime = (value) => {
    const date = parseDate(value);
    if (!date) return "待定";
    const datePart = new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Shanghai",
    }).format(date).replaceAll("/", ".");
    const timePart = new Intl.DateTimeFormat("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Shanghai",
    }).format(date);
    return `${datePart} ${timePart}`;
  };

  const formatRemaining = (minutes) => {
    if (minutes === null || minutes === undefined) return "";
    if (minutes <= 0) return "已结束";
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const restMinutes = minutes % 60;
    return [
      days ? `${days}天` : "",
      hours ? `${hours}小时` : "",
      restMinutes ? `${restMinutes}分` : "",
    ].filter(Boolean).join(" ");
  };

  const formatBannerPeriod = (banner) => {
    if (banner.tag === "permanent" && !banner.start && !banner.end) return "长期开放";
    return `${formatDateTime(banner.start)} — ${formatDateTime(banner.end)}`;
  };

  const hasVisitDuration = (game, banner) => {
    if (game.scheduleMode !== "endfield" || !WEAPON_TYPES.has(banner.poolType)) return false;
    const visits = Number(banner.durationVisits);
    return Number.isInteger(visits) && visits > 0;
  };

  const formatBannerPeriodForGame = (game, banner) => {
    if (hasVisitDuration(game, banner)) {
      return `预计持续 ${Number(banner.durationVisits)} 个寻访`;
    }
    return formatBannerPeriod(banner);
  };

  const getEventState = (event) => {
    const now = new Date();
    const start = parseDate(event.start);
    const end = parseDate(event.end);
    if (event.tag === "permanent" && !start && !end) return { label: "长期开放", minutes: null, percent: 0 };
    if (!start && !end) return { label: "待填", minutes: null, percent: 0 };
    if (start && now < start) {
      return { label: "未开放", minutes: Math.ceil((start - now) / 60000), percent: 0 };
    }
    if (end && now >= end) return { label: "已结束", minutes: 0, percent: 100 };
    const total = start && end ? end - start : 0;
    const passed = start ? Math.max(0, now - start) : 0;
    const percent = total > 0 ? Math.min(100, Math.max(0, (passed / total) * 100)) : 0;
    const minutes = end ? Math.max(0, Math.ceil((end - now) / 60000)) : null;
    return { label: "进行中", minutes, percent };
  };

  const loadJSON = async (path) => {
    const response = await fetch(`${root}${path}`, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`${path}: HTTP ${response.status}`);
    }
    return response.json();
  };

  const resolveSitePath = (path = "") => {
    if (!path) return "";
    if (/^(https?:)?\/\//i.test(path) || path.startsWith("mailto:")) return path;
    return `${root}${path.replace(/^\.\//, "")}`;
  };

  const updateStat = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = String(value);
  };

  const renderTags = (tags = []) => tags
    .map((tag) => `<span class="tag">${escapeHTML(tag)}</span>`)
    .join("");

  const KIND_LABELS = {
    character: "角色池",
    weapon: "武器池",
    standard: "常驻池",
    event: "活动池",
    other: "其他卡池",
  };

  const WEAPON_TYPES = new Set(["weapon", "lightcone", "wengine"]);

  const PHASE_LABELS = {
    upper: "上半",
    lower: "下半",
    full: "FULL",
  };

  const normalizeClock = (value) => {
    const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return "";
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return "";
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  };

  const joinDateTime = (date, time = "00:00") => {
    const normalizedDate = normalizeDate(date);
    if (!normalizedDate) return "";
    const normalizedTime = normalizeClock(time) || "00:00";
    return `${normalizedDate}T${normalizedTime}:00+08:00`;
  };

  const addCalendarDays = (value, days) => {
    const date = new Date(`${normalizeDate(value)}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return "";
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };

  const resolveBannerDates = (game, banner) => {
    const auto = game.AUTO === true;
    const rule = auto && banner.tag === "limited" && banner.phase
      ? game.autoRule?.[banner.phase]
      : null;
    if (auto && rule && game.versionStart) {
      const durationDays = Math.max(1, Number(game.autoRule?.durationDays ?? 21));
      const versionDays = Math.max(1, Number(game.versionDays ?? 42));
      const transitionDate = addCalendarDays(game.versionStart, durationDays);
      const versionEndDate = addCalendarDays(game.versionStart, versionDays - 1);
      const startDate = banner.phase === "lower" ? transitionDate : game.versionStart;
      const endDate = banner.phase === "upper" ? transitionDate : versionEndDate;
      return {
        ...banner,
        start: joinDateTime(startDate, rule.startTime),
        end: joinDateTime(endDate, rule.endTime),
        _auto: true,
      };
    }
    return { ...banner, _auto: false };
  };

  const isBannerOpen = (game, banner, byId) => {
    if (banner.visible !== 1) return false;
    if (banner.tag === "permanent") return true;
    if (WEAPON_TYPES.has(banner.poolType)) {
      if (game.scheduleMode === "endfield" && hasVisitDuration(game, banner)) return true;
      const followed = banner.follow ? byId.get(banner.follow) : null;
      if (followed && followed.poolType === "character") {
        return isBannerOpen(game, followed, byId);
      }
      return false;
    }
    return getEventState(banner).label === "进行中";
  };

  const getBanners = (game) => {
    const source = Array.isArray(game.banners)
      ? game.banners
      : Array.isArray(game.events)
        ? game.events
        : [];
    const resolved = source.map((banner) => resolveBannerDates(game, banner));
    const byId = new Map(resolved.filter((banner) => banner.id).map((banner) => [banner.id, banner]));
    return resolved.map((banner) => {
      if (!WEAPON_TYPES.has(banner.poolType) || !banner.follow) return banner;
      if (game.scheduleMode === "endfield" && hasVisitDuration(game, banner)) return banner;
      const followed = byId.get(banner.follow);
      return followed
        ? { ...banner, start: followed.start, end: followed.end, _followed: true }
        : banner;
    });
  };

  const getVisibleBanners = (game) => {
    const banners = getBanners(game);
    const byId = new Map(banners.filter((banner) => banner.id).map((banner) => [banner.id, banner]));
    return banners.filter((banner) => isBannerOpen(game, banner, byId));
  };

  const getBannerLabel = (banner) => {
    if (banner.tag === "permanent") return "长期开放";
    if (banner.tag === "limited") {
      return PHASE_LABELS[banner.phase] ? `限时·${PHASE_LABELS[banner.phase]}` : "限时卡池";
    }
    return banner.label || KIND_LABELS[banner.kind] || "卡池";
  };

  const getBannerImages = (banner) => {
    if (Array.isArray(banner.images) && banner.images.length) {
      return banner.images.filter(Boolean);
    }
    return banner.image ? [banner.image] : [];
  };

  const showBannerText = (banner) => {
    if (banner.tag === "permanent") return banner.showText === true;
    return banner.showText !== false;
  };

  const formatBannerName = (game, banner) => {
    const name = String(banner.name || "").trim();
    if (!name) return "";
    if (game.autoBrackets === true) {
      const unwrapped = name.match(/^[\[【「『](.*)[\]】」』]$/);
      return unwrapped ? `「${unwrapped[1]}」` : `「${name}」`;
    }
    return name;
  };

  const groupBanners = (banners, game) => {
    const groups = new Map();
    banners.forEach((banner) => {
      const state = getEventState(banner);
      const key = banner.tag === "permanent"
        ? "permanent"
        : hasVisitDuration(game, banner)
          ? `weapon-visits-${Number(banner.durationVisits)}`
          : (banner.end || banner.name || "unknown");
      if (!groups.has(key)) groups.set(key, { items: [], state });
      groups.get(key).items.push(banner);
    });
    return [...groups.values()];
  };

  const formatGroupCountdown = (group, game) => {
    if (group.items.every((item) => item.tag === "permanent")) return "长期开放";
    if (group.items.every((item) => hasVisitDuration(game, item))) {
      const visits = new Set(group.items.map((item) => Number(item.durationVisits)));
      if (visits.size === 1) return `预计持续 ${[...visits][0]} 个寻访`;
    }
    if (group.state.label === "进行中") return `剩余 ${formatRemaining(group.state.minutes)}`;
    return group.state.label;
  };

  const getVersionPeriod = (game) => {
    if (game.AUTO === true && game.versionStart) {
      const versionDays = Math.max(1, Number(game.versionDays ?? 42));
      const startTime = game.autoRule?.upper?.startTime || "00:00";
      const endTime = game.autoRule?.full?.endTime || game.autoRule?.lower?.endTime || "23:59";
      const endDate = addCalendarDays(game.versionStart, versionDays - 1);
      return {
        start: joinDateTime(game.versionStart, startTime),
        end: joinDateTime(endDate, endTime),
      };
    }
    return { start: game.versionStart || "", end: game.versionEnd || "" };
  };

  const formatVersionPeriod = (period) => {
    if (!period.start || !period.end) return "待填";
    return `${formatDateTime(period.start)} — ${formatDateTime(period.end)}`;
  };

  const getExpectedImageName = (path = "") => path.split("/").pop() || "";

  const resolveGameAsset = (gameDir, path = "") => {
    if (!path) return "";
    if (/^(https?:|data:|mailto:)/i.test(path) || path.startsWith("//")) return path;
    return `${root}content/games/${gameDir}${path.replace(/^\.\//, "")}`;
  };

  const imageMarkup = ({ src, alt, expected, className, fit = "cover", lazy = true }) => {
    const classes = `${className || ""}${fit === "contain" ? " is-contain" : ""}`.trim();
    if (!src) {
      return `<div class="image-placeholder ${escapeHTML(classes)}"><span>${escapeHTML(expected || alt || "图片待添加")}</span></div>`;
    }
    return `<img class="${escapeHTML(classes)}" src="${escapeHTML(src)}" alt="${escapeHTML(alt || "")}" ${lazy ? 'loading="lazy"' : ""} decoding="async" data-expected="${escapeHTML(expected || getExpectedImageName(src))}" data-placeholder-class="image-placeholder ${escapeHTML(classes)}">`;
  };

  const bindImageFallbacks = (container) => {
    container.querySelectorAll("img[data-expected]").forEach((image) => {
      image.addEventListener("error", () => {
        const fallback = document.createElement("div");
        fallback.className = image.dataset.placeholderClass || "image-placeholder";
        fallback.innerHTML = `<span>${escapeHTML(image.dataset.expected || "图片待添加")}</span>`;
        image.replaceWith(fallback);
      }, { once: true });
    });
  };

  const gameGrid = document.getElementById("game-grid");
  const gameDialog = document.getElementById("game-dialog");
  const gameDialogBody = document.getElementById("game-dialog-body");

  const openGame = (game) => {
    if (!gameDialog || !gameDialogBody) return;
    const banners = getVisibleBanners(game);
    const links = Array.isArray(game.links) ? game.links : [];
    const asset = (path) => resolveGameAsset(game._dir || "", path);
    const versionPeriod = getVersionPeriod(game);

    gameDialogBody.innerHTML = `
      <div class="dialog-body">
        <p class="kicker">GAME FILE / ${escapeHTML(game.shortName || game.id || "")}</p>
        <h2>${escapeHTML(game.name || "未命名游戏")}</h2>
        ${game.summary ? `<p class="lede">${escapeHTML(game.summary)}</p>` : ""}

        <div class="game-version-row dialog-version-row">
          <div class="game-meta-cell">
            <span>当前版本</span>
            <strong>${escapeHTML(game.version || "待填")}</strong>
          </div>
          <div class="game-meta-cell game-duration-cell">
            <span>版本时长</span>
            <strong>${escapeHTML(formatVersionPeriod(versionPeriod))}</strong>
          </div>
        </div>

        <h3>卡池信息</h3>
        ${banners.length ? `<div class="banner-list">${banners.map((item) => {
          const isVisitWeapon = hasVisitDuration(game, item);
          const state = isVisitWeapon ? { label: "预计持续" } : getEventState(item);
          const poolType = item.poolType === "character"
            ? "角色"
            : item.poolType === "lightcone"
              ? "光锥"
              : item.poolType === "weapon"
                ? "武器"
                : item.poolType === "wengine"
                  ? "音擎"
                  : "";
          const images = getBannerImages(item);
          const media = images.length
            ? images.map((imagePath) => imageMarkup({
                src: asset(imagePath),
                alt: item.imageAlt || item.name || "卡池图片",
                expected: getExpectedImageName(imagePath),
                className: "banner-detail-image",
              })).join("")
            : imageMarkup({
                src: "",
                alt: item.imageAlt || item.name || "卡池图片",
                expected: item.name || "图片待添加",
                className: "banner-detail-image",
              });
          return `
            <article class="banner-row">
              <div class="banner-media">${media}</div>
              <div class="banner-copy">
                <p class="banner-kind">${escapeHTML(`${getBannerLabel(item)}${poolType ? ` · ${poolType}` : ""}`)}</p>
                <h4>${escapeHTML(formatBannerName(game, item) || "未命名卡池")}</h4>
                <p class="banner-dates">${formatBannerPeriodForGame(game, item)}</p>
                ${isVisitWeapon ? "" : `<span class="status-pill" data-status="${escapeHTML(state.label)}">${escapeHTML(state.label)}</span>`}
              </div>
            </article>
          `;
        }).join("")}</div>` : `<p class="empty-state">当前没有开放中的卡池。</p>`}

        ${links.length ? `<div class="dialog-links">${links.map((link) => {
          const href = resolveSitePath(link.url || "");
          return href ? `<a class="button" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(link.label || "打开链接")}</a>` : "";
        }).join("")}</div>` : ""}
      </div>
    `;
    bindImageFallbacks(gameDialogBody);

    if (typeof gameDialog.showModal === "function") {
      gameDialog.showModal();
    }
  };

  const loadGameList = async () => {
    const manifest = await loadJSON("content/games/manifest.json");
    return Promise.all((manifest.games || []).map(async (path) => {
      const game = await loadJSON(`content/games/${path}`);
      const slash = path.lastIndexOf("/");
      return { ...game, _dir: slash >= 0 ? path.slice(0, slash + 1) : "" };
    }));
  };

  const bindGameOpeners = (container, games) => {
    container.querySelectorAll("[data-game-index]").forEach((button) => {
      button.addEventListener("click", () => {
        openGame(games[Number(button.dataset.gameIndex)]);
      });
    });
  };

  const renderGames = async () => {
    if (!gameGrid) return;
    try {
      const games = await loadGameList();
      gameGrid.dataset.count = String(games.length);
      updateStat("stat-games", games.length);

      gameGrid.innerHTML = games.map((game, index) => {
        const banners = getVisibleBanners(game);
        const timedBanners = banners.filter((banner) => banner.tag !== "permanent");
        const banner = timedBanners[0] || {};
        const state = timedBanners.length ? getEventState(banner) : { label: "暂无开放", minutes: null, percent: 0 };
        const asset = (path) => resolveGameAsset(game._dir || "", path);
        const coverExpected = getExpectedImageName(game.cardImage);
        const cover = game.cardImage
          ? imageMarkup({
              src: asset(game.cardImage),
              alt: `${game.name || "游戏"}封面`,
              expected: coverExpected || "cover.png",
              className: "game-cover-image",
              fit: game.cardImageFit || "cover",
            })
          : `<div class="image-placeholder game-cover-placeholder"><span>${escapeHTML(game.shortName || "封面")}</span></div>`;
        const currentBannerGroups = groupBanners(timedBanners, game).map((group) => {
          const names = group.items
            .filter((item) => item.tag !== "permanent" || showBannerText(item))
            .map((item) => formatBannerName(game, item))
            .filter(Boolean);
          if (!names) return "";
          const isPermanent = group.items.every((item) => item.tag === "permanent");
          const isWeaponDurationGroup = group.items.every((item) => hasVisitDuration(game, item));
          const percent = isPermanent ? 100 : group.state.percent;
          return `
            <section class="current-banner-group">
              <p class="current-banner-names">${names.map((name) => `<span>${escapeHTML(name)}</span>`).join("")}</p>
              <div class="current-banner-timer">
                ${isWeaponDurationGroup ? "" : `<div class="progress" aria-hidden="true"><span style="width:${percent}%"></span></div>`}
                <span>${escapeHTML(formatGroupCountdown(group, game))}</span>
              </div>
            </section>
          `;
        }).join("");
        const versionPeriod = getVersionPeriod(game);
        return `
          <article class="game-card" style="--accent:${escapeHTML(game.accent || "#b95d32")}">
            <button type="button" data-game-index="${index}" aria-label="查看 ${escapeHTML(game.name || "游戏")} 的详细信息"></button>
            <div>
              <div class="game-card-head">
                <div class="game-card-heading">
                  <div class="game-card-top">
                    <span class="game-code">${escapeHTML(game.shortName || `GAME ${String(index + 1).padStart(2, "0")}`)}</span>
                    <span class="status-pill" data-status="${escapeHTML(state.label)}">${escapeHTML(state.label)}</span>
                  </div>
                  <h3>${escapeHTML(game.name || "未命名游戏")}</h3>
                </div>
                <div class="game-cover">${cover}</div>
              </div>

              <div class="game-version-row">
                <div class="game-meta-cell">
                  <span>当前版本</span>
                  <strong>${escapeHTML(game.version || "待填")}</strong>
                </div>
                <div class="game-meta-cell game-duration-cell">
                  <span>版本时长</span>
                  <strong>${escapeHTML(formatVersionPeriod(versionPeriod))}</strong>
                </div>
              </div>

              <div class="current-banners">
                <p class="banner-label">当前卡池</p>
                ${currentBannerGroups
                  ? `<div class="current-banner-list">${currentBannerGroups}</div>`
                  : `<p class="empty-state">当前没有开放中的卡池。</p>`}
              </div>
            </div>
            <div class="game-card-foot">
              <span>${timedBanners.length ? `${timedBanners.length} 个卡池开放中` : "暂无开放中的卡池"}</span>
              <span>查看详情 →</span>
            </div>
          </article>
        `;
      }).join("");
      bindImageFallbacks(gameGrid);

      bindGameOpeners(gameGrid, games);
    } catch (error) {
      console.error(error);
      gameGrid.innerHTML = `<p class="empty-state">游戏资料读取失败。请通过本地服务器打开页面，或检查 content/games/manifest.json。</p>`;
    }
  };

  const renderQuickGames = async () => {
    const quickGrid = document.getElementById("quick-game-grid");
    if (!quickGrid) return;
    try {
      const games = await loadGameList();

      quickGrid.innerHTML = games.map((game, index) => {
        const asset = (path) => resolveGameAsset(game._dir || "", path);
        const cover = game.cardImage
          ? imageMarkup({
              src: asset(game.cardImage),
              alt: `${game.name || "游戏"}封面`,
              expected: getExpectedImageName(game.cardImage) || "cover.png",
              className: "quick-game-icon",
              fit: game.cardImageFit || "cover",
            })
          : `<div class="image-placeholder quick-game-icon"><span>${escapeHTML(game.shortName || "封面")}</span></div>`;
        return `
          <button class="quick-game-button" type="button" data-game-index="${index}" aria-label="打开 ${escapeHTML(game.name || "游戏")} 的卡池详情">
            <span class="quick-game-icon-frame">${cover}</span>
            <span class="quick-game-label">${escapeHTML(game.name || "未命名游戏")}</span>
            <span class="quick-game-version">${escapeHTML(game.version || "版本待填")}</span>
          </button>
        `;
      }).join("");
      bindImageFallbacks(quickGrid);
      bindGameOpeners(quickGrid, games);
    } catch (error) {
      console.error(error);
      quickGrid.innerHTML = `<p class="empty-state">游戏图标读取失败。请通过本地服务器打开页面，或检查 content/games/manifest.json。</p>`;
    }
  };

  const renderPosts = async () => {
    const blogList = document.getElementById("blog-list");
    if (!blogList) return;
    try {
      const data = await loadJSON("content/blog/posts.json");
      const posts = [...(data.posts || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      updateStat("stat-posts", posts.length);
      blogList.innerHTML = posts.length ? posts.map((post) => `
        <a class="post-row" href="${escapeHTML(resolveSitePath(post.url || ""))}">
          <time class="post-date" datetime="${escapeHTML(post.date || "")}">${formatDate(post.date)}</time>
          <span class="post-title">
            ${escapeHTML(post.title || "未命名文章")}
            <span class="post-summary">${escapeHTML(post.summary || "")}</span>
          </span>
          <span class="tag-row">${renderTags(post.tags)}</span>
        </a>
      `).join("") : `<p class="empty-state">还没有文章。</p>`;
    } catch (error) {
      console.error(error);
      blogList.innerHTML = `<p class="empty-state">文章列表读取失败。请检查 content/blog/posts.json。</p>`;
    }
  };

  const renderProjects = async () => {
    const projectGrid = document.getElementById("project-grid");
    if (!projectGrid) return;
    try {
      const data = await loadJSON("content/projects/projects.json");
      const projects = data.projects || [];
      updateStat("stat-projects", projects.length);
      projectGrid.innerHTML = projects.map((project) => {
        const url = resolveSitePath(project.url || "");
        const repo = resolveSitePath(project.repo || "");
        const status = project.status || "制作中";
        return `
          <article class="project-card">
            <div>
              <p class="section-index">${escapeHTML(project.code || "PROJECT")}</p>
              <h3>${escapeHTML(project.name || "未命名项目")}</h3>
              <p>${escapeHTML(project.description || "")}</p>
            </div>
            <div>
              <div class="tag-row">${renderTags(project.tags)}</div>
              <div class="project-meta">
                <span class="status-pill" data-status="${escapeHTML(status)}">${escapeHTML(status)}</span>
                <div class="project-actions">
                  ${url ? `<a class="button" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">打开项目</a>` : `<button class="button" type="button" disabled>即将上线</button>`}
                  ${repo ? `<a class="button" href="${escapeHTML(repo)}" target="_blank" rel="noopener noreferrer">源码</a>` : ""}
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");
    } catch (error) {
      console.error(error);
      projectGrid.innerHTML = `<p class="empty-state">项目列表读取失败。请检查 content/projects/projects.json。</p>`;
    }
  };

  if (gameDialog) {
    gameDialog.addEventListener("click", (event) => {
      if (event.target === gameDialog) gameDialog.close();
    });
  }

  renderGames();
  renderQuickGames();
  renderPosts();
  renderProjects();
})();
