import { getUserById, updateUser } from "../api.js";
import { getSession } from "../services/authService.js";
// SCRUM-90: guard de sesión y validaciones de contraseña fuerte (las mismas del registro)
import { requireAuth } from "../utils/guard.js";
import {
    validatePassword,
    validatePasswordConfirmation,
} from "../utils/validations.js";

// SCRUM-90: sin sesión válida, requireAuth manda al login y el resto no se ejecuta
await requireAuth();


// ELEMENTOS DEL HTML

const loading = document.getElementById("profile-loading");
const errorMessage = document.getElementById("profile-error");
const content = document.getElementById("profile-content");

const profileForm = document.getElementById("profile-form");
const saveButton = document.getElementById("save-profile-button");

const nameInput = document.getElementById("name");
const phoneInput = document.getElementById("phone");


// MOSTRAR INFORMACIÓN DEL USUARIO

function showProfile(user) {

    // Presentación del perfil

    document.getElementById("profile-name").textContent = user.name;

    document.getElementById("profile-email").textContent = user.email;

    document.getElementById("profile-initial").textContent =
        user.name.charAt(0).toUpperCase();


    // Información personal

    nameInput.value = user.name;

    document.getElementById("document").value = user.document;

    document.getElementById("birthDate").value = user.birthDate;

    phoneInput.value = user.phone;

    document.getElementById("email").value = user.email;

    content.hidden = false;

}


// CARGAR EL PERFIL DEL USUARIO

async function loadProfile() {

    const session = getSession();

    // Verificar que exista una sesión

    if (!session || session.id == null) {

        window.location.href = "./login.html";

        return;

    }

    loading.hidden = false;
    errorMessage.hidden = true;
    content.hidden = true;

    try {

        // Consultar información mediante la API

        const user = await getUserById(session.id);

        showProfile(user);


        // Habilitar los campos editables

        nameInput.readOnly = false;
        phoneInput.readOnly = false;


        // Hacer obligatorios los campos

        nameInput.required = true;
        phoneInput.required = true;


        // Habilitar el botón de guardar

        saveButton.disabled = false;

        // SCRUM-90: habilitar también el cambio de contraseña

        document.getElementById("change-password-button").disabled = false;

    } catch (error) {

        console.error(error);

        errorMessage.textContent =
            "No se pudo cargar la información del perfil.";

        errorMessage.hidden = false;

    } finally {

        loading.hidden = true;

    }

}


// GUARDAR CAMBIOS DEL PERFIL

profileForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const session = getSession();

    if (!session || session.id == null) {

        window.location.href = "./login.html";

        return;

    }


    // Capturar únicamente los campos editables

    const changes = {

        name: nameInput.value.trim(),

        phone: phoneInput.value.trim()

    };


    // Validar campos vacíos

    if (!changes.name || !changes.phone) {

        Swal.fire({

            icon: "warning",

            title: "Campos incompletos",

            text: "Completa todos los campos editables."

        });

        return;

    }


    // Deshabilitar el botón durante el proceso

    saveButton.disabled = true;

    try {

        // Confirmar los cambios

        const result = await Swal.fire({

            icon: "question",

            title: "¿Guardar cambios?",

            text: "Se actualizará tu información personal.",

            showCancelButton: true,

            confirmButtonText: "Guardar",

            cancelButtonText: "Cancelar"

        });


        // Comprobar si el usuario confirmó

        if (!result.isConfirmed) {

            return;

        }


        // Actualizar mediante la API existente

        await updateUser(session.id, changes);


        // Consultar nuevamente los datos actualizados

        const updatedUser = await getUserById(session.id);


        // Actualizar la información en pantalla

        showProfile(updatedUser);


        // Mostrar confirmación

        await Swal.fire({

            icon: "success",

            title: "¡Perfil actualizado!",

            text: "Tus datos se guardaron correctamente.",

            confirmButtonText: "Aceptar"

        });

    } catch (error) {

        console.error(error);

        await Swal.fire({

            icon: "error",

            title: "No se pudo confirmar la actualización",

            text: "Recarga el perfil para comprobar los datos.",

            confirmButtonText: "Aceptar"

        });

    } finally {

        saveButton.disabled = false;

    }

});

// FORMULARIO DE CAMBIO DE CONTRASEÑA

const passwordForm = document.getElementById("password-form");

const currentPassword = document.getElementById("currentPassword");

const newPassword = document.getElementById("newPassword");

const confirmPassword = document.getElementById("confirmPassword");

const passwordFeedback = document.getElementById("password-feedback");


// VALIDAR CONFIRMACIÓN DE CONTRASEÑA

function validatePasswords() {

    if (
        confirmPassword.value !== "" &&
        newPassword.value !== confirmPassword.value
    ) {

        passwordFeedback.textContent =
            "Las contraseñas no coinciden.";

        passwordFeedback.hidden = false;

        return false;

    }

    passwordFeedback.hidden = true;

    return true;

}


// VALIDAR MIENTRAS EL USUARIO ESCRIBE

newPassword.addEventListener("input", validatePasswords);

confirmPassword.addEventListener("input", validatePasswords);


// ======================================================
// SCRUM-90: CAMBIAR CONTRASEÑA
// ======================================================

const changePasswordButton = document.getElementById("change-password-button");


// Mostrar un error debajo de los campos y poner el foco donde está el problema

function showPasswordError(message, input) {

    passwordFeedback.textContent = message;

    passwordFeedback.hidden = false;

    input.focus();

}


passwordForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const session = getSession();

    if (!session || session.id == null) {

        window.location.href = "./login.html";

        return;

    }

    const current = currentPassword.value;
    const next = newPassword.value;
    const confirmation = confirmPassword.value;


    // 1. Validaciones locales (no necesitan ir al servidor)

    if (!current) {

        showPasswordError("Ingresa tu contraseña actual.", currentPassword);

        return;

    }

    // Reutilizamos las reglas de contraseña fuerte del registro
    const strengthError = validatePassword(next);

    if (strengthError) {

        showPasswordError(strengthError, newPassword);

        return;

    }

    const confirmationError = validatePasswordConfirmation(next, confirmation);

    if (confirmationError) {

        showPasswordError(confirmationError, confirmPassword);

        return;

    }

    if (next === current) {

        showPasswordError(
            "La nueva contraseña debe ser diferente a la actual.",
            newPassword
        );

        return;

    }

    passwordFeedback.hidden = true;


    // 2. Confirmar la acción con el usuario

    const result = await Swal.fire({

        icon: "question",

        title: "¿Cambiar contraseña?",

        text: "La próxima vez que inicies sesión usarás la nueva contraseña.",

        showCancelButton: true,

        confirmButtonText: "Cambiar",

        cancelButtonText: "Cancelar"

    });

    if (!result.isConfirmed) {

        return;

    }

    changePasswordButton.disabled = true;

    try {

        // 3. Verificar que la contraseña actual sea correcta.
        // Se consulta el usuario por su id (no se pone la contraseña en la URL)
        // y se compara con lo que escribió.

        const user = await getUserById(session.id);

        if (user.password !== current) {

            await Swal.fire({

                icon: "error",

                title: "Contraseña incorrecta",

                text: "La contraseña actual no es correcta.",

                confirmButtonText: "Aceptar"

            });

            currentPassword.focus();

            return;

        }


        // 4. Guardar solo el campo password con la función de api.js

        await updateUser(session.id, { password: next });

        passwordForm.reset();

        await Swal.fire({

            icon: "success",

            title: "¡Contraseña actualizada!",

            text: "Tu contraseña se cambió correctamente.",

            confirmButtonText: "Aceptar"

        });

    } catch (error) {

        console.error(error);

        await Swal.fire({

            icon: "error",

            title: "No se pudo cambiar la contraseña",

            text: error.message || "Inténtalo de nuevo más tarde.",

            confirmButtonText: "Aceptar"

        });

    } finally {

        changePasswordButton.disabled = false;

    }

});


// EJECUTAR AL CARGAR LA PÁGINA

loadProfile();