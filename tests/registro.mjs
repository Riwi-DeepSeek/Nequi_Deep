import test from "node:test";
import assert from "node:assert/strict";

import {
    validateName,
    validateDocument,
    validatePhone,
    validateEmail,
    validateBirthDate,
    validatePassword,
    validatePasswordConfirmation,
    normalizeEmail,
    normalizeName,
    getAge,
    UNDERAGE_MESSAGE,
} from "../js/utils/validations.js";

import {
    register,
} from "../js/services/authService.js";


// ======================================================
// NOMBRE
// ======================================================

test("Acepta nombres con tildes y ñ", () => {
    assert.equal(
        validateName("María José Muñoz"),
        ""
    );
});

test("Rechaza nombres con números", () => {
    assert.notEqual(validateName("Danilo123"), "");
});

test("Rechaza nombres vacíos", () => {
    assert.notEqual(validateName("   "), "");
});

test("Normaliza espacios del nombre", () => {
    assert.equal(
        normalizeName("  Ana    María  "),
        "Ana María"
    );
});


// ======================================================
// DOCUMENTO
// ======================================================

test("Acepta documento válido", () => {
    assert.equal(validateDocument("1034567890"), "");
});

test("Rechaza documento corto", () => {
    assert.notEqual(validateDocument("12345"), "");
});

test("Rechaza documento largo", () => {
    assert.notEqual(validateDocument("12345678901"), "");
});

test("Rechaza documento con letras", () => {
    assert.notEqual(validateDocument("123ABC456"), "");
});

test("Rechaza documento compuesto por ceros", () => {
    assert.notEqual(validateDocument("0000000000"), "");
});


// ======================================================
// CELULAR
// ======================================================

test("Acepta celular colombiano", () => {
    assert.equal(validatePhone("3001234567"), "");
});

test("Rechaza celular con letras", () => {
    assert.notEqual(validatePhone("300ABC4567"), "");
});

test("Rechaza celular de nueve dígitos", () => {
    assert.notEqual(validatePhone("300123456"), "");
});

test("Rechaza celular de once dígitos", () => {
    assert.notEqual(validatePhone("30012345678"), "");
});

test("Rechaza celular que no empieza por 3", () => {
    assert.notEqual(validatePhone("6001234567"), "");
});


// ======================================================
// CORREO
// ======================================================

test("Acepta correo válido", () => {
    assert.equal(validateEmail("ana@example.com"), "");
});

test("Rechaza correo sin dominio", () => {
    assert.notEqual(validateEmail("ana@"), "");
});

test("Rechaza correo con espacios internos", () => {
    assert.notEqual(validateEmail("an a@example.com"), "");
});

test("Normaliza correo electrónico", () => {
    assert.equal(
        normalizeEmail("  ANA@EXAMPLE.COM  "),
        "ana@example.com"
    );
});


// ======================================================
// EDAD
// ======================================================

test("Acepta quien cumple 18 años hoy", () => {
    assert.equal(
        getAge("2008-12-15", "2026-12-15"),
        18
    );
});

test("Rechaza quien cumple 18 años mañana", () => {
    assert.equal(
        validateBirthDate("2008-12-16", "2026-12-15"),
        UNDERAGE_MESSAGE
    );
});

test("Rechaza fechas inexistentes", () => {
    assert.notEqual(
        validateBirthDate("2000-02-30"),
        ""
    );
});

test("Rechaza fechas futuras", () => {
    assert.notEqual(
        validateBirthDate("2030-01-01", "2026-12-15"),
        ""
    );
});


// ======================================================
// CONTRASEÑAS
// ======================================================

test("Acepta contraseña válida", () => {
    assert.equal(validatePassword("Banco#2026"), "");
});

test("Rechaza contraseña sin mayúscula", () => {
    assert.notEqual(validatePassword("banco#2026"), "");
});

test("Rechaza contraseña sin minúscula", () => {
    assert.notEqual(validatePassword("BANCO#2026"), "");
});

test("Rechaza contraseña sin número", () => {
    assert.notEqual(validatePassword("BancoSeguro#"), "");
});

test("Rechaza contraseña sin símbolo", () => {
    assert.notEqual(validatePassword("Banco2026"), "");
});

test("Rechaza contraseña corta", () => {
    assert.notEqual(validatePassword("Ab1!"), "");
});

test("Rechaza contraseña común", () => {
    assert.notEqual(validatePassword("Password123!"), "");
});

test("Rechaza contraseñas diferentes", () => {
    assert.notEqual(
        validatePasswordConfirmation("Banco#2026", "Banco#2025"),
        ""
    );
});


// ======================================================
// EXCLUSIVIDAD DE USUARIOS
// ======================================================

const testUser = {
    name: "Ana Muñoz",
    document: "12345678",
    phone: "3101234567",
    email: "ana@example.com",
    password: "Banco#2026",
    birthDate: "1990-01-01",
};

for (const field of ["email", "document", "phone"]) {
    test(`Impide registrar ${field} duplicado`, async () => {
        const originalFetch = globalThis.fetch;

        let postCount = 0;

        globalThis.fetch = async (url, options = {}) => {
            if (options.method === "POST") {
                postCount++;

                return Response.json({ id: 8 });
            }

            const params = new URL(url).searchParams;

            if (params.has(field)) {
                return Response.json([{ id: 1 }]);
            }

            return Response.json([]);
        };

        try {
            await assert.rejects(
                register(testUser),
                error => error.field === field
            );

            assert.equal(postCount, 0);

        } finally {
            globalThis.fetch = originalFetch;
        }
    });
}


// ======================================================
// REGISTRO EXITOSO
// ======================================================

test("Crea un único usuario con rol client", async () => {
    const originalFetch = globalThis.fetch;

    const createdUsers = [];

    globalThis.fetch = async (url, options = {}) => {
        if (options.method === "POST") {
            const data = JSON.parse(options.body);

            createdUsers.push(data);

            return Response.json(
                { ...data, id: 8 },
                { status: 201 }
            );
        }

        return Response.json([]);
    };

    try {
        await register({
            ...testUser,
            role: "admin",
            confirmPassword: "Banco#2026",
        });

        assert.equal(createdUsers.length, 1);

        assert.equal(createdUsers[0].role, "client");

        assert.equal(
            createdUsers[0].confirmPassword,
            undefined
        );

    } finally {
        globalThis.fetch = originalFetch;
    }
});