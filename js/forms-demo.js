// Importar componentes de formularios

import {
    createInput,
    createSelect,
    createTextarea
} from "./components/forms.js";


// Importar botones

import { createButton } from "./components/buttons.js";


// Importar feedback

import { createFeedback } from "./components/feedback.js";


// Buscar contenedores del HTML

const personalFields = document.getElementById("personal-fields");

const accountFields = document.getElementById("account-fields");

const formFeedback = document.getElementById("form-feedback");

const formActions = document.getElementById("form-actions");


// Crear campos personales

personalFields.append(

    createInput(
        "name",
        "Nombre completo",
        "text",
        "Ingresa tu nombre"
    ),

    createInput(
        "document",
        "Documento de identidad",
        "text",
        "Ingresa tu documento"
    ),

    createInput(
        "birthDate",
        "Fecha de nacimiento",
        "date"
    ),

    createInput(
        "email",
        "Correo electrónico",
        "email",
        "Ingresa tu correo"
    ),

    createInput(
        "phone",
        "Número de celular",
        "tel",
        "Ingresa tu celular"
    ),

    createInput(
        "password",
        "Contraseña",
        "password",
        "Ingresa una contraseña ficticia"
    )

);


// Crear campos de cuenta

accountFields.append(

    createSelect(
        "type",
        "Tipo de cuenta",
        [
            { value: "savings", text: "Cuenta de ahorros" },
            { value: "current", text: "Cuenta corriente" }
        ]
    ),

    createTextarea(
        "description",
        "Descripción (opcional)",
        "Escribe una descripción"
    )

);


// Crear estructura de feedback

formFeedback.append(

    createFeedback("success-message", "success"),

    createFeedback("error-message", "error"),

    createFeedback("info-message", "info")

);


// Crear botones

formActions.append(

    createButton("Continuar", "button", "primary"),

    createButton("Restablecer", "reset", "secondary")

);


// Evitar envíos accidentales en la demostración

const demoForm = document.getElementById("demo-form");

demoForm.addEventListener("submit", function (event) {

    event.preventDefault();

});