// =====================================================================
// Vista de transferencias (transfer.html) — SCRUM-73
// ---------------------------------------------------------------------
// - Origen: una cuenta propia activa.
// - Destino: otra cuenta propia o el número de cuenta de otra persona.
// - Resultado incierto: igual que en depositar y retirar, se bloquea el
//   formulario con los datos originales y "Reintentar" reenvía la misma
//   transferencia con el mismo operationId (nunca se cobra dos veces).
// - Tras una transferencia exitosa se vuelven a consultar la cuenta y
//   sus movimientos, sin recargar la página.
// =====================================================================

import { requireAuth } from "../utils/guard.js";
import { logout } from "../services/authService.js";
import { getAccountsByUser, getTransactionsByAccount } from "../api.js";
import { prepareTransfer, executeTransfer } from "../services/transferService.js";
import { formatCOP } from "../services/operationService.js";
import { loadPending, savePending, isUncertain } from "../utils/pendingOperation.js";

const PENDING_KEY = "pendingOperation:transfer";
const PINK = "#E5007D";
const GRAPE = "#260027";
const MOVEMENTS_LIMIT = 5;
const ACCOUNT_TYPES = { savings: "Ahorros", checking: "Corriente" };
const INCOME_TYPES = ["deposit", "transfer_received"];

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
    form: document.getElementById("tr-form"),
    from: document.getElementById("tr-from"),
    modeOwn: document.getElementById("tr-mode-own"),
    modeOther: document.getElementById("tr-mode-other"),
    ownGroup: document.getElementById("tr-own-group"),
    otherGroup: document.getElementById("tr-other-group"),
    toOwn: document.getElementById("tr-to-own"),
    toNumber: document.getElementById("tr-to-number"),
    amount: document.getElementById("tr-amount"),
    description: document.getElementById("tr-description"),
    submit: document.getElementById("tr-submit"),
    error: document.getElementById("tr-error"),
    uncertain: document.getElementById("tr-uncertain"),
    uncertainDetail: document.getElementById("tr-uncertain-detail"),
    retry: document.getElementById("tr-retry"),
    noAccounts: document.getElementById("tr-no-accounts"),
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
let pending = loadPending(PENDING_KEY, user.id); // transferencia incierta, o null

// ---------- Ayudas ----------

function accountLabel(account) {
    const type = ACCOUNT_TYPES[account.type] || "Cuenta";
    return `${type} ****${account.number.slice(-4)}`;
}

function activeAccounts() {
    return accounts.filter((account) => account.status === "active");
}

function originAccount() {
    return accounts.find((account) => account.id === Number(elements.from.value)) || null;
}

function showError(message) {
    elements.error.textContent = message;
    elements.error.hidden = !message;
}

function isOwnMode() {
    return elements.modeOwn.checked;
}

// Número de la cuenta destino según el modo elegido
function destinationNumber() {
    return isOwnMode() ? elements.toOwn.value : elements.toNumber.value;
}

function destinationLabel(number) {
    const own = accounts.find((account) => account.number === number);
    return own ? `tu cuenta ${accountLabel(own)}` : `la cuenta ****${number.slice(-4)}`;
}

// ---------- Formulario ----------

// Cuentas propias a las que se puede enviar: activas y distintas al origen
function fillOwnDestinations() {
    const keep = elements.toOwn.value;
    const options = activeAccounts()
        .filter((account) => account.id !== Number(elements.from.value))
        .map((account) => new Option(accountLabel(account), account.number));

    elements.toOwn.replaceChildren(...options);
    elements.modeOwn.disabled = options.length === 0;

    if (options.some((option) => option.value === keep)) {
        elements.toOwn.value = keep;
    }

    // Si no hay otra cuenta propia, solo queda "A otra persona"
    if (options.length === 0) {
        elements.modeOther.checked = true;
    }
}

function renderMode() {
    elements.ownGroup.hidden = !isOwnMode();
    elements.otherGroup.hidden = isOwnMode();
}

function renderFormState() {
    const locked = Boolean(pending);

    if (locked) {
        // Mostrar los datos ORIGINALES de la transferencia incierta
        elements.from.value = String(pending.fromAccountId);
        fillOwnDestinations();
        const own = activeAccounts().some((account) => account.number === pending.toAccountNumber);
        elements.modeOwn.checked = own;
        elements.modeOther.checked = !own;
        elements.toOwn.value = own ? pending.toAccountNumber : elements.toOwn.value;
        elements.toNumber.value = own ? "" : pending.toAccountNumber;
        elements.amount.value = String(pending.amount);
        elements.description.value = pending.description;
        elements.uncertainDetail.textContent =
            `Transferir ${formatCOP(pending.amount)} a ${destinationLabel(pending.toAccountNumber)}.`;
        renderMode();
    }

    const blocked = locked || isSending;
    elements.from.disabled = blocked;
    elements.modeOwn.disabled = blocked || elements.toOwn.options.length === 0;
    elements.modeOther.disabled = blocked;
    elements.toOwn.disabled = blocked;
    elements.toNumber.readOnly = blocked;
    elements.amount.readOnly = blocked;
    elements.description.readOnly = blocked;
    elements.submit.disabled = blocked;
    elements.retry.disabled = isSending;
    elements.uncertain.hidden = !locked;
    elements.submit.textContent = isSending && !locked ? "Transfiriendo..." : "Transferir";
    elements.retry.textContent = isSending && locked ? "Reintentando..." : "Reintentar";
}

// ---------- Saldo y movimientos de la cuenta de origen ----------

function renderMovements(movements) {
    elements.movementsEmpty.hidden = movements.length > 0;

    const items = movements.map((movement) => {
        const item = elements.template.content.firstElementChild.cloneNode(true);
        const isIncome = INCOME_TYPES.includes(movement.type);
        const amount = item.querySelector('[data-field="amount"]');

        item.querySelector('[data-field="description"]').textContent = movement.description;
        item.querySelector('[data-field="date"]').textContent = shortDate.format(new Date(movement.date));
        amount.textContent = `${isIncome ? "+" : "-"} ${formatCOP(movement.amount)}`;
        amount.classList.add(isIncome ? "text-success" : "text-error");
        // La flecha apunta hacia arriba (sale plata); al entrar se voltea
        item.querySelector('[data-field="icon"]').classList.toggle("rotate-180", isIncome);

        return item;
    });

    elements.movementsList.replaceChildren(...items);
}

// Vuelve a pedir las cuentas y los movimientos del origen al servidor
async function refreshAccountData() {
    elements.balanceLoading.hidden = false;
    elements.movementsLoading.hidden = false;
    elements.movementsError.hidden = true;

    try {
        accounts = await getAccountsByUser(user.id);
    } catch (error) {
        console.error(error);
    } finally {
        elements.balanceLoading.hidden = true;
    }

    const origin = originAccount();
    elements.accountName.textContent = origin ? accountLabel(origin) : "";
    elements.balance.textContent = formatCOP(origin ? origin.balance : 0);

    if (!origin) {
        elements.movementsLoading.hidden = true;
        renderMovements([]);
        return;
    }

    try {
        const movements = await getTransactionsByAccount(origin.id);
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

// ---------- Transferir ----------

async function confirmTransfer(data) {
    const answer = await Swal.fire({
        icon: "question",
        title: "¿Confirmas la transferencia?",
        html: `Vas a enviar <b>${formatCOP(data.amount)}</b> a ${destinationLabel(data.toAccountNumber)}.`,
        showCancelButton: true,
        confirmButtonText: "Sí, transferir",
        cancelButtonText: "Cancelar",
        confirmButtonColor: PINK,
        cancelButtonColor: GRAPE,
        reverseButtons: true,
    });
    return answer.isConfirmed;
}

export async function handleTransfer(input) {

    // Impedir envíos simultáneos
    if (isSending) {
        return null;
    }

    showError("");

    let data;

    try {
        // Reutilizar los datos originales cuando
        // exista una transferencia pendiente
        data = pending ?? prepareTransfer(input);

    } catch (error) {
        showError(error.message);
        return null;
    }

    let awaitingReceipt = false;

    // Bloquear nuevos intentos antes de confirmar
    isSending = true;

    try {

        // Confirmar únicamente transferencias nuevas
        if (!pending && !(await confirmTransfer(data))) {
            return null;
        }

        // Guardar la operación antes de enviarla
        // para recuperarla si se recarga la página
        savePending(PENDING_KEY, data);

        renderFormState();

        // Enviar la transferencia al backend
        awaitingReceipt = true;

        const receipt = await executeTransfer(data);

        awaitingReceipt = false;

        // El servidor confirmó la operación
        pending = savePending(PENDING_KEY, null);

        // Limpiar los datos del formulario
        elements.amount.value = "";
        elements.description.value = "";
        elements.toNumber.value = "";

        // Actualizar saldo y movimientos
        await refreshAccountData();

        // Mostrar comprobante
        Swal.fire({
            icon: "success",
            title: "¡Transferencia exitosa!",
            html: `${formatCOP(receipt.amount)} a ${destinationLabel(receipt.targetAccount)}.<br>Nuevo saldo: <b>${formatCOP(receipt.balanceAfter)}</b>`,
            confirmButtonColor: PINK,
        });

        return receipt;

    } catch (error) {

        // Resultado incierto por pérdida de conexión,
        // error del servidor o respuesta incompleta
        if (
            awaitingReceipt && (
                isUncertain(error) ||
                error.status >= 500 ||
                error.name !== "ApiError"
            )
        ) {
            // Conservar exactamente la misma operación
            pending = data;

        } else {

            // El servidor rechazó la operación
            if (awaitingReceipt) {
                pending = savePending(PENDING_KEY, null);
            }

            showError(error.message);
        }

        return null;

    } finally {

        // Liberar el formulario o mostrar
        // la opción de reintentar
        isSending = false;
        renderFormState();
    }
}

// ---------- Eventos ----------

elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleTransfer({
        fromAccountId: elements.from.value,
        toAccountNumber: destinationNumber(),
        amount: elements.amount.value,
        description: elements.description.value,
    });
});

elements.retry.addEventListener("click", () => {
    if (pending) {
        handleTransfer();
    }
});

elements.from.addEventListener("change", () => {
    fillOwnDestinations();
    renderMode();
    refreshAccountData();
});

[elements.modeOwn, elements.modeOther].forEach((radio) => {
    radio.addEventListener("change", renderMode);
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

    const active = activeAccounts();

    if (active.length === 0 && !pending) {
        elements.form.hidden = true;
        elements.noAccounts.hidden = false;
        return;
    }

    elements.from.replaceChildren(
        ...active.map((account) => new Option(accountLabel(account), account.id))
    );

    const fromUrl = new URLSearchParams(window.location.search).get("account");
    if (fromUrl && active.some((account) => String(account.id) === fromUrl)) {
        elements.from.value = fromUrl;
    }

    fillOwnDestinations();
    renderMode();
    renderFormState();
    await refreshAccountData();
}

init();
