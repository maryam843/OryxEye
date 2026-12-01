from flask import Flask, request, jsonify
from flask_cors import CORS
import tensorflow as tf
import numpy as np
from PIL import Image
import io
import json
import pickle

app = Flask(__name__)
CORS(app)

# ── Load Plant Model ──────────────────────────────────────────
plant_model = tf.keras.models.load_model('plant_model_fewshot.keras')
with open('plant_labels.json', 'r') as f:
    plant_class_labels = json.load(f)
plant_classes = list(plant_class_labels.values())
print("Plant model loaded!")

# ── Load Animal Models ────────────────────────────────────────
animal_model    = tf.keras.models.load_model('animal_EfficientNetV2S_finetuned_final.keras')
animal_backbone = tf.keras.models.load_model('animal_model_fewshot_backbone.keras')

with open('animal_labels.json', 'r') as f:
    animal_class_labels = json.load(f)
animal_classes = [animal_class_labels[str(i)] for i in range(len(animal_class_labels))]

with open('OryxEye_base_prototypes.pkl', 'rb') as f:
    base_prototypes = pickle.load(f)
with open('OryxEye_cartoon_prototypes.pkl', 'rb') as f:
    cartoon_prototypes = pickle.load(f)

print("Animal models loaded!")

# ── Routing thresholds for /classify ──────────────────────────
# ANIMAL and PLANT were picked by hand on sample photos. The two prototype
# values were tuned on half of the cartoon set plus 89 non-animal images, and
# checked on the other half (cartoon animals right end to end: 36.6% -> 47.0%,
# no extra non-animal image called an animal, no change on earlier real photos).
ANIMAL_MIN_CONFIDENCE  = 50.0  # % from the 90-class animal model
PROTO_FIRST_SIMILARITY = 50.0  # cartoon prototypes this close win before the plant model
PLANT_MIN_CONFIDENCE   = 70.0  # % from the plant model
PROTO_MIN_SIMILARITY   = 45.0  # cosine similarity x 100 for the prototype fallback

# ── Helper: preprocess image ──────────────────────────────────
def preprocess(file_bytes, size=224):
    img = Image.open(io.BytesIO(file_bytes))
    # Transparent images (clipart PNGs): put them on a white background first.
    # A plain RGB conversion turns transparent areas black.
    if img.mode in ('RGBA', 'LA', 'PA') or (img.mode == 'P' and 'transparency' in img.info):
        img = img.convert('RGBA')
        img = Image.alpha_composite(Image.new('RGBA', img.size, (255, 255, 255, 255)), img)
    img = img.convert('RGB').resize((size, size))
    return np.expand_dims(np.array(img), axis=0)

# ── Helper: is image cartoon? ────────────────────────────────
def is_cartoon(img_array):
    img = img_array[0].astype(np.uint8)
    pil_img = Image.fromarray(img)
    unique_colors = len(set(pil_img.getdata()))
    return unique_colors < 50000

# ── Helper: prototypical animal prediction ───────────────────
def predict_animal_fewshot(img_array):
    features = animal_backbone.predict(img_array, verbose=0)
    scores = {}
    for cls in base_prototypes:
        base    = np.array(base_prototypes[cls]).flatten()
        cartoon = np.array(cartoon_prototypes[cls]).flatten() if cls in cartoon_prototypes else base
        proto   = (base + cartoon) / 2
        feat    = features.flatten()
        similarity = np.dot(feat, proto) / (np.linalg.norm(feat) * np.linalg.norm(proto) + 1e-8)
        scores[cls] = float(similarity)
    # Report the raw cosine similarity (as a percentage) for the top 3 classes.
    # A softmax over 90 cosine scores is almost flat (about 3% at most), so it
    # could never pass a confidence threshold.
    top3 = sorted(scores, key=scores.get, reverse=True)[:3]
    return [{"name": c.capitalize(), "confidence": round(scores[c] * 100, 1)} for c in top3]

# ── Helper: standard animal prediction ───────────────────────
def predict_animal_standard(img_array):
    preds = animal_model.predict(img_array, verbose=0)[0]
    top3  = preds.argsort()[-3:][::-1]
    return [{"name": animal_classes[i].capitalize(), "confidence": round(float(preds[i]) * 100, 1)} for i in top3]

# ── Plant endpoint ────────────────────────────────────────────
@app.route('/classify/plant', methods=['POST'])
def classify_plant():
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    img_array = preprocess(request.files['image'].read())
    preds = plant_model.predict(img_array, verbose=0)[0]
    top3  = preds.argsort()[-3:][::-1]
    results = [{"name": plant_classes[i].capitalize(), "confidence": round(float(preds[i]) * 100, 1)} for i in top3]
    return jsonify({"type": "plant", "results": results})

# ── Animal endpoint ───────────────────────────────────────────
@app.route('/classify/animal', methods=['POST'])
def classify_animal():
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400
    file_bytes = request.files['image'].read()
    img_array  = preprocess(file_bytes, size=384)
    if is_cartoon(img_array):
        results = predict_animal_fewshot(img_array)
    else:
        results = predict_animal_standard(img_array)
    return jsonify({"type": "animal", "results": results})

# ── Routing for /classify ─────────────────────────────────────
def animal_model_accepted(animal_results, plant_results):
    animal_conf = animal_results[0]["confidence"]
    return animal_conf >= ANIMAL_MIN_CONFIDENCE and animal_conf >= plant_results[0]["confidence"]

def choose_route(animal_results, plant_results, proto_results):
    """Decide what /classify returns from the top-3 results of each model.
    Returns ("animal" | "plant" | "unknown", results or None)."""
    # 1. The 90-class animal model, when confident and ahead of the plant model.
    if animal_model_accepted(animal_results, plant_results):
        return "animal", animal_results
    proto_sim = proto_results[0]["confidence"]
    # 2. A close cartoon-prototype match, before the plant model: cartoon
    #    animals often get a high plant score (for example "Peper chili").
    if proto_sim >= PROTO_FIRST_SIMILARITY:
        return "animal", proto_results
    # 3. The plant model.
    if plant_results[0]["confidence"] >= PLANT_MIN_CONFIDENCE:
        return "plant", plant_results
    # 4. A weaker prototype match as the last fallback.
    if proto_sim >= PROTO_MIN_SIMILARITY:
        return "animal", proto_results
    return "unknown", None

# ── Auto classify (plant vs animal) ──────────────────────────
@app.route('/classify', methods=['POST'])
def classify():
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400

    file_bytes = request.files['image'].read()
    img_224 = preprocess(file_bytes, size=224)
    img_384 = preprocess(file_bytes, size=384)

    plant_preds   = plant_model.predict(img_224, verbose=0)[0]
    plant_top3    = plant_preds.argsort()[-3:][::-1]
    plant_results = [{"name": plant_classes[i].capitalize(), "confidence": round(float(plant_preds[i]) * 100, 1)} for i in plant_top3]
    animal_results = predict_animal_standard(img_384)
    print(f"Top animal: {animal_results[0]['name']} {animal_results[0]['confidence']}% | plant conf: {plant_results[0]['confidence']}%")

    # The prototype step costs one more model call, so only run it when needed.
    proto_results = None if animal_model_accepted(animal_results, plant_results) else predict_animal_fewshot(img_384)
    kind, results = choose_route(animal_results, plant_results, proto_results)
    if kind == "unknown":
        return jsonify({
            "type": "unknown",
            "message": "Hmm, I'm not sure what this is! Try uploading a clearer photo of a plant or animal 🌿🐾"
        })
    return jsonify({"type": kind, "results": results})

# ── Health check ──────────────────────────────────────────────
@app.route('/', methods=['GET'])
def health():
    return jsonify({"status": "OryxEye Flask API running", "models": ["plant", "animal"]})

if __name__ == '__main__':
    app.run(port=5001)