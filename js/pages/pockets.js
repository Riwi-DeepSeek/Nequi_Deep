import { requireAuth } from "../utils/guard.js";
import {
    getPocketsOverview,
    createPocket,
    renamePocket,
    addToPocket,
    takeFromPocket,
    deletePocket,
    MAX_POCKETS,
} from "../services/pocketService.js";
import {
    PINK,
    GRAPE,
    money,
    activeAccounts,
    fillAccountSelect,
    setFormBusy,
    showFormError,
    setupPageChrome,
    showAlert,
} from "../utils/pageHelpers.js";

// Sin sesión válida, requireAuth manda al login y el resto no se ejecuta
const user = await requireAuth();

const elements = {
    summaryLoading: document.getElementById("summary-loading"),
    summaryContent: document.getElementById("summary-content"),
    savedTotal: document.getElementById("saved-total"),
    count: document.getElementById("pockets-count"),
    available: document.getElementById("available-balance"),
    newButton: document.getElementById("new-pocket-button"),
    limit: document.getElementById("pockets-limit"),
    loading: document.getElementById("pockets-loading"),
    empty: document.getElementById("pockets-empty"),
    error: document.getElementById("pockets-error"),
    list: document.getElementById("pockets-list"),
    template: document.getElementById("pocket-card-template"),
    nameDialog: document.getElementById("name-dialog"),
    nameForm: document.getElementById("name-form"),
    nameTitle: document.getElementById("name-dialog-title"),
    nameSubmit: document.getElementById("name-submit"),
    nameError: document.getElementById("name-form-error"),
    moneyDialog: document.getElementById("money-dialog"),
    moneyForm: document.getElementById("money-form"),
    moneyTitle: document.getElementById("money-dialog-title"),
    moneyAccountLabel: document.getElementById("money-account-label"),
    moneyAccount: document.getElementById("money-account"),
    moneyHint: document.getElementById("money-hint"),
    moneySubmit: document.getElementById("money-submit"),
    moneyError: document.getElementById("money-form-error"),
};

document.getElementById("pockets-max").textContent = MAX_POCKETS;

// Estado de la página
let state = { pockets: [], accounts: [] };
let renamingPocket = null; // bolsillo al que se le cambia el nombre (null = crear uno nuevo)
let moneyPocket = null; // bolsillo al que se le mete o saca plata
let moneyMode = "add"; // "add" = agregar, "take" = sacar

// ---------- Pintar la pantalla ----------

function showOnly(visible) {
    elements.loading.hidden = visible !== "loading";
    elements.empty.hidden = visible !== "empty";
    elements.error.hidden = visible !== "error";
    elements.list.hidden = visible !== "list";
}

function renderSummary(availableBalance, savedTotal) {
    const isFull = state.pockets.length >= MAX_POCKETS;

    elements.savedTotal.textContent = money.format(savedTotal);
    elements.count.textContent = state.pockets.length;
    elements.available.textContent = money.format(availableBalance);
    elements.newButton.disabled = isFull;
    elements.limit.hidden = !isFull;
}

function renderPockets() {
    if (state.pockets.length === 0) {
        showOnly("empty");
        return;
    }

    const cards = state.pockets.map((pocket) => {
        const card = elements.template.content.firstElementChild.cloneNode(true);

        card.querySelector('[data-field="name"]').textContent = pocket.name;
        card.querySelector('[data-field="amount"]').textContent = money.format(pocket.amount);

        const actions = {
            add: () => openMoneyDialog(pocket, "add"),
            take: () => openMoneyDialog(pocket, "take"),
            rename: () => openNameDialog(pocket),
            delete: () => confirmDelete(pocket),
        };

        for (const [action, handler] of Object.entries(actions)) {
            card.querySelector(`[data-action="${action}"]`).addEventListener("click", handler);
        }

        card.querySelector('[data-action="rename"]').setAttribute("aria-label", `Cambiar el nombre de ${pocket.name}`);
        card.querySelector('[data-action="delete"]').setAttribute("aria-label", `Borrar el bolsillo ${pocket.name}`);

        return card;
    });

    elements.list.replaceChildren(...cards);
    showOnly("list");
}

async function loadPage() {
    showOnly("loading");
    elements.summaryLoading.hidden = false;
    elements.summaryContent.hidden = true;

    try {
        const overview = await getPocketsOverview(user.id);
        state = { pockets: overview.pockets, accounts: overview.accounts };
        renderSummary(overview.availableBalance, overview.savedTotal);
        renderPockets();
    } catch (error) {
        console.error(error);
        showOnly("error");
    } finally {
        elements.summaryLoading.hidden = true;
        elements.summaryContent.hidden = false;
    }
}

// ---------- Crear y renombrar ----------

// pocket = null para crear; un bolsillo para cambiarle el nombre
function openNameDialog(pocket = null) {
    if (!pocket && state.pockets.length >= MAX_POCKETS) {
        showAlert("info", "Llegaste al máximo", `Puedes tener hasta ${MAX_POCKETS} bolsillos.`);
        return;
    }

    renamingPocket = pocket;
    elements.nameForm.reset();
    elements.nameTitle.textContent = pocket ? "Cambiar nombre" : "Nuevo bolsillo";
    elements.nameSubmit.textContent = pocket ? "Guardar" : "Crear bolsillo";
    elements.nameForm.elements.name.value = pocket ? pocket.name : "";
    showFormError(elements.nameError, "");
    elements.nameDialog.showModal();
}

elements.nameForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = elements.nameForm;
    const data = { name: form.elements.name.value };

    showFormError(elements.nameError, "");
    setFormBusy(form, true);

    try {
        const pocket = renamingPocket
            ? await renamePocket(user.id, renamingPocket.id, data)
            : await createPocket(user.id, data);
        const wasNew = !renamingPocket;

        elements.nameDialog.close();
        await loadPage();
        showAlert(
            "success",
            wasNew ? "¡Bolsillo creado!" : "Nombre actualizado",
            wasNew ? `Ya puedes meterle plata a "${pocket.name}".` : `Ahora se llama "${pocket.name}".`
        );
    } catch (error) {
        showFormError(elements.nameError, error.message);
    } finally {
        setFormBusy(form, false);
    }
});

// ---------- Agregar y sacar plata ----------

function openMoneyDialog(pocket, mode) {
    if (activeAccounts(state.accounts).length === 0) {
        showAlert("info", "Necesitas una cuenta activa", "La plata de los bolsillos entra y sale de tus cuentas.");
        return;
    }

    if (mode === "take" && pocket.amount === 0) {
        showAlert("info", "Este bolsillo está vacío", "Primero agrégale plata para poder sacarla.");
        return;
    }

    moneyPocket = pocket;
    moneyMode = mode;

    elements.moneyForm.reset();
    elements.moneyTitle.textContent = mode === "add" ? `Agregar a ${pocket.name}` : `Sacar de ${pocket.name}`;
    elements.moneyAccountLabel.textContent = mode === "add" ? "Sale de la cuenta" : "Llega a la cuenta";
    elements.moneySubmit.textContent = mode === "add" ? "Agregar" : "Sacar";
    elements.moneyHint.textContent = mode === "add"
        ? "Esta plata se separa de tu saldo disponible."
        : `Puedes sacar hasta ${money.format(pocket.amount)}.`;
    fillAccountSelect(elements.moneyAccount, state.accounts);
    showFormError(elements.moneyError, "");
    elements.moneyDialog.showModal();
}

elements.moneyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = elements.moneyForm;
    const data = {
        amount: form.elements.amount.value,
        accountId: form.elements.accountId.value,
    };

    showFormError(elements.moneyError, "");
    setFormBusy(form, true);

    try {
        const action = moneyMode === "add" ? addToPocket : takeFromPocket;
        const pocket = await action(user.id, moneyPocket.id, data);

        elements.moneyDialog.close();
        await loadPage();
        showAlert(
            "success",
            moneyMode === "add" ? "¡Plata agregada!" : "¡Plata de vuelta en tu cuenta!",
            `"${pocket.name}" ahora tiene ${money.format(pocket.amount)}.`
        );
    } catch (error) {
        showFormError(elements.moneyError, error.message);
    } finally {
        setFormBusy(form, false);
    }
});

// ---------- Borrar ----------

async function confirmDelete(pocket) {
    if (pocket.amount > 0) {
        showAlert("info", "Saca la plata primero", `"${pocket.name}" tiene ${money.format(pocket.amount)}. Sácala a una cuenta y luego lo borras.`);
        return;
    }

    const answer = await Swal.fire({
        icon: "warning",
        title: `¿Borrar "${pocket.name}"?`,
        text: "El bolsillo está vacío. Esta acción no se puede deshacer.",
        showCancelButton: true,
        confirmButtonText: "Sí, borrar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: PINK,
        cancelButtonColor: GRAPE,
        reverseButtons: true,
        focusCancel: true,
    });

    if (!answer.isConfirmed) {
        return;
    }

    try {
        await deletePocket(user.id, pocket.id);
        await loadPage();
        showAlert("success", "Bolsillo borrado", "Listo, ya no está.");
    } catch (error) {
        showAlert("error", "No pudimos borrar el bolsillo", error.message);
    }
}

// ---------- Eventos ----------

elements.newButton.addEventListener("click", () => openNameDialog());
document.getElementById("empty-new-pocket-button").addEventListener("click", () => openNameDialog());
document.getElementById("pockets-retry").addEventListener("click", loadPage);

setupPageChrome(user);
loadPage();
