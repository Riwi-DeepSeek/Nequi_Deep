// =====================================================================
// Bolsillos: para ordenar la plata por temas
// ---------------------------------------------------------------------
// - Cada usuario puede tener máximo 5 bolsillos.
// - Se crean con un nombre (se puede cambiar después).
// - Se les puede meter y sacar plata desde y hacia las cuentas.
// - Solo se puede borrar un bolsillo vacío: así nunca se pierde plata.
// =====================================================================

import {
    getAccountsByUser,
    getPocketsByUser,
    getPocketById,
    createPocket as createPocketRecord,
    updatePocket,
    deletePocket as deletePocketRecord,
} from "../api.js";
import { moveIntoBox, moveOutOfBox } from "./moneyBox.js";

export const MAX_POCKETS = 5;
export const MAX_NAME_LENGTH = 25;

// Datos para la pantalla
export async function getPocketsOverview(userId) {
    const [pockets, accounts] = await Promise.all([
        getPocketsByUser(userId),
        getAccountsByUser(userId),
    ]);

    return {
        pockets,
        accounts,
        availableBalance: accounts.reduce((sum, account) => sum + account.balance, 0),
        savedTotal: pockets.reduce((sum, pocket) => sum + pocket.amount, 0),
    };
}

// Revisa el nombre y que no se repita entre los bolsillos del usuario.
// exceptId sirve al renombrar: el bolsillo puede "repetir" su propio nombre.
function validateName(name, pockets, exceptId = null) {
    const cleanName = String(name ?? "").trim();

    if (!cleanName) {
        throw new Error("Ponle un nombre a tu bolsillo.");
    }

    if (cleanName.length > MAX_NAME_LENGTH) {
        throw new Error(`El nombre puede tener máximo ${MAX_NAME_LENGTH} caracteres.`);
    }

    const repeated = pockets.some(
        (pocket) => pocket.id !== exceptId && pocket.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (repeated) {
        throw new Error("Ya tienes un bolsillo con ese nombre.");
    }

    return cleanName;
}

// Trae el bolsillo y confirma que sea del usuario
async function getOwnPocket(userId, pocketId) {
    const pocket = await getPocketById(pocketId);

    if (pocket.userId !== userId) {
        throw new Error("Ese bolsillo no es tuyo.");
    }

    return pocket;
}

// Crear bolsillo (empieza en $0)
export async function createPocket(userId, { name }) {
    const pockets = await getPocketsByUser(userId);

    if (pockets.length >= MAX_POCKETS) {
        throw new Error(`Puedes tener máximo ${MAX_POCKETS} bolsillos.`);
    }

    return createPocketRecord({
        userId,
        name: validateName(name, pockets),
        amount: 0,
        createdAt: new Date().toISOString(),
    });
}

// Cambiar el nombre
export async function renamePocket(userId, pocketId, { name }) {
    const pocket = await getOwnPocket(userId, pocketId);
    const pockets = await getPocketsByUser(userId);

    return updatePocket(pocket.id, { name: validateName(name, pockets, pocket.id) });
}

// Meter plata desde una cuenta
export async function addToPocket(userId, pocketId, { amount, accountId }) {
    const pocket = await getOwnPocket(userId, pocketId);

    return moveIntoBox({
        userId,
        accountId,
        amount,
        description: `Guardado en bolsillo: ${pocket.name}`,
        box: {
            save: (value) => updatePocket(pocket.id, { amount: pocket.amount + value }),
            undo: () => updatePocket(pocket.id, { amount: pocket.amount }),
        },
    });
}

// Sacar plata hacia una cuenta
export async function takeFromPocket(userId, pocketId, { amount, accountId }) {
    const pocket = await getOwnPocket(userId, pocketId);

    return moveOutOfBox({
        userId,
        accountId,
        amount,
        available: pocket.amount,
        description: `Sacado del bolsillo: ${pocket.name}`,
        box: {
            save: (value) => updatePocket(pocket.id, { amount: pocket.amount - value }),
            undo: () => updatePocket(pocket.id, { amount: pocket.amount }),
        },
    });
}

// Borrar: solo si está vacío
export async function deletePocket(userId, pocketId) {
    const pocket = await getOwnPocket(userId, pocketId);

    if (pocket.amount > 0) {
        throw new Error("Primero saca la plata del bolsillo para poder borrarlo.");
    }

    await deletePocketRecord(pocket.id);
    return pocket;
}
