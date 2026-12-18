// Componente para mensajes de validación de campos

export function createFieldError(id) {

    const error = document.createElement("p");

    error.id = `${id}-error`;

    error.className = "field-error";

    error.hidden = true;

    return error;
}


// Componente para mensajes generales del formulario

export function createFeedback(id, type = "info") {

    const feedback = document.createElement("div");

    feedback.id = id;

    feedback.className = `feedback feedback-${type}`;

    if (type === "error") {

        feedback.setAttribute("role", "alert");

    } else {

        feedback.setAttribute("role", "status");

    }

    return feedback;
}