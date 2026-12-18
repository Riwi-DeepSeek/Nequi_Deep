// ======================================================
// SCRUM-79 — MIGRACIÓN DE CONTRASEÑAS
// ======================================================

const fs = require("node:fs");

const {
    hashPassword,
    verifyPassword,
    format,
} = require("./passwords.cjs");


// ======================================================
// MIGRAR USUARIOS
// ======================================================

async function migrate() {


    // Determinar archivo de base de datos

    const file = process.env.DB_FILE || "db.json";


    // Leer base de datos

    const data = JSON.parse(
        fs.readFileSync(file, "utf8")
    );


    let count = 0;


    // Recorrer todos los usuarios

    for (const user of data.users) {


        // Evitar aplicar hash dos veces

        if (
            !Object.hasOwn(user, "password") &&
            format.test(user.passwordHash)
        ) {
            continue;
        }


        // Detectar registros inconsistentes

        if (
            typeof user.password !== "string" ||
            !user.password ||
            "passwordHash" in user
        ) {
            throw new Error(
                "Revisa el usuario " + user.id
            );
        }


        // Generar hash

        user.passwordHash = await hashPassword(
            user.password
        );


        // Comprobar que la contraseña original funcione

        const valid = await verifyPassword(
            user.password,
            user.passwordHash
        );

        if (!valid) {
            throw new Error(
                "Error de verificación en usuario " +
                user.id
            );
        }


        // Eliminar contraseña original

        delete user.password;

        count++;
    }


    // Guardar únicamente cuando existan cambios

    if (count) {

        const temp = file + ".migrating";


        // Preparar archivo temporal

        fs.writeFileSync(
            temp,
            JSON.stringify(data, null, 2) + "\n",
            {
                flag: "wx",
                mode: 0o600,
            }
        );


        // Reemplazar base de datos después de verificar
        // todos los usuarios

        fs.renameSync(temp, file);
    }


    console.log(
        "Usuarios migrados:",
        count
    );
}


// ======================================================
// EJECUTAR MIGRACIÓN
// ======================================================

migrate().catch(error => {

    console.error(error.message);

    process.exitCode = 1;
});