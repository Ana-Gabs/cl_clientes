const validarCliente = (req, res, next) => {
  const {
    nomEmpresa, rfcEmpresa, calleEmpresa, extEmpresa, intEmpresa, colEmpresa, cpEmpresa, mpioEmpresa, estadoEmpresa,
    correoEmpresa, nomrespEmpresa, aprespEmpresa, telrespEmpresa, emailrespEmpresa,
    giroEmpresa, numEmplEmpresa, estrucEmpresa, adsestrucEmpresa,
    cuesEmpresa, inicioEmpresa, finEmpresa
  } = req.body;

  // Validar campos obligatorios
  if (
    !nomEmpresa || !rfcEmpresa || !calleEmpresa || !extEmpresa || !colEmpresa || !cpEmpresa || !mpioEmpresa || !estadoEmpresa || !correoEmpresa ||
    !nomrespEmpresa || !aprespEmpresa || !telrespEmpresa || !emailrespEmpresa || 
    !giroEmpresa || !numEmplEmpresa || !estrucEmpresa || !adsestrucEmpresa ||
    !cuesEmpresa || !inicioEmpresa || !finEmpresa
  ) {
    return res.status(400).json({ message: 'Faltan campos obligatorios para registrar al cliente.' });
  }

  // RFC: 12 o 13 caracteres alfanuméricos
  const rfcRegex = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{2,3}$/i;
  if (!rfcRegex.test(rfcEmpresa)) {
    return res.status(400).json({ message: 'El RFC no tiene un formato válido (12-13 caracteres alfanuméricos).' });
  }

  // Código postal: 5 dígitos
  if (!/^\d{5}$/.test(cpEmpresa)) {
    return res.status(400).json({ message: 'El código postal debe tener 5 dígitos.' });
  }

  // Teléfono: 10 dígitos
  if (!/^\d{10}$/.test(telrespEmpresa)) {
    return res.status(400).json({ message: 'El teléfono del responsable debe tener exactamente 10 dígitos.' });
  }

  // Email responsable válido
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(emailrespEmpresa)) {
    return res.status(400).json({ message: 'El correo electrónico del responsable no es válido.' });
  }

  // Email empresa válido
  if (!emailRegex.test(correoEmpresa)) {
    return res.status(400).json({ message: 'El correo electrónico de la empresa no es válido.' });
  }

  // Número de empleados: debe ser mayor que 0
  if (typeof numEmplEmpresa !== 'number' || numEmplEmpresa <= 0) {
    return res.status(400).json({ message: 'El número de empleados debe ser un número mayor que cero.' });
  }

  // Validar fechas: inicio no puede ser después del fin
  if (new Date(inicioEmpresa) > new Date(finEmpresa)) {
    return res.status(400).json({ message: 'La fecha de inicio no puede ser posterior a la fecha de fin.' });
  }

  next();
};

module.exports = validarCliente;
