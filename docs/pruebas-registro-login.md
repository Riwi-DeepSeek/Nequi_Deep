# SCRUM-105 — Pruebas de registro e inicio de sesión

## 1. Objetivo

Validar el funcionamiento de los formularios de registro e inicio de sesión, identificar inconsistencias en las validaciones y documentar oportunidades de mejora en la experiencia visual y de usuario.

## 2. Resultados del inicio de sesión

### Pruebas satisfactorias
- El sistema impide enviar el formulario cuando los campos están vacíos.
- El sistema rechaza credenciales incorrectas.
- El sistema permite ingresar cuando las credenciales son correctas.

### Hallazgos
- El campo de contraseña no cuenta con una opción para mostrar u ocultar el contenido ingresado.

## 3. Resultados del registro

### Pruebas satisfactorias
- El sistema impide enviar el formulario con campos vacíos.
- Se valida el formato del correo electrónico.
- Se impide el registro de personas menores de edad.

### Hallazgos
- Se permite registrar un documento de identidad que ya se encuentra registrado.
- El campo de número de celular permite ingresar letras.
- No se valida correctamente la cantidad de dígitos del número de celular.
- El campo de documento permite ingresar cantidades de dígitos no restringidas.
- El campo de documento permite ingresar caracteres diferentes a los esperados.

## 4. Evaluación responsive

Se realizaron pruebas visuales en las interfaces de inicio de sesión y registro.

**Resultado:** ambas interfaces se adaptan a diferentes tamaños de pantalla.

## 5. Mejoras propuestas

1. Incorporar una opción para mostrar u ocultar la contraseña en el inicio de sesión.
2. Validar que el documento de identidad no esté previamente registrado.
3. Restringir el campo de celular a caracteres numéricos.
4. Validar el celular mediante una expresión regular que exija 10 dígitos y comienzo en 3.
5. Restringir el campo de documento al tipo de caracteres esperado.
6. Validar el documento mediante una expresión regular que permita entre 6 y 10 dígitos.

## 6. Estado general

Las funcionalidades principales de registro e inicio de sesión operan correctamente en los casos probados. Sin embargo, se identificaron oportunidades de mejora en las validaciones de los datos personales y en la usabilidad del campo de contraseña.