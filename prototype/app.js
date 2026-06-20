const categories = ["餐饮", "买菜", "交通", "孩子", "日用", "娱乐", "其他"];
const createId = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const defaultRewards = [
  { id: createId(), name: "奶茶一次", requiredSurplus: 30 },
  { id: createId(), name: "周末电影", requiredSurplus: 80 },
  { id: createId(), name: "小餐厅一顿", requiredSurplus: 150 },
  { id: createId(), name: "买一件想要的小东西", requiredSurplus: 300 },
];

const storageKey = "family-budget-prototype-v1";
const state = loadState();

const els = {
  amountInput: document.querySelector("#amountInput"),
  categoryGrid: document.querySelector("#categoryGrid"),
  formMessage: document.querySelector("#formMessage"),
  statusPanel: document.querySelector("#statusPanel"),
  statusLabel: document.querySelector("#statusLabel"),
  statusValue: document.querySelector("#statusValue"),
  dailyBudgetLabel: document.querySelector("#dailyBudgetLabel"),
  spentLabel: document.querySelector("#spentLabel"),
  recentList: document.querySelector("#recentList"),
  ledgerList: document.querySelector("#ledgerList"),
  ledgerTitle: document.querySelector("#ledgerTitle"),
  shareButton: document.querySelector("#shareButton"),
  seedButton: document.querySelector("#seedButton"),
  clearButton: document.querySelector("#clearButton"),
  cycleName: document.querySelector("#cycleName"),
  cycleRange: document.querySelector("#cycleRange"),
  cycleBudget: document.querySelector("#cycleBudget"),
  cycleSpent: document.querySelector("#cycleSpent"),
  cycleBalanceBox: document.querySelector("#cycleBalanceBox"),
  cycleBalanceLabel: document.querySelector("#cycleBalanceLabel"),
  cycleBalance: document.querySelector("#cycleBalance"),
  rewardList: document.querySelector("#rewardList"),
  rewardHint: document.querySelector("#rewardHint"),
  settingsForm: document.querySelector("#settingsForm"),
  nicknameInput: document.querySelector("#nicknameInput"),
  budgetInput: document.querySelector("#budgetInput"),
  cycleInput: document.querySelector("#cycleInput"),
  addRewardButton: document.querySelector("#addRewardButton"),
  rewardEditor: document.querySelector("#rewardEditor"),
};

function loadState() {
  const saved = localStorage.getItem(storageKey);
  if (saved) {
    return JSON.parse(saved);
  }

  return {
    nickname: "我",
    dailyBudget: 100,
    cycle: "week",
    bookId: createId().slice(0, 8),
    expenses: [],
    rewards: defaultRewards,
  };
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function money(value) {
  return `¥${Number(value).toLocaleString("zh-CN", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getCycleRange(cycle = state.cycle) {
  const now = new Date();
  const start = startOfDay(now);
  const end = new Date(start);

  if (cycle === "day") {
    end.setDate(end.getDate() + 1);
    return { start, end, days: 1, name: "今日结算", label: "今日" };
  }

  if (cycle === "month") {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1, 1);
    return {
      start,
      end,
      days: Math.round((end - start) / 86400000),
      name: "本月结算",
      label: "本月",
    };
  }

  const day = start.getDay() || 7;
  start.setDate(start.getDate() - day + 1);
  end.setTime(start.getTime());
  end.setDate(end.getDate() + 7);
  return { start, end, days: 7, name: "本周结算", label: "本周" };
}

function inRange(expense, range) {
  const time = new Date(expense.occurredAt).getTime();
  return time >= range.start.getTime() && time < range.end.getTime();
}

function todayExpenses() {
  const start = startOfDay(new Date());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return state.expenses.filter((expense) => inRange(expense, { start, end }));
}

function cycleExpenses() {
  return state.expenses.filter((expense) => inRange(expense, getCycleRange()));
}

function sumExpenses(expenses) {
  return expenses.reduce((total, expense) => total + Number(expense.amount), 0);
}

function formatDateRange(start, end) {
  const close = new Date(end);
  close.setDate(close.getDate() - 1);
  const sameMonth = start.getMonth() === close.getMonth();
  const left = `${start.getMonth() + 1} 月 ${start.getDate()} 日`;
  const right = sameMonth ? `${close.getDate()} 日` : `${close.getMonth() + 1} 月 ${close.getDate()} 日`;
  return `${left} - ${right}`;
}

function formatTime(value) {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function renderCategories() {
  els.categoryGrid.innerHTML = "";
  categories.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = category;
    button.addEventListener("click", () => addExpense(category));
    els.categoryGrid.append(button);
  });
}

function addExpense(category) {
  const amount = Number(els.amountInput.value);
  if (!amount || amount <= 0) {
    showMessage("请输入大于 0 的金额");
    return;
  }

  if (!Number.isFinite(amount)) {
    showMessage("金额格式不正确");
    return;
  }

  state.expenses.unshift({
    id: createId(),
    memberNickname: state.nickname || "我",
    amount: Math.round(amount * 100) / 100,
    category,
    occurredAt: new Date().toISOString(),
  });
  els.amountInput.value = "";
  showMessage(`已记录 ${category} ${money(amount)}`);
  saveState();
  render();
  els.amountInput.focus();
}

function showMessage(text) {
  els.formMessage.textContent = text;
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => {
    els.formMessage.textContent = "";
  }, 2200);
}

function renderStatus() {
  const spent = sumExpenses(todayExpenses());
  const balance = state.dailyBudget - spent;
  els.statusPanel.classList.toggle("deficit", balance < 0);
  els.statusPanel.classList.toggle("warning", balance >= 0 && balance <= state.dailyBudget * 0.2);
  els.statusLabel.textContent = balance < 0 ? "今日赤字" : "今日盈余";
  els.statusValue.textContent = money(Math.abs(balance));
  els.dailyBudgetLabel.textContent = `预算 ${money(state.dailyBudget)}`;
  els.spentLabel.textContent = `已花 ${money(spent)}`;
}

function recordNode(expense) {
  const node = document.querySelector("#recordTemplate").content.firstElementChild.cloneNode(true);
  node.querySelector(".record-category").textContent = expense.category;
  node.querySelector(".record-meta").textContent = `${expense.memberNickname} · ${formatTime(expense.occurredAt)}`;
  node.querySelector(".record-amount").textContent = money(expense.amount);
  node.querySelector(".delete-button").addEventListener("click", () => {
    state.expenses = state.expenses.filter((item) => item.id !== expense.id);
    saveState();
    render();
  });
  return node;
}

function renderRecordList(container, expenses, emptyText) {
  container.innerHTML = "";
  if (!expenses.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = emptyText;
    container.append(empty);
    return;
  }
  expenses.forEach((expense) => container.append(recordNode(expense)));
}

function renderRecords() {
  const range = getCycleRange();
  const cycleItems = state.expenses.filter((expense) => inRange(expense, range));
  els.ledgerTitle.textContent = `${range.label}记录`;
  renderRecordList(els.recentList, state.expenses.slice(0, 10), "还没有记录，输入金额后点一个分类就好。");
  renderRecordList(els.ledgerList, cycleItems, `${range.label}还没有支出记录。`);
}

function renderSettlement() {
  const range = getCycleRange();
  const expenses = cycleExpenses();
  const spent = sumExpenses(expenses);
  const budget = state.dailyBudget * range.days;
  const balance = budget - spent;
  els.cycleName.textContent = range.name;
  els.cycleRange.textContent = formatDateRange(range.start, range.end);
  els.cycleBudget.textContent = money(budget);
  els.cycleSpent.textContent = money(spent);
  els.cycleBalanceBox.classList.toggle("deficit", balance < 0);
  els.cycleBalanceLabel.textContent = `${range.label}${balance < 0 ? "赤字" : "盈余"}`;
  els.cycleBalance.textContent = money(Math.abs(balance));
  renderRewards(balance);
}

function renderRewards(balance) {
  els.rewardList.innerHTML = "";
  if (balance < 0) {
    els.rewardHint.textContent = "赤字时暂无奖励";
  } else if (balance === 0) {
    els.rewardHint.textContent = "刚好用完预算";
  } else {
    els.rewardHint.textContent = `${money(balance)} 内可选`;
  }

  state.rewards
    .slice()
    .sort((a, b) => a.requiredSurplus - b.requiredSurplus)
    .forEach((reward) => {
      const node = document.querySelector("#rewardTemplate").content.firstElementChild.cloneNode(true);
      const available = balance >= reward.requiredSurplus;
      node.querySelector(".reward-name").textContent = reward.name;
      node.querySelector(".reward-amount").textContent = `需要 ${money(reward.requiredSurplus)}`;
      const stateNode = node.querySelector(".reward-state");
      stateNode.textContent = available ? "可选" : "未达成";
      stateNode.classList.toggle("locked", !available);
      els.rewardList.append(node);
    });
}

function renderSettings() {
  els.nicknameInput.value = state.nickname;
  els.budgetInput.value = state.dailyBudget;
  els.cycleInput.value = state.cycle;
  els.rewardEditor.innerHTML = "";
  state.rewards
    .slice()
    .sort((a, b) => a.requiredSurplus - b.requiredSurplus)
    .forEach((reward) => els.rewardEditor.append(rewardEditNode(reward)));
}

function rewardEditNode(reward) {
  const node = document.querySelector("#rewardEditTemplate").content.firstElementChild.cloneNode(true);
  const nameInput = node.querySelector(".reward-edit-name");
  const amountInput = node.querySelector(".reward-edit-amount");
  nameInput.value = reward.name;
  amountInput.value = reward.requiredSurplus;

  nameInput.addEventListener("change", () => {
    reward.name = nameInput.value.trim() || "未命名奖励";
    saveState();
    render();
  });
  amountInput.addEventListener("change", () => {
    reward.requiredSurplus = Math.max(1, Number(amountInput.value) || 1);
    saveState();
    render();
  });
  node.querySelector(".delete-button").addEventListener("click", () => {
    state.rewards = state.rewards.filter((item) => item.id !== reward.id);
    saveState();
    render();
  });
  return node;
}

function render() {
  renderStatus();
  renderRecords();
  renderSettlement();
  renderSettings();
}

function seedData() {
  const now = new Date();
  const examples = [
    ["妈妈", "买菜", 36, 1],
    ["我", "餐饮", 22, 5],
    ["爸爸", "交通", 8, 7],
    ["我", "日用", 19.8, 28],
  ];
  state.expenses = examples.map(([memberNickname, category, amount, hoursAgo]) => {
    const occurredAt = new Date(now);
    occurredAt.setHours(occurredAt.getHours() - hoursAgo);
    return {
      id: createId(),
      memberNickname,
      category,
      amount,
      occurredAt: occurredAt.toISOString(),
    };
  });
  saveState();
  render();
}

renderCategories();
render();
els.amountInput.focus();

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    tab.classList.add("active");
    document.querySelector(`#${tab.dataset.view}View`).classList.add("active");
  });
});

els.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  state.nickname = els.nicknameInput.value.trim() || "我";
  state.dailyBudget = Math.max(1, Number(els.budgetInput.value) || 100);
  state.cycle = els.cycleInput.value;
  saveState();
  render();
  showMessage("设置已保存");
});

els.addRewardButton.addEventListener("click", () => {
  state.rewards.push({
    id: createId(),
    name: "新的奖励",
    requiredSurplus: 50,
  });
  saveState();
  render();
});

els.seedButton.addEventListener("click", seedData);

els.clearButton.addEventListener("click", () => {
  state.expenses = [];
  saveState();
  render();
});

els.shareButton.addEventListener("click", async () => {
  const base = location.origin === "null" ? location.href.split("?")[0] : `${location.origin}${location.pathname}`;
  const shareUrl = `${base}?book=${state.bookId}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showMessage("分享链接已复制");
  } catch {
    showMessage(`分享码：${state.bookId}`);
  }
});
