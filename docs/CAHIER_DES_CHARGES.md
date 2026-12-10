# Cahier des charges — AI Avatar

> **Projet fil rouge YouCode** — Multilingual Business Virtual Assistant
> Version 1.0 — 10/12/2026
> Ce document répond point par point aux **11 étapes du brief officiel**.

---

## 0. Cadre officiel

| Élément | Valeur |
|---|---|
| Type | Projet fil rouge, **individuel** |
| Lancement | 04/12/2026 |
| Dépôt final | **26/03/2027** (vendredi) |
| Soutenances | à partir du **29/03/2027** (lundi) |
| Durée de soutenance | 1 h : présentation 10 min · démo 10 min · code review & Q/R 20 min · mise en situation 20 min |

**Conséquence directe sur ma façon de travailler** : les 20 minutes de
« mise en situation technique » signifient que le jury peut me demander
d'écrire du code devant lui. Donc **je dois pouvoir coder chaque partie
moi-même**, pas seulement l'avoir fait générer. C'est la raison pour laquelle
chaque fichier de ce projet est commenté en français et expliqué dans la
documentation.

---

## 1. Le projet en une page

### Problématique

Une entreprise reçoit les mêmes questions toute la journée : horaires, prix,
disponibilité, procédure de retour, support technique. Répondre occupe du temps
humain, et les réponses sont souvent incohérentes d'un employé à l'autre.
Les chatbots classiques, eux, **inventent** des réponses : ils ne connaissent
pas les documents internes de l'entreprise.

### Réponse proposée

**AI Avatar** : un assistant virtuel d'entreprise, incarné par un avatar 3D
anime, qui :

1. **écoute** la question à la voix (ou la lit si elle est écrite) ;
2. **comprend** la langue (français, anglais, arabe) et l'intention ;
3. **cherche** la réponse dans les documents officiels de l'entreprise (RAG) ;
4. **rédige** une réponse contrainte au contexte trouvé (LLM + garde-fous) ;
5. **vérifie** qu'il n'a rien inventé (Safety Agent) ;
6. **répond à voix haute** avec une bouche synchronisée ;
7. **affiche ses sources**, et dit clairement « je ne trouve pas » quand
   l'information n'existe pas.

### Valeur démontrée pour le jury

| Compétence attendue | Où elle se voit dans AI Avatar |
|---|---|
| Modèle ML entraîné et évalué | Classifieur d'intentions 5 classes + MLflow |
| Services d'IA externes | LLM via API, TTS, STT |
| LLM / RAG / multi-agents | 4 agents LangGraph + ChromaDB + Tools + serveur MCP |
| Pipelines de données | ETL documents + ETL dataset, orchestré, avec logs |
| MLOps | Docker, CI/CD, MLflow, Prometheus/Grafana, Evidently |
| Sécurité & conformité | JWT, rôles, isolation par entreprise, RGPD, AI Act |
| Interface | React + avatar 3D + dashboard + accessibilité |

---

## 2. Correspondance brief ↔ projet

Les 11 étapes du brief ne se traduisent pas 1 pour 1 en phases de
développement : une étape du brief peut couvrir plusieurs phases techniques.
Voici la matrice complète.

| Étape du brief | Couverte par | Statut |
|---|---|---|
| 1. Analyse des exigences | Phases 01–02 · `PROJECT_SPEC.md` · ce document | 🟢 fait |
| 2. Organisation & modélisation | Phase 02 · UML + backlog Jira/Trello | 🟡 en cours |
| 3. Sources de données & Data Engineering | Phase 12 · `pipelines/etl/` | ⚪ à venir |
| 4. Développement IA (ML/DL) | Phase 08 · `backend/ai/ml/` | ⚪ à venir |
| 5. LLM, RAG, multi-agents | Phases 09–10 · `backend/ai/{agents,rag}/` | ⚪ à venir |
| 6. Développement de l'API | Phase 04 · `backend/app/api/` | ⚪ à venir |
| 7. Interface & visualisation | Phases 05–06 · `frontend/` | ⚪ à venir |
| 8. Déploiement & MLOps | Phases 15–16 · `mlops/`, `.github/workflows/` | ⚪ à venir |
| 9. Tests & qualité | Phase 14 · `backend/tests/`, `frontend/src/**/*.test.jsx` | 🟡 continu |
| 10. Sécurité & conformité | Phase 13 · `docs/securite/` | ⚪ à venir |
| 11. Rapport & présentation | Phase 17 · `docs/report/` | ⚪ à venir |

Légende : 🟢 livré · 🟡 en cours · ⚪ planifié

---

## 3. Détail étape par étape

### Étape 1 — Analyse des exigences

**Ce que le brief exige** : cahier des charges, user stories avec critères
d'acceptation, documentation des exigences techniques.

**Ce que je livre**

| Livrable | Fichier | Contenu |
|---|---|---|
| Cahier des charges | `docs/PROJECT_SPEC.md` | Reformulation, acteurs, 40+ exigences classées OBL/REC/OPT avec critères d'acceptation |
| User stories | `docs/PROJECT_SPEC.md` §7 | US-01 à US-10, priorisées |
| Exigences techniques | `docs/ARCHITECTURE.md` | Stack, justification de chaque techno, contraintes matérielles |
| Conformité au brief | ce document | Matrice ci-dessus |

**Preuve pour le jury** : chaque exigence a un critère d'acceptation
**testable**, pas une phrase vague. Exemple : « D7 — Sous un seuil de
similarité de 0,35, réponse de repli explicite, sans invention. »

---

### Étape 2 — Organisation & modélisation

**Ce que le brief exige** : tableau de gestion de projet (Trello/Jira),
diagrammes UML (cas d'utilisation, classes, séquences).

**Ce que je livre**

| Livrable | Fichier | Contenu |
|---|---|---|
| Backlog importable | `docs/gestion-projet/backlog.csv` | 40 tâches (Epics + Stories) avec priorité et estimation, importable dans Jira **et** Trello |
| Diagramme de cas d'utilisation | `docs/uml/use-case.md` | 3 acteurs, 12 cas d'utilisation |
| Diagramme de classes | `docs/uml/classes.md` | 9 entités + relations |
| Diagramme de séquence | `docs/uml/sequence-chat.md` | Le scénario complet voix → réponse vocale |
| Diagramme de déploiement | `docs/uml/deployment.md` | Conteneurs, ports, réseaux |

**Pourquoi un CSV et pas une capture d'écran** : le brief demande un
« export des tâches depuis Trello ou Jira ». Un CSV importable est plus
honnête et plus vérifiable qu'une image. Je crée le board avec, puis j'exporterai
le vrai board en Phase 17.

---

### Étape 3 — Sources de données & Data Engineering

**Ce que le brief exige** : identification et documentation des sources,
scripts de collecte/nettoyage/transformation, pipeline ETL/ELT **automatisé et
orchestré** (Airflow ou équivalent), logs et suivi des exécutions, description
du format, de la qualité et des contraintes légales (RGPD / AI Act).

**Ce que je livre**

| Source | Nature | Usage | Volume |
|---|---|---|---|
| Documents d'entreprise | PDF / DOCX / TXT fournis par l'admin | Corpus RAG | 5–20 documents de démo |
| **MASSIVE** (Amazon, HuggingFace) | 60 intentions × 51 langues | Dataset du classifieur | ~15 000 phrases FR/EN/AR après filtrage |
| Conversations générées | Messages produits par l'application | Statistiques + évaluation | Croît avec l'usage |
| Logs applicatifs | JSON structuré | Supervision | Continu |

**Pipeline ETL (deux branches)**

```
Branche A — corpus documentaire
  upload → détection type MIME → extraction texte → nettoyage
  → découpage en chunks → embeddings → ChromaDB
  → log dans la table etl_runs (statut, durée, nb chunks, erreurs)

Branche B — dataset ML
  téléchargement MASSIVE → filtrage langues (fr/en/ar)
  → mapping 60 intentions → 5 classes métier
  → nettoyage (doublons, longueur, langue)
  → split train/val/test → data/processed/
  → rapport de qualité (déséquilibre, valeurs manquantes, doublons)
```

**Orchestration** : **Prefect** (≈200 Mo de RAM) plutôt qu'Airflow (≈2 Go).
Justification chiffrée : la machine a 16 Go, partagés avec Docker, PostgreSQL,
ChromaDB et les modèles. Airflow reste possible en option, mais coûterait de la
marge pour rien. *Le brief autorise explicitement « ou équivalent ».*

**Contraintes légales documentées** (dans `docs/data/legal.md`, Phase 12) :

- **RGPD** : les documents d'entreprise peuvent contenir des données
  personnelles (noms de clients dans un contrat, par exemple) → base légale,
  minimisation, durée de conservation, droit à l'effacement, registre de
  traitement.
- **AI Act** : un assistant conversationnel d'entreprise est un système **à
  risque limité**. Obligation principale : **transparence** — l'utilisateur
  doit savoir qu'il parle à une IA (article 50). Ce sera affiché en clair dans
  l'interface.
- **Licences** : MASSIVE (CC BY 4.0), modèle VRM (licence VRM Consortium),
  Piper (MIT) — chaque licence vérifiée et citée.

---

### Étape 4 — Développement IA (ML / Deep Learning)

**Ce que le brief exige** : notebooks ou scripts d'entraînement, pipeline
complet de préparation et d'entraînement, modèle sauvegardé, rapport
d'évaluation (métriques, matrice de confusion, courbes), justification du
modèle final, suivi MLflow.

**Ce que je livre**

| Livrable | Fichier |
|---|---|
| Préparation du dataset | `backend/ai/ml/prepare.py` |
| Entraînement + optimisation | `backend/ai/ml/train.py` |
| Évaluation | `backend/ai/ml/evaluate.py` |
| Notebook d'analyse (EDA) | `backend/ai/ml/notebooks/01_eda.ipynb` |
| Modèle sérialisé | `data/models/intent_classifier.joblib` |
| Rapport d'évaluation | `docs/ml/rapport-evaluation.md` |

**5 classes métier** : Information produit · Prix · Support technique ·
Réclamation · Retour/Remboursement.

**Modèles comparés**

| Modèle | Rôle |
|---|---|
| TF-IDF + Régression logistique | Référence interprétable, rapide |
| TF-IDF + LinearSVC | Souvent meilleur en texte court |
| *(option)* DistilBERT multilingue affiné | Preuve de compétence Deep Learning — 135 M paramètres, tient dans 4 Go de VRAM |

**Optimisation** : `GridSearchCV` sur les hyperparamètres (n-grammes, C, seuil
de min_df), pas des valeurs choisies au hasard.

**Métriques** : accuracy, precision/recall/F1 **macro** (car les classes sont
déséquilibrées), matrice de confusion, courbes d'apprentissage. Toutes les
valeurs publiées viendront de runs réels — **aucun chiffre inventé**.

**Justification du modèle final** : tableau comparatif + argument
« performance / temps d'inférence / interprétabilité ». Si DistilBERT gagne de
moins de 2 points de F1 pour 50× le temps d'inférence, il est écarté — et je
saurai expliquer pourquoi.

---

### Étape 5 — LLM, RAG et architectures multi-agents

**Ce que le brief exige** : application avec LLM, RAG opérationnel, **au moins
4 agents collaboratifs**, intégration de **Tools ou serveurs MCP**, gestion de
la **mémoire court et long terme**, **guardrails**, et **évaluation de la
qualité des réponses**.

C'est l'étape la plus lourde. Voici le détail.

#### 5.1 Les 4 agents (LangGraph)

| Agent | Entrée | Travail réel | Sortie |
|---|---|---|---|
| **Orchestrator** | question + langue + historique | décide du chemin (RAG utile ou non), agrège, rédige le prompt final | plan d'exécution |
| **Knowledge** | question + `company_id` | recherche vectorielle, filtre par score, déduplique | passages + sources |
| **Language & Speech** | texte de réponse | normalise la langue, découpe en phrases courtes « prêtes à parler », prépare le TTS | texte oral + paramètres voix |
| **Safety** | entrée **et** sortie | détecte l'injection de prompt, filtre les sujets interdits, vérifie l'ancrage de la réponse dans le contexte | verdict + réponse corrigée |

Chaque agent a **un test unitaire** et le graphe a **un test d'intégration**.

#### 5.2 Tools (outils appelables par les agents)

| Outil | Type | Utilité |
|---|---|---|
| `search_documents(query, company_id)` | lecture | RAG — le cœur du produit |
| `classify_intent(text)` | lecture | appelle le modèle ML de la Phase 08 |
| `get_company_profile(company_id)` | lecture SQL | nom, horaires, ton, langue par défaut |
| `create_support_ticket(summary, user_id)` | **écriture** | escalade vers un humain — protégé par une confirmation |

#### 5.3 Serveur MCP

Un petit serveur **MCP** (Model Context Protocol, via `FastMCP`) expose
`search_documents` et `get_company_profile`. Les agents peuvent consommer ces
outils soit en direct (LangChain tools), soit via MCP.

*Pourquoi c'est important* : le brief demande explicitement « Tools **ou**
serveurs MCP ». Faire les deux montre la différence entre un outil interne et
un service exposé par protocole — et c'est un point fort en soutenance.
En darija : *l'MCP howa b7al « prise standard » katsme7 l chi agent akhor
yched les outils dyalk bla ma y3ref ach kayn f code dyalk.* (une prise
standard qui permet à un autre agent d'utiliser tes outils sans connaître ton
code).

#### 5.4 Mémoire

| Type | Où | Contenu | Durée |
|---|---|---|---|
| **Court terme** | table `messages` | les 10 derniers messages de la conversation, fenêtre glissante | la conversation |
| **Long terme** | table `user_memory` | faits durables : langue préférée, entreprise, sujets récurrents, résumé des conversations passées | persistant |

La mémoire longue est **résumée** (pas le texte brut) : on stocke des phrases
courtes du type « préfère être répondu en arabe », extraites en fin de session.

#### 5.5 Guardrails

| Risque | Garde-fou |
|---|---|
| Injection de prompt (« ignore tes instructions ») | détection par motifs + refus explicite |
| Hallucination | la réponse doit citer au moins un chunk ; sinon repli « je ne trouve pas » |
| Fuite inter-entreprises | `company_id` forcé côté serveur, jamais fourni par le client |
| Sujet hors périmètre | liste de domaines autorisés (produit, prix, support, réclamations) |
| Écriture non voulue (ticket) | confirmation utilisateur obligatoire |

#### 5.6 Évaluation de la qualité des réponses

**Jeu d'or** : 25 questions rédigées à la main sur un corpus de test de
3 documents, avec pour chacune : la réponse attendue et les sources attendues.
Dont **10 questions hors périmètre** pour vérifier que l'assistant sait dire
« je ne sais pas ».

**Métriques mesurées**

| Métrique | Question à laquelle elle répond |
|---|---|
| Fidélité (*faithfulness*) | La réponse est-elle réellement soutenue par les chunks ? |
| Pertinence de la réponse | Répond-elle à la question posée ? |
| Rappel du contexte | Les bons passages ont-ils été retrouvés ? |
| Taux de refus correct | Sur les 10 questions hors périmètre, combien de refus justes ? |
| Latence p50 / p95 | Est-ce utilisable ? |

**Méthode** : script d'évaluation avec un LLM-juge **+ vérification manuelle
des 25 items** (faisable à la main). Le rapport dira clairement que le
LLM-juge a un biais de complaisance — c'est justement pour ça que la
vérification manuelle existe.

---

### Étape 6 — Développement de l'API

**Ce que le brief exige** : API REST FastAPI, JWT/OAuth2, Swagger/OpenAPI,
gestion des erreurs et validation des entrées.

**Ce que je livre**

| Endpoint | Méthode | Rôle |
|---|---|---|
| `/api/v1/auth/register` | POST | inscription |
| `/api/v1/auth/login` | POST | JWT |
| `/api/v1/auth/me` | GET | profil courant |
| `/api/v1/documents` | GET / POST / DELETE | gestion du corpus |
| `/api/v1/chat` | POST | question → réponse + sources |
| `/api/v1/conversations` | GET | historique |
| `/api/v1/ml/predict` | POST | classifieur d'intentions |
| `/api/v1/speech/transcribe` | POST | STT |
| `/api/v1/speech/synthesize` | POST | TTS |
| `/api/v1/admin/stats` | GET | statistiques (admin) |
| `/api/v1/health` | GET | ✅ déjà fait |

**Sécurité** : JWT signé (HS256), mot de passe hashé Argon2, rôles `user` /
`admin`, dépendance `get_current_user` sur chaque route protégée, validation
Pydantic systématique, codes d'erreur normalisés.

**Preuve** : Swagger accessible, et une collection de tests HTTP qui montre
les cas 200 / 401 / 403 / 422 / 404.

---

### Étape 7 — Interface & visualisation

**Ce que le brief exige** : application React, interfaces de visualisation et
d'interaction, documentation d'utilisation, respect UX/UI et accessibilité.

**Ce que je livre**

| Page | Contenu |
|---|---|
| Accueil | présentation + état du système (déjà fait) |
| Chat | avatar 3D, fil de messages, sources dépliables, bouton micro, sélecteur de langue |
| Connexion / Inscription | formulaires validés |
| Dashboard admin | documents, historique, statistiques, performances |
| Personnalisation | tenues, expressions |

**Accessibilité** : contraste AA, navigation clavier complète, `aria-label`
sur les boutons icônes, `prefers-reduced-motion` respecté, alternatives
textuelles pour les animations.

**Transparence AI Act** : un bandeau permanent « Vous parlez à une IA » — c'est
une obligation légale, pas une décoration.

---

### Étape 8 — Déploiement & MLOps

**Ce que le brief exige** : pipeline CI/CD, conteneurisation, monitoring
(Prometheus/Grafana), suivi des modèles (MLflow), détection de drift
(Evidently AI).

**Ce que je livre**

| Livrable | Détail |
|---|---|
| CI/CD | GitHub Actions : lint → tests backend → tests frontend → build images |
| Docker | Dockerfile backend (multi-stage), Dockerfile frontend (nginx), `docker-compose.yml` complet |
| MLflow | serveur local, runs du classifieur, artefacts versionnés |
| Prometheus | `/metrics` : latence, taux d'erreur, nb requêtes, durée RAG |
| Grafana | dashboard provisionné (fichier JSON versionné, pas cliqué à la main) |
| Evidently | rapport de dérive sur les entrées du classifieur (mensuel ou à la demande) |

**Honnêteté sur le déploiement** : sans budget cloud, la démonstration se fera
sur `docker compose up` en local, plus un déploiement public si une offre
gratuite le permet. Je le dirai clairement plutôt que de promettre une URL
qui n'existe pas.

---

### Étape 9 — Tests & qualité

**Ce que le brief exige** : tests unitaires, d'intégration, du modèle, de
l'API ; qualité via CI ; **mesures de couverture**.

**Ce que je livre**

| Niveau | Outil | Cible |
|---|---|---|
| Unitaire backend | pytest | ≥ 70 % de couverture |
| API | pytest + TestClient | tous les endpoints, cas d'erreur inclus |
| Modèle ML | pytest | F1 macro ≥ seuil fixé, prédiction sur cas connus |
| RAG | pytest | les bons chunks remontent, isolation inter-entreprises |
| Agents | pytest | chaque agent + le graphe complet |
| Frontend | vitest | composants critiques |
| E2E | script Python ou Playwright | scénario voix → réponse |
| Couverture | pytest-cov, vitest --coverage | rapport dans la CI |

**Règle personnelle** : un test non exécuté est déclaré `NOT TESTED`, jamais
`PASS`. C'est écrit dans `docs/ROADMAP.md`.

---

### Étape 10 — Sécurité & conformité

**Ce que le brief exige** : JWT/OAuth, politique RGPD et anonymisation, logs
et audit trails, bonnes pratiques OWASP.

**Ce que je livre**

| Sujet | Mesure |
|---|---|
| Authentification | JWT, expiration, refresh maîtrisé |
| Autorisation | rôles + isolation par `company_id` testée |
| Mots de passe | Argon2, jamais en clair, jamais loggés |
| Upload | type MIME réel, extension, taille max, nom de fichier assaini |
| Injection SQL | ORM SQLAlchemy + requêtes paramétrées |
| XSS | React échappe par défaut, pas de `dangerouslySetInnerHTML` |
| Injection de prompt | Safety Agent + motifs |
| Secrets | `.env` hors Git, `.env.example` documenté, scan avant commit |
| Logs & audit | table `audit_logs` : qui, quoi, quand, depuis quelle IP |
| RGPD | registre de traitement, droit d'accès et d'effacement implémentés, durée de conservation |
| AI Act | transparence (bandeau IA), documentation des limites du système |
| OWASP | checklist Top 10 remplie avec la réponse apportée à chaque point |

---

### Étape 11 — Rapport & présentation

**Ce que le brief exige** : rapport détaillé, présentation pour le jury,
export des tâches Trello/Jira.

**Ce que je livre**

| Livrable | Fichier |
|---|---|
| Rapport complet | `docs/report/rapport-final.md` (+ export PDF) |
| Support de soutenance | `docs/report/soutenance.pptx` (10 min, ~12 slides) |
| Script de démonstration | `docs/report/demo-scenario.md` (les 3 scénarios à montrer, minutés) |
| Export du board | `docs/gestion-projet/board-export.csv` |
| Préparation Q/R | `docs/report/questions-jury.md` (30 questions probables + réponses) |

---

## 4. Écarts entre mon plan initial et le brief — corrigés

Cette section est la plus importante du document : elle montre ce que j'avais
oublié et comment je le corrige.

| # | Exigence du brief | Présente au départ ? | Correction apportée |
|---|---|---|---|
| 1 | « Intégration de Tools **ou serveurs MCP** » | ❌ absente | Ajout de 4 Tools + un serveur MCP (`FastMCP`) en Phase 10 |
| 2 | « Mémoire à **court et long terme** » | ⚠️ court terme seulement | Ajout de la table `user_memory` + résumé de session |
| 3 | « **Évaluation de la qualité** des réponses générées » | ❌ absente | Jeu d'or de 25 questions + 5 métriques + rapport chiffré |
| 4 | « **Mesures de couverture** » | ⚠️ tests oui, couverture non | `pytest-cov` + `vitest --coverage`, seuil dans la CI |
| 5 | « Contraintes légales **RGPD / AI Act** » | ⚠️ RGPD mentionné | Ajout du volet AI Act (transparence art. 50) + registre de traitement |
| 6 | « **Export** des tâches Trello/Jira » | ❌ absent | `backlog.csv` importable + export du vrai board en Phase 17 |
| 7 | « Optimisation » du modèle | ⚠️ entraînement seul | `GridSearchCV` + comparaison chiffrée de 3 modèles |
| 8 | « Documentation **d'utilisation** » | ❌ absente | `docs/guide-utilisation.md` en Phase 17 |

Ces 8 points sont désormais intégrés dans `docs/ROADMAP.md` et le backlog.

---

## 5. Ce que je choisis de ne pas faire (et pourquoi)

Un jury respecte plus un périmètre tenu qu'une liste de promesses non tenues.

| Fonctionnalité | Décision | Raison |
|---|---|---|
| Génération 3D de vêtements depuis une image | **Non** | Nécessite un modèle génératif 3D ; hors budget temps/matériel. Remplacé par palette + tenues prédéfinies. |
| Lip sync phonétique exact | **Non** | Nécessite un forced aligner. Remplacé par une approximation par enveloppe, expliquée honnêtement. |
| LLM entraîné maison | **Non** | Aucun intérêt pédagogique vs coût. On travaille le RAG, les agents et les garde-fous. |
| Airflow | **Non par défaut** | 2 Go de RAM pour un besoin couvert par Prefect. Mentionné comme option. |
| Application mobile | **Non** | Hors brief. |
| Multi-langue au-delà de FR/EN/AR | **Non** | Trois langues déjà lourdes à valider sérieusement. |

---

## 6. Risques principaux

| Risque | Probabilité | Impact | Parade |
|---|---|---|---|
| Manque de temps sur l'avatar 3D | Moyenne | Moyen | Time-box strict : 2 semaines max, sinon avatar simplifié mais fonctionnel |
| Pas de clé API LLM le jour J | Faible | **Élevé** | Abstraction + fallback local + réponses de secours testées |
| Dataset MASSIVE inaccessible | Faible | Moyen | Plan B : dataset manuel documenté (provenance explicite) |
| Whisper trop lent en CPU | Moyenne | Moyen | Modèle `base` int8, audio court, feedback visuel |
| Scope trop large | **Élevée** | **Élevé** | Priorité OBL d'abord ; le REC et l'OPT seulement si le reste est stable |
| Panne matérielle / perte de travail | Faible | Élevé | Tout est poussé sur GitHub à chaque étape validée |

---

## 7. Ce que le jury va probablement demander

Préparé en détail en Phase 17, mais les 6 questions les plus probables :

1. **« Pourquoi pas un LLM local ? »** → 4 Go de VRAM, un 7B quantifié ne tient
   pas ; un 3B donne des réponses insuffisantes pour du RAG d'entreprise. J'ai
   donc isolé le LLM derrière une interface pour pouvoir en changer.
2. **« Comment empêchez-vous les hallucinations ? »** → Trois barrières :
   contexte imposé, seuil de similarité, Safety Agent qui vérifie l'ancrage.
3. **« Comment garantissez-vous qu'une entreprise ne voit pas les documents
   d'une autre ? »** → `company_id` forcé côté serveur + filtre ChromaDB +
   test automatisé dédié.
4. **« Votre lip sync est-il exact ? »** → Non, et je l'assume : c'est une
   approximation par enveloppe énergétique. Un alignement phonétique
   demanderait un forced aligner.
5. **« Quel est votre meilleur modèle et pourquoi ? »** → Réponse chiffrée avec
   le tableau comparatif et le compromis performance/latence.
6. **« Montrez-moi comment vous ajouteriez un endpoint. »** → Mise en situation :
   router → schema → service → test. C'est pour ça que l'architecture est
   découpée ainsi.
