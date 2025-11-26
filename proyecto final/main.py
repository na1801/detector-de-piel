from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import numpy as np
from PIL import Image
import tensorflow as tf

import uvicorn

app = FastAPI()

# Habilitar CORS para permitir llamadas desde tu HTML
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Cargar modelo
MODEL_PATH = "skin_cancer_model.h5"
model = tf.keras.models.load_model(MODEL_PATH)

# Nombres de las clases (ajusta a las que entrenaste)
CLASSES = ["Melanoma", "Nevus", "Carcinoma"]

def preprocess_image(img: Image.Image):
    img = img.resize((224, 224))  # Ajusta al tamaño de tu modelo
    img = np.array(img)
    img = img / 255.0
    img = np.expand_dims(img, axis=0)
    return img

@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    image = Image.open(file.file).convert("RGB")
    input_data = preprocess_image(image)

    preds = model.predict(input_data)[0]

    idx = int(np.argmax(preds))
    pred_class = CLASSES[idx]
    confidence = float(preds[idx] * 100)

    info = {
        "Melanoma": {
            "descripcion": "Lesión pigmentada con características sospechosas.",
            "gravedad": "Alta",
            "recomendacion": "Consulta inmediata con dermatología."
        },
        "Nevus": {
            "descripcion": "Lunar benigno común.",
            "gravedad": "Baja",
            "recomendacion": "Monitorear cambios anormales."
        },
        "Carcinoma": {
            "descripcion": "Lesión cutánea con posible malignidad.",
            "gravedad": "Media",
            "recomendacion": "Consultar valoración médica."
        }
    }

    return JSONResponse({
        "prediccion": pred_class,
        "confianza": confidence,
        "informacion": info[pred_class],
        "advertencia": "Este sistema no reemplaza un diagnóstico médico profesional."
    })



# Run server
if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
