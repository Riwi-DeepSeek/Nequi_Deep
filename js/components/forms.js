// Importar el componente de mensajes de error

import { createFieldError } from "./feedback.js";


// Crear campos reutilizables

export function createInput(
    id,
    label,
    type = "text",
    placeholder = "",
    required = true
) {

    // Contenedor del campo

    const container = document.createElement("div");

    container.className = "form-field";


    // Crear label

    const fieldLabel = document.createElement("label");

    fieldLabel.htmlFor = id;

    fieldLabel.textContent = label;


    // Crear input

    const input = document.createElement("input");

    input.id = id;

    input.name = id;

    input.type = type;

    input.placeholder = placeholder;

    input.required = required;


    // Crear mensaje de validación

    const error = createFieldError(id);

    input.setAttribute("aria-describedby", error.id);


    // Agregar los elementos al contenedor

    container.append(fieldLabel, input, error);


    // Retornar el componente completo

    return container;
}
// Crear listas desplegables reutilizables

export function createSelect(id, label, options, required = true) {

    // Crear contenedor

    const container = document.createElement("div");

    container.className = "form-field";


    // Crear label

    const fieldLabel = document.createElement("label");

    fieldLabel.htmlFor = id;

    fieldLabel.textContent = label;


    // Crear select

    const select = document.createElement("select");

    select.id = id;

    select.name = id;

    select.required = required;


    // Crear opción inicial

    const defaultOption = document.createElement("option");

    defaultOption.value = "";

    defaultOption.textContent = "Selecciona una opción";

    defaultOption.selected = true;

    defaultOption.disabled = true;

    select.append(defaultOption);


    // Recorrer las opciones disponibles

    options.forEach(function (item) {

        const option = document.createElement("option");

        option.value = item.value;

        option.textContent = item.text;

        select.append(option);

    });


    // Crear mensaje de validación

    const error = createFieldError(id);

    select.setAttribute("aria-describedby", error.id);


    // Unir componentes

    container.append(fieldLabel, select, error);

    return container;
}
// Crear campos de texto de varias líneas

export function createTextarea(
    id,
    label,
    placeholder = "",
    required = false
) {

    const container = document.createElement("div");

    container.className = "form-field";


    // Crear label

    const fieldLabel = document.createElement("label");

    fieldLabel.htmlFor = id;

    fieldLabel.textContent = label;


    // Crear textarea

    const textarea = document.createElement("textarea");

    textarea.id = id;

    textarea.name = id;

    textarea.placeholder = placeholder;

    textarea.required = required;

    textarea.rows = 4;


    // Crear mensaje de validación

    const error = createFieldError(id);

    textarea.setAttribute("aria-describedby", error.id);


    // Unir elementos

    container.append(fieldLabel, textarea, error);

    return container;
}