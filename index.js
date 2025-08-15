require('dotenv').config({ path: '../gateway/.env' });
const express = require('express');
const cors = require('cors');
const { ObjectId } = require('mongodb');
const { connectToMongo, getDb } = require('./config/db');
const validarCliente = require('./middlewares/validarCliente');
const crypto = require('crypto');
const { enviarCorreoRegistroCliente } = require('./utils/correoCliente');
const bcrypt = require('bcrypt');


const app = express();
app.use(cors());
app.use(express.json());

function generarCodigoCliente(datos) {
  const nombreCorto = datos.nomEmpresa.replace(/\s+/g, '').substring(0, 3).toUpperCase();
  const rfcCorto = datos.rfcEmpresa.slice(-3).toUpperCase();
  const aleatorio = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${nombreCorto}-${rfcCorto}-${aleatorio}`;
}



function generarCredenciales(datos) {
  const nombreLimpio = datos.nomEmpresa.replace(/\s+/g, '').replace(/[^a-zA-Z0-9]/g, '');
  const numerosAleatorios = Math.floor(100 + Math.random() * 900); 
  const usuario = `${nombreLimpio}${numerosAleatorios}`;

  const contraseña = crypto.randomBytes(4).toString('hex');
  return { usuario, contraseña };
}


// Crear cliente
app.post('/clientes/crear', validarCliente, async (req, res) => {
  const db = getDb();
  const datos = req.body;

  try {
    const existeCorreo = await db.collection('clientes').findOne({ emailrespEmpresa: datos.emailrespEmpresa });
    if (existeCorreo) {
      return res.status(409).json({ message: 'Ya existe un cliente con ese correo de responsable.' });
    }

    const codEmpresa = generarCodigoCliente(datos);
    const { usuario, contraseña } = generarCredenciales(datos);

    
      // Hashear la contraseña
    const salt = await bcrypt.genSalt(10);
    const hashContrasena = await bcrypt.hash(contraseña, salt);
    
    const nuevoCliente = {
      ...datos,
      codEmpresa,
      usuarioAcceso: usuario,
      contrasenaAcceso: contraseña,
      cuesEmpresa: datos.cuesEmpresa, // total contratado (ej. 10)
    aplicativosRestantes: datos.cuesEmpresa, // inicializas con ese valor
      contrasenaAcceso: hashContrasena,  // Guardar contraseña hasheada
      rol: 'cliente',                    // Agregar el rol por defecto
      creadoEn: new Date(),
    };

    try {
      await enviarCorreoRegistroCliente(
        datos.emailrespEmpresa,
        datos.nomEmpresa,
        usuario,
        contraseña,
        codEmpresa
      );
    } catch (errorCorreo) {
      console.error('Error al enviar correo:', errorCorreo);
      return res.status(500).json({ message: 'No se pudo enviar el correo al responsable. Registro cancelado.' });
    }

    const resultado = await db.collection('clientes').insertOne(nuevoCliente);
    console.log(resultado);
    res.status(201).json({
      message: 'Cliente registrado exitosamente',
      clienteId: resultado.insertedId,
      codEmpresa,
      usuario,
      contraseña,
    });

  } catch (error) {
    console.error(' Error al registrar cliente:', error);
    res.status(500).json({ message: 'Error interno al registrar cliente.' });
  }
});



// Buscar cliente por nombre o RFC
app.get('/clientes/buscar', async (req, res) => {
  const { nombre, rfc } = req.query;
  if (!nombre && !rfc) return res.status(400).json({ message: 'Se requiere nombre o RFC para buscar' });

  try {
    const db = getDb();
    const query = nombre ? { nomEmpresa: { $regex: nombre, $options: 'i' } } : { rfcEmpresa: rfc };
    const resultados = await db.collection('clientes').find(query).toArray();
    if (resultados.length === 0) return res.status(404).json({ message: 'Cliente no encontrado' });
    res.json(resultados);
  } catch (error) {
    res.status(500).json({ message: 'Error en la búsqueda' });
  }
});


// Obtener cliente por ID (POST)
app.post('/clientes/obtener', async (req, res) => {
  const { id } = req.body;
  
  if (!id) return res.status(400).json({ success: false, message: 'ID no proporcionado' });
  if (!ObjectId.isValid(id)) return res.status(400).json({ success: false, message: 'ID inválido' });

  try {
    const db = getDb();
    const cliente = await db.collection('clientes').findOne({ _id: new ObjectId(id) });
    
    if (!cliente) {
      return res.status(404).json({ success: false, message: 'Cliente no encontrado' });
    }
    
    const { contrasenaAcceso, ...clienteData } = cliente;
    
    res.json({ 
      success: true, 
      data: clienteData 
    });
  } catch (error) {
    console.error('Error al obtener cliente:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener cliente',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});












// Actualizar cliente (PUT)
app.put('/clientes/editar', async (req, res) => {
  const { id, ...campos } = req.body;
  
  console.log('ID recibido:', id);
  
  if (!id) {
    return res.status(400).json({ 
      success: false, 
      message: 'ID no proporcionado' 
    });
  }

  let objectId;
  try {
    objectId = new ObjectId(id); // Convertir a ObjectId
  } catch (error) {
    return res.status(400).json({ 
      success: false, 
      message: 'Formato de ID inválido',
      error: error.message
    });
  }

  // Campos editables (asegúrate que coincidan con tu frontend)
  const camposEditables = [
    'nomEmpresa', 'rfcEmpresa', 'calleEmpresa', 'extEmpresa', 'intEmpresa', 
    'colEmpresa', 'cpEmpresa', 'mpioEmpresa', 'estadoEmpresa', 'correoEmpresa',
    'emailrespEmpresa', 'telrespEmpresa', 'adsestrucEmpresa', 'cuesEmpresa',
    'inicioEmpresa', 'finEmpresa', 'nomrespEmpresa', 'aprespEmpresa'
  ];

  const actualizaciones = {};
  camposEditables.forEach(campo => {
    if (campos[campo] !== undefined) {
      actualizaciones[campo] = campos[campo];
    }
  });

  if (Object.keys(actualizaciones).length === 0) {
    return res.status(400).json({ 
      success: false,
      message: 'No se proporcionaron campos válidos para actualizar' 
    });
  }

  try {
    const db = getDb();
    
    const clienteExistente = await db.collection('clientes').findOne({ _id: objectId });
    if (!clienteExistente) {
      console.log('Cliente no encontrado en verificación previa');
      return res.status(404).json({ 
        success: false,
        message: 'Cliente no encontrado' 
      });
    }
    console.log('Campos recibidos para actualizar:', actualizaciones);

    const result = await db.collection('clientes').updateOne(
      { _id: objectId },
      { $set: actualizaciones }
    );
    
    if (result.modifiedCount === 0) {
      console.log('Ningún documento fue modificado');
      return res.status(404).json({ 
        success: false,
        message: 'No se realizaron cambios o cliente no encontrado' 
      });
    }
    
    const clienteActualizado = await db.collection('clientes').findOne({ _id: objectId });
    
    res.json({ 
      success: true,
      message: 'Cliente actualizado exitosamente',
      data: clienteActualizado 
    });
    
  } catch (error) {
    console.error('Error al actualizar cliente:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error interno al actualizar cliente',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
}); 








// Obtener todos los clientes
app.get('/clientes', async (req, res) => {
  try {
    const db = getDb();
    const clientes = await db.collection('clientes').find().toArray();
    res.json(clientes);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener clientes' });
  }
});


// Eliminar cliente
app.delete('/clientes/eliminar', async (req, res) => {
  const { id } = req.body;
  if (!id || !ObjectId.isValid(id)) return res.status(400).json({ message: 'ID inválido o no proporcionado' });

  try {
    const db = getDb();
    const result = await db.collection('clientes').deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount === 1) {
      res.json({ message: 'Cliente eliminado exitosamente' });
    } else {
      res.status(404).json({ message: 'Cliente no encontrado' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error al eliminar cliente' });
  }
});


// Iniciar servidor
const PORT = process.env.PORT_CLIENTES || 3002;
connectToMongo().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor de clientes corriendo en el puerto ${PORT}`);
  });
});

// GET /clientes/:id/muestra  -> { N, nRecomendada }
app.get('/clientes/:id/muestra', async (req, res) => {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'ID inválido' });

    const db = getDb();
    const cli = await db.collection('clientes').findOne({ _id: new ObjectId(id) });
    if (!cli) return res.status(404).json({ message: 'Cliente no encontrado' });

    const N = Number(cli.numEmplEmpresa || 0);
    const n = N > 0 ? Math.ceil((N * 0.9604) / (0.0025 * (N - 1) + 0.9604)) : 0;

    res.json({ N, nRecomendada: n });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Error calculando muestra.' });
  }
});



