// =====================================================================
// SCRUM-98: guard (protección) de las páginas internas
// ---------------------------------------------------------------------
// Criterios de aceptación:
//   1. Sin sesión, el usuario es redirigido al login.
//   2. Con sesión válida, el usuario puede acceder.
//
// Cómo lo usa una página privada (dashboard, perfil, cuentas...).
// Se pone en el <head>, ANTES del resto de scripts de la página:
//
//   <script type="module">
//     import { requireAuth } from "../js/utils/guard.js";
//     const user = await requireAuth();
//   </script>
//
// Este archivo NO crea ni modifica páginas de los compañeros: solo
// deja la función lista para que ellos la importen en sus páginas.
// =====================================================================

import { getSession, clearSession } from "../services/authService.js";
// getUserById y ApiError son de Danilo (js/api.js). Las reutilizamos
// en lugar de hacer un fetch propio, para que toda la app hable con
// el servidor por el mismo lugar.
import { getUserById, ApiError } from "../api.js";

// Página de login. Ruta relativa a /pages, igual que en authService.js,
// porque todas las páginas privadas viven dentro de /pages.
const LOGIN_PAGE = "./login.html";

// Mandar al login sin dejar la página privada en el historial.
// Con replace() el botón "atrás" no vuelve a la página protegida.
function redirectToLogin() {
    clearSession();
    window.location.replace(LOGIN_PAGE);
}

// Una sesión "tiene forma válida" si trae los datos que guardó login():
// un id y un correo. Si alguien la editó a mano en DevTools y quedó,
// por ejemplo, como {} o "hola", no la aceptamos.
function hasValidShape(session) {
    return Boolean(session && session.id && session.email);
}

// Proteger la página actual.
// Devuelve el usuario de la sesión si puede entrar; si no, redirige.
export async function requireAuth() {
    // ---- Paso 1: revisión local (inmediata, sin ir al servidor) ----
    // Esto pasa antes de cualquier "await", así que si no hay sesión
    // la redirección ocurre de una vez y la página casi no se alcanza
    // a ver (criterio 1).
    const session = getSession();

    if (!hasValidShape(session)) {
        redirectToLogin();
        // Promesa que nunca se resuelve: el navegador ya se está yendo
        // al login y así el código de la página no sigue ejecutándose.
        return new Promise(() => {});
    }

    // ---- Paso 2: confirmar con el servidor que el usuario existe ----
    // Puede pasar que la sesión exista pero el usuario ya no esté en
    // db.json (lo borraron o se reinició la base). Eso NO es una
    // sesión válida.
    try {
        await getUserById(session.id);
    } catch (error) {
        // json-server responde 404 cuando el id no existe.
        if (error instanceof ApiError && error.status === 404) {
            redirectToLogin();
            return new Promise(() => {});
        }
        // Si el error es otro (por ejemplo, el servidor está apagado)
        // no sacamos al usuario: no es culpa de su sesión. La página
        // mostrará sus propios errores al pedir datos.
        console.warn("No se pudo verificar la sesión con el servidor:", error.message);
    }

    // Sesión válida: la página puede usar estos datos (criterio 2),
    // por ejemplo para mostrar "Hola, {user.name}".
    return session;
}
