const ES_LOCAL = ["localhost", "127.0.0.1"].includes(
    window.location.hostname
) || window.location.protocol === "file:";

const API_URL = ES_LOCAL
    ? "http://127.0.0.1:8000"
    : "";

async function consultarAPI(ruta, metodo = "GET", datos = null) {

    const opciones = {
        method: metodo,
        headers: {
            "Content-Type": "application/json"
        },
        cache: "no-store"
    };

    if (datos !== null) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(
        `${API_URL}${ruta}`,
        opciones
    );

    if (!respuesta.ok) {
        const error = await respuesta.json().catch(() => ({}));

        throw new Error(
            error.detail || `Error HTTP: ${respuesta.status}`
        );
    }

    return await respuesta.json();
}

// CONTROLES DE SIMULACION

async function iniciarSimulacionAPI() {
    return consultarAPI("/api/iniciar", "POST");
}

async function pausarSimulacionAPI() {
    return consultarAPI("/api/pausar", "POST");
}

async function reiniciarSimulacionAPI() {
    return consultarAPI("/api/reiniciar", "POST");
}

async function obtenerEstadoAPI() {
    return consultarAPI("/api/estado");
}

// EMERGENCIAS

async function registrarEmergenciaAPI(origen, destino, tipo) {
    return consultarAPI("/api/emergencias", "POST", {
        origen,
        destino,
        tipo
    });
}

async function eliminarEmergenciaAPI(interseccion) {
    return consultarAPI(
        `/api/emergencias/${interseccion}`,
        "DELETE"
    );
}

// INCIDENTES

async function registrarIncidenteAPI(
    interseccion,
    direccion,
    reduccion
) {
    return consultarAPI("/api/incidentes", "POST", {
        interseccion,
        direccion,
        reduccion
    });
}

async function eliminarIncidenteAPI(interseccion, direccion) {
    return consultarAPI(
        `/api/incidentes/${interseccion}/${direccion}`,
        "DELETE"
    );
}

// VELOCIDAD

async function cambiarVelocidadAPI(segundos) {
    return consultarAPI("/api/velocidad", "POST", {
        segundos
    });
}

// COMPARACION DE ALGORITMOS

async function compararAlgoritmosAPI() {
    return consultarAPI("/api/comparacion");
}