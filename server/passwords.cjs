// ======================================================
// SCRUM-79 — PROTECCIÓN DE CONTRASEÑAS
// ======================================================

const {
    randomBytes,
    scrypt,
    timingSafeEqual,
} = require("node:crypto");

const { promisify } = require("node:util");


// Convertir scrypt para utilizar async y await

const derive = promisify(scrypt);


// ======================================================
// CONFIGURACIÓN DEL ALGORITMO
// ======================================================

const options = {

    // Costo de procesamiento
    N: 32768,

    // Tamaño de bloque
    r: 8,

    // Parámetro de paralelización
    p: 3,

    // Límite de memoria de 64 MB
    maxmem: 64 * 1024 * 1024,
};


// ======================================================
// FORMATO DEL HASH ALMACENADO
// ======================================================

// scrypt-v1:salt:hash

const format =
    /^scrypt-v1:([0-9a-f]{32}):([0-9a-f]{64})$/;


// ======================================================
// GENERAR HASH DE CONTRASEÑA
// ======================================================

async function hashPassword(password) {

    // Generar 16 bytes aleatorios

    const salt = randomBytes(16);


    // Derivar un hash de 32 bytes

    const hash = await derive(
        password,
        salt,
        32,
        options
    );


    // Guardar versión, salt y hash juntos

    return (
        "scrypt-v1:" +
        salt.toString("hex") +
        ":" +
        hash.toString("hex")
    );
}


// ======================================================
// VERIFICAR CONTRASEÑA
// ======================================================

async function verifyPassword(password, stored) {

    // Validar formato del hash almacenado

    const parts = format.exec(stored);

    if (
        !parts ||
        typeof password !== "string" ||
        !password
    ) {
        return false;
    }


    // Recuperar salt original

    const salt = Buffer.from(
        parts[1],
        "hex"
    );


    // Recuperar hash almacenado

    const expected = Buffer.from(
        parts[2],
        "hex"
    );


    // Calcular hash de la contraseña introducida

    const actual = await derive(
        password,
        salt,
        32,
        options
    );


    // Comparar ambos resultados

    return timingSafeEqual(
        actual,
        expected
    );
}


// ======================================================
// EXPORTAR FUNCIONES
// ======================================================

module.exports = {
    hashPassword,
    verifyPassword,
    format,
};