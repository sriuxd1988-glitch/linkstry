const fs = require('fs');
const path = require('path');

const prompts = JSON.parse(fs.readFileSync(path.join(__dirname, 'final_prompts.json'), 'utf8'));

// Category colors map
const categoryColors = {
  'PDF Tools': { bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: 'rgba(239, 68, 68, 0.3)' },
  'Network & IP': { bg: 'rgba(59, 130, 246, 0.15)', text: '#60a5fa', border: 'rgba(59, 130, 246, 0.3)' },
  'Security': { bg: 'rgba(16, 185, 129, 0.15)', text: '#34d399', border: 'rgba(16, 185, 129, 0.3)' },
  'Image Tools': { bg: 'rgba(236, 72, 153, 0.15)', text: '#f472b6', border: 'rgba(236, 72, 153, 0.3)' },
  'JSON & Data': { bg: 'rgba(245, 158, 11, 0.15)', text: '#fbbf24', border: 'rgba(245, 158, 11, 0.3)' },
  'Developer Tools': { bg: 'rgba(139, 92, 246, 0.15)', text: '#a78bfa', border: 'rgba(139, 92, 246, 0.3)' },
  'Converters': { bg: 'rgba(14, 165, 233, 0.15)', text: '#38bdf8', border: 'rgba(14, 165, 233, 0.3)' },
  'Web & SEO': { bg: 'rgba(168, 85, 247, 0.15)', text: '#c084fc', border: 'rgba(168, 85, 247, 0.3)' },
  'Text Utilities': { bg: 'rgba(249, 115, 22, 0.15)', text: '#fb923c', border: 'rgba(249, 115, 22, 0.3)' },
  'Text & Encoding': { bg: 'rgba(99, 102, 241, 0.15)', text: '#818cf8', border: 'rgba(99, 102, 241, 0.3)' },
  'Miscellaneous': { bg: 'rgba(234, 179, 8, 0.15)', text: '#facc15', border: 'rgba(234, 179, 8, 0.3)' },
  'Calculators': { bg: 'rgba(20, 184, 166, 0.15)', text: '#2dd4bf', border: 'rgba(20, 184, 166, 0.3)' }
};

// Count per category
const catCounts = {};
prompts.forEach(p => catCounts[p.category] = (catCounts[p.category] || 0) + 1);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AllTools - 449 Blog AI Image Prompts</title>
  <style>
    :root {
      --bg: #090d16;
      --card-bg: #111827;
      --card-border: #1f293d;
      --card-hover: #172033;
      --text: #f3f4f6;
      --text-muted: #9ca3af;
      --text-dim: #6b7280;
      --accent: #3b82f6;
      --accent-glow: rgba(59, 130, 246, 0.25);
      --input-bg: #151e30;
      --input-border: #24324d;
      --code-bg: #0b111e;
      --code-border: #1e293b;
      --copy-btn-bg: #1e293b;
      --copy-btn-hover: #2d3e58;
      --radius: 12px;
      --radius-sm: 8px;
    }

    [data-theme="light"] {
      --bg: #f8fafc;
      --card-bg: #ffffff;
      --card-border: #e2e8f0;
      --card-hover: #f1f5f9;
      --text: #0f172a;
      --text-muted: #475569;
      --text-dim: #94a3b8;
      --accent: #2563eb;
      --accent-glow: rgba(37, 99, 235, 0.15);
      --input-bg: #ffffff;
      --input-border: #cbd5e1;
      --code-bg: #f8fafc;
      --code-border: #e2e8f0;
      --copy-btn-bg: #e2e8f0;
      --copy-btn-hover: #cbd5e1;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 0;
      transition: background-color 0.2s, color 0.2s;
    }

    .container {
      max-width: 1440px;
      margin: 0 auto;
      padding: 32px 24px 80px 24px;
    }

    /* Header */
    header {
      margin-bottom: 28px;
    }

    .badge-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 4px 12px;
      border-radius: 9999px;
      background: rgba(59, 130, 246, 0.15);
      color: #60a5fa;
      border: 1px solid rgba(59, 130, 246, 0.3);
      margin-bottom: 12px;
    }

    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
    }

    h1 {
      font-size: 32px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
      background: linear-gradient(135deg, #ffffff 30%, #93c5fd 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    [data-theme="light"] h1 {
      background: linear-gradient(135deg, #0f172a 30%, #2563eb 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .subtitle {
      font-size: 15px;
      color: var(--text-muted);
      max-width: 820px;
      line-height: 1.6;
    }

    .header-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 16px;
      border-radius: var(--radius-sm);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: var(--text);
      transition: all 0.15s ease;
      text-decoration: none;
      white-space: nowrap;
    }

    .btn:hover {
      background: var(--card-hover);
      border-color: var(--accent);
      transform: translateY(-1px);
    }

    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }

    .btn-primary:hover {
      background: #2563eb;
      border-color: #2563eb;
    }

    /* Stats bar */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 14px;
      margin-top: 24px;
    }

    .stat-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: var(--radius);
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
    }

    .stat-val {
      font-size: 24px;
      font-weight: 800;
      color: var(--text);
    }

    .stat-lbl {
      font-size: 12px;
      color: var(--text-dim);
      text-transform: uppercase;
      font-weight: 600;
      letter-spacing: 0.04em;
      margin-top: 2px;
    }

    /* Sticky Toolbar */
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 40;
      background: rgba(9, 13, 22, 0.88);
      backdrop-filter: blur(14px);
      padding: 16px 0;
      margin-bottom: 24px;
      border-bottom: 1px solid var(--card-border);
      transition: background 0.2s;
    }

    [data-theme="light"] .toolbar {
      background: rgba(248, 250, 252, 0.92);
    }

    .toolbar-row {
      display: flex;
      gap: 14px;
      align-items: center;
      flex-wrap: wrap;
    }

    .search-box {
      flex: 1;
      min-width: 260px;
      position: relative;
    }

    .search-input {
      width: 100%;
      padding: 10px 14px 10px 38px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: var(--text);
      font-size: 14px;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }

    .search-input:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--accent-glow);
    }

    .search-icon {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-dim);
      width: 16px;
      height: 16px;
      pointer-events: none;
    }

    .view-toggle {
      display: flex;
      border: 1px solid var(--input-border);
      border-radius: var(--radius-sm);
      overflow: hidden;
      background: var(--input-bg);
    }

    .view-btn {
      padding: 8px 14px;
      background: transparent;
      border: none;
      color: var(--text-muted);
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 6px;
      transition: background 0.15s, color 0.15s;
    }

    .view-btn.active {
      background: var(--accent);
      color: #ffffff;
    }

    /* Category pills */
    .category-pills {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding: 10px 0 2px 0;
      scrollbar-width: thin;
    }

    .cat-pill {
      border: 1px solid var(--card-border);
      background: var(--card-bg);
      color: var(--text-muted);
      padding: 6px 14px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      transition: all 0.15s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .cat-pill:hover {
      border-color: var(--accent);
      color: var(--text);
    }

    .cat-pill.active {
      background: var(--accent);
      color: #ffffff;
      border-color: var(--accent);
    }

    .cat-count {
      font-size: 11px;
      opacity: 0.8;
      background: rgba(0,0,0,0.2);
      padding: 2px 6px;
      border-radius: 9999px;
    }

    /* Cards Grid View */
    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(430px, 1fr));
      gap: 20px;
    }

    @media (max-width: 520px) {
      .cards-grid {
        grid-template-columns: 1fr;
      }
    }

    .card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: var(--radius);
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      position: relative;
    }

    .card:hover {
      border-color: #3b82f6;
      box-shadow: 0 8px 24px -8px rgba(0, 0, 0, 0.4);
      transform: translateY(-2px);
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }

    .card-meta {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }

    .index-badge {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-dim);
      font-family: monospace;
    }

    .category-tag {
      font-size: 11px;
      font-weight: 700;
      padding: 3px 10px;
      border-radius: 6px;
      letter-spacing: 0.02em;
      border-width: 1px;
      border-style: solid;
    }

    .tool-slug {
      font-size: 11px;
      color: var(--text-dim);
      font-family: monospace;
      background: var(--code-bg);
      padding: 2px 6px;
      border-radius: 4px;
      border: 1px solid var(--code-border);
    }

    .card-title {
      font-size: 18px;
      font-weight: 700;
      color: var(--text);
      line-height: 1.35;
    }

    .card-desc {
      font-size: 13px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    .art-specs {
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: var(--code-bg);
      border: 1px solid var(--code-border);
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      font-size: 12px;
    }

    .spec-row {
      display: flex;
      gap: 8px;
    }

    .spec-label {
      color: var(--text-dim);
      font-weight: 600;
      min-width: 75px;
    }

    .spec-val {
      color: var(--text-muted);
      font-weight: 500;
    }

    /* Prompt Box */
    .prompt-box {
      background: var(--code-bg);
      border: 1px solid var(--code-border);
      border-radius: var(--radius-sm);
      padding: 12px;
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .prompt-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #60a5fa;
    }

    .prompt-text {
      font-size: 12.5px;
      line-height: 1.6;
      color: var(--text);
      word-break: break-word;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      max-height: 140px;
      overflow-y: auto;
      padding-right: 4px;
    }

    .prompt-actions {
      display: flex;
      gap: 8px;
      margin-top: 4px;
      flex-wrap: wrap;
    }

    .copy-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      font-size: 11.5px;
      font-weight: 600;
      border-radius: 6px;
      border: 1px solid var(--copy-btn-bg);
      background: var(--copy-btn-bg);
      color: var(--text);
      cursor: pointer;
      transition: all 0.12s ease;
    }

    .copy-btn:hover {
      background: var(--copy-btn-hover);
      border-color: var(--accent);
      color: #ffffff;
    }

    .copy-btn.copied {
      background: #059669 !important;
      border-color: #059669 !important;
      color: #ffffff !important;
    }

    /* Table View */
    .table-container {
      display: none;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: var(--radius);
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 13px;
    }

    th {
      background: var(--code-bg);
      color: var(--text-dim);
      font-weight: 700;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 12px 16px;
      border-bottom: 1px solid var(--card-border);
      position: sticky;
      top: 0;
    }

    td {
      padding: 14px 16px;
      border-bottom: 1px solid var(--card-border);
      vertical-align: top;
    }

    tr:hover td {
      background: var(--card-hover);
    }

    .tbl-prompt {
      max-width: 520px;
      font-family: monospace;
      font-size: 11.5px;
      line-height: 1.5;
      color: var(--text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }

    /* Toast Notification */
    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 100;
      background: #10b981;
      color: #ffffff;
      padding: 12px 20px;
      border-radius: var(--radius-sm);
      font-size: 13px;
      font-weight: 600;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      gap: 8px;
      opacity: 0;
      transform: translateY(12px);
      transition: opacity 0.2s, transform 0.2s;
      pointer-events: none;
    }

    .toast.show {
      opacity: 1;
      transform: translateY(0);
    }

    /* Empty state */
    .empty-state {
      display: none;
      text-align: center;
      padding: 64px 20px;
      color: var(--text-muted);
    }

    .empty-icon {
      font-size: 40px;
      margin-bottom: 12px;
      opacity: 0.6;
    }
  </style>
</head>
<body>

  <div class="container">
    <!-- Header -->
    <header>
      <div class="header-top">
        <div>
          <span class="badge-pill">✨ 449 Articles Ready • AI Ready</span>
          <h1>AllTools Blog Image Prompts</h1>
          <p class="subtitle">
            Tailor-made, high-retention image generation prompts for all 449 tool articles in the AllTools blog.
            Specially engineered for Midjourney v6, DALL-E 3, Stable Diffusion XL, and FLUX with 16:9 banner dimensions and consistent 3D isometric tech aesthetics.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" onclick="copyAllVisiblePrompts()">
            📋 Copy All Visible
          </button>
          <button class="btn" onclick="exportJSON()">
            📥 Export JSON
          </button>
          <button class="btn" onclick="exportCSV()">
            📊 Export CSV
          </button>
          <button class="btn" onclick="toggleTheme()" id="themeBtn">
            🌗 Toggle Theme
          </button>
        </div>
      </div>

      <!-- Stats Bar -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-val" id="visibleCount">449</div>
          <div class="stat-lbl">Prompts Available</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">12</div>
          <div class="stat-lbl">Tool Categories</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">16:9</div>
          <div class="stat-lbl">Aspect Ratio (Hero Header)</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">100%</div>
          <div class="stat-lbl">Tool Coverage</div>
        </div>
      </div>
    </header>

    <!-- Sticky Toolbar -->
    <div class="toolbar">
      <div class="toolbar-row">
        <div class="search-box">
          <svg class="search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
          </svg>
          <input type="text" id="searchInput" class="search-input" placeholder="Search by title, tool slug, prompt keywords, or category (Press '/' to focus)..." oninput="handleSearch()">
        </div>

        <div class="view-toggle">
          <button class="view-btn active" id="btnCards" onclick="setView('cards')">
            🗂️ Cards View
          </button>
          <button class="view-btn" id="btnTable" onclick="setView('table')">
            📋 Table View
          </button>
        </div>
      </div>

      <!-- Category Filter Pills -->
      <div class="category-pills" id="categoryPills">
        <button class="cat-pill active" onclick="setCategory('All', this)">
          All Tools <span class="cat-count">449</span>
        </button>
        ${Object.entries(catCounts).map(([cat, count]) => `
          <button class="cat-pill" onclick="setCategory('${cat.replace(/'/g, "\\'")}', this)">
            ${cat} <span class="cat-count">${count}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <!-- Empty State -->
    <div class="empty-state" id="emptyState">
      <div class="empty-icon">🔍</div>
      <h3>No matching articles found</h3>
      <p>Try searching for a different keyword or resetting the category filter.</p>
    </div>

    <!-- Cards Grid Container -->
    <div class="cards-grid" id="cardsContainer">
      <!-- Populated dynamically via JS -->
    </div>

    <!-- Table View Container -->
    <div class="table-container" id="tableContainer">
      <table>
        <thead>
          <tr>
            <th style="width: 50px;">#</th>
            <th style="width: 220px;">Article & Tool</th>
            <th style="width: 130px;">Category</th>
            <th style="width: 170px;">Art Direction</th>
            <th>AI Image Prompt</th>
            <th style="width: 110px;">Actions</th>
          </tr>
        </thead>
        <tbody id="tableBody">
          <!-- Populated dynamically via JS -->
        </tbody>
      </table>
    </div>
  </div>

  <!-- Toast Notification -->
  <div class="toast" id="toast">
    <span id="toastIcon">✓</span>
    <span id="toastMsg">Copied prompt to clipboard!</span>
  </div>

  <script>
    // Embedded 449 prompts data
    const PROMPTS_DATA = ${JSON.stringify(prompts)};
    const CATEGORY_COLORS = ${JSON.stringify(categoryColors)};

    let currentCategory = 'All';
    let searchQuery = '';
    let currentView = 'cards';

    function init() {
      render();

      // Keyboard shortcut: press "/" to focus search
      document.addEventListener('keydown', (e) => {
        if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
          e.preventDefault();
          document.getElementById('searchInput').focus();
        }
      });
    }

    function getFilteredPrompts() {
      const q = searchQuery.toLowerCase().trim();
      return PROMPTS_DATA.filter(item => {
        const matchesCategory = currentCategory === 'All' || item.category === currentCategory;
        if (!matchesCategory) return false;
        if (!q) return true;

        return (
          item.title.toLowerCase().includes(q) ||
          item.toolSlug.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.fullPrompt.toLowerCase().includes(q)
        );
      });
    }

    function render() {
      const filtered = getFilteredPrompts();
      document.getElementById('visibleCount').textContent = filtered.length;

      const emptyState = document.getElementById('emptyState');
      const cardsContainer = document.getElementById('cardsContainer');
      const tableContainer = document.getElementById('tableContainer');

      if (filtered.length === 0) {
        emptyState.style.display = 'block';
        cardsContainer.style.display = 'none';
        tableContainer.style.display = 'none';
        return;
      }

      emptyState.style.display = 'none';

      if (currentView === 'cards') {
        cardsContainer.style.display = 'grid';
        tableContainer.style.display = 'none';
        renderCards(filtered);
      } else {
        cardsContainer.style.display = 'none';
        tableContainer.style.display = 'block';
        renderTable(filtered);
      }
    }

    function renderCards(items) {
      const container = document.getElementById('cardsContainer');
      container.innerHTML = items.map(item => {
        const color = CATEGORY_COLORS[item.category] || { bg: 'rgba(255,255,255,0.1)', text: '#fff', border: 'rgba(255,255,255,0.2)' };
        return \`
          <div class="card" id="card-\${item.index}">
            <div class="card-header">
              <div class="card-meta">
                <span class="index-badge">#\${item.index}</span>
                <span class="category-tag" style="background: \${color.bg}; color: \${color.text}; border-color: \${color.border};">
                  \${escapeHTML(item.category)}
                </span>
                <span class="tool-slug">/\${escapeHTML(item.toolSlug)}</span>
              </div>
            </div>

            <div>
              <h2 class="card-title">\${escapeHTML(item.title)}</h2>
              <p class="card-desc">\${escapeHTML(item.description)}</p>
            </div>

            <div class="art-specs">
              <div class="spec-row">
                <span class="spec-label">Style:</span>
                <span class="spec-val">\${escapeHTML(item.artStyle)}</span>
              </div>
              <div class="spec-row">
                <span class="spec-label">Palette:</span>
                <span class="spec-val">\${escapeHTML(item.palette)}</span>
              </div>
            </div>

            <div class="prompt-box">
              <div class="prompt-label">
                <span>AI Image Prompt (16:9 Banner)</span>
              </div>
              <div class="prompt-text">\${escapeHTML(item.fullPrompt)}</div>
              <div class="prompt-actions">
                <button class="copy-btn" onclick="copyText('\${escapeJS(item.fullPrompt)}', this, 'Copied prompt!')">
                  📋 Copy Prompt
                </button>
                <button class="copy-btn" onclick="copyText('\${escapeJS(item.midjourneyCmd)}', this, 'Copied Midjourney command!')">
                  ⚡ Copy Midjourney
                </button>
                <button class="copy-btn" onclick="copyText('\${escapeJS(item.negativePrompt)}', this, 'Copied negative prompt!')">
                  🚫 Negative
                </button>
              </div>
            </div>
          </div>
        \`;
      }).join('');
    }

    function renderTable(items) {
      const tbody = document.getElementById('tableBody');
      tbody.innerHTML = items.map(item => {
        const color = CATEGORY_COLORS[item.category] || { bg: 'rgba(255,255,255,0.1)', text: '#fff', border: 'rgba(255,255,255,0.2)' };
        return \`
          <tr>
            <td style="font-family: monospace; font-weight: 700; color: var(--text-dim);">#\${item.index}</td>
            <td>
              <div style="font-weight: 700; color: var(--text); margin-bottom: 2px;">\${escapeHTML(item.title)}</div>
              <div style="font-size: 11px; font-family: monospace; color: var(--text-dim);">/\${escapeHTML(item.toolSlug)}</div>
            </td>
            <td>
              <span class="category-tag" style="background: \${color.bg}; color: \${color.text}; border-color: \${color.border};">
                \${escapeHTML(item.category)}
              </span>
            </td>
            <td>
              <div style="font-size: 11px; font-weight: 600; color: var(--text);">\${escapeHTML(item.artStyle)}</div>
              <div style="font-size: 11px; color: var(--text-dim);">\${escapeHTML(item.palette)}</div>
            </td>
            <td>
              <div class="tbl-prompt">\${escapeHTML(item.fullPrompt)}</div>
            </td>
            <td>
              <button class="copy-btn" onclick="copyText('\${escapeJS(item.fullPrompt)}', this, 'Copied!')">
                📋 Copy
              </button>
            </td>
          </tr>
        \`;
      }).join('');
    }

    function setCategory(cat, element) {
      currentCategory = cat;
      document.querySelectorAll('.cat-pill').forEach(btn => btn.classList.remove('active'));
      if (element) element.classList.add('active');
      render();
    }

    function handleSearch() {
      searchQuery = document.getElementById('searchInput').value;
      render();
    }

    function setView(view) {
      currentView = view;
      document.getElementById('btnCards').classList.toggle('active', view === 'cards');
      document.getElementById('btnTable').classList.toggle('active', view === 'table');
      render();
    }

    function toggleTheme() {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      document.documentElement.setAttribute('data-theme', isLight ? 'dark' : 'light');
    }

    function copyText(text, btnElement, successMsg = 'Copied to clipboard!') {
      navigator.clipboard.writeText(text).then(() => {
        showToast(successMsg);
        if (btnElement) {
          const originalText = btnElement.innerHTML;
          btnElement.innerHTML = '✓ Copied!';
          btnElement.classList.add('copied');
          setTimeout(() => {
            btnElement.innerHTML = originalText;
            btnElement.classList.remove('copied');
          }, 1800);
        }
      }).catch(err => {
        console.error('Copy failed:', err);
      });
    }

    function copyAllVisiblePrompts() {
      const filtered = getFilteredPrompts();
      if (!filtered.length) return;
      const text = filtered.map(p => \`[\${p.index}] \${p.title} (\${p.category})\\nPrompt: \${p.fullPrompt}\\nMidjourney: \${p.midjourneyCmd}\\n\`).join('\\n---\\n\\n');
      navigator.clipboard.writeText(text).then(() => {
        showToast(\`Copied all \${filtered.length} prompts to clipboard!\`);
      });
    }

    function exportJSON() {
      const filtered = getFilteredPrompts();
      const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AllTools_449_ImagePrompts.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported JSON file!');
    }

    function exportCSV() {
      const filtered = getFilteredPrompts();
      const headers = ['Index', 'Title', 'Category', 'ToolSlug', 'ArtStyle', 'Palette', 'FullPrompt', 'NegativePrompt', 'MidjourneyCommand'];
      const rows = filtered.map(p => [
        p.index,
        \`"\${p.title.replace(/"/g, '""')}"\`,
        \`"\${p.category.replace(/"/g, '""')}"\`,
        \`"\${p.toolSlug.replace(/"/g, '""')}"\`,
        \`"\${p.artStyle.replace(/"/g, '""')}"\`,
        \`"\${p.palette.replace(/"/g, '""')}"\`,
        \`"\${p.fullPrompt.replace(/"/g, '""')}"\`,
        \`"\${p.negativePrompt.replace(/"/g, '""')}"\`,
        \`"\${p.midjourneyCmd.replace(/"/g, '""')}"\`
      ]);
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AllTools_449_ImagePrompts.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported CSV file!');
    }

    function showToast(msg) {
      const toast = document.getElementById('toast');
      const toastMsg = document.getElementById('toastMsg');
      toastMsg.textContent = msg;
      toast.classList.add('show');
      setTimeout(() => {
        toast.classList.remove('show');
      }, 2400);
    }

    function escapeHTML(str) {
      if (!str) return '';
      return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function escapeJS(str) {
      if (!str) return '';
      return str.replace(/\\\\/g, '\\\\\\\\').replace(/'/g, "\\\\'").replace(/"/g, '&quot;');
    }

    // Run on mount
    init();
  </script>
</body>
</html>
`;

// Write to project root: ImagePrompt.html and ImagePrompt (without extension just in case)
const rootHtmlPath = path.join(__dirname, '..', 'ImagePrompt.html');
const rootBarePath = path.join(__dirname, '..', 'ImagePrompt');
const publicHtmlPath = path.join(__dirname, '..', 'public', 'ImagePrompt.html');

fs.writeFileSync(rootHtmlPath, html, 'utf8');
fs.writeFileSync(rootBarePath, html, 'utf8');
fs.writeFileSync(publicHtmlPath, html, 'utf8');

console.log(`Successfully generated ImagePrompt HTML files:`);
console.log(`1. Root HTML: ${rootHtmlPath} (${(fs.statSync(rootHtmlPath).size / 1024).toFixed(1)} KB)`);
console.log(`2. Root Bare: ${rootBarePath}`);
console.log(`3. Public URL: ${publicHtmlPath} -> Accessible at http://localhost:7001/ImagePrompt.html`);
