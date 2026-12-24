
// =====================================
// MY DAILY HISAB - FULL & FINAL APP.JS
// =====================================

let monthlyChart = null;

const STORAGE_KEY = "my_daily_hisab_data";

// Get today's date
function getToday() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// Load saved database
let database = {};

try {
    database = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "{}"
    );

    if (!database || typeof database !== "object" || Array.isArray(database)) {
        database = {};
    }
} catch (error) {
    database = {};
}

// Get today's data
function getTodayData() {
    const today = getToday();

    if (!database[today]) {
        database[today] = {
            income: 0,
            expenses: []
        };
    }

    return database[today];
}

// Save database
function saveDatabase() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(database)
    );
}

// Format money
function money(amount) {
    return "৳ " + Number(amount).toLocaleString("en-BD");
}

// =====================================
// ADD INCOME - ONCE PER DAY
// =====================================

function addIncome() {
    const input = document.getElementById("incomeInput");
    const amount = Number(input.value);

    if (
        input.value.trim() === "" ||
        !Number.isFinite(amount) ||
        amount < 0
    ) {
        alert("সঠিক টাকার পরিমাণ লিখো!");
        return;
    }

    const today = getTodayData();

    // One total income amount per day
    today.income = amount;

    saveDatabase();

    input.value = "";

    updateDashboard();

    alert("আজকের আয় সফলভাবে সংরক্ষণ হয়েছে!");
}

// =====================================
// ADD EXPENSE
// =====================================

function addExpense() {
    const nameInput = document.getElementById("expenseName");
    const amountInput = document.getElementById("expenseAmount");

    const name = nameInput.value.trim();
    const amount = Number(amountInput.value);

    if (
        name === "" ||
        amountInput.value.trim() === "" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        alert("খরচের নাম ও সঠিক টাকার পরিমাণ লিখো!");
        return;
    }

    const today = getTodayData();

    today.expenses.push({
        id: Date.now() + Math.random(),
        name: name,
        amount: amount
    });

    saveDatabase();

    nameInput.value = "";
    amountInput.value = "";

    updateDashboard();
}

// =====================================
// DELETE EXPENSE
// =====================================

function deleteExpense(id) {
    const today = getTodayData();

    const confirmDelete = confirm(
        "তুমি কি এই খরচটি Delete করতে চাও?"
    );

    if (!confirmDelete) {
        return;
    }

    today.expenses = today.expenses.filter(
        item => String(item.id) !== String(id)
    );

    saveDatabase();

    updateDashboard();
}

// =====================================
// UPDATE DASHBOARD
// =====================================

function updateDashboard() {
    const today = getTodayData();

    const totalIncome = Number(today.income) || 0;

    const totalExpense = today.expenses.reduce(
        (total, item) => total + Number(item.amount || 0),
        0
    );

    const savings = totalIncome - totalExpense;

    document.getElementById("income").textContent =
        money(totalIncome);

    document.getElementById("expense").textContent =
        money(totalExpense);

    document.getElementById("saving").textContent =
        money(Math.max(0, savings));

    document.getElementById("balance").textContent =
        money(savings);

    // Expense list
    const expenseList = document.getElementById("expenseList");

    expenseList.innerHTML = "";

    if (today.expenses.length === 0) {
        expenseList.textContent =
            "এখনো কোনো খরচ যোগ করা হয়নি।";
    } else {
        today.expenses.forEach(item => {
            const row = document.createElement("div");

            row.className = "expense-item";

            const details = document.createElement("span");

            details.textContent =
                item.name + " - " + money(item.amount);

            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", function () {
                deleteExpense(item.id);
            });

            row.appendChild(details);
            row.appendChild(deleteButton);

            expenseList.appendChild(row);
        });
    }

    // Update reports and chart
    updateReports();
}

// =====================================
// DAILY & MONTHLY REPORT
// =====================================

function updateReports() {
    const today = getToday();
    const todayData = getTodayData();

    // Daily report
    const dailyExpense = todayData.expenses.reduce(
        (total, item) => total + Number(item.amount || 0),
        0
    );

    const dailySavings = todayData.income - dailyExpense;

    document.getElementById("dailyReport").innerHTML = `
        <p>আজকের আয়: ${money(todayData.income)}</p>
        <p>আজকের খরচ: ${money(dailyExpense)}</p>
        <p>আজকের সঞ্চয়: ${money(dailySavings)}</p>
    `;

    // Monthly report
    const currentMonth = today.substring(0, 7);

    let monthlyIncome = 0;
    let monthlyExpense = 0;

    Object.keys(database).forEach(date => {
        if (date.startsWith(currentMonth)) {
            const dayData = database[date];

            monthlyIncome += Number(dayData.income || 0);

            monthlyExpense += (dayData.expenses || []).reduce(
                (total, item) => total + Number(item.amount || 0),
                0
            );
        }
    });

    const monthlySavings = monthlyIncome - monthlyExpense;

    document.getElementById("monthlyReport").innerHTML = `
        <p>মাসিক আয়: ${money(monthlyIncome)}</p>
        <p>মাসিক খরচ: ${money(monthlyExpense)}</p>
        <p>মাসিক সঞ্চয়: ${money(monthlySavings)}</p>
    `;

    updateMonthlyChart();
}

// =====================================
// MONTHLY EXPENSE CHART
// =====================================

function updateMonthlyChart() {

    // Do not crash if Chart.js is unavailable
    if (typeof Chart === "undefined") {
        return;
    }

    const currentDate = new Date();
    const currentMonth = getToday().substring(0, 7);

    const labels = [];
    const expenses = [];

    const daysInMonth = new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() + 1,
        0
    ).getDate();

    for (let day = 1; day <= daysInMonth; day++) {

        const date =
            currentMonth + "-" + String(day).padStart(2, "0");

        const dayData = database[date] || {
            expenses: []
        };

        const total = (dayData.expenses || []).reduce(
            (sum, item) => sum + Number(item.amount || 0),
            0
        );

        labels.push(day);
        expenses.push(total);
    }

    const canvas = document.getElementById("monthlyChart");

    if (!canvas) {
        return;
    }

    if (monthlyChart) {
        monthlyChart.destroy();
    }

    monthlyChart = new Chart(canvas, {
        type: "bar",

        data: {
            labels: labels,

            datasets: [{
                label: "Daily Expenses (৳)",
                data: expenses,
                borderWidth: 1
            }]
        },

        options: {
            responsive: true,

            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// =====================================
// BUTTON EVENTS
// =====================================

document.getElementById("incomeBtn")
    .addEventListener("click", addIncome);

document.getElementById("expenseBtn")
    .addEventListener("click", addExpense);

// =====================================
// START APPLICATION
// =====================================

updateDashboard();

// =====================================
// PREVIOUS DAYS HISTORY
// =====================================

function showHistory() {

    const dateInput = document.getElementById("historyDate");
    const result = document.getElementById("historyResult");

    const selectedDate = dateInput.value;

    if (!selectedDate) {
        alert("একটি তারিখ নির্বাচন করো!");
        return;
    }

    const dayData = database[selectedDate];

    if (!dayData) {
        result.textContent = "এই তারিখে কোনো হিসাব পাওয়া যায়নি।";
        return;
    }

    const income = Number(dayData.income || 0);

    const expenses = dayData.expenses || [];

    const totalExpense = expenses.reduce(
        (total, item) => total + Number(item.amount || 0),
        0
    );

    const savings = income - totalExpense;

    result.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = "তারিখ: " + selectedDate;
    result.appendChild(heading);

    const incomeText = document.createElement("p");
    incomeText.textContent = "আয়: " + money(income);
    result.appendChild(incomeText);

    const expenseText = document.createElement("p");
    expenseText.textContent = "খরচ: " + money(totalExpense);
    result.appendChild(expenseText);

    const savingText = document.createElement("p");
    savingText.textContent = "সঞ্চয়: " + money(savings);
    result.appendChild(savingText);

    const listHeading = document.createElement("h4");
    listHeading.textContent = "খরচের তালিকা:";
    result.appendChild(listHeading);

    if (expenses.length === 0) {
        const emptyText = document.createElement("p");
        emptyText.textContent = "এই দিনে কোনো খরচ ছিল না।";
        result.appendChild(emptyText);
    } else {
        expenses.forEach(item => {
            const expenseItem = document.createElement("p");

            expenseItem.textContent =
                item.name + " - " + money(item.amount);

            result.appendChild(expenseItem);
        });
    }
}

// History Button
document.getElementById("historyBtn")
    .addEventListener("click", showHistory);

// Default date: Today
document.getElementById("historyDate").value = getToday();

// =====================================
// BACKUP SYSTEM
// =====================================

function downloadBackup() {

    const backupData = {
        appName: "My Daily Hisab",
        backupDate: new Date().toISOString(),
        version: 1,
        data: database
    };

    const jsonData = JSON.stringify(
        backupData,
        null,
        4
    );

    const blob = new Blob(
        [jsonData],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
        "My-Daily-Hisab-Backup-" + getToday() + ".json";

    document.body.appendChild(link);

    link.click();

    link.remove();

    URL.revokeObjectURL(url);

    document.getElementById("backupMessage").textContent =
        "Backup সফলভাবে Download হয়েছে!";
}


// =====================================
// RESTORE SYSTEM
// =====================================

function restoreBackup() {

    const fileInput = document.getElementById("restoreFile");

    const message = document.getElementById("backupMessage");

    const file = fileInput.files[0];

    if (!file) {
        alert("প্রথমে একটি Backup JSON file নির্বাচন করো!");
        return;
    }

    const reader = new FileReader();

    reader.onload = function(event) {

        try {

            const backup = JSON.parse(event.target.result);

            if (
                !backup ||
                backup.appName !== "My Daily Hisab" ||
                !backup.data ||
                typeof backup.data !== "object" ||
                Array.isArray(backup.data)
            ) {
                throw new Error("Invalid backup file");
            }

            for (const [date, day] of Object.entries(backup.data)) {

                if (
                    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                    !day ||
                    typeof day !== "object" ||
                    !Number.isFinite(Number(day.income)) ||
                    Number(day.income) < 0 ||
                    !Array.isArray(day.expenses)
                ) {
                    throw new Error("Invalid backup data");
                }

                for (const item of day.expenses) {

                    if (
                        !item ||
                        typeof item.name !== "string" ||
                        !Number.isFinite(Number(item.amount)) ||
                        Number(item.amount) <= 0
                    ) {
                        throw new Error("Invalid expense data");
                    }
                }
            }

            const confirmRestore = confirm(
                "Restore করলে বর্তমান হিসাব Backup ফাইলের তথ্য দিয়ে Replace হবে। আগে বর্তমান হিসাবের Backup রেখেছো তো?"
            );

            if (!confirmRestore) {
                return;
            }

            database = backup.data;

            saveDatabase();

            updateDashboard();

            fileInput.value = "";

            message.textContent =
                "Backup সফলভাবে Restore হয়েছে!";

            alert("তোমার সব হিসাব Restore হয়েছে!");

        } catch (error) {

            message.textContent =
                "Backup file সঠিক নয়!";

            alert("এই Backup file Restore করা যাচ্ছে না।");
        }
    };

    reader.readAsText(file);
}


// =====================================
// BACKUP BUTTON EVENTS
// =====================================

document.getElementById("backupBtn")
    .addEventListener("click", downloadBackup);

document.getElementById("restoreBtn")
    .addEventListener("click", restoreBackup);
