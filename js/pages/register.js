import { register } from "../services/authService.js";

const form = document.getElementById("register-form");
const button = form.querySelector("button[type='submit']");

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    const password = document.getElementById("password").value;

    const confirmPassword = document.getElementById("confirmPassword").value;

    // Validar que las contraseñas coincidan
    if (password !== confirmPassword) {

        Swal.fire({
            icon: "warning",
            title: "Revisa tu contraseña",
            text: "Las contraseñas no coinciden."
        });

        return;
    }

    const userData = {

        name: document.getElementById("name").value.trim(),

        document: document.getElementById("document").value.trim(),

        birthDate: document.getElementById("birthDate").value,

        phone: document.getElementById("phone").value.trim(),

        email: document.getElementById("email").value.trim(),

        password: password,

        role: "user",

        createdAt: new Date().toISOString()

    };

    button.disabled = true;

    try {

        await register(userData);

        await Swal.fire({
            icon: "success",
            title: "¡Bienvenido a Nequi!",
            text: "Tu cuenta fue creada correctamente."
        });

        window.location.href = "./login.html";

    } catch (error) {

        Swal.fire({
            icon: "error",
            title: "No pudimos crear tu cuenta",
            text: error.message
        });

    } finally {

        button.disabled = false;

    }

});

button.disabled = false;