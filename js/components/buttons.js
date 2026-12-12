// Componente reutilizable para botones

export function createButton(
    text,
    type = "button",
    variant = "primary",
    disabled = false
) {

    const button = document.createElement("button");

    button.textContent = text;

    button.type = type;

    button.className = `button button-${variant}`;

    button.disabled = disabled;

    return button;
}