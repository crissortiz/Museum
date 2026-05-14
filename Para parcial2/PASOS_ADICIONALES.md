# GUÍA COMPLETA — POSIBLES IMPLEMENTACIONES PARA EL PARCIAL

## Índice
1. [CRUD Completo de Usuarios](#1-crud-completo-de-usuarios)
2. [CRUD Completo de Roles](#2-crud-completo-de-roles)
3. [Paginación y Filtros](#3-paginación-y-filtros)
4. [Refresh Token](#4-refresh-token)
5. [Middleware de Logging](#5-middleware-de-logging)
6. [Swagger / OpenAPI](#6-swagger--openapi)
7. [Rate Limiting](#7-rate-limiting)
8. [Filtro Global de Excepciones](#8-filtro-global-de-excepciones)
9. [Subida de Archivos](#9-subida-de-archivos)
10. [WebSockets](#10-websockets)
11. [Dockerizar la Aplicación](#11-dockerizar-la-aplicación)
12. [Tests End-to-End (E2E)](#12-tests-end-to-end-e2e)

---

## 1. CRUD Completo de Usuarios

### Lo que falta: PUT /users/:id y DELETE /users/:id

Actualmente solo existe: GET /users, GET /users/me, y PATCH /users/:id/roles.

#### PUT /users/:id — Actualizar usuario (admin)

```typescript
// src/users/dtos/update-user.dto.ts
import { IsEmail, IsOptional, IsString } from 'class-validator';

export class UpdateUserDto {
  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  phone?: string;
}
```

En `users.controller.ts`:
```typescript
@Put(':id')
@Roles('admin')
async updateUser(@Param('id') id: string, @Body() dto: UpdateUserDto) {
  return this.usersService.updateUser(id, dto);
}
```

En `users.service.ts`:
```typescript
async updateUser(id: string, dto: UpdateUserDto) {
  const user = await this.userRepository.findOne({ where: { id } });
  if (!user) throw new NotFoundException('Usuario no encontrado');

  if (dto.email) {
    const existing = await this.userRepository.findOne({ where: { email: dto.email } });
    if (existing && existing.id !== id) {
      throw new ConflictException('Email ya registrado');
    }
  }

  Object.assign(user, dto);
  const saved = await this.userRepository.save(user);

  const { password, ...result } = saved;
  return result;
}
```

**Códigos de respuesta:**
- `200 OK` → usuario actualizado
- `400 Bad Request` → datos inválidos
- `401 Unauthorized` → token faltante
- `403 Forbidden` → no es admin
- `404 Not Found` → usuario no existe
- `409 Conflict` → email duplicado

#### DELETE /users/:id — Eliminar usuario (admin)

En `users.controller.ts`:
```typescript
@Delete(':id')
@Roles('admin')
async deleteUser(@Param('id') id: string) {
  return this.usersService.deleteUser(id);
}
```

En `users.service.ts`:
```typescript
async deleteUser(id: string) {
  const user = await this.userRepository.findOne({ where: { id } });
  if (!user) throw new NotFoundException('Usuario no encontrado');
  await this.userRepository.remove(user);
  return { message: 'Usuario eliminado con éxito' };
}
```

**Códigos de respuesta:**
- `200 OK` → usuario eliminado
- `401 Unauthorized`
- `403 Forbidden`
- `404 Not Found`

#### PATCH /users/me — Actualizar propio perfil (autenticado, no solo admin)

```typescript
@Patch('me')
async updateProfile(@Req() req: Request, @Body() dto: UpdateUserDto) {
  const user = req.user as { id: string };
  return this.usersService.updateUser(user.id, dto);
}
```

---

## 2. CRUD Completo de Roles

### Lo que falta: PUT /roles/:id y DELETE /roles/:id

Actualmente solo existe: POST /roles y GET /roles.

#### PUT /roles/:id — Actualizar rol (admin)

```typescript
// src/roles/dtos/update-role.dto.ts
import { IsOptional, IsString } from 'class-validator';

export class UpdateRoleDto {
  @IsString()
  @IsOptional()
  role_name?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
```

En `roles.controller.ts`:
```typescript
@Put(':id')
@Roles('admin')
async updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
  return this.rolesService.updateRole(id, dto);
}
```

En `roles.service.ts`:
```typescript
async updateRole(id: string, dto: UpdateRoleDto) {
  const role = await this.rolesRepository.findOne({ where: { id } });
  if (!role) throw new NotFoundException('Rol no encontrado');

  if (dto.role_name) {
    const existing = await this.rolesRepository.findOne({
      where: { role_name: dto.role_name },
    });
    if (existing && existing.id !== id) {
      throw new ConflictException('role_name ya existe');
    }
  }

  Object.assign(role, dto);
  return this.rolesRepository.save(role);
}
```

#### DELETE /roles/:id — Eliminar rol (admin)

En `roles.controller.ts`:
```typescript
@Delete(':id')
@Roles('admin')
async deleteRole(@Param('id') id: string) {
  return this.rolesService.deleteRole(id);
}
```

En `roles.service.ts`:
```typescript
async deleteRole(id: string) {
  const role = await this.rolesRepository.findOne({ where: { id } });
  if (!role) throw new NotFoundException('Rol no encontrado');

  if (role.role_name === 'admin') {
    throw new BadRequestException('No se puede eliminar el rol admin');
  }

  await this.rolesRepository.remove(role);
  return { message: 'Rol eliminado con éxito' };
}
```

---

## 3. Paginación y Filtros

### GET /users?page=1&limit=10&role=doctor

Modificar `users.controller.ts`:
```typescript
@Get()
@Roles('admin')
async findAllUsers(
  @Query('page') page?: number,
  @Query('limit') limit?: number,
  @Query('role') role?: string,
) {
  return this.usersService.findAllUsers({ page, limit, role });
}
```

Modificar `users.service.ts`:
```typescript
interface FindAllUsersOptions {
  page?: number;
  limit?: number;
  role?: string;
}

async findAllUsers(options: FindAllUsersOptions = {}) {
  try {
    const page = options.page || 1;
    const limit = options.limit || 10;
    const skip = (page - 1) * limit;

    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'role')
      .skip(skip)
      .take(limit);

    if (options.role) {
      queryBuilder.andWhere('role.role_name = :role', { role: options.role });
    }

    const [users, total] = await queryBuilder.getManyAndCount();

    return {
      data: users.map((user) => ({
        id: user.id,
        email: user.email,
        name: user.name,
        roles: user.roles.map((r) => r.role_name),
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch {
    throw new InternalServerErrorException('Error al listar usuarios');
  }
}
```

**Ejemplo de respuesta:**
```json
{
  "data": [
    { "id": "...", "email": "...", "name": "...", "roles": ["admin"] }
  ],
  "meta": {
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

### GET /roles?page=1&limit=10 — Mismo patrón para roles

---

## 4. Refresh Token

Si el profesor quiere tokens de larga duración con renovación:

```typescript
// src/auth/dtos/refresh.dto.ts
import { IsString, IsNotEmpty } from 'class-validator';

export class RefreshDto {
  @IsString()
  @IsNotEmpty()
  refresh_token: string;
}
```

Modificar `auth.service.ts`:
```typescript
async login(loginDto: LoginDto) {
  // ... validación igual que antes ...

  const payload = { sub: user.id, email: user.email, roles };

  const access_token = this.jwtService.sign(payload, { expiresIn: '120s' });
  const refresh_token = this.jwtService.sign(payload, { expiresIn: '7d' });

  return { access_token, refresh_token };
}

async refresh(refreshDto: RefreshDto) {
  try {
    const payload = this.jwtService.verify(refreshDto.refresh_token);
    const newPayload = {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles,
    };
    const access_token = this.jwtService.sign(newPayload, { expiresIn: '120s' });
    return { access_token };
  } catch {
    throw new UnauthorizedException('Refresh token inválido o expirado');
  }
}
```

En `auth.controller.ts`:
```typescript
@Post('refresh')
@HttpCode(HttpStatus.OK)
async refresh(@Body() refreshDto: RefreshDto) {
  return this.authService.refresh(refreshDto);
}
```

---

## 5. Middleware de Logging

Para registrar cada request automáticamente:

```typescript
// src/common/middleware/logger.middleware.ts
import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const { method, originalUrl } = req;
    const startTime = Date.now();

    res.on('finish', () => {
      const { statusCode } = res;
      const duration = Date.now() - startTime;
      this.logger.log(`${method} ${originalUrl} ${statusCode} ${duration}ms`);
    });

    next();
  }
}
```

En `app.module.ts`:
```typescript
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';

export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
```

---

## 6. Swagger / OpenAPI

```bash
npm install @nestjs/swagger
```

En `main.ts`:
```typescript
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = new DocumentBuilder()
    .setTitle('Sistema de Usuarios y Roles')
    .setDescription('API del preparcial')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // ... resto igual
}
```

En cada DTO agregar decoradores:
```typescript
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '123456', minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;
}
```

**URL:** `http://localhost:3000/api/docs` — Swagger UI interactiva.

---

## 7. Rate Limiting

```bash
npm install @nestjs/throttler
```

En `app.module.ts`:
```typescript
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 10,
      },
    ]),
    // ... otros módulos
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // ... otros providers
  ],
})
```

Para eximir un endpoint:
```typescript
import { SkipThrottle } from '@nestjs/throttler';

@SkipThrottle()
@Post('login')
async login() { ... }
```

---

## 8. Filtro Global de Excepciones

Para formatear todas las respuestas de error de forma consistente:

```typescript
// src/common/filters/http-exception.filter.ts
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Error interno del servidor';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      message = typeof res === 'string' ? res : (res as any).message || message;
    }

    this.logger.error(`${request.method} ${request.url} ${status} - ${message}`);

    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
```

En `main.ts`:
```typescript
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

app.useGlobalFilters(new AllExceptionsFilter());
```

---

## 9. Subida de Archivos (Avatar)

```bash
npm install @nestjs/platform-express multer
npm install -D @types/multer
```

```typescript
// src/users/users.controller.ts
import { Post, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Post('me/avatar')
@UseInterceptors(
  FileInterceptor('file', {
    storage: diskStorage({
      destination: './uploads/avatars',
      filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
      },
    }),
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.match(/^image\/(jpeg|png|gif)$/)) {
        cb(new BadRequestException('Solo imágenes JPEG, PNG o GIF'), false);
      }
      cb(null, true);
    },
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  }),
)
async uploadAvatar(@Req() req: Request, @UploadedFile() file: Express.Multer.File) {
  const user = req.user as { id: string };
  const avatarUrl = `/uploads/avatars/${file.filename}`;
  return this.usersService.updateAvatar(user.id, avatarUrl);
}
```

En `main.ts` para servir archivos estáticos:
```typescript
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.useStaticAssets(join(__dirname, '..', 'uploads'), { prefix: '/uploads' });
```

---

## 10. WebSockets (Notificaciones en Tiempo Real)

```bash
npm install @nestjs/websockets @nestjs/platform-socket.io socket.io
```

```typescript
// src/events/events.gateway.ts
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: true })
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`Cliente conectado: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Cliente desconectado: ${client.id}`);
  }

  notifyNewUser(userId: string, email: string) {
    this.server.emit('user:created', { userId, email });
  }

  notifyRoleAssigned(userId: string, roles: string[]) {
    this.server.emit('user:roles-assigned', { userId, roles });
  }
}
```

```typescript
// src/events/events.module.ts
import { Module } from '@nestjs/common';
import { EventsGateway } from './events.gateway';

@Module({
  providers: [EventsGateway],
  exports: [EventsGateway],
})
export class EventsModule {}
```

Inyectar `EventsGateway` en `UsersService` o `AuthService` y llamar `this.eventsGateway.notifyNewUser(...)`.

---

## 11. Dockerizar la Aplicación

```dockerfile
# Dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
EXPOSE 3000
CMD ["node", "dist/main"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DB_HOST: db
      DB_PORT: 5432
      DB_USER: postgres
      DB_PASS: postgres
      DB_NAME: parcial2_db
      JWT_SECRET: mM5YNRDM6zAccp...
      JWT_EXPIRES_IN: 120s
    depends_on:
      - db

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: parcial2_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./src/database/migrations/initial_schema.sql:/docker-entrypoint-initdb.d/01-init.sql
      - ./src/database/migrations/seed_data.sql:/docker-entrypoint-initdb.d/02-seed.sql

volumes:
  pgdata:
```

```bash
docker-compose up --build
```

---

## 12. Tests End-to-End (E2E)

```typescript
// test/app.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  it('/auth/register (POST) - debe registrar usuario', () => {
    return request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'e2e@test.com', password: '123456', name: 'E2E Test' })
      .expect(201)
      .expect((res) => {
        expect(res.body).toHaveProperty('userId');
        expect(res.body.message).toBe('Usuario registrado con éxito');
      });
  });

  it('/auth/register (POST) - email duplicado da 409', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'dup@test.com', password: '123456', name: 'Dup' });

    return request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'dup@test.com', password: '123456', name: 'Dup' })
      .expect(409);
  });

  it('/auth/login (POST) - debe retornar token', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'Admin123' })
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('access_token');
      });
  });

  it('/users/me (GET) - sin token da 401', () => {
    return request(app.getHttpServer()).get('/users/me').expect(401);
  });

  it('/users/me (GET) - con token retorna perfil', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'Admin123' });

    const token = loginRes.body.access_token;

    return request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('email');
        expect(res.body).toHaveProperty('roles');
        expect(res.body).not.toHaveProperty('password');
      });
  });

  afterAll(async () => {
    await app.close();
  });
});
```

Ejecutar con:
```bash
npm run test:e2e
```

---

## Tabla Resumen de Posibles Pedidos

| Tema | Dificultad | Probabilidad | Archivos a crear/modificar |
|------|:----------:|:------------:|---------------------------|
| PUT/DELETE usuarios | ⭐⭐ | 🔴 Alta | users.controller.ts, users.service.ts, dtos/ |
| PUT/DELETE roles | ⭐⭐ | 🔴 Alta | roles.controller.ts, roles.service.ts, dtos/ |
| Paginación + filtros | ⭐⭐⭐ | 🔴 Alta | users.controller.ts, users.service.ts |
| Refresh token | ⭐⭐⭐ | 🟡 Media | auth.service.ts, auth.controller.ts, dtos/ |
| Middleware logging | ⭐ | 🟡 Media | logger.middleware.ts, app.module.ts |
| Swagger | ⭐ | 🟡 Media | main.ts, DTOs |
| Rate limiting | ⭐ | 🟡 Media | app.module.ts |
| Filtro excepciones | ⭐⭐ | 🟢 Baja | http-exception.filter.ts, main.ts |
| Subida archivos | ⭐⭐⭐ | 🟢 Baja | users.controller.ts, multer config |
| WebSockets | ⭐⭐⭐⭐ | 🟢 Baja | events.gateway.ts, events.module.ts |
| Docker | ⭐⭐ | 🟢 Baja | Dockerfile, docker-compose.yml |
| Tests E2E | ⭐⭐⭐ | 🟡 Media | test/app.e2e-spec.ts |

---

**Conclusión:** Si estudias los 3 primeros temas (rojos), cubres ~80% de lo que probablemente te pidan. El resto son puntos extra.
