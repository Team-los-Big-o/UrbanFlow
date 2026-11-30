import asyncio
import random
from datetime import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from backend.simulacion.red import crear_red, ejecutar_red
from backend.simulacion.emergencias import registrar_emergencia, eliminar_emergencia
from backend.simulacion.incidentes import crear_incidente, eliminar_incidente
from backend.estadisticas.comparacion import comparar_algoritmos
from backend.estadisticas.metricas import crear_estadisticas, actualizar_estadisticas, obtener_estadisticas

app = FastAPI(title="UrbanFlow API", description="API para el simulador de tráfico urbano", version="1.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

class EmergenciaRequest(BaseModel):
    origen: str
    destino: str
    tipo: str = "ambulancia"

class IncidenteRequest(BaseModel):
    interseccion: str
    direccion: str
    reduccion: int = 1

class VelocidadRequest(BaseModel):
    segundos: float

simulacion = {
    "activa": False, "turno": 0, "red": crear_red(),
    "estadisticas": crear_estadisticas(), "ultimo_resultado": {},
    "alertas": [], "intervalo": 3.0, "reinicio": 0,
    "proximo_turno": None
}

def registrar_alerta(tipo, mensaje, interseccion, direccion=None):
    simulacion["alertas"].insert(0, {
        "tipo": tipo, "mensaje": mensaje, "interseccion": interseccion,
        "direccion": direccion, "turno": simulacion["turno"],
        "hora": datetime.now().strftime("%H:%M:%S")
    })
    simulacion["alertas"] = simulacion["alertas"][:50]

def obtener_emergencias():
    emergencias = []
    for nombre, interseccion in simulacion["red"].items():
        emergencia = interseccion["estado_semaforo"].get("emergencia")
        if emergencia and emergencia.get("activo"):
            emergencias.append({**emergencia, "interseccion": nombre})
    return emergencias

def obtener_incidentes():
    incidentes = []
    for nombre, interseccion in simulacion["red"].items():
        for direccion, datos in interseccion.get("incidentes", {}).items():
            if datos.get("activo"):
                incidentes.append({"interseccion": nombre, "direccion": direccion,
                    "carriles_reducidos": datos["carriles_reducidos"], "activo": True})
    return incidentes

def generar_llegadas():
    # Las entradas externas están únicamente en los límites de la red.
    # Las direcciones indican el sentido de circulación, no la procedencia.
    llegadas = {}
    for nombre in simulacion["red"]:
        fila, columna = int(nombre[1]), int(nombre[2])
        llegadas[nombre] = {"norte": 0, "sur": 0, "este": 0, "oeste": 0}
        for direccion, entrada in (("sur", fila == 1), ("norte", fila == 3),
                                   ("este", columna == 1), ("oeste", columna == 3)):
            if entrada:
                llegadas[nombre][direccion] = int(random.random() < 0.35)
    return llegadas

def avanzar_simulacion():
    resultados = ejecutar_red(simulacion["red"], generar_llegadas())
    simulacion["turno"] += 1
    actualizar_estadisticas(simulacion["estadisticas"], resultados)
    simulacion["ultimo_resultado"] = resultados
    for nombre, resultado in resultados.items():
        if resultado.get("emergencia_llego_destino"):
            registrar_alerta("emergencia_completada", "Un vehículo de emergencia llegó a su destino", resultado.get("movimiento_emergencia", {}).get("destino", nombre))
        if resultado.get("emergencia_reencaminada"):
            registrar_alerta("emergencia_reencaminada", "Se recalculó la ruta de un vehículo de emergencia", nombre)
    return resultados

async def ciclo_simulacion():
    reloj = asyncio.get_running_loop()
    while True:
        if simulacion["activa"]:
            ahora = reloj.time()
            if simulacion["proximo_turno"] is None:
                simulacion["proximo_turno"] = ahora + simulacion["intervalo"]
            if ahora >= simulacion["proximo_turno"]:
                avanzar_simulacion()
                simulacion["proximo_turno"] = reloj.time() + simulacion["intervalo"]
        await asyncio.sleep(0.05)

@app.on_event("startup")
async def iniciar_ciclo():
    asyncio.create_task(ciclo_simulacion())

@app.post("/api/iniciar")
async def iniciar():
    if not simulacion["activa"]:
        simulacion["activa"] = True
        simulacion["proximo_turno"] = None
    return {"mensaje": "Simulación iniciada", "activa": True, "turno": simulacion["turno"]}

@app.post("/api/pausar")
async def pausar():
    simulacion["activa"] = False
    simulacion["proximo_turno"] = None
    return {"mensaje": "Simulación pausada", "activa": False, "turno": simulacion["turno"]}

@app.post("/api/reiniciar")
async def reiniciar():
    simulacion.update(activa=False, turno=0, red=crear_red(), estadisticas=crear_estadisticas(), ultimo_resultado={}, alertas=[], proximo_turno=None, reinicio=simulacion["reinicio"] + 1)
    return {"mensaje": "Simulación reiniciada", "activa": False, "turno": 0}

@app.post("/api/velocidad")
async def cambiar_velocidad(datos: VelocidadRequest):
    if datos.segundos not in (1.5, 3.0, 5.0):
        raise HTTPException(400, "Intervalo no válido")
    simulacion["intervalo"] = datos.segundos
    simulacion["proximo_turno"] = None
    return {"intervalo": simulacion["intervalo"]}

@app.get("/api/estado")
async def obtener_estado():
    return {"activa": simulacion["activa"], "turno": simulacion["turno"],
        "intervalo": simulacion["intervalo"], "reinicio": simulacion["reinicio"],
        "red": simulacion["red"], "resultados": simulacion["ultimo_resultado"],
        "estadisticas": obtener_estadisticas(simulacion["estadisticas"]),
        "emergencias": obtener_emergencias(), "incidentes": obtener_incidentes(), "alertas": simulacion["alertas"]}

@app.post("/api/emergencias")
async def crear_emergencia(datos: EmergenciaRequest):
    resultado = registrar_emergencia(simulacion["red"], datos.origen, datos.destino, datos.tipo.lower())
    if "error" in resultado:
        raise HTTPException(400, resultado["error"])
    registrar_alerta("emergencia", f"Se registró una emergencia de tipo {datos.tipo}", datos.origen)
    return resultado

@app.delete("/api/emergencias/{interseccion}")
async def borrar_emergencia(interseccion: str):
    resultado = eliminar_emergencia(simulacion["red"], interseccion)
    if "error" in resultado:
        raise HTTPException(404, resultado["error"])
    registrar_alerta("emergencia_eliminada", "Se eliminó una emergencia activa", interseccion)
    return resultado

@app.post("/api/incidentes")
async def registrar_incidente(datos: IncidenteRequest):
    if datos.reduccion not in (1, 2, 3):
        raise HTTPException(400, "La reducción debe ser de 1 a 3 carriles")
    resultado = crear_incidente(simulacion["red"], datos.interseccion, datos.direccion, datos.reduccion)
    if "error" in resultado:
        raise HTTPException(400, resultado["error"])
    registrar_alerta("incidente", f"Se redujeron {datos.reduccion} carril(es)", datos.interseccion, datos.direccion)
    return resultado

@app.delete("/api/incidentes/{interseccion}/{direccion}")
async def borrar_incidente(interseccion: str, direccion: str):
    resultado = eliminar_incidente(simulacion["red"], interseccion, direccion)
    if "error" in resultado:
        raise HTTPException(404, resultado["error"])
    registrar_alerta("incidente_eliminado", "Se restablecieron los carriles afectados", interseccion, direccion)
    return resultado

@app.get("/")
async def inicio():
    return {"mensaje": "UrbanFlow API funcionando", "documentacion": "/docs", "estado": "/api/estado"}


@app.get("/api/comparacion")
def obtener_comparacion():
    # Experimento independiente: no modifica la simulación urbana en vivo.
    return comparar_algoritmos()
