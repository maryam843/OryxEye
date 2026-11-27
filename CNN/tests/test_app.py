"""Tests for the Flask model API (CNN/app.py).

The sample photos come from scikit-image and scikit-learn, so no image files
are stored in the repo. Loading the four models takes about a minute.
"""
import io
import os
import sys

import pytest
from PIL import Image

CNN_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


@pytest.fixture(scope="module")
def client():
    # app.py loads its model files with paths relative to CNN/.
    old = os.getcwd()
    os.chdir(CNN_DIR)
    sys.path.insert(0, CNN_DIR)
    import app as model_api
    yield model_api.app.test_client()
    os.chdir(old)


def as_jpeg(array):
    buf = io.BytesIO()
    Image.fromarray(array).save(buf, format="JPEG")
    return buf.getvalue()


def classify(client, data):
    resp = client.post("/classify", data={"image": (io.BytesIO(data), "photo.jpg")},
                       content_type="multipart/form-data")
    assert resp.status_code == 200
    return resp.get_json()


def test_cat_photo_is_an_animal(client):
    from skimage.data import chelsea
    body = classify(client, as_jpeg(chelsea()))
    assert body["type"] == "animal"
    assert body["results"][0]["name"] == "Cat"


def test_flower_photo_is_a_plant(client):
    from sklearn.datasets import load_sample_image
    body = classify(client, as_jpeg(load_sample_image("flower.jpg")))
    assert body["type"] == "plant"


def test_building_photo_is_unknown(client):
    from sklearn.datasets import load_sample_image
    body = classify(client, as_jpeg(load_sample_image("china.jpg")))
    assert body["type"] == "unknown"
    assert body["message"]


def test_missing_image_is_rejected(client):
    assert client.post("/classify").status_code == 400
