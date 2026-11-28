const fs = require('fs');
const path = require('path');

const prompts = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept_prompts.json'), 'utf8'));

// Count per category
const catCounts = {};
prompts.forEach(p => catCounts[p.category] = (catCounts[p.category] || 0) + 1);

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

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AllTools - 449 Surreal Concept Image Prompts (Brand Purple)</title>
  <style>
    :root {
      --bg: #09090f;
      --card-bg: #12111d;
      --card-border: #222038;
      --card-hover: #191829;
      --text: #f3f4f6;
      --text-muted: #a1a1aa;
      --text-dim: #71717a;
      --brand-purple: #7c3aed;
      --brand-purple-light: #a78bfa;
      --brand-purple-glow: rgba(124, 58, 237, 0.28);
      --input-bg: #161524;
      --input-border: #2c2948;
      --code-bg: #0c0b14;
      --code-border: #23213b;
      --copy-btn-bg: #23203c;
      --copy-btn-hover: #35305c;
      --radius: 14px;
      --radius-sm: 8px;
    }

    [data-theme="light"] {
      --bg: #f8f7fc;
      --card-bg: #ffffff;
      --card-border: #e4e1f0;
      --card-hover: #f3f1fb;
      --text: #18181b;
      --text-muted: #52525b;
      --text-dim: #a1a1aa;
      --brand-purple: #7c3aed;
      --brand-purple-light: #6d28d9;
      --brand-purple-glow: rgba(124, 58, 237, 0.15);
      --input-bg: #ffffff;
      --input-border: #d4d0e6;
      --code-bg: #f5f4fb;
      --code-border: #e4e1f0;
      --copy-btn-bg: #ede9fe;
      --copy-btn-hover: #ddd6fe;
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
      transition: background-color 0.2s, color 0.2s;
    }

    .container {
      max-width: 1440px;
      margin: 0 auto;
      padding: 32px 24px 80px 24px;
    }

    /* Version switch banner */
    .version-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      background: linear-gradient(90deg, rgba(124, 58, 237, 0.16) 0%, rgba(139, 92, 246, 0.08) 100%);
      border: 1px solid var(--brand-purple);
      border-radius: var(--radius);
      padding: 12px 20px;
      margin-bottom: 24px;
      flex-wrap: wrap;
    }

    .version-info {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 13.5px;
      font-weight: 500;
    }

    .version-tag {
      background: var(--brand-purple);
      color: #ffffff;
      font-weight: 700;
      font-size: 11px;
      padding: 3px 8px;
      border-radius: 4px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .version-link {
      color: var(--brand-purple-light);
      text-decoration: none;
      font-weight: 600;
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border: 1px solid rgba(124, 58, 237, 0.4);
      border-radius: var(--radius-sm);
      background: rgba(124, 58, 237, 0.1);
      transition: all 0.15s ease;
    }

    .version-link:hover {
      background: var(--brand-purple);
      color: #ffffff;
      transform: translateY(-1px);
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
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 5px 14px;
      border-radius: 9999px;
      background: var(--brand-purple-glow);
      color: var(--brand-purple-light);
      border: 1px solid var(--brand-purple);
      margin-bottom: 14px;
    }

    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
    }

    h1 {
      font-size: 34px;
      font-weight: 800;
      letter-spacing: -0.025em;
      margin-bottom: 10px;
      background: linear-gradient(135deg, #ffffff 40%, #c4b5fd 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    [data-theme="light"] h1 {
      background: linear-gradient(135deg, #18181b 40%, #7c3aed 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .subtitle {
      font-size: 15px;
      color: var(--text-muted);
      max-width: 860px;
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
      border-color: var(--brand-purple);
      transform: translateY(-1px);
    }

    .btn-primary {
      background: var(--brand-purple);
      border-color: var(--brand-purple);
      color: #ffffff;
      box-shadow: 0 4px 14px var(--brand-purple-glow);
    }

    .btn-primary:hover {
      background: #6d28d9;
      border-color: #6d28d9;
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
      background: rgba(9, 9, 15, 0.92);
      backdrop-filter: blur(14px);
      padding: 16px 0;
      margin-bottom: 24px;
      border-bottom: 1px solid var(--card-border);
      transition: background 0.2s;
    }

    [data-theme="light"] .toolbar {
      background: rgba(248, 247, 252, 0.92);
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
      border-color: var(--brand-purple);
      box-shadow: 0 0 0 3px var(--brand-purple-glow);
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
      background: var(--brand-purple);
      color: #ffffff;
    }

    /* Category pills */
    .category-pills {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding: 12px 0 2px 0;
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
      border-color: var(--brand-purple);
      color: var(--text);
    }

    .cat-pill.active {
      background: var(--brand-purple);
      color: #ffffff;
      border-color: var(--brand-purple);
      box-shadow: 0 2px 8px var(--brand-purple-glow);
    }

    .cat-count {
      font-size: 11px;
      opacity: 0.85;
      background: rgba(0,0,0,0.25);
      padding: 2px 6px;
      border-radius: 9999px;
    }

    /* Cards Grid */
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
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      position: relative;
    }

    .card:hover {
      border-color: var(--brand-purple);
      box-shadow: 0 8px 26px -6px rgba(124, 58, 237, 0.25);
      transform: translateY(-2px);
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
      font-size: 19px;
      font-weight: 800;
      color: var(--text);
      line-height: 1.3;
    }

    .tagline-box {
      background: rgba(124, 58, 237, 0.1);
      border-left: 3px solid var(--brand-purple);
      padding: 8px 12px;
      border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
      font-size: 13.5px;
      font-weight: 700;
      color: var(--brand-purple-light);
      font-style: italic;
    }

    .card-desc {
      font-size: 13px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    .metaphor-box {
      background: var(--code-bg);
      border: 1px solid var(--code-border);
      padding: 12px;
      border-radius: var(--radius-sm);
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12.5px;
    }

    .metaphor-label {
      color: var(--text-dim);
      font-weight: 700;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .metaphor-text {
      color: var(--text);
      line-height: 1.5;
    }

    /* Prompt Box */
    .prompt-box {
      background: var(--code-bg);
      border: 1px solid var(--code-border);
      border-radius: var(--radius-sm);
      padding: 12px;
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
      color: var(--brand-purple-light);
    }

    .prompt-text {
      font-size: 12px;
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
      border-color: var(--brand-purple);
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

    /* Toast */
    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 100;
      background: #7c3aed;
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

    .empty-state {
      display: none;
      text-align: center;
      padding: 64px 20px;
      color: var(--text-muted);
    }
  </style>
</head>
<body>

  <div class="container">
    <!-- Version Banner -->
    <div class="version-banner">
      <div class="version-info">
        <span class="version-tag">Version 2</span>
        <span>Surreal Conceptual Editorial Style (Purple Brand Theme) — Inspired by award-winning visual advertising.</span>
      </div>
      <a href="ImagePrompt.html" class="version-link">
        🔄 Switch to Version 1 (3D Isometric Renders)
      </a>
    </div>

    <!-- Header -->
    <header>
      <div class="header-top">
        <div>
          <span class="badge-pill">✨ 449 Conceptual Campaigns • Brand Purple</span>
          <h1>AllTools Blog Concept Prompts</h1>
          <p class="subtitle">
            Award-winning advertising concepts for all 449 blog tools. Featuring oversized physical metaphors (giant batteries, massive keys, hydraulic clamps), clean high-contrast white cyclorama studio photography, human interaction, hand-drawn purple accent doodles, and our signature brand electric purple (<code>#7C3AED</code>) theme.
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
          <div class="stat-val">#7C3AED</div>
          <div class="stat-lbl">Brand Hero Color</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">16:9</div>
          <div class="stat-lbl">Banner Aspect Ratio</div>
        </div>
        <div class="stat-card">
          <div class="stat-val">100%</div>
          <div class="stat-lbl">Tool Coverage (449/449)</div>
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
          <input type="text" id="searchInput" class="search-input" placeholder="Search by title, tagline, tool slug, or concept (Press '/' to focus)..." oninput="handleSearch()">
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
      <h3>No matching concept prompts found</h3>
      <p>Try searching for a different keyword or resetting the category filter.</p>
    </div>

    <!-- Cards Grid -->
    <div class="cards-grid" id="cardsContainer">
      <!-- Populated by JS -->
    </div>

    <!-- Table View -->
    <div class="table-container" id="tableContainer">
      <table>
        <thead>
          <tr>
            <th style="width: 50px;">#</th>
            <th style="width: 220px;">Article & Tool</th>
            <th style="width: 130px;">Category</th>
            <th style="width: 220px;">Concept Tagline</th>
            <th>AI Image Prompt (Surreal Conceptual)</th>
            <th style="width: 110px;">Actions</th>
          </tr>
        </thead>
        <tbody id="tableBody">
          <!-- Populated by JS -->
        </tbody>
      </table>
    </div>
  </div>

  <!-- Toast -->
  <div class="toast" id="toast">
    <span id="toastIcon">✓</span>
    <span id="toastMsg">Copied prompt to clipboard!</span>
  </div>

  <script>
    const PROMPTS_DATA = ${JSON.stringify(prompts)};
    const CATEGORY_COLORS = ${JSON.stringify(categoryColors)};

    let currentCategory = 'All';
    let searchQuery = '';
    let currentView = 'cards';

    function init() {
      render();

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
          item.tagline.toLowerCase().includes(q) ||
          item.heroProp.toLowerCase().includes(q) ||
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
            <div class="card-meta">
              <span class="index-badge">#\${item.index}</span>
              <span class="category-tag" style="background: \${color.bg}; color: \${color.text}; border-color: \${color.border};">
                \${escapeHTML(item.category)}
              </span>
              <span class="tool-slug">/\${escapeHTML(item.toolSlug)}</span>
            </div>

            <div>
              <h2 class="card-title">\${escapeHTML(item.title)}</h2>
              <div class="tagline-box">"\${escapeHTML(item.tagline)}"</div>
            </div>

            <p class="card-desc">\${escapeHTML(item.description)}</p>

            <div class="metaphor-box">
              <span class="metaphor-label">Surreal Physical Metaphor:</span>
              <div class="metaphor-text">Featuring \${escapeHTML(item.heroProp)}. In the scene, \${escapeHTML(item.humanInteraction)}.</div>
            </div>

            <div class="prompt-box">
              <div class="prompt-label">
                <span>AI Prompt (Midjourney / FLUX • 16:9)</span>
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
              <div style="font-weight: 600; color: var(--brand-purple-light); font-size: 12px; font-style: italic;">
                "\${escapeHTML(item.tagline)}"
              </div>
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
      const text = filtered.map(p => \`[\${p.index}] \${p.title} (\${p.category})\\nTagline: "\${p.tagline}"\\nPrompt: \${p.fullPrompt}\\nMidjourney: \${p.midjourneyCmd}\\n\`).join('\\n---\\n\\n');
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
      a.download = 'AllTools_449_Concept_Prompts_Purple.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported JSON file!');
    }

    function exportCSV() {
      const filtered = getFilteredPrompts();
      const headers = ['Index', 'Title', 'Category', 'ToolSlug', 'Tagline', 'FullPrompt', 'NegativePrompt', 'MidjourneyCommand'];
      const rows = filtered.map(p => [
        p.index,
        \`"\${p.title.replace(/"/g, '""')}"\`,
        \`"\${p.category.replace(/"/g, '""')}"\`,
        \`"\${p.toolSlug.replace(/"/g, '""')}"\`,
        \`"\${p.tagline.replace(/"/g, '""')}"\`,
        \`"\${p.fullPrompt.replace(/"/g, '""')}"\`,
        \`"\${p.negativePrompt.replace(/"/g, '""')}"\`,
        \`"\${p.midjourneyCmd.replace(/"/g, '""')}"\`
      ]);
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AllTools_449_Concept_Prompts_Purple.csv';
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

    init();
  </script>
</body>
</html>
`;

// Also update ImagePrompt.html so it has a banner linking to ImagePromptV2.html
const v1Path = path.join(__dirname, '..', 'ImagePrompt.html');
const v1PublicPath = path.join(__dirname, '..', 'public', 'ImagePrompt.html');

let v1Content = fs.readFileSync(v1Path, 'utf8');
if (!v1Content.includes('ImagePromptV2.html')) {
  const bannerV1 = `
    <!-- Version Banner -->
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;background:linear-gradient(90deg,rgba(59,130,246,0.15) 0%,rgba(124,58,237,0.1) 100%);border:1px solid #3b82f6;border-radius:12px;padding:12px 20px;margin-bottom:24px;flex-wrap:wrap;">
      <div style="font-size:13.5px;font-weight:500;">
        <span style="background:#3b82f6;color:#fff;font-weight:700;font-size:11px;padding:3px 8px;border-radius:4px;text-transform:uppercase;">Version 1</span>
        &nbsp; 3D Isometric Minimalist Tech Renders.
      </div>
      <a href="ImagePromptV2.html" style="color:#a78bfa;text-decoration:none;font-weight:700;font-size:13px;display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border:1px solid #7c3aed;border-radius:8px;background:rgba(124,58,237,0.15);">
        ✨ View Version 2 (Surreal Concept Editorial & Purple Theme) →
      </a>
    </div>
  `;
  v1Content = v1Content.replace('<div class="container">', '<div class="container">\n' + bannerV1);
  fs.writeFileSync(v1Path, v1Content, 'utf8');
  fs.writeFileSync(v1PublicPath, v1Content, 'utf8');
}

// Write Version 2 files
const rootHtmlPath = path.join(__dirname, '..', 'ImagePromptV2.html');
const rootBarePath = path.join(__dirname, '..', 'ImagePromptV2');
const publicHtmlPath = path.join(__dirname, '..', 'public', 'ImagePromptV2.html');

fs.writeFileSync(rootHtmlPath, html, 'utf8');
fs.writeFileSync(rootBarePath, html, 'utf8');
fs.writeFileSync(publicHtmlPath, html, 'utf8');

console.log(`Successfully generated Version 2 HTML files:`);
console.log(`1. Root HTML: ${rootHtmlPath} (${(fs.statSync(rootHtmlPath).size / 1024).toFixed(1)} KB)`);
console.log(`2. Root Bare: ${rootBarePath}`);
console.log(`3. Public URL: ${publicHtmlPath} -> Accessible at http://localhost:7001/ImagePromptV2.html`);
console.log(`4. Linked V1 and V2 reciprocally.`);
