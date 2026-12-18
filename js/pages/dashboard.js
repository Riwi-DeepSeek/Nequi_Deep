// =====================================================================
// SCRUM-82: dashboard con datos reales
// ---------------------------------------------------------------------
// - Saldo disponible = suma del saldo de todas las cuentas del usuario.
// - Últimos 5 movimientos de todas sus cuentas.
// - El ojo oculta el saldo y se recuerda durante la sesión.
// - Al volver a la pestaña (por ejemplo, después de depositar en otra)
//   se vuelven a pedir los datos para que el saldo esté al día.
// =====================================================================

import { requireAuth } from "../utils/guard.js";
import { logout } from "../services/authService.js";
import { getAccountsByUser, getLatestTransactions } from "../api.js";

const MOVEMENTS_LIMIT = 5;
const HIDE_KEY = "hideBalance";
const INCOME_TYPES = ["deposit", "transfer_received"];

const money = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
});

const shortDate = new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
});

// Sin sesión válida, requireAuth manda al login y el resto no se ejecuta
const user = await requireAuth();

const elements = {
    balanceLoading: document.getElementById("balance-loading"),
    balanceError: document.getElementById("balance-error"),
    balanceContent: document.getElementById("balance-content"),
    totalBalance: document.getElementById("total-balance"),
    accountsCount: document.getElementById("accounts-count"),
    toggle: document.getElementById("toggle-balance"),
    movementsLoading: document.getElementById("movements-loading"),
    movementsEmpty: document.getElementById("movements-empty"),
    movementsError: document.getElementById("movements-error"),
    movementsList: document.getElementById("movements-list"),
    template: document.getElementById("movement-item-template"),
};

let totalBalance = 0;
let isHidden = sessionStorage.getItem(HIDE_KEY) === "true";

// ---------- Saldo ----------

function renderBalance() {
    elements.totalBalance.textContent = isHidden ? "$ ••••••" : money.format(totalBalance);
    elements.toggle.setAttribute("aria-pressed", String(isHidden));
    elements.toggle.setAttribute("aria-label", isHidden ? "Mostrar saldo" : "Ocultar saldo");
}

function showBalanceState(state) {
    elements.balanceLoading.hidden = state !== "loading";
    elements.balanceError.hidden = state !== "error";
    elements.balanceContent.hidden = state !== "content";
}

// ---------- Movimientos ----------

function showMovementsState(state) {
    elements.movementsLoading.hidden = state !== "loading";
    elements.movementsEmpty.hidden = state !== "empty";
    elements.movementsError.hidden = state !== "error";
    elements.movementsList.hidden = state !== "list";
}

function renderMovements(movements) {
    if (movements.length === 0) {
        showMovementsState("empty");
        return;
    }

    const items = movements.map((movement) => {
        const item = elements.template.content.firstElementChild.cloneNode(true);
        const isIncome = INCOME_TYPES.includes(movement.type);
        const amount = item.querySelector('[data-field="amount"]');
        const icon = item.querySelector('[data-field="icon"] svg');

        item.querySelector('[data-field="description"]').textContent = movement.description;
        item.querySelector('[data-field="date"]').textContent = shortDate.format(new Date(movement.date));

        amount.textContent = `${isIncome ? "+" : "-"} ${money.format(movement.amount)}`;
        amount.classList.toggle("text-success", isIncome);
        amount.classList.toggle("text-error", !isIncome);

        // Flecha hacia abajo si entra plata, hacia arriba si sale
        icon.classList.add(isIncome ? "rotate-90" : "-rotate-90");

        return item;
    });

    elements.movementsList.replaceChildren(...items);
    showMovementsState("list");
}

// ---------- Cargar datos ----------

async function loadDashboard() {
    showBalanceState("loading");
    showMovementsState("loading");

    let accounts;
    try {
        accounts = await getAccountsByUser(user.id);
    } catch (error) {
        console.error(error);
        showBalanceState("error");
        showMovementsState("error");
        return;
    }

    totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
    elements.accountsCount.textContent = accounts.length;
    renderBalance();
    showBalanceState("content");

    try {
        const movements = await getLatestTransactions(
            accounts.map((account) => account.id),
            MOVEMENTS_LIMIT
        );
        renderMovements(movements);
    } catch (error) {
        console.error(error);
        showMovementsState("error");
    }
}

// ---------- Eventos ----------

document.querySelectorAll("[data-user-name]").forEach((element) => {
    element.textContent = (user.name || "Usuario").trim().split(" ")[0];
});

document.querySelectorAll("[data-user-initial]").forEach((element) => {
    element.textContent = (user.name || "U").trim().charAt(0).toUpperCase();
});

document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", logout);
});

elements.toggle.addEventListener("click", () => {
    isHidden = !isHidden;
    sessionStorage.setItem(HIDE_KEY, String(isHidden));
    renderBalance();
});

document.getElementById("balance-retry").addEventListener("click", loadDashboard);
document.getElementById("movements-retry").addEventListener("click", loadDashboard);

// Al volver a esta pestaña, refrescar para mostrar el saldo actualizado
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        loadDashboard();
    }
});

loadDashboard();
