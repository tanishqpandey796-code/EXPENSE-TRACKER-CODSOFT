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
const NOTIFICATIONS_STORAGE_KEY = "spendwise_notifications_v1";
const PROFILE_STORAGE_KEY = "spendwise_profile_v1";
const ACCOUNTS_STORAGE_KEY = "spendwise_accounts_v1";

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

const DONUT_COLORS = ["#1e293b", "#f87171", "#fbbf24", "#3b82f6", "#38bdf8"];

const DEFAULT_LEGEND_CATEGORIES = [
  "Others",
  "Shopping",
  "Food & Dining",
  "Transportation",
  "Entertainment",
];

let transactions = [];
let notifications = [];
let userProfile = {
  name: "Tanishq Pandey",
  tagline: "",
  email: "",
  loggedIn: false,
  rememberMe: true,
};
let authMode = "signin";
let authTheme = "light";
let editingTransactionId = null;
let pendingDeleteId = null;
let pendingClearAll = false;
let lastModalTriggerEl = null;
let activeView = "overview";
let activeOverviewPeriod = "this-month";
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

const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
});

const fullMonthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
});

const dom = {
  sidebar: document.getElementById("sidebar"),
  sidebarOpenBtn: document.querySelector("[data-sidebar-open]"),
  sidebarCloseBtn: document.querySelector("[data-sidebar-close]"),
  sidebarBackdrop: document.querySelector("[data-sidebar-backdrop]"),
  navLinks: document.querySelectorAll(".nav-link"),
  sidebarPeriodLabelEl: document.getElementById("sidebar-period-label"),
  sidebarUserAvatarEl: document.getElementById("sidebar-user-avatar"),
  sidebarUserNameEl: document.getElementById("sidebar-user-name"),

  appShell: document.getElementById("app-shell"),
  loggedOutScreen: document.getElementById("logged-out-screen"),
  authHero: document.getElementById("auth-hero"),
  authHeroCanvas: document.getElementById("auth-hero-canvas"),
  authThemeToggleBtn: document.getElementById("auth-theme-toggle"),
  authThemeLabelEl: document.getElementById("auth-theme-label"),
  authHeadingEl: document.getElementById("auth-heading"),
  authSubtitleEl: document.getElementById("auth-subtitle"),
  authNameField: document.getElementById("auth-name-field"),
  authOptionsRow: document.getElementById("auth-options-row"),
  signinForm: document.getElementById("signin-form"),
  signinNameInput: document.getElementById("signin-name-input"),
  signinNameErrorEl: document.getElementById("signin-name-error"),
  signinEmailInput: document.getElementById("signin-email-input"),
  signinEmailErrorEl: document.getElementById("signin-email-error"),
  signinPasswordInput: document.getElementById("signin-password-input"),
  signinPasswordErrorEl: document.getElementById("signin-password-error"),
  togglePasswordBtn: document.getElementById("toggle-password-btn"),
  rememberMeCheckbox: document.getElementById("remember-me-checkbox"),
  forgotPasswordBtn: document.getElementById("forgot-password-btn"),
  authSubmitBtn: document.getElementById("auth-submit-btn"),
  googleSigninBtn: document.getElementById("google-signin-btn"),
  authSwitchPromptEl: document.getElementById("auth-switch-prompt"),
  authModeToggleBtn: document.getElementById("auth-mode-toggle"),

  globalSearchInput: document.getElementById("global-search"),
  notifWrapper: document.getElementById("notif-wrapper"),
  notificationsBtn: document.getElementById("notifications-btn"),
  notifDotEl: document.getElementById("notif-dot"),
  notificationsPanel: document.getElementById("notifications-panel"),
  notificationsEmptyEl: document.getElementById("notifications-empty"),
  notificationsListEl: document.getElementById("notifications-list"),
  clearNotificationsBtn: document.getElementById("clear-notifications-btn"),

  profileWrapper: document.getElementById("profile-wrapper"),
  profileAvatarBtn: document.getElementById("profile-avatar-btn"),
  profilePanel: document.getElementById("profile-panel"),
  profilePanelAvatarEl: document.getElementById("profile-panel-avatar"),
  profilePanelNameEl: document.getElementById("profile-panel-name"),
  profilePanelTaglineEl: document.getElementById("profile-panel-tagline"),
  editProfileBtn: document.getElementById("edit-profile-btn"),
  logoutBtn: document.getElementById("logout-btn"),

  profileModal: document.getElementById("profile-modal"),
  profileModalDialog: document.querySelector("#profile-modal .modal-dialog"),
  profileModalCloseEls: document.querySelectorAll("[data-profile-close]"),
  editProfileForm: document.getElementById("edit-profile-form"),
  editProfileNameInput: document.getElementById("edit-profile-name"),
  editProfileNameErrorEl: document.getElementById("edit-profile-name-error"),
  editProfileTaglineInput: document.getElementById("edit-profile-tagline"),

  pageHeadingEl: document.getElementById("page-heading"),
  pageSubtitleEl: document.getElementById("page-subtitle"),
  headerAddBtn: document.getElementById("header-add-btn"),
  openAddModalBtns: document.querySelectorAll("[data-open-add-modal]"),

  overviewView: document.getElementById("overview-view"),
  transactionsView: document.getElementById("transactions-view"),
  reportsView: document.getElementById("reports-view"),
  settingsView: document.getElementById("settings-view"),

  totalIncomeEl: document.getElementById("total-income"),
  totalExpensesEl: document.getElementById("total-expenses"),
  totalBalanceEl: document.getElementById("total-balance"),
  incomeTrendNoteEl: document.getElementById("income-trend-note"),
  expenseTrendNoteEl: document.getElementById("expense-trend-note"),
  balanceNoteEl: document.getElementById("balance-note"),

  periodTabBtns: document.querySelectorAll("[data-period-tab]"),
  donutSegmentsEl: document.getElementById("spending-donut-segments"),
  donutTotalSpentEl: document.getElementById("donut-total-spent"),
  spendingLegendEl: document.getElementById("spending-legend"),
  insightTitleEl: document.getElementById("insight-title"),
  insightSubtitleEl: document.getElementById("insight-subtitle"),

  viewAllBtn: document.getElementById("view-all-btn"),
  overviewEmptyState: document.getElementById("overview-empty-state"),
  overviewEmptyTitleEl: document.getElementById("overview-empty-title"),
  overviewEmptyTextEl: document.getElementById("overview-empty-text"),
  overviewTableWrap: document.getElementById("overview-table-wrap"),
  overviewTransactionsListEl: document.getElementById("overview-transactions-list"),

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
  settingsAccountNameEl: document.getElementById("settings-account-name"),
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

function getSortedTransactions(list = transactions) {
  return [...list].sort((a, b) => b.date.localeCompare(a.date));
}

function getMonthKeyOffset(offsetMonths = 0) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function getTransactionsForPeriod(periodKey) {
  if (periodKey === "all-time") {
    return transactions;
  }
  if (periodKey === "this-month") {
    const currentYm = getMonthKeyOffset(0);
    return transactions.filter((tx) => tx.date.startsWith(currentYm));
  }
  if (periodKey === "last-month") {
    const prevYm = getMonthKeyOffset(-1);
    return transactions.filter((tx) => tx.date.startsWith(prevYm));
  }
  if (periodKey === "last-3-months") {
    const validMonths = new Set([
      getMonthKeyOffset(0),
      getMonthKeyOffset(-1),
      getMonthKeyOffset(-2),
    ]);
    return transactions.filter((tx) => validMonths.has(tx.date.slice(0, 7)));
  }
  return transactions;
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

function syncSearchInputs(value) {
  if (dom.globalSearchInput && dom.globalSearchInput.value !== value) {
    dom.globalSearchInput.value = value;
  }
  if (dom.searchInput && dom.searchInput.value !== value) {
    dom.searchInput.value = value;
  }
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
  syncSearchInputs("");

  renderFilterControls();
  renderOverview();
  renderTransactions();

  if (focusSearch) {
    dom.searchInput?.focus();
  }
}

/* ==========================================================================
   Navigation & Views
   ========================================================================== */

const VIEW_HEADERS = {
  overview: {
    title: "Welcome back, Tanishq! \uD83D\uDC4B",
    subtitle: "Track your expenses, plan better, and achieve your goals.",
    showHeaderAdd: false,
  },
  transactions: {
    title: "All Transactions",
    subtitle: "Search, filter, edit, or manage your saved income and expenses.",
    showHeaderAdd: true,
  },
  reports: {
    title: "Financial Reports",
    subtitle: "Category breakdowns, savings rate, and month-by-month cash flow.",
    showHeaderAdd: true,
  },
  settings: {
    title: "Settings",
    subtitle: "Manage your account preferences and transaction history.",
    showHeaderAdd: false,
  },
};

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

function setActiveView(viewName) {
  const validView = VIEW_HEADERS[viewName] ? viewName : "overview";
  activeView = validView;

  if (dom.overviewView) dom.overviewView.hidden = validView !== "overview";
  if (dom.transactionsView) dom.transactionsView.hidden = validView !== "transactions";
  if (dom.reportsView) dom.reportsView.hidden = validView !== "reports";
  if (dom.settingsView) dom.settingsView.hidden = validView !== "settings";

  const headerConfig = VIEW_HEADERS[validView];
  if (dom.pageHeadingEl) {
    dom.pageHeadingEl.textContent =
      validView === "overview"
        ? `Welcome back, ${getFirstName(userProfile.name)}! \uD83D\uDC4B`
        : headerConfig.title;
  }
  if (dom.pageSubtitleEl) dom.pageSubtitleEl.textContent = headerConfig.subtitle;
  if (dom.headerAddBtn) dom.headerAddBtn.hidden = !headerConfig.showHeaderAdd;

  dom.navLinks.forEach((link) => {
    const isMatch = link.dataset.navView === validView;
    link.classList.toggle("is-active", isMatch);
    if (isMatch) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  if (validView === "overview") {
    renderOverview();
  } else if (validView === "transactions") {
    renderFilterControls();
    renderTransactions();
  } else if (validView === "reports") {
    renderReports();
  } else if (validView === "settings") {
    renderSettings();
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
      setActiveView(targetView);
      setSidebarOpen(false);
    });
  });

  document.querySelector('[data-nav-view="overview"].brand')?.addEventListener("click", (event) => {
    event.preventDefault();
    setActiveView("overview");
    setSidebarOpen(false);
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
   Date & Row Rendering Helpers
   ========================================================================== */

function formatDisplayDate(isoDate) {
  if (!isValidIsoDate(isoDate)) {
    return isoDate;
  }
  const [year, month, day] = isoDate.split("-").map(Number);
  return dateFormatter.format(new Date(year, month - 1, day));
}

function formatMonthLabel(yearMonth) {
  const parts = yearMonth.split("-").map(Number);
  if (parts.length !== 2 || parts.some(Number.isNaN)) {
    return yearMonth;
  }
  return monthFormatter.format(new Date(parts[0], parts[1] - 1, 1));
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
  title.textContent = isFiltered ? "No matching transactions" : "No transactions found";

  const text = document.createElement("p");
  text.className = "empty-state-text";
  text.textContent = isFiltered
    ? "No transactions match your current filter or search."
    : "Your transactions will appear here once you add some.";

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

/* ==========================================================================
   Overview: Summary Cards, Spending Donut, Insights & Recent Rows
   ========================================================================== */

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

function buildTrendText(currentVal, prevVal, arrowChar) {
  if (prevVal <= 0) {
    if (currentVal > 0) {
      return `${arrowChar} 100% from last month`;
    }
    return `${arrowChar} 0% from last month`;
  }
  const deltaPct = Math.round(((currentVal - prevVal) / prevVal) * 100);
  const absPct = Math.abs(deltaPct);
  const dirArrow = deltaPct >= 0 ? "\u2191" : "\u2193";
  return `${dirArrow} ${absPct}% from last month`;
}

function renderSummaryCards() {
  const periodTx = getTransactionsForPeriod(activeOverviewPeriod);
  const summary = calculateSummary(periodTx);
  const allTimeSummary = calculateSummary(transactions);

  const thisMonthSummary = calculateSummary(getTransactionsForPeriod("this-month"));
  const lastMonthSummary = calculateSummary(getTransactionsForPeriod("last-month"));

  if (dom.totalIncomeEl) {
    dom.totalIncomeEl.textContent = formatInr(summary.totalIncome);
  }
  if (dom.totalExpensesEl) {
    dom.totalExpensesEl.textContent = formatInr(summary.totalExpenses);
  }
  if (dom.totalBalanceEl) {
    dom.totalBalanceEl.textContent = formatInr(allTimeSummary.balance);
    dom.totalBalanceEl.classList.toggle("amount-expense", allTimeSummary.balance < 0);
  }

  if (dom.incomeTrendNoteEl) {
    dom.incomeTrendNoteEl.textContent =
      activeOverviewPeriod === "this-month"
        ? buildTrendText(thisMonthSummary.totalIncome, lastMonthSummary.totalIncome, "\u2191")
        : `${summary.incomeCount} income ${summary.incomeCount === 1 ? "entry" : "entries"}`;
  }

  if (dom.expenseTrendNoteEl) {
    dom.expenseTrendNoteEl.textContent =
      activeOverviewPeriod === "this-month"
        ? buildTrendText(thisMonthSummary.totalExpenses, lastMonthSummary.totalExpenses, "\u2193")
        : `${summary.expenseCount} expense ${summary.expenseCount === 1 ? "entry" : "entries"}`;
  }

  if (dom.balanceNoteEl) {
    dom.balanceNoteEl.textContent =
      allTimeSummary.balance < 0
        ? "Expenses exceed total income"
        : "Total remaining balance";
  }
}

function renderSpendingOverview() {
  const periodTx = getTransactionsForPeriod(activeOverviewPeriod);
  const { items, totalAmount } = getCategoryBreakdown(periodTx, "expense");

  dom.periodTabBtns.forEach((btn) => {
    const isActive = btn.dataset.periodTab === activeOverviewPeriod;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });

  if (dom.donutTotalSpentEl) {
    dom.donutTotalSpentEl.textContent = formatInr(totalAmount);
  }

  // Group into max 5 slices for clean donut & legend display
  let displaySlices = [];
  if (items.length === 0) {
    displaySlices = DEFAULT_LEGEND_CATEGORIES.map((category, idx) => ({
      category,
      amount: 0,
      share: 0,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }));
  } else if (items.length <= 5) {
    displaySlices = items.map((item, idx) => ({
      ...item,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    }));
  } else {
    const topFour = items.slice(0, 4).map((item, idx) => ({
      ...item,
      color: DONUT_COLORS[idx],
    }));
    const rest = items.slice(4);
    const otherPaise = rest.reduce((acc, cur) => acc + Math.round(cur.amount * 100), 0);
    const totalPaise = Math.round(totalAmount * 100);
    topFour.push({
      category: "Others",
      amount: otherPaise / 100,
      share: totalPaise > 0 ? (otherPaise / totalPaise) * 100 : 0,
      color: DONUT_COLORS[4],
    });
    displaySlices = topFour;
  }

  // Draw SVG Donut Rings
  if (dom.donutSegmentsEl) {
    const radius = 66;
    const circumference = 2 * Math.PI * radius;
    const svgNS = "http://www.w3.org/2000/svg";
    const frag = document.createDocumentFragment();

    if (totalAmount <= 0) {
      // Soft two-tone empty ring matching reference screenshot
      const segA = document.createElementNS(svgNS, "circle");
      segA.setAttribute("cx", "90");
      segA.setAttribute("cy", "90");
      segA.setAttribute("r", String(radius));
      segA.setAttribute("fill", "none");
      segA.setAttribute("stroke", "#608fe6");
      segA.setAttribute("stroke-width", "22");
      segA.setAttribute("stroke-dasharray", `${(circumference * 0.48).toFixed(2)} ${circumference.toFixed(2)}`);

      const segB = document.createElementNS(svgNS, "circle");
      segB.setAttribute("cx", "90");
      segB.setAttribute("cy", "90");
      segB.setAttribute("r", String(radius));
      segB.setAttribute("fill", "none");
      segB.setAttribute("stroke", "#a5c0f3");
      segB.setAttribute("stroke-width", "22");
      segB.setAttribute("stroke-dasharray", `${(circumference * 0.52).toFixed(2)} ${circumference.toFixed(2)}`);
      segB.setAttribute("stroke-dashoffset", `${(-circumference * 0.48).toFixed(2)}`);

      frag.append(segB, segA);
    } else {
      let accumulatedOffset = 0;
      displaySlices.forEach((slice) => {
        if (slice.amount <= 0) {
          return;
        }
        const segLen = (slice.share / 100) * circumference;
        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("class", "donut-segment");
        circle.setAttribute("cx", "90");
        circle.setAttribute("cy", "90");
        circle.setAttribute("r", String(radius));
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", slice.color);
        circle.setAttribute("stroke-width", "22");
        circle.setAttribute("stroke-dasharray", `${segLen.toFixed(2)} ${circumference.toFixed(2)}`);
        circle.setAttribute("stroke-dashoffset", `${(-accumulatedOffset).toFixed(2)}`);
        accumulatedOffset += segLen;
        frag.appendChild(circle);
      });
    }

    dom.donutSegmentsEl.replaceChildren(frag);
  }

  // Render Legend
  if (dom.spendingLegendEl) {
    const legendFrag = document.createDocumentFragment();
    displaySlices.forEach((slice) => {
      const li = document.createElement("li");
      li.className = "legend-row";

      const nameWrap = document.createElement("span");
      nameWrap.className = "legend-name-wrap";

      const dot = document.createElement("span");
      dot.className = "legend-dot";
      dot.style.backgroundColor = slice.color;
      dot.setAttribute("aria-hidden", "true");

      const name = document.createElement("span");
      name.className = "legend-name";
      name.textContent = slice.category;

      nameWrap.append(dot, name);

      const amt = document.createElement("span");
      amt.className = "legend-amount";
      amt.textContent = formatInr(slice.amount);

      const pct = document.createElement("span");
      pct.className = "legend-pct";
      pct.textContent = `${Math.round(slice.share)}%`;

      li.append(nameWrap, amt, pct);
      legendFrag.appendChild(li);
    });
    dom.spendingLegendEl.replaceChildren(legendFrag);
  }

  // Smart Insight Box Copy
  if (dom.insightTitleEl && dom.insightSubtitleEl) {
    if (totalAmount <= 0) {
      dom.insightTitleEl.textContent = "Start tracking your expenses!";
      dom.insightSubtitleEl.textContent =
        "Add your first transaction to see insights and smart suggestions.";
    } else {
      const top = items[0];
      dom.insightTitleEl.textContent = `Top category: ${top.category}`;
      dom.insightSubtitleEl.textContent = `${top.category} accounts for ${top.share.toFixed(1)}% (${formatInr(top.amount)}) of your spending in this period.`;
    }
  }
}

function renderOverviewRecentTransactions() {
  if (!dom.overviewEmptyState || !dom.overviewTableWrap || !dom.overviewTransactionsListEl) {
    return;
  }

  const query = filterState.searchQuery.trim().toLowerCase();
  const matching = getSortedTransactions().filter((tx) => {
    if (!query) {
      return true;
    }
    return (
      tx.description.toLowerCase().includes(query) ||
      tx.category.toLowerCase().includes(query)
    );
  });

  const recentSlice = matching.slice(0, 5);
  if (recentSlice.length === 0) {
    dom.overviewEmptyState.hidden = false;
    dom.overviewTableWrap.hidden = true;
    if (dom.overviewEmptyTitleEl && dom.overviewEmptyTextEl) {
      if (transactions.length > 0 && query) {
        dom.overviewEmptyTitleEl.textContent = "No matching transactions";
        dom.overviewEmptyTextEl.textContent = `No entries match "${filterState.searchQuery.trim()}".`;
      } else {
        dom.overviewEmptyTitleEl.textContent = "No transactions found";
        dom.overviewEmptyTextEl.textContent = "Your transactions will appear here once you add some.";
      }
    }
    return;
  }

  const fragment = document.createDocumentFragment();
  recentSlice.forEach((tx) => {
    fragment.appendChild(createTransactionRow(tx));
  });
  dom.overviewTransactionsListEl.replaceChildren(fragment);
  dom.overviewEmptyState.hidden = true;
  dom.overviewTableWrap.hidden = false;
}

function renderOverview() {
  renderSummaryCards();
  renderSpendingOverview();
  renderOverviewRecentTransactions();
}

/* ==========================================================================
   Full Transactions View
   ========================================================================== */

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

/* ==========================================================================
   Reports & Settings Views
   ========================================================================== */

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
  if (dom.clearAllDataBtn) {
    dom.clearAllDataBtn.disabled = transactions.length === 0;
  }
}

/* ==========================================================================
   Notifications State & Popover
   ========================================================================== */

function loadNotifications() {
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item) => item && typeof item.title === "string")
      .slice(0, 15)
      .map((item) => ({
        id: typeof item.id === "string" ? item.id : generateTransactionId(),
        kind: item.kind === "income" || item.kind === "expense" ? item.kind : "info",
        title: item.title,
        detail: typeof item.detail === "string" ? item.detail : "",
        unread: Boolean(item.unread),
      }));
  } catch (error) {
    console.warn("Unable to load notifications:", error);
    return [];
  }
}

function saveNotifications(list) {
  try {
    window.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
  } catch (error) {
    console.warn("Unable to save notifications:", error);
  }
}

function renderNotifications({ highlightUnread = false } = {}) {
  const unreadCount = notifications.filter((n) => n.unread).length;
  if (dom.notifDotEl) {
    dom.notifDotEl.hidden = unreadCount === 0;
  }

  if (!dom.notificationsEmptyEl || !dom.notificationsListEl || !dom.clearNotificationsBtn) {
    return;
  }

  const hasItems = notifications.length > 0;
  dom.notificationsEmptyEl.hidden = hasItems;
  dom.notificationsListEl.hidden = !hasItems;
  dom.clearNotificationsBtn.hidden = !hasItems;

  if (!hasItems) {
    dom.notificationsListEl.replaceChildren();
    return;
  }

  const fragment = document.createDocumentFragment();
  notifications.forEach((item) => {
    const li = document.createElement("li");
    li.className = `notif-item${highlightUnread && item.unread ? " is-unread" : ""}`;

    const badge = document.createElement("span");
    badge.className = `notif-item-badge ${
      item.kind === "income"
        ? "notif-badge-income"
        : item.kind === "expense"
          ? "notif-badge-expense"
          : "notif-badge-info"
    }`;
    badge.setAttribute("aria-hidden", "true");
    badge.innerHTML =
      item.kind === "income"
        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>'
        : item.kind === "expense"
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';

    const body = document.createElement("div");
    body.className = "notif-item-body";

    const title = document.createElement("p");
    title.className = "notif-item-title";
    title.textContent = item.title;

    const meta = document.createElement("p");
    meta.className = "notif-item-meta";
    meta.textContent = item.detail;

    body.append(title, meta);
    li.append(badge, body);
    fragment.appendChild(li);
  });

  dom.notificationsListEl.replaceChildren(fragment);
}

function pushNotification({ kind = "info", title, detail }) {
  const entry = {
    id: generateTransactionId(),
    kind,
    title,
    detail,
    unread: true,
  };
  notifications = [entry, ...notifications].slice(0, 15);
  saveNotifications(notifications);
  renderNotifications();
}

function setNotificationsPanelOpen(isOpen, { restoreFocus = false } = {}) {
  if (!dom.notificationsPanel || !dom.notificationsBtn) {
    return;
  }

  dom.notificationsPanel.hidden = !isOpen;
  dom.notificationsBtn.setAttribute("aria-expanded", String(isOpen));

  if (isOpen) {
    setProfilePanelOpen(false);
    renderNotifications({ highlightUnread: true });
    if (notifications.some((n) => n.unread)) {
      notifications = notifications.map((n) => ({ ...n, unread: false }));
      saveNotifications(notifications);
      if (dom.notifDotEl) {
        dom.notifDotEl.hidden = true;
      }
    }
  } else if (restoreFocus) {
    dom.notificationsBtn.focus();
  }
}

function clearAllNotifications() {
  notifications = [];
  saveNotifications(notifications);
  renderNotifications();
}

/* ==========================================================================
   User Profile & Session (Logout / Sign In)
   ========================================================================== */

function loadUserProfile() {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      return {
        name: "Tanishq Pandey",
        tagline: "",
        email: "",
        loggedIn: false,
        rememberMe: true,
      };
    }
    const parsed = JSON.parse(raw);
    const name =
      parsed && typeof parsed.name === "string" && parsed.name.trim()
        ? parsed.name.trim()
        : "Tanishq Pandey";
    const tagline =
      parsed && typeof parsed.tagline === "string" ? parsed.tagline.trim() : "";
    const email =
      parsed && typeof parsed.email === "string" ? parsed.email.trim() : "";
    const rememberMe =
      parsed && typeof parsed.rememberMe === "boolean" ? parsed.rememberMe : true;
    const loggedIn =
      rememberMe && parsed && typeof parsed.loggedIn === "boolean"
        ? parsed.loggedIn
        : false;
    return { name, tagline, email, loggedIn, rememberMe };
  } catch (error) {
    console.warn("Unable to load profile:", error);
    return {
      name: "Tanishq Pandey",
      tagline: "",
      email: "",
      loggedIn: false,
      rememberMe: true,
    };
  }
}

function saveUserProfile(profile) {
  try {
    const persisted = profile.rememberMe
      ? profile
      : { ...profile, loggedIn: false };
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(persisted));
  } catch (error) {
    console.warn("Unable to save profile:", error);
  }
}

function loadAccounts() {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("Unable to load accounts:", error);
    return [];
  }
}

function saveAccounts(list) {
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(list));
  } catch (error) {
    console.warn("Unable to save accounts:", error);
  }
}

function deriveNameFromEmail(email) {
  const localPart = String(email || "").split("@")[0] || "User";
  const cleaned = localPart.replace(/[._-]+/g, " ").trim();
  return cleaned || "User";
}

function setAuthFieldError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) {
    return;
  }
  const hasError = Boolean(message);
  inputEl.setAttribute("aria-invalid", hasError ? "true" : "false");
  errorEl.textContent = message;
  errorEl.hidden = !hasError;
}

function clearAuthErrors() {
  setAuthFieldError(dom.signinNameInput, dom.signinNameErrorEl, "");
  setAuthFieldError(dom.signinEmailInput, dom.signinEmailErrorEl, "");
  setAuthFieldError(dom.signinPasswordInput, dom.signinPasswordErrorEl, "");
}

function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "signin";
  const isSignup = authMode === "signup";

  if (dom.authNameField) dom.authNameField.hidden = !isSignup;
  if (dom.authOptionsRow) dom.authOptionsRow.hidden = isSignup;
  if (dom.authHeadingEl) {
    dom.authHeadingEl.textContent = isSignup ? "Create Account" : "Welcome Back!";
  }
  if (dom.authSubtitleEl) {
    dom.authSubtitleEl.textContent = isSignup
      ? "Start tracking your finances with SpendWise"
      : "Sign in to your SpendWise account";
  }
  if (dom.authSubmitBtn) {
    const labelSpan = dom.authSubmitBtn.querySelector("span");
    if (labelSpan) {
      labelSpan.textContent = isSignup ? "Create Account" : "Sign In";
    }
  }
  if (dom.authSwitchPromptEl) {
    dom.authSwitchPromptEl.textContent = isSignup
      ? "Already have an account?"
      : "Don't have an account?";
  }
  if (dom.authModeToggleBtn) {
    dom.authModeToggleBtn.textContent = isSignup ? "Sign In" : "Sign Up";
  }

  clearAuthErrors();
}

function togglePasswordVisibility() {
  if (!dom.signinPasswordInput || !dom.togglePasswordBtn) {
    return;
  }
  const isCurrentlyPassword = dom.signinPasswordInput.type === "password";
  dom.signinPasswordInput.type = isCurrentlyPassword ? "text" : "password";
  dom.togglePasswordBtn.setAttribute("aria-pressed", String(isCurrentlyPassword));
  dom.togglePasswordBtn.setAttribute(
    "aria-label",
    isCurrentlyPassword ? "Hide password" : "Show password"
  );
  dom.togglePasswordBtn.innerHTML = isCurrentlyPassword
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>';
}

function toggleAuthTheme() {
  authTheme = authTheme === "light" ? "dark" : "light";
  if (dom.loggedOutScreen) {
    dom.loggedOutScreen.setAttribute("data-auth-theme", authTheme);
  }
  if (dom.authThemeLabelEl) {
    dom.authThemeLabelEl.textContent = authTheme === "dark" ? "Dark Mode" : "Light Mode";
  }
}

function getInitials(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getFirstName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  return parts[0] || "User";
}

function renderUserProfile() {
  const initials = getInitials(userProfile.name);

  if (dom.profileAvatarBtn) dom.profileAvatarBtn.textContent = initials;
  if (dom.profilePanelAvatarEl) dom.profilePanelAvatarEl.textContent = initials;
  if (dom.profilePanelNameEl) dom.profilePanelNameEl.textContent = userProfile.name;
  if (dom.profilePanelTaglineEl) {
    const hasTagline = Boolean(userProfile.tagline);
    dom.profilePanelTaglineEl.textContent = userProfile.tagline;
    dom.profilePanelTaglineEl.hidden = !hasTagline;
  }
  if (dom.sidebarUserAvatarEl) dom.sidebarUserAvatarEl.textContent = initials;
  if (dom.sidebarUserNameEl) dom.sidebarUserNameEl.textContent = userProfile.name;
  if (dom.settingsAccountNameEl) dom.settingsAccountNameEl.textContent = userProfile.name;

  if (activeView === "overview" && dom.pageHeadingEl) {
    dom.pageHeadingEl.textContent = `Welcome back, ${getFirstName(userProfile.name)}! \uD83D\uDC4B`;
  }
}

let authHero3dController = null;

function syncAuthScreen() {
  const isLoggedIn = Boolean(userProfile.loggedIn);
  if (dom.appShell) dom.appShell.hidden = !isLoggedIn;
  if (dom.loggedOutScreen) dom.loggedOutScreen.hidden = isLoggedIn;

  if (authHero3dController) {
    if (isLoggedIn) {
      authHero3dController.stop();
    } else {
      authHero3dController.start();
    }
  }
}

/* ==========================================================================
   Login Hero 3D Volumetric Finance Canvas & Parallax Tilt
   ========================================================================== */

function initAuthHero3D() {
  const canvas = dom.authHeroCanvas;
  const hero = dom.authHero;
  if (!canvas || !hero || typeof canvas.getContext !== "function") {
    return null;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  const reducedMotionQuery =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false };

  let width = 0;
  let height = 0;
  let rafId = null;
  let time = 0;
  let targetCamX = 0;
  let targetCamY = 0;
  let camX = 0;
  let camY = 0;

  // Ambient 3D depth glow orbs (no wireframe/grid)
  const glowOrbs = [
    { x: -120, y: -150, z: 220, radius: 135, color: [37, 99, 235], alpha: 0.22, speed: 0.55, phase: 0.3 },
    { x: 130, y: 120, z: 180, radius: 150, color: [56, 189, 248], alpha: 0.16, speed: 0.45, phase: 1.9 },
    { x: 95, y: -85, z: 260, radius: 110, color: [245, 158, 11], alpha: 0.1, speed: 0.65, phase: 3.4 },
  ];

  // Volumetric 3D tumbling coins & frosted glass tokens
  const coins = [
    { x: 135, y: -145, z: 140, radius: 22, kind: "gold", rotSpeed: 1.15, bobAmp: 10, phase: 0.4, tilt: 0.32 },
    { x: -135, y: 155, z: 195, radius: 18, kind: "glass", rotSpeed: 0.9, bobAmp: 8, phase: 1.7, tilt: -0.28 },
    { x: 165, y: -10, z: 250, radius: 15, kind: "emerald", rotSpeed: 1.35, bobAmp: 7, phase: 2.8, tilt: 0.24 },
    { x: 20, y: -195, z: 290, radius: 13, kind: "gold", rotSpeed: 0.85, bobAmp: 6, phase: 4.1, tilt: -0.2 },
    { x: -55, y: 190, z: 150, radius: 20, kind: "glass", rotSpeed: 1.05, bobAmp: 9, phase: 5.0, tilt: 0.36 },
    { x: 75, y: 170, z: 310, radius: 12, kind: "emerald", rotSpeed: 1.2, bobAmp: 6, phase: 2.2, tilt: -0.3 },
  ];

  // Floating 3D extruded glass bar prisms in background depth
  const prisms = [
    { x: 145, y: -65, z: 230, w: 18, h: 46, depth: 9, phase: 0.2, hue: "blue" },
    { x: 170, y: -52, z: 210, w: 18, h: 64, depth: 9, phase: 1.1, hue: "cyan" },
    { x: 195, y: -40, z: 192, w: 18, h: 82, depth: 9, phase: 2.0, hue: "emerald" },
    { x: -145, y: 80, z: 280, w: 16, h: 42, depth: 8, phase: 2.9, hue: "blue" },
    { x: -122, y: 92, z: 265, w: 16, h: 56, depth: 8, phase: 3.7, hue: "cyan" },
  ];

  // Soft rising upward wealth sparkles
  const sparkles = Array.from({ length: 16 }, (_, i) => ({
    x: ((i * 79) % 320) - 160,
    y: ((i * 53) % 300) - 150,
    z: 90 + ((i * 41) % 240),
    speedY: 0.22 + (i % 4) * 0.08,
    size: 2 + (i % 3) * 1.2,
    gold: i % 4 === 0,
    phase: i * 0.85,
  }));

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = hero.clientWidth || 440;
    height = hero.clientHeight || 620;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project3D(x, y, z) {
    const focal = 360;
    const safeZ = Math.max(25, focal + z);
    const scale = focal / safeZ;
    return {
      px: width * 0.54 + (x - camX * 36) * scale,
      py: height * 0.54 + (y - camY * 28) * scale,
      scale,
    };
  }

  function drawGlowOrbs() {
    glowOrbs.forEach((orb) => {
      const floatX = Math.sin(time * orb.speed + orb.phase) * 18;
      const floatY = Math.cos(time * orb.speed * 0.85 + orb.phase) * 14;
      const { px, py, scale } = project3D(orb.x + floatX, orb.y + floatY, orb.z);
      const r = orb.radius * scale;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
      const [cr, cg, cb] = orb.color;
      grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${orb.alpha})`);
      grad.addColorStop(0.55, `rgba(${cr}, ${cg}, ${cb}, ${(orb.alpha * 0.35).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawCashflowRibbon() {
    // Smooth volumetric 3D aurora cashflow wave (solid gradient fill, zero grid lines)
    const steps = 28;
    const baseY = height * 0.78;
    const wavePoints = [];

    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const wx = t * (width + 40) - 20;
      const wy =
        baseY -
        t * height * 0.36 +
        Math.sin(t * 5.2 - time * 1.35) * 18 +
        Math.cos(t * 3.1 + time * 0.8) * 9 -
        camY * 14 * t;
      wavePoints.push({ x: wx, y: wy });
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(wavePoints[0].x, wavePoints[0].y);
    for (let i = 1; i < wavePoints.length; i += 1) {
      const prev = wavePoints[i - 1];
      const curr = wavePoints[i];
      const cx = (prev.x + curr.x) * 0.5;
      const cy = (prev.y + curr.y) * 0.5;
      ctx.quadraticCurveTo(prev.x, prev.y, cx, cy);
    }
    const last = wavePoints[wavePoints.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.lineTo(width + 20, height + 20);
    ctx.lineTo(-20, height + 20);
    ctx.closePath();

    const fillGrad = ctx.createLinearGradient(0, baseY - height * 0.42, width, height);
    fillGrad.addColorStop(0, "rgba(37, 99, 235, 0.03)");
    fillGrad.addColorStop(0.55, "rgba(56, 189, 248, 0.14)");
    fillGrad.addColorStop(1, "rgba(14, 34, 86, 0.02)");
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Soft glowing ribbon edge
    ctx.beginPath();
    ctx.moveTo(wavePoints[0].x, wavePoints[0].y);
    for (let i = 1; i < wavePoints.length; i += 1) {
      const prev = wavePoints[i - 1];
      const curr = wavePoints[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + curr.x) * 0.5, (prev.y + curr.y) * 0.5);
    }
    const strokeGrad = ctx.createLinearGradient(0, 0, width, 0);
    strokeGrad.addColorStop(0, "rgba(96, 165, 250, 0.05)");
    strokeGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.34)");
    strokeGrad.addColorStop(1, "rgba(52, 211, 153, 0.38)");
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  function draw3DPrism(prism) {
    const pulse = 0.85 + Math.sin(time * 1.4 + prism.phase) * 0.15;
    const h = prism.h * pulse;
    const bob = Math.sin(time * 0.9 + prism.phase) * 7;
    const { px, py, scale } = project3D(prism.x, prism.y + bob, prism.z);
    const w = prism.w * scale;
    const sh = h * scale;
    const d = prism.depth * scale;
    const left = px - w * 0.5;
    const top = py - sh;

    const palettes = {
      blue: {
        frontTop: "rgba(96, 165, 250, 0.34)",
        frontBot: "rgba(37, 99, 235, 0.12)",
        side: "rgba(30, 64, 175, 0.3)",
        top: "rgba(191, 219, 254, 0.42)",
      },
      cyan: {
        frontTop: "rgba(56, 189, 248, 0.36)",
        frontBot: "rgba(14, 116, 144, 0.14)",
        side: "rgba(3, 105, 161, 0.3)",
        top: "rgba(186, 230, 253, 0.46)",
      },
      emerald: {
        frontTop: "rgba(52, 211, 153, 0.36)",
        frontBot: "rgba(5, 150, 105, 0.12)",
        side: "rgba(6, 95, 70, 0.28)",
        top: "rgba(167, 243, 208, 0.45)",
      },
    };
    const pal = palettes[prism.hue] || palettes.blue;

    ctx.save();
    // Front extruded face
    const frontGrad = ctx.createLinearGradient(left, top, left, top + sh);
    frontGrad.addColorStop(0, pal.frontTop);
    frontGrad.addColorStop(1, pal.frontBot);
    ctx.fillStyle = frontGrad;
    ctx.fillRect(left, top, w, sh);

    // Right 3D extruded depth face
    ctx.fillStyle = pal.side;
    ctx.beginPath();
    ctx.moveTo(left + w, top);
    ctx.lineTo(left + w + d, top - d * 0.55);
    ctx.lineTo(left + w + d, top + sh - d * 0.55);
    ctx.lineTo(left + w, top + sh);
    ctx.closePath();
    ctx.fill();

    // Top 3D cap face
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left + d, top - d * 0.55);
    ctx.lineTo(left + w + d, top - d * 0.55);
    ctx.lineTo(left + w, top);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw3DCoin(coin) {
    const bob = Math.sin(time * 1.15 + coin.phase) * coin.bobAmp;
    const { px, py, scale } = project3D(coin.x, coin.y + bob, coin.z);
    const angle = time * coin.rotSpeed + coin.phase;
    const cosA = Math.cos(angle);
    const rx = Math.max(2.2, Math.abs(cosA) * coin.radius * scale);
    const ry = coin.radius * scale;
    const depthOffset = (cosA >= 0 ? -1 : 1) * (1 - Math.abs(cosA)) * 6 * scale;
    const alphaBoost = Math.min(0.9, Math.max(0.35, 1.05 - coin.z / 390));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(coin.tilt);
    ctx.globalAlpha = alphaBoost;

    // 3D Coin rim/edge
    ctx.fillStyle =
      coin.kind === "gold"
        ? "rgba(180, 83, 9, 0.85)"
        : coin.kind === "emerald"
        ? "rgba(6, 95, 70, 0.72)"
        : "rgba(29, 78, 216, 0.62)";
    ctx.beginPath();
    ctx.ellipse(depthOffset, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D Coin front face
    const faceGrad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, ry * 0.1, 0, 0, ry);
    if (coin.kind === "gold") {
      faceGrad.addColorStop(0, "rgba(254, 240, 138, 0.92)");
      faceGrad.addColorStop(0.7, "rgba(245, 158, 11, 0.86)");
      faceGrad.addColorStop(1, "rgba(217, 119, 6, 0.82)");
    } else if (coin.kind === "emerald") {
      faceGrad.addColorStop(0, "rgba(167, 243, 208, 0.72)");
      faceGrad.addColorStop(0.7, "rgba(16, 185, 129, 0.56)");
      faceGrad.addColorStop(1, "rgba(5, 150, 105, 0.5)");
    } else {
      faceGrad.addColorStop(0, "rgba(191, 219, 254, 0.52)");
      faceGrad.addColorStop(0.7, "rgba(59, 130, 246, 0.36)");
      faceGrad.addColorStop(1, "rgba(30, 64, 175, 0.34)");
    }

    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.strokeStyle =
      coin.kind === "gold"
        ? "rgba(253, 224, 71, 0.8)"
        : coin.kind === "emerald"
        ? "rgba(110, 231, 183, 0.55)"
        : "rgba(147, 197, 253, 0.45)";
    ctx.stroke();

    // Engraved Rupee glyph when coin is turned toward camera
    if (Math.abs(cosA) > 0.32) {
      ctx.save();
      ctx.scale(Math.abs(cosA), 1);
      ctx.font = `700 ${Math.max(9, Math.round(ry * 1.05))}px Inter, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle =
        coin.kind === "gold"
          ? "rgba(146, 64, 14, 0.9)"
          : "rgba(239, 246, 255, 0.82)";
      ctx.fillText("\u20B9", 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawSparkles() {
    sparkles.forEach((sp) => {
      const { px, py, scale } = project3D(
        sp.x + Math.sin(time + sp.phase) * 8,
        sp.y,
        sp.z
      );
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + sp.phase));
      const alpha = Math.min(0.45, Math.max(0.08, (1 - sp.z / 360) * 0.48 * twinkle));
      const r = Math.max(1.2, sp.size * scale);

      ctx.fillStyle = sp.gold
        ? `rgba(251, 191, 36, ${alpha.toFixed(3)})`
        : `rgba(147, 197, 253, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function renderFrame() {
    ctx.clearRect(0, 0, width, height);

    camX += (targetCamX - camX) * 0.08;
    camY += (targetCamY - camY) * 0.08;

    drawGlowOrbs();
    drawCashflowRibbon();
    drawSparkles();

    // Depth-sort 3D prisms & tumbling coins back-to-front (Painter's algorithm)
    const solids = [
      ...prisms.map((item) => ({ type: "prism", item, z: item.z })),
      ...coins.map((item) => ({ type: "coin", item, z: item.z })),
    ].sort((a, b) => b.z - a.z);

    solids.forEach((entry) => {
      if (entry.type === "prism") {
        draw3DPrism(entry.item);
      } else {
        draw3DCoin(entry.item);
      }
    });
  }

  function tick() {
    time += 0.016;
    sparkles.forEach((sp) => {
      sp.y -= sp.speedY;
      if (sp.y < -180) {
        sp.y = 175;
      }
    });
    renderFrame();
    rafId = window.requestAnimationFrame(tick);
  }

  function start() {
    if (rafId !== null) {
      return;
    }
    resizeCanvas();
    if (reducedMotionQuery.matches) {
      renderFrame();
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  window.addEventListener("resize", () => {
    if (!dom.loggedOutScreen?.hidden) {
      resizeCanvas();
      renderFrame();
    }
  });

  hero.addEventListener("mousemove", (event) => {
    if (reducedMotionQuery.matches) {
      return;
    }
    const rect = hero.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    targetCamX = nx;
    targetCamY = ny;
    hero.style.setProperty("--tilt-x", `${(-12 + nx * 16).toFixed(1)}deg`);
    hero.style.setProperty("--tilt-y", `${(8 - ny * 14).toFixed(1)}deg`);
  });

  hero.addEventListener("mouseleave", () => {
    targetCamX = 0;
    targetCamY = 0;
    hero.style.setProperty("--tilt-x", "-12deg");
    hero.style.setProperty("--tilt-y", "8deg");
  });

  return { start, stop };
}

function setProfilePanelOpen(isOpen, { restoreFocus = false } = {}) {
  if (!dom.profilePanel || !dom.profileAvatarBtn) {
    return;
  }

  dom.profilePanel.hidden = !isOpen;
  dom.profileAvatarBtn.setAttribute("aria-expanded", String(isOpen));

  if (isOpen) {
    setNotificationsPanelOpen(false);
    renderUserProfile();
  } else if (restoreFocus) {
    dom.profileAvatarBtn.focus();
  }
}

function handleLogout() {
  setProfilePanelOpen(false);
  setSidebarOpen(false);
  userProfile = { ...userProfile, loggedIn: false };
  saveUserProfile(userProfile);
  setAuthMode("signin");
  syncAuthScreen();

  if (dom.signinEmailInput) {
    dom.signinEmailInput.value = userProfile.email || "";
  }
  if (dom.signinPasswordInput) {
    dom.signinPasswordInput.value = "";
    if (dom.signinPasswordInput.type !== "password") {
      togglePasswordVisibility();
    }
  }
  clearAuthErrors();
  dom.signinEmailInput?.focus();
  showToast("Logged out successfully.", "success");
}

function completeLogin(profileUpdates, toastMessage) {
  userProfile = { ...userProfile, ...profileUpdates, loggedIn: true };
  saveUserProfile(userProfile);
  syncAuthScreen();
  renderUserProfile();
  setActiveView("overview");
  showToast(toastMessage, "success");
}

function handleSignIn(event) {
  event.preventDefault();
  clearAuthErrors();

  const email = dom.signinEmailInput?.value.trim() ?? "";
  const password = dom.signinPasswordInput?.value ?? "";
  const rememberMe = dom.rememberMeCheckbox ? dom.rememberMeCheckbox.checked : true;
  const isSignup = authMode === "signup";
  const enteredName = dom.signinNameInput?.value.trim() ?? "";

  let firstInvalid = null;

  if (isSignup && !enteredName) {
    setAuthFieldError(dom.signinNameInput, dom.signinNameErrorEl, "Please enter your full name.");
    firstInvalid = firstInvalid || dom.signinNameInput;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailPattern.test(email)) {
    setAuthFieldError(
      dom.signinEmailInput,
      dom.signinEmailErrorEl,
      "Please enter a valid email address."
    );
    firstInvalid = firstInvalid || dom.signinEmailInput;
  }

  if (!password || password.length < 6) {
    setAuthFieldError(
      dom.signinPasswordInput,
      dom.signinPasswordErrorEl,
      "Password must be at least 6 characters."
    );
    firstInvalid = firstInvalid || dom.signinPasswordInput;
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const accounts = loadAccounts();
  const normalizedEmail = email.toLowerCase();
  const existingAccount = accounts.find((acc) => acc.email.toLowerCase() === normalizedEmail);

  if (isSignup) {
    if (existingAccount) {
      setAuthFieldError(
        dom.signinEmailInput,
        dom.signinEmailErrorEl,
        "Account already exists for this email. Please Sign In."
      );
      dom.signinEmailInput?.focus();
      return;
    }

    const updatedAccounts = [...accounts, { name: enteredName, email: normalizedEmail, password }];
    saveAccounts(updatedAccounts);
    completeLogin(
      { name: enteredName, tagline: normalizedEmail, email: normalizedEmail, rememberMe },
      `Welcome to SpendWise, ${getFirstName(enteredName)}!`
    );
    return;
  }

  if (existingAccount) {
    if (existingAccount.password !== password) {
      setAuthFieldError(
        dom.signinPasswordInput,
        dom.signinPasswordErrorEl,
        "Incorrect password. Please try again."
      );
      dom.signinPasswordInput?.focus();
      return;
    }

    completeLogin(
      {
        name: existingAccount.name,
        tagline: existingAccount.email,
        email: existingAccount.email,
        rememberMe,
      },
      `Welcome back, ${getFirstName(existingAccount.name)}!`
    );
    return;
  }

  const resolvedName =
    userProfile.email && userProfile.email.toLowerCase() === normalizedEmail
      ? userProfile.name
      : deriveNameFromEmail(email);

  completeLogin(
    { name: resolvedName, tagline: normalizedEmail, email: normalizedEmail, rememberMe },
    `Welcome back, ${getFirstName(resolvedName)}!`
  );
}

function handleGoogleSignIn() {
  const rememberMe = dom.rememberMeCheckbox ? dom.rememberMeCheckbox.checked : true;
  const googleName = userProfile.name || "Tanishq Pandey";
  completeLogin(
    { name: googleName, rememberMe },
    `Signed in as ${getFirstName(googleName)}.`
  );
}

function openEditProfileModal(triggerEl = dom.editProfileBtn) {
  if (!dom.profileModal) {
    return;
  }

  lastModalTriggerEl = triggerEl || dom.profileAvatarBtn;
  setProfilePanelOpen(false);

  if (dom.editProfileNameInput) {
    dom.editProfileNameInput.value = userProfile.name;
    dom.editProfileNameInput.setAttribute("aria-invalid", "false");
  }
  if (dom.editProfileNameErrorEl) {
    dom.editProfileNameErrorEl.textContent = "";
    dom.editProfileNameErrorEl.hidden = true;
  }
  if (dom.editProfileTaglineInput) {
    dom.editProfileTaglineInput.value = userProfile.tagline || "";
  }

  dom.profileModal.hidden = false;
  syncBodyScrollLock();
  dom.editProfileNameInput?.focus();
}

function closeEditProfileModal({ restoreFocus = true } = {}) {
  if (!dom.profileModal || dom.profileModal.hidden) {
    return;
  }

  const triggerToRestore = lastModalTriggerEl;
  dom.profileModal.hidden = true;
  lastModalTriggerEl = null;
  syncBodyScrollLock();

  if (restoreFocus) {
    if (triggerToRestore && triggerToRestore.isConnected && triggerToRestore.offsetParent !== null) {
      triggerToRestore.focus();
    } else {
      dom.profileAvatarBtn?.focus();
    }
  }
}

function handleEditProfileSubmit(event) {
  event.preventDefault();
  const nextName = dom.editProfileNameInput?.value.trim() ?? "";
  const nextTagline = dom.editProfileTaglineInput?.value.trim() ?? "";

  if (!nextName) {
    if (dom.editProfileNameInput) dom.editProfileNameInput.setAttribute("aria-invalid", "true");
    if (dom.editProfileNameErrorEl) {
      dom.editProfileNameErrorEl.textContent = "Please enter your name.";
      dom.editProfileNameErrorEl.hidden = false;
    }
    dom.editProfileNameInput?.focus();
    return;
  }

  userProfile = { ...userProfile, name: nextName, tagline: nextTagline };
  saveUserProfile(userProfile);
  renderUserProfile();
  closeEditProfileModal();
  showToast("Profile updated.", "success");
}

/* ==========================================================================
   Dashboard Refresh & CRUD Operations
   ========================================================================== */

function refreshDashboard() {
  renderFilterControls();
  renderOverview();
  renderTransactions();
  renderReports();
  renderSettings();
  renderUserProfile();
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
   Shared Modal Helpers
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
    (dom.profileModal && !dom.profileModal.hidden) ||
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
    const activeContainer =
      activeView === "overview" ? dom.overviewTransactionsListEl : dom.transactionsListEl;
    const updatedEditBtn = activeContainer?.querySelector(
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
    pushNotification({
      kind: validatedData.type,
      title: `Updated "${label}"`,
      detail: `${formatInr(validatedData.amount)} \u2022 ${formatDisplayDate(validatedData.date)}`,
    });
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
    pushNotification({
      kind: newTx.type,
      title: `Added "${label}"`,
      detail: `${newTx.type === "income" ? "+" : "-"}${formatInr(newTx.amount)} \u2022 ${newTx.category}`,
    });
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
    pushNotification({
      kind: "info",
      title: "Cleared all transactions",
      detail: "Your transaction history was reset.",
    });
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
  const activeContainer =
    activeView === "overview" ? dom.overviewTransactionsListEl : dom.transactionsListEl;
  const remainingDeleteButtons = activeContainer?.querySelectorAll(".action-btn-delete");
  if (remainingDeleteButtons && remainingDeleteButtons.length > 0) {
    const targetIndex = Math.min(Math.max(deletedIndex, 0), remainingDeleteButtons.length - 1);
    nextFocusEl = remainingDeleteButtons[targetIndex];
  }

  closeDeleteModal({ nextFocusEl });

  pushNotification({
    kind: "info",
    title: `Deleted "${targetLabel}"`,
    detail: "Transaction removed from history.",
  });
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
  if (
    userProfile.loggedIn &&
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === "k"
  ) {
    event.preventDefault();
    dom.globalSearchInput?.focus();
    return;
  }

  if (dom.deleteModal && !dom.deleteModal.hidden) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeDeleteModal();
    } else if (event.key === "Tab") {
      trapFocus(event, dom.deleteModalDialog);
    }
    return;
  }

  if (dom.profileModal && !dom.profileModal.hidden) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeEditProfileModal();
    } else if (event.key === "Tab") {
      trapFocus(event, dom.profileModalDialog);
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

  if (event.key === "Escape" && dom.profilePanel && !dom.profilePanel.hidden) {
    event.preventDefault();
    setProfilePanelOpen(false, { restoreFocus: true });
    return;
  }

  if (event.key === "Escape" && dom.notificationsPanel && !dom.notificationsPanel.hidden) {
    event.preventDefault();
    setNotificationsPanelOpen(false, { restoreFocus: true });
    return;
  }

  if (event.key === "Escape" && dom.sidebar?.classList.contains("is-open")) {
    event.preventDefault();
    setSidebarOpen(false, { restoreFocus: true });
  }
}

function initFiltersAndSearch() {
  const handleSearchUpdate = (value) => {
    filterState.searchQuery = value;
    syncSearchInputs(value);
    if (dom.clearFiltersBtn) {
      dom.clearFiltersBtn.hidden = !hasActiveFilters();
    }
    renderOverviewRecentTransactions();
    renderTransactions();
  };

  dom.globalSearchInput?.addEventListener("input", () => {
    handleSearchUpdate(dom.globalSearchInput.value);
  });

  dom.globalSearchInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && activeView !== "overview" && activeView !== "transactions") {
      event.preventDefault();
      setActiveView("transactions");
    }
  });

  dom.searchInput?.addEventListener("input", () => {
    handleSearchUpdate(dom.searchInput.value);
  });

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

  dom.clearFiltersBtn?.addEventListener("click", () => {
    clearAllFilters({ focusSearch: true });
  });

  dom.periodTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextPeriod = btn.dataset.periodTab || "this-month";
      if (activeOverviewPeriod === nextPeriod) {
        return;
      }
      activeOverviewPeriod = nextPeriod;
      renderOverview();
    });
  });

  dom.viewAllBtn?.addEventListener("click", () => {
    setActiveView("transactions");
  });
}

function initTransactionModal() {
  if (!dom.modal || !dom.form) {
    return;
  }

  populateCategoryOptions(getSelectedTransactionType());

  dom.openAddModalBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      openTransactionModalForAdd(btn);
    });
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

function handleTableRowAction(event) {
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
}

function initTransactionActions() {
  dom.overviewTransactionsListEl?.addEventListener("click", handleTableRowAction);
  dom.transactionsListEl?.addEventListener("click", handleTableRowAction);

  dom.deleteCancelEls.forEach((el) => {
    el.addEventListener("click", () => closeDeleteModal());
  });

  dom.deleteConfirmBtn?.addEventListener("click", handleConfirmDelete);
  dom.toastDismissBtn?.addEventListener("click", hideToast);

  dom.reportPeriodSelect?.addEventListener("change", () => {
    activeReportPeriod = dom.reportPeriodSelect.value || "all";
    renderReports();
  });

  dom.clearAllDataBtn?.addEventListener("click", () => {
    openClearAllModal(dom.clearAllDataBtn);
  });

  dom.notificationsBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    const isCurrentlyOpen = dom.notificationsPanel && !dom.notificationsPanel.hidden;
    setNotificationsPanelOpen(!isCurrentlyOpen);
  });

  dom.clearNotificationsBtn?.addEventListener("click", () => {
    clearAllNotifications();
  });

  document.addEventListener("click", (event) => {
    if (
      dom.notificationsPanel &&
      !dom.notificationsPanel.hidden &&
      dom.notifWrapper &&
      !dom.notifWrapper.contains(event.target)
    ) {
      setNotificationsPanelOpen(false);
    }
    if (
      dom.profilePanel &&
      !dom.profilePanel.hidden &&
      dom.profileWrapper &&
      !dom.profileWrapper.contains(event.target)
    ) {
      setProfilePanelOpen(false);
    }
  });

  dom.profileAvatarBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    const isCurrentlyOpen = dom.profilePanel && !dom.profilePanel.hidden;
    setProfilePanelOpen(!isCurrentlyOpen);
  });

  dom.editProfileBtn?.addEventListener("click", () => {
    openEditProfileModal(dom.editProfileBtn);
  });

  dom.profileModalCloseEls.forEach((el) => {
    el.addEventListener("click", () => closeEditProfileModal());
  });

  dom.editProfileNameInput?.addEventListener("input", () => {
    dom.editProfileNameInput.setAttribute("aria-invalid", "false");
    if (dom.editProfileNameErrorEl) {
      dom.editProfileNameErrorEl.textContent = "";
      dom.editProfileNameErrorEl.hidden = true;
    }
  });

  dom.editProfileForm?.addEventListener("submit", handleEditProfileSubmit);

  dom.logoutBtn?.addEventListener("click", handleLogout);

  dom.signinNameInput?.addEventListener("input", () => {
    setAuthFieldError(dom.signinNameInput, dom.signinNameErrorEl, "");
  });
  dom.signinEmailInput?.addEventListener("input", () => {
    setAuthFieldError(dom.signinEmailInput, dom.signinEmailErrorEl, "");
  });
  dom.signinPasswordInput?.addEventListener("input", () => {
    setAuthFieldError(dom.signinPasswordInput, dom.signinPasswordErrorEl, "");
  });
  dom.togglePasswordBtn?.addEventListener("click", togglePasswordVisibility);
  dom.authModeToggleBtn?.addEventListener("click", () => {
    setAuthMode(authMode === "signin" ? "signup" : "signin");
  });
  dom.forgotPasswordBtn?.addEventListener("click", () => {
    showToast("Tip: Use Sign Up to register a new password or Continue with Google.", "success");
  });
  dom.authThemeToggleBtn?.addEventListener("click", toggleAuthTheme);
  dom.googleSigninBtn?.addEventListener("click", handleGoogleSignIn);
  dom.signinForm?.addEventListener("submit", handleSignIn);

  document.addEventListener("keydown", handleGlobalKeydown);
}

/* ==========================================================================
   Initialization
   ========================================================================== */

function init() {
  transactions = loadTransactions();
  notifications = loadNotifications();
  userProfile = loadUserProfile();
  if (dom.sidebarPeriodLabelEl) {
    dom.sidebarPeriodLabelEl.textContent = fullMonthFormatter.format(new Date());
  }

  initNavigationDrawer();
  initFiltersAndSearch();
  initTransactionModal();
  initTransactionActions();
  authHero3dController = initAuthHero3D();
  refreshDashboard();
  renderNotifications();
  setAuthMode("signin");
  syncAuthScreen();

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
