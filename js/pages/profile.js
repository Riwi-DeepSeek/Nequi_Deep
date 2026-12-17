import { getUserById, getUserByPhone, updateUser } from "../api.js";
import { getSession } from "../services/authService.js";
// SCRUM-90: guard compartido de sesión
import { requireAuth } from "../utils/guard.js";
import {
    normalizeName, validateName, validatePhone,
    validatePassword, validatePasswordConfirmation
} from "../utils/validations.js";

// SCRUM-90: sin sesión válida, requireAuth manda al login y el resto no se ejecuta
await requireAuth();

const field = id => document.getElementById(id);
const session = getSession();
const saveButton = field("save-profile-button");
const passwordButton = field("change-password-button");
const passwordForm = field("password-form");
const currentPassword = field("currentPassword");
const newPassword = field("newPassword");
const confirmPassword = field("confirmPassword");
const feedback = field("password-feedback");

function hasActiveSession() {
    if (session?.id != null && getSession()?.id === session.id) return true;
    window.location.replace("./login.html");
    return false;
}

function showProfile(user) {
    field("profile-name").textContent = user.name;
    field("profile-email").textContent = user.email;
    field("profile-initial").textContent = user.name.charAt(0).toUpperCase();

    for (const key of ["name", "document", "birthDate", "phone", "email"]) {
        field(key).value = user[key] ?? "";
    }
}

async function loadProfile() {
    field("profile-loading").hidden = false;
    if (!hasActiveSession()) return;
    try {
        const user = await getUserById(session.id);
        if (!hasActiveSession()) return;
        showProfile(user);
        for (const key of ["name", "phone"]) {
            field(key).readOnly = false;
            field(key).required = true;
        }
        saveButton.disabled = false;
        passwordButton.disabled = false;
        field("profile-content").hidden = false;
    } catch {
        field("profile-error").textContent = "No se pudo cargar tu perfil. Recarga la página para reintentar.";
        field("profile-error").hidden = false;
    } finally {
        field("profile-loading").hidden = true;
    }
}

field("profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (saveButton.disabled || !hasActiveSession()) return;

    const name = normalizeName(field("name").value);
    const phone = field("phone").value.trim();
    const message = validateName(name) || validatePhone(phone);
    if (message) {
        await Swal.fire("Revisa tus datos", message, "warning");
        return;
    }

    saveButton.disabled = true;
    try {
        const result = await Swal.fire({
            icon: "question",
            title: "¿Guardar cambios?",
            text: "Se actualizará tu información personal.",
            showCancelButton: true,
            confirmButtonText: "Guardar",
            cancelButtonText: "Cancelar"
        });
        if (!result.isConfirmed || !hasActiveSession()) return;

        const owner = await getUserByPhone(phone);
        if (owner && String(owner.id) !== String(session.id)) {
            await Swal.fire("Revisa el celular", "Este número ya está registrado.", "warning");
            return;
        }

        if (!hasActiveSession()) return;
        const updated = await updateUser(session.id, { name, phone });
        if (!hasActiveSession()) return;
        showProfile(updated);
        sessionStorage.setItem("user", JSON.stringify({ ...session, name: updated.name }));
        await Swal.fire("¡Perfil actualizado!", "Tus datos se guardaron correctamente.", "success");
    } catch {
        await Swal.fire("No se pudo confirmar la actualización", "Recarga el perfil para comprobar tus datos.", "error");
    } finally {
        saveButton.disabled = false;
    }
});

function showPasswordError(message) {
    feedback.textContent = message;
    feedback.hidden = !message;
}

passwordForm.addEventListener("input", () => {
    showPasswordError(confirmPassword.value
        ? validatePasswordConfirmation(newPassword.value, confirmPassword.value)
        : "");
});

passwordForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (passwordButton.disabled || !hasActiveSession()) return;

    const current = currentPassword.value;
    const password = newPassword.value;
    const message = !current ? "Ingresa tu contraseña actual."
        : validatePassword(password) || validatePasswordConfirmation(password, confirmPassword.value);
    if (message || current === password) {
        showPasswordError(message || "La nueva contraseña debe ser diferente de la actual.");
        return;
    }

    // SCRUM-90: confirmar con SweetAlert antes de cambiar la contraseña
    const confirmation = await Swal.fire({
        icon: "question",
        title: "¿Cambiar contraseña?",
        text: "La próxima vez que inicies sesión usarás la nueva contraseña.",
        showCancelButton: true,
        confirmButtonText: "Cambiar",
        cancelButtonText: "Cancelar"
    });
    if (!confirmation.isConfirmed || !hasActiveSession()) return;

    passwordButton.disabled = true;
    showPasswordError("");
    try {
        // El prototipo usa JSON Server. La verificación definitiva corresponde al backend.
        const user = await getUserById(session.id);
        if (user.password !== current) {
            showPasswordError("La contraseña actual es incorrecta.");
            currentPassword.focus();
            return;
        }
        if (!hasActiveSession()) return;
        await updateUser(session.id, { password });
        passwordForm.reset();
        await Swal.fire("Contraseña actualizada", "Usa la nueva contraseña en tu próximo inicio de sesión.", "success");
    } catch {
        showPasswordError("No se pudo confirmar el cambio de contraseña. Revisa tu conexión.");
    } finally {
        passwordButton.disabled = false;
    }
});

loadProfile();
