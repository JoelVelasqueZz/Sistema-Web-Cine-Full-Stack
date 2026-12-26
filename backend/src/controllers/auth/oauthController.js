const JWTUtils = require('../../utils/jwt');

// Manejar éxito de OAuth
const handleOAuthSuccess = async (req, res) => {
  try {
    const user = req.user;
    
    if (!user) {
      console.error('❌ No user found in OAuth callback');
      return res.redirect(`${process.env.FRONTEND_URL}/login?error=oauth_failed`);
    }

    console.log('✅ OAuth success for user:', user.email);
    
    // Generar token JWT
    const token = JWTUtils.generateToken(user);
    
    // Construir datos del usuario para el frontend
    const userData = {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      fechaRegistro: user.fecha_registro,
      oauthProvider: user.oauth_provider
    };
    
    // Codificar los datos para pasarlos por URL
    const encodedUserData = encodeURIComponent(JSON.stringify(userData));
    
    // Redirigir al frontend con token y datos de usuario
    const redirectUrl = `${process.env.FRONTEND_URL}/auth/oauth/callback?token=${token}&user=${encodedUserData}&success=true`;
    
    console.log('🔄 Redirecting to:', redirectUrl);
    res.redirect(redirectUrl);
    
  } catch (error) {
    console.error('❌ Error in OAuth success handler:', error);
    res.redirect(`${process.env.FRONTEND_URL}/login?error=oauth_error`);
  }
};

module.exports = {
  handleOAuthSuccess
};