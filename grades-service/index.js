require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const swaggerUi    = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const pool         = require('./db');

const app  = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Grades Service API',
      version: '1.0.0',
      description: 'Microservicio para gestión de notas',
    },
    servers: [
      { url: process.env.SERVICE_URL || `http://localhost:${PORT}`, description: 'Servidor activo' },
    ],
  },
  apis: ['./index.js'],
};
const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * @swagger
 * components:
 *   schemas:
 *     Nota:
 *       type: object
 *       properties:
 *         cedula:     { type: string }
 *         nombre:     { type: string }
 *         materia:    { type: string }
 *         nota1:      { type: number }
 *         nota2:      { type: number }
 *         nota3:      { type: number }
 *         nota4:      { type: number }
 *         definitiva: { type: number }
 *     NotaInput:
 *       type: object
 *       required: [cedula, nota1, nota2, nota3, nota4]
 *       properties:
 *         cedula: { type: string, example: '1001' }
 *         nota1:  { type: number, example: 3.5 }
 *         nota2:  { type: number, example: 4.0 }
 *         nota3:  { type: number, example: 3.8 }
 *         nota4:  { type: number, example: 4.2 }
 */

/**
 * @swagger
 * /notas/{cedula}:
 *   get:
 *     summary: Consulta notas de un estudiante por cédula
 *     tags: [Notas]
 *     parameters:
 *       - in: path
 *         name: cedula
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Notas del estudiante
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Nota'
 *       404:
 *         description: Estudiante no encontrado
 */
app.get('/notas/:cedula', async (req, res) => {
  try {
    const { cedula } = req.params;

    const result = await pool.query(
      `SELECT
         e.cedula,
         e.nombre,
         e.materia,
         n.nota1,
         n.nota2,
         n.nota3,
         n.nota4,
         n.definitiva
       FROM estudiantes e
       LEFT JOIN notas n ON n.estudiante_id = e.id
       WHERE e.cedula = $1`,
      [cedula]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Estudiante no encontrado' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /notas:
 *   get:
 *     summary: Lista todas las notas con info del estudiante
 *     tags: [Notas]
 *     responses:
 *       200:
 *         description: Lista de notas
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Nota'
 */
app.get('/notas', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         e.cedula,
         e.nombre,
         e.materia,
         n.nota1,
         n.nota2,
         n.nota3,
         n.nota4,
         n.definitiva
       FROM estudiantes e
       LEFT JOIN notas n ON n.estudiante_id = e.id
       ORDER BY e.nombre ASC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /notas:
 *   post:
 *     summary: Registra o actualiza notas de un estudiante
 *     tags: [Notas]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/NotaInput'
 *     responses:
 *       201:
 *         description: Notas guardadas
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Nota'
 *       404:
 *         description: Estudiante no encontrado
 */
app.post('/notas', async (req, res) => {
  const client = await pool.connect();
  try {
    const { cedula, nota1, nota2, nota3, nota4 } = req.body;

    if (!cedula) {
      return res.status(400).json({ error: 'cedula es obligatoria' });
    }

    await client.query('BEGIN');

    // Busca el estudiante
    const estRes = await client.query(
      'SELECT id, nombre, materia FROM estudiantes WHERE cedula = $1',
      [cedula]
    );
    if (estRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Estudiante no encontrado' });
    }

    const estudianteId = estRes.rows[0].id;
    const n1 = parseFloat(nota1) || 0;
    const n2 = parseFloat(nota2) || 0;
    const n3 = parseFloat(nota3) || 0;
    const n4 = parseFloat(nota4) || 0;

    // Valida rango 0–5
    for (const [key, val] of [['nota1', n1], ['nota2', n2], ['nota3', n3], ['nota4', n4]]) {
      if (val < 0 || val > 5) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `${key} debe estar entre 0 y 5` });
      }
    }

    // Upsert notas
    const notaRes = await client.query(
      `INSERT INTO notas (estudiante_id, nota1, nota2, nota3, nota4)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (estudiante_id)
       DO UPDATE SET
         nota1 = EXCLUDED.nota1,
         nota2 = EXCLUDED.nota2,
         nota3 = EXCLUDED.nota3,
         nota4 = EXCLUDED.nota4
       RETURNING *`,
      [estudianteId, n1, n2, n3, n4]
    );

    await client.query('COMMIT');

    res.status(201).json({
      cedula,
      nombre:     estRes.rows[0].nombre,
      materia:    estRes.rows[0].materia,
      ...notaRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

/**
 * @swagger
 * /notas/{cedula}:
 *   put:
 *     summary: Actualiza notas parcialmente
 *     tags: [Notas]
 *     parameters:
 *       - in: path
 *         name: cedula
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/NotaInput'
 *     responses:
 *       200:
 *         description: Notas actualizadas
 *       404:
 *         description: Estudiante no encontrado
 */
app.put('/notas/:cedula', async (req, res) => {
  const client = await pool.connect();
  try {
    const { cedula } = req.params;
    const { nota1, nota2, nota3, nota4 } = req.body;

    await client.query('BEGIN');

    const estRes = await client.query(
      'SELECT id, nombre, materia FROM estudiantes WHERE cedula = $1',
      [cedula]
    );
    if (estRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Estudiante no encontrado' });
    }

    const estudianteId = estRes.rows[0].id;

    const notaRes = await client.query(
      `UPDATE notas
       SET nota1 = COALESCE($1, nota1),
           nota2 = COALESCE($2, nota2),
           nota3 = COALESCE($3, nota3),
           nota4 = COALESCE($4, nota4)
       WHERE estudiante_id = $5
       RETURNING *`,
      [
        nota1 != null ? parseFloat(nota1) : null,
        nota2 != null ? parseFloat(nota2) : null,
        nota3 != null ? parseFloat(nota3) : null,
        nota4 != null ? parseFloat(nota4) : null,
        estudianteId,
      ]
    );

    await client.query('COMMIT');

    if (notaRes.rows.length === 0) {
      return res.status(404).json({ error: 'Notas no encontradas para este estudiante' });
    }

    res.json({
      cedula,
      nombre:  estRes.rows[0].nombre,
      materia: estRes.rows[0].materia,
      ...notaRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// ── Health check ──────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'grades-service' }));

app.listen(PORT, () => {
  console.log(`grades-service corriendo en http://localhost:${PORT}`);
});
