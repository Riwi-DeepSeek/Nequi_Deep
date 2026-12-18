import {
    createUser,
    getUserByEmail,
    getUserByDocument,
    getUserByPhone,
    getUserByCredentials,
    closeSession,
} from "../api.js";

import {
    normalizeName,
    normalizeEmail,
    validateRegistration,
} from "../utils/validations.js";

// Clave con la que guardamos la sesión en sessionStorage
const SESSION_KEY = "user";

// Página a la que se vuelve al cerrar sesión (ruta relativa a /pages)  
const LOGIN_PAGE = "./login.html";

// Registrar usuario
export async function register(userData) {
    // Seleccionar exclusivamente los campos permitidos
    const data = {
        name: normalizeName(userData.name ?? ""),
        document: String(userData.document ?? "").trim(),
        birthDate: userData.birthDate ?? "",
        phone: String(userData.phone ?? "").trim(),
        email: normalizeEmail(userData.email ?? ""),
        password: userData.password ?? "",
    };

    // Validar nuevamente los datos desde el servicio
    const errors = validateRegistration(data);

    for (const [field, message] of Object.entries(errors)) {
        if (message) {
            const error = new Error(message);

            error.field = field;

            throw error;
        }
    }

    // Consultar simultáneamente los tres identificadores
    const [
        userWithEmail,
        userWithDocument,
        userWithPhone,
    ] = await Promise.all([
        getUserByEmail(data.email),
        getUserByDocument(data.document),
        getUserByPhone(data.phone),
    ]);

    // Verificar correo duplicado
    if (userWithEmail) {
        const error = new Error(
            "El correo electrónico ya está registrado."
        );

        error.field = "email";

        throw error;
    }

    // Verificar documento duplicado
    if (userWithDocument) {
        const error = new Error(
            "El número de documento ya está registrado."
        );

        error.field = "document";

        throw error;
    }

    // Verificar celular duplicado
    if (userWithPhone) {
        const error = new Error(
            "El número de celular ya está registrado."
        );

        error.field = "phone";

        throw error;
    }

    // Crear únicamente usuarios con rol de cliente
    const newUser = {
        ...data,
        role: "client",
        createdAt: new Date().toISOString(),
    };

    return createUser(newUser);
}

// Iniciar sesión
export async function login(email, password) {
    // SCRUM-97: borrar cualquier sesión anterior ANTES de intentar entrar.
    // Así, si el intento falla, no queda guardada la sesión de otra persona
    // (criterio "login incorrecto no guarda sesión").
    clearSession();

    const user = await getUserByCredentials(email.trim().toLowerCase(), password);

    if (!user) {
        throw new Error("Correo o contraseña incorrectos.");
    }

    // Guardar sesión solo con datos públicos: nunca la contraseña
    // (criterio "login correcto guarda sesión").
    const session = { id: user.id, name: user.name, email: user.email, role: user.role };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

    return session;
}

// Leer la sesión actual (null si no hay nadie logueado)
export function getSession() {
    const session = sessionStorage.getItem(SESSION_KEY);

    if (!session) {
        return null;
    }

    // SCRUM-97: si alguien editó el valor a mano en DevTools y ya no es un
    // JSON válido, JSON.parse lanzaría un error y rompería la página.
    // En ese caso tratamos la sesión como inexistente y la limpiamos.
    try {
        return JSON.parse(session);
    } catch {
        clearSession();
        return null;
    }
}

// Borrar los datos de sesión sin cambiar de página.
// Separada de logout() para poder limpiar sin redirigir (lo usa login()).
export function clearSession() {

    // Eliminar sesión del servidor
    closeSession();

    // Eliminar sesión del navegador
    sessionStorage.removeItem(SESSION_KEY);
}

// Cerrar sesión y volver al login (criterio "logout elimina datos de sesión")
export function logout() {
    clearSession();

    // replace() en lugar de href: la página privada se quita del historial,
    // así el botón "atrás" del navegador no devuelve a ella.
    window.location.replace(LOGIN_PAGE);
}
