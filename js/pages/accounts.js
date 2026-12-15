import { getAccountsByUser } from "../api.js";
import { getSession } from "../services/authService.js";

// Elementos del HTML

const container = document.getElementById("accounts-list");
const template = document.getElementById("account-template");

const loading = document.getElementById("accounts-loading");
const empty = document.getElementById("accounts-empty");
const errorMessage = document.getElementById("accounts-error");


// Mostrar las cuentas

function showAccounts(accounts) {

    container.replaceChildren();

    empty.hidden = accounts.length !== 0;

    accounts.forEach(account => {

        const card = template.content.cloneNode(true);

        // Tipo de cuenta

        card.querySelector(".account-type").textContent =
            account.type === "savings"
                ? "Cuenta de ahorros"
                : "Cuenta corriente";


        // Número de cuenta

        card.querySelector(".account-number").textContent =
            account.number;


        // Saldo de la cuenta

        card.querySelector(".account-balance").textContent =
            account.balance.toLocaleString("es-CO", {
                style: "currency",
                currency: "COP",
                maximumFractionDigits: 0
            });


        // Estado de la cuenta

        const status = card.querySelector(".account-status");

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


        // Enlace al detalle

        card.querySelector(".account-link").href =
            `./account-detail.html?id=${encodeURIComponent(account.id)}`;


        // Agregar tarjeta al HTML

        container.appendChild(card);

    });

}


// Cargar las cuentas del usuario

async function loadAccounts() {

    const user = getSession();

    if (!user || user.id == null) {

        window.location.href = "./login.html";
        return;

    }

    loading.hidden = false;
    errorMessage.hidden = true;
    empty.hidden = true;

    try {

        const accounts = await getAccountsByUser(user.id);

        // Mostrar únicamente las cuentas del usuario

        const ownAccounts = accounts.filter(
            account => String(account.userId) === String(user.id)
        );

        showAccounts(ownAccounts);

    } catch (error) {

        console.error(error);

        errorMessage.textContent =
            "No se pudieron cargar las cuentas.";

        errorMessage.hidden = false;

    } finally {

        loading.hidden = true;

    }

}


// Ejecutar al cargar la página

loadAccounts();