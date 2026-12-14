import {
    createUser,
    getUserByEmail,
    getUserByDocument,
    getUserByCredentials,
} from "../api.js";
import { isAdult } from "../utils/validations.js";

// Clave con la que guardamos la sesión en sessionStorage
const SESSION_KEY = "user";

// Página a la que se vuelve al cerrar sesión (ruta relativa a /pages)
const LOGIN_PAGE = "./login.html";

// Mensaje para menores de edad (criterio de aceptación de SCRUM-80)
const UNDERAGE_MESSAGE =
    "Debes ser mayor de edad para abrir tu cuenta en línea. Acércate a la oficina más cercana.";

// Registrar usuario
export async function register(userData) {
    // Normalizar datos: el servicio no depende de que la página ya los limpie.
    // El correo en minúsculas evita duplicados como "Ana@x.com" y "ana@x.com",
    // y el documento sin espacios evita duplicados como " 123 " y "123".
    const email = userData.email.trim().toLowerCase();
    const document = String(userData.document).trim();

    // Validar mayoría de edad exacta (día y mes), ver utils/validations.js
    if (!isAdult(userData.birthDate)) {
        throw new Error(UNDERAGE_MESSAGE);
    }

    // Validar correo y documento duplicados (las dos consultas van a la vez)
    const [userWithEmail, userWithDocument] = await Promise.all([
        getUserByEmail(email),
        getUserByDocument(document),
    ]);

    if (userWithEmail) {
        throw new Error("El correo ya está registrado.");
    }

    if (userWithDocument) {
        throw new Error("El documento ya está registrado.");
    }

    // El rol y la fecha de creación los pone el sistema, no el formulario
    return createUser({
        ...userData,
        email,
        document,
        role: "client",
        createdAt: new Date().toISOString(),
    });
}

// Iniciar sesión
export async function login(email, password) {
    const user = await getUserByCredentials(email.trim().toLowerCase(), password);

    if (!user) {
        throw new Error("Correo o contraseña incorrectos.");
    }

    // Guardar sesión sin la contraseña
    const session = { id: user.id, name: user.name, email: user.email, role: user.role };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

    return session;
}

// Leer la sesión actual (null si no hay nadie logueado)
export function getSession() {
    const session = sessionStorage.getItem(SESSION_KEY);
    return session ? JSON.parse(session) : null;
}

// Cerrar sesión y volver al login
export function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = LOGIN_PAGE;
}
