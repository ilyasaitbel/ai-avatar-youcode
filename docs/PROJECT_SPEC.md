# AI Avatar — Spécification fonctionnelle

> Projet de fin de formation YouCode — Multilingual Business Virtual Assistant
> Version du document : 1.0 — Phase 01

---

## 1. Reformulation du projet

**AI Avatar** est une application web qui met à disposition des entreprises un
assistant virtuel incarné par un avatar 3D de style anime.

L'utilisateur (client ou employé de l'entreprise) ouvre une page web, parle ou
écrit à l'avatar, et reçoit une réponse :

- **textuelle** dans l'interface de chat ;
- **vocale**, avec une voix naturelle ;
- **animée** : l'avatar bouge la bouche pendant qu'il parle et adopte des
  expressions faciales.

Les réponses ne sont pas inventées : elles sont construites à partir des
**documents de l'entreprise** (PDF, TXT, DOCX) importés par un administrateur,
via une chaîne **RAG** (Retrieval-Augmented Generation). Chaque réponse affiche
les sources utilisées, et l'assistant annonce clairement quand il ne trouve pas
l'information.

Trois langues sont supportées : **français, anglais, arabe**.

Un **dashboard administrateur** permet de gérer les documents, de consulter
l'historique des conversations et de suivre des statistiques d'utilisation
(dont la répartition des demandes par catégorie, produite par un modèle de
Machine Learning entraîné pour l'occasion).

### En une phrase

> Un site web où l'on discute avec un avatar 3D anime qui répond à la voix,
> en trois langues, en s'appuyant sur les documents officiels de l'entreprise,
> et qui sait dire « je ne sais pas ».

### Ce que le projet n'est pas

Pour éviter tout malentendu lors de la soutenance, voici les limites assumées :

| Ce n'est pas | Explication |
|---|---|
| Un générateur de vêtements 3D à partir d'une image | L'import d'image sert de **référence visuelle** (affichage + extraction de palette appliquée aux matériaux). Aucun modèle de génération 3D de vêtement n'est entraîné. |
| Un LLM entraîné maison | On utilise un LLM existant (API ou petit modèle local) derrière une abstraction. Le travail d'ingénierie porte sur le RAG, les agents, les guardrails et l'intégration. |
| Un lip sync phonétique parfait | Le lip sync est une **approximation pilotée par l'énergie audio et les frontières de mots** (voir §6). Un alignement phonétique réel demanderait un forced aligner, hors budget matériel. |
| Un chatbot généraliste sans modèle | Le mode Général répond librement mais exige une clé LLM. Sans clé, seul le mode Entreprise (fondé sur les documents, avec sources) fonctionne — et il le dit explicitement. |

---

## 2. Acteurs

| Acteur | Rôle |
|---|---|
| **Visiteur** | Consulte la page publique, peut tester l'avatar sans compte (session limitée). |
| **Utilisateur authentifié** | Discute avec l'avatar, conserve l'historique de ses conversations. |
| **Administrateur d'entreprise** | Importe/supprime les documents, gère les utilisateurs de son entreprise, consulte les statistiques. |
| **Système (agents)** | Orchestrateur, Knowledge Agent, Language & Speech Agent, Safety Agent. |

### Isolation des données (multi-tenant)

Chaque utilisateur appartient à **une entreprise** (`company_id`). Les documents,
les vecteurs ChromaDB et les conversations sont **filtrés par entreprise**.
Un administrateur ne voit jamais les documents d'une autre entreprise.

---

## 3. Besoins fonctionnels et classification

Légende : **OBL** = obligatoire (critère de validation du projet) ·
**REC** = recommandé (fortement valorisé en soutenance) ·
**OPT** = optionnel (uniquement si le reste est stable).

### A. Avatar 3D

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| A1 | Charger un modèle VRM dans une scène Three.js / React Three Fiber | OBL | Le modèle s'affiche dans le navigateur, sans erreur console, avec un éclairage correct. |
| A2 | Animations (idle, respiration, clignement des yeux) | OBL | L'avatar cligne des yeux et respire en continu sans intervention. |
| A3 | Expressions faciales (neutre, joie, réflexion, surprise) | REC | Les blendshapes VRM changent visiblement selon l'émotion de la réponse. |
| A4 | Mouvement de tête et suivi du regard | REC | La tête suit légèrement la souris / le curseur. |
| A5 | Lip sync sur la voix générée | OBL | Pendant la lecture audio, les visèmes A/I/U/E/O de la bouche s'animent en synchronisation avec le son. |
| A6 | Catalogue de tenues | REC | Au moins 3 tenues sélectionnables, appliquées en direct. |
| A7 | Import d'une image de référence visuelle | OPT | L'image est importée, affichée, et sa palette de couleurs est appliquée aux matériaux de l'avatar. |

**Décision technique sur A6/A7** : un échange de vêtement 3D réel (mesh de
vêtement riggé sur le squelette) est possible mais coûteux en production
d'assets. L'approche retenue, honnête et fonctionnelle, combine trois leviers :
1. **variantes de matériaux** (couleur/texture de la tenue) ;
2. **accessoires 3D** attachés au squelette (lunettes, casque, cravate) ;
3. **modèles VRM complets interchangeables** (une tenue = un modèle).

L'import d'image (A7) n'invente rien : il extrait une palette dominante et
l'applique. C'est réel, limité, et explicable.

### B. Communication vocale et textuelle

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| B1 | Chat textuel avec historique | OBL | Les messages s'affichent, persistent en base et sont rechargés au retour. |
| B2 | Enregistrement micro côté navigateur | OBL | Le navigateur demande la permission, l'audio est capturé et envoyé au backend. |
| B3 | Speech-to-Text (Whisper) | OBL | Un audio FR, EN et AR est transcrit avec un texte exploitable. |
| B4 | Détection / sélection de la langue | OBL | La langue est détectée automatiquement, avec possibilité de forcer FR/EN/AR. |
| B5 | Text-to-Speech | OBL | La réponse est synthétisée et lue automatiquement dans la langue détectée. |
| B6 | Gestion des erreurs audio (micro refusé, silence, service indisponible) | OBL | Un message d'erreur clair s'affiche, l'application ne plante pas. |

### C. LLM et intelligence

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| C1 | Prompt système adapté à l'entreprise (nom, ton, périmètre) | OBL | Le prompt est configurable en base, pas codé en dur. |
| C2 | Gestion du contexte conversationnel (mémoire courte) | OBL | Une question de suivi (« et son prix ? ») est comprise correctement. |
| C3 | Réponses fondées sur le contexte RAG | OBL | Sans document pertinent, l'assistant répond qu'il ne sait pas. |
| C4 | Réponse de secours si le LLM est indisponible | OBL | LLM coupé → message de repli, pas d'erreur 500. |

### D. RAG

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| D1 | Upload PDF / TXT / DOCX | OBL | Les 3 formats sont acceptés, les autres sont rejetés avec un message clair. |
| D2 | Extraction + nettoyage du texte | OBL | Le texte extrait est lisible (pas de caractères de contrôle, pas de doublons d'espaces). |
| D3 | Chunking avec chevauchement | OBL | Les chunks font une taille configurable avec overlap, et conservent les métadonnées (fichier, page). |
| D4 | Embeddings multilingues + stockage ChromaDB | OBL | Les vecteurs sont persistés et retrouvés après redémarrage. |
| D5 | Recherche sémantique filtrée par entreprise | OBL | Une requête ne remonte jamais un chunk d'une autre entreprise. |
| D6 | Génération avec sources affichées | OBL | Chaque réponse liste fichier + extrait utilisés. |
| D7 | Comportement « pas de réponse fiable » | OBL | Sous un seuil de similarité, réponse de repli explicite, sans invention. |

### E. Multi-Agent (LangGraph)

| # | Agent | Priorité | Responsabilité réelle |
|---|---|---|---|
| E1 | **Orchestrator** | OBL | Reçoit la requête, détecte la langue et l'intention, décide du chemin (RAG ou non), agrège le résultat final. |
| E2 | **Knowledge** | OBL | Interroge ChromaDB, filtre par score, renvoie les passages + sources. |
| E3 | **Language & Speech** | OBL | Normalise la langue, prépare le texte « prêt à parler » (phrases courtes), déclenche le TTS. |
| E4 | **Safety** | OBL | Filtre les entrées (injection de prompt, contenu interdit) et vérifie que la sortie est ancrée dans le contexte (anti-hallucination). |
| E5 | Workflow LangGraph avec état partagé + mémoire | OBL | Un graphe exécutable, état typé, testé agent par agent puis de bout en bout. |

Chaque agent a une entrée, une sortie typée et **au moins un test unitaire**.

### F. Machine Learning

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| F1 | Dataset d'intentions (5 classes) | OBL | Dataset réel, provenance documentée, split train/val/test. |
| F2 | EDA + preprocessing | OBL | Notebook/script reproductible, statistiques réelles affichées. |
| F3 | Entraînement de 2 modèles minimum | OBL | TF-IDF+LogReg **et** TF-IDF+LinearSVC réellement entraînés. |
| F4 | Évaluation complète | OBL | Accuracy, precision, recall, F1 (macro), matrice de confusion — **valeurs réelles**. |
| F5 | Suivi MLflow | REC | Les runs apparaissent dans l'UI MLflow avec paramètres et métriques. |
| F6 | Sauvegarde + intégration API | OBL | `/api/v1/ml/predict` renvoie la classe + les probabilités. |
| F7 | Utilisation dans le dashboard | REC | La répartition des catégories affichée vient du modèle, pas de données inventées. |

### G. Dashboard

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| G1 | Gestion des documents (liste, upload, suppression) | OBL | Le CRUD fonctionne et met à jour ChromaDB. |
| G2 | Historique des conversations | OBL | Liste paginée, consultation du détail. |
| G3 | Statistiques d'utilisation | OBL | Nombre de conversations, messages, langues, catégories — calculés en SQL. |
| G4 | Suivi des performances | REC | Latence moyenne, taux de réponses « sans réponse fiable ». |
| G5 | Espace admin protégé par rôle | OBL | Un utilisateur non-admin reçoit 403. |

### H. Authentification et sécurité

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| H1 | Register / Login | OBL | Inscription + connexion fonctionnelles. |
| H2 | JWT (access token) | OBL | Token signé, expiration, vérification sur chaque route protégée. |
| H3 | Hashage des mots de passe | OBL | Argon2 (ou bcrypt) — jamais de mot de passe en clair. |
| H4 | Rôles (`user`, `admin`) | OBL | Contrôle d'accès testé. |
| H5 | Validation des données (Pydantic) | OBL | Entrées invalides → 422 avec message clair. |
| H6 | Validation des fichiers uploadés | OBL | Type MIME + extension + taille max contrôlés. |
| H7 | Protection injection de prompt | OBL | Le Safety Agent détecte les tentatives de détournement. |
| H8 | Secrets hors du dépôt | OBL | `.env` ignoré, `.env.example` fourni. |
| H9 | RGPD : droit à l'effacement | REC | Suppression d'un compte = suppression des conversations associées. |

### I. Data Engineering

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| I1 | Pipeline ETL (extraction → nettoyage → transformation → chargement) | REC | Script exécutable, logs, rapport de qualité. |
| I2 | Orchestration | OPT | Ordonnanceur léger (Prefect ou APScheduler). Airflow = option Docker lourde. |
| I3 | Contrôles qualité (doublons, valeurs manquantes, langues) | REC | Rapport généré avec des chiffres réels. |

### J. DevOps / MLOps

| # | Fonctionnalité | Priorité | Critère d'acceptation |
|---|---|---|---|
| J1 | Dockerfile backend + frontend | OBL | Images qui buildent et démarrent. |
| J2 | docker-compose (db, backend, frontend, mlflow) | OBL | `docker compose up` lance la stack. |
| J3 | GitHub Actions (lint + tests) | OBL | Workflow vert sur `main`. |
| J4 | Prometheus + Grafana | REC | Métriques `/metrics` exposées, dashboard Grafana avec données réelles. |
| J5 | Evidently AI (dérive des données) | OPT | Rapport de drift sur les entrées du classifieur. |

---

## 4. Besoins non fonctionnels

| Domaine | Exigence | Mesure |
|---|---|---|
| **Performance** | Réponse texte < 6 s (p95) avec LLM distant ; première réponse perçue < 1,5 s grâce au streaming | Mesuré sur 30 requêtes réelles |
| **Performance** | Chargement de l'avatar < 5 s sur connexion correcte | Mesure DevTools |
| **Disponibilité** | L'app reste utilisable si le LLM ou le TTS est indisponible | Test de coupure volontaire |
| **Sécurité** | Aucun secret dans Git ; mots de passe hashés ; routes protégées ; isolation par entreprise | Revue + tests |
| **Accessibilité** | Contraste suffisant, navigation clavier, `aria-label` sur les boutons | Audit Lighthouse |
| **Responsive** | Utilisable de 360 px à 1920 px | Test DevTools |
| **Maintenabilité** | Code commenté en français, modules courts, configuration centralisée | Revue de code |
| **Reproductibilité** | Versions figées (`requirements.txt`, `package-lock.json`), `.env.example` à jour | Installation vierge testée |
| **Matériel cible** | Doit tourner sur 16 Go de RAM et un GPU 4 Go VRAM | Choix des modèles (voir ARCHITECTURE.md) |

---

## 5. Contraintes matérielles et conséquences

| Contrainte | Conséquence assumée |
|---|---|
| GPU 4 Go VRAM | Pas de LLM 7B local de bonne qualité. On utilise une **API LLM** (abstraction permettant OpenAI/Groq/Mistral) + un petit modèle local optionnel en secours. |
| 16 Go RAM | Whisper `base`/`small` en int8 sur CPU, embeddings MiniLM (384 d), ChromaDB embarqué. Pas d'Airflow par défaut. |
| Pas de GPU dédié au serving | L'inférence ML (TF-IDF + linéaire) est triviale en CPU — c'est justement l'intérêt de ce choix. |

---

## 6. Décision honnête sur le Lip Sync

Un lip sync exact exige une **alignement phonème/audio** (ex. Montreal Forced
Aligner) ou un modèle audio→visème. Ce n'est pas réalisable de façon fiable dans
le budget matériel et le temps du projet.

**Approche réellement implémentée (phase 07) et défendable** :

1. **Voix de l'assistant** — le backend synthétise le texte en MP3 avec
   `edge-tts` (voix neuronales FR/EN/AR, sans clé). Le navigateur décode ce
   MP3 dans un `AudioBufferSourceNode` relié à un `AnalyserNode` : le niveau
   RMS réel pilote l'ouverture de la bouche et les bandes de fréquences
   choisissent le visème `aa`, `ee`, `ih`, `oh` ou `ou`. Si le service est
   hors ligne, on retombe sur `speechSynthesis` : les événements `boundary`
   (début de mot) déclenchent alors la bouche, avec un oscillateur de secours.
2. **Voix de l'utilisateur** — le micro est analysé en temps réel via un
   `AnalyserNode` (Web Audio API). Le niveau RMS du signal pilote directement
   l'ouverture de la bouche, exactement comme demandé : l'avatar « bouge avec
   la parole ». La reconnaissance vocale du navigateur transcrit la question.
3. Un `requestAnimationFrame` met à jour un simple objet partagé
   (`{ level, vowel, source }`), lu par la boucle de rendu Three.js. Aucun
   rendu React n'est déclenché à 60 fps.
4. Une enveloppe sinusoïdale évite les saccades ; la mâchoire se referme
   entre les mots.

C'est une **approximation visuelle crédible**, pas une transcription
phonétique. Ce point sera dit explicitement en soutenance.

---

## 7. User Stories principales

| ID | En tant que | Je veux | Afin de | Priorité |
|---|---|---|---|---|
| US-01 | Visiteur | voir l'avatar s'animer dès l'ouverture | être convaincu que l'assistant est vivant | OBL |
| US-02 | Visiteur | écrire une question et lire la réponse avec ses sources | vérifier l'information | OBL |
| US-03 | Visiteur | poser ma question à la voix | ne pas taper | OBL |
| US-04 | Visiteur | choisir la langue (FR/EN/AR) | être compris dans ma langue | OBL |
| US-05 | Utilisateur | retrouver mes conversations passées | reprendre un échange | OBL |
| US-06 | Admin | importer un PDF de l'entreprise | que l'avatar réponde avec nos infos | OBL |
| US-07 | Admin | voir quels documents sont indexés | savoir ce qui est couvert | OBL |
| US-08 | Admin | consulter la répartition des demandes par catégorie | prioriser le support | REC |
| US-09 | Admin | changer la tenue de l'avatar | personnaliser l'image de marque | REC |
| US-10 | Admin | supprimer un document | respecter la confidentialité | OBL |

---

## 8. Critères d'acceptation du projet (definition of done)

Le projet est considéré livrable si, et seulement si :

1. Les 4 agents LangGraph s'exécutent dans un workflow testé.
2. Une question sur un document importé renvoie une réponse **avec sources**.
3. Une question hors documents renvoie explicitement « je ne trouve pas ».
4. Les 3 langues fonctionnent en texte ; au moins FR et EN en audio complet.
5. L'avatar s'affiche, cligne des yeux et synchronise la bouche sur l'audio.
6. Le classifieur d'intentions renvoie une classe avec des métriques réelles documentées.
7. L'authentification protège le dashboard ; l'isolation par entreprise est testée.
8. `docker compose up` démarre la stack complète.
9. La CI GitHub Actions est verte.
10. Le README permet à un tiers d'installer le projet sans aide.
