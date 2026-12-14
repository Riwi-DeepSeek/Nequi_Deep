const form = document.getElementById("login-form");
const button = form.querySelector("button[type='submit']");

console.log("JavaScript conectado correctamente");

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    button.disabled = true;

    try {

        const { login } = await import("../services/authService.js");

        await login(email, password);

        Swal.fire({
            icon: "success",
            title: "¡Bienvenido a Nequi!",
            text: "Inicio de sesión exitoso."
        });

    } catch (error) {

        console.error(error);

        Swal.fire({
            icon: "error",
            title: "Error",
            text: error.message
        });

    } finally {

        button.disabled = false;

    }

});

button.disabled = false;