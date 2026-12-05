# Guía de exposición

## 1. Problema y solución

Los alumnos no sabían si una cancha estaba libre sin ir a preguntar. La web muestra en vivo, sobre
un plano 3D del recinto, qué horas están libres u ocupadas; el encargado registra las reservas.

## 2. Justificación de la base relacional

Usuarios, canchas, alumnos y reservas están relacionados (una cancha tiene muchas reservas, un
alumno también). Además, la base impide por sí sola dos reservas en el mismo horario, algo que no
se puede garantizar solo con código. Ver [ER.md](ER.md).

## 3. Flujo cliente - servidor

1. El navegador pide `/api/...` a Next.js (Vercel).
2. Next agrega el token que guarda en una cookie `httpOnly` y llama a Express (Render).
3. Express revisa sesión, rol y datos, y consulta PostgreSQL (Neon) con Prisma.
4. La respuesta vuelve al navegador. La disponibilidad se refresca cada 30 segundos.

Ver [ARQUITECTURA.md](ARQUITECTURA.md).

## 4. Guion de la demo (unos 7 minutos)

Antes: abrir la API y la web unos minutos antes, porque el plan gratuito de Render se duerme.

1. **Portada y plano:** colores verde, rojo y gris; tocar una cancha y ver sus horarios.
2. **Celular:** abrir la misma web en el teléfono.
3. **Privacidad:** sin sesión no aparecen nombres ni DNI.
4. **Encargado:** ingresar, tocar un horario libre y reservar con préstamo de balón.
5. **Validaciones:** nombre con números y DNI de 7 dígitos.
6. **Sin cruces:** intentar reservar el mismo bloque desde dos pestañas.
7. **Reservas:** marcar el balón devuelto y cancelar; el horario vuelve a quedar libre.
8. **Admin:** gráficos, descargar el CSV, desactivar una cancha y crear un encargado.

Fuera del horario de atención el plano se ve en gris: para mostrar la reserva, elegir otra fecha.

## 5. Desafíos reales del desarrollo

| Desafío | Cómo se resolvió |
|---------|------------------|
| Dos reservas al mismo tiempo podían pasar la consulta previa | Índice único parcial en PostgreSQL y respuesta 409 |
| Al violar el índice, Prisma 7 no indica las columnas | Se identifica por el nombre del índice |
| Aviso de `pg` por consultas en paralelo dentro de la transacción | Las relaciones se leen después de la transacción |
| Docker no arrancaba para tener una base de pruebas | PostgreSQL local instalado con npm |
| Una etiqueta HTML dentro del 3D quedaba vacía | Carteles dibujados en la propia escena |
| La foto de portada quedaba detrás del texto en celular | En pantallas chicas la foto ocupa solo la parte alta |
| El servidor puede estar en otra zona horaria | La fecha y hora se calculan en `America/Lima` |

## 6. Reparto entre integrantes

Completar antes de exponer.

| Integrante | Parte que explica |
|------------|-------------------|
|  | Problema, base de datos y diagrama ER |
|  | API, autenticación y seguridad |
|  | Frontend, plano 3D y diseño responsive |
|  | Demo, despliegue y pruebas |
