require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const swaggerUi    = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const pool         = require('./db');

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Students Service API',
      version: '1.0.0',
      description: 'Microservicio para gestión de estudiantes',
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
 *     Estudiante:
 *       type: object
 *       properties:
 *         id:        { type: integer }
 *         cedula:    { type: string }
 *         nombre:    { type: string }
 *         correo:    { type: string }
 *         celular:   { type: string }
 *         materia:   { type: string }
 *         creado_en: { type: string, format: date-time }
 *     EstudianteInput:
 *       type: object
 *       required: [cedula, nombre, materia]
 *       properties:
 *         cedula:  { type: string, example: '1004' }
 *         nombre:  { type: string, example: 'Ana Torres' }
 *         correo:  { type: string, example: 'ana@mail.com' }
 *         celular: { type: string, example: '3001234567' }
 *         materia: { type: string, example: 'Biologia' }
 */

/**
 * @swagger
 * /estudiantes:
 *   get:
 *     summary: Lista todos los estudiantes
 *     tags: [Estudiantes]
 *     responses:
 *       200:
 *         description: Lista de estudiantes
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Estudiante'
 */
app.get('/estudiantes', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM estudiantes ORDER BY nombre ASC'
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /estudiantes/{cedula}:
 *   get:
 *     summary: Busca un estudiante por cédula
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: cedula
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Estudiante encontrado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Estudiante'
 *       404:
 *         description: Estudiante no encontrado
 */
app.get('/estudiantes/:cedula', async (req, res) => {
  try {
    const { cedula } = req.params;
    const result = await pool.query(
      'SELECT * FROM estudiantes WHERE cedula = $1',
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
 * /estudiantes/buscar/{nombre}:
 *   get:
 *     summary: Busca estudiantes por nombre (parcial)
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: nombre
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Lista de coincidencias
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Estudiante'
 */
app.get('/estudiantes/buscar/:nombre', async (req, res) => {
  try {
    const { nombre } = req.params;
    const result = await pool.query(
      'SELECT * FROM estudiantes WHERE LOWER(nombre) LIKE LOWER($1)',
      [`%${nombre}%`]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /estudiantes:
 *   post:
 *     summary: Registra un nuevo estudiante
 *     tags: [Estudiantes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EstudianteInput'
 *     responses:
 *       201:
 *         description: Estudiante creado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Estudiante'
 *       409:
 *         description: Cédula ya registrada
 */
app.post('/estudiantes', async (req, res) => {
  try {
    const { cedula, nombre, correo, celular, materia } = req.body;

    if (!cedula || !nombre || !materia) {
      return res.status(400).json({ error: 'cedula, nombre y materia son obligatorios' });
    }

    const result = await pool.query(
      `INSERT INTO estudiantes (cedula, nombre, correo, celular, materia)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [cedula, nombre, correo || null, celular || null, materia]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'La cédula ya está registrada' });
    }
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /estudiantes/{cedula}:
 *   put:
 *     summary: Actualiza datos de un estudiante
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: cedula
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EstudianteInput'
 *     responses:
 *       200:
 *         description: Estudiante actualizado
 *       404:
 *         description: Estudiante no encontrado
 */
app.put('/estudiantes/:cedula', async (req, res) => {
  try {
    const { cedula } = req.params;
    const { nombre, correo, celular, materia } = req.body;

    const result = await pool.query(
      `UPDATE estudiantes
       SET nombre  = COALESCE($1, nombre),
           correo  = COALESCE($2, correo),
           celular = COALESCE($3, celular),
           materia = COALESCE($4, materia)
       WHERE cedula = $5
       RETURNING *`,
      [nombre || null, correo || null, celular || null, materia || null, cedula]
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
 * /estudiantes/{cedula}:
 *   delete:
 *     summary: Elimina un estudiante
 *     tags: [Estudiantes]
 *     parameters:
 *       - in: path
 *         name: cedula
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Estudiante eliminado
 *       404:
 *         description: Estudiante no encontrado
 */
app.delete('/estudiantes/:cedula', async (req, res) => {
  try {
    const { cedula } = req.params;
    const result = await pool.query(
      'DELETE FROM estudiantes WHERE cedula = $1 RETURNING *',
      [cedula]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Estudiante no encontrado' });
    }
    res.json({ mensaje: 'Estudiante eliminado', estudiante: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Health check ──────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'students-service' }));

app.listen(PORT, () => {
  console.log(`students-service corriendo en http://localhost:${PORT}`);
});
