// src/controllers/auth/passwordResetController.js
const User = require('../../models/User');
const PasswordReset = require('../../models/PasswordReset');
const nodemailer = require('nodemailer');

const MENSAJE_GENERICO = 'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.';

const correoConfigurado = () => {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    return Boolean(user && pass && !/tu_app_password/i.test(pass));
};

// Configuración del transporter de email (variables EMAIL_SERVICE, EMAIL_USER, EMAIL_PASSWORD)
const createEmailTransporter = () => {
    return nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
        }
    });
};

const escaparHtml = (texto) => String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Correo con la identidad de Parky Films: colores sólidos y estructura de tablas, que es lo que los clientes de correo soportan bien
const armarCorreoRecuperacion = (nombre, resetUrl) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f2f7;padding:24px 0;font-family:Arial,Helvetica,sans-serif;">
  <tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
      <tr><td style="background:#15132f;padding:24px 32px;color:#ffffff;font-size:22px;font-weight:bold;">Parky Films</td></tr>
      <tr><td style="padding:32px;color:#1c1a3d;">
        <h1 style="margin:0 0 16px;font-size:22px;">Restablece tu contraseña</h1>
        <p style="margin:0 0 12px;line-height:1.6;">Hola ${escaparHtml(nombre || '')}, recibimos una solicitud para cambiar la contraseña de tu cuenta.</p>
        <p style="margin:0 0 24px;line-height:1.6;">El enlace funciona una sola vez y vence en 1 hora.</p>
        <p style="margin:0 0 24px;"><a href="${resetUrl}" style="background:#d9304f;color:#ffffff;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:bold;display:inline-block;">Elegir nueva contraseña</a></p>
        <p style="margin:0 0 8px;font-size:13px;color:#6b6a84;">Si el botón no funciona, copia este enlace en tu navegador:</p>
        <p style="margin:0 0 24px;font-size:13px;word-break:break-all;"><a href="${resetUrl}" style="color:#1c1a3d;">${resetUrl}</a></p>
        <p style="margin:0;font-size:13px;color:#6b6a84;">Si no pediste este cambio, ignora este correo: tu contraseña no se modifica.</p>
      </td></tr>
      <tr><td style="background:#f3f2f7;padding:16px 32px;font-size:12px;color:#6b6a84;">© ${new Date().getFullYear()} Parky Films</td></tr>
    </table>
  </td></tr>
</table>`;

/**
 * Solicitar recuperación de contraseña
 */
const requestPasswordReset = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ success: false, error: 'El email es obligatorio' });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ success: false, error: 'Formato de email inválido' });
        }

        const ipAddress = req.ip || req.connection.remoteAddress;
        const userAgent = req.get('User-Agent');

        let tokenData;
        try {
            tokenData = await PasswordReset.createToken(email.toLowerCase(), ipAddress, userAgent);
        } catch (error) {
            if (error.message === 'Usuario no encontrado') {
                // Misma respuesta que si existiera, para no revelar qué correos están registrados
                return res.json({ success: true, message: MENSAJE_GENERICO });
            }
            throw error;
        }

        const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:4200'}/reset-password/${tokenData.token}`;

        // Sin credenciales de correo no se intenta enviar nada
        if (!correoConfigurado()) {
            console.warn('✉️  Correo no configurado (EMAIL_USER / EMAIL_PASSWORD): el enlace de recuperación se muestra en la pantalla.');
            const respuesta = { success: true, message: MENSAJE_GENERICO };
            if (process.env.NODE_ENV !== 'production') {
                respuesta.dev_reset_url = resetUrl;
            }
            return res.json(respuesta);
        }

        const usuario = await User.findByEmail(email.toLowerCase()).catch(() => null);

        try {
            await createEmailTransporter().sendMail({
                from: `"Parky Films" <${process.env.EMAIL_USER}>`,
                to: email,
                subject: 'Restablece tu contraseña de Parky Films',
                text: `Para elegir una nueva contraseña entra a: ${resetUrl}\nEl enlace vence en 1 hora. Si no lo pediste, ignora este correo.`,
                html: armarCorreoRecuperacion(usuario && usuario.nombre, resetUrl)
            });
        } catch (errorEnvio) {
            console.error('Error enviando el correo de recuperación:', errorEnvio.message);
            return res.status(502).json({
                success: false,
                error: 'No pudimos enviar el correo. Inténtalo de nuevo en unos minutos.'
            });
        }

        res.json({ success: true, message: MENSAJE_GENERICO });

    } catch (error) {
        console.error('Error en solicitud de recuperación:', error);
        res.status(500).json({ success: false, error: 'Error interno del servidor' });
    }
};

/**
 * Validar token de recuperación
 */
const validateResetToken = async (req, res) => {
    try {
        const { token } = req.params;

        if (!token) {
            return res.status(400).json({
                success: false,
                error: 'Token requerido'
            });
        }

        const tokenData = await PasswordReset.validateToken(token);

        if (!tokenData) {
            return res.status(400).json({
                success: false,
                error: 'Token inválido o expirado'
            });
        }

        res.json({
            success: true,
            message: 'Token válido',
            data: {
                email: tokenData.email,
                nombre: tokenData.nombre
            }
        });

    } catch (error) {
        console.error('Error validando token:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
};

/**
 * Restablecer contraseña
 */
const resetPassword = async (req, res) => {
    try {
        const { token, newPassword, confirmPassword } = req.body;

        // Validaciones básicas
        if (!token || !newPassword || !confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'Todos los campos son obligatorios'
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'Las contraseñas no coinciden'
            });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                error: 'La contraseña debe tener al menos 6 caracteres'
            });
        }

        // Validar token
        const tokenData = await PasswordReset.validateToken(token);

        if (!tokenData) {
            return res.status(400).json({
                success: false,
                error: 'Token inválido o expirado'
            });
        }

        // Obtener IP para auditoría
        const ipAddress = req.ip || req.connection.remoteAddress;

        // Actualizar contraseña del usuario
        await User.updatePassword(tokenData.usuario_id, newPassword);

        // Marcar token como usado
        await PasswordReset.markTokenAsUsed(token, ipAddress);

        res.json({
            success: true,
            message: 'Contraseña restablecida exitosamente'
        });

    } catch (error) {
        console.error('Error restableciendo contraseña:', error);
        res.status(500).json({
            success: false,
            error: 'Error interno del servidor'
        });
    }
};

module.exports = {
    requestPasswordReset,
    validateResetToken,
    resetPassword
};