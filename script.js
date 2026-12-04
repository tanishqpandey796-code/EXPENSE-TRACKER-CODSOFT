"use strict";

/**
 * SpendWise — Personal Finance Dashboard Script
 *
 * Transaction Data Model:
 * {
 *   id: string,            // Unique identifier
 *   type: "income"|"expense",
 *   amount: number,        // Positive value in INR
 *   category: string,
 *   date: string,          // ISO date string (YYYY-MM-DD)
 *   description: string    // Optional user note ("" if omitted)
 * }
 */

const STORAGE_KEY = "spendwise_transactions_v1";

const CATEGORIES_BY_TYPE = {
  expense: [
    "Housing",
    "Food & Dining",
    "Transportation",
    "Utilities",
    "Entertainment",
    "Healthcare",
    "Shopping",
    "Other Expense",
  ],
  income: [
    "Salary",
    "Freelance",
    "Investments",
    "Bonus",
    "Gift",
    "Other Income",
  ],
};

let transactions = [];
let editingTransactionId = null;
let pendingDeleteId = null;
let pendingClearAll = false;
let lastModalTriggerEl = null;
let activeView = "overview";
let activeReportPeriod = "all";

const filterState = {
  type: "all",
  category: "all",
  searchQuery: "",
};

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const dom = {
  sidebar: document.getElementById("sidebar"),
  sidebarOpenBtn: document.querySelector("[data-sidebar-open]"),
  sidebarCloseBtn: document.querySelector("[data-sidebar-close]"),
  sidebarBackdrop: document.querySelector("[data-sidebar-backdrop]"),
  navLinks: document.querySelectorAll(".nav-link"),

  pageEyebrowEl: document.getElementById("page-eyebrow"),
  pageHeadingEl: document.getElementById("page-heading"),
  pageSubtitleEl: document.getElementById("page-subtitle"),
  overviewView: document.getElementById("overview-view"),
  reportsView: document.getElementById("reports-view"),
  settingsView: document.getElementById("settings-view"),

  totalIncomeEl: document.getElementById("total-income"),
  totalExpensesEl: document.getElementById("total-expenses"),
  totalBalanceEl: document.getElementById("total-balance"),
  incomeCountNoteEl: document.getElementById("income-count-note"),
  expenseCountNoteEl: document.getElementById("expense-count-note"),

  searchInput: document.getElementById("transaction-search"),
  typeFilterBtns: document.querySelectorAll("[data-type-filter]"),
  categoryFilterSelect: document.getElementById("category-select"),
  categoryFilterPillsEl: document.getElementById("category-filter-pills"),
  clearFiltersBtn: document.getElementById("clear-filters-btn"),

  transactionsListEl: document.getElementById("transactions-list"),
  transactionsSubtitleEl: document.getElementById("transactions-subtitle"),
  recordCountEl: document.getElementById("record-count"),

  addTransactionBtn: document.getElementById("add-transaction-btn"),
  modal: document.getElementById("transaction-modal"),
  modalDialog: document.querySelector("#transaction-modal .modal-dialog"),
  modalTitleEl: document.getElementById("modal-title"),
  modalSubtitleEl: document.getElementById("modal-subtitle"),
  modalSubmitBtn: document.getElementById("modal-submit-btn"),
  modalCloseEls: document.querySelectorAll("[data-modal-close]"),
  form: document.getElementById("transaction-form"),
  formErrorSummary: document.getElementById("form-error-summary"),
  typeRadios: document.querySelectorAll('#transaction-form input[name="type"]'),
  amountInput: document.getElementById("tx-amount"),
  dateInput: document.getElementById("tx-date"),
  categorySelect: document.getElementById("tx-category"),
  descriptionInput: document.getElementById("tx-description"),
  amountErrorEl: document.getElementById("amount-error"),
  dateErrorEl: document.getElementById("date-error"),
  categoryErrorEl: document.getElementById("category-error"),

  deleteModal: document.getElementById("delete-modal"),
  deleteModalDialog: document.querySelector("#delete-modal .modal-dialog"),
  deleteModalTitleEl: document.getElementById("delete-modal-title"),
  deleteModalMessageEl: document.getElementById("delete-modal-message"),
  deletePreviewEl: document.getElementById("delete-transaction-preview"),
  deleteCancelBtn: document.getElementById("delete-cancel-btn"),
  deleteConfirmBtn: document.getElementById("delete-confirm-btn"),
  deleteCancelEls: document.querySelectorAll("[data-delete-cancel]"),

  reportPeriodSelect: document.getElementById("report-period-select"),
  reportsEmptyState: document.getElementById("reports-empty-state"),
  reportsContent: document.getElementById("reports-content"),
  reportsAddBtn: document.getElementById("reports-add-btn"),
  reportNetFlowEl: document.getElementById("report-net-flow"),
  reportNetNoteEl: document.getElementById("report-net-note"),
  reportSavingsRateEl: document.getElementById("report-savings-rate"),
  reportSavingsNoteEl: document.getElementById("report-savings-note"),
  reportAvgExpenseEl: document.getElementById("report-avg-expense"),
  reportAvgNoteEl: document.getElementById("report-avg-note"),
  reportTopCategoryEl: document.getElementById("report-top-category"),
  reportTopCategoryAmountEl: document.getElementById("report-top-category-amount"),
  reportExpenseBreakdownEl: document.getElementById("report-expense-breakdown"),
  reportExpenseBreakdownTotalEl: document.getElementById("expense-breakdown-total"),
  reportIncomeBreakdownEl: document.getElementById("report-income-breakdown"),
  reportIncomeBreakdownTotalEl: document.getElementById("income-breakdown-total"),
  reportMonthlyBodyEl: document.getElementById("report-monthly-body"),

  settingsTxCountEl: document.getElementById("settings-tx-count"),
  exportDataBtn: document.getElementById("export-data-btn"),
  clearAllDataBtn: document.getElementById("clear-all-data-btn"),

  toastBanner: document.getElementById("toast-banner"),
  toastIconEl: document.getElementById("toast-icon"),
  toastMessageEl: document.getElementById("toast-message"),
  toastDismissBtn: document.getElementById("toast-dismiss-btn"),
};

let toastTimerId = null;

/* ==========================================================================
   Data Persistence & Calculations
   ========================================================================== */

function generateTransactionId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isValidIsoDate(isoDate) {
  if (typeof isoDate !== "string") {
    return false;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * Validate and coerce a stored object into the canonical transaction schema.
 * Returns null if the record is unusable.
 * @param {unknown} raw
 */
function normalizeTransaction(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const type = raw.type === "income" || raw.type === "expense" ? raw.type : null;
  const amount = Number(raw.amount);
  const roundedPaise = Math.round(amount * 100);
  const category = typeof raw.category === "string" ? raw.category.trim() : "";
  const date = typeof raw.date === "string" ? raw.date.trim() : "";
  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : generateTransactionId();

  if (!type || !Number.isFinite(amount) || roundedPaise < 1 || !category || !isValidIsoDate(date)) {
    return null;
  }

  return {
    id,
    type,
    amount: roundedPaise / 100,
    category,
    date,
    description,
  };
}

function loadTransactions() {
  try {
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return [];
    }
    const parsed = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(normalizeTransaction).filter(Boolean);
  } catch (error) {
    console.warn("Unable to load transactions from Local Storage:", error);
    return [];
  }
}

function saveTransactions(txList) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(txList));
    return true;
  } catch (error) {
    console.warn("Unable to save transactions to Local Storage:", error);
    return false;
  }
}

function calculateSummary(txList) {
  let incomePaise = 0;
  let expensePaise = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  txList.forEach((tx) => {
    const paise = Math.round(tx.amount * 100);
    if (tx.type === "income") {
      incomePaise += paise;
      incomeCount += 1;
    } else {
      expensePaise += paise;
      expenseCount += 1;
    }
  });

  return {
    totalIncome: incomePaise / 100,
    totalExpenses: expensePaise / 100,
    balance: (incomePaise - expensePaise) / 100,
    incomeCount,
    expenseCount,
  };
}

function formatInr(amount) {
  const formattedAbs = inrFormatter.format(Math.abs(amount));
  return amount < 0 ? `-${formattedAbs}` : formattedAbs;
}

function getSortedTransactions() {
  return [...transactions].sort((a, b) => b.date.localeCompare(a.date));
}

/* ==========================================================================
   Filtering & Search
   ========================================================================== */

function hasActiveFilters() {
  return (
    filterState.type !== "all" ||
    filterState.category !== "all" ||
    filterState.searchQuery.trim() !== ""
  );
}

function getAvailableFilterCategories() {
  const categorySet = new Set();

  if (filterState.type === "income") {
    CATEGORIES_BY_TYPE.income.forEach((cat) => categorySet.add(cat));
    transactions
      .filter((tx) => tx.type === "income")
      .forEach((tx) => categorySet.add(tx.category));
  } else if (filterState.type === "expense") {
    CATEGORIES_BY_TYPE.expense.forEach((cat) => categorySet.add(cat));
    transactions
      .filter((tx) => tx.type === "expense")
      .forEach((tx) => categorySet.add(tx.category));
  } else {
    CATEGORIES_BY_TYPE.income.forEach((cat) => categorySet.add(cat));
    CATEGORIES_BY_TYPE.expense.forEach((cat) => categorySet.add(cat));
    transactions.forEach((tx) => categorySet.add(tx.category));
  }

  return Array.from(categorySet);
}

function getFilteredTransactions() {
  const query = filterState.searchQuery.trim().toLowerCase();

  return getSortedTransactions().filter((tx) => {
    if (filterState.type !== "all" && tx.type !== filterState.type) {
      return false;
    }

    if (filterState.category !== "all" && tx.category !== filterState.category) {
      return false;
    }

    if (query) {
      const descriptionMatch = tx.description.toLowerCase().includes(query);
      const categoryMatch = tx.category.toLowerCase().includes(query);
      if (!descriptionMatch && !categoryMatch) {
        return false;
      }
    }

    return true;
  });
}

function renderFilterControls() {
  const availableCategories = getAvailableFilterCategories();
  if (filterState.category !== "all" && !availableCategories.includes(filterState.category)) {
    filterState.category = "all";
  }

  dom.typeFilterBtns.forEach((btn) => {
    const isActive = btn.dataset.typeFilter === filterState.type;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });

  if (dom.categoryFilterSelect) {
    const selectFragment = document.createDocumentFragment();
    const allOption = document.createElement("option");
    allOption.value = "all";
    allOption.textContent = "All categories";
    selectFragment.appendChild(allOption);

    availableCategories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      selectFragment.appendChild(option);
    });

    dom.categoryFilterSelect.replaceChildren(selectFragment);
    dom.categoryFilterSelect.value = filterState.category;
  }

  if (dom.categoryFilterPillsEl) {
    const pillsFragment = document.createDocumentFragment();
    const items = [{ value: "all", label: "All categories" }].concat(
      availableCategories.map((category) => ({ value: category, label: category }))
    );

    items.forEach(({ value, label }) => {
      const pill = document.createElement("button");
      pill.type = "button";
      const isActive = filterState.category === value;
      pill.className = `filter-pill${isActive ? " is-active" : ""}`;
      pill.dataset.category = value;
      pill.setAttribute("aria-pressed", String(isActive));
      pill.textContent = label;
      pillsFragment.appendChild(pill);
    });

    dom.categoryFilterPillsEl.replaceChildren(pillsFragment);
  }

  if (dom.clearFiltersBtn) {
    dom.clearFiltersBtn.hidden = !hasActiveFilters();
  }
}

function clearAllFilters({ focusSearch = false } = {}) {
  filterState.type = "all";
  filterState.category = "all";
  filterState.searchQuery = "";

  if (dom.searchInput) {
    dom.searchInput.value = "";
  }

  renderFilterControls();
  renderTransactions();

  if (focusSearch) {
    dom.searchInput?.focus();
  }
}

/* ==========================================================================
   Navigation Drawer
   ========================================================================== */

/**
 * Open or close the off-canvas navigation drawer on mobile screens.
 * @param {boolean} isOpen
 * @param {{ restoreFocus?: boolean }} [options]
 */
function setSidebarOpen(isOpen, { restoreFocus = false } = {}) {
  if (!dom.sidebar || !dom.sidebarBackdrop || !dom.sidebarOpenBtn) {
    return;
  }

  dom.sidebar.classList.toggle("is-open", isOpen);
  dom.sidebarBackdrop.classList.toggle("is-visible", isOpen);
  dom.sidebarBackdrop.hidden = !isOpen;
  dom.sidebarOpenBtn.setAttribute("aria-expanded", String(isOpen));
  syncBodyScrollLock();

  if (isOpen) {
    dom.sidebarCloseBtn?.focus();
  } else if (restoreFocus && dom.sidebarOpenBtn.offsetParent !== null) {
    dom.sidebarOpenBtn.focus();
  }
}

const VIEW_HEADERS = {
  overview: {
    eyebrow: "Personal Finance Dashboard",
    heading: "Welcome back to SpendWise",
    subtitle: "Here is a snapshot of your cash flow and recent spending.",
  },
  transactions: {
    eyebrow: "Transaction History",
    heading: "All Transactions",
    subtitle: "Filter, search, edit, or delete your saved income and expense entries.",
  },
  reports: {
    eyebrow: "Analytics & Insights",
    heading: "Financial Reports",
    subtitle: "Category breakdowns, savings rate, and month-by-month cash flow.",
  },
  settings: {
    eyebrow: "Application Preferences",
    heading: "Settings & Data",
    subtitle: "Review local storage status, export backups, or reset your data.",
  },
};

function setActiveView(viewName, { scrollToTransactions = false } = {}) {
  const validView = VIEW_HEADERS[viewName] ? viewName : "overview";
  activeView = validView;

  const showOverview = validView === "overview" || validView === "transactions";
  if (dom.overviewView) dom.overviewView.hidden = !showOverview;
  if (dom.reportsView) dom.reportsView.hidden = validView !== "reports";
  if (dom.settingsView) dom.settingsView.hidden = validView !== "settings";

  const headerCopy = VIEW_HEADERS[validView];
  if (dom.pageEyebrowEl) dom.pageEyebrowEl.textContent = headerCopy.eyebrow;
  if (dom.pageHeadingEl) dom.pageHeadingEl.textContent = headerCopy.heading;
  if (dom.pageSubtitleEl) dom.pageSubtitleEl.textContent = headerCopy.subtitle;

  dom.navLinks.forEach((link) => {
    const isMatch = link.dataset.navView === validView;
    link.classList.toggle("is-active", isMatch);
    if (isMatch) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  if (validView === "reports") {
    renderReports();
  } else if (validView === "settings") {
    renderSettings();
  }

  if (scrollToTransactions && validView === "transactions") {
    const txSection = document.getElementById("transactions");
    txSection?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }
}

function initNavigationDrawer() {
  if (!dom.sidebarOpenBtn || !dom.sidebarCloseBtn || !dom.sidebarBackdrop) {
    return;
  }

  dom.sidebarOpenBtn.addEventListener("click", () => setSidebarOpen(true));
  dom.sidebarCloseBtn.addEventListener("click", () =>
    setSidebarOpen(false, { restoreFocus: true })
  );
  dom.sidebarBackdrop.addEventListener("click", () =>
    setSidebarOpen(false, { restoreFocus: true })
  );

  dom.navLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const targetView = link.dataset.navView || "overview";
      setActiveView(targetView, { scrollToTransactions: targetView === "transactions" });
      setSidebarOpen(false);
    });
  });

  if (typeof window.matchMedia === "function") {
    const desktopQuery = window.matchMedia("(min-width: 961px)");
    const handleViewportChange = (event) => {
      if (event.matches && dom.sidebar?.classList.contains("is-open")) {
        setSidebarOpen(false);
      }
    };
    if (typeof desktopQuery.addEventListener === "function") {
      desktopQuery.addEventListener("change", handleViewportChange);
    }
  }
}

/* ==========================================================================
   Rendering
   ========================================================================== */

function formatDisplayDate(isoDate) {
  if (!isValidIsoDate(isoDate)) {
    return isoDate;
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  return dateFormatter.format(new Date(year, month - 1, day));
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createEmptyStateRow({ isFiltered }) {
  const tr = document.createElement("tr");
  tr.className = "empty-state-row";

  const td = document.createElement("td");
  td.className = "empty-state-cell";
  td.colSpan = 5;

  const wrapper = document.createElement("div");
  wrapper.className = "empty-state";

  const iconWrap = document.createElement("span");
  iconWrap.className = "empty-state-icon";
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.innerHTML = isFiltered
    ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>'
    : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>';

  const title = document.createElement("p");
  title.className = "empty-state-title";
  title.textContent = isFiltered ? "No matching transactions" : "No transactions yet";

  const text = document.createElement("p");
  text.className = "empty-state-text";
  text.textContent = isFiltered
    ? "No transactions match your current filter or search. Try adjusting them or clearing filters."
    : 'Click "Add Transaction" above to record your first income or expense.';

  wrapper.append(iconWrap, title, text);

  if (isFiltered) {
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "btn-secondary empty-state-action";
    resetBtn.dataset.action = "clear-filters";
    resetBtn.textContent = "Clear filters";
    wrapper.appendChild(resetBtn);
  }

  td.appendChild(wrapper);
  tr.appendChild(td);
  return tr;
}

function createActionButton({ action, label, ariaLabel, svgMarkup }) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `action-btn action-btn-${action}`;
  button.dataset.action = action;
  button.setAttribute("aria-label", ariaLabel);

  const icon = document.createElement("span");
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = svgMarkup;

  const text = document.createElement("span");
  text.textContent = label;

  button.append(icon, text);
  return button;
}

function createTransactionRow(tx) {
  const tr = document.createElement("tr");
  tr.dataset.transactionId = tx.id;
  const isIncome = tx.type === "income";
  const displayTitle = tx.description || tx.category;
  const formattedDate = formatDisplayDate(tx.date);
  const formattedAmount = formatInr(tx.amount);

  const titleTd = document.createElement("td");
  const titleCell = document.createElement("div");
  titleCell.className = "tx-title-cell";

  const badge = document.createElement("span");
  badge.className = `tx-badge ${isIncome ? "tx-badge-income" : "tx-badge-expense"}`;
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = isIncome ? "IN" : "EX";

  const textWrap = document.createElement("div");
  textWrap.className = "tx-text";
  const titleEl = document.createElement("div");
  titleEl.className = "tx-title";
  titleEl.textContent = displayTitle;

  const metaEl = document.createElement("div");
  metaEl.className = "tx-meta";
  metaEl.textContent = tx.description
    ? `${isIncome ? "Income" : "Expense"} \u2022 ${tx.category}`
    : `${isIncome ? "Income" : "Expense"} entry`;

  textWrap.append(titleEl, metaEl);
  titleCell.append(badge, textWrap);
  titleTd.appendChild(titleCell);

  const categoryTd = document.createElement("td");
  const categoryTag = document.createElement("span");
  categoryTag.className = "category-tag";
  categoryTag.textContent = tx.category;
  categoryTd.appendChild(categoryTag);

  const dateTd = document.createElement("td");
  dateTd.className = "tx-date";
  dateTd.textContent = formattedDate;

  const amountTd = document.createElement("td");
  amountTd.className = `col-amount ${isIncome ? "amount-income" : "amount-expense"}`;
  const sign = isIncome ? "+" : "-";
  amountTd.textContent = `${sign}${formattedAmount}`;

  const actionsTd = document.createElement("td");
  actionsTd.className = "col-actions";
  const actionsWrap = document.createElement("div");
  actionsWrap.className = "tx-actions";

  const editBtn = createActionButton({
    action: "edit",
    label: "Edit",
    ariaLabel: `Edit ${displayTitle} (${formattedAmount} on ${formattedDate})`,
    svgMarkup:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
  });

  const deleteBtn = createActionButton({
    action: "delete",
    label: "Delete",
    ariaLabel: `Delete ${displayTitle} (${formattedAmount} on ${formattedDate})`,
    svgMarkup:
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
  });

  actionsWrap.append(editBtn, deleteBtn);
  actionsTd.appendChild(actionsWrap);

  tr.append(titleTd, categoryTd, dateTd, amountTd, actionsTd);
  return tr;
}

function renderSummaryCards() {
  const { totalIncome, totalExpenses, balance, incomeCount, expenseCount } =
    calculateSummary(transactions);

  if (dom.totalIncomeEl) {
    dom.totalIncomeEl.textContent = formatInr(totalIncome);
  }
  if (dom.totalExpensesEl) {
    dom.totalExpensesEl.textContent = formatInr(totalExpenses);
  }
  if (dom.totalBalanceEl) {
    dom.totalBalanceEl.textContent = formatInr(balance);
    dom.totalBalanceEl.classList.toggle("amount-expense", balance < 0);
    dom.totalBalanceEl.classList.toggle("amount-balance", balance >= 0);
  }
  if (dom.incomeCountNoteEl) {
    dom.incomeCountNoteEl.textContent = `${incomeCount} income ${incomeCount === 1 ? "entry" : "entries"} this period`;
  }
  if (dom.expenseCountNoteEl) {
    dom.expenseCountNoteEl.textContent = `${expenseCount} expense ${expenseCount === 1 ? "entry" : "entries"} this period`;
  }
}

function renderTransactions() {
  if (!dom.transactionsListEl) {
    return;
  }

  const totalCount = transactions.length;
  const filteredTransactions = getFilteredTransactions();
  const visibleCount = filteredTransactions.length;
  const filtersApplied = hasActiveFilters();
  const fragment = document.createDocumentFragment();

  if (visibleCount === 0) {
    fragment.appendChild(
      createEmptyStateRow({ isFiltered: totalCount > 0 && filtersApplied })
    );
  } else {
    filteredTransactions.forEach((tx) => {
      fragment.appendChild(createTransactionRow(tx));
    });
  }

  dom.transactionsListEl.replaceChildren(fragment);

  if (dom.recordCountEl) {
    if (totalCount > 0 && filtersApplied) {
      dom.recordCountEl.textContent = `${visibleCount} of ${totalCount} ${totalCount === 1 ? "transaction" : "transactions"}`;
    } else {
      dom.recordCountEl.textContent = `${totalCount} ${totalCount === 1 ? "transaction" : "transactions"}`;
    }
  }

  if (dom.transactionsSubtitleEl) {
    if (totalCount === 0) {
      dom.transactionsSubtitleEl.textContent = "No transactions recorded yet";
    } else if (filtersApplied) {
      dom.transactionsSubtitleEl.textContent = `Showing ${visibleCount} matching ${visibleCount === 1 ? "entry" : "entries"} (filtered from ${totalCount} total)`;
    } else {
      dom.transactionsSubtitleEl.textContent = `Showing ${totalCount} recent ${totalCount === 1 ? "entry" : "entries"} across income and expenses`;
    }
  }
}

function refreshDashboard() {
  renderFilterControls();
  renderSummaryCards();
  renderTransactions();
  renderReports();
  renderSettings();
}

/* ==========================================================================
   Reports & Settings Rendering
   ========================================================================== */

const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
});

function formatMonthLabel(yearMonth) {
  const parts = yearMonth.split("-").map(Number);
  if (parts.length !== 2 || parts.some(Number.isNaN)) {
    return yearMonth;
  }
  return monthFormatter.format(new Date(parts[0], parts[1] - 1, 1));
}

function getCategoryBreakdown(txList, type) {
  const totalsPaise = new Map();
  const counts = new Map();
  let grandTotalPaise = 0;

  txList.forEach((tx) => {
    if (tx.type !== type) {
      return;
    }
    const paise = Math.round(tx.amount * 100);
    grandTotalPaise += paise;
    totalsPaise.set(tx.category, (totalsPaise.get(tx.category) || 0) + paise);
    counts.set(tx.category, (counts.get(tx.category) || 0) + 1);
  });

  const items = Array.from(totalsPaise.entries())
    .map(([category, paise]) => ({
      category,
      amount: paise / 100,
      count: counts.get(category) || 0,
      share: grandTotalPaise > 0 ? (paise / grandTotalPaise) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    items,
    totalAmount: grandTotalPaise / 100,
  };
}

function renderBreakdownList(containerEl, items, type) {
  if (!containerEl) {
    return;
  }

  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.className = "breakdown-empty";
    empty.textContent =
      type === "expense"
        ? "No expenses recorded for this period."
        : "No income recorded for this period.";
    containerEl.replaceChildren(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  items.forEach((item) => {
    const wrapper = document.createElement("div");
    wrapper.className = "breakdown-item";

    const topRow = document.createElement("div");
    topRow.className = "breakdown-row-top";

    const nameEl = document.createElement("span");
    nameEl.className = "breakdown-name";
    nameEl.textContent = item.category;

    const metaEl = document.createElement("span");
    metaEl.className = "breakdown-meta";
    metaEl.textContent = `${formatInr(item.amount)} (${item.share.toFixed(1)}%)`;

    topRow.append(nameEl, metaEl);

    const track = document.createElement("div");
    track.className = "breakdown-bar-track";
    const fill = document.createElement("div");
    fill.className = `breakdown-bar-fill ${type === "income" ? "breakdown-bar-income" : "breakdown-bar-expense"}`;
    fill.style.width = `${Math.max(item.share, 2).toFixed(1)}%`;
    track.appendChild(fill);

    const sub = document.createElement("span");
    sub.className = "breakdown-sub";
    sub.textContent = `${item.count} ${item.count === 1 ? "transaction" : "transactions"}`;

    wrapper.append(topRow, track, sub);
    fragment.appendChild(wrapper);
  });

  containerEl.replaceChildren(fragment);
}

function renderMonthlySummaryTable() {
  if (!dom.reportMonthlyBodyEl) {
    return;
  }

  const byMonth = new Map();
  transactions.forEach((tx) => {
    const ym = tx.date.slice(0, 7);
    if (!byMonth.has(ym)) {
      byMonth.set(ym, { incomePaise: 0, expensePaise: 0 });
    }
    const entry = byMonth.get(ym);
    const paise = Math.round(tx.amount * 100);
    if (tx.type === "income") {
      entry.incomePaise += paise;
    } else {
      entry.expensePaise += paise;
    }
  });

  const sortedMonths = Array.from(byMonth.entries()).sort((a, b) =>
    b[0].localeCompare(a[0])
  );

  const fragment = document.createDocumentFragment();
  sortedMonths.forEach(([ym, totals]) => {
    const tr = document.createElement("tr");
    const income = totals.incomePaise / 100;
    const expense = totals.expensePaise / 100;
    const net = (totals.incomePaise - totals.expensePaise) / 100;

    const monthTd = document.createElement("td");
    monthTd.className = "tx-title";
    monthTd.textContent = formatMonthLabel(ym);

    const incomeTd = document.createElement("td");
    incomeTd.className = "col-amount amount-income";
    incomeTd.textContent = `+${formatInr(income)}`;

    const expenseTd = document.createElement("td");
    expenseTd.className = "col-amount amount-expense";
    expenseTd.textContent = `-${formatInr(expense)}`;

    const netTd = document.createElement("td");
    netTd.className = `col-amount ${net < 0 ? "amount-expense" : "amount-income"}`;
    netTd.textContent = formatInr(net);

    tr.append(monthTd, incomeTd, expenseTd, netTd);
    fragment.appendChild(tr);
  });

  dom.reportMonthlyBodyEl.replaceChildren(fragment);
}

function renderReports() {
  if (!dom.reportsView) {
    return;
  }

  const months = Array.from(new Set(transactions.map((tx) => tx.date.slice(0, 7)))).sort(
    (a, b) => b.localeCompare(a)
  );

  if (activeReportPeriod !== "all" && !months.includes(activeReportPeriod)) {
    activeReportPeriod = "all";
  }

  if (dom.reportPeriodSelect) {
    const fragment = document.createDocumentFragment();
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All time";
    fragment.appendChild(allOpt);

    months.forEach((ym) => {
      const opt = document.createElement("option");
      opt.value = ym;
      opt.textContent = formatMonthLabel(ym);
      fragment.appendChild(opt);
    });

    dom.reportPeriodSelect.replaceChildren(fragment);
    dom.reportPeriodSelect.value = activeReportPeriod;
  }

  const periodTransactions =
    activeReportPeriod === "all"
      ? transactions
      : transactions.filter((tx) => tx.date.startsWith(activeReportPeriod));

  const hasData = periodTransactions.length > 0;
  if (dom.reportsEmptyState) dom.reportsEmptyState.hidden = hasData;
  if (dom.reportsContent) dom.reportsContent.hidden = !hasData;

  if (!hasData) {
    return;
  }

  const summary = calculateSummary(periodTransactions);
  const expenseBreakdown = getCategoryBreakdown(periodTransactions, "expense");
  const incomeBreakdown = getCategoryBreakdown(periodTransactions, "income");

  if (dom.reportNetFlowEl) {
    dom.reportNetFlowEl.textContent = formatInr(summary.balance);
    dom.reportNetFlowEl.classList.toggle("amount-expense", summary.balance < 0);
    dom.reportNetFlowEl.classList.toggle("amount-income", summary.balance > 0);
    dom.reportNetFlowEl.classList.toggle("amount-balance", summary.balance === 0);
  }
  if (dom.reportNetNoteEl) {
    dom.reportNetNoteEl.textContent = `${formatInr(summary.totalIncome)} in \u2022 ${formatInr(summary.totalExpenses)} out`;
  }

  if (dom.reportSavingsRateEl) {
    if (summary.totalIncome > 0) {
      const rate = (summary.balance / summary.totalIncome) * 100;
      dom.reportSavingsRateEl.textContent = `${rate.toFixed(1)}%`;
      dom.reportSavingsRateEl.classList.toggle("amount-income", rate >= 0);
      dom.reportSavingsRateEl.classList.toggle("amount-expense", rate < 0);
    } else {
      dom.reportSavingsRateEl.textContent = "\u2014";
      dom.reportSavingsRateEl.classList.remove("amount-income", "amount-expense");
    }
  }
  if (dom.reportSavingsNoteEl) {
    dom.reportSavingsNoteEl.textContent =
      summary.totalIncome > 0 ? "Percentage of income saved" : "Add income to calculate savings rate";
  }

  const avgExpense =
    summary.expenseCount > 0 ? summary.totalExpenses / summary.expenseCount : 0;
  if (dom.reportAvgExpenseEl) {
    dom.reportAvgExpenseEl.textContent = formatInr(avgExpense);
  }
  if (dom.reportAvgNoteEl) {
    dom.reportAvgNoteEl.textContent = `Across ${summary.expenseCount} expense ${summary.expenseCount === 1 ? "entry" : "entries"}`;
  }

  const topExpense = expenseBreakdown.items[0];
  if (dom.reportTopCategoryEl) {
    dom.reportTopCategoryEl.textContent = topExpense ? topExpense.category : "\u2014";
  }
  if (dom.reportTopCategoryAmountEl) {
    dom.reportTopCategoryAmountEl.textContent = topExpense
      ? `${formatInr(topExpense.amount)} (${topExpense.share.toFixed(1)}% of expenses)`
      : "No expenses recorded";
  }

  if (dom.reportExpenseBreakdownTotalEl) {
    dom.reportExpenseBreakdownTotalEl.textContent = `Total: ${formatInr(expenseBreakdown.totalAmount)}`;
  }
  if (dom.reportIncomeBreakdownTotalEl) {
    dom.reportIncomeBreakdownTotalEl.textContent = `Total: ${formatInr(incomeBreakdown.totalAmount)}`;
  }

  renderBreakdownList(dom.reportExpenseBreakdownEl, expenseBreakdown.items, "expense");
  renderBreakdownList(dom.reportIncomeBreakdownEl, incomeBreakdown.items, "income");
  renderMonthlySummaryTable();
}

function renderSettings() {
  if (dom.settingsTxCountEl) {
    const count = transactions.length;
    dom.settingsTxCountEl.textContent = `${count} ${count === 1 ? "transaction" : "transactions"}`;
  }
  if (dom.exportDataBtn) {
    dom.exportDataBtn.disabled = transactions.length === 0;
  }
  if (dom.clearAllDataBtn) {
    dom.clearAllDataBtn.disabled = transactions.length === 0;
  }
}

function handleExportJson() {
  if (transactions.length === 0) {
    showToast("No transactions available to export.", "error");
    return;
  }

  try {
    const payload = JSON.stringify(transactions, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spendwise-transactions-${getTodayIsoDate()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Exported transactions JSON backup.", "success");
  } catch (error) {
    console.warn("Export failed:", error);
    showToast("Unable to export transactions in this browser.", "error");
  }
}

function addTransaction(transactionData) {
  transactions = [transactionData, ...transactions];
  const saved = saveTransactions(transactions);
  refreshDashboard();
  return saved;
}

function updateTransaction(id, updatedData) {
  transactions = transactions.map((tx) =>
    tx.id === id ? { ...updatedData, id } : tx
  );
  const saved = saveTransactions(transactions);
  refreshDashboard();
  return saved;
}

function deleteTransaction(id) {
  transactions = transactions.filter((tx) => tx.id !== id);
  const saved = saveTransactions(transactions);
  refreshDashboard();
  return saved;
}

/* ==========================================================================
   Live Status & Error Feedback
   ========================================================================== */

function hideToast() {
  if (!dom.toastBanner) {
    return;
  }
  if (toastTimerId !== null) {
    window.clearTimeout(toastTimerId);
    toastTimerId = null;
  }
  dom.toastBanner.hidden = true;
  dom.toastBanner.classList.remove("is-success", "is-error");
}

function showToast(message, variant = "success") {
  if (!dom.toastBanner || !dom.toastMessageEl || !dom.toastIconEl) {
    return;
  }

  if (toastTimerId !== null) {
    window.clearTimeout(toastTimerId);
  }

  const isError = variant === "error";
  dom.toastBanner.setAttribute("role", isError ? "alert" : "status");
  dom.toastBanner.setAttribute("aria-live", isError ? "assertive" : "polite");
  dom.toastBanner.classList.toggle("is-error", isError);
  dom.toastBanner.classList.toggle("is-success", !isError);

  dom.toastIconEl.innerHTML = isError
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

  dom.toastMessageEl.textContent = message;
  dom.toastBanner.hidden = false;

  toastTimerId = window.setTimeout(() => {
    hideToast();
  }, 4500);
}

/* ==========================================================================
   Shared Modal Helpers (Focus Trapping & Scroll Lock)
   ========================================================================== */

function getFocusableElements(containerEl) {
  if (!containerEl) {
    return [];
  }
  return Array.from(
    containerEl.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null);
}

function trapFocus(event, containerEl) {
  const focusable = getFocusableElements(containerEl);
  if (focusable.length === 0) {
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function syncBodyScrollLock() {
  const modalOpen =
    (dom.modal && !dom.modal.hidden) ||
    (dom.deleteModal && !dom.deleteModal.hidden) ||
    Boolean(dom.sidebar?.classList.contains("is-open"));
  document.body.style.overflow = modalOpen ? "hidden" : "";
}

/* ==========================================================================
   Add / Edit Transaction Modal & Validation
   ========================================================================== */

function getSelectedTransactionType() {
  const checked = document.querySelector('#transaction-form input[name="type"]:checked');
  return checked ? checked.value : "expense";
}

function setSelectedTransactionType(type) {
  dom.typeRadios.forEach((radio) => {
    radio.checked = radio.value === type;
  });
}

function populateCategoryOptions(type, selectedValue = "") {
  if (!dom.categorySelect) {
    return;
  }

  const categories = [...(CATEGORIES_BY_TYPE[type] || [])];
  if (selectedValue && !categories.includes(selectedValue)) {
    categories.push(selectedValue);
  }

  const fragment = document.createDocumentFragment();

  const placeholderOption = document.createElement("option");
  placeholderOption.value = "";
  placeholderOption.textContent = "Select a category";
  fragment.appendChild(placeholderOption);

  categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    if (category === selectedValue) {
      option.selected = true;
    }
    fragment.appendChild(option);
  });

  dom.categorySelect.replaceChildren(fragment);
  dom.categorySelect.value = selectedValue;
}

function setFieldError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) {
    return;
  }
  const hasError = Boolean(message);
  inputEl.setAttribute("aria-invalid", hasError ? "true" : "false");
  errorEl.textContent = message;
  errorEl.hidden = !hasError;

  if (!hasError && dom.form && dom.formErrorSummary && !dom.formErrorSummary.hidden) {
    const remainingInvalid = dom.form.querySelector('[aria-invalid="true"]');
    if (!remainingInvalid) {
      dom.formErrorSummary.textContent = "";
      dom.formErrorSummary.hidden = true;
    }
  }
}

function clearValidationErrors() {
  setFieldError(dom.amountInput, dom.amountErrorEl, "");
  setFieldError(dom.dateInput, dom.dateErrorEl, "");
  setFieldError(dom.categorySelect, dom.categoryErrorEl, "");
  if (dom.formErrorSummary) {
    dom.formErrorSummary.textContent = "";
    dom.formErrorSummary.hidden = true;
  }
}

function setModalMode(mode) {
  const isEdit = mode === "edit";
  if (dom.modalTitleEl) {
    dom.modalTitleEl.textContent = isEdit ? "Edit Transaction" : "Add Transaction";
  }
  if (dom.modalSubtitleEl) {
    dom.modalSubtitleEl.textContent = isEdit
      ? "Update the details of this transaction."
      : "Record a new income or expense entry.";
  }
  if (dom.modalSubmitBtn) {
    dom.modalSubmitBtn.textContent = isEdit ? "Update Transaction" : "Save Transaction";
  }
}

function resetTransactionForm() {
  if (!dom.form) {
    return;
  }
  editingTransactionId = null;
  dom.form.reset();
  setModalMode("add");
  populateCategoryOptions(getSelectedTransactionType());
  if (dom.dateInput) {
    dom.dateInput.value = getTodayIsoDate();
  }
  clearValidationErrors();
}

function openTransactionModalForAdd(triggerEl = dom.addTransactionBtn) {
  if (!dom.modal) {
    return;
  }

  lastModalTriggerEl = triggerEl;
  resetTransactionForm();
  dom.modal.hidden = false;
  syncBodyScrollLock();
  dom.amountInput?.focus();
}

function openTransactionModalForEdit(transactionId, triggerEl) {
  if (!dom.modal || !dom.form) {
    return;
  }

  const tx = transactions.find((item) => item.id === transactionId);
  if (!tx) {
    return;
  }

  lastModalTriggerEl = triggerEl || null;
  clearValidationErrors();
  editingTransactionId = tx.id;
  setModalMode("edit");

  setSelectedTransactionType(tx.type);
  populateCategoryOptions(tx.type, tx.category);

  if (dom.amountInput) {
    dom.amountInput.value = tx.amount.toFixed(2);
  }
  if (dom.dateInput) {
    dom.dateInput.value = tx.date;
  }
  if (dom.descriptionInput) {
    dom.descriptionInput.value = tx.description;
  }

  dom.modal.hidden = false;
  syncBodyScrollLock();
  dom.amountInput?.focus();
}

function closeTransactionModal({ restoreFocus = true, focusTransactionId = null } = {}) {
  if (!dom.modal || dom.modal.hidden) {
    return;
  }

  const triggerToRestore = lastModalTriggerEl;
  dom.modal.hidden = true;
  resetTransactionForm();
  lastModalTriggerEl = null;
  syncBodyScrollLock();

  if (!restoreFocus) {
    return;
  }

  if (focusTransactionId) {
    const updatedEditBtn = dom.transactionsListEl?.querySelector(
      `tr[data-transaction-id="${CSS.escape(focusTransactionId)}"] .action-btn-edit`
    );
    if (updatedEditBtn) {
      updatedEditBtn.focus();
      return;
    }
  }

  if (triggerToRestore && triggerToRestore.isConnected) {
    triggerToRestore.focus();
  } else {
    dom.addTransactionBtn?.focus();
  }
}

function validateTransactionForm() {
  clearValidationErrors();

  const type = getSelectedTransactionType();
  const rawAmount = dom.amountInput?.value.trim() ?? "";
  const parsedAmount = Number(rawAmount);
  const roundedPaise = Math.round(parsedAmount * 100);
  const category = dom.categorySelect?.value.trim() ?? "";
  const dateValue = dom.dateInput?.value.trim() ?? "";

  let firstInvalidEl = null;
  const errorMessages = [];

  if (!rawAmount) {
    const msg = "Please enter an amount.";
    setFieldError(dom.amountInput, dom.amountErrorEl, msg);
    errorMessages.push(msg);
    firstInvalidEl = firstInvalidEl || dom.amountInput;
  } else if (!Number.isFinite(parsedAmount) || roundedPaise < 1) {
    const msg = "Amount must be at least \u20B90.01.";
    setFieldError(dom.amountInput, dom.amountErrorEl, msg);
    errorMessages.push(msg);
    firstInvalidEl = firstInvalidEl || dom.amountInput;
  }

  if (!dateValue || !isValidIsoDate(dateValue)) {
    const msg = "Please choose a valid transaction date.";
    setFieldError(dom.dateInput, dom.dateErrorEl, msg);
    errorMessages.push(msg);
    firstInvalidEl = firstInvalidEl || dom.dateInput;
  }

  const allowedCategories = CATEGORIES_BY_TYPE[type] || [];
  const isExistingEditCategory =
    editingTransactionId !== null &&
    Boolean(category) &&
    transactions.some((tx) => tx.id === editingTransactionId && tx.category === category);

  if (!category || (!allowedCategories.includes(category) && !isExistingEditCategory)) {
    const msg = `Please select a ${type} category.`;
    setFieldError(dom.categorySelect, dom.categoryErrorEl, msg);
    errorMessages.push(msg);
    firstInvalidEl = firstInvalidEl || dom.categorySelect;
  }

  if (errorMessages.length > 0) {
    if (dom.formErrorSummary) {
      dom.formErrorSummary.textContent =
        errorMessages.length === 1
          ? errorMessages[0]
          : `Please fix ${errorMessages.length} highlighted fields before saving.`;
      dom.formErrorSummary.hidden = false;
    }
    firstInvalidEl?.focus();
    return null;
  }

  const description = dom.descriptionInput?.value.trim() ?? "";

  return {
    type,
    amount: roundedPaise / 100,
    category,
    date: dateValue,
    description,
  };
}

function handleFormSubmit(event) {
  event.preventDefault();

  const validatedData = validateTransactionForm();
  if (!validatedData) {
    return;
  }

  if (editingTransactionId) {
    const editedId = editingTransactionId;
    const saved = updateTransaction(editedId, validatedData);
    closeTransactionModal({ focusTransactionId: editedId });

    const label = validatedData.description || validatedData.category;
    if (saved) {
      showToast(`Updated "${label}" (${formatInr(validatedData.amount)}).`, "success");
    } else {
      showToast(
        "Transaction updated for this session, but could not be saved to Local Storage.",
        "error"
      );
    }
  } else {
    const newTx = {
      id: generateTransactionId(),
      ...validatedData,
    };
    const saved = addTransaction(newTx);
    closeTransactionModal();

    const label = newTx.description || newTx.category;
    if (saved) {
      showToast(`Saved "${label}" (${formatInr(newTx.amount)}).`, "success");
    } else {
      showToast(
        "Transaction added for this session, but could not be saved to Local Storage.",
        "error"
      );
    }
  }
}

/* ==========================================================================
   Delete Confirmation Modal
   ========================================================================== */

function openDeleteModal(transactionId, triggerEl) {
  if (!dom.deleteModal) {
    return;
  }

  const tx = transactions.find((item) => item.id === transactionId);
  if (!tx) {
    return;
  }

  pendingClearAll = false;
  pendingDeleteId = tx.id;
  lastModalTriggerEl = triggerEl || null;

  if (dom.deleteModalTitleEl) {
    dom.deleteModalTitleEl.textContent = "Delete Transaction";
  }
  if (dom.deleteModalMessageEl) {
    dom.deleteModalMessageEl.textContent = "Are you sure you want to delete this transaction?";
  }
  if (dom.deleteConfirmBtn) {
    dom.deleteConfirmBtn.textContent = "Delete Transaction";
  }
  if (dom.deletePreviewEl) {
    const title = tx.description || tx.category;
    const sign = tx.type === "income" ? "+" : "-";
    dom.deletePreviewEl.textContent = `${title} (${sign}${formatInr(tx.amount)}) \u2022 ${formatDisplayDate(tx.date)}`;
  }

  dom.deleteModal.hidden = false;
  syncBodyScrollLock();
  dom.deleteCancelBtn?.focus();
}

function openClearAllModal(triggerEl) {
  if (!dom.deleteModal || transactions.length === 0) {
    return;
  }

  pendingClearAll = true;
  pendingDeleteId = null;
  lastModalTriggerEl = triggerEl || null;

  if (dom.deleteModalTitleEl) {
    dom.deleteModalTitleEl.textContent = "Clear All Transactions";
  }
  if (dom.deleteModalMessageEl) {
    dom.deleteModalMessageEl.textContent =
      "Are you sure you want to permanently remove all saved transactions from this browser?";
  }
  if (dom.deleteConfirmBtn) {
    dom.deleteConfirmBtn.textContent = "Clear All Data";
  }
  if (dom.deletePreviewEl) {
    const count = transactions.length;
    dom.deletePreviewEl.textContent = `${count} saved ${count === 1 ? "transaction" : "transactions"} will be permanently deleted.`;
  }

  dom.deleteModal.hidden = false;
  syncBodyScrollLock();
  dom.deleteCancelBtn?.focus();
}

function closeDeleteModal({ restoreFocus = true, nextFocusEl = null } = {}) {
  if (!dom.deleteModal || dom.deleteModal.hidden) {
    return;
  }

  const triggerToRestore = lastModalTriggerEl;
  dom.deleteModal.hidden = true;
  pendingDeleteId = null;
  pendingClearAll = false;
  lastModalTriggerEl = null;
  syncBodyScrollLock();

  if (!restoreFocus) {
    return;
  }

  if (nextFocusEl && nextFocusEl.isConnected) {
    nextFocusEl.focus();
  } else if (triggerToRestore && triggerToRestore.isConnected) {
    triggerToRestore.focus();
  } else {
    dom.addTransactionBtn?.focus();
  }
}

function handleConfirmDelete() {
  if (pendingClearAll) {
    transactions = [];
    const saved = saveTransactions(transactions);
    refreshDashboard();
    closeDeleteModal({ nextFocusEl: dom.addTransactionBtn });
    if (saved) {
      showToast("Cleared all saved transactions.", "success");
    } else {
      showToast("Cleared transactions for this session, but Local Storage failed to update.", "error");
    }
    return;
  }

  if (!pendingDeleteId) {
    closeDeleteModal();
    return;
  }

  const visibleBefore = getFilteredTransactions();
  const deletedIndex = visibleBefore.findIndex((tx) => tx.id === pendingDeleteId);
  const idToDelete = pendingDeleteId;
  const targetTx = transactions.find((tx) => tx.id === idToDelete);
  const targetLabel = targetTx ? targetTx.description || targetTx.category : "Transaction";

  const saved = deleteTransaction(idToDelete);

  let nextFocusEl = dom.addTransactionBtn;
  const remainingDeleteButtons = dom.transactionsListEl?.querySelectorAll(".action-btn-delete");
  if (remainingDeleteButtons && remainingDeleteButtons.length > 0) {
    const targetIndex = Math.min(Math.max(deletedIndex, 0), remainingDeleteButtons.length - 1);
    nextFocusEl = remainingDeleteButtons[targetIndex];
  }

  closeDeleteModal({ nextFocusEl });

  if (saved) {
    showToast(`Deleted "${targetLabel}".`, "success");
  } else {
    showToast(
      "Transaction removed for this session, but Local Storage could not be updated.",
      "error"
    );
  }
}

/* ==========================================================================
   Event Wiring
   ========================================================================== */

function handleGlobalKeydown(event) {
  if (dom.deleteModal && !dom.deleteModal.hidden) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeDeleteModal();
    } else if (event.key === "Tab") {
      trapFocus(event, dom.deleteModalDialog);
    }
    return;
  }

  if (dom.modal && !dom.modal.hidden) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeTransactionModal();
    } else if (event.key === "Tab") {
      trapFocus(event, dom.modalDialog);
    }
    return;
  }

  if (event.key === "Escape" && dom.sidebar?.classList.contains("is-open")) {
    event.preventDefault();
    setSidebarOpen(false, { restoreFocus: true });
  }
}

function initFiltersAndSearch() {
  dom.typeFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextType = btn.dataset.typeFilter || "all";
      if (filterState.type === nextType) {
        return;
      }
      filterState.type = nextType;
      renderFilterControls();
      renderTransactions();
    });
  });

  dom.categoryFilterSelect?.addEventListener("change", () => {
    filterState.category = dom.categoryFilterSelect.value || "all";
    renderFilterControls();
    renderTransactions();
  });

  dom.categoryFilterPillsEl?.addEventListener("click", (event) => {
    const pill = event.target.closest("button[data-category]");
    if (!pill) {
      return;
    }
    const nextCategory = pill.dataset.category || "all";
    if (filterState.category === nextCategory) {
      return;
    }
    filterState.category = nextCategory;
    renderFilterControls();
    renderTransactions();
  });

  dom.searchInput?.addEventListener("input", () => {
    filterState.searchQuery = dom.searchInput.value;
    if (dom.clearFiltersBtn) {
      dom.clearFiltersBtn.hidden = !hasActiveFilters();
    }
    renderTransactions();
  });

  dom.clearFiltersBtn?.addEventListener("click", () => {
    clearAllFilters({ focusSearch: true });
  });
}

function initTransactionModal() {
  if (!dom.addTransactionBtn || !dom.modal || !dom.form) {
    return;
  }

  populateCategoryOptions(getSelectedTransactionType());

  dom.addTransactionBtn.addEventListener("click", () => {
    openTransactionModalForAdd(dom.addTransactionBtn);
  });

  dom.modalCloseEls.forEach((el) => {
    el.addEventListener("click", () => closeTransactionModal());
  });

  dom.typeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      populateCategoryOptions(getSelectedTransactionType());
      setFieldError(dom.categorySelect, dom.categoryErrorEl, "");
    });
  });

  dom.amountInput?.addEventListener("input", () => {
    setFieldError(dom.amountInput, dom.amountErrorEl, "");
  });
  dom.dateInput?.addEventListener("input", () => {
    setFieldError(dom.dateInput, dom.dateErrorEl, "");
  });
  dom.categorySelect?.addEventListener("change", () => {
    setFieldError(dom.categorySelect, dom.categoryErrorEl, "");
  });

  dom.form.addEventListener("submit", handleFormSubmit);
}

function initTransactionActions() {
  dom.transactionsListEl?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) {
      return;
    }

    if (button.dataset.action === "clear-filters") {
      clearAllFilters({ focusSearch: true });
      return;
    }

    const row = button.closest("tr[data-transaction-id]");
    const transactionId = row?.dataset.transactionId;
    if (!transactionId) {
      return;
    }

    if (button.dataset.action === "edit") {
      openTransactionModalForEdit(transactionId, button);
    } else if (button.dataset.action === "delete") {
      openDeleteModal(transactionId, button);
    }
  });

  dom.deleteCancelEls.forEach((el) => {
    el.addEventListener("click", () => closeDeleteModal());
  });

  dom.deleteConfirmBtn?.addEventListener("click", handleConfirmDelete);
  dom.toastDismissBtn?.addEventListener("click", hideToast);

  dom.reportPeriodSelect?.addEventListener("change", () => {
    activeReportPeriod = dom.reportPeriodSelect.value || "all";
    renderReports();
  });
  dom.reportsAddBtn?.addEventListener("click", () => {
    openTransactionModalForAdd(dom.reportsAddBtn);
  });
  dom.exportDataBtn?.addEventListener("click", handleExportJson);
  dom.clearAllDataBtn?.addEventListener("click", () => {
    openClearAllModal(dom.clearAllDataBtn);
  });

  document.addEventListener("keydown", handleGlobalKeydown);
}

/* ==========================================================================
   Initialization
   ========================================================================== */

function init() {
  transactions = loadTransactions();
  initNavigationDrawer();
  initFiltersAndSearch();
  initTransactionModal();
  initTransactionActions();
  refreshDashboard();

  const initialHash = window.location?.hash?.replace("#", "");
  if (initialHash && VIEW_HEADERS[initialHash]) {
    setActiveView(initialHash);
  } else {
    setActiveView("overview");
  }

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      transactions = loadTransactions();
      refreshDashboard();
    }
  });
}

document.addEventListener("DOMContentLoaded", init);
