import { createOperation } from "../api.js";

import { getSession } from "./authService.js";


// ======================================================
// PREPARAR OPERACIÓN
// ======================================================

export function prepareOperation(type, accountId, input) {
    // Consultar sesión activa
    const userId = getSession()?.id;

    if (!userId) {
        throw new Error(
            "Inicia sesión para realizar esta operación."
        );
    }


    // Validar tipo de operación
    if (!["deposit", "withdrawal"].includes(type)) {
        throw new Error(
            "Tipo de operación inválido."
        );
    }


    // Convertir el monto a texto para validar su formato
    const raw = String(input ?? "").trim();


    // Permitir pesos enteros con o sin puntos de miles
    const amountPattern =
        /^(?:[0-9]+|[1-9][0-9]{0,2}(?:\.[0-9]{3})+)$/;

    if (!amountPattern.test(raw)) {
        throw new Error(
            "Escribe pesos enteros, por ejemplo 25000 o 25.000."
        );
    }


    // Eliminar separadores de miles y convertir a número
    const amount = Number(
        raw.replaceAll(".", "")
    );


    // Validar monto positivo
    if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new Error(
            "El monto debe ser mayor a cero."
        );
    }


    // Validar identificador de cuenta
    if (!/^[1-9][0-9]*$/.test(String(accountId))) {
        throw new Error(
            "Selecciona una cuenta válida."
        );
    }


    // Construir operación
    const data = {
        userId,
        accountId: Number(accountId),
        type,
        amount,
        operationId: crypto.randomUUID(),
    };


    // Evitar modificar accidentalmente los datos preparados
    return Object.freeze(data);
}


// ======================================================
// EJECUTAR OPERACIÓN
// ======================================================

export function executeOperation(data) {
    const session = getSession();

    if (!data?.userId || session?.id !== data.userId) {
        throw new Error(
            "Tu sesión ha cambiado. Vuelve a iniciar sesión."
        );
    }

    return createOperation(data);
}


// ======================================================
// FORMATEAR MONEDA COLOMBIANA
// ======================================================

export function formatCOP(value) {
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(value);
}