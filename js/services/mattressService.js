// =====================================================================
// Colchón: plata guardada aparte del saldo disponible
// ---------------------------------------------------------------------
// - Cada usuario tiene UN solo colchón y se llama "Colchón".
// - La plata que entra al colchón sale del saldo de una cuenta, así que
//   deja de verse en el disponible.
// - Para usarla, primero hay que sacarla a una cuenta.
// - El colchón se crea solo la primera vez que el usuario guarda plata.
// =====================================================================

import {
    getAccountsByUser,
    getMattressByUser,
    createMattress,
    updateMattress,
} from "../api.js";
import { moveIntoBox, moveOutOfBox } from "./moneyBox.js";

export const MATTRESS_NAME = "Colchón";

// Datos para la pantalla
export async function getMattressOverview(userId) {
    const [mattress, accounts] = await Promise.all([
        getMattressByUser(userId),
        getAccountsByUser(userId),
    ]);

    const availableBalance = accounts.reduce((sum, account) => sum + account.balance, 0);

    return {
        // Si todavía no tiene colchón, lo mostramos vacío
        amount: mattress ? mattress.amount : 0,
        accounts,
        availableBalance,
    };
}

// Devuelve el colchón del usuario y lo crea en $0 si no existe
async function getOrCreateMattress(userId) {
    const mattress = await getMattressByUser(userId);

    if (mattress) {
        return mattress;
    }

    return createMattress({
        userId,
        name: MATTRESS_NAME,
        amount: 0,
        createdAt: new Date().toISOString(),
    });
}

// Guardar plata en el colchón
export async function addToMattress(userId, { amount, accountId }) {
    const mattress = await getOrCreateMattress(userId);

    return moveIntoBox({
        userId,
        accountId,
        amount,
        description: `Guardado en ${MATTRESS_NAME}`,
        box: {
            save: (value) => updateMattress(mattress.id, { amount: mattress.amount + value }),
            undo: () => updateMattress(mattress.id, { amount: mattress.amount }),
        },
    });
}

// Sacar plata del colchón hacia una cuenta
export async function takeFromMattress(userId, { amount, accountId }) {
    const mattress = await getMattressByUser(userId);

    if (!mattress || mattress.amount === 0) {
        throw new Error("Tu colchón está vacío.");
    }

    return moveOutOfBox({
        userId,
        accountId,
        amount,
        available: mattress.amount,
        description: `Sacado de ${MATTRESS_NAME}`,
        box: {
            save: (value) => updateMattress(mattress.id, { amount: mattress.amount - value }),
            undo: () => updateMattress(mattress.id, { amount: mattress.amount }),
        },
    });
}
