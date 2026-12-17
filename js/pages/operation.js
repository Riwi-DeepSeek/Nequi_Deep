// =====================================================================
// Vista de depósitos y retiros (deposit.html y withdraw.html)
// ---------------------------------------------------------------------
// La misma lógica sirve para las dos páginas: el <body> dice cuál es
// con data-operation="deposit" o data-operation="withdrawal".
//
// Resultado incierto: si la petición no tuvo respuesta (servidor caído,
// red cortada o más de 15 s), no sabemos si el saldo cambió. En ese caso:
//   - se bloquean la cuenta y el monto,
//   - se guarda la operación tal cual se envió (con su operationId),
//   - "Reintentar" vuelve a enviar EXACTAMENTE esos datos.
// Como el servidor reconoce el operationId, reintentar nunca cobra dos
// veces: si ya se había aplicado, devuelve el comprobante anterior.
// =====================================================================

import { requireAuth } from "../utils/guard.js";
import { logout } from "../services/authService.js";
import { getAccountsByUser, getTransactionsByAccount } from "../api.js";
import {
    prepareOperation,
    executeOperation,
    formatCOP,
} from "../services/operationService.js";

const TYPE = document.body.dataset.operation; // "deposit" o "withdrawal"

const TEXTS = {
    deposit: {
        verb: "Depositar",
        success: "¡Depósito exitoso!",
        busy: "Depositando...",
    },
    withdrawal: {
        verb: "Retirar",
        success: "¡Retiro exitoso!",
        busy: "Retirando...",
    },
}[TYPE];

const ACCOUNT_TYPES = { savings: "Ahorros", checking: "Corriente" };
const PINK = "#E5007D";
const MOVEMENTS_LIMIT = 5;

// La operación incierta se guarda en sessionStorage para que el bloqueo
// siga aunque la persona recargue la página.
const PENDING_KEY = `pendingOperation:${TYPE}`;

const shortDate = new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});

// Sin sesión válida, requireAuth manda al login y el resto no se ejecuta
const user = await requireAuth();

const elements = {
    form: document.getElementById("op-form"),
    account: document.getElementById("op-account"),
    amount: document.getElementById("op-amount"),
    submit: document.getElementById("op-submit"),
    error: document.getElementById("op-error"),
    uncertain: document.getElementById("op-uncertain"),
    uncertainDetail: document.getElementById("op-uncertain-detail"),
    retry: document.getElementById("op-retry"),
    noAccounts: document.getElementById("op-no-accounts"),
    balance: document.getElementById("op-balance"),
    accountName: document.getElementById("op-account-name"),
    balanceLoading: document.getElementById("balance-loading"),
    movementsLoading: document.getElementById("movements-loading"),
    movementsEmpty: document.getElementById("movements-empty"),
    movementsError: document.getElementById("movements-error"),
    movementsList: document.getElementById("movements-list"),
    template: document.getElementById("movement-item-template"),
};

let accounts = [];
let isSending = false;
let pending = loadPending(); // operación de resultado incierto, o null

// ---------- Operación pendiente (resultado incierto) ----------

function loadPending() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY));
        // Solo sirve si es de este usuario y de este tipo de operación
        if (saved && saved.userId === user.id && saved.type === TYPE) {
            return Object.freeze(saved);
        }
    } catch {
        // Si está dañada, se ignora
    }
    sessionStorage.removeItem(PENDING_KEY);
    return null;
}

function savePending(data) {
    pending = data;
    if (data) {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(data));
    } else {
        sessionStorage.removeItem(PENDING_KEY);
    }
}

// Error sin respuesta del servidor (status null) o puerta de enlace caída:
// no sabemos si la operación se guardó.
function isUncertain(error) {
    return error?.name === "ApiError" && (error.status === null || error.status >= 502);
}

// ---------- Pintar el formulario ----------

function showError(message) {
    elements.error.textContent = message;
    elements.error.hidden = !message;
}

function accountLabel(account) {
    const type = ACCOUNT_TYPES[account.type] || "Cuenta";
    return `${type} ****${account.number.slice(-4)}`;
}

// Bloquea o libera el formulario según el estado
function renderFormState() {
    const locked = Boolean(pending);

    if (locked) {
        // Mostrar los datos ORIGINALES de la operación incierta
        elements.account.value = String(pending.accountId);
        elements.amount.value = String(pending.amount);
        elements.uncertainDetail.textContent =
            `${TEXTS.verb} ${formatCOP(pending.amount)} en la cuenta ${accountName(pending.accountId)}.`;
    }

    elements.account.disabled = locked || isSending;
    elements.amount.readOnly = locked || isSending;
    elements.submit.disabled = locked || isSending;
    elements.retry.disabled = isSending;
    elements.uncertain.hidden = !locked;
    elements.submit.textContent = isSending && !locked ? TEXTS.busy : TEXTS.verb;
    elements.retry.textContent = isSending && locked ? "Reintentando..." : "Reintentar";
}

function accountName(accountId) {
    const account = accounts.find((item) => item.id === Number(accountId));
    return account ? accountLabel(account) : `#${accountId}`;
}

function selectedAccount() {
    return accounts.find((account) => account.id === Number(elements.account.value)) || null;
}

// ---------- Saldo y movimientos de la cuenta ----------

function renderBalance() {
    const account = selectedAccount();
    elements.accountName.textContent = account ? accountLabel(account) : "";
    elements.balance.textContent = account ? formatCOP(account.balance) : formatCOP(0);
}

function renderMovements(movements) {
    elements.movementsEmpty.hidden = movements.length > 0;

    const items = movements.map((movement) => {
        const item = elements.template.content.firstElementChild.cloneNode(true);
        const isIncome = ["deposit", "transfer_received"].includes(movement.type);
        const amount = item.querySelector('[data-field="amount"]');
        const icon = item.querySelector('[data-field="icon"]');

        item.querySelector('[data-field="description"]').textContent = movement.description;
        item.querySelector('[data-field="date"]').textContent = shortDate.format(new Date(movement.date));
        amount.textContent = `${isIncome ? "+" : "-"} ${formatCOP(movement.amount)}`;
        amount.classList.add(isIncome ? "text-success" : "text-error");
        // La flecha apunta hacia arriba (sale plata); al entrar se voltea
        icon.classList.toggle("rotate-180", isIncome);

        return item;
    });

    elements.movementsList.replaceChildren(...items);
}

// Vuelve a pedir al servidor la cuenta y sus movimientos.
// Se llama al cargar, al cambiar de cuenta y después de cada operación
// exitosa, para mostrar el saldo real sin recargar la página.
async function refreshAccountData() {
    elements.balanceLoading.hidden = false;
    elements.movementsLoading.hidden = false;
    elements.movementsError.hidden = true;

    try {
        accounts = await getAccountsByUser(user.id);
        renderBalance();
    } catch (error) {
        console.error(error);
    } finally {
        elements.balanceLoading.hidden = true;
    }

    const account = selectedAccount();

    if (!account) {
        elements.movementsLoading.hidden = true;
        renderMovements([]);
        return;
    }

    try {
        const movements = await getTransactionsByAccount(account.id);
        renderMovements(movements.slice(0, MOVEMENTS_LIMIT));
    } catch (error) {
        console.error(error);
        elements.movementsList.replaceChildren();
        elements.movementsEmpty.hidden = true;
        elements.movementsError.hidden = false;
    } finally {
        elements.movementsLoading.hidden = true;
    }
}

// ---------- Hacer la operación ----------

// Ejemplos:
//   await handleOperation("deposit", 1, "50000");
//   await handleOperation("withdrawal", 1, "30000");
export async function handleOperation(type, accountId, input) {
    if (isSending) {
        return null;
    }

    showError("");

    let data;
    try {
        // Si hay una operación incierta se reutiliza tal cual (mismo operationId).
        // Si no, se prepara una nueva con un operationId nuevo.
        data = pending ?? prepareOperation(type, accountId, input);
    } catch (error) {
        showError(error.message);
        return null;
    }

    isSending = true;
    renderFormState();

    try {
        const receipt = await executeOperation(data);

        // Éxito (201 nueva o 200 ya registrada): se libera el formulario
        savePending(null);
        elements.amount.value = "";
        isSending = false;
        renderFormState();

        await refreshAccountData();

        Swal.fire({
            icon: "success",
            title: TEXTS.success,
            html: `${formatCOP(receipt.amount)} en ${accountName(receipt.accountId)}.<br>Nuevo saldo: <b>${formatCOP(receipt.balanceAfter)}</b>`,
            confirmButtonColor: PINK,
        });

        return receipt;
    } catch (error) {
        if (isUncertain(error)) {
            // No sabemos si se aplicó: guardar y bloquear
            savePending(data);
        } else {
            // El servidor respondió que NO se hizo: se puede corregir y volver a intentar
            savePending(null);
            showError(error.message);
        }
        return null;
    } finally {
        isSending = false;
        renderFormState();
    }
}

// ---------- Eventos ----------

elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleOperation(TYPE, elements.account.value, elements.amount.value);
});

elements.retry.addEventListener("click", () => {
    if (pending) {
        handleOperation(pending.type, pending.accountId, String(pending.amount));
    }
});

elements.account.addEventListener("change", () => {
    const url = new URL(window.location.href);
    url.searchParams.set("account", elements.account.value);
    history.replaceState(null, "", url);
    refreshAccountData();
});

document.querySelectorAll("[data-user-initial]").forEach((element) => {
    element.textContent = (user.name || "U").trim().charAt(0).toUpperCase();
});

document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", logout);
});

// ---------- Carga inicial ----------

async function init() {
    try {
        accounts = await getAccountsByUser(user.id);
    } catch (error) {
        showError(error.message);
        return;
    }

    const active = accounts.filter((account) => account.status === "active");

    if (active.length === 0 && !pending) {
        elements.form.hidden = true;
        elements.noAccounts.hidden = false;
        return;
    }

    elements.account.replaceChildren(
        ...active.map((account) => new Option(accountLabel(account), account.id))
    );

    // Cuenta elegida: la de la operación pendiente, la de ?account=... o la primera
    const fromUrl = new URLSearchParams(window.location.search).get("account");
    if (fromUrl && active.some((account) => String(account.id) === fromUrl)) {
        elements.account.value = fromUrl;
    }

    renderFormState();
    await refreshAccountData();
}

init();
