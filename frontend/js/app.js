
// ==========================================
// ESTADO GENERAL
// ==========================================

let estadoActual = null;
let interseccionSeleccionada = "I22";
let actualizacionEnCurso = false;

const direcciones = ["norte", "sur", "este", "oeste"];

const nombresIntersecciones = [
    "I11", "I12", "I13",
    "I21", "I22", "I23",
    "I31", "I32", "I33"
];

const elemento = id => document.getElementById(id);


// ==========================================
// ELEMENTOS DE LA INTERFAZ
// ==========================================

const estadoSimulacion = elemento("estadoSimulacion");
const indicador = document.querySelector(".indicador");

const btnIniciar = elemento("btnIniciar");
const btnPausar = elemento("btnPausar");
const btnReiniciar = elemento("btnReiniciar");

const selectorInterseccion = elemento("seleccionarInterseccion");
const mapaRed = elemento("mapaRed");

const formEmergencia = elemento("formEmergencia");
const formIncidente = elemento("formIncidente");

const listaAlertas = elemento("listaAlertas");
const listaPrioritarios = elemento("listaPrioritarios");
const listaIncidentes = elemento("listaIncidentes");

const mensajeOperacion = elemento("mensajeOperacion");


// ==========================================
// MENSAJES
// ==========================================

function mostrarMensaje(mensaje, error = false) {
    if (!mensajeOperacion) return;

    mensajeOperacion.textContent = mensaje;
    mensajeOperacion.style.color = error ? "#ef4444" : "#22c55e";
}


// ==========================================
// INDICADOR DEL SISTEMA
// ==========================================

function actualizarIndicador(activa) {
    if (!estadoSimulacion || !indicador) return;

    if (activa) {
        estadoSimulacion.textContent = "Simulación en ejecución";
        indicador.style.backgroundColor = "#22c55e";
        indicador.style.boxShadow = "0 0 10px #22c55e";
    } else {
        estadoSimulacion.textContent = "Simulación pausada";
        indicador.style.backgroundColor = "#eab308";
        indicador.style.boxShadow = "0 0 10px #eab308";
    }
}


// ==========================================
// MAPA SVG: COORDENADAS FIJAS Y CARRILES
// ==========================================

const SVG_NS = "http://www.w3.org/2000/svg";
const centrosX = [200, 600, 1000];
const centrosY = [150, 450, 750];
const crucesSVG = new Map();
let turnoMapa = null;
let firmaIncidentesMapa = null;
let svgMapa = null;
let capaMovimiento = null;

// La dirección representa hacia dónde se dirige el vehículo.
const sentidos = {
    norte: { x: 0, y: -1, giro: 0 },
    sur:   { x: 0, y: 1, giro: 180 },
    este:  { x: 1, y: 0, giro: 90 },
    oeste: { x: -1, y: 0, giro: 270 }
};

function nodoSVG(etiqueta, atributos = {}, padre = null) {
    const nodo = document.createElementNS(SVG_NS, etiqueta);
    Object.entries(atributos).forEach(([clave, valor]) => nodo.setAttribute(clave, valor));
    if (padre) padre.appendChild(nodo);
    return nodo;
}

function textoSVG(padre, x, y, texto, clase) {
    const nodo = nodoSVG("text", { x, y, class: clase, "text-anchor": "middle", "dominant-baseline": "central" }, padre);
    nodo.textContent = texto;
    return nodo;
}

function coordenadas(direccion, distancia, lateral = 21) {
    const { x, y } = sentidos[direccion];
    return { x: -x * distancia - y * lateral, y: -y * distancia + x * lateral };
}

function dibujarAuto(padre, direccion, indice = 0) {
    const grupo = nodoSVG("g", { class: "vehiculo-svg" }, padre);
    const cuerpo = nodoSVG("g", { transform: `rotate(${sentidos[direccion].giro})` }, grupo);
    const colores = ["#38bdf8", "#fbbf24", "#fb7185", "#a5b4fc", "#34d399", "#e2e8f0", "#f97316", "#c084fc"];
    nodoSVG("rect", { x: -7, y: -13, width: 14, height: 26, rx: 4, fill: colores[indice % colores.length], stroke: "#e2e8f0", "stroke-width": .8 }, cuerpo);
    nodoSVG("rect", { x: -5, y: -8, width: 10, height: 5, rx: 1.5, fill: "#dbeafe" }, cuerpo);
    nodoSVG("rect", { x: -5, y: 4, width: 10, height: 4, rx: 1.5, fill: "#172b40" }, cuerpo);
    return grupo;
}

function iniciarMapaSVG() {
    if (svgMapa) return;
    mapaRed.replaceChildren();
    svgMapa = nodoSVG("svg", { viewBox: "0 0 1200 900", class: "mapa-svg", role: "img", "aria-label": "Red urbana de nueve intersecciones" }, mapaRed);
    nodoSVG("rect", { width: 1200, height: 900, fill: "#253b38" }, svgMapa);

    // Manzanas y edificios, separados de las avenidas.
    for (let fila = 0; fila < 2; fila++) {
        for (let col = 0; col < 2; col++) {
            const x = centrosX[col] + 61;
            const y = centrosY[fila] + 61;
            nodoSVG("rect", { x, y, width: 278, height: 178, rx: 9, fill: "#314b45", stroke: "#577069", "stroke-width": 2 }, svgMapa);
            for (let i = 0; i < 3; i++) {
                nodoSVG("rect", { x: x + 17 + i * 83, y: y + 18, width: 64, height: 58, rx: 4, fill: "#405b57", stroke: "#607770" }, svgMapa);
                nodoSVG("rect", { x: x + 17 + i * 83, y: y + 100, width: 64, height: 58, rx: 4, fill: "#405b57", stroke: "#607770" }, svgMapa);
            }
        }
    }
    // Una misma geometría para asfalto, carriles e intersecciones.
    centrosX.forEach(x => nodoSVG("rect", { x: x - 48, y: 0, width: 96, height: 900, fill: "#394653", stroke: "#697681", "stroke-width": 2 }, svgMapa));
    centrosY.forEach(y => nodoSVG("rect", { x: 0, y: y - 48, width: 1200, height: 96, fill: "#394653", stroke: "#697681", "stroke-width": 2 }, svgMapa));
    centrosX.forEach(x => nodoSVG("line", { x1: x, y1: 0, x2: x, y2: 900, class: "linea-carril" }, svgMapa));
    centrosY.forEach(y => nodoSVG("line", { x1: 0, y1: y, x2: 1200, y2: y, class: "linea-carril" }, svgMapa));
    centrosY.forEach((y, fila) => centrosX.forEach((x, col) => {
        const nombre = `I${fila + 1}${col + 1}`;
        const grupo = nodoSVG("g", { class: "cruce", "data-interseccion": nombre, transform: `translate(${x} ${y})`, tabindex: 0, role: "button", "aria-label": `Seleccionar intersección ${nombre}` }, svgMapa);
        nodoSVG("rect", { x: -49, y: -49, width: 98, height: 98, fill: "#394653", class: "superficie-cruce" }, grupo);
        const seleccion = nodoSVG("rect", { x: -47, y: -47, width: 94, height: 94, rx: 4, class: "seleccion-svg" }, grupo);
        const carriles = {};
        direcciones.forEach(direccion => {
            const { giro } = sentidos[direccion];
            const p = coordenadas(direccion, 51);
            nodoSVG("line", { x1: -17, y1: 0, x2: 17, y2: 0, transform: `translate(${p.x} ${p.y}) rotate(${giro})`, class: "linea-alto-svg" }, grupo);
            const luz = coordenadas(direccion, 52, 41);
            const semaforo = nodoSVG("circle", { cx: luz.x, cy: luz.y, r: 7, class: "luz-svg" }, grupo);
            const cola = nodoSVG("g", { class: "cola-svg" }, grupo);
            const marca = coordenadas(direccion, 88, 40);
            const incidente = textoSVG(grupo, marca.x, marca.y, "!", "incidente-svg");
            incidente.setAttribute("visibility", "hidden");
            carriles[direccion] = { cola, semaforo, incidente, autos: [], anterior: 0 };
        });
        // Etiquetas fuera de la zona de circulación.
        const etiqueta = nodoSVG("g", { transform: "translate(59 -66)", class: "etiqueta-svg" }, grupo);
        nodoSVG("rect", { x: 0, y: -14, width: 100, height: 29, rx: 6, class: "placa-svg" }, etiqueta);
        textoSVG(etiqueta, 23, 0, nombre, "nombre-svg");
        const contador = textoSVG(etiqueta, 74, 0, "0", "contador-svg");
        const emergencia = textoSVG(grupo, -71, -67, "+", "emergencia-svg");
        emergencia.setAttribute("visibility", "hidden");
        nodoSVG("title", {}, grupo).textContent = nombre;
        grupo.addEventListener("keydown", evento => {
            if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); grupo.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
        });
        crucesSVG.set(nombre, { grupo, seleccion, contador, emergencia, carriles, x, y });
    }));
    capaMovimiento = nodoSVG("g", { class: "movimiento-svg", "pointer-events": "none" }, svgMapa);
}

// Cada movimiento se dibuja a partir del evento calculado por el backend.
let revisionMapa = null;
let generacionAnimacion = 0;
let animandoTurno = false;
let selectorVelocidad = null;

function prepararVelocidad() {
    const contenedor = document.querySelector('.botones-control');
    if (!contenedor || selectorVelocidad) return;
    const etiqueta = document.createElement('label');
    etiqueta.className = 'control-velocidad';
    etiqueta.textContent = 'Velocidad: ';
    selectorVelocidad = document.createElement('select');
    selectorVelocidad.setAttribute('aria-label', 'Velocidad de simulación');
    selectorVelocidad.innerHTML = '<option value="5">Lenta (5 s)</option><option value="3" selected>Normal (3 s)</option><option value="1.5">Rápida (1.5 s)</option>';
    etiqueta.appendChild(selectorVelocidad);
    contenedor.appendChild(etiqueta);
    selectorVelocidad.addEventListener('change', async () => {
        try {
            await consultarAPI('/api/velocidad', 'POST', { segundos: Number(selectorVelocidad.value) });
            await actualizarEstado();
        } catch (error) {
            mostrarMensaje(error.message, true);
            selectorVelocidad.value = String(estadoActual?.intervalo ?? 3);
        }
    });
}

function dibujarCola(nombre, direccion, cantidad, ids = []) {
    const carril = crucesSVG.get(nombre).carriles[direccion];
    const objetivo = Math.min(3, Math.max(0, Number(cantidad) || 0));
    // Conservar cada ID y color al pasar de un tramo al siguiente.
    const anteriores = new Map(carril.autos.map(a => [a.dataset.vehiculo, a]));
    const nuevos = [];
    for (let i = 0; i < objetivo; i++) {
        const id = String(ids[i] ?? `cola-${i}`);
        let auto = anteriores.get(id);
        if (auto) anteriores.delete(id);
        else {
            auto = dibujarAuto(carril.cola, direccion, Number(ids[i] ?? i));
            auto.dataset.vehiculo = id;
            nodoSVG('title', {}, auto).textContent = `Vehículo ${id}`;
        }
        const p = coordenadas(direccion, 65 + i * 29);
        auto.setAttribute('transform', `translate(${p.x} ${p.y})`);
        nuevos.push(auto);
    }
    anteriores.forEach(a => a.remove());
    carril.autos = nuevos;
}

function puntoGlobal(cruce, direccion, distancia, lateral = 21) {
    const p = coordenadas(direccion, distancia, lateral);
    return { x: cruce.x + p.x, y: cruce.y + p.y };
}
function puntoBorde(cruce, direccion, entrada) {
    const s = sentidos[direccion];
    const p = puntoGlobal(cruce, direccion, 0);
    const factor = entrada ? -1 : 1;
    if (s.x !== 0) p.x = s.x * factor > 0 ? 1215 : -15;
    else p.y = s.y * factor > 0 ? 915 : -15;
    return p;
}
function xy(p) { return `${p.x} ${p.y}`; }
function dibujarPrioritario(padre, direccion, tipo) {
    const g = nodoSVG('g', { class: 'vehiculo-svg prioritario-svg' }, padre);
    const cuerpo = nodoSVG('g', { transform: `rotate(${sentidos[direccion].giro})` }, g);
    const color = tipo === 'bomberos' ? '#ef4444' : tipo === 'policia' || tipo === 'policía' ? '#2563eb' : '#f8fafc';
    nodoSVG('rect', { x: -10, y: -16, width: 20, height: 32, rx: 4, fill: color, stroke: '#fff', 'stroke-width': 1.4 }, cuerpo);
    nodoSVG('rect', { x: -7, y: -12, width: 14, height: 6, rx: 2, fill: '#334155' }, cuerpo);
    nodoSVG('path', { d: 'M -5 3 H 5 M 0 -2 V 8', stroke: color === '#f8fafc' ? '#dc2626' : '#fff', 'stroke-width': 3 }, cuerpo);
    nodoSVG('rect', { x: -8, y: -3, width: 7, height: 3, fill: '#38bdf8', class: 'sirena-svg' }, cuerpo);
    nodoSVG('rect', { x: 1, y: -3, width: 7, height: 3, fill: '#fb7185', class: 'sirena-svg alterna' }, cuerpo);
    return g;
}

function animarTrayecto(trayecto, direccion, duracion, retraso, indice, tipo = null) {
    const generacion = generacionAnimacion;
    setTimeout(() => {
        if (generacion !== generacionAnimacion) return;
        const ruta = nodoSVG('path', { d: trayecto, fill: 'none', stroke: 'none' }, capaMovimiento);
        const auto = tipo ? dibujarPrioritario(capaMovimiento, direccion, tipo) : dibujarAuto(capaMovimiento, direccion, indice);
        // El grupo interior conserva su orientación base; el exterior gira con la trayectoria.
        const longitud = ruta.getTotalLength();
        let inicio = null;
        function cuadro(ahora) {
            if (generacion !== generacionAnimacion) { auto.remove(); ruta.remove(); return; }
            if (inicio === null) inicio = ahora;
            const avance = Math.min(1, (ahora - inicio) / Math.max(100, duracion));
            const distancia = avance * longitud;
            const p = ruta.getPointAtLength(distancia);
            const a = ruta.getPointAtLength(Math.max(0, distancia - 1));
            const b = ruta.getPointAtLength(Math.min(longitud, distancia + 1));
            const angulo = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90 - sentidos[direccion].giro;
            auto.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angulo})`);
            if (avance < 1) requestAnimationFrame(cuadro);
            else { auto.remove(); ruta.remove(); }
        }
        requestAnimationFrame(cuadro);
    }, retraso);
}

function trayectoriaMovimiento(m, indice, id) {
    const origen = crucesSVG.get(m.origen);
    const destino = crucesSVG.get(m.destino);
    if (!origen || !sentidos[m.entrada] || !sentidos[m.direccion]) return null;
    const inicio = puntoGlobal(origen, m.entrada, 65 + 29 * indice);
    const entrada = puntoGlobal(origen, m.entrada, 45);
    const salida = puntoGlobal(origen, m.direccion, -48);
    const idsDestino = estadoActual?.red?.[m.destino]?.vehiculos_visuales?.[m.direccion] || [];
    const posicion = Math.max(0, idsDestino.indexOf(id));
    const final = destino ? puntoGlobal(destino, m.direccion, 65 + 29 * Math.min(3, posicion)) : puntoBorde(origen, m.direccion, false);
    // Curva suave para los giros; recta para continuar en la avenida.
    const centroEntrada = puntoGlobal(origen, m.entrada, 0);
    const centroSalida = puntoGlobal(origen, m.direccion, 0);
    return `M ${xy(inicio)} L ${xy(entrada)} C ${xy(centroEntrada)} ${xy(centroSalida)} ${xy(salida)} L ${xy(final)}`;
}

function mostrarColasFinales() {
    nombresIntersecciones.forEach(nombre => {
        const datos = estadoActual?.red?.[nombre];
        if (!datos) return;
        direcciones.forEach(d => dibujarCola(nombre, d, datos.colas?.[d] ?? 0, datos.vehiculos_visuales?.[d]));
    });
}

function detenerAnimaciones() {
    generacionAnimacion++;
    animandoTurno = false;
    capaMovimiento.replaceChildren();
}

function reduccionActual(nombre, direccion) {
    const datos = estadoActual?.red?.[nombre];
    const registro = (estadoActual?.incidentes || []).find(i => i.interseccion === nombre && i.direccion === direccion);
    const interno = datos?.estado_semaforo?.incidente?.[direccion];
    const otro = datos?.incidentes?.[direccion];
    const valor = v => typeof v === 'object' && v !== null ? (v.activo === false ? 0 : Number(v.carriles_reducidos) || 0) : Number(v) || 0;
    return Math.max(valor(registro), valor(interno), valor(otro));
}

function reproducirTurno() {
    detenerAnimaciones();
    animandoTurno = true;
    const generacion = generacionAnimacion;
    const resultados = estadoActual.resultados || {};
    const intervalo = (Number(estadoActual.intervalo) || 3) * 1000;
    const entradaMs = intervalo * .22;
    const inicioSalida = intervalo * .27;
    const trasladoMs = intervalo * .49;
    const cierreMs = intervalo * .86;
    const colasIntermedias = {};
    const idsIntermedios = {};
    nombresIntersecciones.forEach(nombre => {
        const r = resultados[nombre];
        const cruce = crucesSVG.get(nombre);
        if (!r || !cruce) return;
        colasIntermedias[nombre] = {};
        idsIntermedios[nombre] = {};
        direcciones.forEach(d => {
            const previa = Number(r.colas_anteriores?.[d] || 0);
            const entrada = Number(r.llegadas?.[d] || 0);
            const anteriores = r.ids_anteriores?.[d] || [];
            const nuevos = r.ids_llegadas?.[d] || [];
            dibujarCola(nombre, d, previa, anteriores);
            colasIntermedias[nombre][d] = previa + entrada;
            idsIntermedios[nombre][d] = anteriores.concat(nuevos);
            if (entrada > 0 && previa < 3) {
                const borde = puntoBorde(cruce, d, true);
                const fin = puntoGlobal(cruce, d, 65 + 29 * Math.min(2, previa));
                animarTrayecto(`M ${xy(borde)} L ${xy(fin)}`, d, entradaMs, 0, nuevos[0] ?? previa);
            }
        });
    });
    setTimeout(() => {
        if (generacion !== generacionAnimacion) return;
        for (const [nombre, colas] of Object.entries(colasIntermedias)) {
            direcciones.forEach(d => dibujarCola(nombre, d, colas[d], idsIntermedios[nombre][d]));
        }
    }, entradaMs);
    setTimeout(() => {
        if (generacion !== generacionAnimacion) return;
        Object.entries(resultados).forEach(([nombre, r]) => {
            let indice = 0;
            (r.movimientos || []).forEach(m => {
                for (let i = 0; i < m.cantidad; i++) {
                    const n = indice++;
                    const id = m.ids?.[i] ?? n;
                    const ruta = trayectoriaMovimiento(m, n, id);
                    if (ruta) animarTrayecto(ruta, m.entrada, trasladoMs, n * intervalo * .035, id);
                }
            });
            if (r.direccion_verde && colasIntermedias[nombre]) {
                const d = r.direccion_verde;
                dibujarCola(nombre, d, colasIntermedias[nombre][d] - (r.vehiculos_atendidos || 0), idsIntermedios[nombre][d].slice(r.vehiculos_atendidos || 0));
            }
            const m = r.movimiento_emergencia;
            if (m && crucesSVG.has(m.destino) && sentidos[m.direccion]) {
                const a = crucesSVG.get(m.origen), b = crucesSVG.get(m.destino);
                const reduccion = Math.max(reduccionActual(m.origen, m.direccion), reduccionActual(m.destino, m.direccion));
                // Si el cierre se registró después del turno, no animar un trayecto ya concluido sobre la nueva barrera.
                if (reduccion >= 3) return;
                const lateral = reduccion > 0 ? 34 : 21;
                const salida = puntoGlobal(a, m.direccion, 0, lateral);
                const llegada = puntoGlobal(b, m.direccion, 0, lateral);
                const ruta = `M ${xy(salida)} L ${xy(llegada)}`;
                animarTrayecto(ruta, m.direccion, trasladoMs, 0, 0, m.tipo || 'ambulancia');
            }
        });
    }, inicioSalida);
    setTimeout(() => {
        if (generacion !== generacionAnimacion) return;
        animandoTurno = false;
        mostrarColasFinales();
        actualizarMapa();
    }, cierreMs);
}

function dibujarBarrera(carril, direccion, reduccion) {
    if (!carril.barrera) {
        const padre = carril.incidente.parentNode;
        const p = coordenadas(direccion, 58);
        carril.barrera = nodoSVG('g', { transform: `translate(${p.x} ${p.y}) rotate(${sentidos[direccion].giro})`, class: 'barrera-svg', 'pointer-events': 'none' }, padre);
        for (let i = 0; i < 3; i++) {
            const x = -17 + i * 12;
            const g = nodoSVG('g', { 'data-bloqueo': i + 1 }, carril.barrera);
            nodoSVG('rect', { x, y: -5, width: 10, height: 10, rx: 1, fill: '#f97316', stroke: '#fff', 'stroke-width': 1 }, g);
            nodoSVG('path', { d: `M ${x+1} 4 L ${x+8} -4`, stroke: '#fff', 'stroke-width': 2 }, g);
        }
    }
    [...carril.barrera.children].forEach((g, i) => g.setAttribute('visibility', i < reduccion ? 'visible' : 'hidden'));
    carril.incidente.setAttribute('visibility', reduccion > 0 ? 'visible' : 'hidden');
    carril.incidente.textContent = reduccion === 3 ? '×' : reduccion > 0 ? `-${reduccion}` : '';
}

function actualizarMapa() {
    if (!estadoActual?.red || !mapaRed) return;
    iniciarMapaSVG();
    prepararVelocidad();
    if (selectorVelocidad && document.activeElement !== selectorVelocidad) selectorVelocidad.value = String(estadoActual.intervalo ?? 3);
    const turno = Number(estadoActual.turno ?? estadoActual.estadisticas?.turnos ?? 0);
    const reinicio = revisionMapa !== null && revisionMapa !== estadoActual.reinicio || turnoMapa !== null && turno < turnoMapa;
    const nuevoTurno = !reinicio && turnoMapa !== null && turno > turnoMapa;
    const firma = JSON.stringify(nombresIntersecciones.map(n => direcciones.map(d => reduccionActual(n, d))));
    // Un incidente nuevo invalida una animación que todavía se está reproduciendo.
    if (reinicio || (firmaIncidentesMapa !== null && firma !== firmaIncidentesMapa && animandoTurno)) detenerAnimaciones();
    firmaIncidentesMapa = firma;
    revisionMapa = estadoActual.reinicio;
    turnoMapa = turno;
    const incidentes = Array.isArray(estadoActual.incidentes) ? estadoActual.incidentes : [];
    const emergencias = Array.isArray(estadoActual.emergencias) ? estadoActual.emergencias : [];
    nombresIntersecciones.forEach(nombre => {
        const datos = estadoActual.red[nombre], cruce = crucesSVG.get(nombre);
        if (!datos || !cruce) return;
        const colas = datos.colas || {};
        const verde = datos.estado_semaforo?.direccion;
        const total = direcciones.reduce((suma, d) => suma + (Number(colas[d]) || 0), 0);
        cruce.grupo.classList.toggle('seleccionado', nombre === interseccionSeleccionada);
        cruce.grupo.classList.toggle('moderado', total >= 5 && total < 10);
        cruce.grupo.classList.toggle('congestionado', total >= 10);
        cruce.contador.textContent = total;
        cruce.grupo.querySelector('title').textContent = `${nombre} | ${total} vehículos | Verde: ${verde || 'ninguno'} | ${direcciones.map(d => `${d}: ${colas[d] ?? 0}`).join(' | ')}`;
        direcciones.forEach(d => {
            const carril = cruce.carriles[d];
            const reduccion = reduccionActual(nombre, d);
            carril.semaforo.classList.toggle('verde', verde === d);
            dibujarBarrera(carril, d, reduccion);
            if (!nuevoTurno && !animandoTurno) dibujarCola(nombre, d, colas[d] ?? 0, datos.vehiculos_visuales?.[d]);
        });
        const e = emergencias.find(e => e.interseccion === nombre) || datos.estado_semaforo?.emergencia;
        const activa = Boolean(e?.activo);
        cruce.emergencia.setAttribute('visibility', activa ? 'visible' : 'hidden');
        if (!cruce.autoEmergencia) cruce.autoEmergencia = nodoSVG('g', { class: 'emergencia-estacionada', 'pointer-events': 'none' }, cruce.grupo);
        const clave = activa && sentidos[e.direccion] ? `${e.tipo}:${e.direccion}` : '';
        if (cruce.claveEmergencia !== clave) {
            cruce.autoEmergencia.replaceChildren();
            if (clave) {
                const p = coordenadas(e.direccion, 0, 21);
                const auto = dibujarPrioritario(cruce.autoEmergencia, e.direccion, e.tipo);
                auto.setAttribute('transform', `translate(${p.x} ${p.y})`);
            }
            cruce.claveEmergencia = clave;
        }
        const llegando = Object.values(estadoActual.resultados || {}).some(r => r.movimiento_emergencia?.destino === nombre);
        cruce.autoEmergencia.setAttribute('visibility', (nuevoTurno || animandoTurno) && llegando ? 'hidden' : 'visible');
    });
    if (nuevoTurno) reproducirTurno();
}


// ==========================================
// DETALLE DE INTERSECCIÓN
// ==========================================

function actualizarInterseccion() {
    if (!estadoActual?.red) return;

    const interseccion =
        estadoActual.red[interseccionSeleccionada];

    if (!interseccion) return;

    const colas = interseccion.colas || {};
    const direccionVerde =
        interseccion.estado_semaforo?.direccion;

    elemento("tituloDetalle").textContent =
        `Intersección ${interseccionSeleccionada}`;

    elemento("vehiculosNorte").textContent = colas.norte ?? 0;
    elemento("vehiculosSur").textContent = colas.sur ?? 0;
    elemento("vehiculosEste").textContent = colas.este ?? 0;
    elemento("vehiculosOeste").textContent = colas.oeste ?? 0;

    elemento("direccionVerde").textContent =
        direccionVerde ? direccionVerde.toUpperCase() : "--";

    direcciones.forEach(direccion => {
        const id = "semaforo" +
            direccion.charAt(0).toUpperCase() +
            direccion.slice(1);

        const semaforo = elemento(id);

        if (!semaforo) return;

        const activo = direccionVerde === direccion;

        semaforo.textContent = activo ? "● Verde" : "● Rojo";
        semaforo.classList.toggle("verde-texto", activo);
    });

    const totalVehiculos = Object.values(estadoActual.red).reduce(
        (suma, cruce) => {
            return suma + Object.values(cruce.colas || {}).reduce(
                (subtotal, cantidad) =>
                    subtotal + Number(cantidad || 0),
                0
            );
        },
        0
    );

    elemento("totalVehiculos").textContent = totalVehiculos;
}


// ==========================================
// ESTADÍSTICAS
// ==========================================

function actualizarEstadisticas() {
    if (!estadoActual?.estadisticas) return;

    const e = estadoActual.estadisticas;

    elemento("totalTurnos").textContent = e.turnos ?? 0;

    elemento("vehiculosAtendidos").textContent =
        e.vehiculos_atendidos ?? 0;

    elemento("vehiculosTransferidos").textContent =
        e.vehiculos_transferidos ?? 0;

    elemento("vehiculosSalieron").textContent =
        e.vehiculos_salieron ?? 0;

    elemento("tiempoEspera").textContent =
        `${e.tiempo_espera_promedio ?? 0} turnos`;

    elemento("colaMaxima").textContent =
        e.cola_maxima ?? 0;

    elemento("mayorCongestion").textContent =
        e.interseccion_mayor_congestion ?? "--";
}


// ==========================================
// TABLA DE CONGESTIÓN
// ==========================================

function actualizarTablaCongestion() {
    const tabla = elemento("tablaCongestion");

    if (!estadoActual?.red || !tabla) return;

    const congestion =
        estadoActual.estadisticas?.congestion_por_interseccion || {};

    tabla.innerHTML = Object.keys(estadoActual.red)
        .sort()
        .map(nombre => {
            const datos = congestion[nombre] || {};

            return `
                <tr>
                    <td>${nombre}</td>
                    <td>${datos.cola_maxima ?? 0}</td>
                    <td>${Number(datos.cola_promedio ?? 0).toFixed(2)}</td>
                </tr>
            `;
        })
        .join("");
}


// ==========================================
// ALERTAS
// ==========================================

function actualizarAlertas() {
    if (!listaAlertas) return;

    const alertas = estadoActual?.alertas || [];

    if (!alertas.length) {
        listaAlertas.innerHTML =
            '<p class="mensaje-vacio">No hay alertas registradas.</p>';
        return;
    }

    listaAlertas.innerHTML = alertas.map(a => `
        <div class="evento">
            <strong>${a.tipo || "ALERTA"}</strong>
            <br>
            ${a.mensaje || ""}
            <br>
            Intersección: ${a.interseccion || "--"}
            <br>
            <small>Turno: ${a.turno ?? "--"} | ${a.hora || ""}</small>
        </div>
    `).join("");
}


// ==========================================
// EMERGENCIAS ACTIVAS
// ==========================================

function actualizarEmergencias() {
    if (!listaPrioritarios) return;

    const emergencias = estadoActual?.emergencias || [];

    if (!emergencias.length) {
        listaPrioritarios.innerHTML =
            '<p class="mensaje-vacio">No hay vehículos prioritarios registrados.</p>';
        return;
    }

    listaPrioritarios.innerHTML = emergencias.map(e => `
        <div class="evento">
            <strong>${String(e.tipo || "Emergencia").toUpperCase()}</strong>
            <br>
            Ubicación: ${e.interseccion || "--"}
            <br>
            Destino: ${e.destino || "--"}
            <br>
            Ruta: ${e.esperando_ruta ? "Sin ruta disponible: vehículo detenido" : (e.ruta || []).join(" → ")}
            <button
                type="button"
                data-eliminar-emergencia="${e.interseccion}"
            >
                Eliminar emergencia
            </button>
        </div>
    `).join("");
}


// ==========================================
// INCIDENTES ACTIVOS
// ==========================================

function actualizarIncidentes() {
    if (!listaIncidentes) return;

    const incidentes = estadoActual?.incidentes || [];

    if (!incidentes.length) {
        listaIncidentes.innerHTML =
            '<p class="mensaje-vacio">No hay incidentes registrados.</p>';
        return;
    }

    listaIncidentes.innerHTML = incidentes.map(i => `
        <div class="evento">
            <strong>${i.interseccion}</strong>
            <br>
            Dirección: ${i.direccion}
            <br>
            Carriles reducidos: ${i.carriles_reducidos}
            <button
                type="button"
                data-eliminar-incidente="${i.interseccion}"
                data-direccion="${i.direccion}"
            >
                Eliminar incidente
            </button>
        </div>
    `).join("");
}


// ==========================================
// ACTUALIZAR INTERFAZ COMPLETA
// ==========================================

async function actualizarEstado() {
    if (actualizacionEnCurso) return;

    actualizacionEnCurso = true;

    try {
        estadoActual = await obtenerEstadoAPI();

        actualizarIndicador(estadoActual.activa);
        actualizarMapa();
        actualizarInterseccion();
        actualizarEstadisticas();
        actualizarTablaCongestion();

        actualizarAlertas();
        actualizarEmergencias();
        actualizarIncidentes();

    } catch (error) {
        console.error("Error al consultar UrbanFlow:", error);

        if (estadoSimulacion) {
            estadoSimulacion.textContent = "Error de conexión";
        }

        if (indicador) {
            indicador.style.backgroundColor = "#ef4444";
            indicador.style.boxShadow = "0 0 10px #ef4444";
        }

    } finally {
        actualizacionEnCurso = false;
    }
}


// ==========================================
// CONTROLES DE SIMULACIÓN
// ==========================================

btnIniciar.addEventListener("click", async () => {
    try {
        await iniciarSimulacionAPI();
        await actualizarEstado();
    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


btnPausar.addEventListener("click", async () => {
    try {
        await pausarSimulacionAPI();
        await actualizarEstado();
    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


btnReiniciar.addEventListener("click", async () => {
    try {
        await reiniciarSimulacionAPI();
        await actualizarEstado();

        mostrarMensaje("Simulación reiniciada correctamente.");
    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


// ==========================================
// SELECCIONAR INTERSECCIÓN
// ==========================================

selectorInterseccion.addEventListener("change", () => {
    interseccionSeleccionada = selectorInterseccion.value;

    actualizarMapa();
    actualizarInterseccion();
});


mapaRed.addEventListener("click", evento => {
    const cruce = evento.target.closest(".cruce");

    if (!cruce) return;

    interseccionSeleccionada = cruce.dataset.interseccion;

    selectorInterseccion.value = interseccionSeleccionada;

    actualizarMapa();
    actualizarInterseccion();
});


// ==========================================
// REGISTRAR EMERGENCIA
// ==========================================

formEmergencia.addEventListener("submit", async evento => {
    evento.preventDefault();

    const origen = elemento("origenEmergencia").value;
    const destino = elemento("destinoEmergencia").value;
    const tipo = elemento("tipoEmergencia").value;

    try {
        const resultado = await registrarEmergenciaAPI(
            origen,
            destino,
            tipo
        );

        mostrarMensaje(
            `Emergencia registrada. Ruta: ${resultado.ruta.join(" → ")}`
        );

        await actualizarEstado();

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


// ==========================================
// REGISTRAR INCIDENTE
// ==========================================

formIncidente.addEventListener("submit", async evento => {
    evento.preventDefault();

    const interseccion =
        elemento("interseccionIncidente").value;

    const direccion =
        elemento("direccionIncidente").value;

    const reduccion =
        Number(elemento("reduccionIncidente").value);

    try {
        await registrarIncidenteAPI(
            interseccion,
            direccion,
            reduccion
        );

        mostrarMensaje(
            `Incidente registrado en ${interseccion}, dirección ${direccion}.`
        );

        await actualizarEstado();

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


// ==========================================
// ELIMINAR EMERGENCIAS E INCIDENTES
// ==========================================

listaPrioritarios.addEventListener("click", async evento => {
    const boton = evento.target.closest(
        "[data-eliminar-emergencia]"
    );

    if (!boton) return;

    const interseccion = boton.dataset.eliminarEmergencia;

    try {
        await eliminarEmergenciaAPI(interseccion);

        mostrarMensaje("Emergencia eliminada correctamente.");

        await actualizarEstado();

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


listaIncidentes.addEventListener("click", async evento => {
    const boton = evento.target.closest(
        "[data-eliminar-incidente]"
    );

    if (!boton) return;

    const interseccion = boton.dataset.eliminarIncidente;
    const direccion = boton.dataset.direccion;

    try {
        await eliminarIncidenteAPI(interseccion, direccion);

        mostrarMensaje("Incidente eliminado correctamente.");

        await actualizarEstado();

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
});


// ==========================================
// INICIO Y ACTUALIZACIÓN AUTOMÁTICA
// ==========================================

actualizarEstado();

setInterval(() => {
    actualizarEstado();
}, 250);
