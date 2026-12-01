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


def transparent_png(mode):
    """A red (or dark grey) square on a fully transparent background."""
    from PIL import ImageDraw
    if mode == "RGBA":
        img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
        ImageDraw.Draw(img).rectangle([30, 30, 70, 70], fill=(255, 0, 0, 255))
    else:  # "LA": greyscale with alpha, like many clipart files
        img = Image.new("LA", (100, 100), (0, 0))
        ImageDraw.Draw(img).rectangle([30, 30, 70, 70], fill=(60, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.mark.parametrize("mode", ["RGBA", "LA"])
def test_transparent_background_becomes_white_not_black(client, mode):
    import app as model_api
    pixels = model_api.preprocess(transparent_png(mode), size=100)[0]
    assert tuple(pixels[2, 2]) == (255, 255, 255)        # transparent corner
    assert tuple(pixels[50, 50]) != (255, 255, 255)      # the shape itself is kept
    assert tuple(pixels[50, 50]) == ((255, 0, 0) if mode == "RGBA" else (60, 60, 60))
