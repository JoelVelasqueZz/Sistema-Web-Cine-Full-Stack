const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

const getCallbackURL = (provider) => {
  const baseUrl = process.env.BACKEND_URL || 'http://localhost:3100';
  
  return `${baseUrl}/api/auth/${provider}/callback`;
};

// Configurar Google OAuth
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: getCallbackURL('google')
  },
  async (accessToken, refreshToken, profile, done) => {
    try {
      console.log('🔍 Google Profile:', profile);
      
      // Buscar usuario existente por OAuth
      let user = await User.findByOAuth('google', profile.id);
      
      if (user) {
        console.log('✅ Usuario Google existente encontrado:', user.email);
        return done(null, user);
      }
      
      // Buscar usuario existente por email
      const existingUser = await User.findByEmailAll(profile.emails[0].value);
      
      if (existingUser) {
        console.log('✅ Usuario existente encontrado por email:', existingUser.email);
        return done(null, existingUser);
      }
      
      // Crear nuevo usuario
      const newUser = await User.createOAuth({
        nombre: profile.displayName,
        email: profile.emails[0].value,
        avatar: profile.photos[0].value,
        provider: 'google',
        providerId: profile.id
      });
      
      console.log('✅ Nuevo usuario Google creado:', newUser.email);
      return done(null, newUser);
      
    } catch (error) {
      console.error('❌ Error en Google OAuth:', error);
      return done(error, null);
    }
  }
));

// Serializar usuario para la sesión
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserializar usuario desde la sesión
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;