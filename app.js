const CONFIG = {
  qiitaUser: "shirok",
  qiitaPerPage: 12,
  youtubeChannelId: "UCAh-qiN4BV84ov1ZLfaPCgQ",
};

const RAG_ENDPOINT = "https://ma27s6tvglwhdaarmn6wp3zu6i.apigateway.us-chicago-1.oci.customer-oci.com/rag/search";
const ASK_ENDPOINT = "https://ma27s6tvglwhdaarmn6wp3zu6i.apigateway.us-chicago-1.oci.customer-oci.com/rag/ask";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const state = {
  items: [],
  activeCategory: "all",
  query: "",
};

function formatDateJST(iso) {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(d);
  } catch {
    return iso;
  }
}

async function fetchQiitaItems() {
  const url = `https://qiita.com/api/v2/users/${encodeURIComponent(CONFIG.qiitaUser)}/items?page=1&per_page=${CONFIG.qiitaPerPage}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Qiita fetch failed: ${res.status}`);
  return await res.json();
}

function classifyCategory(item) {
  const title = (item.title || "").toLowerCase();
  const tags = (item.tags || []).map((t) => (t.name || "").toLowerCase());
  const hay = [title, ...tags].join(" ");

  if (/(oci|exadata|exa(cs)?|adb|autonomous|oracle cloud|oci )/.test(hay)) return "oci";
  if (/(oracle database|database|sql|pl\/sql|odb|autonomous database)/.test(hay)) return "db";
  if (/(iperf|netperf|rtt|latency|throughput|tcp|udp|network|帯域|遅延)/.test(hay)) return "net";
  if (/(wsl|windows|podman|wsl1|wsl2)/.test(hay)) return "wsl";
  if (/(rag|vector|embedding|ai|llm|lakehouse)/.test(hay)) return "ai";
  if (/(bash|script|tool|benchmark|python|automation|ci|cd)/.test(hay)) return "tools";

  return "all";
}

function renderQiita(items) {
  const grid = $("#posts-grid");
  if (!grid) return;

  grid.innerHTML = "";

  items.forEach((it) => {
    const el = document.createElement("article");
    el.className = "post";

    const tags = (it.tags || [])
      .slice(0, 6)
      .map((t) => `<span class="tag">${escapeHtml(t.name)}</span>`)
      .join("");

    el.innerHTML = `
      <a href="${it.url}" target="_blank" rel="noopener">
        <h3>${escapeHtml(it.title || "(no title)")}</h3>
        <div class="meta">
          <span>📅 ${formatDateJST(it.created_at)}</span>
          <span>👍 ${Number(it.likes_count ?? 0)}</span>
          <span>💬 ${Number(it.comments_count ?? 0)}</span>
        </div>
        <div class="tags">${tags}</div>
      </a>
    `;
    grid.appendChild(el);
  });

  const latest = state.items[0] || items[0];
  const updatedEl = $("#qiita-updated");
  if (updatedEl) {
    if (latest?.created_at) {
      updatedEl.textContent = formatDateJST(latest.created_at);
    } else {
      updatedEl.textContent = "—";
    }
  }
}

function applyFilters() {
  const q = state.query;
  const cat = state.activeCategory;

  const filtered = state.items.filter((it) => {
    const inCategory = cat === "all" ? true : it.__cat === cat;
    if (!inCategory) return false;
    if (!q) return true;
    return it.__searchText.includes(q);
  });

  const emptyEl = $("#posts-empty");
  if (emptyEl) emptyEl.classList.toggle("hidden", filtered.length !== 0);

  renderQiita(filtered);
}

function updateQuickStats(items) {
  const postCount = items.length;
  const likes = items.reduce((sum, it) => sum + Number(it.likes_count ?? 0), 0);
  const tagSet = new Set(
    items.flatMap((it) => (it.tags || []).map((t) => (t.name || "").toLowerCase()))
  );

  const postsEl = $("#stat-posts");
  const likesEl = $("#stat-likes");
  const tagsEl = $("#stat-tags");

  if (postsEl) postsEl.textContent = String(postCount);
  if (likesEl) likesEl.textContent = String(likes);
  if (tagsEl) tagsEl.textContent = String(tagSet.size);
}

function initFilters() {
  const filterInput = $("#post-filter");
  if (filterInput) {
    filterInput.addEventListener("input", (e) => {
      state.query = (e.target.value || "").trim().toLowerCase();
      applyFilters();
    });
  }

  $$(".cat").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".cat").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.activeCategory = btn.dataset.cat || "all";
      applyFilters();
    });
  });
}

function uploadsPlaylistIdFromChannelId(channelId) {
  if (!channelId || !channelId.startsWith("UC")) return null;
  return "UU" + channelId.slice(2);
}

function setYouTubeEmbed() {
  const frame = $("#yt-frame");
  if (!frame) return;

  if (location.protocol === "file:") {
    frame.srcdoc = `
      <style>body{margin:0;display:grid;place-items:center;background:#000;color:#fff;font-family:system-ui}</style>
      <div style="padding:20px;text-align:center;max-width:520px">
        <div style="font-weight:800;margin-bottom:10px">YouTube埋め込みは file:// 直開きだとブロックされることがあります（Error 153）</div>
        <div style="opacity:.85;font-size:13px;line-height:1.7">
          対処：このフォルダで <code>python3 -m http.server 8000</code> を実行して<br/>
          <code>http://localhost:8000</code> から開いてください。<br/>
          もしくはGitHub Pages等にデプロイすると確実です。
        </div>
      </div>
    `;
    return;
  }

  const uploads = uploadsPlaylistIdFromChannelId((CONFIG.youtubeChannelId || "").trim());
  if (!uploads) return;

  const originParam = location.origin.startsWith("http")
    ? `&origin=${encodeURIComponent(location.origin)}`
    : "";

  frame.src = `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(uploads)}${originParam}`;
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function sourceLink(url, text, className) {
  const link = element("a", className, text);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

const articleURL = /^https:\/\/qiita\.com\/shirok\/items\/[a-f0-9]{20}$/;
const videoURL = /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/;

function clipLink(part, ref = "") {
  const seconds = part.startSec;
  if (part.kind !== "youtube" || !Number.isInteger(seconds) || seconds < 0 || seconds > 86400) return;
  const url = "https://www.youtube.com/watch?v=" + part.videoId;
  if (!videoURL.test(url) || !part.videos?.some(v => v.url === url)) return;
  const time = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return sourceLink(url + "&t=" + seconds + "s", ref + "▶ " + time + " から再生", "source-video");
}

function renderSources(container, matches, isAnswer) {
  const groups = new Map();
  matches.forEach((hit, index) => {
    if (!articleURL.test(hit.url) && !videoURL.test(hit.url)) return;
    if (!groups.has(hit.url)) groups.set(hit.url, []);
    groups.get(hit.url).push({ hit, number: "[" + (index + 1) + "]" });
  });
  for (const [url, group] of groups) {
    const { hit } = group[0];
    const card = element("article", "post source");
    const title = sourceLink(url, "", "source-title");
    const refs = isAnswer ? group.map(r => r.number).join(" ") + "  " : "";
    title.append(element("span", "source-label", refs + (articleURL.test(url) ? "Qiita 記事 ↗" : "YouTube ↗")));
    title.append(element("h3", "", hit.title));
    card.append(title);
    if (!isAnswer && hit.snippet) {
      const excerpt = String(hit.snippet || "").replace(/\s+/g, " ").trim();
      const prefix = hit.kind === "youtube" ? (hit.trackType === "asr" ? "自動字幕より　" : "動画の文字起こしより　") : hit.kind === "video_info" ? "動画タイトル・概要欄より　" : "";
      card.append(element("div", "muted small excerpt", prefix + excerpt.slice(0, 140) + (excerpt.length > 140 ? "…" : "")));
    }
    for (const {hit: part, number} of group) {
      const jump = clipLink(part, isAnswer ? number + " " : "");
      if (jump) card.append(jump);
    }
    for (const video of hit.videos || []) {
      if (videoURL.test(video.url)) {
        card.append(sourceLink(video.url, "▶ 関連動画　" + video.title, "source-video"));
      }
    }
    if (isAnswer) {
      const details = element("details", "source-details");
      details.append(element("summary", "", "回答の根拠を表示"));
      for (const { hit: part, number } of group) {
        const label = part.kind === "youtube" ? (part.trackType === "asr" ? " 自動字幕　" : part.trackType === "manual" ? " 動画字幕　" : " 文字起こし　") : part.kind === "video_info" ? " 動画タイトル・概要欄　" : " 記事本文　";
        details.append(element("p", "muted small", number + label + part.snippet));
      }
      card.append(details);
    }
    container.append(card);
  }
  return groups.size;
}

// Replace the whole catalog, including withdrawals. Keystrokes stay on this page.
let titleIndex = [];
let nextCatalogCheck = 0;
let refreshPending = false;
const suggestionUpdates = [];
async function refreshCatalog() {
  if (refreshPending || Date.now() < nextCatalogCheck) return;
  refreshPending = true;
  titleIndex = [];
  suggestionUpdates.forEach(refresh => refresh());
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch(RAG_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ catalog: "public" }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Catalog unavailable");
    const { scope, items } = await response.json();
    if (scope !== "public" || !Array.isArray(items)) throw new Error("Invalid catalog");
    const seen = new Set();
    let videos = 0;
    for (const item of items) {
      if (!articleURL.test(item?.url) || seen.has(item.url) || typeof item.title !== "string" ||
          !Array.isArray(item.videos) || item.videos.some(v => !videoURL.test(v?.url) || typeof v.title !== "string")) {
        throw new Error("Invalid catalog entry");
      }
      seen.add(item.url);
      videos += item.videos.length;
    }
    titleIndex = items;
    $("#libraryCount").textContent = "Qiita 全" + items.length + "記事 · 関連動画 " + videos + "本";
    nextCatalogCheck = Date.now() + 60000;
  } catch {
    // Never restore withdrawn titles from a static snapshot.
    $("#libraryCount").textContent = "Qiita 記事検索";
    nextCatalogCheck = Date.now() + 30000;
  } finally {
    clearTimeout(timer);
    refreshPending = false;
    suggestionUpdates.forEach(refresh => refresh());
  }
}

function matchTitles(items, text) {
  const normalize = value => value.normalize("NFKC").toLowerCase();
  const key = normalize(text).trim();
  if (key.length < 2) return [];
  const terms = [...new Set(key.match(/[a-z0-9][a-z0-9_+.-]{2,}|[ァ-ヺー]{3,}|[一-龥]{2,}/g) || [])].slice(0, 20);
  return items.map(item => {
    const title = normalize(item.title);
    const names = [title, ...item.videos.map(v => normalize(v.title))];
    const score = title.trim() === key ? 1100 : title.includes(key) ? 1000 : names.some(s => s.includes(key)) ? 900 :
      terms.reduce((total, term) => total + (names.some(s => s.includes(term)) ? Math.min(term.length, 12) : 0), 0);
    return { item, score };
  }).filter(row => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2).map(row => row.item);
}

function initSuggestions(mode, input) {
  const box = $("#" + mode + "Suggestions");
  let typing = false;
  input.addEventListener("focus", refreshCatalog);
  function showMatches() {
    box.replaceChildren();
    if (!typing || input.readOnly || !titleIndex.length) return;
    const rows = matchTitles(titleIndex, input.value);
    if (!rows.length) return;
    const cards = element("div", "grid sources");
    renderSources(cards, rows, false);
    box.append(element("span", "muted small", "タイトルからの候補"), cards);
  }
  const suggest = event => {
    delete box.dataset.done;
    const text = input.value.trim();
    box.replaceChildren();
    $("#" + mode + "Status").textContent = "";
    $(mode === "ask" ? "#askAnswer" : "#ragResults").replaceChildren();
    typing = !event.isComposing && text.length >= 2;
    refreshCatalog();
    showMatches();
  };
  suggestionUpdates.push(showMatches);
  input.addEventListener("input", suggest);
  input.addEventListener("compositionend", suggest);
  box.addEventListener("focusout", event => {
    if (box.dataset.done && !box.contains(event.relatedTarget)) box.replaceChildren();
  });
  return () => {
    typing = false;
    if (box.contains(document.activeElement)) box.dataset.done = "true";
    else box.replaceChildren();
  };
}

async function queryLibrary(mode, clearSuggestions = () => {}) {
  const isAnswer = mode === "ask";
  const input = $("#" + mode + "Query");
  const button = $("#" + mode + "Btn");
  const status = $("#" + mode + "Status");
  const out = isAnswer ? $("#askAnswer") : $("#ragResults");
  if (button.disabled) return;
  const text = input.value.trim();
  out.replaceChildren();
  if (!text) {
    status.textContent = isAnswer ? "質問を入力してください。" : "検索語を入力してください。";
    input.focus();
    return;
  }
  button.disabled = true;
  input.readOnly = true;
  status.textContent = isAnswer ? "記事を調べて回答を作成しています…" : "記事を検索しています…";
  const waiting = setTimeout(() => {
    status.textContent = isAnswer ? "AIが回答を作成しています。もう少しお待ちください…" : "記事の本文を検索しています。もう少しお待ちください…";
  }, 12000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const response = await fetch(isAnswer ? ASK_ENDPOINT : RAG_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(isAnswer ? { question: text, top: 5 } : { q: text, top: 8 }),
      signal: controller.signal
    });
    if (response.status === 409) {
      clearSuggestions();
      status.textContent = "記事が更新されました。もう一度お試しください。";
      nextCatalogCheck = 0;
      refreshCatalog();
      return;
    }
    if (!response.ok) throw new Error("Request failed");
    const data = await response.json();
    if (isAnswer) {
      if (!data.answer || !Array.isArray(data.matches)) throw new Error("Invalid answer");
      out.append(element("strong", "", "AI回答"), element("p", "answer-text", data.answer));
      if (data.matches.length) {
        const hasVideos = data.matches.some(hit => hit.videos?.length);
        out.append(element("strong", "", hasVideos ? "参考記事と関連動画" : "参考記事"));
        const sources = element("div", "grid sources");
        renderSources(sources, data.matches, true);
        out.append(sources);
      }
      clearSuggestions();
      status.textContent = "";
    } else {
      // Prefer a direct title match for short product names, keeping relevance order within each group.
      if (text.length <= 30) {
        const key = text.normalize("NFKC").toLowerCase();
        const titleMatch = item => item.title.normalize("NFKC").toLowerCase().includes(key);
        data.results.sort((a, b) => Number(titleMatch(b)) - Number(titleMatch(a)));
      }
      const count = renderSources(out, data.results, false);
      clearSuggestions();
      status.textContent = count ? "関連記事 " + count + " 件" : "該当する記事が見つかりませんでした。別の言葉でお試しください。";
    }
  } catch {
    out.replaceChildren();
    status.textContent = isAnswer
      ? "AIの回答を取得できませんでした。時間をおいて再度お試しいただくか、記事検索をご利用ください。"
      : "検索結果を取得できませんでした。時間をおいてもう一度お試しください。";
  } finally {
    clearTimeout(waiting);
    clearTimeout(timer);
    button.disabled = false;
    input.readOnly = false;
  }
}

(async function main() {
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  setYouTubeEmbed();
  initFilters();

  for (const mode of ["rag", "ask"]) {
    const input = $("#" + mode + "Query");
    const clearSuggestions = initSuggestions(mode, input);
    const submit = () => queryLibrary(mode, clearSuggestions);
    $("#" + mode + "Btn").addEventListener("click", submit);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) submit();
    });
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) refreshCatalog();
    }, { rootMargin: "180px" });
    observer.observe($("#library"));
  } else {
    refreshCatalog();
  }

  try {
    const items = await fetchQiitaItems();

    state.items = items.map((it) => {
      const title = (it.title || "").toLowerCase();
      const tags = (it.tags || []).map((t) => (t.name || "").toLowerCase());
      return {
        ...it,
        __cat: classifyCategory(it),
        __searchText: `${title} ${tags.join(" ")}`
      };
    });

    updateQuickStats(state.items);
    applyFilters();
  } catch (e) {
    console.error(e);
    const updatedEl = $("#qiita-updated");
    const gridEl = $("#posts-grid");
    if (updatedEl) updatedEl.textContent = "取得失敗";
    if (gridEl) {
      gridEl.innerHTML = `<div class="card muted">Qiita記事の取得に失敗しました。時間をおいて再読み込みしてください。</div>`;
    }
  }
})();