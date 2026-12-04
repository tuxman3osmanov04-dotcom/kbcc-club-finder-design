/**
 * Kingsborough Community College - Club Directory
 * Client-side Search, Category Filter & Theme Toggle Controller
 * For Design Preview & handoff reference for the Search Team
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- Theme Toggle Controller ---
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = themeToggle?.querySelector('.theme-icon');
  const themeLabel = themeToggle?.querySelector('.theme-label');

  function updateToggleUI(isDark) {
    if (themeIcon) themeIcon.textContent = isDark ? '☀️' : '🌙';
    if (themeLabel) themeLabel.textContent = isDark ? 'Light' : 'Dark';
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      themeToggle.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }

  // Synchronize button text with the active theme on load
  const isDarkInitial = document.documentElement.getAttribute('data-theme') === 'dark';
  updateToggleUI(isDarkInitial);

  // Click event listener
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const isCurrentlyDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const nextTheme = isCurrentlyDark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', nextTheme);
      localStorage.setItem('kbcc-theme', nextTheme);
      updateToggleUI(!isCurrentlyDark);
    });
  }

  // OS Theme Change Listener (only applies when user hasn't explicitly set a preference in localStorage)
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  mediaQuery.addEventListener('change', (e) => {
    if (!localStorage.getItem('kbcc-theme')) {
      const newTheme = e.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', newTheme);
      updateToggleUI(e.matches);
    }
  });

  // --- Club Search & Category Filter ---
  const searchInput = document.getElementById('clubSearch');
  const clearBtn = document.getElementById('clearSearch');
  const chipButtons = document.querySelectorAll('.chip-btn');
  const clubCards = document.querySelectorAll('.club-card');
  const originalClubOrder = Array.from(clubCards);
  const emptyState = document.getElementById('emptyState');
  const visibleCountEl = document.getElementById('visibleCount');
  const resetSearchBtn = document.getElementById('resetSearchBtn');

  let activeCategory = 'all';
  const searchAliases = {
    "cs": "computer science",
    "comp sci": "computer science",
    "comp science": "computer science",
    "programming": "computer science",
    "coding": "computer science",
    "bio": "biology",
    "psych": "psychology",
    "maths": "mathematics"
  };

  function normalize(text) {
  return text.toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  }

  // Calculates how different two words are
  function levenshtein(a, b) {
    const dp = Array.from(
      { length: a.length + 1 },
      () => new Array(b.length + 1).fill(0)
    );

    for (let i = 0; i <= a.length; i++) dp[i][0] = i;
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
    }

    return dp[a.length][b.length];
  }

  // Determines whether a query matches a club
  function smartMatch(query, text, clubName) {
    query = normalize(query);
    text = normalize(text);

    if (!query) return true;
    if (text.includes(query)) return true;

    const queryWords = query.split(' ');
    const textWords = text.split(' ');

    // Matches abbreviations based on initials
    const nameWords = normalize(clubName).split(' ');
    const initials = nameWords.map(word => word[0]).join('');
    if (query.length >= 2 && initials.startsWith(query.replace(/\s/g, ''))) {
      return true;
    }

    // Every query word must match at least one word in the club
    return queryWords.every(qWord =>
      textWords.some(word => {
        if (word.startsWith(qWord)) return true;

        // Avoid treating very short queries as misspellings
        if (qWord.length < 4) return false;

        const tolerance = qWord.length >= 7 ? 2 : 1;

        return levenshtein(qWord, word) <= tolerance;
      })
    );
  }
  function relevanceScore(query, clubName, clubDesc) {
    const q = normalize(query);
    const name = normalize(clubName);
    const desc = normalize(clubDesc);

    if (!q) return 0;

    const expanded = searchAliases[q] || q;
    const queries = [...new Set([q, expanded])];

    let bestScore = 0;

    for (const term of queries) {
      if (name === term) {
        bestScore = Math.max(bestScore, 100);
      } else if (name.startsWith(term)) {
        bestScore = Math.max(bestScore, 80);
      } else if (name.includes(term)) {
        bestScore = Math.max(bestScore, 60);
      } else if (desc.includes(term)) {
        bestScore = Math.max(bestScore, 40);
      } else if (smartMatch(term, name, clubName)) {
        bestScore = Math.max(bestScore, 30);
      } else if (smartMatch(term, `${name} ${desc}`, clubName)) {
        bestScore = Math.max(bestScore, 10);
      }
    }

    return bestScore;
  }
  function filterClubs() {
    const query = searchInput.value.trim().toLowerCase();
    let visibleCount = 0;
    const rankedClubs = [];

    // Toggle clear button visibility
    if (clearBtn) {
      clearBtn.style.display = query.length > 0 ? 'inline-flex' : 'none';
    }

    clubCards.forEach((card) => {
    const clubName = card.querySelector('.club-name')?.textContent.toLowerCase() || '';
    const clubDesc = card.querySelector('.club-description')?.textContent.toLowerCase() || '';
    const clubCategory = card.getAttribute('data-category')?.toLowerCase() || '';

    const expandedQuery = searchAliases[query] || query;

    const searchableText = `${clubName} ${clubDesc}`;
      const normalizedQuery = normalize(query);

// Check whether the query exactly matches any club's initials
const hasExactInitialMatch = Array.from(clubCards).some((club) => {
  const name = club.querySelector('.club-name')?.textContent || '';

  const initials = normalize(name)
    .split(' ')
    .map(word => word[0])
    .join('');

  return initials === normalizedQuery;
});

// Generate initials for the current club
const clubInitials = normalize(clubName)
  .split(' ')
  .map(word => word[0])
  .join('');

// Prioritize exact abbreviation matches
const matchesSearch = hasExactInitialMatch
  ? clubInitials === normalizedQuery
  : smartMatch(query, searchableText, clubName) ||
    smartMatch(expandedQuery, searchableText, clubName);
      const matchesCategory = activeCategory === 'all' || clubCategory === activeCategory;

      if (matchesSearch && matchesCategory) {
        card.style.display = 'flex';
        visibleCount++;

        rankedClubs.push({
          card: card,
          score: relevanceScore(query, clubName, clubDesc)
        });
      } else {
        card.style.display = 'none';
      }
    });

  // Sort matching clubs by relevance
  const clubsGrid = document.getElementById('clubsGrid');

  if (query) {
    rankedClubs.sort((a, b) => b.score - a.score);

    rankedClubs.forEach(({ card }) => {
      clubsGrid.appendChild(card);
    });
  } else {
    // Restore original order when search is cleared
    originalClubOrder.forEach((card) => {
      clubsGrid.appendChild(card);
    });
  }

    // Update count indicator
    if (visibleCountEl) {
      visibleCountEl.textContent = visibleCount;
    }

    // Toggle empty state
    if (emptyState) {
      emptyState.style.display = visibleCount === 0 ? 'block' : 'none';
    }
  }

  // Search input typing listener
  if (searchInput) {
    searchInput.addEventListener('input', filterClubs);
  }

  // Clear search button
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchInput.focus();
      filterClubs();
    });
  }

  // Reset button in empty state
  if (resetSearchBtn) {
    resetSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      activeCategory = 'all';
      chipButtons.forEach((btn) => btn.classList.remove('active'));
      const allBtn = document.querySelector('.chip-btn[data-category="all"]');
      if (allBtn) allBtn.classList.add('active');
      filterClubs();
    });
  }

  // Category filter chips
  chipButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      chipButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.getAttribute('data-category') || 'all';
      filterClubs();
    });
  });

  // Initial filter run
  filterClubs();
});
