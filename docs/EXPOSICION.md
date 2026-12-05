# Guía de exposición

## 1. Problema y solución

Los alumnos no sabían si una cancha estaba libre sin ir a preguntar, y no quedaba registro de quién
tenía el balón. Ahora el alumno se registra, ve en un plano 3D qué horas están libres y reserva; el
encargado entrega el balón, marca su devolución y revisa el historial.

## 2. Justificación de la base relacional

Usuarios, canchas, alumnos y reservas están relacionados (una cancha tiene muchas reservas, un
alumno también). Además, la base impide por sí sola dos reservas que se crucen, algo que no se puede
garantizar solo con código. Ver [ER.md](ER.md).

## 3. Flujo cliente - servidor

1. El navegador pide `/api/...` a Next.js (Vercel).
2. Next agrega el token que guarda en una cookie `httpOnly` y llama a Express (Render).
3. Express revisa sesión, rol y datos, y consulta PostgreSQL (Neon) con Prisma.
4. La respuesta vuelve al navegador. Las pantallas se refrescan cada 30 segundos.

Ver [ARQUITECTURA.md](ARQUITECTURA.md).

## 4. Guion de la demo (unos 7 minutos)

Antes: abrir la API y la web unos minutos antes (el plan gratuito de Render se duerme), tener creada
la cuenta del encargado y una foto de prueba (no un DNI real). Ese mismo día ejecutar
`npm run db:demo` para tener historial y reservas de hoy (ver el README).

1. **Portada y plano:** tocar una cancha y ver sus horarios.
2. **Registro (en el celular):** 3 pasos; elegir carrera y ciclo, subir la foto y ver el correo.
3. **Reserva del alumno:** cancha, hora verde, duración.
4. **Reglas:** otro alumno de la misma carrera y ciclo intenta el turno de al lado.
5. **Cuenta del alumno:** "Mis datos" (con la foto de su DNI) y "Mi historial".
6. **Encargado, "Buscar DNI":** el alumno llega con su DNI; comparar la foto y marcar el balón
   entregado y devuelto. También se puede hacer desde "Hoy".
7. **Alumno sin cuenta:** el encargado reserva escribiendo su DNI.
8. **Historial:** el de ese alumno y el de cada cancha, con horas usadas y balones sin devolver.
9. **Privacidad:** sin sesión no aparecen nombres ni DNI.
10. **Admin:** lista de reservas de cada cancha por fecha con su estado (completada, en proceso, aún no
    empieza o cancelada), descarga en Excel, gráficos, desactivar una cancha y crear un encargado.

El balón solo se puede entregar desde el día de la reserva: para el paso 6 hace falta una reserva de
hoy, hecha dentro del horario de atención. Fuera de ese horario el plano se ve en gris.

## 5. Desafíos reales del desarrollo

| Desafío | Cómo se resolvió |
|---------|------------------|
| Con medias horas, un índice único ya no evita cruces | Restricción de exclusión sobre rangos de minutos |
| La regla de carrera y ciclo podía saltarse con dos pedidos a la vez | Candado por cancha y día dentro de la transacción |
| Cambiar el modelo sin perder reservas guardadas | La migración convierte los datos antiguos |
| Las fotos de DNI pesan mucho y Render borra su disco | Se achican en el celular y se guardan en la base |
| Comparar nombres con y sin tildes | Se quitan las tildes antes de comparar |
| Aviso de `pg` por consultas en paralelo dentro de la transacción | Las relaciones se leen después |
| Docker no arrancaba para tener una base de pruebas | PostgreSQL local instalado con npm |
| Una etiqueta HTML dentro del 3D quedaba vacía | Carteles dibujados en la propia escena |
| El servidor puede estar en otra zona horaria | La fecha y hora se calculan en `America/Lima` |

## 6. Reparto entre integrantes

Completar antes de exponer.

| Integrante | Parte que explica |
|------------|-------------------|
|  | Problema, base de datos y diagrama ER |
|  | API, autenticación y seguridad |
|  | Frontend, plano 3D y diseño responsive |
|  | Demo, despliegue y pruebas |
