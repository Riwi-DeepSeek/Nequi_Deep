// =====================================================================
// Transferencias (SCRUM-73): preparar y enviar
// ---------------------------------------------------------------------
// Sigue la misma idea de operationService.js (de Danilo):
//   1. prepareTransfer valida y arma los datos con un operationId nuevo.
//   2. executeTransfer los envía a POST /transfers.
// Si el resultado es incierto, la vista reenvía los MISMOS datos.
// =====================================================================

import { createTransfer } from "../api.js";
import { getSession } from "./authService.js";

// Pesos enteros con o sin puntos de miles: 25000 o 25.000
const AMOUNT_PATTERN = /^(?:[0-9]+|[1-9][0-9]{0,2}(?:\.[0-9]{3})+)$/;
const ACCOUNT_NUMBER_PATTERN = /^[0-9]{10}$/;
export const MAX_DESCRIPTION = 60;

export function prepareTransfer({ fromAccountId, toAccountNumber, amount, description }) {
    const userId = getSession()?.id;

    if (!userId) {
        throw new Error("Inicia sesión para transferir.");
    }

    if (!/^[1-9][0-9]*$/.test(String(fromAccountId))) {
        throw new Error("Selecciona la cuenta de origen.");
    }

    // Se aceptan espacios al escribir el número: "400 123 4567"
    const number = String(toAccountNumber ?? "").replace(/\s/g, "");

    if (!ACCOUNT_NUMBER_PATTERN.test(number)) {
        throw new Error("El número de cuenta destino debe tener 10 dígitos.");
    }

    const raw = String(amount ?? "").trim();

    if (!AMOUNT_PATTERN.test(raw)) {
        throw new Error("Escribe pesos enteros, por ejemplo 25000 o 25.000.");
    }

    const value = Number(raw.replaceAll(".", ""));

    if (!Number.isSafeInteger(value) || value <= 0) {
        throw new Error("El monto debe ser mayor a cero.");
    }

    const note = String(description ?? "").trim();

    if (note.length > MAX_DESCRIPTION) {
        throw new Error(`La descripción puede tener máximo ${MAX_DESCRIPTION} caracteres.`);
    }

    return Object.freeze({
        userId,
        fromAccountId: Number(fromAccountId),
        toAccountNumber: number,
        amount: value,
        description: note,
        operationId: crypto.randomUUID(),
    });
}

export function executeTransfer(data) {
    const session = getSession();

    if (!data?.userId || session?.id !== data.userId) {
        throw new Error("Tu sesión ha cambiado. Vuelve a iniciar sesión.");
    }

    return createTransfer(data);
}
