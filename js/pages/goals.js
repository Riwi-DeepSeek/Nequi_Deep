import { requireAuth } from "../utils/guard.js";
import { logout } from "../services/authService.js";
import {
    getGoalsOverview,
    createGoal,
    addMoneyToGoal,
    deleteGoal,
    todayISO,
} from "../services/goalService.js";

// Colores del login para las alertas de SweetAlert
const PINK = "#E5007D";
const GRAPE = "#260027";

const ACCOUNT_TYPES = { savings: "Ahorros", checking: "Corriente" };

const money = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
});

const longDate = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
});

// Sin sesión válida, requireAuth manda al login y el resto no se ejecuta
const user = await requireAuth();

const elements = {
    summaryLoading: document.getElementById("summary-loading"),
    summaryContent: document.getElementById("summary-content"),
    savedTotal: document.getElementById("saved-total"),
    goalsCount: document.getElementById("goals-count"),
    availableBalance: document.getElementById("available-balance"),
    loading: document.getElementById("goals-loading"),
    empty: document.getElementById("goals-empty"),
    error: document.getElementById("goals-error"),
    list: document.getElementById("goals-list"),
    template: document.getElementById("goal-card-template"),
    goalDialog: document.getElementById("goal-dialog"),
    goalForm: document.getElementById("goal-form"),
    goalFormError: document.getElementById("goal-form-error"),
    goalAccount: document.getElementById("goal-account"),
    addDialog: document.getElementById("add-dialog"),
    addForm: document.getElementById("add-form"),
    addFormError: document.getElementById("add-form-error"),
    addAccount: document.getElementById("add-account"),
    addGoalName: document.getElementById("add-goal-name"),
};

// Estado de la página: lo último que trajimos del servidor
let state = { goals: [], accounts: [] };
let selectedGoal = null;

// ---------- Utilidades ----------

function showOnly(visible) {
    elements.loading.hidden = visible !== "loading";
    elements.empty.hidden = visible !== "empty";
    elements.error.hidden = visible !== "error";
    elements.list.hidden = visible !== "list";
}

function activeAccounts() {
    return state.accounts.filter((account) => account.status === "active");
}

function accountLabel(account) {
    const type = ACCOUNT_TYPES[account.type] || "Cuenta";
    return `${type} ****${account.number.slice(-4)} · ${money.format(account.balance)}`;
}

function fillAccountSelect(select) {
    select.replaceChildren(
        ...activeAccounts().map((account) => new Option(accountLabel(account), account.id))
    );
}

// Texto de la fecha de fin: "Faltan 12 días", "Vence hoy", "Fecha cumplida"
function endDateInfo(endDate) {
    if (!endDate) {
        return { text: "Sin fecha de fin", badge: "badge-info" };
    }

    const today = new Date(`${todayISO()}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);
    const days = Math.round((end - today) / 86400000);
    const dateText = longDate.format(end);

    if (days > 0) {
        return { text: `${dateText} · faltan ${days} día(s)`, badge: "badge-success" };
    }
    if (days === 0) {
        return { text: `${dateText} · es hoy`, badge: "badge-warning" };
    }
    return { text: `${dateText} · fecha cumplida`, badge: "badge-warning" };
}

function setFormBusy(form, busy) {
    form.querySelectorAll("button, input, select").forEach((field) => {
        field.disabled = busy;
    });
}

function showFormError(target, message) {
    target.textContent = message;
    target.hidden = !message;
}

// ---------- Pintar la pantalla ----------

function renderSummary(availableBalance, savedTotal) {
    elements.savedTotal.textContent = money.format(savedTotal);
    elements.goalsCount.textContent = state.goals.length;
    elements.availableBalance.textContent = money.format(availableBalance);
}

function renderGoals() {
    if (state.goals.length === 0) {
        showOnly("empty");
        return;
    }

    const cards = state.goals.map((goal) => {
        const card = elements.template.content.firstElementChild.cloneNode(true);
        const info = endDateInfo(goal.endDate);
        const badge = card.querySelector('[data-field="end-date"]');

        card.querySelector('[data-field="name"]').textContent = goal.name;
        card.querySelector('[data-field="amount"]').textContent = money.format(goal.amount);
        badge.textContent = info.text;
        badge.className = `badge ${info.badge} self-start`;

        card.querySelector('[data-action="add"]').addEventListener("click", () => openAddDialog(goal));
        card.querySelector('[data-action="delete"]').addEventListener("click", () => confirmDelete(goal));
        card.querySelector('[data-action="delete"]').setAttribute("aria-label", `Borrar la meta ${goal.name}`);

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
        const overview = await getGoalsOverview(user.id);
        state = { goals: overview.goals, accounts: overview.accounts };
        renderSummary(overview.availableBalance, overview.savedTotal);
        renderGoals();
    } catch (error) {
        console.error(error);
        showOnly("error");
    } finally {
        elements.summaryLoading.hidden = true;
        elements.summaryContent.hidden = false;
    }
}

// ---------- Crear meta ----------

function openGoalDialog() {
    if (activeAccounts().length === 0) {
        Swal.fire({
            icon: "info",
            title: "Necesitas una cuenta activa",
            text: "El dinero de tus metas sale de tus cuentas. Abre una cuenta para empezar.",
            confirmButtonColor: PINK,
        });
        return;
    }

    elements.goalForm.reset();
    elements.goalForm.elements.endDate.min = todayISO();
    fillAccountSelect(elements.goalAccount);
    showFormError(elements.goalFormError, "");
    elements.goalDialog.showModal();
}

elements.goalForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = elements.goalForm;
    const data = {
        name: form.elements.name.value,
        endDate: form.elements.endDate.value,
        amount: form.elements.amount.value,
        accountId: form.elements.accountId.value,
    };

    showFormError(elements.goalFormError, "");
    setFormBusy(form, true);

    try {
        const goal = await createGoal(user.id, data);
        elements.goalDialog.close();
        await loadPage();
        Swal.fire({
            icon: "success",
            title: "¡Meta creada!",
            text: `Ya estás ahorrando para "${goal.name}".`,
            confirmButtonColor: PINK,
        });
    } catch (error) {
        showFormError(elements.goalFormError, error.message);
    } finally {
        setFormBusy(form, false);
    }
});

// ---------- Agregar dinero ----------

function openAddDialog(goal) {
    if (activeAccounts().length === 0) {
        Swal.fire({
            icon: "info",
            title: "Necesitas una cuenta activa",
            text: "No tienes cuentas activas de las que sacar dinero.",
            confirmButtonColor: PINK,
        });
        return;
    }

    selectedGoal = goal;
    elements.addForm.reset();
    elements.addGoalName.textContent = goal.name;
    fillAccountSelect(elements.addAccount);
    elements.addAccount.value = String(goal.accountId);
    if (!elements.addAccount.value) {
        elements.addAccount.selectedIndex = 0;
    }
    showFormError(elements.addFormError, "");
    elements.addDialog.showModal();
}

elements.addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = elements.addForm;

    showFormError(elements.addFormError, "");
    setFormBusy(form, true);

    try {
        const goal = await addMoneyToGoal(user.id, selectedGoal.id, {
            amount: form.elements.amount.value,
            accountId: form.elements.accountId.value,
        });
        elements.addDialog.close();
        await loadPage();
        Swal.fire({
            icon: "success",
            title: "¡Dinero agregado!",
            text: `Tu meta "${goal.name}" ya tiene ${money.format(goal.amount)}.`,
            confirmButtonColor: PINK,
        });
    } catch (error) {
        showFormError(elements.addFormError, error.message);
    } finally {
        setFormBusy(form, false);
    }
});

// ---------- Borrar meta ----------

async function confirmDelete(goal) {
    const account = state.accounts.find((item) => item.id === goal.accountId);
    const destination = account ? `tu cuenta ****${account.number.slice(-4)}` : "tu cuenta";
    const moneyText = goal.amount > 0
        ? `Los ${money.format(goal.amount)} que tienes ahí vuelven a ${destination}.`
        : "La meta no tiene dinero guardado.";

    const answer = await Swal.fire({
        icon: "warning",
        title: `¿Borrar "${goal.name}"?`,
        text: `${moneyText} Esta acción no se puede deshacer.`,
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
        await deleteGoal(user.id, goal.id);
        await loadPage();
        Swal.fire({
            icon: "success",
            title: "Meta borrada",
            text: goal.amount > 0
                ? `${money.format(goal.amount)} volvieron a tu saldo.`
                : "Listo, la meta ya no está.",
            confirmButtonColor: PINK,
        });
    } catch (error) {
        Swal.fire({
            icon: "error",
            title: "No pudimos borrar la meta",
            text: error.message,
            confirmButtonColor: PINK,
        });
    }
}

// ---------- Eventos generales ----------

document.querySelectorAll("[data-user-initial]").forEach((element) => {
    element.textContent = (user.name || "U").trim().charAt(0).toUpperCase();
});

document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", logout);
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
});

document.getElementById("new-goal-button").addEventListener("click", openGoalDialog);
document.getElementById("empty-new-goal-button").addEventListener("click", openGoalDialog);
document.getElementById("goals-retry").addEventListener("click", loadPage);

loadPage();
