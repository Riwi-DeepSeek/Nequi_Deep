import { createAccount } from "../api.js";

import { getSession } from "../services/authService.js";


// ======================================================
// ELEMENTOS DEL FORMULARIO
// ======================================================

const form = document.getElementById(
    "account-create-form"
);

const createButton = document.getElementById(
    "create-account-button"
);

const accountOwner = document.getElementById(
    "account-owner"
);

const formMessage = document.getElementById(
    "form-message"
);

let isCreating = false;


// ======================================================
// INICIALIZAR FORMULARIO
// ======================================================

function initialize() {
    const user = getSession();

    if (!user || user.id == null) {
        window.location.replace("./login.html");
        return;
    }

    accountOwner.value = user.name || "Usuario";

    createButton.disabled = false;

    formMessage.textContent =
        "Selecciona el tipo de cuenta y presiona CREAR NUEVA CUENTA.";
}


// ======================================================
// CONFIRMAR APERTURA
// ======================================================

async function confirmCreation(accountName) {
    if (window.Swal) {
        const result = await Swal.fire({
            icon: "question",

            title: "¿Crear nueva cuenta?",

            text:
                `Vas a crear una ${accountName} ` +
                "con saldo inicial de $0 COP.",

            showCancelButton: true,

            confirmButtonText: "Sí, crear cuenta",

            cancelButtonText: "Cancelar",

            confirmButtonColor: "#3b0764",
        });

        return result.isConfirmed;
    }

    return window.confirm(
        `¿Deseas crear una ${accountName}?`
    );
}


// ======================================================
// MOSTRAR MENSAJES
// ======================================================

async function showMessage(icon, title, message) {
    if (window.Swal) {
        await Swal.fire({
            icon,
            title,
            text: message,
            confirmButtonColor: "#3b0764",
        });

    } else {
        window.alert(`${title}\n${message}`);
    }
}


// ======================================================
// CREAR NUEVA CUENTA
// ======================================================

form.addEventListener("submit", async event => {
    event.preventDefault();

    const user = getSession();

    if (!user || user.id == null) {
        window.location.replace("./login.html");
        return;
    }


    // Evitar múltiples solicitudes
    if (isCreating) {
        return;
    }


    // Obtener tipo de cuenta seleccionado
    const selectedType = form.querySelector(
        'input[name="accountType"]:checked'
    );

    if (!selectedType) {
        await showMessage(
            "warning",
            "Selecciona un tipo de cuenta",
            "Debes elegir una cuenta de ahorros o corriente."
        );

        return;
    }


    // Validar tipo de cuenta
    const type = selectedType.value;

    if (!["savings", "checking"].includes(type)) {
        await showMessage(
            "error",
            "Tipo de cuenta inválido",
            "Selecciona una opción disponible."
        );

        return;
    }


    const accountName = type === "savings"
        ? "cuenta de ahorros"
        : "cuenta corriente";


    isCreating = true;

    createButton.disabled = true;


    try {
        const confirmed = await confirmCreation(accountName);

        if (!confirmed) {
            return;
        }


        // Comprobar que la sesión siga siendo la misma
        if (getSession()?.id !== user.id) {
            throw new Error(
                "Tu sesión ha cambiado. Vuelve a iniciar sesión."
            );
        }


        createButton.textContent = "CREANDO CUENTA...";

        formMessage.textContent =
            "Procesando tu solicitud...";


        // El backend establece el resto de propiedades
        const createdAccount = await createAccount({
            userId: user.id,
            type,
        });


        // Mostrar cuenta generada
        await showMessage(
            "success",
            "¡Cuenta creada correctamente!",
            `Tu número de cuenta es ${createdAccount.number}`
        );


        // Regresar al listado
        window.location.href = "./accounts.html";


    } catch (error) {
        formMessage.textContent =
            "No se pudo confirmar la creación de la cuenta.";

        await showMessage(
            "error",
            "Error al crear la cuenta",
            error.message ||
                "Revisa tus cuentas antes de intentarlo nuevamente."
        );

    } finally {
        isCreating = false;

        createButton.disabled = false;

        createButton.textContent = "CREAR NUEVA CUENTA";
    }
});


// Inicializar página
initialize();