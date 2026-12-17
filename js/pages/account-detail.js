import { getAccountById, updateAccount } from "../api.js";;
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

toggleButton.addEventListener("click", async () => {

    const user = getSession();

    if (!user || !currentAccount ||
        String(currentAccount.userId) !== String(user.id)) {

        return;

    }

    if (!["active", "blocked"].includes(currentAccount.status)) {
        return;
    }

    const isActive = currentAccount.status === "active";

    const newStatus = isActive ? "blocked" : "active";

    const action = isActive ? "bloquear" : "desbloquear";

    toggleButton.disabled = true;

    try {

        const result = await Swal.fire({

            title: `¿Deseas ${action} esta cuenta?`,

            text: "Confirma el cambio de estado de tu cuenta.",

            icon: "warning",

            showCancelButton: true,

            confirmButtonText: "Sí, confirmar",

            cancelButtonText: "Cancelar"

        });

        if (!result.isConfirmed) {
            return;
        }

        // Consumir la función existente de Danilo

        await updateAccount(currentAccount.id, {
            status: newStatus
        });

        // Consultar nuevamente la cuenta

        const updatedAccount = await getAccountById(
            currentAccount.id
        );

        if (updatedAccount.status !== newStatus) {
            throw new Error("No se pudo confirmar el nuevo estado.");
        }

        // Actualizar la interfaz

        showAccount(updatedAccount);

        await Swal.fire({

            icon: "success",

            title: "¡Estado actualizado!",

            text: isActive
                ? "Tu cuenta fue bloqueada correctamente."
                : "Tu cuenta fue desbloqueada correctamente."

        });

    } catch (error) {

        await Swal.fire({

            icon: "error",

            title: "No se pudo confirmar el cambio",

            text: "Recarga el detalle para comprobar el estado de la cuenta."

        });

        console.error(error);

    } finally {

        updateButton(currentAccount);

    }

});

// Ejecutar al cargar la página

loadAccount();