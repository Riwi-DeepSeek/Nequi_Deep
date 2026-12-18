// ======================================================
// CONFIGURACIÓN DE LA API
// ======================================================

// Obtener el nombre del servidor actual
const host = globalThis.location?.hostname;

// Identificar si estamos trabajando localmente
const local = !host || [
    "localhost",
    "127.0.0.1",
    "[::1]"
].includes(host);

// Utilizar la API local durante el desarrollo
// y el mismo dominio de la aplicación en producción
export const API_URL = local
    ? "http://127.0.0.1:3000"
    : globalThis.location.origin;


// ======================================================
// CONFIGURACIÓN DE PAGINACIÓN
// ======================================================

export const ITEMS_PER_PAGE = 10;