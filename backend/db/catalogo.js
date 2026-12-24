// Catálogo de demostración: cartelera y estrenos a diciembre de 2026.
// Lo usa db/actualizar-catalogo.js.
//
// - Títulos, directores y fechas de estreno son los reales (títulos de Latinoamérica). La duración de los
//   estrenos más lejanos (desde marzo de 2027) es aproximada: aún no está anunciada.
//   Las fechas futuras son las anunciadas a diciembre de 2026 y los estudios pueden moverlas.
// - Pósters en public/assets/movies (son de sus estudios; uso académico).
// - `trailer` es el id de YouTube de un tráiler en español.
// - `rating` es un valor de ejemplo, no una nota real de la crítica.
// - `peso` reparte las funciones: más peso, más horarios al día.
// - `publico` decide a qué horas se programa: familiar (hasta la tarde), general o noche.

const poster = n => `assets/movies/${n}.jpg`;
const estudio = n => (n ? `assets/studios/${n}.png` : null);

const PELICULAS = [
  { titulo: 'Avengers: Doomsday', poster: 'avengers-doomsday', trailer: 'ygcH16d4v2w', estreno: '2026-12-16', estudio: 'marvel', genero: 'Acción', duracion: '2h 30min', rating: 8.7, director: 'Anthony Russo, Joe Russo', peso: 11, publico: 'general', gran: true,
    sinopsis: 'Los Vengadores, los X-Men y los Cuatro Fantásticos unen fuerzas frente a Doctor Doom, un enemigo que conoce sus debilidades y está dispuesto a sacrificar universos enteros.' },
  { titulo: 'Duna: Parte Tres', poster: 'duna-parte-tres', trailer: 'Bv3Odij90K4', estreno: '2026-12-17', estudio: 'warner', genero: 'Ciencia Ficción', duracion: '2h 30min', rating: 8.8, director: 'Denis Villeneuve', peso: 8, publico: 'general', gran: true,
    sinopsis: 'Paul Atreides gobierna el imperio desde Arrakis, pero la guerra santa que lleva su nombre se le escapa de las manos y las conspiraciones crecen dentro de su propia corte.' },
  { titulo: 'El nacimiento de Cristo', poster: 'el-nacimiento-de-cristo', trailer: '43CX-Hn9U7o', estreno: '2026-12-11', estudio: null, genero: 'Drama', duracion: '1h 55min', rating: 7.4, director: 'Alejandro Monteverde', peso: 3, publico: 'general',
    sinopsis: 'María y José huyen con su hijo recién nacido mientras los soldados de Herodes recorren cada aldea. Una historia conocida, contada como un viaje de supervivencia.' },
  { titulo: 'Noche sin paz 2', poster: 'noche-sin-paz-2', trailer: 'T5tq1DtKU-o', estreno: '2026-12-04', estudio: 'universal', genero: 'Acción', duracion: '1h 50min', rating: 6.9, director: 'Tommy Wirkola', peso: 2.6, publico: 'noche',
    sinopsis: 'Santa vuelve a repartir regalos y golpes. Esta Navidad, la lista de los que se portaron mal es más larga y viene armada.' },
  { titulo: 'La nueva Focker', poster: 'la-nueva-focker', trailer: 'SUDFrAXT4b8', estreno: '2026-11-26', estudio: 'universal', genero: 'Comedia', duracion: '1h 45min', rating: 6.8, director: 'John Hamburg', peso: 3, publico: 'general',
    sinopsis: 'Greg Focker conoce por fin a la novia de su hijo y descubre que ahora le toca a él ser el suegro desconfiado. Jack Byrnes, por supuesto, ya la está investigando.' },
  { titulo: 'Hechizo: Bienvenidos a Hexe', poster: 'hechizo', trailer: 'aew6VXYxYtg', estreno: '2026-11-26', estudio: 'disney', genero: 'Animación', duracion: '1h 49min', rating: 7.6, director: 'Jason Hand, Fawn Veerasunthorn', peso: 4, publico: 'familiar',
    sinopsis: 'Una adolescente descubre que tiene poderes y termina, junto a su mamá, en un mundo mágico oculto donde ser distinta es justamente lo normal.' },
  { titulo: 'Los juegos del hambre: Amanecer en la cosecha', poster: 'los-juegos-del-hambre', trailer: '9v6nJk4JWHE', estreno: '2026-11-19', estudio: 'lionsgate', genero: 'Aventura', duracion: '2h 38min', rating: 8.1, director: 'Francis Lawrence', peso: 4, publico: 'general', gran: true,
    sinopsis: 'Veinticuatro años antes de Katniss, el joven Haymitch Abernathy es enviado a los Quincuagésimos Juegos del Hambre, con el doble de tributos y ninguna intención de seguir el guion del Capitolio.' },
  { titulo: 'Ebenezer', poster: 'ebenezer', trailer: 'PHGZS3szreo', estreno: '2026-11-13', estudio: 'paramount', genero: 'Fantasía', duracion: '1h 56min', rating: 7.2, director: 'Ti West', peso: 2.4, publico: 'general',
    sinopsis: 'Londres, víspera de Navidad. El prestamista más temido de la ciudad recibe tres visitas que no pidió. El cuento de Dickens vuelve a ser lo que siempre fue: una historia de fantasmas.' },
  { titulo: 'El gato con sombrero', poster: 'el-gato-con-sombrero', trailer: 'ubVvBX8v9oc', estreno: '2026-11-05', estudio: 'warner', genero: 'Animación', duracion: '1h 47min', rating: 6.9, director: 'Erica Rivinoja, Alessandro Carloni', peso: 2.4, publico: 'familiar',
    sinopsis: 'El gato más desordenado de los cuentos recibe su misión más difícil: devolverles la alegría a dos hermanos que acaban de mudarse a una ciudad nueva.' },
  { titulo: 'Yo soy Rocky', poster: 'yo-soy-rocky', trailer: 'EATt-VJ24bg', estreno: '2026-11-05', estudio: null, genero: 'Drama', duracion: '2h 08min', rating: 7.9, director: 'Peter Farrelly', peso: 2, publico: 'general',
    sinopsis: 'Nueva York, 1975. Un actor sin trabajo llamado Sylvester Stallone escribe en tres días el guion de su vida y rechaza una fortuna por él, salvo que lo dejen ser el protagonista.' },
  { titulo: 'Street Fighter', poster: 'street-fighter', trailer: 'xbnII58WyxE', estreno: '2026-10-15', estudio: 'paramount', genero: 'Acción', duracion: '2h 00min', rating: 6.7, director: 'Kitao Sakurai', peso: 1.4, publico: 'general', gran: true,
    sinopsis: 'Año 1993. Ryu y Ken, distanciados desde hace tiempo, vuelven a pelear juntos cuando Chun-Li los recluta para el torneo más brutal del mundo.' },
  { titulo: 'Digger', poster: 'digger', trailer: '9K9asB1KKtE', estreno: '2026-10-01', estudio: 'warner', genero: 'Comedia', duracion: '2h 09min', rating: 7.5, director: 'Alejandro G. Iñárritu', peso: 1.2, publico: 'noche',
    sinopsis: 'El hombre más poderoso del mundo emprende una misión desesperada para demostrar que es el salvador de la humanidad, antes de que el desastre que él mismo provocó acabe con todo.' },
  { titulo: 'Resident Evil: Noche Cero', poster: 'resident-evil', trailer: '8iKTeIV2xgE', estreno: '2026-09-17', estudio: 'sony', genero: 'Terror', duracion: '1h 34min', rating: 7.1, director: 'Zach Cregger', peso: 1.3, publico: 'noche',
    sinopsis: 'Un mensajero acepta una última entrega en las afueras de Raccoon City. Le espera una noche entera huyendo a pie, con pocas balas y nadie a quien pedir ayuda.' },
  { titulo: 'Hechizo de amor: La magia continúa', poster: 'hechizo-de-amor-2', trailer: '8RsXAlZJg5c', estreno: '2026-09-10', estudio: 'warner', genero: 'Romance', duracion: '2h 10min', rating: 6.9, director: 'Susanne Bier', peso: 1, publico: 'general',
    sinopsis: 'Las hermanas Owens creían haber dejado atrás la maldición de su familia. Una nueva generación está a punto de comprobar que el amor, para ellas, nunca fue sencillo.' },
  { titulo: 'Spider-Man: Un nuevo día', poster: 'spider-man-un-nuevo-dia', trailer: 'Pw1X-57Ms-8', estreno: '2026-07-30', estudio: 'sony', genero: 'Acción', duracion: '2h 25min', rating: 8.3, director: 'Destin Daniel Cretton', peso: 1.4, publico: 'general', gran: true,
    sinopsis: 'Nadie recuerda a Peter Parker. Solo y dedicado por completo a cuidar Nueva York, empieza a sufrir un cambio en sus poderes justo cuando aparece una amenaza nueva.' },
  { titulo: 'La Odisea', poster: 'la-odisea', trailer: 'rBVsybfX1S0', estreno: '2026-07-16', estudio: 'universal', genero: 'Aventura', duracion: '2h 53min', rating: 8.6, director: 'Christopher Nolan', peso: 1, publico: 'general', gran: true,
    sinopsis: 'Terminada la guerra de Troya, Odiseo solo quiere volver a Ítaca. Le tomará diez años, un cíclope, varias diosas y la mayor parte de su tripulación.' },
  { titulo: 'Moana', poster: 'moana', trailer: 'u3ZqySuR-Z0', estreno: '2026-07-09', estudio: 'disney', genero: 'Aventura', duracion: '1h 55min', rating: 6.8, director: 'Thomas Kail', peso: .8, publico: 'familiar',
    sinopsis: 'Moana cruza el arrecife por primera vez para buscar al semidiós Maui y devolver a su isla lo que perdió. La aventura animada, ahora con actores.' },
  { titulo: 'Minions & Monstruos', poster: 'minions-y-monstruos', trailer: '4Wm2P-4Ilvc', estreno: '2026-07-01', estudio: 'universal', genero: 'Animación', duracion: '1h 30min', rating: 6.9, director: 'Pierre Coffin', peso: 1.1, publico: 'familiar',
    sinopsis: 'Los Minions llegan al viejo Hollywood, se vuelven estrellas, lo pierden todo y sueltan monstruos por el mundo. En ese orden.' },
  { titulo: 'Toy Story 5', poster: 'toy-story-5', trailer: 's_qpMMkvHYE', estreno: '2026-06-18', estudio: 'disney', genero: 'Animación', duracion: '1h 42min', rating: 8.0, director: 'Andrew Stanton', peso: 1.1, publico: 'familiar',
    sinopsis: 'Bonnie recibe una tableta con forma de rana y los juguetes dejan de ser los favoritos. Jessie tendrá que averiguar qué lugar les queda.' },
  { titulo: 'Scary Movie: Terroríficamente incorrecta', poster: 'scary-movie', trailer: 'HMTKiPCKgpw', estreno: '2026-06-04', estudio: 'paramount', genero: 'Comedia', duracion: '1h 36min', rating: 6.1, director: 'Michael Tiddes', peso: .7, publico: 'noche',
    sinopsis: 'Veintiséis años después, el mismo grupo vuelve a estar en la mira de un asesino enmascarado, y ninguna película de terror reciente se salva de la burla.' },
  { titulo: 'El diablo viste a la moda 2', poster: 'el-diablo-viste-a-la-moda-2', trailer: 'aXdjJbVrJeg', estreno: '2026-04-30', estudio: 'disney', genero: 'Comedia', duracion: '1h 59min', rating: 7.3, director: 'David Frankel', peso: .7, publico: 'general',
    sinopsis: 'Las revistas ya no mandan como antes. Miranda Priestly necesita salvar Runway, y la única persona que puede ayudarla fue alguna vez su asistente.' },
  { titulo: 'Michael', poster: 'michael', trailer: 'CU9Gc0gmrzQ', estreno: '2026-04-23', estudio: 'lionsgate', genero: 'Drama', duracion: '2h 07min', rating: 7.5, director: 'Antoine Fuqua', peso: .8, publico: 'general',
    sinopsis: 'De los ensayos con los Jackson 5 a los estadios llenos: el camino de Michael Jackson para convertirse en el artista más famoso del planeta.' },
  { titulo: 'Super Mario Galaxy: La película', poster: 'super-mario-galaxy', trailer: 'iTzCWDQSwvk', estreno: '2026-04-01', estudio: 'universal', genero: 'Animación', duracion: '1h 38min', rating: 7.4, director: 'Aaron Horvath, Michael Jelenic', peso: .9, publico: 'familiar',
    sinopsis: 'Mario, Luigi y la princesa Peach salen al espacio, conocen a Rosalina y descubren que Bowser no es el único de su familia con planes de conquista.' },
  { titulo: 'Proyecto Fin del Mundo', poster: 'proyecto-fin-del-mundo', trailer: 't9oFp9ohLww', estreno: '2026-03-19', estudio: null, genero: 'Ciencia Ficción', duracion: '2h 36min', rating: 8.5, director: 'Phil Lord, Christopher Miller', peso: .8, publico: 'general', gran: true,
    sinopsis: 'Un profesor de ciencias despierta solo en una nave, a años luz de casa y sin recordar por qué. De él depende que el Sol no se apague, y no estará tan solo como cree.' }
].map(p => ({ ...p, poster: poster(p.poster), estudio: estudio(p.estudio), anio: +p.estreno.slice(0, 4) }));

const ESTRENOS = [
  { titulo: 'Jumanji: En el mundo real', poster: 'jumanji-en-el-mundo-real', trailer: 'ynYeK7nVE3U', estreno: '2027-01-01', estudio: 'sony', genero: 'Aventura', duracion: '2h 01min', director: 'Jake Kasdan', actores: ['Dwayne Johnson', 'Kevin Hart', 'Jack Black', 'Karen Gillan'],
    sinopsis: 'Esta vez nadie entra al juego: es el juego el que sale. Animales, villanos y avatares invaden la ciudad, y los jugadores tienen que terminar la partida en el mundo real.' },
  { titulo: 'Angry Birds 3: La película', poster: 'angry-birds-3', trailer: 'SvoQBgpQJV4', estreno: '2027-01-07', estudio: 'paramount', genero: 'Animación', duracion: '1h 38min', director: 'John Rice', actores: ['Jason Sudeikis', 'Josh Gad', 'Rachel Bloom'],
    sinopsis: 'Red formó una familia y descubrió que criar polluelos exige más paciencia que cualquier batalla contra los cerdos.' },
  { titulo: 'Tigre de papel', poster: 'tigre-de-papel', trailer: '2ZWYWd0uKpQ', estreno: '2027-01-07', estudio: null, genero: 'Drama', duracion: '1h 55min', director: 'James Gray', actores: ['Adam Driver', 'Scarlett Johansson', 'Miles Teller'],
    sinopsis: 'Dos hermanos persiguen el sueño americano con un negocio demasiado bueno para ser cierto y terminan enredados con la mafia rusa.' },
  { titulo: 'Beekeeper 2: Sin piedad', poster: 'beekeeper-2', trailer: 'KhIyfpoGenA', estreno: '2027-01-14', estudio: null, genero: 'Acción', duracion: '1h 56min', director: 'Timo Tjahjanto', actores: ['Jason Statham', 'Emmy Raver-Lampman', 'Jeremy Irons'],
    sinopsis: 'Adam Clay creyó que podía volver a sus colmenas. Alguien patea el panal otra vez, y él vuelve a hacer lo único que hace mejor que la miel.' },
  { titulo: 'Hijos de sangre y hueso', poster: 'hijos-de-sangre-y-hueso', trailer: 'qFcIR6cH2Kk', estreno: '2027-01-14', estudio: 'paramount', genero: 'Fantasía', duracion: '2h 26min', director: 'Gina Prince-Bythewood', actores: ['Thuso Mbedu', 'Amandla Stenberg', 'Viola Davis', 'Idris Elba'],
    sinopsis: 'En el reino de Orïsha la magia fue exterminada por orden del rey. Zélie tiene una sola oportunidad para devolvérsela a su pueblo.' },
  { titulo: 'Werwulf', poster: 'werwulf', trailer: 'CnGQAzXCgKM', estreno: '2027-01-21', estudio: 'universal', genero: 'Terror', duracion: '2h 00min', director: 'Robert Eggers', actores: ['Aaron Taylor-Johnson', 'Lily-Rose Depp', 'Willem Dafoe'],
    sinopsis: 'Inglaterra, siglo XIII. Algo recorre los campos cubiertos de niebla y los aldeanos empiezan a entender que la vieja leyenda no era solo un cuento.' },
  { titulo: 'La era de hielo: Mundo de lava', poster: 'la-era-de-hielo-mundo-de-lava', trailer: 'Bxq-Gqi0uyY', estreno: '2027-01-28', estudio: 'disney', genero: 'Animación', duracion: '1h 43min', director: 'John C. Donkin', actores: ['Ray Romano', 'John Leguizamo', 'Queen Latifah'],
    sinopsis: 'Manny, Sid, Diego y Ellie se adentran en una zona del Mundo Perdido donde el hielo se acaba y el suelo quema.' },
  { titulo: 'Nunca olvides que te quiero', poster: 'nunca-olvides-que-te-quiero', trailer: '4lFQCu8Q4S0', estreno: '2027-02-04', estudio: 'warner', genero: 'Romance', duracion: '2h 00min', director: 'M. Night Shyamalan', actores: ['Jake Gyllenhaal', 'Phoebe Dynevor'],
    sinopsis: 'Un arquitecto que intenta superar una pérdida conoce a una mujer que parece saber demasiado de él. Un romance sobrenatural escrito junto a Nicholas Sparks.' },
  { titulo: 'Narnia: El sobrino del mago', poster: 'narnia-el-sobrino-del-mago', trailer: 'kDUZgRWoPFQ', estreno: '2027-02-11', estudio: null, genero: 'Fantasía', duracion: '2h 00min', director: 'Greta Gerwig', actores: ['Emma Mackey', 'Carey Mulligan', 'Daniel Craig'],
    sinopsis: 'Antes del ropero hubo dos niños, unos anillos y un león que cantó un mundo hasta hacerlo existir. Así nació Narnia.' },
  { titulo: 'K-Pop: El sueño comienza', poster: 'k-pop', trailer: '1Q633mPU6XQ', estreno: '2027-02-25', estudio: 'paramount', genero: 'Drama', duracion: '1h 50min', director: 'Benson Lee', actores: ['Ji-young Yoo', 'Eric Nam'],
    sinopsis: 'Una joven coreano-estadounidense llega a Seúl para competir por un lugar en un grupo femenino y descubre lo que cuesta debutar.' },
  { titulo: 'Gatto', poster: 'gatto', trailer: 'OZc8CWWG57A', estreno: '2027-03-04', estudio: 'disney', genero: 'Animación', duracion: '1h 38min', director: 'Enrico Casarosa', actores: ['Reparto por confirmar'],
    sinopsis: 'Nero, un gato negro de Venecia, le debe un favor al jefe felino de la ciudad. Una amistad inesperada le hará replantearse la vida que lleva.' },
  { titulo: 'El caso de Thomas Crown', poster: 'el-caso-de-thomas-crown', trailer: 'LQBdKqnQfGg', estreno: '2027-03-04', estudio: null, genero: 'Acción', duracion: '2h 00min', director: 'Michael B. Jordan', actores: ['Michael B. Jordan', 'Adria Arjona', 'Kenneth Branagh'],
    sinopsis: 'Un millonario aburrido roba por deporte y una investigadora está decidida a probarlo. Lo difícil será que ninguno de los dos se enamore.' },
  { titulo: 'El exorcista: Mártires', poster: 'el-exorcista-martires', trailer: 'kp3c9LlEmgM', estreno: '2027-03-11', estudio: 'blumhouse', genero: 'Terror', duracion: '2h 00min', director: 'Mike Flanagan', actores: ['Scarlett Johansson', 'Chiwetel Ejiofor', 'Jacobi Jupe'],
    sinopsis: 'Una historia completamente nueva dentro del universo de El exorcista, a cargo del director de La maldición de Hill House.' },
  { titulo: 'Sonic 4: La película', poster: 'sonic-4', trailer: 'RxGLiK5sKiQ', estreno: '2027-03-18', estudio: 'paramount', genero: 'Aventura', duracion: '1h 50min', director: 'Jeff Fowler', actores: ['Ben Schwartz', 'Jim Carrey', 'Idris Elba', 'Keanu Reeves'],
    sinopsis: 'Un ejército metálico con su misma cara persigue a Sonic. Por suerte, Amy llega con un martillo y pocas ganas de conversar.' },
  { titulo: 'Godzilla y Kong: Supernova', poster: 'godzilla-y-kong-supernova', trailer: '8fDcBqdvnAs', estreno: '2027-03-25', estudio: 'warner', genero: 'Ciencia Ficción', duracion: '2h 00min', director: 'Grant Sputore', actores: ['Kaitlyn Dever', 'Dan Stevens', 'Jack O\'Connell'],
    sinopsis: 'Algo cae del espacio y hasta los titanes tienen motivos para temerle. Godzilla y Kong deberán decidir si todavía son aliados.' },
  { titulo: 'Star Wars: Starfighter', poster: 'star-wars-starfighter', trailer: 'tMCPLeDlkio', estreno: '2027-05-27', estudio: 'disney', genero: 'Ciencia Ficción', duracion: '2h 05min', director: 'Shawn Levy', actores: ['Ryan Gosling', 'Mia Goth', 'Matt Smith', 'Amy Adams'],
    sinopsis: 'Unos cinco años después de la caída de la Primera Orden, un piloto debe proteger a un joven al que media galaxia parece estar buscando.' },
  { titulo: 'Spider-Man: Más allá del Spider-Verso', poster: 'spider-verso', trailer: 'I2teIvD1wSw', estreno: '2027-06-17', estudio: 'sony', genero: 'Animación', duracion: '2h 20min', director: 'Bob Persichetti, Justin K. Thompson', actores: ['Shameik Moore', 'Hailee Steinfeld', 'Oscar Isaac'],
    sinopsis: 'Miles está atrapado en el universo equivocado y su padre corre peligro en el suyo. Gwen reúne a los pocos que todavía creen que el destino se puede discutir.' },
  { titulo: 'Shrek 5', poster: 'shrek-5', trailer: '0rlPXNOXqnA', estreno: '2027-06-30', estudio: 'universal', genero: 'Animación', duracion: '1h 40min', director: 'Walt Dohrn, Conrad Vernon', actores: ['Mike Myers', 'Eddie Murphy', 'Cameron Diaz', 'Zendaya'],
    sinopsis: 'El pantano ya no es tan tranquilo: Shrek y Fiona tienen hijos adolescentes y Burro, como siempre, tiene mucho que opinar.' }
].map(e => ({ ...e, poster: poster(e.poster), estudio: estudio(e.estudio) }));

// Reseñas de demostración. [película, puntos 1-5, título, texto, respuestas?]
const RESENAS = [
  ['Avengers: Doomsday', 5, 'Se sintió como 2019 otra vez', 'La sala entera gritó cuando apareció el primer X-Men. Downey da miedo de verdad: no hay ni un gesto de Tony ahí.', ['Lo mejor fue el silencio de la sala al final.', 'Yo la voy a repetir en IMAX el fin de semana.']],
  ['Avengers: Doomsday', 4, 'Muchísimos personajes, pero funciona', 'Al principio cuesta seguir tantos frentes. A partir de la mitad no te suelta. Le quito un punto porque algunos salen dos minutos.', ['Totalmente de acuerdo con lo de los personajes.']],
  ['Avengers: Doomsday', 5, 'Véanla en pantalla grande', 'La pelea del tercer acto justifica la entrada IMAX. Quédense hasta el final de los créditos.'],
  ['Avengers: Doomsday', 3, 'Entretenida, no perfecta', 'Me gustó Doom, pero hay que haber visto muchas cosas antes para entenderla. Mi mamá salió perdida.', ['A mi papá le pasó lo mismo, jaja.']],
  ['Duna: Parte Tres', 5, 'Un cierre a la altura', 'Más íntima y más triste que las dos anteriores. El sonido de la sala hace temblar el asiento. Zendaya se lleva la película.', ['El diseño de sonido es de otro planeta.']],
  ['Duna: Parte Tres', 5, 'Villeneuve no falla', 'No es para quien busca acción sin parar. Es una tragedia enorme y preciosa, y cada plano parece un cuadro.'],
  ['Duna: Parte Tres', 4, 'Hermosa pero densa', 'Vuelvan a ver la segunda antes de ir. La mitad es política, y a mí justo eso me encantó.'],
  ['Los juegos del hambre: Amanecer en la cosecha', 5, 'Mejor que el libro en un par de escenas', 'Joseph Zada es Haymitch, sin discusión. Lloré con lo que ya sabía que iba a pasar.', ['Yo también leí el libro y salí igual.']],
  ['Los juegos del hambre: Amanecer en la cosecha', 4, 'Dura, como tenía que ser', 'La arena es la más bonita y la más cruel de la saga. Se siente un poco larga en la primera hora.'],
  ['La nueva Focker', 4, 'Risas aseguradas en familia', 'Fuimos tres generaciones y nos reímos todos. De Niro contra Ariana Grande es lo que no sabía que necesitaba.'],
  ['La nueva Focker', 3, 'Más de lo mismo, y está bien', 'Repite varios chistes de las anteriores, pero el del polígrafo me sigue haciendo reír.'],
  ['Hechizo: Bienvenidos a Hexe', 5, 'Mi hija salió queriendo ser bruja', 'La relación entre mamá e hija está muy bien contada. Los fondos son una locura de color.', ['La mía ya pidió el disfraz.']],
  ['Hechizo: Bienvenidos a Hexe', 4, 'Muy linda', 'Tiene un par de canciones pegajosas y el villano sorprende. Ideal para ir con niños desde los seis años.'],
  ['El nacimiento de Cristo', 4, 'Distinta a lo que esperaba', 'Se ve como un thriller de época. Deva Cassel está muy bien y la fotografía es preciosa.'],
  ['Noche sin paz 2', 4, 'La tradición navideña que merecemos', 'Más sangre, más chistes y un David Harbour que se nota feliz. No la lleven con niños.', ['Avisar lo de los niños es importante, vi a varios en la sala.']],
  ['Noche sin paz 2', 3, 'Divertida y ya', 'La primera sorprendía más. Igual, la pelea en la fábrica de juguetes vale la pena.'],
  ['Ebenezer', 4, 'Dickens con miedo de verdad', 'El segundo fantasma me dio pesadillas. Johnny Depp está contenido, y se agradece.'],
  ['Ebenezer', 3, 'Muy oscura, literalmente', 'Buena ambientación, aunque algunas escenas casi no se ven. El final me emocionó.'],
  ['El gato con sombrero', 4, 'Un caos bien hecho', 'Los más pequeños no pararon de reír. Es corta, colorida y no trata a los niños como tontos.'],
  ['Yo soy Rocky', 5, 'Salí con ganas de subir gradas', 'No hace falta que te guste el boxeo. Es la historia de alguien que se la jugó por una idea.', ['Anthony Ippolito es idéntico, impresiona.']],
  ['Street Fighter', 4, 'Tonta en el mejor sentido', 'Los golpes suenan como en el juego y no se toma en serio. Blanka se roba la película.'],
  ['Digger', 4, 'Tom Cruise como nunca lo vieron', 'Incómoda, ruidosa y muy graciosa. No sé si entendí el final, pero sigo pensando en él.'],
  ['Resident Evil: Noche Cero', 4, 'Por fin una que da miedo', 'Dura poco más de hora y media y no da respiro. Se siente como jugar con dos balas y sin mapa.', ['La escena del túnel, no puedo más.']],
  ['Resident Evil: Noche Cero', 3, 'Buen terror, poco Resident Evil', 'Como película de zombis es excelente. Como fan de los juegos esperaba más guiños.'],
  ['Spider-Man: Un nuevo día', 5, 'El Peter más solo y el mejor', 'Tom Holland hace su mejor trabajo. Vuelve a ser un héroe de barrio y eso le sienta perfecto.'],
  ['Spider-Man: Un nuevo día', 4, 'Punisher y Spidey, quién diría', 'La química entre los dos sostiene la película. La acción por las calles está muy bien filmada.'],
  ['La Odisea', 5, 'Cine con mayúsculas', 'Tres horas que se pasan volando. La secuencia del cíclope en pantalla grande no se olvida.', ['Verla en casa no es lo mismo.']],
  ['Toy Story 5', 4, 'Otra vez me hicieron llorar', 'Pensé que ya no quedaba nada por contar, y Jessie me demostró que sí.'],
  ['Minions & Monstruos', 3, 'Cumple', 'Los niños felices. Para los adultos hay varios chistes sobre el cine mudo que no esperaba.'],
  ['Super Mario Galaxy: La película', 4, 'Para fans de siempre', 'Rosalina y la música del juego me sacaron una sonrisa enorme. Pasa todo muy rápido.'],
  ['Michael', 4, 'Los conciertos valen la entrada', 'Las escenas en el escenario te hacen sentir ahí. La parte familiar se queda un poco corta.'],
  ['El diablo viste a la moda 2', 4, 'Eso es todo', 'Miranda sigue siendo Miranda. Me gustó que hablara de lo que pasó con las revistas.'],
  ['Proyecto Fin del Mundo', 5, 'Mi favorita del año', 'Ciencia, humor y una amistad que nadie ve venir. Vayan sin leer nada antes.', ['Rocky merece todos los premios.', 'Gracias por no contar nada, así debe ser.']],
  ['Hechizo de amor: La magia continúa', 4, 'Nostalgia de la buena', 'Sandra Bullock y Nicole Kidman tienen la misma magia. Fui con mis tías y salimos encantadas.'],
  ['Moana', 3, 'Bonita, pero ya la había visto', 'Los paisajes son increíbles y las canciones siguen funcionando. No aporta mucho más que la animada.'],
  ['Scary Movie: Terroríficamente incorrecta', 3, 'Humor muy de la saga', 'Si te gustaban las primeras, te vas a reír. Si no, mejor otra.']
];

// Comentarios sobre el cine (aparecen en Sugerencias)
const SUGERENCIAS = [
  [5, 'El combo familiar rinde muchísimo', 'Comimos cuatro personas y sobró canguil. Además lo pedí desde la web y ya estaba listo al llegar.'],
  [4, 'Más funciones subtituladas, por favor', 'La cartelera está muy completa. Solo me gustaría tener más horarios subtitulados entre semana.'],
  [5, 'La sala IMAX es otra cosa', 'Imagen y sonido impecables, y los asientos VIP tienen espacio de sobra para las piernas.'],
  [4, 'Fácil de comprar', 'Elegí asientos y pagué en menos de dos minutos. Estaría bien poder guardar mis asientos favoritos.']
];

module.exports = { PELICULAS, ESTRENOS, RESENAS, SUGERENCIAS };
