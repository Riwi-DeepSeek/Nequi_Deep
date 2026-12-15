import {
    getAccountById,
    getAccountsByUser,
    updateAccount,
    createTransaction,
    getGoalsByUser,
    getGoalById,
    createGoal as createGoalRecord,
    updateGoal,
    deleteGoal as deleteGoalRecord,
} from "../api.js";

// Fecha de hoy en formato YYYY-MM-DD (hora local), igual que un <input type="date">
export function todayISO() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

// Convierte lo que escribió el usuario en un monto entero válido.
// minimum = 0 permite crear una meta sin dinero; para agregar se usa 1.
function parseAmount(value, minimum) {
    const amount = Number(value);

    if (!Number.isInteger(amount) || amount < minimum) {
        throw new Error(
            minimum === 0
                ? "El monto debe ser un número entero igual o mayor a 0."
                : "El monto debe ser un número entero mayor a 0."
        );
    }

    return amount;
}

// Revisa que la cuenta sea del usuario, esté activa y tenga saldo suficiente
async function getUsableAccount(accountId, userId, amount) {
    const account = await getAccountById(accountId);

    if (account.userId !== userId) {
        throw new Error("Esa cuenta no es tuya.");
    }

    if (account.status !== "active") {
        throw new Error("La cuenta está bloqueada y no permite mover dinero.");
    }

    if (amount > account.balance) {
        throw new Error("No tienes saldo suficiente en esa cuenta.");
    }

    return account;
}

// Deja registro en el historial sin cambiar el contrato de datos:
// guardar en una meta es un "withdrawal" y devolver es un "deposit".
// Si falla, el dinero ya se movió bien, así que solo se avisa en consola.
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
        console.warn("No se pudo registrar el movimiento de la meta:", error.message);
    }
}

// Datos para la pantalla: metas, cuentas, saldo disponible y total ahorrado
export async function getGoalsOverview(userId) {
    const [goals, accounts] = await Promise.all([
        getGoalsByUser(userId),
        getAccountsByUser(userId),
    ]);

    const availableBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
    const savedTotal = goals.reduce((sum, goal) => sum + goal.amount, 0);

    return { goals, accounts, availableBalance, savedTotal };
}

// Crear meta: el monto inicial sale de la cuenta elegida
export async function createGoal(userId, { name, endDate, amount, accountId }) {
    const cleanName = name.trim();

    if (!cleanName) {
        throw new Error("Ponle un nombre a tu meta.");
    }

    if (cleanName.length > 40) {
        throw new Error("El nombre puede tener máximo 40 caracteres.");
    }

    // La fecha de fin es opcional, pero si viene no puede ser pasada.
    // Las fechas YYYY-MM-DD se pueden comparar como texto.
    if (endDate && endDate < todayISO()) {
        throw new Error("La fecha de fin no puede ser anterior a hoy.");
    }

    const initialAmount = parseAmount(amount, 0);
    const account = await getUsableAccount(Number(accountId), userId, initialAmount);
    const newBalance = account.balance - initialAmount;

    // Paso 1: descontar de la cuenta (si el monto es 0 no hay nada que mover)
    if (initialAmount > 0) {
        await updateAccount(account.id, { balance: newBalance });
    }

    // Paso 2: crear la meta. Si falla, devolvemos el saldo a la cuenta
    // (JSON Server no es atómico, igual que en las transferencias).
    let goal;
    try {
        goal = await createGoalRecord({
            userId,
            accountId: account.id,
            name: cleanName,
            amount: initialAmount,
            endDate: endDate || null,
            createdAt: new Date().toISOString(),
        });
    } catch (error) {
        if (initialAmount > 0) {
            await updateAccount(account.id, { balance: account.balance });
        }
        throw error;
    }

    if (initialAmount > 0) {
        await recordMovement(account, "withdrawal", initialAmount, `Ahorro en meta: ${cleanName}`, newBalance);
    }

    return goal;
}

// Agregar dinero a una meta. No existe la función contraria: de una meta
// no se puede sacar dinero, solo recuperarlo borrándola.
export async function addMoneyToGoal(userId, goalId, { amount, accountId }) {
    const extra = parseAmount(amount, 1);
    const goal = await getGoalById(goalId);

    if (goal.userId !== userId) {
        throw new Error("Esa meta no es tuya.");
    }

    const account = await getUsableAccount(Number(accountId), userId, extra);
    const newBalance = account.balance - extra;

    await updateAccount(account.id, { balance: newBalance });

    let updatedGoal;
    try {
        updatedGoal = await updateGoal(goal.id, { amount: goal.amount + extra });
    } catch (error) {
        await updateAccount(account.id, { balance: account.balance });
        throw error;
    }

    await recordMovement(account, "withdrawal", extra, `Ahorro en meta: ${goal.name}`, newBalance);

    return updatedGoal;
}

// Borrar meta: todo lo ahorrado vuelve a la cuenta con la que se creó
export async function deleteGoal(userId, goalId) {
    const goal = await getGoalById(goalId);

    if (goal.userId !== userId) {
        throw new Error("Esa meta no es tuya.");
    }

    if (goal.amount === 0) {
        await deleteGoalRecord(goal.id);
        return { goal, account: null };
    }

    const account = await getAccountById(goal.accountId);

    // Una cuenta bloqueada no recibe depósitos (contrato de datos)
    if (account.status !== "active") {
        throw new Error("La cuenta de origen está bloqueada, así que no podemos devolverte el dinero todavía.");
    }

    const newBalance = account.balance + goal.amount;

    // Paso 1: devolver el dinero. Paso 2: borrar la meta.
    // Si el paso 2 falla, quitamos otra vez el dinero para no duplicarlo.
    await updateAccount(account.id, { balance: newBalance });

    try {
        await deleteGoalRecord(goal.id);
    } catch (error) {
        await updateAccount(account.id, { balance: account.balance });
        throw error;
    }

    await recordMovement(account, "deposit", goal.amount, `Devolución de meta: ${goal.name}`, newBalance);

    return { goal, account };
}
