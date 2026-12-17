// =====================================================================
// Ayudas de pantalla que comparten Colchón y Bolsillos
// ---------------------------------------------------------------------
// Formato de plata, selects de cuentas, formularios ocupados y los
// botones que se repiten en todas las páginas privadas.
// =====================================================================

import { logout } from "../services/authService.js";

// Colores del login para las alertas de SweetAlert
export const PINK = "#E5007D";
export const GRAPE = "#260027";

const ACCOUNT_TYPES = { savings: "Ahorros", checking: "Corriente" };

export const money = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
});

export function activeAccounts(accounts) {
    return accounts.filter((account) => account.status === "active");
}

function accountLabel(account) {
    const type = ACCOUNT_TYPES[account.type] || "Cuenta";
    return `${type} ****${account.number.slice(-4)} · ${money.format(account.balance)}`;
}

// Llena un <select> con las cuentas activas del usuario
export function fillAccountSelect(select, accounts) {
    select.replaceChildren(
        ...activeAccounts(accounts).map((account) => new Option(accountLabel(account), account.id))
    );
}

// Bloquea el formulario mientras se espera al servidor (evita doble clic)
export function setFormBusy(form, busy) {
    form.querySelectorAll("button, input, select").forEach((field) => {
        field.disabled = busy;
    });
}

export function showFormError(target, message) {
    target.textContent = message;
    target.hidden = !message;
}

// Inicial del usuario, cerrar sesión y botones "Cancelar" de los diálogos
export function setupPageChrome(user) {
    document.querySelectorAll("[data-user-initial]").forEach((element) => {
        element.textContent = (user.name || "U").trim().charAt(0).toUpperCase();
    });

    document.querySelectorAll("[data-logout]").forEach((button) => {
        button.addEventListener("click", logout);
    });

    document.querySelectorAll("[data-close-dialog]").forEach((button) => {
        button.addEventListener("click", () => button.closest("dialog").close());
    });
}

export function showAlert(icon, title, text) {
    return Swal.fire({ icon, title, text, confirmButtonColor: PINK });
}
