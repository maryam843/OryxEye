# OryxEye: Nature Explorer App for Kids

Young children learn about nature more readily from their own photos than from a textbook. OryxEye is a team-built educational web app for children aged 6 to 12: they upload a photo of an animal or plant, trained image models name it, and an AI nature guide turns it into a short lesson, a quiz and a journal entry.

**Tech Stack:** React · Node.js · Python · Flask · Groq AI · TensorFlow · MongoDB Atlas · NLP (natural)

---

## Demo

https://github.com/user-attachments/assets/cce89f31-f2a6-4b43-a8f5-06fc7133764f

---

## About OryxEye

OryxEye is a nature explorer for kids aged 6 to 12. Children upload photos of animals or plants, get an identification from the trained models, learn through a chatbot, play quizzes, and track their discoveries in a personal journal. Each identified species comes with fun facts and an interactive quiz, helping children learn about the animal or plant they discovered in an engaging and age-appropriate way.

Uses EfficientNetV2S models for 90 animal classes (94.45% top-1 accuracy on a validation split) and 39 plant classes (the base plant model reached 92.67% validation accuracy; the few-shot plant model that the app loads is not separately evaluated), with a few-shot prototype step for cartoon animals.

In a spot check through the app, 7 of 7 real photos were identified correctly. On a held-out half of 540 cartoon images (31 animal classes), the app identified 47% correctly end to end. Cartoon plants are not supported.

## Features
- Animal & plant photo identification from real photos, plus experimental cartoon animal support
- Ask Oryx - AI nature chatbot (Groq, model set by `GROQ_MODEL`, default `openai/gpt-oss-120b`)
- Daily nature challenges with quizzes
- Guess the Nature game (NLP matching)
- Personal discovery journal
- Progress tracking & badges

## Results

| What was measured | Result | Baseline | Where it comes from |
|---|---|---|---|
| Animal model, top-1 accuracy, 90 classes, validation split (1,082 photos) | 94.45% | MobileNetV2 87.90% (`CNN/OryxEye_Model_Selection.ipynb`); chance level 1.1% (90 balanced classes) | `CNN/OryxEye_Animals.ipynb` (evaluation cell) |
| Base plant model, validation accuracy, 39 classes | 92.67% | chance level 2.56% (39 balanced classes) | `CNN/plants_FineTuning.ipynb` |
| Cartoon animals right end to end, held-out half (279 images, 31 classes) | 47.0% | 36.6% before the routing fix | `CNN/app.py` (comment at line 38) |
| Automated tests in CI | server 14, frontend 2, model API 11 | none before the fork fixes | `server/tests`, `frontend/src/App.test.js`, `CNN/tests`; `.github/workflows/ci.yml` |

## Data

- **Animals:** the public Kaggle set "Animal Image Dataset (90 Different Animals)", 60 photos per class. The notebooks read it from Google Drive; it is not downloaded by code.
- **Plants:** Kaggle "Flowers Recognition", a Kaggle "Plants Type" set and 4 more flower classes, undersampled to 600 photos per class.
- **Cartoon few-shot images:** web-collected, not in the repo.
- The dataset licences are not stated in this repo. Check each dataset page before reusing the images.

## Limitations

- All model accuracy numbers are validation numbers: the same split chose epochs and architecture, and there is no held-out test set of real photos.
- The plant model the app loads (`plant_model_fewshot.keras`) is not evaluated, and cartoon plants are not supported.
- Cartoon animals are right only 47.0% of the time end to end, and the animal model can call some non-animal photos animals.
- The notebooks need Colab, the Drive data and a GPU, so they do not run top to bottom from the repo. There is no rate-limit handling for the Groq API.

---
## Slides
[View the presentation on Canva](https://canva.link/msacydp19vfi82e)


## Team

**Submitted by:**
- Amina Baziz
- Maryam Mahaboob
- Umm Kulsoom

---

## Quick Install

A convenience script is included to install all dependencies at once.

**Option 1: CMD (recommended):**
```
cd path\to\OryxEye
install.bat
```

**Option 2: PowerShell:**
```
cd path\to\OryxEye
.\install.bat
```

This will install all Node.js and Python packages automatically. After it finishes, skip to the [How to Run](#how-to-run) section.

>  Windows only. Mac/Linux users should follow the manual steps below.

---

## Requirements

Before you start, make sure you have these installed on your computer.

### 1. Node.js (v20.19 or higher)
Download from: https://nodejs.org  
To check if you already have it:
```
node --version
```

### 2. Python (3.11 to 3.13)
Download from: https://python.org  
Python is required to run the AI classification models (plant and animal) through a local Flask API.  
To check if you already have it:
```
python --version
```

### 3. MongoDB Atlas (Free)
The app uses MongoDB Atlas as its online database: no local MongoDB installation needed.

1. Go to: https://mongodb.com/atlas
2. Sign up for a free account
3. Create a free shared cluster (M0 tier)
4. Under **Database Access**, create a database user with a username and password
5. Under **Network Access**, click "Allow Access from Anywhere"
6. Click **Connect** → **Drivers** → copy your connection string

### 4. Install server packages
Open a terminal, go into the server folder, and run:
```
cd server
npm install
```
This installs everything the server needs (all listed in `server/package.json`), including Express, Mongoose, the `natural` NLP library for the Guess game, and bcrypt and jsonwebtoken for login.

### 5. Install frontend packages
```
cd frontend
npm install
```
This installs React and everything the frontend needs (all listed in `package.json`).

### 6. Install Python dependencies
From the repository root:
```
pip install -r requirements.txt
```
This installs:
- **flask / flask-cors** - serves the classification models as a local API
- **tensorflow** - runs the EfficientNetV2S plant and animal models
- **pillow / numpy** - image processing utilities

---

## Get Your Groq API Key (Free)

The app uses Groq to power the AI chatbot, daily challenges, guess game, and quizzes (model set by `GROQ_MODEL`, default `openai/gpt-oss-120b`). It is completely free - no credit card needed.

**Step 1 - Sign up**  
Go to: https://console.groq.com  
Click Sign Up and create a free account.

**Step 2: Create an API key**
1. Log in to your Groq account
2. Click "API Keys" in the left sidebar
3. Click "Create API Key"
4. Give it any name (e.g. `oryxeye`)
5. Copy the key. It looks like `gsk_xxxxxxxxxxxxxxxxxxxx`

**Step 3: Add the key to the project**  
Inside the `server/` folder, create a new file called `.env`:
```
GROQ_API_KEY=gsk_your_key_here
GROQ_MODEL=openai/gpt-oss-120b
MONGODB_URI=mongodb://username:password@your-cluster-url/test
JWT_SECRET=replace_with_a_long_random_string
```
The server will not start without `JWT_SECRET`.

>  This file must **NEVER** be pushed to GitHub.  
> Make sure your `.gitignore` file contains:
> ```
> .env
> node_modules/
> ```

---

## How to Run

You need **three terminals** open at the same time.

### Terminal 1: Start the ML Models (Flask API)
```
cd CNN
python app.py
```
You should see:
```
Running on http://127.0.0.1:5001
```
This serves both the plant classification model (39 classes, EfficientNetV2S) and the animal classification model.

### Terminal 2: Start the Node.js Server
```
cd server
node server.js
```
You should see:
```
ORYXEYE server running on http://localhost:4000
MongoDB connected!
```
If you see an error about the API key or `JWT_SECRET`, double check your `.env` file is saved correctly inside the `server/` folder. If you see a MongoDB error, verify your connection string and that your IP is allowed in Atlas Network Access.

### Terminal 3: Start the Frontend
```
cd frontend
npm start
```
This will automatically open the app in your browser at:  
**http://localhost:3000**

> All three terminals must stay running while using the app.

---

## Important Files: What Each One Does

### CNN folder (CNN/)
| File | What it does |
|------|--------------|
| `app.py` | Flask API server running on port 5001. Accepts image uploads and returns classification predictions for both plants and animals. |
| `plant_model.h5` | Trained EfficientNetV2S model for plant classification: 39 classes, 92.67% validation accuracy. |
| `plant_model_fewshot.keras` | Plant model further trained on a small few-shot image set; this is the plant model `app.py` loads. Not separately evaluated. |
| `animal_EfficientNetV2S_finetuned_final.keras` | Fine-tuned animal classification model. |
| `animal_model_fewshot_backbone.keras` | Few-shot backbone model for animal classification. |
| `plant_labels.json` | Class label mappings for the plant model. |
| `animal_labels.json` | Class label mappings for the animal model. |

### Server files (server/)
| File | What it does |
|------|--------------|
| `server.js` | The main backend file. Contains all API endpoints: chat, daily challenge, guess game, NLP checker, quiz generation, user auth, and progress tracking. |
| `.env` | Stores your secret Groq API key, MongoDB connection string and JWT secret. Never share or push this file. |
| `.env.example` | A safe template showing what `.env` should look like (Groq key, Groq model, MongoDB URI, JWT secret). This one CAN be pushed to GitHub. |
| `.gitignore` | Tells Git which files to ignore. Must include `.env` and `node_modules/`. |

### Frontend files (frontend/src/)
| File | What it does |
|------|--------------|
| `App.js` | The main app file. Handles routing between pages, login, signup, logout, and shared state like progress data. |
| `App.css` | All the visual styling for the entire app: colors, fonts, layouts, animations. |
| `components/Toast.jsx` | The small notification popup that appears at the top (e.g. "Welcome back!"). |
| `components/BottomNav.jsx` | The top tab bar with Discover, Ask Oryx, Daily, Guess, Journal, Progress. |
| `components/QuizSection.jsx` | The reusable quiz component used in Discover, Daily Challenge, and Generate Quiz. |
| `pages/LandingPage.jsx` | The intro/home page with scrolling picture strips, floating animals, and feature cards. |
| `pages/DiscoverPage.jsx` | The photo upload page where kids upload an image to identify a species. |
| `pages/ChatbotPage.jsx` | The Ask Oryx chatbot page: kids can ask any nature question. |
| `pages/DailyPage.jsx` | The daily nature challenge page: loads a new creature and quiz each time the page opens. |
| `pages/GuessPage.jsx` | The Guess the Nature game: shows clues, accepts guesses using NLP matching. |
| `pages/JournalPage.jsx` | Shows all the species the user has discovered and completed quizzes for. |
| `pages/DashboardPage.jsx` | Shows progress stats: total discoveries, quiz accuracy, streak, badges. |
