# Guía paso a paso: Implementar una Nueva Entidad (Ejemplo: Productos)

En un examen práctico con NestJS, es muy común que te pidan crear un nuevo módulo completo (un "CRUD") para una entidad sorpresa y conectarlo con la autenticación existente. Aquí tienes la guía definitiva de cómo hacerlo rápido y sin errores.

## Paso 1: Generar los archivos base con el CLI de NestJS
Para ahorrar tiempo y asegurar que todo se importe correctamente, usa los comandos de la terminal (ejecútalos en la raíz de tu proyecto):

```bash
# 1. Crear el módulo
npx nest g module products

# 2. Crear el servicio
npx nest g service products

# 3. Crear el controlador
npx nest g controller products

# 4. Crear la entidad
npx nest g class products/entities/product.entity --no-spec
```

> 💡 **PRO TIP (Comando Mágico):** Si quieres ahorrar aún más tiempo en el examen, NestJS tiene un comando que te genera **TODO** de golpe (Módulo, Servicio, Controlador, DTOs y Entidades) y hasta te escribe los métodos básicos del CRUD:
> ```bash
> npx nest g resource products
> ```
> *Cuando lo ejecutes, te preguntará qué tipo de API usas (elige `REST API`) y si quieres generar los puntos de entrada CRUD (elige `Y`).*

## Paso 2: Crear la Entidad
Crea la carpeta `src/products/entities` y adentro el archivo `product.entity.ts`. Aquí defines cómo se verá la tabla en la base de datos.

```typescript
import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity('products')
export class ProductEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ unique: true })
    name: string;

    @Column('decimal')
    price: number;

    @Column({ default: true })
    is_active: boolean;
}
```

**¡Súper importante!** Ve a `src/app.module.ts` y asegúrate de agregar esta nueva entidad al arreglo de entities del `TypeOrmModule.forRoot` para que TypeORM sepa que existe:
```typescript
entities: [UserEntity, RolesEntity, ProductEntity],
```

## Paso 3: Configurar el Módulo
Abre `src/products/products.module.ts` e importa la entidad usando `TypeOrmModule.forFeature` para poder inyectarla en el servicio:

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { ProductEntity } from './entities/product.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ProductEntity])], // ¡No olvides esto!
  controllers: [ProductsController],
  providers: [ProductsService]
})
export class ProductsModule {}
```

## Paso 4: Crear los DTOs para Validación
Crea la carpeta `src/products/dtos` y el archivo `create-product.dto.ts`. Usaremos class-validator.

```typescript
import { IsNotEmpty, IsNumber, IsString } from 'class-validator';

export class CreateProductDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsNumber()
    @IsNotEmpty()
    price: number;
}
```

## Paso 5: Implementar el Servicio (Lógica de BD)
Abre `src/products/products.service.ts` e inyecta el repositorio para hacer consultas:

```typescript
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductEntity } from './entities/product.entity';
import { CreateProductDto } from './dtos/create-product.dto';

@Injectable()
export class ProductsService {
    constructor(
        @InjectRepository(ProductEntity)
        private productRepository: Repository<ProductEntity>,
    ) {}

    async create(createProductDto: CreateProductDto) {
        const product = this.productRepository.create(createProductDto);
        return this.productRepository.save(product);
    }

    async findAll() {
        return this.productRepository.find();
    }
}
```

## Paso 6: Implementar el Controlador (Rutas y Seguridad)
Aquí es donde conectas todo con internet y **aplicas los Guards** que creamos para proteger las rutas. Abre `src/products/products.controller.ts`:

```typescript
import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dtos/create-product.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

// Protegemos todas las rutas de este controlador para exigir token válido
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('products')
export class ProductsController {
    constructor(private readonly productsService: ProductsService) {}

    // Exigimos que solo los administradores puedan crear productos
    @Post()
    @Roles('admin') 
    async create(@Body() createProductDto: CreateProductDto) {
        return this.productsService.create(createProductDto);
    }

    // Al no tener @Roles(), cualquier usuario logueado con token válido puede listar
    @Get()
    async findAll() {
        return this.productsService.findAll();
    }
}
```

## Paso 7: Pruebas (Checklist para el Examen)

1. **Reiniciar el servidor:** Asegúrate de que no haya errores de compilación y de que TypeORM haya creado exitosamente la tabla `products` en PostgreSQL.
2. **Generar el Token:** Abre Postman o ThunderClient. Haz un POST a `/auth/login` con las credenciales de un usuario que tenga el rol de administrador. Copia el `access_token`.
3. **Probar el error 401 (Unauthorized):**
   * Envía un POST a `/products` **sin** poner el token.
   * *Resultado esperado:* `401 Unauthorized` (El JwtAuthGuard funciona).
4. **Probar el error 403 (Forbidden):**
   * Envía un POST a `/products` con un token de un usuario que NO tenga el rol "admin" (ej. "patient" o "user").
   * *Resultado esperado:* `403 Forbidden` (El RolesGuard funciona).
5. **Probar el caso de éxito:**
   * En tu programa de pruebas, ve a "Authorization", selecciona "Bearer Token", y pega el token de tu "admin".
   * En la pestaña "Body" selecciona JSON y envía: `{ "name": "Laptop", "price": 1000 }`
   * *Resultado esperado:* `201 Created` y el producto se guarda en la base de datos.

---

Con esta plantilla literal puedes implementar rápidamente cualquier entidad que el profesor te pida agregar de sorpresa (Citas, Recetas, Archivos, Notas, etc.) solo cambiando la palabra `Products` por el nombre de lo que te pidan. La lógica de autenticación y autorización no se toca, ¡solo se re-utiliza con los decoradores!
