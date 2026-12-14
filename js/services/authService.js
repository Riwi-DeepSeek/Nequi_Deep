import {
    createUser,
    getUserByEmail,
    getUserByDocument,
    getUserByCredentials,
} from "../api.js";

// Clave con la que guardamos la sesión en sessionStorage
const SESSION_KEY = "user";

// Página a la que se vuelve al cerrar sesión (ruta relativa a /pages)
const LOGIN_PAGE = "./login.html";

// Calcula la edad exacta a partir de una fecha "YYYY-MM-DD"
function getAge(birthDate) {
    const birth = new Date(`${birthDate}T00:00:00`);
    const today = new Date();

    let age = today.getFullYear() - birth.getFullYear();
    const month = today.getMonth() - birth.getMonth();

    if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
        age--;
    }

    return age;
}

// Registrar usuario
export async function register(userData) {
    const email = userData.email.trim().toLowerCase();

    // Validar mayoría de edad
    const age = getAge(userData.birthDate);

    if (!Number.isFinite(age) || age < 18) {
        throw new Error("Debes ser mayor de edad para registrarte.");
    }

    // Validar correo y documento duplicados (las dos consultas van a la vez)
    const [userWithEmail, userWithDocument] = await Promise.all([
        getUserByEmail(email),
        getUserByDocument(userData.document),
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
