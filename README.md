# UrbanFlow

## Descripción

UrbanFlow es un simulador inteligente de tráfico urbano
desarrollado como proyecto final de la materia de
Análisis de Algoritmos.

El sistema permite simular, controlar y optimizar el flujo
vehicular en una red de nueve intersecciones semaforizadas,
mediante algoritmos adaptativos, gestión de incidentes
viales y priorización de vehículos de emergencia.

## Objetivo

Analizar y comparar el comportamiento de un sistema de
semáforos adaptativos frente a un sistema de ciclo fijo,
evaluando su impacto en la congestión vehicular y los
tiempos de espera.

## Características

- Simulación de una red urbana de 3x3 intersecciones.
- Control adaptativo de semáforos.
- Representación gráfica del tráfico vehicular.
- Animación de movimientos entre intersecciones.
- Control de velocidad de simulación.
- Inicio, pausa y reinicio de la simulación.
- Registro y eliminación de incidentes viales.
- Reducción y bloqueo de carriles.
- Priorización de ambulancias, policías y bomberos.
- Cálculo de rutas alternativas ante bloqueos.
- Estadísticas de tráfico en tiempo real.
- Comparación experimental de algoritmos.

## Algoritmos implementados

### Estrategia voraz (Greedy)

Selecciona la dirección que requiere mayor atención
considerando la cantidad de vehículos acumulados y
sus tiempos de espera.

### Búsqueda en anchura (BFS)

Permite encontrar rutas para vehículos prioritarios
dentro de la red de intersecciones, evitando tramos
completamente bloqueados.

Complejidad temporal: O(V + E).

### Semáforos de ciclo fijo

Utiliza una secuencia predeterminada de direcciones
con tiempos constantes de luz verde.

Se utiliza como referencia para evaluar el rendimiento
del algoritmo adaptativo.

## Tecnologías utilizadas

### Backend

- Python 3.11
- FastAPI
- Uvicorn
- Pydantic

### Frontend

- HTML5
- CSS3
- JavaScript
- SVG
- API REST
- JSON

### Herramientas de desarrollo

- Visual Studio Code
- Git
- GitHub

## Arquitectura

El proyecto utiliza una arquitectura cliente-servidor.

El backend ejecuta los algoritmos, administra el estado
de la simulación y proporciona información mediante
una API REST.

El frontend consulta la API y representa visualmente
el comportamiento de la red vehicular.

## Estructura del proyecto

UrbanFlow/
├── backend/
│   ├── algoritmos/
│   │   └── semaforos.py
│   ├── estadisticas/
│   │   ├── comparacion.py
│   │   └── metricas.py
│   ├── rutas/
│   ├── simulacion/
│   │   ├── controlador.py
│   │   ├── emergencias.py
│   │   ├── incidentes.py
│   │   ├── motor.py
│   │   ├── red.py
│   │   ├── rutas.py
│   │   ├── tiempos.py
│   │   └── vehiculos.py
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── api.js
│   │   ├── app.js
│   │   └── comparacion.js
│   └── index.html
├── .gitignore
└── README.md

## Requisitos

- Python 3.11.
- Navegador web.
- Git (opcional).
- Visual Studio Code (opcional).

## Instalación

Abrir una terminal desde la carpeta raíz del proyecto.

Instalar las dependencias:

```powershell
py -3.11 -m pip install -r backend/requirements.txt
```

## Ejecución

### 1. Iniciar el backend

```powershell
py -3.11 -m uvicorn backend.main:app --reload
```

El servidor estará disponible en:

http://127.0.0.1:8000

La documentación interactiva de la API estará
disponible en:

http://127.0.0.1:8000/docs

### 2. Iniciar el frontend

Abrir una segunda terminal desde la raíz del proyecto
y ejecutar:

```powershell
py -3.11 -m http.server 5500 --directory frontend
```

Abrir en el navegador:

http://127.0.0.1:5500

También es posible utilizar la extensión Live Server
de Visual Studio Code.

## Comparación de algoritmos

El sistema permite realizar experimentos bajo tres
escenarios de tráfico:

- Tráfico bajo.
- Tráfico medio.
- Tráfico alto.

Condiciones experimentales:

- 36 turnos por simulación.
- 10 repeticiones por escenario.
- Capacidad de 3 vehículos por turno.
- Mismas condiciones de llegada para ambos algoritmos.

Indicadores evaluados:

- Vehículos registrados.
- Vehículos atendidos.
- Vehículos pendientes.
- Tiempo promedio de espera.
- Cola máxima.
- Tiempo de ejecución.
- Porcentaje de reducción de espera.
- Porcentaje de reducción de congestión.

La comparación se realiza sobre una intersección
aislada con entradas deterministas.

## Alcances y limitaciones

UrbanFlow es un modelo experimental y educativo.

La red vial es una cuadrícula simplificada y no
representa una ciudad real.

Las animaciones representan los movimientos calculados
por el simulador, sin modelar toda la física vehicular.

El cálculo de rutas alternativas mediante BFS se aplica
a los vehículos prioritarios.

El estado de la simulación se almacena en memoria y
se reinicia al detener el servidor.

## Información académica

- Universidad de Guadalajara.
- Centro Universitario de Ciencias Exactas e Ingenierías.
- Materia: Análisis de Algoritmos.
- Ciclo escolar: 2026B.
- Proyecto final: UrbanFlow.

## Versión

UrbanFlow v1.0

Noviembre de 2026.

Proyecto desarrollado con fines académicos.