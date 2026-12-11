const API_BASE = window.FRAUDSHIELD_API_URL || "http://localhost:8080";
const TOKEN_KEY = "fraudshield.token";
const FILTERS = ["UNREVIEWED", "CONFIRMED_FRAUD", "FALSE_ALARM"];

const state = {
    token: sessionStorage.getItem(TOKEN_KEY),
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
    currentFilterLabel: document.querySelector("#currentFilterLabel"),
    pageTitle: document.querySelector("#pageTitle"),
    visibleCount: document.querySelector("#visibleCount"),
    highestScore: document.querySelector("#highestScore"),
    reviewMode: document.querySelector("#reviewMode"),
    unreviewedCount: document.querySelector("#unreviewedCount"),
    confirmedCount: document.querySelector("#confirmedCount"),
    falseAlarmCount: document.querySelector("#falseAlarmCount"),
    analystName: document.querySelector("#analystName"),
    analystInitial: document.querySelector("#analystInitial"),
    analystRole: document.querySelector("#analystRole"),
    refreshButton: document.querySelector("#refreshButton"),
    logoutButton: document.querySelector("#logoutButton"),
    confirmDialog: document.querySelector("#confirmDialog"),
    dialogTitle: document.querySelector("#dialogTitle"),
    dialogCopy: document.querySelector("#dialogCopy"),
    dialogCancel: document.querySelector("#dialogCancel"),
    dialogConfirm: document.querySelector("#dialogConfirm"),
};

function decodeToken(token) {
    try {
        const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(payload));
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
        const detail = body.detail || body.message || body.error || `Request failed (${response.status})`;
        throw new Error(detail);
    }
    return body;
}

function showApp() {
    elements.loginView.classList.add("hidden");
    elements.appView.classList.remove("hidden");
    const claims = decodeToken(state.token);
    const username = claims.sub || "Analyst";
    elements.analystName.textContent = username;
    elements.analystInitial.textContent = username.charAt(0).toUpperCase();
    elements.analystRole.textContent = claims.role ? claims.role.toLowerCase() : "session";
    loadTransactions();
}

function showLogin() {
    elements.appView.classList.add("hidden");
    elements.loginView.classList.remove("hidden");
}

async function authenticate(event) {
    event.preventDefault();
    elements.authError.textContent = "";
    const username = elements.username.value.trim();
    const password = elements.password.value;
    const endpoint = state.registerMode ? "/auth/register" : "/auth/login";

    if (!username || password.length < 6) {
        elements.authError.textContent = "Enter a username and a password of at least 6 characters.";
        return;
    }

    elements.authSubmit.disabled = true;
    elements.authSubmit.querySelector("span").textContent =
        state.registerMode ? "Creating account…" : "Signing in…";

    try {
        if (state.registerMode) {
            await api(endpoint, {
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
            state.registerMode ? "Create account" : "Sign in";
    }
}

function toggleAuthMode() {
    state.registerMode = !state.registerMode;
    elements.authTitle.textContent = state.registerMode ? "Create an account" : "Enter the desk";
    elements.authSubtitle.textContent = state.registerMode
        ? "Create a new analyst account."
        : "Sign in with your analyst account.";
    elements.authSubmit.querySelector("span").textContent =
        state.registerMode ? "Create account" : "Sign in";
    elements.authToggle.textContent =
        state.registerMode ? "Already have an account? Sign in" : "Create an account";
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
        transaction.riskReason ? `<span class="risk-reason">${escapeHtml(transaction.riskReason)}</span>` : "",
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
               <strong>${escapeHtml(transaction.reviewedBy || "Analyst")}</strong><br>
               ${escapeHtml(formatDate(transaction.reviewedAt))}
           </div>`;

    return `<article class="transaction-card">
        <div class="case-number">#${String(transaction.id).padStart(4, "0")}</div>
        <div class="case-main">
            <h3>${escapeHtml(formatAmount(transaction.amount))} · ${escapeHtml(transaction.merchant)}</h3>
            <p class="case-meta">
                <span>${escapeHtml(transaction.category || "Uncategorized")}</span>
                <span>${escapeHtml(transaction.location)}</span>
                <span>${escapeHtml(formatDate(transaction.createdAt))}</span>
            </p>
            <p class="case-evidence">${evidence}</p>
        </div>
        ${actions}
    </article>`;
}

function renderTransactions() {
    const transactions = state.transactions[state.filter] || [];
    elements.currentFilterLabel.textContent =
        state.filter === "UNREVIEWED" ? "Awaiting review"
        : state.filter === "CONFIRMED_FRAUD" ? "Confirmed fraud"
        : "False alarms";
    elements.pageTitle.textContent = elements.currentFilterLabel.textContent;
    elements.visibleCount.textContent = transactions.length;
    elements.reviewMode.textContent =
        state.filter === "UNREVIEWED" ? "Pending" : "Recorded";

    const scores = transactions
        .map((transaction) => transaction.mlScore)
        .filter((score) => typeof score === "number");
    elements.highestScore.textContent = scores.length
        ? `${Math.round(Math.max(...scores) * 100)}%`
        : "—";

    if (!transactions.length) {
        elements.transactionList.innerHTML = `<div class="empty-state">
            <h3>No cases in this view</h3>
            <p>Refresh after new transactions are scored.</p>
        </div>`;
        return;
    }

    elements.transactionList.innerHTML = transactions.map(transactionCard).join("");
}

async function loadTransactions() {
    clearNotice();
    elements.transactionList.innerHTML =
        '<div class="empty-state"><h3>Opening the casebook…</h3></div>';
    elements.refreshButton.disabled = true;

    try {
        const responses = await Promise.all(
            FILTERS.map((filter) =>
                api(`/transactions/flagged?review=${filter}&limit=200`)
                    .then((transactions) => [filter, transactions])
            )
        );
        state.transactions = Object.fromEntries(responses);
        elements.unreviewedCount.textContent =
            state.transactions.UNREVIEWED.length;
        elements.confirmedCount.textContent =
            state.transactions.CONFIRMED_FRAUD.length;
        elements.falseAlarmCount.textContent =
            state.transactions.FALSE_ALARM.length;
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
    document.querySelectorAll(".nav-button").forEach((button) => {
        button.classList.toggle("active", button.dataset.filter === filter);
    });
    renderTransactions();
}

function openReviewDialog(id, verdict) {
    state.pendingReview = { id, verdict };
    const confirmed = verdict === "CONFIRMED_FRAUD";
    elements.dialogTitle.textContent = confirmed
        ? "Mark this case as confirmed fraud?"
        : "Mark this case as a false alarm?";
    elements.dialogCopy.textContent = confirmed
        ? "The case will be recorded as confirmed fraud and included in retraining."
        : "The case will be recorded as a false alarm and included in retraining.";
    elements.dialogConfirm.textContent = confirmed ? "Confirm fraud" : "Mark false alarm";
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
elements.dialogCancel.addEventListener("click", closeReviewDialog);
elements.dialogConfirm.addEventListener("click", submitReview);

document.querySelectorAll(".nav-button").forEach((button) => {
    button.addEventListener("click", () => selectFilter(button.dataset.filter));
});

elements.transactionList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-review]");
    if (button) {
        openReviewDialog(Number(button.dataset.id), button.dataset.review);
    }
});

if (state.token) {
    showApp();
} else {
    showLogin();
}
