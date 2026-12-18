import { register } from "../services/authService.js";

import {
    validateRegistration,
    validatePasswordConfirmation,
    getPasswordRequirements,
    getToday,
    UNDERAGE_MESSAGE,
} from "../utils/validations.js";


// ======================================================
// ELEMENTOS DEL FORMULARIO
// ======================================================

const form = document.getElementById("register-form");

const button = form.querySelector("button[type='submit']");

const showPassword = document.getElementById("show-password");

const feedback = document.getElementById("register-feedback");

const fields = {
    name: document.getElementById("name"),
    document: document.getElementById("document"),
    birthDate: document.getElementById("birthDate"),
    phone: document.getElementById("phone"),
    email: document.getElementById("email"),
    password: document.getElementById("password"),
    confirmPassword: document.getElementById("confirmPassword"),
};


// Evita múltiples solicitudes simultáneas
let isSubmitting = false;


// ======================================================
// CONFIGURACIÓN INICIAL
// ======================================================

// Impedir seleccionar fechas futuras
fields.birthDate.max = getToday();


// ======================================================
// OBTENER DATOS DEL FORMULARIO
// ======================================================

function getFormData() {
    return {
        name: fields.name.value,
        document: fields.document.value,
        birthDate: fields.birthDate.value,
        phone: fields.phone.value,
        email: fields.email.value,
        password: fields.password.value,
    };
}


// ======================================================
// MOSTRAR Y LIMPIAR ERRORES
// ======================================================

function showError(fieldName, message) {
    const field = fields[fieldName];

    const errorElement = document.getElementById(
        `${fieldName}-error`
    );

    errorElement.textContent = message;

    errorElement.hidden = !message;

    errorElement.setAttribute("aria-live", "polite");

    field.setAttribute(
        "aria-invalid",
        message ? "true" : "false"
    );
}


// ======================================================
// VALIDAR UN CAMPO INDIVIDUAL
// ======================================================

function validateField(fieldName) {
    const data = getFormData();

    const errors = validateRegistration(data);

    errors.confirmPassword = validatePasswordConfirmation(
        fields.password.value,
        fields.confirmPassword.value
    );

    showError(fieldName, errors[fieldName]);

    return !errors[fieldName];
}


// ======================================================
// VALIDAR TODO EL FORMULARIO
// ======================================================

function validateForm() {
    const data = getFormData();

    const errors = validateRegistration(data);

    errors.confirmPassword = validatePasswordConfirmation(
        fields.password.value,
        fields.confirmPassword.value
    );

    let firstInvalidField = null;

    for (const [fieldName, message] of Object.entries(errors)) {
        showError(fieldName, message);

        if (message && !firstInvalidField) {
            firstInvalidField = fields[fieldName];
        }
    }

    return {
        isValid: !firstInvalidField,
        firstInvalidField,
        errors,
    };
}


// ======================================================
// VALIDACIÓN EN TIEMPO REAL
// ======================================================

for (const [fieldName, field] of Object.entries(fields)) {
    field.addEventListener("input", () => {
        validateField(fieldName);
    });

    field.addEventListener("blur", () => {
        validateField(fieldName);
    });
}


// ======================================================
// RESTRINGIR CAMPOS NUMÉRICOS
// ======================================================

function restrictNumericInput(fieldName, maxLength) {
    const field = fields[fieldName];

    function isInvalidInsertion(text) {
        const selectedLength =
            field.selectionEnd - field.selectionStart;

        const nextLength =
            field.value.length - selectedLength + text.length;

        return /[^0-9]/.test(text) || nextLength > maxLength;
    }

    // Controlar caracteres antes de escribirlos
    field.addEventListener("beforeinput", event => {
        if (
            event.data &&
            event.inputType.startsWith("insert") &&
            isInvalidInsertion(event.data)
        ) {
            event.preventDefault();

            showError(
                fieldName,
                `Solo se permiten números y máximo ${maxLength} dígitos.`
            );
        }
    });

    // Controlar contenido pegado
    field.addEventListener("paste", event => {
        const pastedText = event.clipboardData.getData("text");

        if (isInvalidInsertion(pastedText)) {
            event.preventDefault();

            showError(
                fieldName,
                `Pega únicamente números, máximo ${maxLength} dígitos.`
            );
        }
    });

    // Evitar arrastrar contenido inválido
    field.addEventListener("drop", event => {
        event.preventDefault();
    });

    // Respaldo para autocompletado y otros métodos de entrada
    field.addEventListener("input", () => {
        if (
            /[^0-9]/.test(field.value) ||
            field.value.length > maxLength
        ) {
            field.value = "";

            showError(
                fieldName,
                `Solo se permiten números y máximo ${maxLength} dígitos.`
            );
        }
    });
}

restrictNumericInput("document", 10);

restrictNumericInput("phone", 10);


// ======================================================
// MOSTRAR Y OCULTAR CONTRASEÑAS
// ======================================================

showPassword.addEventListener("change", () => {
    const type = showPassword.checked
        ? "text"
        : "password";

    fields.password.type = type;

    fields.confirmPassword.type = type;
});


// ======================================================
// REQUISITOS DE CONTRASEÑA EN TIEMPO REAL
// ======================================================

function updatePasswordRequirements() {
    const requirements = getPasswordRequirements(
        fields.password.value
    );

    for (const [requirement, valid] of Object.entries(requirements)) {
        const element = document.getElementById(
            `req-${requirement}`
        );

        element.classList.toggle("valid", valid);
    }
}

fields.password.addEventListener("input", () => {
    updatePasswordRequirements();

    // Volver a validar la confirmación si ya fue escrita
    if (fields.confirmPassword.value) {
        validateField("confirmPassword");
    }
});


// ======================================================
// ESTADO DE CARGA
// ======================================================

const originalButtonContent = [...button.childNodes];

function setLoading(loading) {
    isSubmitting = loading;

    button.disabled = loading;

    form.setAttribute("aria-busy", String(loading));

    if (loading) {
        button.textContent = "Creando cuenta...";

        feedback.textContent = "Procesando tu registro.";
    } else {
        button.replaceChildren(...originalButtonContent);

        feedback.textContent = "";
    }

    for (const field of Object.values(fields)) {
        field.readOnly = loading;
    }
}


// ======================================================
// ALERTAS
// ======================================================

async function showAlert(icon, title, text) {
    if (window.Swal) {
        return window.Swal.fire({
            icon,
            title,
            text,
            confirmButtonColor: "#da0081",
        });
    }

    // Respaldo si no carga SweetAlert2
    window.alert(`${title}\n${text}`);
}


// ======================================================
// ENVIAR FORMULARIO
// ======================================================

form.addEventListener("submit", async event => {
    event.preventDefault();

    // Evitar múltiples envíos
    if (isSubmitting) {
        return;
    }

    const validation = validateForm();

    // Detener el registro si existen errores
    if (!validation.isValid) {
        if (validation.errors.birthDate === UNDERAGE_MESSAGE) {
            await showAlert(
                "warning",
                "Debes ser mayor de edad",
                UNDERAGE_MESSAGE
            );
        }

        validation.firstInvalidField.focus();

        return;
    }

    // Obtener los datos válidos
    const userData = getFormData();

    setLoading(true);

    try {
        await register(userData);

    } catch (error) {
        setLoading(false);

        // Mostrar el error en el campo correspondiente
        if (error.field && fields[error.field]) {
            showError(error.field, error.message);
        }

        await showAlert(
            "error",
            "No pudimos crear tu cuenta",
            error.message ||
                "Ocurrió un problema. Inténtalo nuevamente."
        );

        if (error.field && fields[error.field]) {
            fields[error.field].focus();
        }

        return;
    }

    // Registro exitoso
    await showAlert(
        "success",
        "¡Bienvenido a Nequi Deep!",
        "Tu cuenta fue creada correctamente. Ahora inicia sesión."
    );

    window.location.href = "./login.html";
});


// ======================================================
// INICIALIZAR FORMULARIO
// ======================================================

updatePasswordRequirements();

button.disabled = false;