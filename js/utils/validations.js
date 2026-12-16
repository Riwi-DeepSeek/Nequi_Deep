// ======================================================
// VALIDACIONES GENERALES
// ======================================================

// Edad mínima permitida
export const MIN_AGE = 18;

// Mensaje para menores de edad
export const UNDERAGE_MESSAGE =
    "Debes ser mayor de edad para abrir tu cuenta en línea. " +
    "Acércate a la oficina más cercana para recibir asesoría.";


// ======================================================
// NORMALIZACIÓN DE DATOS
// ======================================================

// Elimina espacios innecesarios y normaliza caracteres
export function normalizeName(name) {
    return name
        .trim()
        .replace(/\s+/g, " ")
        .normalize("NFC");
}

// Elimina espacios externos y convierte a minúsculas
export function normalizeEmail(email) {
    return email.trim().toLowerCase();
}


// ======================================================
// VALIDACIÓN DE NOMBRE
// ======================================================

export function validateName(name) {
    const cleanName = normalizeName(name);

    if (!cleanName) {
        return "El nombre completo es obligatorio.";
    }

    if (cleanName.length < 3) {
        return "El nombre debe tener mínimo 3 caracteres.";
    }

    if (cleanName.length > 100) {
        return "El nombre no puede superar los 100 caracteres.";
    }

    // Permite letras, tildes, ñ, espacios, guiones y apóstrofes
    const nameRegex =
        /^\p{L}[\p{L}\p{M}]*(?:[ ’'\-]\p{L}[\p{L}\p{M}]*)*$/u;

    if (!nameRegex.test(cleanName)) {
        return "El nombre no puede contener números ni símbolos inválidos.";
    }

    return "";
}


// ======================================================
// VALIDACIÓN DE DOCUMENTO
// ======================================================

export function validateDocument(documentNumber) {
    if (!documentNumber) {
        return "El documento es obligatorio.";
    }

    if (!/^[0-9]+$/.test(documentNumber)) {
        return "El documento solo puede contener números.";
    }

    if (!/^[0-9]{6,10}$/.test(documentNumber)) {
        return "El documento debe tener entre 6 y 10 dígitos.";
    }

    if (/^0+$/.test(documentNumber)) {
        return "El documento no puede contener únicamente ceros.";
    }

    return "";
}


// ======================================================
// VALIDACIÓN DE CELULAR COLOMBIANO
// ======================================================

export function validatePhone(phone) {
    if (!phone) {
        return "El número de celular es obligatorio.";
    }

    if (!/^[0-9]+$/.test(phone)) {
        return "El celular solo puede contener números.";
    }

    if (!phone.startsWith("3")) {
        return "El celular colombiano debe comenzar por 3.";
    }

    if (!/^3[0-9]{9}$/.test(phone)) {
        return "El celular debe tener exactamente 10 dígitos.";
    }

    return "";
}


// ======================================================
// VALIDACIÓN DE CORREO ELECTRÓNICO
// ======================================================

export function validateEmail(email) {
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail) {
        return "El correo electrónico es obligatorio.";
    }

    if (cleanEmail.length > 254) {
        return "El correo es demasiado largo.";
    }

    const parts = cleanEmail.split("@");

    if (parts.length !== 2) {
        return "Ingresa un correo electrónico válido.";
    }

    const [local, domain] = parts;

    const localRegex =
        /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;

    if (
        !local ||
        local.length > 64 ||
        !localRegex.test(local) ||
        local.startsWith(".") ||
        local.endsWith(".") ||
        local.includes("..")
    ) {
        return "Ingresa un correo electrónico válido.";
    }

    const validDomain = domain
        .split(".")
        .every(part =>
            /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)
        );

    if (!validDomain || !/\.[a-z]{2,63}$/.test(domain)) {
        return "Ingresa un dominio válido. Ejemplo: correo.com";
    }

    return "";
}


// ======================================================
// VALIDACIÓN DE FECHA DE NACIMIENTO
// ======================================================

// Obtiene la fecha local en formato YYYY-MM-DD
export function getToday() {
    const today = new Date();

    const year = today.getFullYear();

    const month = String(
        today.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        today.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// Calcula la edad exacta
export function getAge(birthDate, today = getToday()) {
    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
        birthDate.startsWith("0000")
    ) {
        return NaN;
    }

    const birth = new Date(`${birthDate}T00:00:00Z`);

    if (Number.isNaN(birth.getTime())) {
        return NaN;
    }

    // Evita fechas inexistentes como el 30 de febrero
    if (birth.toISOString().slice(0, 10) !== birthDate) {
        return NaN;
    }

    let age =
        Number(today.slice(0, 4)) -
        Number(birthDate.slice(0, 4));

    // Comprueba si ya cumplió años
    if (today.slice(5) < birthDate.slice(5)) {
        age--;
    }

    return age;
}


// Conservamos la función utilizada por el proyecto
export function isAdult(birthDate) {
    const age = getAge(birthDate);

    return Number.isFinite(age) && age >= MIN_AGE;
}


// Devuelve el mensaje correspondiente
export function validateBirthDate(birthDate, today = getToday()) {
    if (!birthDate) {
        return "La fecha de nacimiento es obligatoria.";
    }

    const age = getAge(birthDate, today);

    if (!Number.isFinite(age)) {
        return "Ingresa una fecha válida.";
    }

    if (birthDate > today) {
        return "La fecha de nacimiento no puede ser futura.";
    }

    if (age < MIN_AGE) {
        return UNDERAGE_MESSAGE;
    }

    return "";
}


// ======================================================
// VALIDACIÓN DE CONTRASEÑA
// ======================================================

// Lista básica de contraseñas comunes para el prototipo
const COMMON_PASSWORDS = new Set([
    "password1!",
    "password123!",
    "admin123!",
    "qwerty123!",
    "nequi123!",
    "contraseña1!",
    "abc12345!",
]);


// Evalúa individualmente cada requisito
export function getPasswordRequirements(password) {
    const length = Array.from(password).length;

    return {
        length: length >= 8 && length <= 128,
        uppercase: /\p{Lu}/u.test(password),
        lowercase: /\p{Ll}/u.test(password),
        number: /[0-9]/.test(password),
        special: /[\p{P}\p{S}]/u.test(password),
        uncommon:
            password.length > 0 &&
            !COMMON_PASSWORDS.has(password.toLowerCase()),
    };
}


// Comprueba todos los requisitos
export function validatePassword(password) {
    if (!password) {
        return "La contraseña es obligatoria.";
    }

    const requirements = getPasswordRequirements(password);

    if (!requirements.length) {
        return "La contraseña debe tener entre 8 y 128 caracteres.";
    }

    if (!requirements.uppercase) {
        return "Incluye al menos una letra mayúscula.";
    }

    if (!requirements.lowercase) {
        return "Incluye al menos una letra minúscula.";
    }

    if (!requirements.number) {
        return "Incluye al menos un número.";
    }

    if (!requirements.special) {
        return "Incluye al menos un carácter especial.";
    }

    if (!requirements.uncommon) {
        return "Esta contraseña es demasiado común.";
    }

    return "";
}


// Confirmación de contraseña
export function validatePasswordConfirmation(
    password,
    confirmPassword
) {
    if (!confirmPassword) {
        return "Debes confirmar tu contraseña.";
    }

    if (password !== confirmPassword) {
        return "Las contraseñas no coinciden.";
    }

    return "";
}


// ======================================================
// VALIDACIÓN GENERAL DEL REGISTRO
// ======================================================

export function validateRegistration(data) {
    return {
        name: validateName(data.name),
        document: validateDocument(data.document),
        birthDate: validateBirthDate(data.birthDate),
        phone: validatePhone(data.phone),
        email: validateEmail(data.email),
        password: validatePassword(data.password),
    };
}