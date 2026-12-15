// Reglas de validación puras: no usan la API ni el DOM,
// así se pueden reutilizar en el registro, el formulario y el perfil.

// Edad mínima para abrir una cuenta
export const MIN_AGE = 18;

// Calcula la edad exacta (considerando día y mes) a partir de una fecha "YYYY-MM-DD"
export function getAge(birthDate) {
    // Se agrega la hora local para que la fecha no se corra un día por la zona horaria
    const birth = new Date(`${birthDate}T00:00:00`);
    const today = new Date();

    let age = today.getFullYear() - birth.getFullYear();
    const month = today.getMonth() - birth.getMonth();

    // Si este año todavía no ha llegado el mes o el día del cumpleaños, resta 1
    if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
        age--;
    }

    // Si la fecha es inválida o está vacía, el resultado es NaN
    return age;
}

// Devuelve true si la fecha es válida y la persona tiene la edad mínima
export function isAdult(birthDate) {
    const age = getAge(birthDate);
    return Number.isFinite(age) && age >= MIN_AGE;
}
