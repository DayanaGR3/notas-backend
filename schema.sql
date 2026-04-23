-- ============================================================
-- Schema: Sistema de Notas Estudiantiles
-- ============================================================

CREATE TABLE IF NOT EXISTS estudiantes (
  id        SERIAL PRIMARY KEY,
  cedula    VARCHAR(20)  UNIQUE NOT NULL,
  nombre    VARCHAR(100) NOT NULL,
  correo    VARCHAR(100),
  celular   VARCHAR(20),
  materia   VARCHAR(100) NOT NULL,
  creado_en TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notas (
  id             SERIAL PRIMARY KEY,
  estudiante_id  INTEGER UNIQUE REFERENCES estudiantes(id) ON DELETE CASCADE,
  nota1          NUMERIC(5,2) DEFAULT 0,
  nota2          NUMERIC(5,2) DEFAULT 0,
  nota3          NUMERIC(5,2) DEFAULT 0,
  nota4          NUMERIC(5,2) DEFAULT 0,
  definitiva     NUMERIC(5,2) GENERATED ALWAYS AS (
                   ROUND((nota1 + nota2 + nota3 + nota4) / 4.0, 2)
                 ) STORED,
  creado_en      TIMESTAMP DEFAULT NOW()
);

-- Datos de prueba
INSERT INTO estudiantes (cedula, nombre, correo, celular, materia)
VALUES
  ('1001', 'Juan Perez',   'juan@mail.com',  '3001234567', 'Matematicas'),
  ('1002', 'Maria Lopez',  'maria@mail.com', '3109876543', 'Fisica'),
  ('1003', 'Carlos Ruiz',  'carlos@mail.com','3205556677', 'Quimica')
ON CONFLICT (cedula) DO NOTHING;

INSERT INTO notas (estudiante_id, nota1, nota2, nota3, nota4)
VALUES
  (1, 3.5, 4.0, 3.8, 4.2),
  (2, 4.5, 3.9, 4.1, 4.0),
  (3, 3.0, 3.5, 3.2, 3.8)
ON CONFLICT DO NOTHING;
