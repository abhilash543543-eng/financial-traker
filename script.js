// Personal Finance Tracker: data management and UI update logic
const STORAGE_KEY = 'financeTrackerTransactions';
const BUDGET_KEY = 'financeTrackerBudget';

const transactionForm = document.getElementById('transactionForm');
const amountInput = document.getElementById('amount');
const categoryInput = document.getElementById('category');
const typeInput = document.getElementById('type');
const dateInput = document.getElementById('date');
const budgetInput = document.getElementById('budgetInput');
const saveBudgetButton = document.getElementById('saveBudget');
const budgetAlert = document.getElementById('budgetAlert');
const totalIncomeEl = document.getElementById('totalIncome');
const totalExpensesEl = document.getElementById('totalExpenses');
const balanceEl = document.getElementById('balance');
const transactionBody = document.getElementById('transactionBody');
const filterCategory = document.getElementById('filterCategory');
const filterType = document.getElementById('filterType');
const searchInput = document.getElementById('searchInput');
const exportCsvButton = document.getElementById('exportCsv');
const resetDataButton = document.getElementById('resetData');
const themeToggle = document.getElementById('themeToggle');
const pieChartCanvas = document.getElementById('pieChart');
const barChartCanvas = document.getElementById('barChart');

let transactions = [];
let budget = 0;
let theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

function loadFromLocalStorage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  const storedBudget = localStorage.getItem(BUDGET_KEY);
  transactions = stored ? JSON.parse(stored) : [];
  budget = storedBudget ? Number(storedBudget) : 0;
  budgetInput.value = budget || '';
  document.documentElement.setAttribute('data-theme', theme);
  themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function saveToLocalStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  localStorage.setItem(BUDGET_KEY, String(budget));
}

function generateId() {
  return `tx_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

function normalizeDate(value) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? new Date() : date;
}

function addTransaction(event) {
  event.preventDefault();
  const amountValue = Number(amountInput.value.trim());
  const categoryValue = categoryInput.value.trim();
  const typeValue = typeInput.value.trim();
  const dateValue = dateInput.value;

  if (!amountValue || amountValue <= 0) {
    alert('Please enter a valid amount greater than zero.');
    return;
  }
  if (!categoryValue) {
    alert('Please select a category.');
    return;
  }
  if (!typeValue) {
    alert('Please select a transaction type.');
    return;
  }
  if (!dateValue) {
    alert('Please choose a date.');
    return;
  }

  const transaction = {
    id: generateId(),
    amount: parseFloat(amountValue.toFixed(2)),
    category: categoryValue,
    type: typeValue,
    date: normalizeDate(dateValue).toISOString().split('T')[0],
  };

  transactions.unshift(transaction);
  saveToLocalStorage();
  transactionForm.reset();
  updateUI();
}

function deleteTransaction(id) {
  transactions = transactions.filter((transaction) => transaction.id !== id);
  saveToLocalStorage();
  updateUI();
}

function setBudget() {
  const value = Number(budgetInput.value.trim());
  if (isNaN(value) || value < 0) {
    alert('Please enter a valid budget amount.');
    return;
  }
  budget = value;
  saveToLocalStorage();
  updateUI();
}

function formatCurrency(amount) {
  return amount.toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  });
}

function getFilteredTransactions() {
  const categoryFilter = filterCategory.value;
  const typeFilter = filterType.value;
  const searchValue = searchInput.value.trim().toLowerCase();

  return transactions.filter((transaction) => {
    const matchesCategory = categoryFilter === 'All' || transaction.category === categoryFilter;
    const matchesType = typeFilter === 'All' || transaction.type === typeFilter;
    const matchesSearch =
      transaction.category.toLowerCase().includes(searchValue) ||
      transaction.type.toLowerCase().includes(searchValue) ||
      transaction.date.includes(searchValue) ||
      formatCurrency(transaction.amount).toLowerCase().includes(searchValue);

    return matchesCategory && matchesType && matchesSearch;
  });
}

function updateSummary() {
  const income = transactions
    .filter((transaction) => transaction.type === 'Income')
    .reduce((sum, t) => sum + t.amount, 0);
  const expenses = transactions
    .filter((transaction) => transaction.type === 'Expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const balance = income - expenses;

  totalIncomeEl.textContent = formatCurrency(income);
  totalExpensesEl.textContent = formatCurrency(expenses);
  balanceEl.textContent = formatCurrency(balance);

  if (budget > 0 && expenses > budget) {
    budgetAlert.textContent = `Alert: expenses exceed budget by ${formatCurrency(expenses - budget)}.`;
    budgetAlert.style.color = 'var(--danger)';
  } else if (budget > 0) {
    budgetAlert.textContent = `You are within your monthly budget.`;
    budgetAlert.style.color = 'var(--success)';
  } else {
    budgetAlert.textContent = '';
    budgetAlert.style.color = '';
  }
}

function renderTransactions() {
  const filtered = getFilteredTransactions();
  transactionBody.innerHTML = '';

  if (filtered.length === 0) {
    const row = document.createElement('tr');
    row.innerHTML = '<td colspan="5" class="empty-row">No matching transactions found.</td>';
    transactionBody.appendChild(row);
    return;
  }

  filtered.forEach((transaction) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${formatCurrency(transaction.amount)}</td>
      <td>${transaction.category}</td>
      <td><span class="tag ${transaction.type === 'Income' ? 'type-income' : 'type-expense'}">${transaction.type}</span></td>
      <td>${transaction.date}</td>
      <td><button class="delete-btn" data-id="${transaction.id}">Delete</button></td>
    `;
    transactionBody.appendChild(row);
  });
}

function buildCategoryExpenses() {
  const expenseTransactions = transactions.filter((transaction) => transaction.type === 'Expense');
  return expenseTransactions.reduce((acc, transaction) => {
    acc[transaction.category] = (acc[transaction.category] || 0) + transaction.amount;
    return acc;
  }, {});
}

function buildMonthlySeries() {
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const months = [];

  for (let i = 5; i >= 0; i -= 1) {
    const date = new Date(currentYear, currentMonth - i, 1);
    const label = date.toLocaleString(undefined, { month: 'short' });
    months.push({ label, year: date.getFullYear(), month: date.getMonth(), income: 0, expense: 0 });
  }

  transactions.forEach((transaction) => {
    const date = new Date(transaction.date);
    const monthIndex = months.findIndex((item) => item.month === date.getMonth() && item.year === date.getFullYear());
    if (monthIndex >= 0) {
      if (transaction.type === 'Income') {
        months[monthIndex].income += transaction.amount;
      } else {
        months[monthIndex].expense += transaction.amount;
      }
    }
  });

  return months;
}

function drawPieChart() {
  const ctx = pieChartCanvas.getContext('2d');
  const categories = buildCategoryExpenses();
  const labels = Object.keys(categories);
  const values = Object.values(categories);
  const colors = ['#6366f1', '#f97316', '#22c55e', '#e11d48', '#38bdf8', '#facc15', '#a855f7'];
  const total = values.reduce((sum, v) => sum + v, 0);

  const { width, height } = pieChartCanvas;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(centerX, centerY) - 30;
  ctx.clearRect(0, 0, width, height);
  ctx.font = '14px Inter';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  if (total === 0) {
    ctx.fillStyle = 'var(--muted)';
    ctx.fillText('No expense data to display.', 28, centerY);
    return;
  }

  let startAngle = -Math.PI / 2;
  labels.forEach((label, index) => {
    const slice = (values[index] / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = colors[index % colors.length];
    ctx.fill();
    startAngle += slice;
  });

  let legendY = 16;
  labels.forEach((label, index) => {
    const value = values[index];
    ctx.fillStyle = colors[index % colors.length];
    ctx.fillRect(12, legendY - 8, 16, 16);
    ctx.fillStyle = 'var(--text)';
    ctx.fillText(`${label} ${((value / total) * 100).toFixed(0)}%`, 36, legendY);
    legendY += 24;
  });
}

function drawBarChart() {
  const ctx = barChartCanvas.getContext('2d');
  const months = buildMonthlySeries();
  const { width, height } = barChartCanvas;
  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;
  ctx.clearRect(0, 0, width, height);
  ctx.font = '13px Inter';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxValue = Math.max(...months.map((item) => Math.max(item.income, item.expense)), 100);
  const barWidth = chartWidth / (months.length * 2.5);

  months.forEach((item, index) => {
    const x = padding + index * barWidth * 2.5;
    const incomeHeight = (item.income / maxValue) * chartHeight;
    const expenseHeight = (item.expense / maxValue) * chartHeight;

    ctx.fillStyle = '#22c55e';
    ctx.fillRect(x, height - padding - incomeHeight, barWidth, incomeHeight);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + barWidth + 12, height - padding - expenseHeight, barWidth, expenseHeight);

    ctx.fillStyle = 'var(--muted)';
    ctx.fillText(item.label, x + barWidth + 6, height - padding + 16);
  });

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
  ctx.beginPath();
  ctx.moveTo(padding, height - padding);
  ctx.lineTo(width - padding, height - padding);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'var(--muted)';
  ctx.fillText('Income', width - padding - 90, padding - 14);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(width - padding - 108, padding - 22, 14, 14);
  ctx.fillStyle = 'var(--muted)';
  ctx.fillText('Expenses', width - padding - 90, padding + 6);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(width - padding - 108, padding - 2, 14, 14);
}

function exportToCsv() {
  if (transactions.length === 0) {
    alert('No transactions available to export.');
    return;
  }
  const headers = ['Amount', 'Category', 'Type', 'Date'];
  const rows = transactions.map((tx) => [tx.amount.toFixed(2), tx.category, tx.type, tx.date]);
  const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'finance_transactions.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function resetData() {
  if (!confirm('Reset all saved transactions and budget data?')) {
    return;
  }
  transactions = [];
  budget = 0;
  transactionForm.reset();
  budgetInput.value = '';
  saveToLocalStorage();
  updateUI();
}

function toggleTheme() {
  theme = theme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function updateUI() {
  updateSummary();
  renderTransactions();
  drawPieChart();
  drawBarChart();
}

transactionForm.addEventListener('submit', addTransaction);
saveBudgetButton.addEventListener('click', setBudget);
filterCategory.addEventListener('change', updateUI);
filterType.addEventListener('change', updateUI);
searchInput.addEventListener('input', updateUI);
exportCsvButton.addEventListener('click', exportToCsv);
resetDataButton.addEventListener('click', resetData);
themeToggle.addEventListener('click', toggleTheme);

transactionBody.addEventListener('click', (event) => {
  const target = event.target;
  if (target.matches('.delete-btn')) {
    deleteTransaction(target.dataset.id);
  }
});

loadFromLocalStorage();
updateUI();
