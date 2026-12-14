const API_URL = "http://localhost:3000/users";

// Consultar usuarios
async function getUsers() {
    const response = await fetch(API_URL);

    if (!response.ok) {
        throw new Error("No se pudo conectar con el servidor");
    }

    return await response.json();
}

// Registrar usuario
export async function register(userData) {

    const users = await getUsers();

    // Validar mayoría de edad
    const birthDate = new Date(userData.birthDate + "T00:00:00");
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    const month = today.getMonth() - birthDate.getMonth();

    if (month < 0 || (month === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }

    if (!Number.isFinite(age) || age < 18) {
        throw new Error("Debes ser mayor de edad para registrarte");
    }

    // Validar correo registrado
    const emailExists = users.some(
        user => user.email.toLowerCase() === userData.email.toLowerCase()
    );

    if (emailExists) {
        throw new Error("El correo ya está registrado");
    }

    // Validar documento registrado
    const documentExists = users.some(
        user => String(user.document) === userData.document
    );

    if (documentExists) {
        throw new Error("El documento ya está registrado");
    }

    // Guardar usuario
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(userData)
    });

    if (!response.ok) {
        throw new Error("No se pudo realizar el registro");
    }

    return await response.json();
}

// Iniciar sesión
export async function login(email, password) {

    const users = await getUsers();

    const user = users.find(
        user => user.email.toLowerCase() === email.toLowerCase()
        && user.password === password
    );

    if (!user) {
        throw new Error("Correo o contraseña incorrectos");
    }

    // Guardar sesión sin la contraseña
    sessionStorage.setItem("user", JSON.stringify({
        id: user.id,
        name: user.name,
        email: user.email
    }));

    return user;
}