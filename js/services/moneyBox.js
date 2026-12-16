// =====================================================================
// Mover plata entre una cuenta y una "cajita" (colchón o bolsillo)
// ---------------------------------------------------------------------
// El colchón y los bolsillos funcionan igual: la plata sale del saldo
// de una cuenta, se guarda aparte y después puede volver a una cuenta.
// Para no escribir dos veces la misma lógica, la dejamos aquí y cada
// servicio (mattressService.js y pocketService.js) solo dice QUÉ cajita
// se actualiza.
//
// JSON Server no es atómico: mover plata son dos peticiones (cuenta y
// cajita) y la segunda puede fallar. Por eso, si falla, deshacemos la
// primera. Es la misma idea que en las transferencias y en las metas.
// =====================================================================

import {
    getAccountById,
    updateAccount,
    createTransaction,
} from "../api.js";

// Convierte lo que escribió el usuario en un entero mayor a 0
export function parseAmount(value) {
    const amount = Number(value);

    if (!Number.isInteger(amount) || amount < 1) {
        throw new Error("El monto debe ser un número entero mayor a 0.");
    }

    return amount;
}

// La cuenta debe ser del usuario y estar activa para mover plata
async function getOwnActiveAccount(accountId, userId) {
    const account = await getAccountById(Number(accountId));

    if (account.userId !== userId) {
        throw new Error("Esa cuenta no es tuya.");
    }

    if (account.status !== "active") {
        throw new Error("La cuenta está bloqueada y no permite mover dinero.");
    }

    return account;
}

// Deja el movimiento en el historial de la cuenta. Si falla, la plata
// ya se movió bien, así que solo avisamos en consola.
async function recordMovement(account, type, amount, description, balanceAfter) {
    try {
        await createTransaction({
            accountId: account.id,
            type,
            amount,
            description,
            targetAccount: null,
            balanceAfter,
            date: new Date().toISOString(),
        });
    } catch (error) {
        console.warn("No se pudo registrar el movimiento:", error.message);
    }
}

// De la cuenta a la cajita.
// box.save(monto) guarda el cambio en la cajita y devuelve el resultado.
// box.undo() deja la cajita como estaba (se usa si algo falla después).
export async function moveIntoBox({ userId, accountId, amount, description, box }) {
    const value = parseAmount(amount);
    const account = await getOwnActiveAccount(accountId, userId);

    if (value > account.balance) {
        throw new Error("No tienes saldo suficiente en esa cuenta.");
    }

    const newBalance = account.balance - value;

    // Paso 1: sacar la plata de la cuenta
    await updateAccount(account.id, { balance: newBalance });

    // Paso 2: guardarla en la cajita. Si falla, devolvemos el saldo.
    let result;
    try {
        result = await box.save(value);
    } catch (error) {
        await updateAccount(account.id, { balance: account.balance });
        throw error;
    }

    await recordMovement(account, "withdrawal", value, description, newBalance);
    return result;
}

// De la cajita a la cuenta.
// available es lo que hay en la cajita: no se puede sacar más que eso.
export async function moveOutOfBox({ userId, accountId, amount, available, description, box }) {
    const value = parseAmount(amount);

    if (value > available) {
        throw new Error("No tienes tanta plata guardada ahí.");
    }

    const account = await getOwnActiveAccount(accountId, userId);
    const newBalance = account.balance + value;

    // Paso 1: quitar la plata de la cajita
    const result = await box.save(value);

    // Paso 2: ponerla en la cuenta. Si falla, la cajita vuelve a como estaba.
    try {
        await updateAccount(account.id, { balance: newBalance });
    } catch (error) {
        await box.undo();
        throw error;
    }

    await recordMovement(account, "deposit", value, description, newBalance);
    return result;
}
