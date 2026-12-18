import { getAccountsByUser } from "../api.js";
import { requireAuth } from "../utils/guard.js";

const container = document.getElementById("cards-list");
const template = document.getElementById("card-template");
const loading = document.getElementById("cards-loading");
const empty = document.getElementById("cards-empty");
const errorMessage = document.getElementById("cards-error");
const errorText = document.getElementById("cards-error-message");
const retryButton = document.getElementById("cards-retry");
const cardsCount = document.getElementById("cards-count");

const user = await requireAuth();

let isLoading = false;

function formatBalance(balance) {
    const amount = Number(balance);

    if (balance == null || !Number.isFinite(amount)) {
        return "No disponible";
    }

    return amount.toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function formatAccountNumber(number) {
    const accountNumber = String(number ?? "");

    if (!accountNumber) {
        return "No disponible";
    }

    const lastDigits = accountNumber.slice(-4);

    return `•••• •••• •••• ${lastDigits}`;
}

function getAccountType(type) {
    if (type === "savings") {
        return "Cuenta de ahorros";
    }

    if (type === "checking") {
        return "Cuenta corriente";
    }

    return "Otro tipo de cuenta";
}

function renderCards(accounts) {
    container.replaceChildren();

    cardsCount.textContent = accounts.length;

    empty.hidden = accounts.length !== 0;

    accounts.forEach(account => {
        const card = template.content.cloneNode(true);

        const type = card.querySelector('[data-card="type"]');
        const number = card.querySelector('[data-card="number"]');
        const owner = card.querySelector('[data-card="owner"]');
        const balance = card.querySelector('[data-card="balance"]');
        const status = card.querySelector('[data-card="status"]');
        const detail = card.querySelector('[data-card="detail"]');

        type.textContent = getAccountType(account.type);

        number.textContent = formatAccountNumber(account.number);

        owner.textContent = user.name || "Usuario";

        balance.textContent = formatBalance(account.balance);

        if (account.status === "active") {
            status.textContent = "Activa";

            status.classList.add(
                "bg-green-100",
                "text-green-800"
            );

        } else if (account.status === "blocked") {
            status.textContent = "Bloqueada";

            status.classList.add(
                "bg-red-100",
                "text-red-800"
            );

        } else {
            status.textContent = "Sin confirmar";

            status.classList.add(
                "bg-gray-100",
                "text-gray-800"
            );
        }

        detail.href =
            `./account-detail.html?id=${encodeURIComponent(account.id)}`;

        container.appendChild(card);
    });
}

async function loadCards() {
    if (isLoading) {
        return;
    }

    isLoading = true;

    loading.hidden = false;
    empty.hidden = true;
    errorMessage.hidden = true;

    retryButton.disabled = true;

    container.replaceChildren();

    cardsCount.textContent = "—";

    try {
        const accounts = await getAccountsByUser(user.id);

        if (!Array.isArray(accounts)) {
            throw new Error("La respuesta de cuentas no es válida.");
        }

        const ownAccounts = accounts.filter(account =>
            String(account.userId) === String(user.id)
        );

        renderCards(ownAccounts);

    } catch (error) {
        console.error(error);

        errorText.textContent =
            "No se pudieron cargar tus tarjetas. Inténtalo nuevamente.";

        errorMessage.hidden = false;

    } finally {
        loading.hidden = true;

        retryButton.disabled = false;

        isLoading = false;
    }
}

retryButton.addEventListener("click", loadCards);

loadCards();