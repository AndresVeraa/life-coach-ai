// Las pruebas corren en la zona horaria de los usuarios (UTC-5, sin horario de verano),
// donde los errores de fecha UTC son visibles (p. ej. después de las 19:00).
module.exports = async () => {
  process.env.TZ = 'America/Bogota';
};
