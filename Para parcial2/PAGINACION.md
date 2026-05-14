# 📖 Guía Rápida: Implementar Paginación

Si en el examen te piden implementar paginación (por ejemplo, al listar usuarios o productos), TypeORM lo hace extremadamente fácil usando `skip` y `take` junto con el método `findAndCount()`.

Aquí tienes la receta exacta para implementarlo en cualquier endpoint.

## 1. Modificar el Controlador (`.controller.ts`)
Usa el decorador `@Query()` para recibir los parámetros de la URL (ej: `/users?page=1&limit=10`). Es buena práctica darles un valor por defecto por si el cliente no los envía.

```typescript
import { Controller, Get, Query } from '@nestjs/common';

@Controller('users')
export class UsersController {
    
    @Get()
    async findAll(
        // Recibimos "page" y "limit" de la URL. Si no vienen, por defecto serán 1 y 10.
        @Query('page') page: number = 1,
        @Query('limit') limit: number = 10,
    ) {
        // Asegúrate de convertirlos a números si llegan como strings
        return this.usersService.findAll(+page, +limit);
    }
}
```

## 2. Modificar el Servicio (`.service.ts`)
En lugar de usar el clásico `find()`, usaremos `findAndCount()`. Este método devuelve dos cosas: un arreglo con los datos y un número con el total de registros en la tabla (útil para que el frontend sepa cuántas páginas existen).

```typescript
import { Injectable } from '@nestjs/common';

@Injectable()
export class UsersService {
    
    async findAll(page: number, limit: number) {
        // Calcular cuántos registros saltarse
        // Ej: Si estoy en la página 2 y el límite es 10, me salto los primeros 10.
        const skip = (page - 1) * limit;

        // findAndCount retorna un arreglo [resultados, cantidadTotal]
        const [users, total] = await this.userRepository.findAndCount({
            relations: ['roles'], // Cualquier relación que necesites
            skip: skip,           // Equivalente al OFFSET en SQL
            take: limit,          // Equivalente al LIMIT en SQL
            order: { created_at: 'DESC' } // Opcional: ordenar del más nuevo al más viejo
        });

        // Formateamos la respuesta para que sea fácil de leer por el Frontend
        return {
            data: users.map(user => ({
                id: user.id,
                email: user.email,
                name: user.name,
                roles: user.roles.map(r => r.role_name)
            })),
            meta: {
                totalRegistros: total,
                paginaActual: page,
                limitePorPagina: limit,
                totalPaginas: Math.ceil(total / limit) // Redondea hacia arriba
            }
        };
    }
}
```

---

### ¿Cómo lo pruebas en Postman?
Simplemente agrega los parámetros a tu URL usando el signo de interrogación `?` y el ampersand `&`.

* **Página 1 (trae los primeros 5 usuarios):**
  `GET http://localhost:3000/users?page=1&limit=5`

* **Página 2 (trae los siguientes 5 usuarios):**
  `GET http://localhost:3000/users?page=2&limit=5`
