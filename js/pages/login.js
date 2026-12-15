import { login } from "../services/authService.js";

// Página a la que entra el usuario después de iniciar sesión.
// Cámbiala cuando exista el dashboard (SCRUM-81/82 de Vanessa).
const HOME_PAGE = "./dashboard.html";

const form = document.getElementById("login-form");
const button = form.querySelector("button[type='submit']");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    button.disabled = true;

    try {
        const user = await login(email, password);

        await Swal.fire({
            icon: "success",
            title: `¡Hola, ${user.name}!`,
            text: "Inicio de sesión exitoso.",
            timer: 1500,
            showConfirmButton: false,
        });

        window.location.href = HOME_PAGE;
    } catch (error) {
        Swal.fire({
            icon: "error",
            title: "No pudimos iniciar sesión",
            text: error.message,
        });
    } finally {
        button.disabled = false;
    }
});

// El HTML trae el botón deshabilitado hasta que el JS carga
button.disabled = false;
