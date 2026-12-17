// =====================================================================
// Operaciones de resultado incierto (depósitos, retiros, transferencias)
// ---------------------------------------------------------------------
// Si una operación se envió y no hubo respuesta, no sabemos si el saldo
// cambió. Guardamos la operación EXACTA que se envió (con su
// operationId) para reintentarla igual. Se guarda en sessionStorage
// para que el bloqueo siga aunque la persona recargue la página.
// =====================================================================

// Lee la operación pendiente guardada con esa clave, si es de este usuario
export function loadPending(key, userId) {
    try {
        const saved = JSON.parse(sessionStorage.getItem(key));
        if (saved && saved.userId === userId) {
            return Object.freeze(saved);
        }
    } catch {
        // Si está dañada, se ignora
    }
    sessionStorage.removeItem(key);
    return null;
}

// Guarda la operación pendiente, o la borra si data es null
export function savePending(key, data) {
    if (data) {
        sessionStorage.setItem(key, JSON.stringify(data));
    } else {
        sessionStorage.removeItem(key);
    }
    return data;
}

// Sin respuesta del servidor (status null: caído, red cortada o más de
// 15 s) o puerta de enlace caída (502+): no sabemos si se guardó.
export function isUncertain(error) {
    return error?.name === "ApiError" && (error.status === null || error.status >= 502);
}
