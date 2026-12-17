const form = document.getElementById("account-create-form");
const createButton = document.getElementById("create-account-button");
const accountOwner = document.getElementById("account-owner");
const formMessage = document.getElementById("form-message");

let user;
let createAccount;
let getAccountByNumber;
let isCreating = false;

async function initialize() {
    try {
        const api = await import("../api.js");
        const auth = await import("../services/authService.js");

        createAccount = api.createAccount;
        getAccountByNumber = api.getAccountByNumber;

        user = auth.getSession();

        if (!user || user.id == null) {
            window.location.replace("./login.html");
            return;
        }

        accountOwner.value = user.name || "Usuario";

        createButton.disabled = false;

        formMessage.textContent =
            "Selecciona el tipo de cuenta y presiona CREAR NUEVA CUENTA.";

    } catch (error) {
        console.error(error);

        formMessage.textContent =
            "No se pudieron cargar los servicios. Revisa la consola.";

        createButton.disabled = true;
    }
}

async function generateAccountNumber() {
    for (let attempt = 0; attempt < 10; attempt++) {

        const number = String(
            Math.floor(Math.random() * 1000000000) + 4000000000
        );

        const existingAccount = await getAccountByNumber(number);

        if (!existingAccount) {
            return number;
        }
    }

    throw new Error("No se pudo generar el número de cuenta.");
}

async function confirmCreation(accountName) {
    if (window.Swal) {

        const result = await Swal.fire({
            icon: "question",
            title: "¿Crear nueva cuenta?",
            text: `Vas a crear una ${accountName} con saldo inicial de $0 COP.`,
            showCancelButton: true,
            confirmButtonText: "Sí, crear cuenta",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#3b0764"
        });

        return result.isConfirmed;
    }

    return window.confirm(`¿Deseas crear una ${accountName}?`);
}

async function showMessage(icon, title, message) {
    if (window.Swal) {

        await Swal.fire({
            icon: icon,
            title: title,
            text: message,
            confirmButtonColor: "#3b0764"
        });

    } else {

        window.alert(`${title}\n${message}`);

    }
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!user || user.id == null || isCreating) {
        return;
    }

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

    const type = selectedType.value;

    if (!["savings", "checking"].includes(type)) {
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

        createButton.textContent = "CREANDO CUENTA...";

        formMessage.textContent = "Procesando tu solicitud...";

        const accountNumber = await generateAccountNumber();

        const newAccount = {
            userId: user.id,
            number: accountNumber,
            type: type,
            balance: 0,
            status: "active",
            createdAt: new Date().toISOString()
        };

        const createdAccount = await createAccount(newAccount);

        await showMessage(
            "success",
            "¡Cuenta creada correctamente!",
            `Tu número de cuenta es ${createdAccount?.number || accountNumber}`
        );

        window.location.href = "./accounts.html";

    } catch (error) {

        console.error(error);

        formMessage.textContent = "No se pudo crear la cuenta.";

        await showMessage(
            "error",
            "Error al crear la cuenta",
            error.message || "Inténtalo nuevamente."
        );

    } finally {

        isCreating = false;
        createButton.disabled = false;
        createButton.textContent = "CREAR NUEVA CUENTA";

    }
});

initialize();