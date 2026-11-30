import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

const app = express();
app.use(cors());
app.use(express.json());

// Ruta inicial para comprobar que el servidor funciona
app.get('/', (req, res) => {
  res.send('API Refugio de Adopción funcionando');
});

// Listar mascotas o filtrar por ?buscar=texto (en nombre o especie)
app.get('/mascotas', async (req, res) => {
  const buscar = req.query.buscar;
  let consulta = supabase.from('mascotas').select('*');

  if (buscar) {
    consulta = consulta.or(`nombre.ilike.%${buscar}%,especie.ilike.%${buscar}%`);
  }

  const { data, error } = await consulta;

  if (error) {
    return res.status(500).json({ mensaje: error.message });
  }

  res.status(200).json(data);
});

// Obtener una mascota por su id
app.get('/mascotas/:id', async (req, res) => {
  const { id } = req.params;

  const { data, error } = await supabase
    .from('mascotas')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) {
    return res.status(404).json({ mensaje: 'Mascota no encontrada' });
  }

  res.status(200).json(data);
});

// Registrar una mascota nueva
app.post('/mascotas', async (req, res) => {
  const { nombre, especie, edad, tamano, estado_salud } = req.body;

  if (!nombre || !especie || !edad || !tamano || !estado_salud) {
    return res.status(400).json({
      mensaje: 'Faltan datos: nombre, especie, edad, tamano y estado_salud son obligatorios'
    });
  }

  const { data, error } = await supabase
    .from('mascotas')
    .insert([{ nombre, especie, edad, tamano, estado_salud, adoptado: false }])
    .select();

  if (error) {
    return res.status(500).json({ mensaje: error.message });
  }

  res.status(201).json(data[0]);
});

// Solicitar adopción de una mascota y marcarla como adoptada
app.post('/adopciones', async (req, res) => {
  const { mascota_id, nombre_solicitante, correo, fecha, motivo } = req.body;

  if (!mascota_id || !nombre_solicitante || !correo || !fecha) {
    return res.status(400).json({
      mensaje: 'Faltan datos: mascota_id, nombre_solicitante, correo y fecha son obligatorios'
    });
  }

  // Verificar que la mascota exista
  const { data: mascota, error: errorMascota } = await supabase
    .from('mascotas')
    .select('*')
    .eq('id', mascota_id)
    .single();

  if (errorMascota || !mascota) {
    return res.status(404).json({ mensaje: 'La mascota no existe' });
  }

  if (mascota.adoptado) {
    return res.status(400).json({ mensaje: 'La mascota ya fue adoptada' });
  }

  // Guardar la solicitud de adopción
  const { data: solicitud, error: errorSolicitud } = await supabase
    .from('solicitudes_adopcion')
    .insert([{ mascota_id, nombre_solicitante, correo, fecha, motivo }])
    .select();

  if (errorSolicitud) {
    return res.status(500).json({ mensaje: errorSolicitud.message });
  }

  // Actualizar la mascota a adoptado = true
  const { data: mascotaActualizada, error: errorUpdate } = await supabase
    .from('mascotas')
    .update({ adoptado: true })
    .eq('id', mascota_id)
    .select();

  if (errorUpdate) {
    return res.status(500).json({ mensaje: errorUpdate.message });
  }

  res.status(201).json({
    mensaje: 'Solicitud de adopción registrada',
    solicitud: solicitud[0],
    mascota: mascotaActualizada[0]
  });
});

app.listen(3000, () => {
  console.log('Inicia un server con supabase en http://localhost:3000');
});