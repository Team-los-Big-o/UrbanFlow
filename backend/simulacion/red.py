from itertools import count

from backend.simulacion.motor import ejecutar_turno
from backend.simulacion.rutas import buscar_ruta
from backend.simulacion.emergencias import obtener_direccion


# Identificadores auxiliares para seguir vehículos sin cambiar el algoritmo de colas.
_ids_vehiculos = count(1)

def nuevos_ids(cantidad):
    return [next(_ids_vehiculos) for _ in range(max(0, int(cantidad)))]


def crear_interseccion():
    return {
        "colas": {"norte": 0, "sur": 0, "este": 0, "oeste": 0},
        "tiempos": {"norte": 0, "sur": 0, "este": 0, "oeste": 0},
        "vehiculos_visuales": {"norte": [], "sur": [], "este": [], "oeste": []},
        "estado_semaforo": {"direccion": None, "tiempo_verde": 0, "incidente": {}}
    }


def crear_red():
    return {f"I{fila}{columna}": crear_interseccion()
            for fila in range(1, 4) for columna in range(1, 4)}


def obtener_destino(nombre, direccion):
    fila, columna = int(nombre[1]), int(nombre[2])
    if direccion == "norte": fila -= 1
    elif direccion == "sur": fila += 1
    elif direccion == "este": columna += 1
    elif direccion == "oeste": columna -= 1
    if 1 <= fila <= 3 and 1 <= columna <= 3:
        return f"I{fila}{columna}"
    return None


def distribuir_vehiculos(direccion, cantidad):
    derecho = round(cantidad * 0.60)
    izquierda = round(cantidad * 0.20)
    derecha = cantidad - derecho - izquierda
    movimientos = {
        "norte": ("norte", "oeste", "este"),
        "sur": ("sur", "este", "oeste"),
        "este": ("este", "norte", "sur"),
        "oeste": ("oeste", "sur", "norte")
    }
    return list(zip(movimientos[direccion], (derecho, izquierda, derecha)))


def ejecutar_red(red, llegadas):
    resultados = {}
    movimientos = []
    for nombre, interseccion in red.items():
        estado = interseccion["estado_semaforo"]
        emergencia = estado.get("emergencia")
        reencaminada = False
        espera_ruta = False
        if emergencia and emergencia.get("activo"):
            destino = emergencia.get("destino")
            ruta_restante = emergencia.get("ruta", [])[emergencia.get("indice", 0):]
            nueva_ruta = buscar_ruta(red, nombre, destino)
            emergencia["esperando_ruta"] = not bool(nueva_ruta.get("ruta"))
            espera_ruta = emergencia["esperando_ruta"]
            if nueva_ruta.get("ruta"):
                ruta_calculada = nueva_ruta["ruta"]
                if ruta_calculada != ruta_restante and len(ruta_calculada) >= 2:
                    emergencia["ruta"] = ruta_calculada
                    emergencia["indice"] = 0
                    emergencia["direccion"] = obtener_direccion(ruta_calculada[0], ruta_calculada[1])
                    reencaminada = True

        # Datos previos y entradas reales: no alteran la decisión del motor.
        colas_anteriores = interseccion["colas"].copy()
        entradas = llegadas.get(nombre, {}).copy()
        ids = interseccion.setdefault("vehiculos_visuales", {})
        # Si una prueba modifica las colas directamente, sincronizar los identificadores.
        for d, cantidad in colas_anteriores.items():
            lista = ids.setdefault(d, [])
            if len(lista) > cantidad:
                del lista[cantidad:]
            lista.extend(nuevos_ids(cantidad - len(lista)))
        ids_anteriores = {d: lista.copy() for d, lista in ids.items()}
        ids_llegadas = {d: nuevos_ids(entradas.get(d, 0)) for d in colas_anteriores}
        for d, nuevos in ids_llegadas.items():
            ids[d].extend(nuevos)
        # Si no hay ruta, conservar la emergencia detenida sin forzar el semáforo.
        # El tráfico normal puede seguir utilizando las demás direcciones.
        if espera_ruta:
            estado.pop("emergencia", None)
        try:
            resultado = ejecutar_turno(interseccion["colas"], entradas, interseccion["tiempos"], estado,
                                       capacidad=3, minimo=2, maximo=5)
        finally:
            if espera_ruta:
                estado["emergencia"] = emergencia
        resultado["emergencia_esperando_ruta"] = espera_ruta
        resultados[nombre] = resultado
        resultado["colas_anteriores"] = colas_anteriores
        resultado["llegadas"] = entradas
        resultado["ids_anteriores"] = ids_anteriores
        resultado["ids_llegadas"] = ids_llegadas
        resultado["movimientos"] = []
        resultado["emergencia_reencaminada"] = reencaminada
        if emergencia and emergencia.get("activo"):
            resultado["ruta_emergencia"] = emergencia.get("ruta")
        atendidos = resultado["vehiculos_atendidos"]
        direccion = resultado["direccion_verde"]
        resultado["vehiculos_transferidos"] = 0
        resultado["vehiculos_salieron"] = 0
        if atendidos > 0:
            atendidos_ids = ids[direccion][:atendidos]
            del ids[direccion][:atendidos]
            offset = 0
            for movimiento, cantidad in distribuir_vehiculos(direccion, atendidos):
                if cantidad == 0:
                    continue
                destino = obtener_destino(nombre, movimiento)
                ids_movimiento = atendidos_ids[offset:offset + cantidad]
                offset += cantidad
                evento = {"origen": nombre, "destino": destino,
                          "entrada": direccion, "direccion": movimiento, "cantidad": cantidad,
                          "ids": ids_movimiento}
                resultado["movimientos"].append(evento)
                if destino is None:
                    resultado["vehiculos_salieron"] += cantidad
                else:
                    movimientos.append((nombre, destino, movimiento, cantidad, ids_movimiento))
                    resultado["vehiculos_transferidos"] += cantidad

    # Transferencias simultáneas después de evaluar todos los cruces.
    for origen, destino, direccion, cantidad, ids_movimiento in movimientos:
        red[destino]["colas"][direccion] += cantidad
        red[destino]["vehiculos_visuales"][direccion].extend(ids_movimiento)

    for nombre, resultado in resultados.items():
        if resultado["vehiculos_emergencia_atendidos"] <= 0:
            continue
        emergencia = resultado["datos_emergencia"]
        ruta = emergencia["ruta"]
        nuevo_indice = emergencia["indice"] + 1
        if nuevo_indice >= len(ruta):
            resultado["emergencia_llego_destino"] = True
            continue
        siguiente = ruta[nuevo_indice]
        completo = nuevo_indice >= len(ruta) - 1
        resultado["movimiento_emergencia"] = {
            "origen": nombre, "destino": siguiente,
            "direccion": obtener_direccion(nombre, siguiente),
            "tipo": emergencia.get("tipo", "ambulancia"), "completada": completo,
            "ruta": ruta
        }
        if completo:
            resultado["emergencia_llego_destino"] = True
            continue
        despues = ruta[nuevo_indice + 1]
        red[siguiente]["estado_semaforo"]["emergencia"] = {
            **emergencia, "direccion": obtener_direccion(siguiente, despues), "indice": nuevo_indice
        }
        resultado["emergencia_transferida"] = True
        resultado["siguiente_interseccion"] = siguiente

    for nombre in red:
        resultados[nombre]["colas"] = red[nombre]["colas"].copy()
    return resultados

