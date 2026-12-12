const API_BASE = window.FRAUDSHIELD_API_URL || "http://localhost:8080";
const TOKEN_KEY = "fraudshield.token";
const FILTERS = ["UNREVIEWED", "CONFIRMED_FRAUD", "FALSE_ALARM"];

const MOCK_SCENARIOS = [
    {
        id: "high",
        icon: "₹",
        title: "High amount",
        description: "Create a large transaction that triggers the amount rule.",
        action: "Create 1 case",
    },
    {
        id: "normal",
        icon: "✓",
        title: "Normal activity",
        description: "Create a routine transaction with a low-risk profile.",
        action: "Create 1 case",
    },
    {
        id: "location",
        icon: "⌖",
        title: "Location jump",
        description: "Create two nearby transactions from different cities.",
        action: "Create 2 cases",
    },
    {
        id: "velocity",
        icon: "↯",
        title: "Velocity burst",
        description: "Create six rapid transactions for one user.",
        action: "Create 6 cases",
    },
];

const state = {
    token: sessionStorage.getItem(TOKEN_KEY),
    panel: "review",
    filter: "UNREVIEWED",
    transactions: {},
    pendingReview: null,
    registerMode: false,
};

const elements = {
    loginView: document.querySelector("#loginView"),
    appView: document.querySelector("#appView"),
    authForm: document.querySelector("#authForm"),
    authTitle: document.querySelector("#authTitle"),
    authSubtitle: document.querySelector("#authSubtitle"),
    authSubmit: document.querySelector("#authSubmit"),
    authToggle: document.querySelector("#authToggle"),
    authError: document.querySelector("#authError"),
    username: document.querySelector("#username"),
    password: document.querySelector("#password"),
    notice: document.querySelector("#notice"),
    transactionList: document.querySelector("#transactionList"),
    pageTitle: document.querySelector("#pageTitle"),
    pageSubtitle: document.querySelector("#pageSubtitle"),
    unreviewedCount: document.querySelector("#unreviewedCount"),
    confirmedCount: document.querySelector("#confirmedCount"),
    falseAlarmCount: document.querySelector("#falseAlarmCount"),
    summaryUnreviewed: document.querySelector("#summaryUnreviewed"),
    summaryConfirmed: document.querySelector("#summaryConfirmed"),
    summaryFalse: document.querySelector("#summaryFalse"),
    analystName: document.querySelector("#analystName"),
    analystInitial: document.querySelector("#analystInitial"),
    analystRole: document.querySelector("#analystRole"),
    profileName: document.querySelector("#profileName"),
    profileInitial: document.querySelector("#profileInitial"),
    refreshButton: document.querySelector("#refreshButton"),
    logoutButton: document.querySelector("#logoutButton"),
    reviewPanel: document.querySelector("#reviewPanel"),
    submitPanel: document.querySelector("#submitPanel"),
    mockPanel: document.querySelector("#mockPanel"),
    transactionForm: document.querySelector("#transactionForm"),
    transactionError: document.querySelector("#transactionError"),
    transactionSubmit: document.querySelector("#transactionSubmit"),
    mockGrid: document.querySelector("#mockGrid"),
    generateAllButton: document.querySelector("#generateAllButton"),
    confirmDialog: document.querySelector("#confirmDialog"),
    dialogTitle: document.querySelector("#dialogTitle"),
    dialogCopy: document.querySelector("#dialogCopy"),
    dialogCancel: document.querySelector("#dialogCancel"),
    dialogConfirm: document.querySelector("#dialogConfirm"),
};

function decodeToken(token) {
    try {
        const payload = token.split(".")[1]
            .replace(/-/g, "+")
            .replace(/_/g, "/");
        const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, "=");
        return JSON.parse(atob(padded));
    } catch {
        return {};
    }
}

function setNotice(message, isError = false) {
    elements.notice.textContent = message;
    elements.notice.className = `notice visible${isError ? " error" : ""}`;
}

function clearNotice() {
    elements.notice.className = "notice";
    elements.notice.textContent = "";
}

async function api(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };
    if (state.token) {
        headers.Authorization = `Bearer ${state.token}`;
    }

    let response;
    try {
        response = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers,
        });
    } catch {
        throw new Error("Cannot reach the FraudShield API. Check that the backend is running.");
    }

    const text = await response.text();
    let body = {};
    if (text) {
        try {
            body = JSON.parse(text);
        } catch {
            body = { detail: text };
        }
    }

    if (!response.ok) {
        const detail = body.detail || body.message || body.error ||
            `Request failed (${response.status})`;
        throw new Error(detail);
    }
    return body;
}

function showApp() {
    elements.loginView.classList.add("hidden");
    elements.appView.classList.remove("hidden");
    const claims = decodeToken(state.token);
    const username = claims.sub || "Analyst";
    const initial = username.charAt(0).toUpperCase();
    elements.analystName.textContent = username;
    elements.profileName.textContent = username;
    elements.analystInitial.textContent = initial;
    elements.profileInitial.textContent = initial;
    elements.analystRole.textContent = claims.role
        ? claims.role.toLowerCase()
        : "session";
    showPanel("review");
}

function showLogin() {
    elements.appView.classList.add("hidden");
    elements.loginView.classList.remove("hidden");
}

function showPanel(panelName) {
    state.panel = panelName;
    elements.reviewPanel.classList.toggle("active", panelName === "review");
    elements.submitPanel.classList.toggle("active", panelName === "submit");
    elements.mockPanel.classList.toggle("active", panelName === "mock");

    document.querySelectorAll("[data-panel]").forEach((button) => {
        button.classList.toggle("active", button.dataset.panel === panelName);
    });

    if (panelName === "review") {
        loadTransactions();
    }
}

async function authenticate(event) {
    event.preventDefault();
    elements.authError.textContent = "";
    const username = elements.username.value.trim();
    const password = elements.password.value;

    if (!username || password.length < 6) {
        elements.authError.textContent =
            "Enter a username and a password of at least 6 characters.";
        return;
    }

    elements.authSubmit.disabled = true;
    elements.authSubmit.querySelector("span").textContent =
        state.registerMode ? "Creating account…" : "Logging in…";

    try {
        if (state.registerMode) {
            await api("/auth/register", {
                method: "POST",
                body: JSON.stringify({ username, password }),
            });
        }
        const result = await api("/auth/login", {
            method: "POST",
            body: JSON.stringify({ username, password }),
        });
        state.token = result.token;
        sessionStorage.setItem(TOKEN_KEY, state.token);
        showApp();
    } catch (error) {
        elements.authError.textContent = error.message;
    } finally {
        elements.authSubmit.disabled = false;
        elements.authSubmit.querySelector("span").textContent =
            state.registerMode ? "Create account" : "Log in";
    }
}

function toggleAuthMode() {
    state.registerMode = !state.registerMode;
    elements.authTitle.textContent = state.registerMode
        ? "Create an account"
        : "Welcome back";
    elements.authSubtitle.textContent = state.registerMode
        ? "Create your analyst account."
        : "Sign in to your FraudShield workspace.";
    elements.authSubmit.querySelector("span").textContent =
        state.registerMode ? "Create account" : "Log in";
    elements.authToggle.textContent =
        state.registerMode ? "Already have an account? Log in" : "Create a new account";
    elements.password.autocomplete =
        state.registerMode ? "new-password" : "current-password";
    elements.authError.textContent = "";
}

function formatAmount(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(amount);
}

function formatDate(value) {
    if (!value) return "Not recorded";
    return new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

function escapeHtml(value) {
    const element = document.createElement("div");
    element.textContent = value == null ? "" : String(value);
    return element.innerHTML;
}

function transactionCard(transaction) {
    const reviewPending = state.filter === "UNREVIEWED";
    const score = transaction.mlScore == null
        ? "No ML score"
        : `${Math.round(transaction.mlScore * 100)}%`;
    const evidence = [
        transaction.riskReason
            ? `<span class="risk-chip">${escapeHtml(transaction.riskReason)}</span>`
            : "",
        `<span>ML ${escapeHtml(score)}</span>`,
        transaction.scoredBy ? `<span>${escapeHtml(transaction.scoredBy)}</span>` : "",
    ].filter(Boolean).join("");

    const actions = reviewPending
        ? `<div class="case-actions">
               <button class="review-button fraud" data-review="CONFIRMED_FRAUD"
                       data-id="${transaction.id}">Confirm fraud</button>
               <button class="review-button false" data-review="FALSE_ALARM"
                       data-id="${transaction.id}">False alarm</button>
           </div>`
        : `<div class="reviewed-note">
               <strong>${escapeHtml(transaction.reviewedBy || "Analyst")}</strong>
               <span>${escapeHtml(formatDate(transaction.reviewedAt))}</span>
           </div>`;

    return `<article class="transaction-card">
        <div class="post-head">
            <span class="avatar">F</span>
            <div>
                <strong>FraudShield case #${String(transaction.id).padStart(4, "0")}</strong>
                <span>${escapeHtml(formatDate(transaction.createdAt))}</span>
            </div>
        </div>
        <div class="post-body">
            <h3>${escapeHtml(formatAmount(transaction.amount))} · ${escapeHtml(transaction.merchant)}</h3>
            <p>${escapeHtml(transaction.category || "Uncategorized")} · ${escapeHtml(transaction.location)}</p>
            <div class="evidence-row">${evidence}</div>
        </div>
        ${actions}
    </article>`;
}

function renderTransactions() {
    const transactions = state.transactions[state.filter] || [];
    const titles = {
        UNREVIEWED: "Awaiting review",
        CONFIRMED_FRAUD: "Confirmed fraud",
        FALSE_ALARM: "False alarms",
    };
    const subtitles = {
        UNREVIEWED: "Review model and rule evidence before recording a verdict.",
        CONFIRMED_FRAUD: "Cases previously confirmed as fraud.",
        FALSE_ALARM: "Cases previously marked as false alarms.",
    };
    elements.pageTitle.textContent = titles[state.filter];
    elements.pageSubtitle.textContent = subtitles[state.filter];

    if (!transactions.length) {
        elements.transactionList.innerHTML = `<div class="empty-state">
            <span>◇</span>
            <h3>No cases here yet</h3>
            <p>Create a manual case or use the Mock Data Lab.</p>
        </div>`;
        return;
    }

    elements.transactionList.innerHTML = transactions.map(transactionCard).join("");
}

function updateSummary() {
    const unreviewed = state.transactions.UNREVIEWED || [];
    const confirmed = state.transactions.CONFIRMED_FRAUD || [];
    const falseAlarm = state.transactions.FALSE_ALARM || [];
    elements.unreviewedCount.textContent = unreviewed.length;
    elements.confirmedCount.textContent = confirmed.length;
    elements.falseAlarmCount.textContent = falseAlarm.length;
    elements.summaryUnreviewed.textContent = unreviewed.length;
    elements.summaryConfirmed.textContent = confirmed.length;
    elements.summaryFalse.textContent = falseAlarm.length;
}

async function loadTransactions() {
    clearNotice();
    elements.transactionList.innerHTML =
        '<div class="empty-state"><span>↻</span><h3>Loading cases…</h3></div>';
    elements.refreshButton.disabled = true;

    try {
        const responses = await Promise.all(
            FILTERS.map((filter) =>
                api(`/transactions/flagged?review=${filter}&limit=200`)
                    .then((transactions) => [filter, transactions])
            )
        );
        state.transactions = Object.fromEntries(responses);
        updateSummary();
        renderTransactions();
    } catch (error) {
        setNotice(error.message, true);
        elements.transactionList.innerHTML = "";
    } finally {
        elements.refreshButton.disabled = false;
    }
}

function selectFilter(filter) {
    state.filter = filter;
    document.querySelectorAll(".filter-button").forEach((button) => {
        button.classList.toggle("active", button.dataset.filter === filter);
    });
    renderTransactions();
}

function openReviewDialog(id, verdict) {
    state.pendingReview = { id, verdict };
    const confirmed = verdict === "CONFIRMED_FRAUD";
    elements.dialogTitle.textContent = confirmed
        ? "Confirm this fraud?"
        : "Mark this as a false alarm?";
    elements.dialogCopy.textContent = confirmed
        ? "The case will be recorded as confirmed fraud."
        : "The case will be recorded as a false alarm.";
    elements.dialogConfirm.textContent = confirmed
        ? "Confirm fraud"
        : "Mark false alarm";
    elements.confirmDialog.classList.remove("hidden");
}

function closeReviewDialog() {
    state.pendingReview = null;
    elements.confirmDialog.classList.add("hidden");
}

async function submitReview() {
    if (!state.pendingReview) return;
    const { id, verdict } = state.pendingReview;
    elements.dialogConfirm.disabled = true;

    try {
        await api(`/transactions/${id}/review`, {
            method: "POST",
            body: JSON.stringify({ verdict }),
        });
        closeReviewDialog();
        setNotice(`Case #${id} was recorded successfully.`);
        await loadTransactions();
    } catch (error) {
        closeReviewDialog();
        setNotice(error.message, true);
    } finally {
        elements.dialogConfirm.disabled = false;
    }
}

async function submitTransaction(event) {
    event.preventDefault();
    elements.transactionError.textContent = "";
    const form = new FormData(elements.transactionForm);
    const body = {
        userId: Number(form.get("userId")),
        amount: Number(form.get("amount")),
        merchant: form.get("merchant").trim(),
        category: form.get("category"),
        location: form.get("location").trim(),
    };

    if (!body.userId || body.amount <= 0 || !body.merchant || !body.location) {
        elements.transactionError.textContent =
            "Complete every field and enter a positive amount.";
        return;
    }

    elements.transactionSubmit.disabled = true;
    elements.transactionSubmit.textContent = "Submitting…";

    try {
        const transaction = await api("/transactions", {
            method: "POST",
            body: JSON.stringify(body),
        });
        elements.transactionForm.reset();
        showPanel("review");
        setNotice(`Transaction #${transaction.id} was submitted and is now being scored.`);
        await loadTransactions();
    } catch (error) {
        elements.transactionError.textContent = error.message;
    } finally {
        elements.transactionSubmit.disabled = false;
        elements.transactionSubmit.textContent = "Submit transaction";
    }
}

async function submitCase(body) {
    await api("/transactions", {
        method: "POST",
        body: JSON.stringify(body),
    });
}

function randomUserId() {
    return Math.floor(Math.random() * 4000) + 5000;
}

async function generateScenario(id) {
    const userId = randomUserId();
    const common = {
        merchant: ["Amazon", "Flipkart", "Uber", "Zomato"][Math.floor(Math.random() * 4)],
        category: ["shopping_net", "travel", "food_dining", "gas_transport"][Math.floor(Math.random() * 4)],
        location: ["Delhi", "Mumbai", "Bangalore", "Chennai"][Math.floor(Math.random() * 4)],
    };

    if (id === "high") {
        await submitCase({ ...common, userId, amount: 250000 });
    } else if (id === "normal") {
        await submitCase({ ...common, userId, amount: 120, category: "food_dining" });
    } else if (id === "location") {
        await submitCase({
            ...common,
            userId,
            amount: 300,
            location: "Delhi",
        });
        await submitCase({
            ...common,
            userId,
            amount: 450,
            location: "Bangalore",
        });
    } else if (id === "velocity") {
        for (let index = 0; index < 6; index += 1) {
            await submitCase({
                ...common,
                userId,
                amount: 75 + index,
                category: "shopping_pos",
                location: "Chennai",
            });
        }
    }
}

function renderMockGrid() {
    elements.mockGrid.innerHTML = MOCK_SCENARIOS.map((scenario) => `
        <article class="mock-card">
            <span class="mock-icon">${scenario.icon}</span>
            <h3>${scenario.title}</h3>
            <p>${scenario.description}</p>
            <button class="mock-button" data-scenario="${scenario.id}">
                ${scenario.action}
            </button>
        </article>
    `).join("");
}

async function generateMockScenario(id) {
    try {
        await generateScenario(id);
        showPanel("review");
        setNotice("Mock cases were submitted and are now being scored.");
        await loadTransactions();
    } catch (error) {
        setNotice(error.message, true);
    }
}

async function generateAllMockCases() {
    elements.generateAllButton.disabled = true;
    elements.generateAllButton.textContent = "Generating…";
    try {
        await generateScenario("high");
        await generateScenario("normal");
        await generateScenario("location");
        await generateScenario("velocity");
        showPanel("review");
        await loadTransactions();
        setNotice("Ten mock cases were submitted and are now being scored.");
    } catch (error) {
        setNotice(error.message, true);
    } finally {
        elements.generateAllButton.disabled = false;
        elements.generateAllButton.textContent = "Generate 10 cases";
    }
}

function logout() {
    state.token = null;
    state.transactions = {};
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin();
}

elements.authForm.addEventListener("submit", authenticate);
elements.authToggle.addEventListener("click", toggleAuthMode);
elements.refreshButton.addEventListener("click", loadTransactions);
elements.logoutButton.addEventListener("click", logout);
elements.transactionForm.addEventListener("submit", submitTransaction);
elements.generateAllButton.addEventListener("click", generateAllMockCases);
elements.dialogCancel.addEventListener("click", closeReviewDialog);
elements.dialogConfirm.addEventListener("click", submitReview);

document.querySelectorAll("[data-panel]").forEach((button) => {
    button.addEventListener("click", () => showPanel(button.dataset.panel));
});

document.querySelectorAll(".filter-button").forEach((button) => {
    button.addEventListener("click", () => selectFilter(button.dataset.filter));
});

elements.transactionList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-review]");
    if (button) {
        openReviewDialog(Number(button.dataset.id), button.dataset.review);
    }
});

elements.mockGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-scenario]");
    if (button) {
        generateMockScenario(button.dataset.scenario);
    }
});

renderMockGrid();

if (state.token) {
    showApp();
} else {
    showLogin();
}
