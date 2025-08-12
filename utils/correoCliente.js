
const nodemailer = require('nodemailer');

const EMAIL_ADDRESS = process.env.EMAIL_ADDRESS;
const EMAIL_PASSWORD = process.env.EMAIL_PASSWORD;

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_ADDRESS,
    pass: EMAIL_PASSWORD,
  },
  tls: {
    rejectUnauthorized: false, // solo para desarrollo
  }
});

const enviarCorreoRegistroCliente = async (emailDestino, nombreEmpresa, usuario, contraseña, codEmpresa) => {
  const html = `
    <h2>¡Bienvenido a la plataforma Clima Laboral!</h2>
    <p>Hola <strong>${nombreEmpresa}</strong>, tu empresa ha sido registrada exitosamente.</p>
    <p><strong>Código de Cliente:</strong> ${codEmpresa}</p>
    <p><strong>Usuario:</strong> ${emailDestino}</p>
    <p><strong>Contraseña:</strong> ${contraseña}</p>
    <p>Ya puedes iniciar sesión en nuestra plataforma.</p>
  `;

  const mailOptions = {
    from: EMAIL_ADDRESS,
    to: emailDestino,
    subject: 'Registro exitoso en Clima Laboral',
    html,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('Correo de bienvenida enviado a:', emailDestino);
  } catch (error) {
    console.error('Error al enviar correo de bienvenida:', error);
    throw new Error('Error al enviar el correo');
  }
};

module.exports = { enviarCorreoRegistroCliente };
