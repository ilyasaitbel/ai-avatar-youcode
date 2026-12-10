# Planning de réalisation — 10/12/2026 → 26/03/2027

> 16 semaines, 106 jours. Dépôt le **vendredi 26/03/2027**, soutenance à partir
> du **lundi 29/03/2027**.
> Ce planning est **daté** et **réaliste** : il prévoit les fêtes, et il garde
> une semaine de marge avant le dépôt.

---

## 1. Règles de conduite du planning

1. **Une phase = un commit poussé.** Pas de « je commiterai à la fin ».
2. **Le vendredi est un jour de clôture**, pas de démarrage : on valide ce qui
   est fait, on pousse, on écrit le rapport de phase.
3. **Règle des 80 %** : si une phase dépasse de 80 % son budget temps, on
   **réduit le périmètre** (on passe une fonctionnalité en OPT) plutôt que de
   décaler tout le planning. Un projet livré avec 90 % des fonctions vaut
   mieux qu'un projet parfait à 60 %.
4. **Les phases 06 (avatar) et 08 (ML) sont time-boxées** : ce sont les deux
   qui peuvent exploser en durée.
5. **Aucune semaine sans commit.** Une semaine vide est un signal d'alerte.

---

## 2. Calendrier semaine par semaine

| Sem. | Dates | Phase | Objectif de la semaine | Livrable vérifiable |
|---|---|---|---|---|
| **S01** | 07 → 13/12/26 | 01 ✅ + 02 | Socle technique + cahier des charges | Repo, API, UI, docs ✅ |
| **S02** | 14 → 20/12/26 | 02 | UML complet + board Jira/Trello | 4 diagrammes, backlog importé |
| **S03** | 21 → 27/12/26 | 03 | Base de données | Modèles, migrations, CRUD testé |
| **S04** | 28/12 → 03/01/27 | 04 | Auth JWT + rôles | Register/login/me, 401/403 testés |
| **S05** | 04 → 10/01/27 | 04 | API complète (documents, chat, erreurs) | Swagger, tests API verts |
| **S06** | 11 → 17/01/27 | 05 | Frontend : routing, auth, chat texte | Chat qui écrit en base |
| **S07** | 18 → 24/01/27 | 06 | Avatar 3D : VRM, idle, clignement | Avatar visible et vivant |
| **S08** | 25 → 31/01/27 | 07 | Speech : micro, STT, TTS, lip sync | Question vocale → réponse vocale |
| **S09** | 01 → 07/02/27 | 08 | ML : dataset, entraînement, MLflow | Modèle + métriques réelles |
| **S10** | 08 → 14/02/27 | 09 | RAG : upload, chunking, Chroma, sources | Réponse avec sources |
| **S11** | 15 → 21/02/27 | 10 | 4 agents + Tools + MCP + mémoire | Graphe LangGraph traçable |
| **S12** | 22 → 28/02/27 | 10–11 | Guardrails + intégration + évaluation qualité | Jeu d'or noté, scénario E2E |
| **S13** | 01 → 07/03/27 | 12–13 | ETL + sécurité + RGPD/AI Act | Pipeline ETL, checklist OWASP |
| **S14** | 08 → 14/03/27 | 14 | Tests globaux + couverture | Rapport de tests, couverture ≥ 70 % |
| **S15** | 15 → 21/03/27 | 15–16 | Docker, CI/CD, monitoring, déploiement | `docker compose up` + CI verte |
| **S16** | 22 → 26/03/27 | 17 | Rapport, PPT, démo, dépôt | Dossier complet déposé |

### Semaines à capacité réduite

- **S03 et S04** (21/12 → 03/01) tombent sur les fêtes. Charge prévue : **50 %**.
  C'est pour cela que la base de données est seule en S03, et que l'auth
  démarre en S04 sans autre engagement.
- Si ces deux semaines sont perdues, on ne décale pas : on compense en S05–S06
  en réduisant le dashboard à sa version minimale (documents + historique).

---

## 3. Jalons de décision

| Jalon | Date | Question à se poser | Si NON |
|---|---|---|---|
| **J1** — Socle | 13/12/26 | L'app démarre-t-elle et les tests passent-ils ? | On ne continue pas : on répare |
| **J2** — Conception | 20/12/26 | Les UML correspondent-ils au code réellement écrit ? | On corrige les diagrammes avant de coder la suite |
| **J3** — Auth | 10/01/27 | Peut-on s'inscrire, se connecter, appeler une route protégée ? | Bloquant : tout le reste en dépend |
| **J4** — Avatar | 24/01/27 | L'avatar s'affiche-t-il sans erreur console ? | On simplifie (avatar statique + expressions) et on passe |
| **J5** — Voix | 31/01/27 | Une question vocale produit-elle une réponse vocale ? | On garde le texte, la voix devient REC |
| **J6** — IA | 14/02/27 | Réponse avec sources sur un vrai document ? | On réduit le RAG à 1 format (PDF) et on documente |
| **J7** — Agents | 28/02/27 | Les 4 agents s'exécutent-ils dans un graphe testé ? | On fusionne Language&Speech dans l'Orchestrator et on l'explique |
| **J8** — Livrable | 14/03/27 | La CI est-elle verte et la stack démarre-t-elle ? | On gèle les fonctionnalités et on ne fait plus que de la stabilisation |

---

## 4. Répartition de l'effort

| Bloc | Semaines | Poids | Commentaire |
|---|---|---|---|
| Fondations (01–05) | S01–S06 | 37 % | Le plus formateur, le plus sûr |
| Avatar + voix (06–07) | S07–S08 | 12 % | Time-boxé, itérations visuelles |
| IA (08–11) | S09–S12 | 25 % | Le cœur de la note technique |
| Industrialisation (12–16) | S13–S16 | 19 % | Souvent sous-estimé : c'est là qu'on perd des points |
| Rapport & soutenance (17) | S16 | 7 % | À ne pas bacler : 10 min de présentation = 1/6 de la note |

---

## 5. Plan de secours si le retard s'accumule

Ordre de sacrifice, du moins grave au plus grave :

1. **Dashboard** → version minimale (liste documents + historique), statistiques
   en tableau brut au lieu de graphiques.
2. **Personnalisation avatar** → 1 seule tenue, on garde le catalogue en
   démonstration statique *clairement annoncé comme non implémenté*.
3. **Arabe en audio** → arabe en texte seulement, expliqué.
4. **Evidently / drift** → rapport généré une seule fois, pas automatisé.
5. **Déploiement public** → `docker compose` local + capture vidéo.

**Ce qu'on ne sacrifie jamais** : le RAG avec sources, les 4 agents, le modèle
ML évalué, l'authentification, les tests, la CI. Ce sont les critères de
performance explicitement listés dans le brief.

---

## 6. Suivi hebdomadaire

Chaque vendredi, je remplis ce tableau dans le rapport de phase :

| Semaine | Prévu | Réalisé | Écart | Décision |
|---|---|---|---|---|
| S01 | Socle + docs | ✅ | 0 | — |
| S02 | | | | |
| … | | | | |

Ce suivi est aussi la matière première de l'export Trello/Jira demandé par le
brief.
