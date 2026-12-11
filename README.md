# AI Avatar — Multilingual Business Virtual Assistant

> Projet de fin de formation **YouCode**
> Assistant virtuel d'entreprise incarné par un avatar 3D de style anime :
> il écoute, comprend, répond à la voix en **français, anglais et arabe**, et
> s'appuie sur les **documents officiels de l'entreprise** (RAG) plutôt que sur
> son imagination.

![Statut](https://img.shields.io/badge/phase-01%20%E2%80%94%20initialisation-blue)
![Backend](https://img.shields.io/badge/backend-FastAPI-009688)
![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61dafb)
![Licence](https://img.shields.io/badge/licence-MIT-lightgrey)

---

## Sommaire

- [Le projet en 30 secondes](#le-projet-en-30-secondes)
- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Structure du repository](#structure-du-repository)
- [Documentation](#documentation)
- [Avancement](#avancement)
- [Limites assumées](#limites-assumées)

---

## Le projet en 30 secondes

Un client arrive sur le site de l'entreprise. Un avatar anime l'accueille,
cligne des yeux, et lui demande comment il peut aider.

Le client **parle** dans son micro. L'avatar :

1. transcrit la question (Speech-to-Text, langue détectée automatiquement) ;
2. cherche la réponse **dans les documents de l'entreprise** (recherche
   sémantique dans une base vectorielle) ;
3. fait rédiger la réponse par un LLM, en la contraignant au contexte trouvé ;
4. vérifie que la réponse n'invente rien (Safety Agent) ;
5. la prononce avec une voix de synthèse ;
6. **anime sa bouche et son visage** pendant qu'il parle.

Si l'information n'est pas dans les documents, l'avatar le dit clairement.
Chaque réponse affiche ses **sources**.

---

## Fonctionnalités

| Domaine | Contenu | État |
|---|---|---|
| 🧍 Avatar 3D | Modèle VRM Seed-san, cadrage automatique, pose de repos, 6 expressions, couleurs tenue/cheveux, bras robotique masquable | ✅ Réalisé |
| 🗣️ Voix | Voix neuronales edge-tts (FR/EN/AR, sans clé), dictée au micro, lip sync analysé depuis le MP3 | ✅ Réalisé |
| 💬 Chat | Chat texte, historique, contexte conversationnel | ✅ |
| 🧠 IA | LLM (API OpenAI-compatible) + prompt métier + repli sans clé API | ✅ |
| 📚 RAG | Upload PDF/DOCX/TXT/MD, chunking, embeddings multilingues, ChromaDB, sources | ✅ |
| 🤖 Multi-agents | Orchestrator, Knowledge, Language & Speech, Safety (LangGraph) | ⏳ Phase 10 |
| 📊 Machine Learning | Classifieur d'intentions (5 classes) + MLflow | ⏳ Phase 08 |
| 📈 Dashboard | Documents, statistiques, performances | 🚧 historique des conversations à relier à l'UI |
| 🔐 Sécurité | JWT, rôles, Argon2, isolation par entreprise | ✅ |
| 🐳 DevOps | Docker, Compose, CI GitHub Actions, Prometheus/Grafana | ⏳ Phase 15 |

Légende : ✅ terminé et testé · 🚧 en cours · ⏳ planifié

---

## Stack technique

**Frontend** — React 18, Vite 6, JavaScript, Three.js, React Three Fiber, three-vrm
**Backend** — Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, JWT
**IA** — LangChain, LangGraph, LLM (API compatible OpenAI), faster-whisper, Piper TTS
**RAG** — sentence-transformers (multilingue), ChromaDB
**ML** — scikit-learn, pandas, joblib, MLflow
**Données** — PostgreSQL 16, ChromaDB
**DevOps** — Docker, Docker Compose, GitHub Actions, Prometheus, Grafana

Chaque choix est justifié dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Démarrage rapide

### Prérequis

| Outil | Version minimale | Vérifier |
|---|---|---|
| Python | 3.11+ | `python --version` |
| Node.js | 20+ | `node -v` |
| Docker Desktop | 24+ | `docker --version` |
| Git | 2.40+ | `git --version` |

### 1. Cloner le repository

```bash
git clone https://github.com/ilyasaitbel/ai-avatar-youcode.git
cd ai-avatar-youcode
```

### 2. Configurer l'environnement

```bash
cp .env.example .env                        # variables du backend
cp frontend/.env.example frontend/.env      # variables du frontend (Vite)
```

Sous Windows (PowerShell) : `Copy-Item .env.example .env` puis
`Copy-Item frontend/.env.example frontend/.env`

Ouvrir `.env` et remplir au minimum `POSTGRES_PASSWORD` et `SECRET_KEY`.

> **Deux fichiers `.env` distincts.** Vite ne lit que `frontend/.env` et
> uniquement les variables préfixées `VITE_`. Le backend lit le `.env` de la
> racine. Les deux sont ignorés par Git.

> **Port 8000 déjà utilisé ?** Certaines applications locales occupent déjà ce
> port. Dans ce cas, lancer le backend sur 8010
> (`uvicorn app.main:app --reload --port 8010`) et mettre
> `VITE_PROXY_TARGET=http://localhost:8010` dans `frontend/.env`.

### 3. Base de données (optionnel)

Par défaut le projet utilise **SQLite** : la base se crée toute seule au premier
démarrage, aucune installation n'est nécessaire.

Pour utiliser **PostgreSQL** à la place :

```bash
docker compose up -d
docker compose ps        # le service "db" doit être "healthy"
```

puis décommenter `DATABASE_URL` dans `.env`.

### 4. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Vérifier : <http://localhost:8000/api/v1/health> → `{"status":"ok", ...}`
Documentation interactive : <http://localhost:8000/docs>

### 5. Frontend

```bash
cd frontend
npm install
npm run dev
```

Ouvrir <http://localhost:5173> — la page affiche l'état réel du backend.

### 6. Tests

```bash
# Backend
cd backend && pytest -v

# Frontend
cd frontend && npm run test -- --run
```

### 7. Essayer en 2 minutes

1. Ouvrir <http://localhost:5173> → **Créer un compte** (le premier compte d'une
   entreprise devient administrateur).
2. Onglet **Documents** → **Importer un document** → choisir
   `data/samples/guide-atlas-store.txt`.
3. Onglet **Chat** → demander par exemple « Combien de temps prend la livraison
   à Casablanca ? ».

La réponse affiche ses **sources** avec un pourcentage de pertinence. Une
question hors documents (« prix d'un aspirateur industriel ») doit répondre
qu'il ne trouve pas l'information.

> Sans clé, l'assistant fonctionne en **mode extractif** : il cite les passages
> pertinents au lieu de les reformuler. Pour le **mode Général**, cliquez sur
> « Clé API » dans le chat et collez une clé Groq (ou OpenAI-compatible). La
> clé reste dans le navigateur et n'est envoyée qu'avec la question. Une clé
> peut aussi être définie côté serveur avec `LLM_API_KEY` dans `backend/.env`.

---

## Structure du repository

```
ai-avatar-youcode/
├── frontend/          # SPA React + Vite (avatar, chat, voix, dashboard)
├── backend/
│   ├── app/           # application FastAPI (api, core, models, schemas, services)
│   ├── ai/            # agents LangGraph, RAG, speech, guardrails, ML
│   └── tests/         # tests pytest
├── data/              # raw / processed / models (non versionnés)
├── pipelines/etl/     # pipelines de données
├── mlops/             # docker, monitoring, ci-cd
├── docs/              # spécification, architecture, UML, rapport
├── docker-compose.yml
├── .env.example
└── README.md
```

Détail et justification : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) §4.

---

## Documentation

| Document | Contenu |
|---|---|
| [`docs/CAHIER_DES_CHARGES.md`](docs/CAHIER_DES_CHARGES.md) | **Conformité aux 11 étapes du brief YouCode**, écarts corrigés, ce qu'on ne fait pas |
| [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md) | Reformulation, acteurs, besoins OBL/REC/OPT, critères d'acceptation |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Architecture, justification de chaque technologie, flux d'une requête |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Les 17 phases techniques, jalons, risques, conventions de commit |
| [`docs/PLANNING.md`](docs/PLANNING.md) | Planning daté 10/12/2026 → 26/03/2027, semaine par semaine |
| [`docs/gestion-projet/backlog.csv`](docs/gestion-projet/backlog.csv) | Backlog importable dans Jira ou Trello (epics + stories) |

---

## Cadre officiel (brief YouCode)

| Élément | Valeur |
|---|---|
| Projet fil rouge, individuel | 04/12/2026 → **26/03/2027** |
| Soutenance | à partir du 29/03/2027 · 1 h (10 min présentation, 10 min démo, 20 min code review, 20 min mise en situation) |

Correspondance avec les 11 étapes du brief :

| # | Étape du brief | Où c'est traité |
|---|---|---|
| 1 | Analyse des exigences | `docs/PROJECT_SPEC.md` + `CAHIER_DES_CHARGES.md` |
| 2 | Organisation & modélisation | `docs/uml/` + `docs/gestion-projet/backlog.csv` |
| 3 | Sources de données & Data Engineering | `pipelines/etl/` |
| 4 | Développement IA (ML) | `backend/ai/ml/` |
| 5 | LLM, RAG, multi-agents | `backend/ai/{agents,rag}/` |
| 6 | Développement de l'API | `backend/app/api/` |
| 7 | Interface & visualisation | `frontend/` |
| 8 | Déploiement & MLOps | `mlops/`, `.github/workflows/` |
| 9 | Tests & qualité | `backend/tests/`, `frontend/src/**/*.test.jsx` |
| 10 | Sécurité & conformité | `docs/securite/` (Phase 13) |
| 11 | Rapport & présentation | `docs/report/` |

Détail complet, avec écarts identifiés et corrections : [`docs/CAHIER_DES_CHARGES.md`](docs/CAHIER_DES_CHARGES.md).

---

## Avancement

| Phase | Description | État |
|---|---|---|
| 01 | GitHub & initialisation | ✅ |
| 02 | Analyse & conception (UML) | ⏳ |
| 03 | Base de données | ✅ |
| 04 | Backend FastAPI & auth | ✅ |
| 05 | Frontend React | ✅ |
| 06 | Avatar 3D | ✅ |
| 07 | Speech & Lip Sync | ✅ |
| 08 | Machine Learning | ⏳ |
| 09 | RAG | ✅ |
| 10 | Multi-Agent | ⏳ |
| 11 | Intégration globale | ⏳ |
| 12 | Data Engineering | ⏳ |
| 13 | Sécurité | ⏳ |
| 14 | Tests globaux | ⏳ |
| 15 | Docker & MLOps | ⏳ |
| 16 | Déploiement | ⏳ |
| 17 | Livraison | ⏳ |

---

## Limites assumées

Ce projet ne prétend pas faire ce qu'il ne fait pas :

- **Lip sync** : avec les voix neuronales, la bouche suit le vrai signal MP3
  analysé par `AnalyserNode` (niveau RMS + bandes de fréquences). En repli
  navigateur, elle suit les événements `boundary`. Les cinq voyelles VRM sont
  utilisées, mais ce n'est pas un alignement phonétique exact.
- **Voix** : `edge-tts` (GitHub rany2/edge-tts, LGPLv3) utilise le service
  vocal en ligne de Microsoft Edge, sans clé mais avec connexion Internet.
  Sans réseau, le projet bascule sur les voix du navigateur.
- **Vêtements** : les couleurs sont appliquées aux matériaux existants du VRM.
  Aucun vêtement 3D n'est généré à partir d'une image.
- **LLM** : modèle existant appelé via API (Groq par défaut), pas un modèle
  entraîné maison.
- **Périmètre** : le mode **Général** répond librement avec une clé fournie
  par l'utilisateur ; sans clé, le mode **Entreprise** reste fonctionnel :
  il répond depuis les documents et affiche ses sources. La dictée vocale
  nécessite Chrome ou Edge.

---

## Auteur

**Ilyas Ait Bel** — YouCode
Repository : <https://github.com/ilyasaitbel/ai-avatar-youcode>

## Licence

MIT — voir `LICENSE` (ajouté en Phase 17).
