// El servidor (server/api.cjs) escucha solo en 127.0.0.1 (IPv4).
// Con "localhost" el navegador puede ir primero a ::1 (IPv6) y caer en
// otro programa que use el puerto 3000, como un json-server viejo.
export const API_URL = "http://127.0.0.1:3000";

export const ITEMS_PER_PAGE = 10;
