/**
 * Scholar Modernizer - Content Script (Modern Navigation & Researcher UX Edition)
 * 
 * Features:
 * - Modernized Sticky Left Sidebar with interactive navigation
 *   - Unified 4-option client sort: Relevance, Citations, Velocity (Trending), Year
 *   - Filters & Tools: Min Citations, Open Access only filter, Live result count indicator with Reset
 *   - Clean secondary action buttons: Export CSV, Settings
 * - Restored & Interactive Cited by link on metrics column
 * - Visual metadata enhancements: Year badge in author line, toned-down action row with pill chips
 * - Compact vertical card density, soft search keyword highlighter (#fff2a8)
 * - 100% Light mode, clean academic aesthetic, zero emojis
 */

(function () {
  'use strict';

  // State
  const citationCache = new Map();
  let currentSettings = {
    citationFormat: 'BibTeX',
    hideRedundant: true
  };
  let activeSort = 'relevance';
  let originalPaperElements = [];
  let minCitationThreshold = 0;
  let isOpenAccessOnly = false;

  const SORT_OPTIONS = [
    { id: 'relevance', label: 'Relevance' },
    { id: 'citations', label: 'Citations (High to Low)' },
    { id: 'velocity', label: 'Velocity (Trending / yr)' },
    { id: 'year', label: 'Year (Newest)' }
  ];

  /**
   * 初期化
   */
  async function init() {
    try {
      const data = await chrome.storage.sync.get({
        citationFormat: 'BibTeX',
        hideRedundant: true
      });
      currentSettings = { ...currentSettings, ...data };
    } catch (e) {
      console.warn('[Scholar Modernizer] Storage read warning:', e);
    }

    // 設定変更の監視
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync') {
        if (changes.citationFormat) {
          currentSettings.citationFormat = changes.citationFormat.newValue || 'BibTeX';
          updateCopyButtonLabels();
        }
        if (changes.hideRedundant !== undefined) {
          currentSettings.hideRedundant = changes.hideRedundant.newValue !== false;
          updateRedundantElementsVisibility();
        }
      }
    });

    applyModernizer();
    observeDomChanges();
  }

  /**
   * メイン処理
   */
  function applyModernizer() {
    const resultsContainer = document.querySelector('#gs_res_ccl_mid');
    if (!resultsContainer) return;

    // 1. 左サイドバーのモダンナビゲーション化
    integrateIntoSidebar(resultsContainer);

    // 2. 各論文エントリの処理 (コンパクト2カラム化、被引用リンク復元、出版年バッジ)
    processPaperEntries(resultsContainer);

    // 3. 検索キーワードの柔らかいハイライト処理 (#fff2a8)
    highlightSearchKeywords();
  }

  /**
   * 1. Google Scholar左サイドバーのモダン化統合
   */
  function integrateIntoSidebar(resultsContainer) {
    const sidebar = document.querySelector('#gs_bdy_sb_in') || document.querySelector('#gs_bdy_sb');
    if (!sidebar) return;

    // 旧バージョンの独自要素があればクリーンアップ
    const legacyElements = sidebar.querySelectorAll('.sm-sidebar-integrated, .sm-native-tools-ul');
    legacyElements.forEach((el) => el.remove());

    // ソートリスト（ul）を特定
    const uls = Array.from(sidebar.querySelectorAll('ul'));
    let sortUl = null;
    for (const ul of uls) {
      const text = (ul.textContent || '').toLowerCase();
      if (
        text.includes('sort by relevance') || 
        text.includes('sort by date') ||
        text.includes('関連度順') ||
        text.includes('日付順') ||
        ul.querySelector('a[href*="scisbd="]')
      ) {
        sortUl = ul;
        break;
      }
    }

    if (!sortUl && uls.length >= 2) {
      sortUl = uls[1];
    } else if (!sortUl && uls.length > 0) {
      sortUl = uls[0];
    }

    if (!sortUl) return;

    // ソート項目のモダンUI統合 (Relevance, Citations, Velocity, Year)
    integrateSortSection(sortUl, resultsContainer);

    // フィルタ & ツールセクション (Min citations, Open Access only, 表示件数, ボタン)
    integrateToolsSection(sidebar, resultsContainer);
  }

  /**
   * ソート項目のモダンUI化 (4つの統一ソート)
   */
  function integrateSortSection(sortUl, resultsContainer) {
    if (!sortUl) return;

    // 既存のネイティブソートリンク（Sort by date等）を非表示にして4つの統一ソートに集約
    Array.from(sortUl.querySelectorAll('li')).forEach((li) => {
      if (!li.classList.contains('sm-sort-managed-item')) {
        li.style.display = 'none';
      }
    });

    let group = sortUl.querySelector('.sm-sort-group');
    if (!group) {
      group = document.createElement('div');
      group.className = 'sm-sort-group';
      sortUl.appendChild(group);
    }

    updateSortUi(group, resultsContainer);
  }

  /**
   * ソートUIの描画更新
   */
  function updateSortUi(group, resultsContainer) {
    if (!group) return;
    group.innerHTML = '';

    SORT_OPTIONS.forEach((opt) => {
      const li = document.createElement('li');
      li.className = 'sm-sort-managed-item';

      if (activeSort === opt.id) {
        li.innerHTML = `<span class="sm-native-sel">${opt.label}</span>`;
      } else {
        const a = document.createElement('a');
        a.href = 'javascript:void(0)';
        a.className = 'sm-native-sort-link';
        a.setAttribute('data-sort', opt.id);
        a.textContent = opt.label;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          setSort(opt.id, resultsContainer);
        });
        li.appendChild(a);
      }

      group.appendChild(li);
    });
  }

  /**
   * フィルタ＆ツールセクションのモダンUI構築
   */
  function integrateToolsSection(sidebar, resultsContainer) {
    if (sidebar.querySelector('.sm-tools-container')) return;

    const hrEl = document.createElement('div');
    hrEl.className = 'gs_hr sm-tools-hr';

    const toolsWrapper = document.createElement('div');
    toolsWrapper.className = 'sm-tools-container';

    toolsWrapper.innerHTML = `
      <div class="sm-sidebar-heading">FILTERS & TOOLS</div>
      
      <div class="sm-sidebar-filter-row">
        <label for="sm-min-citations" class="sm-filter-label">Min citations:</label>
        <input type="number" id="sm-min-citations" class="sm-sidebar-input" placeholder="0" min="0" value="${minCitationThreshold > 0 ? minCitationThreshold : ''}">
      </div>

      <div class="sm-sidebar-checkbox-row">
        <label for="sm-filter-oa" class="sm-checkbox-label">
          <input type="checkbox" id="sm-filter-oa" class="sm-sidebar-checkbox" ${isOpenAccessOnly ? 'checked' : ''}>
          <span>Open Access only</span>
        </label>
      </div>

      <div class="sm-filter-count-row" id="sm-filter-count-row" style="display: none;">
        <span class="sm-filter-count-text" id="sm-filter-count-text"></span>
        <a href="javascript:void(0)" class="sm-filter-reset-btn" id="sm-filter-reset-btn">Reset</a>
      </div>

      <div class="sm-sidebar-actions-group">
        <button type="button" class="sm-sidebar-btn" id="sm-sidebar-btn-export">Export CSV</button>
        <button type="button" class="sm-sidebar-btn" id="sm-sidebar-btn-settings">Settings</button>
      </div>
    `;

    sidebar.appendChild(hrEl);
    sidebar.appendChild(toolsWrapper);

    // 最小被引用数フィルタイベント
    const minInput = toolsWrapper.querySelector('#sm-min-citations');
    minInput.addEventListener('input', (e) => {
      minCitationThreshold = parseInt(e.target.value, 10) || 0;
      applyFilters();
    });

    // オープンアクセス限定フィルタイベント
    const oaCheckbox = toolsWrapper.querySelector('#sm-filter-oa');
    oaCheckbox.addEventListener('change', (e) => {
      isOpenAccessOnly = e.target.checked;
      applyFilters();
    });

    // フィルタ解除 (Reset) イベント
    const resetBtn = toolsWrapper.querySelector('#sm-filter-reset-btn');
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      minCitationThreshold = 0;
      isOpenAccessOnly = false;
      minInput.value = '';
      oaCheckbox.checked = false;
      applyFilters();
    });

    // CSVエクスポート
    toolsWrapper.querySelector('#sm-sidebar-btn-export').addEventListener('click', (e) => {
      e.preventDefault();
      exportSearchResultsCsv();
    });

    // 設定画面オープン
    toolsWrapper.querySelector('#sm-sidebar-btn-settings').addEventListener('click', (e) => {
      e.preventDefault();
      try {
        if (!chrome.runtime?.id) {
          alert('Extension was updated. Please refresh the page.');
          return;
        }
        chrome.runtime.sendMessage({ action: 'openOptions' }, () => {
          if (chrome.runtime.lastError) {
            console.warn('[Scholar Modernizer] Could not open options:', chrome.runtime.lastError.message);
          }
        });
      } catch (err) {
        console.warn('[Scholar Modernizer] Context error:', err);
      }
    });
  }

  /**
   * フィルタの適用 (Min citations & Open Access only)
   */
  function applyFilters() {
    const papers = Array.from(document.querySelectorAll('.modern-processed'));
    let visibleCount = 0;
    const totalCount = papers.length;

    papers.forEach((p) => {
      const citations = parseInt(p.getAttribute('data-sm-citations') || '0', 10);
      const isOA = p.classList.contains('modern-oa-paper');

      let visible = true;
      if (minCitationThreshold > 0 && citations < minCitationThreshold) {
        visible = false;
      }
      if (isOpenAccessOnly && !isOA) {
        visible = false;
      }

      if (visible) {
        p.classList.remove('sm-filtered-out');
        visibleCount++;
      } else {
        p.classList.add('sm-filtered-out');
      }
    });

    updateFilterCountIndicator(visibleCount, totalCount);
  }

  /**
   * 表示件数インジケーターの更新
   */
  function updateFilterCountIndicator(visibleCount, totalCount) {
    const countRow = document.querySelector('#sm-filter-count-row');
    const countText = document.querySelector('#sm-filter-count-text');
    if (!countRow || !countText) return;

    const isFiltering = minCitationThreshold > 0 || isOpenAccessOnly;
    if (isFiltering) {
      countText.textContent = `Showing ${visibleCount} of ${totalCount} papers`;
      countRow.style.display = 'flex';
    } else {
      countRow.style.display = 'none';
    }
  }

  /**
   * 2. 各論文エントリの処理 (コンパクト2カラム化、被引用リンク復元、出版年バッジ)
   */
  function processPaperEntries(container) {
    const papers = Array.from(container.querySelectorAll('.gs_r.gs_or, .gs_r[data-cid]'));
    if (papers.length === 0) return;

    if (originalPaperElements.length === 0) {
      originalPaperElements = [...papers];
    }

    const currentYear = new Date().getFullYear();

    papers.forEach((paper) => {
      if (paper.classList.contains('modern-processed')) return;
      paper.classList.add('modern-processed');

      // メタデータの抽出
      const cid = extractPaperCid(paper);
      const year = extractYear(paper);
      const citations = extractCitationCount(paper);
      const pdf = extractPdfInfo(paper);
      const citesUrl = extractCitesUrl(paper);

      // 年間被引用数 (Citation Velocity)
      const elapsedYears = year > 0 ? Math.max(1, currentYear - year) : 1;
      const velocity = (citations / elapsedYears).toFixed(1);

      paper.setAttribute('data-sm-year', year);
      paper.setAttribute('data-sm-citations', citations);
      paper.setAttribute('data-sm-velocity', velocity);

      // 左側メインコンテナ (.gs_ri)
      const mainRi = paper.querySelector('.gs_ri') || paper;

      // 論文タイトル
      const titleLink = mainRi.querySelector('.gs_rt a');
      const titleEl = mainRi.querySelector('.gs_rt');
      const rawTitle = titleLink ? titleLink.textContent : (titleEl ? titleEl.textContent : '');
      const cleanTitle = rawTitle.replace(/^\[[A-Z]+\]\s*/i, '').trim();

      // メタデータ行の出版年ハイライト (.sm-year-badge)
      const authorEl = mainRi.querySelector('.gs_a');
      if (authorEl) {
        highlightYearInAuthorLine(authorEl);
      }

      // アクション行 (.gs_fl) の処理
      const fl = mainRi.querySelector('.gs_fl');
      if (fl) {
        // Copy ボタン追加（極小ピル型チップ）
        if (!fl.querySelector('.modern-copy-btn')) {
          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'modern-copy-btn';
          copyBtn.textContent = `Copy ${currentSettings.citationFormat}`;
          copyBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            await handleCopyCitation(cid, copyBtn);
          });
          fl.appendChild(copyBtn);
        }

        // Connected Papersリンク追加（極小ピル型チップ）
        if (cleanTitle && !fl.querySelector('.modern-map-btn')) {
          const mapLink = document.createElement('a');
          mapLink.className = 'modern-map-btn';
          mapLink.href = `https://www.connectedpapers.com/search?q=${encodeURIComponent(cleanTitle)}`;
          mapLink.target = '_blank';
          mapLink.rel = 'noopener noreferrer';
          mapLink.textContent = 'Map (Connected Papers)';
          mapLink.setAttribute('title', 'Explore graph on Connected Papers');
          fl.appendChild(mapLink);
        }

        // 重複リンク（元の Cited by 等）のマーキング
        const originalCiteLink = fl.querySelector('a[href*="cites="]');
        if (originalCiteLink) {
          originalCiteLink.classList.add('sm-redundant-cite');
        } else {
          Array.from(fl.querySelectorAll('a')).forEach((a) => {
            const txt = (a.textContent || '').trim();
            if (txt.match(/(?:Cited by|引用元|Citado por|Zitiert von)/i)) {
              a.classList.add('sm-redundant-cite');
            }
          });
        }
      }

      const originalGgs = paper.querySelector('.gs_ggs, .gs_or_ggsm');
      if (originalGgs) {
        originalGgs.classList.add('sm-redundant-pdf');
      }

      // オープンアクセス（OA）の視覚的強調
      const isOA = pdf && pdf.url;
      if (isOA) {
        paper.classList.add('modern-oa-paper');
      }

      // 右側メトリクスエリア (.modern-right-col) の生成
      let rightCol = paper.querySelector('.modern-right-col');
      if (!rightCol) {
        rightCol = document.createElement('div');
        rightCol.className = 'modern-right-col';

        // 引用数ブロック & 年間被引用数 (Velocity)
        // 被引用一覧への遷移リンク（Cited by）として機能させる
        let citationsBlock;
        if (citations > 0 && citesUrl) {
          citationsBlock = document.createElement('a');
          citationsBlock.href = citesUrl;
          citationsBlock.className = 'modern-citations-block modern-citations-link';
          citationsBlock.setAttribute('title', `View all ${citations.toLocaleString()} citing papers on Google Scholar`);
          citationsBlock.innerHTML = `
            <div class="modern-citations-count">${citations.toLocaleString()}</div>
            <div class="modern-citations-label">CITATIONS</div>
            <div class="modern-citations-velocity" title="Annual citation rate (${citations} cites / ${elapsedYears} yrs)">${velocity} / yr</div>
          `;
        } else {
          citationsBlock = document.createElement('div');
          citationsBlock.className = 'modern-citations-block';
          citationsBlock.innerHTML = `
            <div class="modern-citations-count ${citations === 0 ? 'modern-citations-zero' : ''}">${citations.toLocaleString()}</div>
            <div class="modern-citations-label">CITATIONS</div>
            <div class="modern-citations-velocity ${citations === 0 ? 'modern-velocity-zero' : ''}">${velocity} / yr</div>
          `;
        }
        rightCol.appendChild(citationsBlock);

        // PDFボタン & インラインPDFプレビュー
        if (isOA) {
          const actionRow = document.createElement('div');
          actionRow.className = 'modern-access-actions';

          const pdfLink = document.createElement('a');
          pdfLink.className = 'modern-pdf-btn modern-pdf-oa';
          pdfLink.href = pdf.url;
          pdfLink.target = '_blank';
          pdfLink.rel = 'noopener noreferrer';
          pdfLink.textContent = pdf.label;
          actionRow.appendChild(pdfLink);

          const previewBtn = document.createElement('button');
          previewBtn.type = 'button';
          previewBtn.className = 'modern-preview-btn';
          previewBtn.textContent = 'Preview';
          previewBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleInlinePdfPreview(paper, pdf.url, previewBtn);
          });
          actionRow.appendChild(previewBtn);

          rightCol.appendChild(actionRow);
        }

        paper.appendChild(rightCol);
      }
    });

    updateRedundantElementsVisibility();
    applyFilters();
  }

  /**
   * 被引用リンク（/scholar?cites=...）の抽出
   */
  function extractCitesUrl(paper) {
    try {
      const citeLink = paper.querySelector('a[href*="cites="]');
      if (citeLink && citeLink.getAttribute('href')) {
        return citeLink.getAttribute('href');
      }

      const links = paper.querySelectorAll('.gs_fl a');
      for (const link of links) {
        const text = (link.textContent || '').trim();
        if (text.match(/(?:Cited by|引用元|Citado por|Zitiert von)/i)) {
          return link.getAttribute('href');
        }
      }
    } catch (e) {
      console.warn('[Scholar Modernizer] Cites URL parse error:', e);
    }
    return null;
  }

  /**
   * 出版年（4桁）のテキストノード検出とハイライト
   */
  function highlightYearInAuthorLine(authorEl) {
    if (!authorEl || authorEl.getAttribute('data-sm-year-highlighted') === 'true') return;
    authorEl.setAttribute('data-sm-year-highlighted', 'true');

    const walker = document.createTreeWalker(authorEl, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        if (!node.textContent || !node.textContent.trim()) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.classList.contains('sm-year-badge')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const textNodes = [];
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    const yearRegex = /\b(19\d{2}|20\d{2})\b/;
    for (const node of textNodes) {
      const text = node.textContent;
      const match = text.match(yearRegex);
      if (match) {
        const badge = document.createElement('span');
        badge.className = 'sm-year-badge';
        badge.textContent = match[1];
        node.replaceWith(text.slice(0, match.index), badge, text.slice(match.index + match[0].length));
        break; // 論文ごとに初回の年のみハイライト
      }
    }
  }

  /**
   * インラインPDFプレビューのトグル
   */
  function toggleInlinePdfPreview(paper, pdfUrl, previewBtn) {
    let previewContainer = paper.querySelector('.modern-pdf-preview-container');
    if (previewContainer) {
      previewContainer.remove();
      previewBtn.textContent = 'Preview';
      return;
    }

    previewBtn.textContent = 'Close';

    previewContainer = document.createElement('div');
    previewContainer.className = 'modern-pdf-preview-container';
    previewContainer.innerHTML = `
      <div class="modern-pdf-preview-header">
        <span class="modern-pdf-preview-label">Document Preview</span>
        <div class="modern-pdf-preview-tools">
          <a target="_blank" rel="noopener noreferrer" class="modern-pdf-open-link">Open in New Tab</a>
          <button type="button" class="modern-pdf-close-btn">Close Preview</button>
        </div>
      </div>
      <iframe class="modern-pdf-frame" title="PDF Preview"></iframe>
    `;

    // URL は文字列連結せず、属性として設定する
    previewContainer.querySelector('.modern-pdf-open-link').href = pdfUrl;
    previewContainer.querySelector('.modern-pdf-frame').src = pdfUrl;

    previewContainer.querySelector('.modern-pdf-close-btn').addEventListener('click', () => {
      previewContainer.remove();
      previewBtn.textContent = 'Preview';
    });

    paper.appendChild(previewContainer);
  }

  // 表計算ソフトが数式として実行しないように、先頭の記号を無効化する
  function toCsvField(value) {
    let text = String(value || '');
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  /**
   * CSV一括エクスポート
   */
  function exportSearchResultsCsv() {
    const papers = Array.from(document.querySelectorAll('.modern-processed'));
    if (papers.length === 0) {
      alert('No papers available to export.');
      return;
    }

    const rows = [
      ['Title', 'Authors', 'Year', 'Citations', 'Velocity (/yr)', 'URL']
    ];

    papers.forEach((p) => {
      if (p.classList.contains('sm-filtered-out')) return;

      const titleLink = p.querySelector('.gs_rt a');
      const titleEl = p.querySelector('.gs_rt');
      let title = (titleLink ? titleLink.textContent : (titleEl ? titleEl.textContent : '')).trim();
      title = title.replace(/^\[[A-Z]+\]\s*/i, '');
      const url = titleLink ? titleLink.getAttribute('href') : '';

      const authorEl = p.querySelector('.gs_a');
      const authors = authorEl ? authorEl.textContent.trim() : '';

      const year = p.getAttribute('data-sm-year') || '';
      const citations = p.getAttribute('data-sm-citations') || '0';
      const velocity = p.getAttribute('data-sm-velocity') || '0.0';

      rows.push([title, authors, year, citations, velocity, url]);
    });

    if (rows.length === 1) {
      alert('No visible papers to export.');
      return;
    }

    const csvContent = '\uFEFF' + rows.map((r) => {
      return r.map(toCsvField).join(',');
    }).join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `scholar_export_${dateStr}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  }

  /**
   * 3. 検索キーワードの柔らかいハイライト (#fff2a8)
   */
  function highlightSearchKeywords() {
    const searchInput = document.querySelector('#gs_hdr_tsi, input[name="q"]');
    let query = searchInput ? searchInput.value : '';
    if (!query) {
      const urlParams = new URLSearchParams(window.location.search);
      query = urlParams.get('q') || '';
    }

    if (!query || query.trim().length === 0) return;

    const terms = query
      .split(/[\s+]+/)
      .map((t) => t.replace(/^[^\w\u3000-\u9fff]+|[^\w\u3000-\u9fff]+$/g, ''))
      .filter((t) => t.length >= 2);

    if (terms.length === 0) return;

    const targetElements = document.querySelectorAll('.modern-processed .gs_rt, .modern-processed .gs_rs');
    targetElements.forEach((el) => {
      if (el.getAttribute('data-sm-highlighted') === 'true') return;
      el.setAttribute('data-sm-highlighted', 'true');
      highlightInTextNodes(el, terms);
    });
  }

  function highlightInTextNodes(rootEl, terms) {
    if (!rootEl) return;
    const escapedTerms = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escapedTerms.join('|')})`, 'gi');

    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        if (!node.textContent || !node.textContent.trim()) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && (node.parentElement.tagName === 'MARK' || node.parentElement.classList.contains('modern-highlight'))) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const textNodes = [];
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    textNodes.forEach((node) => {
      // 区切り文字をキャプチャして分割するので、奇数番目が一致した語になる
      const parts = node.textContent.split(regex);
      if (parts.length < 2) return;
      node.replaceWith(...parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const mark = document.createElement('mark');
        mark.className = 'modern-highlight';
        mark.textContent = part;
        return mark;
      }));
    });
  }

  /**
   * 重複要素の非表示/表示状態を更新
   */
  function updateRedundantElementsVisibility() {
    const isHide = currentSettings.hideRedundant !== false;
    const redundantCiteLinks = document.querySelectorAll('.sm-redundant-cite');
    const redundantPdfBlocks = document.querySelectorAll('.sm-redundant-pdf');

    redundantCiteLinks.forEach((el) => {
      if (isHide) {
        el.classList.add('sm-hide-redundant');
      } else {
        el.classList.remove('sm-hide-redundant');
      }
    });

    redundantPdfBlocks.forEach((el) => {
      if (isHide) {
        el.classList.add('sm-hide-redundant');
      } else {
        el.classList.remove('sm-hide-redundant');
      }
    });
  }

  /**
   * 出版年の抽出
   */
  function extractYear(paper) {
    try {
      const authorEl = paper.querySelector('.gs_a');
      if (authorEl) {
        const text = authorEl.textContent || '';
        const match = text.match(/\b(19\d{2}|20\d{2})\b/);
        if (match) {
          return parseInt(match[1], 10);
        }
      }
    } catch (e) {
      console.warn('[Scholar Modernizer] Year parse error:', e);
    }
    return 0;
  }

  /**
   * 引用数の抽出
   */
  function extractCitationCount(paper) {
    try {
      const citeLink = paper.querySelector('a[href*="cites="]');
      if (citeLink) {
        const match = (citeLink.textContent || '').match(/[\d,]+/);
        if (match) {
          return parseInt(match[0].replace(/,/g, ''), 10) || 0;
        }
      }

      const links = paper.querySelectorAll('.gs_fl a');
      for (const link of links) {
        const text = (link.textContent || '').trim();
        const match = text.match(/(?:Cited by|引用元|Citado por|Zitiert von|Цитируется в|Cited)[\s:]*([0-9,]+)/i);
        if (match) {
          return parseInt(match[1].replace(/,/g, ''), 10) || 0;
        }
      }
    } catch (e) {
      console.warn('[Scholar Modernizer] Citation count error:', e);
    }
    return 0;
  }

  /**
   * PDF/HTML 情報の抽出
   */
  function extractPdfInfo(paper) {
    try {
      const ggsLink = paper.querySelector('.gs_ggs a, .gs_or_ggsm a');
      if (ggsLink && ggsLink.getAttribute('href')) {
        let label = 'PDF';
        const text = (ggsLink.textContent || '').trim().toUpperCase();
        if (text.includes('HTML')) label = 'HTML';
        const url = new URL(ggsLink.getAttribute('href'), window.location.href);
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
        return {
          url: url.href,
          label: label
        };
      }
    } catch (e) {
      console.warn('[Scholar Modernizer] PDF extraction error:', e);
    }
    return null;
  }

  /**
   * 論文CIDの抽出
   */
  function extractPaperCid(paper) {
    const directCid = paper.getAttribute('data-cid');
    if (directCid) return directCid;

    const childWithCid = paper.querySelector('[data-cid]');
    if (childWithCid) return childWithCid.getAttribute('data-cid');

    const citeAnchor = paper.querySelector('a.gs_or_cit, a[data-c]');
    if (citeAnchor) {
      const c = citeAnchor.getAttribute('data-c') || citeAnchor.getAttribute('data-cid');
      if (c) return c;
    }

    const clusterLink = paper.querySelector('a[href*="cluster="]');
    if (clusterLink) {
      const match = clusterLink.getAttribute('href').match(/cluster=(\d+)/);
      if (match) return match[1];
    }

    return null;
  }

  /**
   * ソートの切り替え (Relevance, Citations, Velocity, Year)
   */
  function setSort(sortType, container) {
    activeSort = sortType;

    // ソートUIの表示更新
    const sortGroup = document.querySelector('.sm-sort-group');
    if (sortGroup) {
      updateSortUi(sortGroup, container);
    }

    const papers = Array.from(container.querySelectorAll('.modern-processed'));
    if (papers.length === 0) return;

    if (sortType === 'relevance') {
      const frag = document.createDocumentFragment();
      originalPaperElements.forEach((el) => frag.appendChild(el));
      container.appendChild(frag);
      return;
    }

    papers.sort((a, b) => {
      if (sortType === 'citations') {
        const valA = parseInt(a.getAttribute('data-sm-citations') || '0', 10);
        const valB = parseInt(b.getAttribute('data-sm-citations') || '0', 10);
        return valB - valA;
      } else if (sortType === 'velocity') {
        const valA = parseFloat(a.getAttribute('data-sm-velocity') || '0');
        const valB = parseFloat(b.getAttribute('data-sm-velocity') || '0');
        return valB - valA;
      } else if (sortType === 'year') {
        const valA = parseInt(a.getAttribute('data-sm-year') || '0', 10);
        const valB = parseInt(b.getAttribute('data-sm-year') || '0', 10);
        return valB - valA;
      }
      return 0;
    });

    const frag = document.createDocumentFragment();
    papers.forEach((el) => frag.appendChild(el));
    container.appendChild(frag);
  }

  /**
   * 引用ワンクリックコピー
   */
  async function handleCopyCitation(cid, button) {
    if (button.disabled) return;

    if (!cid) {
      setButtonFeedback(button, 'No ID', true);
      return;
    }

    button.disabled = true;
    button.textContent = 'Copying...';
    button.classList.add('modern-loading');

    try {
      const citationText = await fetchCitation(cid, currentSettings.citationFormat);
      if (!citationText || !citationText.trim()) {
        throw new Error('Citation text empty');
      }

      await navigator.clipboard.writeText(citationText.trim());
      setButtonFeedback(button, 'Copied', false);
    } catch (err) {
      console.error('[Scholar Modernizer] Copy error:', err);
      setButtonFeedback(button, 'Failed', true);
    } finally {
      setTimeout(() => {
        button.disabled = false;
        button.textContent = `Copy ${currentSettings.citationFormat}`;
        button.classList.remove('modern-loading', 'modern-success', 'modern-error');
      }, 2000);
    }
  }

  function setButtonFeedback(button, text, isError) {
    button.textContent = text;
    button.classList.remove('modern-loading');
    if (isError) {
      button.classList.add('modern-error');
    } else {
      button.classList.add('modern-success');
    }
  }

  async function fetchCitation(cid, format) {
    const cacheKey = `${cid}_${format.toLowerCase()}`;
    if (citationCache.has(cacheKey)) {
      return citationCache.get(cacheKey);
    }

    const host = window.location.origin;
    const citeUrl = `${host}/scholar?q=info:${encodeURIComponent(cid)}:scholar.google.com/&output=cite&hl=en`;

    const res = await fetch(citeUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');

    let result = '';

    if (format.toLowerCase() === 'bibtex') {
      const bibLink = Array.from(doc.querySelectorAll('a.gs_citi, #gs_citi a')).find((a) => {
        const text = a.textContent || '';
        const href = a.getAttribute('href') || '';
        return text.includes('BibTeX') || href.includes('scholar.bib');
      });

      if (!bibLink) throw new Error('BibTeX export link not found');

      const bibUrl = new URL(bibLink.getAttribute('href'), host).href;
      const bibRes = await fetch(bibUrl);
      if (!bibRes.ok) throw new Error(`BibTeX fetch failed: ${bibRes.status}`);

      result = await bibRes.text();
    } else {
      const rows = doc.querySelectorAll('#gs_cit_tb tr.gs_cit, tr.gs_cit, tr');
      for (const row of rows) {
        const th = row.querySelector('.gs_cith, th');
        const td = row.querySelector('.gs_citr, td');
        if (th && td) {
          const style = th.textContent.trim().toLowerCase();
          if (style.includes(format.toLowerCase())) {
            result = td.innerText || td.textContent || '';
            break;
          }
        }
      }

      if (!result) {
        const fallbackTd = doc.querySelector('.gs_citr');
        if (fallbackTd) {
          result = fallbackTd.innerText || fallbackTd.textContent || '';
        } else {
          throw new Error(`Citation format ${format} not found`);
        }
      }
    }

    citationCache.set(cacheKey, result);
    return result;
  }

  function updateCopyButtonLabels() {
    document.querySelectorAll('.modern-copy-btn').forEach((btn) => {
      if (!btn.disabled) {
        btn.textContent = `Copy ${currentSettings.citationFormat}`;
      }
    });
  }

  function observeDomChanges() {
    const target = document.querySelector('#gs_res_ccl_mid') || document.body;
    if (!target) return;

    let debounceTimer = null;
    const observer = new MutationObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        applyModernizer();
      }, 200);
    });

    observer.observe(target, { childList: true, subtree: true });
  }

  // 実行開始
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
