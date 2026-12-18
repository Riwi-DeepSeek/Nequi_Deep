#!/usr/bin/env bash

# ======================================================
# SCRUM-79 / SCRUM-96
# Pruebas de autenticación y usuarios
# ======================================================

set -u

PORT=3999

BASE="http://127.0.0.1:${PORT}"

TMP_DIR="$(mktemp -d)"

PASS=0
FAIL=0


# ======================================================
# COMPROBAR DEPENDENCIAS
# ======================================================

if ! command -v curl >/dev/null 2>&1; then
    echo "Error: curl no está instalado."
    exit 1
fi


# ======================================================
# COMPROBAR DISPONIBILIDAD DEL PUERTO
# ======================================================

if curl -s -o /dev/null "${BASE}/users"; then
    echo "El puerto ${PORT} ya está ocupado."
    exit 2
fi


# ======================================================
# CREAR BASE TEMPORAL
# ======================================================

cp db.json "${TMP_DIR}/db.json"


# ======================================================
# INICIAR SERVIDOR PERSONALIZADO
# ======================================================

PORT="$PORT" DB_FILE="$TMP_DIR/db.json" \
node server/api.cjs >"${TMP_DIR}/server.log" 2>&1 &

SERVER_PID=$!

trap 'kill ${SERVER_PID} 2>/dev/null; rm -rf "${TMP_DIR}"' EXIT


# ======================================================
# ESPERAR AL SERVIDOR
# ======================================================

READY=0

for _ in $(seq 1 30); do

    if curl -s -o /dev/null "${BASE}/users"; then
        READY=1
        break
    fi

    sleep 0.5

done

if [ "${READY}" -ne 1 ]; then
    echo "El servidor no arrancó."
    cat "${TMP_DIR}/server.log"
    exit 2
fi


# ======================================================
# FUNCIONES AUXILIARES
# ======================================================

count() {
    node -e '
        let s = "";

        process.stdin.on("data", d => s += d);

        process.stdin.on("end", () =>
            console.log(JSON.parse(s).length)
        );
    '
}


check() {

    local name="$1"
    local expected="$2"
    local actual="$3"

    if [ "${expected}" = "${actual}" ]; then

        echo "PASS  ${name}"

        PASS=$((PASS + 1))

    else

        echo "FAIL  ${name} (esperado: ${expected}, obtenido: ${actual})"

        FAIL=$((FAIL + 1))

    fi
}


query_count() {
    curl -s -G "${BASE}/users" "$@" | count
}


status() {
    curl -s -o /dev/null -w "%{http_code}" "$@"
}


login_status() {

    status -X POST "$BASE/sessions" \
        -H 'Content-Type: application/json' \
        -d "{\"email\":\"$1\",\"password\":\"$2\"}"
}


# ======================================================
# PRUEBAS DE LECTURA
# ======================================================

echo
echo "== Lectura y autenticación =="

EXPECTED=$(node -p "require('./db.json').users.length")

check "GET /users devuelve los usuarios semilla" \
    "$EXPECTED" \
    "$(curl -s "${BASE}/users" | count)"

check "Login válido" \
    200 \
    "$(login_status laura@correo.com 'Demo1234*')"

check "Clave incorrecta" \
    401 \
    "$(login_status laura@correo.com incorrecta)"

check "Correo inexistente" \
    401 \
    "$(login_status nadie@correo.com incorrecta)"

check "No se filtra por hash" \
    400 \
    "$(status "$BASE/users?passwordHash=x")"

check "Correo existente se detecta" \
    1 \
    "$(query_count --data-urlencode "email=carlos@correo.com")"

check "Correo libre no se detecta" \
    0 \
    "$(query_count --data-urlencode "email=libre@correo.com")"

check "Documento existente se detecta" \
    1 \
    "$(query_count --data-urlencode "document=1000000004")"

check "Documento libre no se detecta" \
    0 \
    "$(query_count --data-urlencode "document=1999999999")"

check "El filtro distingue mayúsculas" \
    0 \
    "$(query_count --data-urlencode "email=LAURA@correo.com")"

check "Correo y documento de usuarios distintos" \
    0 \
    "$(query_count --data-urlencode "email=laura@correo.com" --data-urlencode "document=1000000002")"

check "GET /users/9999 devuelve 404" \
    404 \
    "$(status "${BASE}/users/9999")"


# ======================================================
# PRUEBAS DE REGISTRO
# ======================================================

echo
echo "== Registro =="

NEW_USER='{
    "name":"Ana Pérez",
    "document":"1000000005",
    "birthDate":"2000-01-20",
    "email":"ana+1@correo.com",
    "phone":"3000000005",
    "password":"Demo1234*",
    "role":"client"
}'

check "Crear usuario" \
    201 \
    "$(status -X POST "$BASE/users" -H 'Content-Type: application/json' -d "$NEW_USER")"

NEXT_ID=$(node -p "Math.max(...require('./db.json').users.map(u => u.id)) + 1")

check "Asignar siguiente identificador" \
    1 \
    "$(query_count --data-urlencode "id=$NEXT_ID" --data-urlencode "email=ana+1@correo.com")"

check "Correo con signo + codificado" \
    1 \
    "$(query_count --data-urlencode "email=ana+1@correo.com")"

check "Correo con signo + sin codificar" \
    0 \
    "$(curl -s "$BASE/users?email=ana+1@correo.com" | count)"

check "Nuevo usuario inicia sesión" \
    200 \
    "$(login_status ana+1@correo.com 'Demo1234*')"

check "Correo registrado" \
    1 \
    "$(query_count --data-urlencode "email=ana+1@correo.com")"

check "Documento registrado" \
    1 \
    "$(query_count --data-urlencode "document=1000000005")"


# ======================================================
# PRUEBAS DE DUPLICADOS
# ======================================================

echo
echo "== Exclusividad =="

check "Duplicado rechazado" \
    409 \
    "$(status -X POST "$BASE/users" -H 'Content-Type: application/json' -d "$NEW_USER")"

check "Solo existe una copia" \
    1 \
    "$(query_count --data-urlencode "email=ana+1@correo.com")"


# ======================================================
# OBTENER TOKEN DE SESIÓN
# ======================================================

TOKEN=$(
    curl -s "$BASE/sessions" \
        -H 'Content-Type: application/json' \
        -d '{"email":"laura@correo.com","password":"Demo1234*"}' |
    node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).token"
)


patch_user() {

    status -X PATCH "$BASE/users/$1" \
        -H "Authorization: Bearer $TOKEN" \
        -H 'Content-Type: application/json' \
        -d "$2"
}


# ======================================================
# PRUEBAS DE ACTUALIZACIÓN
# ======================================================

echo
echo "== Actualización de perfil =="

check "Editar teléfono" \
    200 \
    "$(patch_user 1 '{"phone":"3111111111"}')"

check "No editar otro usuario" \
    403 \
    "$(patch_user 9999 '{"phone":"3111111111"}')"


# ======================================================
# PRUEBAS DE CONTRASEÑAS
# ======================================================

echo
echo "== Protección de contraseñas =="

check "Cambiar contraseña" \
    200 \
    "$(patch_user 1 '{"currentPassword":"Demo1234*","password":"Nueva123!"}')"

check "Clave anterior rechazada" \
    401 \
    "$(login_status laura@correo.com 'Demo1234*')"

check "Clave nueva aceptada" \
    200 \
    "$(login_status laura@correo.com 'Nueva123!')"

check "Sin claves en respuestas" \
    0 \
    "$(curl -fsS "$BASE/users" | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).filter(u=>'password' in u || 'passwordHash' in u).length")"

check "Solo hashes en disco" \
    true \
    "$(node -p "require('$TMP_DIR/db.json').users.every(u=>!('password' in u) && !('currentPassword' in u) && require('./server/passwords.cjs').format.test(u.passwordHash))")"


# ======================================================
# RESULTADO FINAL
# ======================================================

echo

echo "Resultado: ${PASS} correctas, ${FAIL} fallidas"

[ "${FAIL}" -eq 0 ]

exit $?