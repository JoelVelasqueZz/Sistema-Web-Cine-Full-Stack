-- Esquema real volcado de la base original 'parkyfilms' (pg_dump --schema-only) + migraciones al final.
--
-- PostgreSQL database dump
--

-- Dumped from database version 17.2
-- Dumped by pg_dump version 17.2

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: actualizar_fecha_actualizacion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.actualizar_fecha_actualizacion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.fecha_actualizacion = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;


--
-- Name: limpiar_tokens_expirados(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.limpiar_tokens_expirados() RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    tokens_eliminados INTEGER;
BEGIN
    DELETE FROM password_reset_tokens 
    WHERE expires_at < CURRENT_TIMESTAMP 
    OR (used = true AND fecha_uso < CURRENT_TIMESTAMP - INTERVAL '7 days');
    
    GET DIAGNOSTICS tokens_eliminados = ROW_COUNT;
    RETURN tokens_eliminados;
END;
$$;


--
-- Name: obtener_estadisticas_usuario(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.obtener_estadisticas_usuario(p_usuario_id integer) RETURNS json
    LANGUAGE plpgsql
    AS $$
DECLARE
    resultado JSON;
BEGIN
    SELECT json_build_object(
        'total_favoritas', (SELECT COUNT(*) FROM favoritas WHERE usuario_id = p_usuario_id),
        'total_compras', (SELECT COUNT(*) FROM ordenes WHERE usuario_id = p_usuario_id AND estado = 'completada'),
        'puntos_actuales', (SELECT COALESCE(puntos_actuales, 0) FROM puntos_usuario WHERE usuario_id = p_usuario_id),
        'genero_favorito', (
            SELECT p.genero 
            FROM favoritas f 
            JOIN peliculas p ON f.pelicula_id = p.id 
            WHERE f.usuario_id = p_usuario_id 
            GROUP BY p.genero 
            ORDER BY COUNT(*) DESC 
            LIMIT 1
        ),
        'total_referidos', (SELECT COUNT(*) FROM referidos WHERE referidor_id = p_usuario_id)
    ) INTO resultado;
    
    RETURN resultado;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: asientos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asientos (
    id integer NOT NULL,
    funcion_id uuid,
    fila character varying(2) NOT NULL,
    numero integer NOT NULL,
    es_vip boolean DEFAULT false,
    esta_ocupado boolean DEFAULT false,
    precio numeric(10,2) NOT NULL,
    esta_deshabilitado boolean DEFAULT false
);


--
-- Name: asientos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.asientos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: asientos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.asientos_id_seq OWNED BY public.asientos.id;


--
-- Name: canjes_recompensas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.canjes_recompensas (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    usuario_id integer,
    recompensa_id integer,
    codigo_canje character varying(50) NOT NULL,
    puntos_usados integer NOT NULL,
    usado boolean DEFAULT false,
    fecha_canje timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_expiracion timestamp without time zone NOT NULL,
    fecha_uso timestamp without time zone,
    metadata jsonb
);


--
-- Name: codigos_referido; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.codigos_referido (
    id integer NOT NULL,
    usuario_id integer,
    codigo character varying(50) NOT NULL,
    activo boolean DEFAULT true,
    usos integer DEFAULT 0,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: codigos_referido_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.codigos_referido_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: codigos_referido_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.codigos_referido_id_seq OWNED BY public.codigos_referido.id;


--
-- Name: combo_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.combo_items (
    id integer NOT NULL,
    producto_id integer,
    item_nombre character varying(255) NOT NULL
);


--
-- Name: combo_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.combo_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: combo_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.combo_items_id_seq OWNED BY public.combo_items.id;


--
-- Name: configuracion_sistema; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.configuracion_sistema (
    id integer NOT NULL,
    clave character varying(100) NOT NULL,
    valor text,
    descripcion text,
    tipo character varying(50) DEFAULT 'string'::character varying,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT configuracion_sistema_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['string'::character varying, 'number'::character varying, 'boolean'::character varying, 'json'::character varying])::text[])))
);


--
-- Name: configuracion_sistema_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.configuracion_sistema_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: configuracion_sistema_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.configuracion_sistema_id_seq OWNED BY public.configuracion_sistema.id;


--
-- Name: favoritas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.favoritas (
    id integer NOT NULL,
    usuario_id integer,
    pelicula_id integer,
    fecha_agregada timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: favoritas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.favoritas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: favoritas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.favoritas_id_seq OWNED BY public.favoritas.id;


--
-- Name: funciones_cine; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.funciones_cine (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    pelicula_id integer,
    fecha date NOT NULL,
    hora time without time zone NOT NULL,
    sala character varying(100) NOT NULL,
    precio numeric(10,2) NOT NULL,
    asientos_disponibles integer DEFAULT 50,
    formato character varying(50) DEFAULT '2D'::character varying,
    activo boolean DEFAULT true,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: historial; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historial (
    id integer NOT NULL,
    usuario_id integer,
    pelicula_id integer,
    tipo_accion character varying(20) DEFAULT 'vista'::character varying,
    fecha_vista timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT historial_tipo_accion_check CHECK (((tipo_accion)::text = ANY ((ARRAY['vista'::character varying, 'comprada'::character varying])::text[])))
);


--
-- Name: historial_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.historial_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: historial_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.historial_id_seq OWNED BY public.historial.id;


--
-- Name: orden_items_bar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orden_items_bar (
    id integer NOT NULL,
    orden_id uuid,
    producto_id integer,
    cantidad integer DEFAULT 1 NOT NULL,
    precio_unitario numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    tamano_seleccionado jsonb,
    extras_seleccionados jsonb,
    notas text
);


--
-- Name: orden_items_bar_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orden_items_bar_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orden_items_bar_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orden_items_bar_id_seq OWNED BY public.orden_items_bar.id;


--
-- Name: orden_items_peliculas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orden_items_peliculas (
    id integer NOT NULL,
    orden_id uuid,
    funcion_id uuid,
    cantidad integer DEFAULT 1 NOT NULL,
    precio_unitario numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    asientos_seleccionados text[],
    tipo_asiento character varying(20) DEFAULT 'estandar'::character varying,
    CONSTRAINT orden_items_peliculas_tipo_asiento_check CHECK (((tipo_asiento)::text = ANY ((ARRAY['estandar'::character varying, 'vip'::character varying])::text[])))
);


--
-- Name: orden_items_peliculas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orden_items_peliculas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orden_items_peliculas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orden_items_peliculas_id_seq OWNED BY public.orden_items_peliculas.id;


--
-- Name: ordenes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ordenes (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    usuario_id integer,
    total numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    impuestos numeric(10,2) DEFAULT 0,
    cargo_servicio numeric(10,2) DEFAULT 0,
    metodo_pago character varying(50) NOT NULL,
    estado character varying(50) DEFAULT 'pendiente'::character varying,
    email_cliente character varying(255),
    nombre_cliente character varying(255),
    telefono_cliente character varying(50),
    paypal_transaction_id character varying(255),
    paypal_payer_id character varying(255),
    paypal_status character varying(50),
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ordenes_estado_check CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'completada'::character varying, 'cancelada'::character varying, 'reembolsada'::character varying])::text[])))
);


--
-- Name: password_reset_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_reset_tokens (
    id integer NOT NULL,
    usuario_id integer,
    token character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    used boolean DEFAULT false,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_uso timestamp without time zone,
    ip_address inet,
    user_agent text
);


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.password_reset_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.password_reset_tokens_id_seq OWNED BY public.password_reset_tokens.id;


--
-- Name: peliculas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.peliculas (
    id integer NOT NULL,
    titulo character varying(255) NOT NULL,
    sinopsis text NOT NULL,
    poster character varying(500),
    fecha_estreno date NOT NULL,
    estudio character varying(500),
    genero character varying(100) NOT NULL,
    anio integer NOT NULL,
    duracion character varying(50),
    rating numeric(3,1),
    director character varying(255) NOT NULL,
    trailer character varying(255),
    activo boolean DEFAULT true,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT peliculas_rating_check CHECK (((rating >= (0)::numeric) AND (rating <= (10)::numeric)))
);


--
-- Name: peliculas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.peliculas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: peliculas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.peliculas_id_seq OWNED BY public.peliculas.id;


--
-- Name: producto_extras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producto_extras (
    id integer NOT NULL,
    producto_id integer,
    nombre character varying(100) NOT NULL,
    precio numeric(10,2) NOT NULL
);


--
-- Name: producto_extras_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.producto_extras_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: producto_extras_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.producto_extras_id_seq OWNED BY public.producto_extras.id;


--
-- Name: producto_tamanos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producto_tamanos (
    id integer NOT NULL,
    producto_id integer,
    nombre character varying(100) NOT NULL,
    precio numeric(10,2) NOT NULL
);


--
-- Name: producto_tamanos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.producto_tamanos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: producto_tamanos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.producto_tamanos_id_seq OWNED BY public.producto_tamanos.id;


--
-- Name: productos_bar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productos_bar (
    id integer NOT NULL,
    nombre character varying(255) NOT NULL,
    descripcion text,
    precio numeric(10,2) NOT NULL,
    categoria character varying(100) NOT NULL,
    imagen character varying(500),
    disponible boolean DEFAULT true,
    es_combo boolean DEFAULT false,
    descuento numeric(10,2) DEFAULT 0,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    eliminado boolean DEFAULT false
);


--
-- Name: COLUMN productos_bar.disponible; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.productos_bar.disponible IS 'Indica si el producto está disponible para venta (activo/inactivo)';


--
-- Name: COLUMN productos_bar.eliminado; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.productos_bar.eliminado IS 'Indica si el producto ha sido eliminado lógicamente (soft delete)';


--
-- Name: productos_bar_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.productos_bar_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: productos_bar_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.productos_bar_id_seq OWNED BY public.productos_bar.id;


--
-- Name: proximos_estrenos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.proximos_estrenos (
    id integer NOT NULL,
    titulo character varying(255) NOT NULL,
    sinopsis text,
    poster character varying(500),
    fecha_estreno date NOT NULL,
    estudio character varying(500),
    genero character varying(100) NOT NULL,
    director character varying(255) NOT NULL,
    trailer character varying(255),
    duracion character varying(50),
    actores text[],
    activo boolean DEFAULT true,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: proximos_estrenos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.proximos_estrenos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: proximos_estrenos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.proximos_estrenos_id_seq OWNED BY public.proximos_estrenos.id;


--
-- Name: puntos_usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.puntos_usuario (
    id integer NOT NULL,
    usuario_id integer,
    puntos_actuales integer DEFAULT 0,
    total_ganados integer DEFAULT 0,
    total_usados integer DEFAULT 0,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: puntos_usuario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.puntos_usuario_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: puntos_usuario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.puntos_usuario_id_seq OWNED BY public.puntos_usuario.id;


--
-- Name: recompensas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recompensas (
    id integer NOT NULL,
    nombre character varying(255) NOT NULL,
    descripcion text,
    categoria character varying(50) NOT NULL,
    puntos_requeridos integer NOT NULL,
    imagen character varying(500),
    disponible boolean DEFAULT true,
    stock integer DEFAULT 0,
    tipo character varying(50) NOT NULL,
    valor numeric(10,2) DEFAULT 0,
    limite_por_usuario integer DEFAULT 1,
    validez_dias integer DEFAULT 30,
    terminos text[],
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT recompensas_categoria_check CHECK (((categoria)::text = ANY ((ARRAY['peliculas'::character varying, 'bar'::character varying, 'especial'::character varying, 'descuentos'::character varying])::text[]))),
    CONSTRAINT recompensas_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['descuento'::character varying, 'producto'::character varying, 'paquete'::character varying, 'experiencia'::character varying, 'codigo'::character varying, 'bonus'::character varying])::text[])))
);


--
-- Name: recompensas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.recompensas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: recompensas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.recompensas_id_seq OWNED BY public.recompensas.id;


--
-- Name: referidos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referidos (
    id integer NOT NULL,
    referidor_id integer,
    referido_id integer,
    codigo_usado character varying(50),
    puntos_otorgados integer DEFAULT 0,
    fecha_referido timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: referidos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.referidos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: referidos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.referidos_id_seq OWNED BY public.referidos.id;


--
-- Name: transacciones_puntos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transacciones_puntos (
    id integer NOT NULL,
    usuario_id integer,
    tipo character varying(20) NOT NULL,
    puntos integer NOT NULL,
    concepto character varying(255) NOT NULL,
    puntos_anteriores integer NOT NULL,
    puntos_nuevos integer NOT NULL,
    metadata jsonb,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transacciones_puntos_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['ganancia'::character varying, 'uso'::character varying])::text[])))
);


--
-- Name: transacciones_puntos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.transacciones_puntos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: transacciones_puntos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.transacciones_puntos_id_seq OWNED BY public.transacciones_puntos.id;


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id integer NOT NULL,
    nombre character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    role character varying(20) DEFAULT 'cliente'::character varying,
    is_active boolean DEFAULT true,
    avatar character varying(500),
    fecha_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT usuarios_role_check CHECK (((role)::text = ANY ((ARRAY['admin'::character varying, 'cliente'::character varying])::text[])))
);


--
-- Name: usuarios_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.usuarios_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuarios_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.usuarios_id_seq OWNED BY public.usuarios.id;


--
-- Name: vista_actividad_reciente; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vista_actividad_reciente AS
( SELECT 'nueva_orden'::text AS tipo,
    concat('Nueva orden por $', o.total, ' - ', o.nombre_cliente) AS descripcion,
    o.fecha_creacion AS fecha,
    'fas fa-shopping-cart'::text AS icono,
    'primary'::text AS color
   FROM public.ordenes o
  WHERE ((o.estado)::text = 'completada'::text)
  ORDER BY o.fecha_creacion DESC
 LIMIT 5)
UNION ALL
( SELECT 'nuevo_usuario'::text AS tipo,
    concat('Nuevo usuario registrado: ', u.nombre) AS descripcion,
    u.fecha_registro AS fecha,
    'fas fa-user-plus'::text AS icono,
    'success'::text AS color
   FROM public.usuarios u
  ORDER BY u.fecha_registro DESC
 LIMIT 5)
  ORDER BY 3 DESC
 LIMIT 20;


--
-- Name: vista_estadisticas_usuarios; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vista_estadisticas_usuarios AS
SELECT u.id,
    u.nombre,
    u.email,
    u.fecha_registro,
    COALESCE(pu.puntos_actuales, 0) AS puntos_actuales,
    (SELECT count(*) FROM public.favoritas f WHERE f.usuario_id = u.id) AS total_favoritas,
    (SELECT count(*) FROM public.historial h WHERE h.usuario_id = u.id) AS total_historial,
    COALESCE(o.compras, 0::bigint) AS total_compras,
    COALESCE(o.gastado, 0::numeric) AS total_gastado,
    (SELECT count(DISTINCT r.referido_id) FROM public.referidos r WHERE r.referidor_id = u.id) AS total_referidos
FROM public.usuarios u
LEFT JOIN public.puntos_usuario pu ON pu.usuario_id = u.id
LEFT JOIN (
    SELECT usuario_id, count(*) AS compras, sum(total) AS gastado
    FROM public.ordenes WHERE estado = 'completada' GROUP BY usuario_id
) o ON o.usuario_id = u.id
ORDER BY COALESCE(o.gastado, 0::numeric) DESC;


--
-- Name: vista_peliculas_populares; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vista_peliculas_populares AS
SELECT p.id,
    p.titulo,
    p.genero,
    p.rating,
    COALESCE(sum(v.cantidad), 0::bigint) AS total_entradas_vendidas,
    sum(v.subtotal) AS ingresos_generados,
    count(DISTINCT v.usuario_id) AS usuarios_unicos,
    avg(v.precio_unitario) AS precio_promedio
FROM public.peliculas p
LEFT JOIN (
    SELECT fc.pelicula_id, oip.cantidad, oip.subtotal, oip.precio_unitario, o.usuario_id
    FROM public.orden_items_peliculas oip
    JOIN public.ordenes o ON o.id = oip.orden_id AND o.estado = 'completada'
    JOIN public.funciones_cine fc ON fc.id = oip.funcion_id
) v ON v.pelicula_id = p.id
GROUP BY p.id, p.titulo, p.genero, p.rating
ORDER BY COALESCE(sum(v.cantidad), 0::bigint) DESC;


--
-- Name: vista_productos_bar_populares; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vista_productos_bar_populares AS
SELECT pb.id,
    pb.nombre,
    pb.categoria,
    pb.precio,
    pb.es_combo,
    count(v.id) AS veces_vendido,
    sum(v.cantidad) AS cantidad_total_vendida,
    sum(v.subtotal) AS ingresos_generados,
    avg(v.precio_unitario) AS precio_promedio_venta
FROM public.productos_bar pb
LEFT JOIN (
    SELECT oib.id, oib.producto_id, oib.cantidad, oib.subtotal, oib.precio_unitario
    FROM public.orden_items_bar oib
    JOIN public.ordenes o ON o.id = oib.orden_id AND o.estado = 'completada'
) v ON v.producto_id = pb.id
GROUP BY pb.id, pb.nombre, pb.categoria, pb.precio, pb.es_combo
ORDER BY count(v.id) DESC;


--
-- Name: vista_reporte_ventas; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vista_reporte_ventas AS
 SELECT date(fecha_creacion) AS fecha,
    count(id) AS total_ordenes,
    sum(total) AS ingresos_total,
    sum(subtotal) AS subtotal_total,
    sum(impuestos) AS impuestos_total,
    avg(total) AS ticket_promedio,
    count(
        CASE
            WHEN ((metodo_pago)::text = 'PayPal'::text) THEN 1
            ELSE NULL::integer
        END) AS pagos_paypal,
    count(
        CASE
            WHEN ((metodo_pago)::text ~~ '%Tarjeta%'::text) THEN 1
            ELSE NULL::integer
        END) AS pagos_tarjeta
   FROM public.ordenes o
  WHERE ((estado)::text = 'completada'::text)
  GROUP BY (date(fecha_creacion))
  ORDER BY (date(fecha_creacion)) DESC;


--
-- Name: asientos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asientos ALTER COLUMN id SET DEFAULT nextval('public.asientos_id_seq'::regclass);


--
-- Name: codigos_referido id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.codigos_referido ALTER COLUMN id SET DEFAULT nextval('public.codigos_referido_id_seq'::regclass);


--
-- Name: combo_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.combo_items ALTER COLUMN id SET DEFAULT nextval('public.combo_items_id_seq'::regclass);


--
-- Name: configuracion_sistema id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.configuracion_sistema ALTER COLUMN id SET DEFAULT nextval('public.configuracion_sistema_id_seq'::regclass);


--
-- Name: favoritas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favoritas ALTER COLUMN id SET DEFAULT nextval('public.favoritas_id_seq'::regclass);


--
-- Name: historial id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial ALTER COLUMN id SET DEFAULT nextval('public.historial_id_seq'::regclass);


--
-- Name: orden_items_bar id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_bar ALTER COLUMN id SET DEFAULT nextval('public.orden_items_bar_id_seq'::regclass);


--
-- Name: orden_items_peliculas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_peliculas ALTER COLUMN id SET DEFAULT nextval('public.orden_items_peliculas_id_seq'::regclass);


--
-- Name: password_reset_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens ALTER COLUMN id SET DEFAULT nextval('public.password_reset_tokens_id_seq'::regclass);


--
-- Name: peliculas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.peliculas ALTER COLUMN id SET DEFAULT nextval('public.peliculas_id_seq'::regclass);


--
-- Name: producto_extras id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_extras ALTER COLUMN id SET DEFAULT nextval('public.producto_extras_id_seq'::regclass);


--
-- Name: producto_tamanos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_tamanos ALTER COLUMN id SET DEFAULT nextval('public.producto_tamanos_id_seq'::regclass);


--
-- Name: productos_bar id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos_bar ALTER COLUMN id SET DEFAULT nextval('public.productos_bar_id_seq'::regclass);


--
-- Name: proximos_estrenos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.proximos_estrenos ALTER COLUMN id SET DEFAULT nextval('public.proximos_estrenos_id_seq'::regclass);


--
-- Name: puntos_usuario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.puntos_usuario ALTER COLUMN id SET DEFAULT nextval('public.puntos_usuario_id_seq'::regclass);


--
-- Name: recompensas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recompensas ALTER COLUMN id SET DEFAULT nextval('public.recompensas_id_seq'::regclass);


--
-- Name: referidos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referidos ALTER COLUMN id SET DEFAULT nextval('public.referidos_id_seq'::regclass);


--
-- Name: transacciones_puntos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones_puntos ALTER COLUMN id SET DEFAULT nextval('public.transacciones_puntos_id_seq'::regclass);


--
-- Name: usuarios id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios ALTER COLUMN id SET DEFAULT nextval('public.usuarios_id_seq'::regclass);


--
-- Name: asientos asientos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asientos
    ADD CONSTRAINT asientos_pkey PRIMARY KEY (id);


--
-- Name: canjes_recompensas canjes_recompensas_codigo_canje_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.canjes_recompensas
    ADD CONSTRAINT canjes_recompensas_codigo_canje_key UNIQUE (codigo_canje);


--
-- Name: canjes_recompensas canjes_recompensas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.canjes_recompensas
    ADD CONSTRAINT canjes_recompensas_pkey PRIMARY KEY (id);


--
-- Name: codigos_referido codigos_referido_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.codigos_referido
    ADD CONSTRAINT codigos_referido_codigo_key UNIQUE (codigo);


--
-- Name: codigos_referido codigos_referido_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.codigos_referido
    ADD CONSTRAINT codigos_referido_pkey PRIMARY KEY (id);


--
-- Name: combo_items combo_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.combo_items
    ADD CONSTRAINT combo_items_pkey PRIMARY KEY (id);


--
-- Name: configuracion_sistema configuracion_sistema_clave_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.configuracion_sistema
    ADD CONSTRAINT configuracion_sistema_clave_key UNIQUE (clave);


--
-- Name: configuracion_sistema configuracion_sistema_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.configuracion_sistema
    ADD CONSTRAINT configuracion_sistema_pkey PRIMARY KEY (id);


--
-- Name: favoritas favoritas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favoritas
    ADD CONSTRAINT favoritas_pkey PRIMARY KEY (id);


--
-- Name: funciones_cine funciones_cine_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.funciones_cine
    ADD CONSTRAINT funciones_cine_pkey PRIMARY KEY (id);


--
-- Name: historial historial_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial
    ADD CONSTRAINT historial_pkey PRIMARY KEY (id);


--
-- Name: usuarios idx_email_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT idx_email_unique UNIQUE (email);


--
-- Name: orden_items_bar orden_items_bar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_bar
    ADD CONSTRAINT orden_items_bar_pkey PRIMARY KEY (id);


--
-- Name: orden_items_peliculas orden_items_peliculas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_peliculas
    ADD CONSTRAINT orden_items_peliculas_pkey PRIMARY KEY (id);


--
-- Name: ordenes ordenes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_token_key UNIQUE (token);


--
-- Name: peliculas peliculas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.peliculas
    ADD CONSTRAINT peliculas_pkey PRIMARY KEY (id);


--
-- Name: producto_extras producto_extras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_extras
    ADD CONSTRAINT producto_extras_pkey PRIMARY KEY (id);


--
-- Name: producto_tamanos producto_tamanos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_tamanos
    ADD CONSTRAINT producto_tamanos_pkey PRIMARY KEY (id);


--
-- Name: productos_bar productos_bar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos_bar
    ADD CONSTRAINT productos_bar_pkey PRIMARY KEY (id);


--
-- Name: proximos_estrenos proximos_estrenos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.proximos_estrenos
    ADD CONSTRAINT proximos_estrenos_pkey PRIMARY KEY (id);


--
-- Name: puntos_usuario puntos_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.puntos_usuario
    ADD CONSTRAINT puntos_usuario_pkey PRIMARY KEY (id);


--
-- Name: puntos_usuario puntos_usuario_usuario_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.puntos_usuario
    ADD CONSTRAINT puntos_usuario_usuario_id_key UNIQUE (usuario_id);


--
-- Name: recompensas recompensas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recompensas
    ADD CONSTRAINT recompensas_pkey PRIMARY KEY (id);


--
-- Name: referidos referidos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referidos
    ADD CONSTRAINT referidos_pkey PRIMARY KEY (id);


--
-- Name: transacciones_puntos transacciones_puntos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones_puntos
    ADD CONSTRAINT transacciones_puntos_pkey PRIMARY KEY (id);


--
-- Name: referidos unique_referral; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referidos
    ADD CONSTRAINT unique_referral UNIQUE (referido_id);


--
-- Name: asientos unique_seat_per_function; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asientos
    ADD CONSTRAINT unique_seat_per_function UNIQUE (funcion_id, fila, numero);


--
-- Name: favoritas unique_user_favorite; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favoritas
    ADD CONSTRAINT unique_user_favorite UNIQUE (usuario_id, pelicula_id);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);


--
-- Name: idx_favoritas_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_favoritas_usuario ON public.favoritas USING btree (usuario_id);


--
-- Name: idx_funciones_activo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funciones_activo ON public.funciones_cine USING btree (activo);


--
-- Name: idx_funciones_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funciones_fecha ON public.funciones_cine USING btree (fecha);


--
-- Name: idx_funciones_pelicula; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funciones_pelicula ON public.funciones_cine USING btree (pelicula_id);


--
-- Name: idx_funciones_sala; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funciones_sala ON public.funciones_cine USING btree (sala);


--
-- Name: idx_historial_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_historial_fecha ON public.historial USING btree (fecha_vista);


--
-- Name: idx_historial_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_historial_usuario ON public.historial USING btree (usuario_id);


--
-- Name: idx_ordenes_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ordenes_estado ON public.ordenes USING btree (estado);


--
-- Name: idx_ordenes_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ordenes_fecha ON public.ordenes USING btree (fecha_creacion);


--
-- Name: idx_ordenes_metodo_pago; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ordenes_metodo_pago ON public.ordenes USING btree (metodo_pago);


--
-- Name: idx_ordenes_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ordenes_usuario ON public.ordenes USING btree (usuario_id);


--
-- Name: idx_password_reset_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_reset_email ON public.password_reset_tokens USING btree (email);


--
-- Name: idx_password_reset_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_reset_expires ON public.password_reset_tokens USING btree (expires_at);


--
-- Name: idx_password_reset_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_reset_token ON public.password_reset_tokens USING btree (token);


--
-- Name: idx_password_reset_used; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_reset_used ON public.password_reset_tokens USING btree (used);


--
-- Name: idx_peliculas_activo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_peliculas_activo ON public.peliculas USING btree (activo);


--
-- Name: idx_peliculas_anio; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_peliculas_anio ON public.peliculas USING btree (anio);


--
-- Name: idx_peliculas_fecha_estreno; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_peliculas_fecha_estreno ON public.peliculas USING btree (fecha_estreno);


--
-- Name: idx_peliculas_genero; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_peliculas_genero ON public.peliculas USING btree (genero);


--
-- Name: idx_productos_categoria; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_productos_categoria ON public.productos_bar USING btree (categoria);


--
-- Name: idx_productos_combo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_productos_combo ON public.productos_bar USING btree (es_combo);


--
-- Name: idx_productos_disponible; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_productos_disponible ON public.productos_bar USING btree (disponible);


--
-- Name: idx_productos_eliminado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_productos_eliminado ON public.productos_bar USING btree (eliminado);


--
-- Name: idx_transacciones_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transacciones_fecha ON public.transacciones_puntos USING btree (fecha);


--
-- Name: idx_transacciones_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transacciones_usuario ON public.transacciones_puntos USING btree (usuario_id);


--
-- Name: idx_usuarios_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuarios_active ON public.usuarios USING btree (is_active);


--
-- Name: idx_usuarios_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuarios_email ON public.usuarios USING btree (email);


--
-- Name: idx_usuarios_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuarios_role ON public.usuarios USING btree (role);


--
-- Name: ordenes trigger_ordenes_fecha_actualizacion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_ordenes_fecha_actualizacion BEFORE UPDATE ON public.ordenes FOR EACH ROW EXECUTE FUNCTION public.actualizar_fecha_actualizacion();


--
-- Name: productos_bar trigger_productos_fecha_actualizacion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_productos_fecha_actualizacion BEFORE UPDATE ON public.productos_bar FOR EACH ROW EXECUTE FUNCTION public.actualizar_fecha_actualizacion();


--
-- Name: usuarios trigger_usuarios_fecha_actualizacion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_usuarios_fecha_actualizacion BEFORE UPDATE ON public.usuarios FOR EACH ROW EXECUTE FUNCTION public.actualizar_fecha_actualizacion();


--
-- Name: asientos asientos_funcion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asientos
    ADD CONSTRAINT asientos_funcion_id_fkey FOREIGN KEY (funcion_id) REFERENCES public.funciones_cine(id) ON DELETE CASCADE;


--
-- Name: canjes_recompensas canjes_recompensas_recompensa_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.canjes_recompensas
    ADD CONSTRAINT canjes_recompensas_recompensa_id_fkey FOREIGN KEY (recompensa_id) REFERENCES public.recompensas(id);


--
-- Name: canjes_recompensas canjes_recompensas_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.canjes_recompensas
    ADD CONSTRAINT canjes_recompensas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: codigos_referido codigos_referido_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.codigos_referido
    ADD CONSTRAINT codigos_referido_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: combo_items combo_items_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.combo_items
    ADD CONSTRAINT combo_items_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos_bar(id) ON DELETE CASCADE;


--
-- Name: favoritas favoritas_pelicula_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favoritas
    ADD CONSTRAINT favoritas_pelicula_id_fkey FOREIGN KEY (pelicula_id) REFERENCES public.peliculas(id) ON DELETE CASCADE;


--
-- Name: favoritas favoritas_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favoritas
    ADD CONSTRAINT favoritas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: funciones_cine funciones_cine_pelicula_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.funciones_cine
    ADD CONSTRAINT funciones_cine_pelicula_id_fkey FOREIGN KEY (pelicula_id) REFERENCES public.peliculas(id) ON DELETE CASCADE;


--
-- Name: historial historial_pelicula_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial
    ADD CONSTRAINT historial_pelicula_id_fkey FOREIGN KEY (pelicula_id) REFERENCES public.peliculas(id) ON DELETE CASCADE;


--
-- Name: historial historial_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial
    ADD CONSTRAINT historial_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: orden_items_bar orden_items_bar_orden_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_bar
    ADD CONSTRAINT orden_items_bar_orden_id_fkey FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;


--
-- Name: orden_items_bar orden_items_bar_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_bar
    ADD CONSTRAINT orden_items_bar_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos_bar(id);


--
-- Name: orden_items_peliculas orden_items_peliculas_funcion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_peliculas
    ADD CONSTRAINT orden_items_peliculas_funcion_id_fkey FOREIGN KEY (funcion_id) REFERENCES public.funciones_cine(id);


--
-- Name: orden_items_peliculas orden_items_peliculas_orden_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orden_items_peliculas
    ADD CONSTRAINT orden_items_peliculas_orden_id_fkey FOREIGN KEY (orden_id) REFERENCES public.ordenes(id) ON DELETE CASCADE;


--
-- Name: ordenes ordenes_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ordenes
    ADD CONSTRAINT ordenes_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);


--
-- Name: password_reset_tokens password_reset_tokens_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: producto_extras producto_extras_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_extras
    ADD CONSTRAINT producto_extras_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos_bar(id) ON DELETE CASCADE;


--
-- Name: producto_tamanos producto_tamanos_producto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_tamanos
    ADD CONSTRAINT producto_tamanos_producto_id_fkey FOREIGN KEY (producto_id) REFERENCES public.productos_bar(id) ON DELETE CASCADE;


--
-- Name: puntos_usuario puntos_usuario_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.puntos_usuario
    ADD CONSTRAINT puntos_usuario_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: referidos referidos_referido_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referidos
    ADD CONSTRAINT referidos_referido_id_fkey FOREIGN KEY (referido_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: referidos referidos_referidor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referidos
    ADD CONSTRAINT referidos_referidor_id_fkey FOREIGN KEY (referidor_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: transacciones_puntos transacciones_puntos_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transacciones_puntos
    ADD CONSTRAINT transacciones_puntos_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


-- ===== migrations/001_alinear_con_codigo.sql =====
SET search_path = public;
-- La base original (parkyfilms) quedó atrás del código. Esto la alinea.
-- Es aditivo: no borra ni cambia datos existentes.

-- OAuth: los usuarios de Google no tienen contraseña
ALTER TABLE usuarios ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(50);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS oauth_provider_id VARCHAR(255);

ALTER TABLE funciones_cine    ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE proximos_estrenos ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE recompensas       ADD COLUMN IF NOT EXISTS fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Comentarios (módulo agregado después del esquema original)
CREATE TABLE IF NOT EXISTS comentarios (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(30) NOT NULL DEFAULT 'pelicula',
  pelicula_id INTEGER REFERENCES peliculas(id),
  titulo VARCHAR(200),
  contenido TEXT NOT NULL,
  puntuacion INTEGER,
  estado VARCHAR(20) NOT NULL DEFAULT 'activo',
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS comentarios_reacciones (
  id SERIAL PRIMARY KEY,
  comentario_id INTEGER NOT NULL REFERENCES comentarios(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(10) NOT NULL,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (comentario_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS respuestas_comentarios (
  id SERIAL PRIMARY KEY,
  comentario_id INTEGER NOT NULL REFERENCES comentarios(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  contenido TEXT NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'activo',
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE OR REPLACE FUNCTION limpiar_datos_antiguos() RETURNS TEXT AS $$
DECLARE n INTEGER;
BEGIN
  n := limpiar_tokens_expirados();
  RETURN 'tokens eliminados: ' || n;
END $$ LANGUAGE plpgsql;


-- ===== migrations/002_auditoria_y_alertas.sql =====
-- 002: sistema de auditoría y alertas que usa el panel de administración
-- (src/controllers/admin/systemController.js). La base original no lo tenía.
-- Es idempotente: se puede volver a ejecutar.

CREATE TABLE IF NOT EXISTS alertas_sistema (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(50) NOT NULL,
  mensaje TEXT NOT NULL,
  severidad VARCHAR(10) NOT NULL DEFAULT 'media'
    CHECK (severidad IN ('critica', 'alta', 'media', 'baja')),
  revisada BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_revision TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_alertas_pendientes ON alertas_sistema (revisada, fecha_creacion DESC);

CREATE TABLE IF NOT EXISTS auditoria_sistema (
  id SERIAL PRIMARY KEY,
  tabla_afectada VARCHAR(50) NOT NULL,
  accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE', 'DELETE')),
  registro_id TEXT,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  datos_anteriores JSONB,
  datos_nuevos JSONB,
  fecha_accion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria_sistema (fecha_accion DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_tabla ON auditoria_sistema (tabla_afectada, fecha_accion DESC);

-- ---------------------------------------------------------------
-- Auditoría: guarda quién cambió qué. Nunca guarda contraseñas.
-- El backend puede indicar el usuario con: SET LOCAL app.user_id = '<id>'
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION auditoria_simple() RETURNS TRIGGER AS $$
DECLARE
  viejo JSONB;
  nuevo JSONB;
  uid INTEGER;
BEGIN
  IF TG_OP <> 'INSERT' THEN viejo := to_jsonb(OLD) - 'password_hash'; END IF;
  IF TG_OP <> 'DELETE' THEN nuevo := to_jsonb(NEW) - 'password_hash'; END IF;
  BEGIN
    uid := NULLIF(current_setting('app.user_id', TRUE), '')::INTEGER;
  EXCEPTION WHEN OTHERS THEN
    uid := NULL;
  END;
  IF uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM usuarios WHERE id = uid) THEN uid := NULL; END IF;
  INSERT INTO auditoria_sistema (tabla_afectada, accion, registro_id, usuario_id, datos_anteriores, datos_nuevos)
  VALUES (TG_TABLE_NAME, TG_OP, COALESCE(nuevo, viejo) ->> 'id', uid, viejo, nuevo);
  RETURN COALESCE(NEW, OLD);
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Detección de eventos críticos: crea alertas
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION detectar_critico() RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'ordenes' THEN
    IF TG_OP = 'INSERT' AND NEW.total >= 100 THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_alto_valor', 'Orden de $' || NEW.total || ' de ' || COALESCE(NEW.nombre_cliente, 'cliente sin nombre'), 'media');
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.estado IS DISTINCT FROM OLD.estado AND NEW.estado IN ('cancelada', 'reembolsada') THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_' || NEW.estado, 'La orden de $' || NEW.total || ' pasó a ' || NEW.estado, 'alta');
    END IF;
  ELSIF TG_TABLE_NAME = 'usuarios' THEN
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('cambio_rol', 'El usuario ' || NEW.email || ' cambió de ' || OLD.role || ' a ' || NEW.role,
              CASE WHEN NEW.role = 'admin' THEN 'critica' ELSE 'alta' END);
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Validaciones básicas
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION validaciones_basicas() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.total < 0 OR NEW.subtotal < 0 THEN
    RAISE EXCEPTION 'Una orden no puede tener montos negativos';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Métricas del resumen y manejo de alertas
-- ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION obtener_metricas_basicas() RETURNS JSON AS $$
  SELECT json_build_object(
    'ordenes_hoy', (SELECT COUNT(*) FROM ordenes WHERE fecha_creacion::date = CURRENT_DATE),
    'ingresos_hoy', (SELECT COALESCE(SUM(total), 0) FROM ordenes WHERE fecha_creacion::date = CURRENT_DATE AND estado = 'completada'),
    'alertas_pendientes', (SELECT COUNT(*) FROM alertas_sistema WHERE revisada = FALSE),
    'ultima_actualizacion', to_char(CURRENT_TIMESTAMP, 'YYYY-MM-DD"T"HH24:MI:SS')
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION marcar_alertas_revisadas(ids INTEGER[]) RETURNS INTEGER AS $$
DECLARE n INTEGER;
BEGIN
  UPDATE alertas_sistema SET revisada = TRUE, fecha_revision = CURRENT_TIMESTAMP
  WHERE id = ANY(ids) AND revisada = FALSE;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION limpiar_datos_antiguos() RETURNS TEXT AS $$
DECLARE tokens INTEGER; alertas INTEGER; auditoria INTEGER;
BEGIN
  tokens := limpiar_tokens_expirados();
  DELETE FROM alertas_sistema WHERE revisada = TRUE AND fecha_creacion < CURRENT_TIMESTAMP - INTERVAL '90 days';
  GET DIAGNOSTICS alertas = ROW_COUNT;
  DELETE FROM auditoria_sistema WHERE fecha_accion < CURRENT_TIMESTAMP - INTERVAL '180 days';
  GET DIAGNOSTICS auditoria = ROW_COUNT;
  RETURN 'tokens eliminados: ' || tokens || ', alertas revisadas antiguas: ' || alertas || ', registros de auditoría antiguos: ' || auditoria;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_auditoria_usuarios ON usuarios;
CREATE TRIGGER trg_auditoria_usuarios AFTER INSERT OR UPDATE OR DELETE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_auditoria_productos_bar ON productos_bar;
CREATE TRIGGER trg_auditoria_productos_bar AFTER INSERT OR UPDATE OR DELETE ON productos_bar
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_auditoria_recompensas ON recompensas;
CREATE TRIGGER trg_auditoria_recompensas AFTER INSERT OR UPDATE OR DELETE ON recompensas
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_auditoria_ordenes ON ordenes;
CREATE TRIGGER trg_auditoria_ordenes AFTER INSERT OR UPDATE OR DELETE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION auditoria_simple();

DROP TRIGGER IF EXISTS trg_deteccion_critica_ordenes ON ordenes;
CREATE TRIGGER trg_deteccion_critica_ordenes AFTER INSERT OR UPDATE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION detectar_critico();

DROP TRIGGER IF EXISTS trg_deteccion_critica_usuarios ON usuarios;
CREATE TRIGGER trg_deteccion_critica_usuarios AFTER UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION detectar_critico();

DROP TRIGGER IF EXISTS trg_validar_ordenes ON ordenes;
CREATE TRIGGER trg_validar_ordenes BEFORE INSERT OR UPDATE ON ordenes
  FOR EACH ROW EXECUTE FUNCTION validaciones_basicas();

-- ===== migrations/003_alertas_configurables.sql =====
-- 003: los umbrales de las alertas salen de configuracion_sistema (editables desde Admin > Configuración)
-- y se agrega la alerta de cliente con compras acumuladas altas. Idempotente.

INSERT INTO configuracion_sistema (clave, valor, descripcion, tipo)
SELECT v.clave, v.valor, v.descripcion, 'number'
FROM (VALUES
  ('alerta_orden_monto',    '100', 'Monto (US$) desde el cual una sola orden genera una alerta'),
  ('alerta_cliente_monto',  '100', 'Compras acumuladas (US$) de un cliente que generan una alerta'),
  ('alerta_cliente_dias',   '30',  'Ventana en días para sumar las compras de un cliente')
) AS v(clave, valor, descripcion)
WHERE NOT EXISTS (SELECT 1 FROM configuracion_sistema c WHERE c.clave = v.clave);

CREATE OR REPLACE FUNCTION config_numero(p_clave text, p_defecto numeric) RETURNS numeric AS $$
DECLARE v numeric;
BEGIN
  SELECT valor::numeric INTO v FROM configuracion_sistema WHERE clave = p_clave AND tipo = 'number';
  RETURN COALESCE(v, p_defecto);
EXCEPTION WHEN invalid_text_representation THEN
  RETURN p_defecto;
END $$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION detectar_critico() RETURNS TRIGGER AS $$
DECLARE
  umbral_orden numeric;
  umbral_cliente numeric;
  dias int;
  acumulado numeric;
  nombre text;
BEGIN
  IF TG_TABLE_NAME = 'ordenes' THEN
    umbral_orden := config_numero('alerta_orden_monto', 100);

    IF TG_OP = 'INSERT' AND NEW.total >= umbral_orden THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_alto_valor', 'Orden de $' || NEW.total || ' de ' || COALESCE(NEW.nombre_cliente, 'cliente sin nombre'), 'media');
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.estado IS DISTINCT FROM OLD.estado AND NEW.estado IN ('cancelada', 'reembolsada') THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('orden_' || NEW.estado, 'La orden de $' || NEW.total || ' pasó a ' || NEW.estado, 'alta');
    END IF;

    -- Cliente que supera el monto acumulado: avisa solo al cruzar el umbral, no en cada compra posterior
    IF NEW.estado = 'completada' AND NEW.usuario_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'completada') THEN
      umbral_cliente := config_numero('alerta_cliente_monto', 100);
      dias := GREATEST(config_numero('alerta_cliente_dias', 30), 1)::int;

      SELECT COALESCE(SUM(total), 0) INTO acumulado
      FROM ordenes
      WHERE usuario_id = NEW.usuario_id AND estado = 'completada'
        AND fecha_creacion >= NOW() - make_interval(days => dias);

      IF acumulado >= umbral_cliente AND acumulado - NEW.total < umbral_cliente THEN
        SELECT COALESCE(NEW.nombre_cliente, u.nombre, u.email) INTO nombre FROM usuarios u WHERE u.id = NEW.usuario_id;
        INSERT INTO alertas_sistema (tipo, mensaje, severidad)
        VALUES ('cliente_compras_altas',
                COALESCE(nombre, 'Un cliente') || ' acumula $' || to_char(acumulado, 'FM999990.00') || ' en compras de los últimos ' || dias || ' días',
                'media');
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'usuarios' THEN
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
      INSERT INTO alertas_sistema (tipo, mensaje, severidad)
      VALUES ('cambio_rol', 'El usuario ' || NEW.email || ' cambió de ' || OLD.role || ' a ' || NEW.role,
              CASE WHEN NEW.role = 'admin' THEN 'critica' ELSE 'alta' END);
    END IF;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
