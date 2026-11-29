
const API_URL = "http://127.0.0.1:8000";


// ==========================================
// FUNCIÓN GENERAL DE COMUNICACIÓN
// ==========================================

async function consultarAPI(ruta, metodo = "GET", datos = null) {

    try {

        const opciones = {
            method: metodo,
            headers: {
                "Content-Type": "application/json"
            }
        };

        if (datos !== null) {
            opciones.body = JSON.stringify(datos);
        }

        const respuesta = await fetch(`${API_URL}${ruta}`, opciones);

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                resultado.detail || `Error HTTP: ${respuesta.status}`
            );
        }

        return resultado;

    } catch (error) {

        console.error("Error al comunicarse con UrbanFlow:", error);

        throw error;
    }
}


// ==========================================
// CONTROLES DE SIMULACIÓN
// ==========================================

async function iniciarSimulacionAPI() {
    return consultarAPI("/api/iniciar", "POST");
}


async function pausarSimulacionAPI() {
    return consultarAPI("/api/pausar", "POST");
}


async function reiniciarSimulacionAPI() {
    return consultarAPI("/api/reiniciar", "POST");
}


// ==========================================
// CONSULTAR ESTADO
// ==========================================

async function obtenerEstadoAPI() {
    return consultarAPI("/api/estado");
}


// ==========================================
// EMERGENCIAS
// ==========================================

async function registrarEmergenciaAPI(origen, destino, tipo) {

    return consultarAPI(
        "/api/emergencias",
        "POST",
        {
            origen: origen,
            destino: destino,
            tipo: tipo
        }
    );
}


async function eliminarEmergenciaAPI(interseccion) {

    return consultarAPI(
        `/api/emergencias/${encodeURIComponent(interseccion)}`,
        "DELETE"
    );
}


// ==========================================
// INCIDENTES
// ==========================================

async function registrarIncidenteAPI(
    interseccion,
    direccion,
    reduccion
) {

    return consultarAPI(
        "/api/incidentes",
        "POST",
        {
            interseccion: interseccion,
            direccion: direccion,
            reduccion: reduccion
        }
    );
}


async function eliminarIncidenteAPI(interseccion, direccion) {

    return consultarAPI(
        `/api/incidentes/${encodeURIComponent(interseccion)}/${encodeURIComponent(direccion)}`,
        "DELETE"
    );
}
