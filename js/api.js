import { API_URL, ITEMS_PER_PAGE } from "./config.js";

export class ApiError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request(path, { method = "GET", body, errorMessage, timeoutMs } = {}) {
  const options = { method, headers: {} };

  // Si se pide un tiempo máximo, la petición se cancela al cumplirse
  if (timeoutMs) {
    options.signal = AbortSignal.timeout(timeoutMs);
  }

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new ApiError(
      "No se pudo conectar con el servidor. Verifica que esté en ejecución."
    );
  }

  if (!response.ok) {
  // Recuperar los errores específicos de operaciones
    if (
    path === "/operations" ||
    path === "/transfers" ||
    path === "/accounts" ||
    path.startsWith("/accounts/")
    ) {
      const detail = await response.json().catch(() => null);

      throw new ApiError(
        detail?.message || "No se pudo completar la operación.",
        response.status
      );
    }

    throw new ApiError(
      errorMessage || "Ocurrió un error al procesar la solicitud.",
      response.status
    );
  }

  const data = await response.json();
  const total = response.headers.get("X-Total-Count");
  return { data, total: total === null ? null : Number(total) };
}

async function requestData(path, options) {
  const { data } = await request(path, options);
  return data;
}

async function requestFirst(path, options) {
  const data = await requestData(path, options);
  return data[0] || null;
}

const enc = encodeURIComponent;

/* ---------- Usuarios ---------- */

export function getUserById(id) {
  return requestData(`/users/${enc(id)}`, {
    errorMessage: "No se pudo cargar el usuario.",
  });
}

export function getUserByEmail(email) {
  return requestFirst(`/users?email=${enc(email)}`, {
    errorMessage: "No se pudo consultar el correo.",
  });
}

export function getUserByDocument(document) {
  return requestFirst(`/users?document=${enc(document)}`, {
    errorMessage: "No se pudo consultar el documento.",
  });
}

export function getUserByPhone(phone) {
  return requestFirst(`/users?phone=${enc(phone)}`, {
    errorMessage: "No se pudo consultar el número de celular.",
  });
}

export function getUserByCredentials(email, password) {
  return requestFirst(`/users?email=${enc(email)}&password=${enc(password)}`, {
    errorMessage: "No se pudo iniciar sesión.",
  });
}

export function createUser(user) {
  return requestData("/users", {
    method: "POST",
    body: user,
    errorMessage: "No se pudo crear el usuario.",
  });
}

export function updateUser(id, changes) {
  return requestData(`/users/${enc(id)}`, {
    method: "PATCH",
    body: changes,
    errorMessage: "No se pudo actualizar el usuario.",
  });
}

/* ---------- Cuentas ---------- */

export function getAccountsByUser(userId) {
  return requestData(`/accounts?userId=${enc(userId)}`, {
    errorMessage: "No se pudieron cargar las cuentas.",
  });
}

export function getAccountById(id) {
  return requestData(`/accounts/${enc(id)}`, {
    errorMessage: "No se pudo cargar la cuenta.",
  });
}

export function getAccountByNumber(number) {
  return requestFirst(`/accounts?number=${enc(number)}`, {
    errorMessage: "No se pudo consultar la cuenta.",
  });
}

export function createAccount(account) {
  return requestData("/accounts", {
    method: "POST",
    body: account,
    errorMessage: "No se pudo crear la cuenta.",
  });
}

// Bloquear o desbloquear una cuenta
export function changeAccountStatus(id, userId, status) {
    return requestData(
        `/accounts/${enc(id)}/status`,
        {
            method: "PATCH",

            body: {
                userId,
                status,
            },
        }
    );
}

export function updateAccount(id, changes) {
  return requestData(`/accounts/${enc(id)}`, {
    method: "PATCH",
    body: changes,
    errorMessage: "No se pudo actualizar la cuenta.",
  });
}

/* ---------- Movimientos ---------- */

export function getTransactionsByAccount(accountId) {
  return requestData(
    `/transactions?accountId=${enc(accountId)}&_sort=date&_order=desc`,
    { errorMessage: "No se pudieron cargar los movimientos." }
  );
}

export async function getLatestTransactions(accountIds, limit = 5) {
  if (accountIds.length === 0) return [];

  const params = new URLSearchParams();
  accountIds.forEach((id) => params.append("accountId", id));
  params.set("_sort", "date");
  params.set("_order", "desc");
  params.set("_limit", limit);

  return requestData(`/transactions?${params}`, {
    errorMessage: "No se pudieron cargar los movimientos.",
  });
}

export async function getTransactionsPage({
  accountIds,
  type,
  from,
  to,
  page = 1,
  limit = ITEMS_PER_PAGE,
}) {
  if (accountIds.length === 0) {
    return { transactions: [], total: 0, page, limit };
  }

  const params = new URLSearchParams();
  accountIds.forEach((id) => params.append("accountId", id));
  if (type) params.set("type", type);
  if (from) params.set("date_gte", `${from}T00:00:00.000Z`);
  if (to) params.set("date_lte", `${to}T23:59:59.999Z`);
  params.set("_sort", "date");
  params.set("_order", "desc");
  params.set("_page", page);
  params.set("_limit", limit);

  const { data, total } = await request(`/transactions?${params}`, {
    errorMessage: "No se pudo cargar el historial.",
  });
  return { transactions: data, total, page, limit };
}

export function createTransaction(transaction) {
  return requestData("/transactions", {
    method: "POST",
    body: transaction,
    errorMessage: "No se pudo registrar el movimiento.",
  });
}

/* ---------- Metas ---------- */

export function getGoalsByUser(userId) {
  return requestData(
    `/goals?userId=${enc(userId)}&_sort=createdAt&_order=desc`,
    { errorMessage: "No se pudieron cargar tus metas." }
  );
}

export function getGoalById(id) {
  return requestData(`/goals/${enc(id)}`, {
    errorMessage: "No se pudo cargar la meta.",
  });
}

export function createGoal(goal) {
  return requestData("/goals", {
    method: "POST",
    body: goal,
    errorMessage: "No se pudo crear la meta.",
  });
}

export function updateGoal(id, changes) {
  return requestData(`/goals/${enc(id)}`, {
    method: "PATCH",
    body: changes,
    errorMessage: "No se pudo actualizar la meta.",
  });
}

export function deleteGoal(id) {
  return requestData(`/goals/${enc(id)}`, {
    method: "DELETE",
    errorMessage: "No se pudo borrar la meta.",
  });
}

/* ---------- Operaciones financieras ---------- */

// Realizar un depósito o retiro.
// Si el servidor no responde en 15 s se corta la espera; el resultado
// queda incierto y la vista lo reintenta con el mismo operationId.
export function createOperation(data) {
  return requestData("/operations", {
    method: "POST",
    body: data,
    timeoutMs: 15000,
  });
}

/* ---------- Transferencias ---------- */

// Transferir de una cuenta propia a otra cuenta (propia o de otra persona).
// Igual que createOperation: 15 s máximo y reintento con el mismo operationId.
export function createTransfer(data) {
  return requestData("/transfers", {
    method: "POST",
    body: data,
    timeoutMs: 15000,
  });
}

/* ---------- Colchón ---------- */

// Cada usuario tiene como máximo un colchón, por eso se devuelve el primero o null
export function getMattressByUser(userId) {
  return requestFirst(`/mattresses?userId=${enc(userId)}`, {
    errorMessage: "No se pudo cargar tu colchón.",
  });
}

export function createMattress(mattress) {
  return requestData("/mattresses", {
    method: "POST",
    body: mattress,
    errorMessage: "No se pudo crear tu colchón.",
  });
}

export function updateMattress(id, changes) {
  return requestData(`/mattresses/${enc(id)}`, {
    method: "PATCH",
    body: changes,
    errorMessage: "No se pudo actualizar tu colchón.",
  });
}

/* ---------- Bolsillos ---------- */

export function getPocketsByUser(userId) {
  return requestData(
    `/pockets?userId=${enc(userId)}&_sort=createdAt&_order=asc`,
    { errorMessage: "No se pudieron cargar tus bolsillos." }
  );
}

export function getPocketById(id) {
  return requestData(`/pockets/${enc(id)}`, {
    errorMessage: "No se pudo cargar el bolsillo.",
  });
}

export function createPocket(pocket) {
  return requestData("/pockets", {
    method: "POST",
    body: pocket,
    errorMessage: "No se pudo crear el bolsillo.",
  });
}

export function updatePocket(id, changes) {
  return requestData(`/pockets/${enc(id)}`, {
    method: "PATCH",
    body: changes,
    errorMessage: "No se pudo actualizar el bolsillo.",
  });
}

export function deletePocket(id) {
  return requestData(`/pockets/${enc(id)}`, {
    method: "DELETE",
    errorMessage: "No se pudo borrar el bolsillo.",
  });
}
