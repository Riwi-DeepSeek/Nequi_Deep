import { requireAuth } from "../utils/guard.js";
import {
    getMattressOverview,
    addToMattress,
    takeFromMattress,
    MATTRESS_NAME,
} from "../services/mattressService.js";
import {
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
    loading: document.getElementById("mattress-loading"),
    error: document.getElementById("mattress-error"),
    content: document.getElementById("mattress-content"),
    amount: document.getElementById("mattress-amount"),
    toggle: document.getElementById("toggle-mattress"),
    available: document.getElementById("available-balance"),
    dialog: document.getElementById("money-dialog"),
    form: document.getElementById("money-form"),
    formError: document.getElementById("money-form-error"),
    title: document.getElementById("money-dialog-title"),
    accountLabel: document.getElementById("money-account-label"),
    account: document.getElementById("money-account"),
    hint: document.getElementById("money-hint"),
    submit: document.getElementById("money-submit"),
};

// Estado de la página
let state = { amount: 0, accounts: [] };
let isVisible = false; // el colchón empieza oculto
let mode = "add"; // "add" = meter plata, "take" = sacar plata

// Textos del diálogo según lo que se vaya a hacer
const MODES = {
    add: {
        title: `Meter plata al ${MATTRESS_NAME}`,
        accountLabel: "Sale de la cuenta",
        hint: "Esta plata deja de verse en tu saldo disponible.",
        submit: "Meter plata",
    },
    take: {
        title: `Sacar plata del ${MATTRESS_NAME}`,
        accountLabel: "Llega a la cuenta",
        hint: "",
        submit: "Sacar plata",
    },
};

// ---------- Pintar la pantalla ----------

function showOnly(visible) {
    elements.loading.hidden = visible !== "loading";
    elements.error.hidden = visible !== "error";
    elements.content.hidden = visible !== "content";
}

function renderAmount() {
    elements.amount.textContent = isVisible ? money.format(state.amount) : "$ ••••••";
    elements.toggle.setAttribute("aria-pressed", String(isVisible));
    elements.toggle.setAttribute("aria-label", isVisible ? "Ocultar lo guardado" : "Mostrar lo guardado");
    elements.toggle.querySelector('[data-icon="show"]').hidden = isVisible;
    elements.toggle.querySelector('[data-icon="hide"]').hidden = !isVisible;
}

async function loadPage() {
    showOnly("loading");

    try {
        const overview = await getMattressOverview(user.id);
        state = { amount: overview.amount, accounts: overview.accounts };
        elements.available.textContent = money.format(overview.availableBalance);
        renderAmount();
        showOnly("content");
    } catch (error) {
        console.error(error);
        showOnly("error");
    }
}

// ---------- Meter y sacar plata ----------

function openDialog(newMode) {
    if (activeAccounts(state.accounts).length === 0) {
        showAlert("info", "Necesitas una cuenta activa", "La plata del colchón entra y sale de tus cuentas.");
        return;
    }

    if (newMode === "take" && state.amount === 0) {
        showAlert("info", "Tu colchón está vacío", "Primero mete plata para poder sacarla.");
        return;
    }

    mode = newMode;
    const texts = MODES[mode];

    elements.form.reset();
    elements.title.textContent = texts.title;
    elements.accountLabel.textContent = texts.accountLabel;
    elements.submit.textContent = texts.submit;
    elements.hint.textContent = mode === "take"
        ? `Puedes sacar hasta ${money.format(state.amount)}.`
        : texts.hint;
    fillAccountSelect(elements.account, state.accounts);
    showFormError(elements.formError, "");
    elements.dialog.showModal();
}

elements.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = elements.form;
    const data = {
        amount: form.elements.amount.value,
        accountId: form.elements.accountId.value,
    };

    showFormError(elements.formError, "");
    setFormBusy(form, true);

    try {
        const action = mode === "add" ? addToMattress : takeFromMattress;
        await action(user.id, data);

        elements.dialog.close();
        await loadPage();
        showAlert(
            "success",
            mode === "add" ? "¡Guardado en tu Colchón!" : "¡Plata de vuelta en tu cuenta!",
            mode === "add"
                ? `Guardaste ${money.format(Number(data.amount))}.`
                : `Sacaste ${money.format(Number(data.amount))} del colchón.`
        );
    } catch (error) {
        showFormError(elements.formError, error.message);
    } finally {
        setFormBusy(form, false);
    }
});

// ---------- Eventos ----------

elements.toggle.addEventListener("click", () => {
    isVisible = !isVisible;
    renderAmount();
});

document.getElementById("add-button").addEventListener("click", () => openDialog("add"));
document.getElementById("take-button").addEventListener("click", () => openDialog("take"));
document.getElementById("mattress-retry").addEventListener("click", loadPage);

setupPageChrome(user);
loadPage();
