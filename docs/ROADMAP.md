# AI Avatar — Planning de développement

> Ordre d'exécution non négociable. **Une phase n'est validée que si elle est
> testée réellement**, puis commitée et poussée séparément.
>
> **Planning daté** : voir [`PLANNING.md`](PLANNING.md) — 16 semaines, dépôt le
> 26/03/2027. **Conformité au brief officiel** : voir
> [`CAHIER_DES_CHARGES.md`](CAHIER_DES_CHARGES.md).

---

## 1. Principe de progression

```
CODE → TEST → DEBUG → RETEST → VALIDATION → COMMIT → PUSH → PHASE SUIVANTE
```

Règles de progression :

- Aucune phase suivante n'est entamée si la précédente n'est pas **VALIDÉE**.
- Un test non exécuté est déclaré `NOT TESTED`, jamais `PASS`.
- Chaque phase produit **un commit** avec un message conventionnel.
- Les phases 08 (ML), 09 (RAG) et 06 (avatar) peuvent être menées **en
  parallèle** une fois la phase 05 terminée : elles ne partagent aucun fichier.

---

## 2. Tableau des phases

| # | Phase | Objectif principal | Livrables clés | Dépend de |
|---|---|---|---|---|
| 01 | GitHub & initialisation | Squelette exécutable | Repo, structure, `.gitignore`, `.env.example`, README, React+Vite qui démarre, FastAPI qui répond, tests | — |
| 02 | Analyse & conception | Comprendre avant de coder | Cahier des charges, user stories, diagrammes UML (cas d'usage, séquence, classes, ER), architecture | 01 |
| 03 | Base de données | Persister proprement | Modèles SQLAlchemy, migrations Alembic, PostgreSQL Docker, tests CRUD | 02 |
| 04 | Backend FastAPI | Exposer l'API | Auth JWT, routers, services, schemas, gestion d'erreurs, Swagger, tests API | 03 |
| 05 | Frontend React | Interface utilisable | Routing, pages, design responsive, chat, auth, dashboard, client API | 04 |
| 06 | Avatar 3D | L'avatar existe | Scène R3F, VRM chargé, idle/clignement, expressions, tenues, import palette | 05 |
| 07 | Speech & Lip Sync | L'avatar parle | Micro, STT, TTS, 3 langues, lecture audio, visèmes synchronisés | 06 |
| 08 | Machine Learning | Classifier les demandes | Dataset, EDA, entraînement, **optimisation GridSearchCV**, évaluation, MLflow, modèle joblib, endpoint `/ml/predict` | 04 |
| 09 | RAG | Répondre avec les documents | Upload, extraction, chunking, embeddings, Chroma, retrieval, sources, tests | 04 |
| 10 | Multi-Agent | Orchestrer l'intelligence | 4 agents LangGraph, état, **Tools LangChain**, **serveur MCP**, **mémoire court + long terme**, guardrails, tests unitaires + intégration | 07, 08, 09 |
| 11 | Intégration globale | Tout fait UNE application | Scénario bout en bout : voix → texte → agents → RAG → voix → lèvres + **évaluation qualité des réponses (jeu d'or)** | 05–10 |
| 12 | Data Engineering | Industrialiser les données | Pipeline ETL, contrôles qualité, logs, rapport, orchestration | 09 |
| 13 | Sécurité | Durcir l'ensemble | Authz, validation fichiers, anti-injection, secrets, tests de sécurité, **checklist OWASP**, **registre RGPD**, **conformité AI Act** | 11 |
| 14 | Tests globaux | Prouver la stabilité | Suite complète, tests E2E, **mesure de couverture (pytest-cov / vitest)**, rapport de tests, corrections bloquantes | 13 |
| 15 | Docker & MLOps | Rendre déployable | Dockerfiles, compose complet, CI GitHub Actions, Prometheus/Grafana, MLflow | 14 |
| 16 | Déploiement | Mettre en ligne | Backend + frontend + base déployés, URLs vérifiées, logs, tests prod | 15 |
| 17 | Livraison | Soutenir le projet | README final, doc technique/API, **guide d'utilisation**, UML, rapport, support de présentation, Q&A, **export du board Jira/Trello** | 16 |

---

## 3. Détail des jalons critiques

### Jalon A — « Ça démarre » (fin phase 01)

- `npm run build` passe sans erreur.
- `pytest` passe.
- `uvicorn` répond `200` sur `/api/v1/health`.
- Le frontend affiche l'état réel du backend (pas une valeur codée en dur).
- Commit `chore: initialize project structure`.

### Jalon B — « Ça persiste » (fin phase 04)

- Créer un compte, se connecter, obtenir un JWT, appeler une route protégée.
- Un mot de passe n'apparaît **jamais** en clair en base (vérifié en SQL).
- Swagger accessible sur `/docs`.

### Jalon C — « Ça parle » (fin phase 07)

- Une question tapée → réponse vocale → bouche synchronisée.
- Micro refusé → message d'erreur, pas de crash.
- Les 3 langues répondent en texte ; FR et EN au moins en audio.

### Jalon D — « Ça réfléchit » (fin phase 10)

- Question sur un PDF importé → réponse + sources affichées.
- Question hors documents → « je ne trouve pas cette information ».
- Les 4 agents apparaissent dans la trace LangGraph.

### Jalon E — « C'est livrable » (fin phase 15)

- `docker compose up` → stack complète opérationnelle.
- CI verte.
- Grafana affiche de vraies métriques.

---

## 4. Estimation d'effort (indicative)

Volontairement exprimée en **sessions de travail**, pas en dates, pour rester
honnête : le rythme dépend de l'apprentissage.

| Phases | Effort relatif | Commentaire |
|---|---|---|
| 01–05 (fondations) | 40 % | Le plus formateur : structure, auth, CRUD, UI |
| 06–07 (avatar + voix) | 20 % | Beaucoup d'itérations visuelles, difficile à estimer |
| 08–09 (ML + RAG) | 20 % | Pipeline à stabiliser, dataset à valider |
| 10–11 (agents + intégration) | 10 % | S'appuie sur tout le reste |
| 12–17 (industrialisation) | 10 % | Docker, CI, doc, déploiement |

---

## 5. Risques identifiés et parades

| Risque | Impact | Parade |
|---|---|---|
| Pas de clé API LLM | Bloquant pour la démo | Abstraction `LLMProvider` + fallback local + réponses de secours testées |
| Modèle VRM sans licence claire | Juridique / soutenance | Utiliser un VRM de démonstration VRM Consortium, licence affichée dans `docs/` |
| Whisper lent en CPU | UX dégradée | Modèle `base` int8, audio court (< 30 s), feedback visuel « transcription… » |
| Dataset MASSIVE inaccessible | Phase 08 bloquée | Plan B : dataset construit et documenté manuellement (provenance explicite) |
| ChromaDB + isolation multi-tenant mal filtrée | Fuite de données | Test automatisé : requête avec `company_id=A` ne retourne jamais `B` |
| Scope trop large | Projet inachevé | Priorisation OBL/REC/OPT : on livre d'abord les OBL complets |

---

## 6. Convention de commits

| Préfixe | Usage |
|---|---|
| `chore:` | Outillage, configuration, dépendances |
| `docs:` | Documentation |
| `feat:` | Nouvelle fonctionnalité |
| `fix:` | Correction de bug |
| `test:` | Ajout/modification de tests |
| `refactor:` | Réorganisation sans changement de comportement |
| `ci:` | Pipelines CI/CD |
| `style:` | Formatage, CSS |

Exemple : `feat(rag): add document upload with chunking and embeddings`
