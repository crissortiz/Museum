# 🐘 Cheat Sheet: Comandos de PostgreSQL en la Terminal (`psql`)

Durante el examen, es muy útil saber cómo entrar a tu base de datos desde la terminal para revisar si las tablas se crearon bien, si se guardó la información, o para ejecutar tus scripts `.sql` de manera manual. 

Aquí tienes todos los comandos que podrías necesitar.

---

## 1. Conectarse a PostgreSQL

Desde tu terminal de Linux/Mac/Windows, utiliza el comando `psql`. Necesitas decirle el usuario (`-U`), la base de datos (`-d`), el host (`-h`) y el puerto (`-p`).

```bash
# Conectarse a una base de datos específica (te pedirá la contraseña)
psql -U tu_usuario -d nombre_de_tu_bd -h localhost -p 5432

# Ejemplo con postgres por defecto:
psql -U postgres -d postgres
```

---

## 2. Ejecutar un script `.sql` desde la terminal

Si tienes un archivo con datos o migraciones (como tu `send_data.sql`), puedes correrlo directamente sin entrar a la consola interactiva:

```bash
psql -U tu_usuario -d nombre_de_tu_bd -f src/database/migrations/send_data.sql
```

---

## 3. Comandos útiles dentro de `psql`

Una vez que estás adentro de `psql` (tu terminal cambia y se ve algo como `nombre_bd=#`), estos son los comandos "mágicos" que empiezan con una barra invertida `\`:

| Comando | ¿Qué hace? |
| --- | --- |
| `\l` | Lista **todas** las bases de datos en tu servidor. |
| `\c nombre_bd` | Te **conecta** a otra base de datos (Ej: `\c mi_parcial`). |
| `\dt` | Lista **todas las tablas** que hay en la base de datos actual. |
| `\d nombre_tabla` | Te muestra la **estructura** de una tabla (sus columnas, tipos de datos, llaves foráneas y relaciones). ¡Súper útil para verificar que TypeORM hizo bien su trabajo! |
| `\du` | Lista los usuarios/roles de PostgreSQL. |
| `\q` | **Salir** de `psql` y volver a tu terminal normal. |

---

## 4. Comandos SQL Básicos (Consultas rápidas)

Recuerda que **TODOS** los comandos SQL deben terminar con un punto y coma (`;`). Si presionas Enter y la consola muestra `nombre_bd-#` (con un guion en vez de un igual), significa que está esperando que pongas el `;`.

**Ver todo el contenido de una tabla:**
```sql
SELECT * FROM users;
SELECT * FROM roles;
SELECT * FROM user_roles;
```

**Ver usuarios con roles específicos (haciendo JOIN):**
```sql
SELECT u.email, r.role_name 
FROM users u 
JOIN user_roles ur ON u.id = ur.user_id 
JOIN roles r ON ur.role_id = r.id;
```

**Eliminar absolutamente todos los datos de una tabla (para empezar de cero):**
```sql
TRUNCATE TABLE users CASCADE;
```
*(El `CASCADE` borra también lo que dependa de ellos en la tabla intermedia `user_roles`).*

**Borrar una tabla por completo (útil si la liaste y quieres que TypeORM la vuelva a crear):**
```sql
DROP TABLE users CASCADE;
```

**Actualizar un dato a mano (ej. poner a alguien inactivo):**
```sql
UPDATE users SET is_active = false WHERE email = 'admin@example.com';
```

---

### 💡 Tip Salvador para el Examen:
Si por alguna razón TypeORM se confunde y empieza a dar errores de que las columnas ya existen o las relaciones están rotas, la forma más rápida de limpiar todo en un examen es:
1. Ir a `psql`
2. `DROP SCHEMA public CASCADE;`
3. `CREATE SCHEMA public;`
4. Reiniciar tu servidor NestJS. ¡TypeORM creará todas las tablas desde cero otra vez y todo estará limpio!
