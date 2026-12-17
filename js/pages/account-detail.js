import {
    getAccountById,
    changeAccountStatus,
} from "../api.js";

import { getSession } from "../services/authService.js";


// Elementos del HTML

const detail = document.getElementById("account-detail");

const loading = document.getElementById("detail-loading");
const errorMessage = document.getElementById("detail-error");


// Mostrar información de la cuenta

function showAccount(account) {

    // Tipo de cuenta

    document.getElementById("account-type").textContent =
        account.type === "savings"
            ? "Cuenta de ahorros"
            : "Cuenta corriente";


    // Número de cuenta

    document.getElementById("account-number").textContent =
        account.number;


    // Saldo

    document.getElementById("account-balance").textContent =
        account.balance.toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0
        });


    // Estado

    const status = document.getElementById("account-status");

    status.classList.remove(
        "bg-green-100",
        "text-green-800",
        "bg-red-100",
        "text-red-800"
    );

    if (account.status === "active") {

        status.textContent = "Activa";

        status.classList.add(
            "bg-green-100",
            "text-green-800"
        );

    } else {

        status.textContent = "Bloqueada";

        status.classList.add(
            "bg-red-100",
            "text-red-800"
        );

    }

    // Accesos para mover plata desde esta cuenta (solo si está activa).
    // Las páginas de operaciones leen ?account= para preseleccionarla.

    document.getElementById("account-operations").hidden =
        account.status !== "active";

    document.querySelectorAll("[data-operation-link]").forEach((link) => {
        const url = new URL(link.getAttribute("href"), window.location.href);
        url.searchParams.set("account", account.id);
        link.href = url.pathname.split("/").pop() + url.search;
    });

    currentAccount = account;

    updateButton(account);

    detail.hidden = false;

}


// Cargar el detalle

async function loadAccount() {

    const user = getSession();

    if (!user || user.id == null) {

        window.location.href = "./login.html";
        return;

    }


    // Obtener el ID desde la URL

    const params = new URLSearchParams(window.location.search);

    const accountId = params.get("id");


    detail.hidden = true;
    loading.hidden = false;
    errorMessage.hidden = true;


    try {

        if (!accountId) {

            throw new Error("No se seleccionó ninguna cuenta.");

        }

        const account = await getAccountById(accountId);


        // Comprobar que la cuenta pertenece al usuario

        if (String(account.userId) !== String(user.id)) {

            throw new Error("Esta cuenta no te pertenece.");

        }

        showAccount(account);

    } catch (error) {

        console.error(error);

        errorMessage.textContent =
            error.message || "No se pudo consultar la cuenta.";

        errorMessage.hidden = false;

    } finally {

        loading.hidden = true;

    }

}
const toggleButton = document.getElementById("toggle-account-status");

let currentAccount = null;

function updateButton(account) {

    toggleButton.classList.remove(
        "bg-red-700",
        "hover:bg-red-800",
        "bg-green-700",
        "hover:bg-green-800"
    );

    if (account.status === "active") {

        toggleButton.textContent = "Bloquear cuenta";

        toggleButton.classList.add(
            "bg-red-700",
            "hover:bg-red-800"
        );

        toggleButton.disabled = false;

    } else if (account.status === "blocked") {

        toggleButton.textContent = "Desbloquear cuenta";

        toggleButton.classList.add(
            "bg-green-700",
            "hover:bg-green-800"
        );

        toggleButton.disabled = false;

    } else {

        toggleButton.textContent = "Acción no disponible";
        toggleButton.disabled = true;

    }

}

// ======================================================
// BLOQUEAR Y DESBLOQUEAR CUENTAS
// ======================================================

toggleButton.addEventListener("click", async () => {
    const user = getSession();

    if (!user || user.id == null) {
        window.location.replace("./login.html");
        return;
    }


    // Validar propietario
    if (
        !currentAccount ||
        String(currentAccount.userId) !== String(user.id)
    ) {
        return;
    }


    // Validar estado actual
    if (
        !["active", "blocked"].includes(currentAccount.status)
    ) {
        return;
    }


    // Determinar nuevo estado
    const isActive = currentAccount.status === "active";

    const newStatus = isActive
        ? "blocked"
        : "active";

    const action = isActive
        ? "bloquear"
        : "desbloquear";


    // Evitar múltiples solicitudes
    toggleButton.disabled = true;


    try {
        const result = await Swal.fire({
            title: `¿Deseas ${action} esta cuenta?`,

            text: isActive
                ? "No podrás depositar, retirar ni enviar dinero mientras esté bloqueada."
                : "Podrás volver a realizar operaciones con esta cuenta.",

            icon: "warning",

            showCancelButton: true,

            confirmButtonText: "Sí, confirmar",

            cancelButtonText: "Cancelar",

            confirmButtonColor: "#3b0764",
        });


        // Cancelar sin modificar la cuenta
        if (!result.isConfirmed) {
            return;
        }


        // Comprobar sesión
        if (getSession()?.id !== user.id) {
            throw new Error(
                "Tu sesión ha cambiado. Vuelve a iniciar sesión."
            );
        }


        toggleButton.textContent = "Procesando...";


        // Consumir el nuevo endpoint
        const updatedAccount = await changeAccountStatus(
            currentAccount.id,
            user.id,
            newStatus
        );


        // Verificar respuesta
        if (updatedAccount.status !== newStatus) {
            throw new Error(
                "No se pudo confirmar el nuevo estado."
            );
        }


        // Actualizar estado y accesos financieros
        showAccount(updatedAccount);


        // Mostrar resultado
        await Swal.fire({
            icon: "success",

            title: "¡Estado actualizado!",

            text: isActive
                ? "Tu cuenta fue bloqueada correctamente."
                : "Tu cuenta fue desbloqueada correctamente.",

            confirmButtonColor: "#3b0764",
        });


    } catch (error) {
        await Swal.fire({
            icon: "error",

            title: "No se pudo confirmar el cambio",

            text:
                error.message ||
                "Recarga el detalle para comprobar el estado.",

            confirmButtonColor: "#3b0764",
        });

    } finally {
        if (currentAccount) {
            updateButton(currentAccount);
        }
    }
});

// Ejecutar al cargar la página

loadAccount();