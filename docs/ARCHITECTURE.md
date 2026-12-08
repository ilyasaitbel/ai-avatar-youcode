# AI Avatar — Architecture technique

> Version 1.0 — Phase 01. Ce document décrit la cible et **justifie chaque
> choix technique** (utilité, alternatives écartées, coût matériel).

---

## 1. Vue d'ensemble

```
┌──────────────────────────────────────────────────────────────────────┐
│                         NAVIGATEUR (React + Vite)                    │
│                                                                      │
│  Pages           Avatar (R3F + three-vrm)      Voice (MediaRecorder) │
│  ├ Chat          ├ scène 3D, VRM               ├ micro → blob WAV     │
│  ├ Dashboard     ├ visèmes / expressions       └ <audio> + AnalyserNode│
│  └ Auth          └ tenues                      → lip sync temps réel  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ REST (JSON) + upload multipart
                                │ (plus tard : SSE pour le streaming)
┌───────────────────────────────▼──────────────────────────────────────┐
│                          BACKEND (FastAPI)                           │
│                                                                      │
│  api/v1/  ── routers : auth, chat, documents, ml, admin, speech      │
│      │                                                               │
│      ▼                                                               │
│  services/ ── logique métier (users, documents, conversations)        │
│      │                                                               │
│      ▼                                                               │
│  ai/  ── LangGraph : Orchestrator → Safety → Knowledge →             │
│          Language&Speech → Safety(out) → réponse                     │
│      ├ rag/       extraction, chunking, embeddings, Chroma           │
│      ├ speech/    STT (faster-whisper), TTS (Piper / edge-tts)       │
│      ├ ml/        classifieur d'intentions (joblib)                  │
│      └ guardrails/ règles de sécurité entrée/sortie                  │
└───────┬──────────────────────────┬───────────────────┬───────────────┘
        │                          │                   │
        ▼                          ▼                   ▼
  PostgreSQL 16              ChromaDB              LLM distant
  users, companies,          (persistant,          (API OpenAI-compatible)
  documents, conversations,  1 collection,         + fallback local optionnel
  messages, stats            filtre company_id     + réponse de secours
```

---

## 2. Justification des technologies

Chaque ligne répond à : **c'est quoi / pourquoi / où dans le projet**.

### Frontend

| Techno | C'est quoi | Pourquoi ce choix | Où dans le projet |
|---|---|---|---|
| **React 18** | Bibliothèque d'interface à composants | Standard du marché, écosystème 3D mature, compétence attendue par YouCode | Toute l'UI |
| **Vite 6** | Bundler + serveur de dev | Démarrage quasi instantané, build simple, bien plus léger que CRA/Webpack | Outil de build |
| **JavaScript (ESM)** | Langage | Demandé dans le brief ; évite la surcharge de TypeScript pour un projet d'apprentissage | `src/**` |
| **Three.js** | Moteur 3D WebGL | Seule solution sérieuse pour du 3D dans le navigateur | Scène de l'avatar |
| **React Three Fiber** | Renderer React pour Three.js | Déclaratif, composants réutilisables, gestion propre du cycle de vie WebGL | `src/avatar/` |
| **@react-three/drei** | Helpers R3F | Éclairage, environnement, contrôles : évite 300 lignes de code répétitif | `src/avatar/` |
| **three-vrm** | Extension Three.js pour VRM | Charge un `.vrm` et expose les blendshapes (visèmes) et le squelette humain — indispensable pour le lip sync | `src/avatar/` |
| **Web Audio API** | API navigateur d'analyse audio | `AnalyserNode` fournit l'énergie par bande en temps réel → lip sync sans backend | `src/voice/` |

**Alternatives écartées** : Babylon.js (moins bon support VRM/React), Unity WebGL
(build lourd, hors périmètre web), Next.js (SSR inutile pour une SPA de chat).

### Backend

| Techno | C'est quoi | Pourquoi ce choix | Où |
|---|---|---|---|
| **Python 3.13** | Langage | Écosystème IA/ML incontournable (LangChain, sklearn, Whisper) | Tout le backend |
| **FastAPI** | Framework web async | Validation Pydantic intégrée, doc OpenAPI automatique (Swagger), performances async pour les appels LLM | `backend/app/` |
| **Pydantic v2** | Validation de données | Schémas d'entrée/sortie typés, messages d'erreur 422 clairs | `schemas/` |
| **SQLAlchemy 2** | ORM | Modèles Python ↔ PostgreSQL, migrations Alembic, requêtes composables | `models/`, `database/` |
| **Alembic** | Migrations de schéma | Historique versionné de la base, rejouable | `backend/alembic/` |
| **Uvicorn** | Serveur ASGI | Serveur de référence pour FastAPI | Lancement |
| **python-jose / PyJWT + passlib[argon2]** | JWT + hash | Auth stateless, mots de passe hashés (jamais en clair) | `core/security.py` |

### IA

| Techno | C'est quoi | Pourquoi ce choix | Où |
|---|---|---|---|
| **LangChain** | Cadre d'orchestration LLM | Chargeurs de documents (PDF/DOCX), text splitters, abstraction du modèle | `ai/rag/`, `ai/agents/` |
| **LangGraph** | Graphe d'états pour agents | Permet un **vrai** workflow multi-agents avec état typé, branches conditionnelles et traçabilité — exigé par le brief | `ai/agents/graph.py` |
| **LLM distant (API OpenAI-compatible)** | Modèle de langage hébergé | 4 Go de VRAM ne permettent pas un 7B de qualité. Une API donne une qualité correcte sans matériel | `ai/llm/provider.py` |
| **Fallback LLM local (optionnel)** | Petit modèle GGUF | Mode démo hors-ligne si pas de clé API / pas de réseau | `ai/llm/local.py` |
| **faster-whisper** | Réimplémentation CTranslate2 de Whisper | 4× plus rapide que `openai-whisper` à qualité égale, tourne en **int8 sur CPU**, multilingue (FR/EN/AR) | `ai/speech/stt.py` |
| **Piper TTS** | Synthèse vocale neuronale locale | Léger (CPU), MIT, voix FR/EN/AR disponibles, aucune clé API — démo fiable | `ai/speech/tts.py` |
| **edge-tts** (option) | TTS en ligne | Voix plus naturelles ; activé si Internet disponible | `ai/speech/tts.py` |
| **sentence-transformers** (`paraphrase-multilingual-MiniLM-L12-v2`) | Embeddings de phrases | 384 dimensions, **multilingue FR/EN/AR**, ~470 Mo, tourne en CPU | `ai/rag/embeddings.py` |
| **ChromaDB** | Base vectorielle embarquée | Persistance sur disque sans serveur, filtres par métadonnées (`company_id`) — parfait pour 16 Go de RAM | `ai/rag/vectorstore.py` |
| **PyMuPDF / python-docx** | Extraction de texte | PDF (texte + pages) et DOCX de façon fiable | `ai/rag/extractors.py` |

**Pourquoi pas FAISS ?** ChromaDB apporte la persistance, les métadonnées
filtrées et une API simple sans code maison. FAISS serait plus rapide mais il
faudrait réimplémenter la couche métadonnées/filtrage.

**Pourquoi pas un LLM local 7B ?** Avec 4 Go de VRAM, un 7B quantifié en Q4
(~4,5 Go) ne tient pas et un 3B donne des réponses trop faibles pour du RAG
d'entreprise. Choix assumé et documenté.

### Machine Learning

| Techno | C'est quoi | Pourquoi | Où |
|---|---|---|---|
| **scikit-learn** | Bibliothèque ML classique | TF-IDF + modèles linéaires : rapides, interprétables, parfaits pour 5 classes d'intentions | `ai/ml/train.py` |
| **pandas / NumPy** | Manipulation de données | EDA, nettoyage, split | `ai/ml/prepare.py` |
| **joblib** | Sérialisation de modèles | Sauvegarde/rechargement du pipeline complet (vectorizer + modèle) | `data/models/` |
| **MLflow** | Suivi d'expériences | Compare les runs (params/métriques/artefacts) — preuve de rigueur en soutenance | `mlflow/` (docker) |

**Dataset** : le brief impose 5 classes. Le dataset **MASSIVE** (Amazon, 60
intents, 51 langues dont FR/EN/AR) sera filtré et projeté sur les 5 classes.
Provenance, licence et script de construction seront documentés en Phase 08.
Aucune métrique ne sera inventée : les chiffres publiés seront ceux des runs réels.

### Données et DevOps

| Techno | Pourquoi | Où |
|---|---|---|
| **PostgreSQL 16** (Docker) | Relationnel robuste : users, companies, documents, conversations, messages | `docker-compose.yml` |
| **Docker + Compose** | Environnement reproductible, une commande pour tout lancer | `mlops/docker/` |
| **GitHub Actions** | CI : lint + tests backend + build frontend à chaque push | `.github/workflows/` |
| **Prometheus + Grafana** | Métriques applicatives (latence, taux d'erreur) et dashboards | `mlops/monitoring/` |
| **Evidently AI** | Rapport de dérive sur les entrées du classifieur | `mlops/monitoring/` |
| **Prefect / APScheduler** | Orchestration ETL légère (~200 Mo) au lieu d'Airflow (~2 Go) | `pipelines/etl/` |

**Airflow** est volontairement **écarté par défaut** : trop lourd pour 16 Go de
RAM partagés avec Docker, PostgreSQL, ChromaDB et les modèles. Il reste
mentionné comme option.

---

## 3. Flux d'une requête (scénario complet)

```
1. L'utilisateur parle dans le micro
2. MediaRecorder → blob audio → POST /api/v1/speech/transcribe
3. faster-whisper → texte + langue détectée
4. POST /api/v1/chat  { message, conversation_id, language }
5. LangGraph démarre :
   a. Safety(in)      : filtre injection / contenu interdit
   b. Orchestrator    : langue, intention, décision "RAG nécessaire ?"
   c. Knowledge       : Chroma.top_k(company_id, k=4) → passages + scores
   d. Orchestrator    : construit le prompt (système + contexte + historique)
   e. LLM             : génère la réponse (ou fallback si indisponible)
   f. Safety(out)     : ancrage dans le contexte ? pas d'invention ?
   g. Language&Speech : texte "prêt à parler" (phrases courtes)
6. Sauvegarde du message + réponse + sources + catégorie ML en base
7. Réponse JSON : { text, sources[], language, intent, emotion, latency_ms }
8. Frontend : affiche le texte + sources
9. POST /api/v1/speech/synthesize → audio WAV
10. <audio> joue le son ; AnalyserNode pilote les visèmes VRM en temps réel
```

---

## 4. Structure du repository

```
ai-avatar-youcode/
├── frontend/                 # SPA React + Vite
│   ├── public/
│   └── src/
│       ├── components/       # UI réutilisable (boutons, cartes, layout)
│       ├── pages/            # Home, Chat, Login, Register, Dashboard
│       ├── avatar/           # scène R3F, chargement VRM, visèmes, tenues
│       ├── chat/             # fil de messages, saisie, sources
│       ├── voice/            # micro, lecture audio, lip sync
│       ├── dashboard/        # documents, historique, statistiques
│       ├── services/         # client HTTP (fetch), gestion du token
│       └── styles/           # CSS global et thèmes
├── backend/
│   ├── app/                  # application FastAPI
│   │   ├── api/v1/           # routers (health, auth, chat, documents, ml…)
│   │   ├── core/             # config, sécurité, logging
│   │   ├── models/           # modèles SQLAlchemy
│   │   ├── schemas/          # schémas Pydantic
│   │   ├── services/         # logique métier
│   │   ├── database/         # session, base, init
│   │   └── main.py           # point d'entrée
│   ├── ai/                   # tout l'IA (isolé de l'API HTTP)
│   │   ├── agents/           # LangGraph : orchestrator, knowledge, speech, safety
│   │   ├── rag/              # extractors, chunking, embeddings, vectorstore
│   │   ├── speech/           # stt.py, tts.py
│   │   ├── guardrails/       # règles de sécurité
│   │   └── ml/               # dataset, train, evaluate, predict
│   └── tests/                # pytest
├── data/
│   ├── raw/                  # datasets bruts (non versionnés si lourds)
│   ├── processed/            # jeux nettoyés
│   └── models/               # modèles sérialisés (.joblib)
├── pipelines/etl/            # scripts ETL + contrôles qualité
├── mlops/
│   ├── docker/               # Dockerfiles
│   ├── monitoring/           # Prometheus, Grafana, Evidently
│   └── ci-cd/                # workflows (copie de .github/workflows)
├── docs/
│   ├── uml/                  # diagrammes (Phase 02)
│   ├── architecture/         # ce document + schémas
│   └── report/               # rapport de fin de formation
├── .github/workflows/        # CI GitHub Actions
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

**Pourquoi `backend/ai/` séparé de `backend/app/` ?** L'IA doit pouvoir être
testée, entraînée et remplacée **sans toucher à l'API HTTP**. C'est aussi ce qui
permet d'expliquer en soutenance que la couche web et la couche IA sont
découplées (principe de séparation des responsabilités).

**Pourquoi `pipelines/` à la racine ?** Un pipeline ETL ne dépend pas du
backend web ; il peut tourner seul (cron, CI, batch).

---

## 5. Ports et variables d'environnement

| Service | Port local | Variable |
|---|---|---|
| Frontend (Vite) | 5173 | — |
| Backend (Uvicorn) | 8000 | `BACKEND_PORT` |
| PostgreSQL | 5432 | `POSTGRES_PORT` |
| MLflow UI | 5000 | `MLFLOW_PORT` |
| Prometheus | 9090 | — |
| Grafana | 3000 | — |

Toutes les valeurs sensibles vivent dans `.env` (ignoré par Git).
`.env.example` documente chaque variable avec un commentaire.

---

## 6. Décisions d'architecture à retenir pour la soutenance

1. **Séparation API / IA / données** : trois couches, trois façons de tester.
2. **Multi-tenant par `company_id`** appliqué à la fois en SQL et dans les
   filtres ChromaDB — l'isolation n'est pas seulement une vue de l'esprit.
3. **Le LLM est remplaçable** : une interface `LLMProvider`, plusieurs
   implémentations. Si l'API tombe, l'app reste utilisable (réponse de secours).
4. **Pas de fausse fonctionnalité** : le lip sync est une approximation
   assumée, le catalogue de tenues est un vrai changement de matériaux/modèles,
   l'import d'image extrait une palette — il ne génère pas de 3D.
5. **Budget matériel respecté** : CPU d'abord, GPU seulement si disponible,
   modèles de taille maîtrisée.
