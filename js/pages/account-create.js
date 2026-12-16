import { createAccount, getAccountByNumber } from "../api.js";
import { getSession } from "../services/authService.js";


// ELEMENTOS DEL HTML

const form = document.getElementById("account-create-form");

const createButton = document.getElementById("create-account-button");


// OBTENER USUARIO AUTENTICADO

const user = getSession();


// GENERAR NÚMERO DE CUENTA PARA EL PROTOTIPO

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

    throw new Error("No se pudo generar un número de cuenta.");

}


// CREAR NUEVA CUENTA

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!user || user.id == null || createButton.disabled) {

        return;

    }


    // Obtener el tipo de cuenta seleccionado

    const formData = new FormData(form);

    const type = formData.get("accountType");


    // Validar selección

    if (!["savings", "checking"].includes(type)) {

        Swal.fire({

            icon: "warning",

            title: "Selecciona un tipo de cuenta",

            text: "Debes seleccionar una cuenta de ahorros o corriente."

        });

        return;

    }


    // Deshabilitar el botón durante el proceso

    createButton.disabled = true;

    try {

        // Confirmar la creación

        const result = await Swal.fire({

            icon: "question",

            title: "¿Deseas abrir esta cuenta?",

            text: type === "savings"
                ? "Crearás una nueva cuenta de ahorros."
                : "Crearás una nueva cuenta corriente.",

            showCancelButton: true,

            confirmButtonText: "Crear cuenta",

            cancelButtonText: "Cancelar"

        });


        if (!result.isConfirmed) {

            return;

        }


        // Generar número disponible

        const accountNumber = await generateAccountNumber();


        // Preparar los datos de la cuenta

        const account = {

            userId: user.id,

            number: accountNumber,

            type: type,

            balance: 0,

            status: "active",

            createdAt: new Date().toISOString()

        };


        // Consumir la API existente de Danilo

        await createAccount(account);


        // Mostrar confirmación

        await Swal.fire({

            icon: "success",

            title: "¡Cuenta creada correctamente!",

            text: `Tu número de cuenta es ${accountNumber}`,

            confirmButtonText: "Ver mis cuentas"

        });


        // Regresar al listado

        window.location.href = "./accounts.html";

    } catch (error) {

        console.error(error);

        await Swal.fire({

            icon: "error",

            title: "No se pudo crear la cuenta",

            text: error.message || "Inténtalo nuevamente."

        });

    } finally {

        createButton.disabled = false;

    }

});


// VERIFICAR SESIÓN Y HABILITAR FORMULARIO

if (!user || user.id == null) {

    window.location.href = "./login.html";

} else {

    createButton.disabled = false;

}