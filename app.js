
// =====================================
// MY DAILY HISAB - COMPLETE APP.JS
// SUPABASE LOGIN + CLOUD SYNC
// =====================================

const SUPABASE_URL = "https://pdvyuosipmnvccoqsnis.supabase.co";
const SUPABASE_KEY = "sb_publishable_XXLXMY2XW4307o75jE_baQ_WEAzIzts";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const STORAGE_KEY = "my_daily_hisab_data";

let database = {};
let monthlyChart = null;
let currentUser = null;

// =====================================
// DATE & MONEY
// =====================================

function getToday() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function money(amount) {
    return "৳ " + Number(amount || 0).toLocaleString("en-BD");
}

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

// =====================================
// AUTHENTICATION UI
// =====================================

function showApp(loggedIn) {
    const sections = document.querySelectorAll("main > section");

    sections.forEach(section => {
        if (section.id !== "authSection") {
            section.style.display = loggedIn ? "" : "none";
        }
    });

    document.getElementById("loginBtn").style.display =
        loggedIn ? "none" : "";

    document.getElementById("signupBtn").style.display =
        loggedIn ? "none" : "";

    document.getElementById("googleBtn").style.display =
        loggedIn ? "none" : "";

    document.getElementById("logoutBtn").style.display =
        loggedIn ? "" : "none";
}

function authMessage(message) {
    document.getElementById("authMessage").textContent = message;
}

// =====================================
// SIGN UP
// =====================================

async function signUp() {
    const email = document.getElementById("emailInput").value.trim();
    const password = document.getElementById("passwordInput").value;

    if (!email || !password) {
        authMessage("Email ও Password লিখো।");
        return;
    }

    if (password.length < 6) {
        authMessage("Password কমপক্ষে ৬ অক্ষরের হতে হবে।");
        return;
    }

    authMessage("Account তৈরি হচ্ছে...");

    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password
    });

    if (error) {
        authMessage("Error: " + error.message);
        return;
    }

    if (!data.session) {
        authMessage("তোমার Email-এ Confirmation Link পাঠানো হয়েছে। Email Confirm করে Login করো।");
    } else {
        authMessage("Account তৈরি হয়েছে!");
    }
}

// =====================================
// LOGIN
// =====================================

async function login() {
    const email = document.getElementById("emailInput").value.trim();
    const password = document.getElementById("passwordInput").value;

    if (!email || !password) {
        authMessage("Email ও Password লিখো।");
        return;
    }

    authMessage("Login হচ্ছে...");

    const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        authMessage("Login Error: " + error.message);
    }
}

// =====================================
// GOOGLE LOGIN
// =====================================

async function googleLogin() {
    authMessage("Google Login চালু হচ্ছে...");

    const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: "google",
        options: {
            redirectTo: window.location.origin + window.location.pathname
        }
    });

    if (error) {
        authMessage("Google Login Error: " + error.message);
    }
}

// =====================================
// LOGOUT
// =====================================

async function logout() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        authMessage("Logout Error: " + error.message);
    }
}

// =====================================
// LOAD CLOUD DATA
// =====================================

async function loadCloudData() {
    if (!currentUser) return;

    authMessage("Cloud থেকে হিসাব Load হচ্ছে...");

    const { data, error } = await supabaseClient
        .from("daily_records")
        .select("record_date, income, expenses")
        .eq("user_id", currentUser.id);

    if (error) {
        authMessage("Data Load Error: " + error.message);
        return;
    }

    database = {};

    data.forEach(row => {
        database[row.record_date] = {
            income: Number(row.income || 0),
            expenses: Array.isArray(row.expenses) ? row.expenses : []
        };
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(database));

    showApp(true);
    updateDashboard();

    authMessage("Login সফল! Cloud Sync চালু আছে।");
}

// =====================================
// SAVE ONE DAY TO CLOUD
// =====================================

async function saveDay(date) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(database));

    if (!currentUser) return;

    const day = database[date];

    const record = {
        user_id: currentUser.id,
        record_date: date,
        income: Number(day.income || 0),
        expenses: day.expenses || [],
        updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient
        .from("daily_records")
        .upsert(record, {
            onConflict: "user_id,record_date"
        });

    if (error) {
        authMessage("Cloud Save Error: " + error.message);
        alert("Cloud-এ Save হয়নি। Internet ও Login পরীক্ষা করো।");
    } else {
        authMessage("Cloud Sync সফল হয়েছে।");
    }
}

// =====================================
// ADD INCOME - ONCE PER DAY
// =====================================

async function addIncome() {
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
    today.income = amount;

    updateDashboard();

    await saveDay(getToday());

    input.value = "";
    alert("আজকের আয় সংরক্ষণ হয়েছে!");
}

// =====================================
// ADD EXPENSE
// =====================================

async function addExpense() {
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
        name,
        amount
    });

    updateDashboard();

    await saveDay(getToday());

    nameInput.value = "";
    amountInput.value = "";
}

// =====================================
// DELETE EXPENSE
// =====================================

async function deleteExpense(id) {
    const today = getTodayData();

    if (!confirm("তুমি কি এই খরচটি Delete করতে চাও?")) {
        return;
    }

    today.expenses = today.expenses.filter(
        item => String(item.id) !== String(id)
    );

    updateDashboard();

    await saveDay(getToday());
}

// =====================================
// DASHBOARD
// =====================================

function updateDashboard() {
    const today = getTodayData();

    const totalIncome = Number(today.income || 0);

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

    const expenseList = document.getElementById("expenseList");

    expenseList.innerHTML = "";

    if (today.expenses.length === 0) {
        expenseList.textContent = "এখনো কোনো খরচ যোগ করা হয়নি।";
    } else {
        today.expenses.forEach(item => {
            const row = document.createElement("div");
            row.className = "expense-item";

            const details = document.createElement("span");
            details.textContent = item.name + " - " + money(item.amount);

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteExpense(item.id);
            });

            row.appendChild(details);
            row.appendChild(deleteButton);

            expenseList.appendChild(row);
        });
    }

    updateReports();
}

// =====================================
// DAILY & MONTHLY REPORT
// =====================================

function updateReports() {
    const today = getToday();
    const todayData = getTodayData();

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

    const currentMonth = today.substring(0, 7);

    let monthlyIncome = 0;
    let monthlyExpense = 0;

    Object.keys(database).forEach(date => {
        if (date.startsWith(currentMonth)) {
            const day = database[date];

            monthlyIncome += Number(day.income || 0);

            monthlyExpense += (day.expenses || []).reduce(
                (total, item) => total + Number(item.amount || 0),
                0
            );
        }
    });

    document.getElementById("monthlyReport").innerHTML = `
        <p>মাসিক আয়: ${money(monthlyIncome)}</p>
        <p>মাসিক খরচ: ${money(monthlyExpense)}</p>
        <p>মাসিক সঞ্চয়: ${money(monthlyIncome - monthlyExpense)}</p>
    `;

    updateMonthlyChart();
}

// =====================================
// MONTHLY CHART
// =====================================

function updateMonthlyChart() {
    if (typeof Chart === "undefined") return;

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
        const date = currentMonth + "-" + String(day).padStart(2, "0");

        const dayData = database[date] || { expenses: [] };

        const total = (dayData.expenses || []).reduce(
            (sum, item) => sum + Number(item.amount || 0),
            0
        );

        labels.push(day);
        expenses.push(total);
    }

    const canvas = document.getElementById("monthlyChart");

    if (!canvas) return;

    if (monthlyChart) monthlyChart.destroy();

    monthlyChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels,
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
// PREVIOUS DAYS HISTORY
// =====================================

function showHistory() {
    const selectedDate =
        document.getElementById("historyDate").value;

    const result = document.getElementById("historyResult");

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

    result.innerHTML = `
        <h3>তারিখ: ${selectedDate}</h3>
        <p>আয়: ${money(income)}</p>
        <p>খরচ: ${money(totalExpense)}</p>
        <p>সঞ্চয়: ${money(income - totalExpense)}</p>
        <h4>খরচের তালিকা:</h4>
    `;

    if (expenses.length === 0) {
        result.innerHTML += "<p>এই দিনে কোনো খরচ ছিল না।</p>";
    } else {
        expenses.forEach(item => {
            const p = document.createElement("p");
            p.textContent = item.name + " - " + money(item.amount);
            result.appendChild(p);
        });
    }
}

// =====================================
// BACKUP
// =====================================

function downloadBackup() {
    const backupData = {
        appName: "My Daily Hisab",
        backupDate: new Date().toISOString(),
        version: 1,
        data: database
    };

    const blob = new Blob(
        [JSON.stringify(backupData, null, 4)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "My-Daily-Hisab-Backup-" + getToday() + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    document.getElementById("backupMessage").textContent =
        "Backup সফলভাবে Download হয়েছে!";
}

// =====================================
// RESTORE
// =====================================

async function restoreBackup() {
    const fileInput = document.getElementById("restoreFile");
    const message = document.getElementById("backupMessage");
    const file = fileInput.files[0];

    if (!file) {
        alert("প্রথমে একটি Backup JSON file নির্বাচন করো!");
        return;
    }

    const reader = new FileReader();

    reader.onload = async function(event) {
        try {
            const backup = JSON.parse(event.target.result);

            if (
                !backup ||
                backup.appName !== "My Daily Hisab" ||
                !backup.data ||
                typeof backup.data !== "object" ||
                Array.isArray(backup.data)
            ) {
                throw new Error("Invalid backup");
            }

            for (const [date, day] of Object.entries(backup.data)) {
                if (
                    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
                    !day ||
                    !Number.isFinite(Number(day.income)) ||
                    Number(day.income) < 0 ||
                    !Array.isArray(day.expenses)
                ) {
                    throw new Error("Invalid data");
                }

                for (const item of day.expenses) {
                    if (
                        !item ||
                        typeof item.name !== "string" ||
                        !Number.isFinite(Number(item.amount)) ||
                        Number(item.amount) <= 0
                    ) {
                        throw new Error("Invalid expense");
                    }
                }
            }

            if (!confirm("বর্তমান হিসাব Backup-এর তথ্য দিয়ে Replace হবে। চালিয়ে যাবে?")) {
                return;
            }

            database = backup.data;

            for (const date of Object.keys(database)) {
                await saveDay(date);
            }

            updateDashboard();

            fileInput.value = "";
            message.textContent = "Backup সফলভাবে Restore হয়েছে!";
        } catch (error) {
            message.textContent = "Backup file সঠিক নয়!";
            alert("এই Backup file Restore করা যাচ্ছে না।");
        }
    };

    reader.readAsText(file);
}

// =====================================
// BUTTON EVENTS
// =====================================

document.getElementById("signupBtn")
    .addEventListener("click", signUp);

document.getElementById("loginBtn")
    .addEventListener("click", login);

document.getElementById("googleBtn")
    .addEventListener("click", googleLogin);

document.getElementById("logoutBtn")
    .addEventListener("click", logout);

document.getElementById("incomeBtn")
    .addEventListener("click", addIncome);

document.getElementById("expenseBtn")
    .addEventListener("click", addExpense);

document.getElementById("historyBtn")
    .addEventListener("click", showHistory);

document.getElementById("backupBtn")
    .addEventListener("click", downloadBackup);

document.getElementById("restoreBtn")
    .addEventListener("click", restoreBackup);

// =====================================
// AUTH SESSION CHECK
// =====================================

async function checkLogin() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        authMessage("Session Error: " + error.message);
        showApp(false);
        return;
    }

    if (data.session) {
        currentUser = data.session.user;
        await loadCloudData();
    } else {
        currentUser = null;
        database = {};
        showApp(false);
        authMessage("প্রথমে Login করো।");
    }
}

supabaseClient.auth.onAuthStateChange((event, session) => {
    setTimeout(async () => {
        if (session) {
            currentUser = session.user;
            await loadCloudData();
        } else {
            currentUser = null;
            database = {};
            showApp(false);
            authMessage("তুমি Logout করেছো।");
        }
    }, 0);
});

// =====================================
// START APPLICATION
// =====================================

document.getElementById("historyDate").value = getToday();

showApp(false);
checkLogin();
window.logout = logout;