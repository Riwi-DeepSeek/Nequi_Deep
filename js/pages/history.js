// ======================================================
// SCRUM-87 — HISTORIAL DE MOVIMIENTOS
// ======================================================

import { requireAuth } from "../utils/guard.js";

import {
    getTransactionsPage,
} from "../api.js";


// ======================================================
// PROTEGER LA VISTA
// ======================================================

await requireAuth();


// ======================================================
// ELEMENTOS DEL DOCUMENTO
// ======================================================

// Función auxiliar para obtener elementos por id

const $ = id => document.getElementById(id);


// Formulario de filtros

const form = $("filters");


// Contenedor de paginación

const nav = document.querySelector("nav");


// ======================================================
// FORMATO DE MONEDA COLOMBIANA
// ======================================================

const money = new Intl.NumberFormat("es-CO", {

    style: "currency",

    currency: "COP",

    maximumFractionDigits: 0,
});


// ======================================================
// FORMATO DE FECHA Y HORA
// ======================================================

const date = new Intl.DateTimeFormat("es-CO", {

    dateStyle: "medium",

    timeStyle: "short",

    timeZone: "America/Bogota",
});


// ======================================================
// ESTADO DEL HISTORIAL
// ======================================================

// Filtros aplicados actualmente

let filters = {};


// Página actual

let page = 1;


// Identificador de la consulta más reciente

let version = 0;


// ======================================================
// CONSTRUIR UN MOVIMIENTO
// ======================================================

function movement(tx) {


    // Crear elementos HTML

    const li = document.createElement("li");

    const info = document.createElement("div");

    const detail = document.createElement("small");

    const value = document.createElement("strong");


    // ----------------------------------------------
    // IDENTIFICAR INGRESOS Y EGRESOS
    // ----------------------------------------------

    const income = [
        "deposit",
        "transfer_received",
    ].includes(tx.type);


    // ----------------------------------------------
    // CONCEPTO DEL MOVIMIENTO
    // ----------------------------------------------

    info.textContent =
        tx.description || "Movimiento";


    // ----------------------------------------------
    // FECHA Y CUENTA RELACIONADA
    // ----------------------------------------------

    detail.textContent =
        date.format(new Date(tx.date)) +
        " · Cuenta " +
        (tx.accountNumber || tx.accountId);


    // ----------------------------------------------
    // COLOR DEL MOVIMIENTO
    // ----------------------------------------------

    value.className = income ? "in" : "out";


    // ----------------------------------------------
    // VALOR DEL MOVIMIENTO
    // ----------------------------------------------

    value.textContent =
        (income ? "Ingreso + " : "Egreso − ") +
        money.format(tx.amount);


    // ----------------------------------------------
    // CONSTRUIR ESTRUCTURA FINAL
    // ----------------------------------------------

    info.append(detail);

    li.append(info, value);

    return li;
}


// ======================================================
// CONSULTAR Y MOSTRAR MOVIMIENTOS
// ======================================================

async function load(number) {


    // Identificar la solicitud actual

    const current = ++version;


    // Actualizar número de página

    page = number;


    // ----------------------------------------------
    // MOSTRAR ESTADO DE CARGA
    // ----------------------------------------------

    $("rows").replaceChildren();

    nav.hidden = true;

    $("retry").hidden = true;

    $("status").textContent =
        "Cargando movimientos…";


    // ----------------------------------------------
    // VALIDAR RANGO DE FECHAS
    // ----------------------------------------------

    if (
        filters.from &&
        filters.to &&
        filters.from > filters.to
    ) {

        $("status").textContent =
            "La fecha inicial debe ser anterior o igual a la final.";

        return;
    }


    try {


        // ------------------------------------------
        // CONSULTAR BACKEND — SCRUM-88
        // ------------------------------------------

        const result = await getTransactionsPage({

            ...filters,

            page,

            limit: 10,
        });


        // ------------------------------------------
        // IGNORAR RESPUESTAS DESACTUALIZADAS
        // ------------------------------------------

        if (current !== version) {
            return;
        }


        // ------------------------------------------
        // OBTENER DATOS DE LA RESPUESTA
        // ------------------------------------------

        const {
            transactions,
            total,
            limit,
        } = result;


        // ------------------------------------------
        // CALCULAR TOTAL DE PÁGINAS
        // ------------------------------------------

        const pages = Math.ceil(
            total / limit
        );


        // Ajustar página si cambió la cantidad
        // de movimientos disponibles

        if (pages && page > pages) {
            return load(pages);
        }


        // ------------------------------------------
        // MOSTRAR RESULTADOS O ESTADO VACÍO
        // ------------------------------------------

        $("status").textContent = total

            ? total + (
                total === 1
                    ? " movimiento"
                    : " movimientos"
            )

            : "No hay movimientos para esta consulta.";


        // ------------------------------------------
        // CONSTRUIR LISTADO DE MOVIMIENTOS
        // ------------------------------------------

        $("rows").replaceChildren(
            ...transactions.map(movement)
        );


        // ------------------------------------------
        // ACTUALIZAR INDICADOR DE PÁGINA
        // ------------------------------------------

        $("page").textContent =
            page + " de " + pages;


        // ------------------------------------------
        // CONTROLAR BOTONES DE PAGINACIÓN
        // ------------------------------------------

        $("prev").disabled = page <= 1;

        $("next").disabled = page >= pages;


        // Ocultar paginación cuando exista
        // una sola página o ningún resultado

        nav.hidden = pages <= 1;


    } catch (error) {


        // Ignorar errores de consultas anteriores

        if (current !== version) {
            return;
        }


        // Mostrar mensaje de error

        $("status").textContent =
            error.message ||
            "No se pudo consultar el historial.";


        // Permitir reintentar

        $("retry").hidden = false;
    }
}


// ======================================================
// APLICAR FILTROS
// ======================================================

form.onsubmit = event => {


    // Evitar recargar la página

    event.preventDefault();


    // Obtener valores del formulario

    filters = Object.fromEntries(
        new FormData(form)
    );


    // Regresar a la primera página

    load(1);
};


// ======================================================
// LIMPIAR FILTROS
// ======================================================

form.onreset = () => {

    filters = {};

    load(1);
};


// ======================================================
// PÁGINA ANTERIOR
// ======================================================

$("prev").onclick = () => {
    load(page - 1);
};


// ======================================================
// PÁGINA SIGUIENTE
// ======================================================

$("next").onclick = () => {
    load(page + 1);
};


// ======================================================
// REINTENTAR CONSULTA
// ======================================================

$("retry").onclick = () => {
    load(page);
};


// ======================================================
// CARGA INICIAL DEL HISTORIAL
// ======================================================

load(1);