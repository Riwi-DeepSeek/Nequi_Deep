import { getUserById, updateUser } from "../api.js";
import { getSession } from "../services/authService.js";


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


// EVITAR ENVÍOS SIN CONEXIÓN AL SERVICIO

passwordForm.addEventListener("submit", (event) => {

    event.preventDefault();

});
// EJECUTAR AL CARGAR LA PÁGINA

loadProfile();