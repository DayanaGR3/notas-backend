# notas-backend — Microservicios

## Estructura

```
notas-backend/
├── schema.sql            # Script SQL para crear las tablas
├── students-service/     # Puerto 3001 — CRUD estudiantes
└── grades-service/       # Puerto 3002 — CRUD notas
```

## Requisitos previos

- Node.js 18+
- PostgreSQL 14+ (local) **o** cuenta en [Supabase](https://supabase.com)

## Setup local

### 1. Crear la base de datos PostgreSQL

```sql
CREATE DATABASE notas_db;
```

Luego ejecutar el schema:

```bash
psql -U postgres -d notas_db -f schema.sql
```

### 2. Configurar variables de entorno

En cada servicio copiar `.env.example` → `.env` y ajustar la cadena de conexión:

```
DATABASE_URL=postgresql://postgres:tu_password@localhost:5432/notas_db
```

### 3. Instalar dependencias y arrancar

```bash
# students-service
cd students-service
npm install
npm run dev

# grades-service (otra terminal)
cd grades-service
npm install
npm run dev
```

## Endpoints

### students-service (http://localhost:3001)

| Método | Ruta                          | Descripción                   |
|--------|-------------------------------|-------------------------------|
| GET    | /estudiantes                  | Lista todos los estudiantes   |
| GET    | /estudiantes/:cedula          | Busca por cédula              |
| GET    | /estudiantes/buscar/:nombre   | Busca por nombre (parcial)    |
| POST   | /estudiantes                  | Registra un estudiante        |
| PUT    | /estudiantes/:cedula          | Actualiza un estudiante       |
| DELETE | /estudiantes/:cedula          | Elimina un estudiante         |
| GET    | /health                       | Health check                  |

### grades-service (http://localhost:3002)

| Método | Ruta             | Descripción                          |
|--------|------------------|--------------------------------------|
| GET    | /notas           | Lista todas las notas                |
| GET    | /notas/:cedula   | Notas de un estudiante por cédula    |
| POST   | /notas           | Registra / actualiza notas           |
| PUT    | /notas/:cedula   | Actualiza notas parcialmente         |
| GET    | /health          | Health check                         |

## Body POST /notas

```json
{
  "cedula": "1001",
  "nota1": 3.5,
  "nota2": 4.0,
  "nota3": 3.8,
  "nota4": 4.2
}
```
