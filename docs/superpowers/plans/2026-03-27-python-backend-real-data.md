# Python Backend Real Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the mock-only local demo with a real Python backend, a local SQLite database, and live Zhipu model integration while keeping the existing student and teacher demo flows working.

**Architecture:** Build a FastAPI backend managed by `uv`, backed by SQLite via SQLAlchemy. Move diagnosis, student records, and teacher analytics into persisted backend services, then switch the React app from local seed data to HTTP API calls. Use the OpenAI-compatible Zhipu Coding endpoint configured through `.env`.

**Tech Stack:** Python, uv, FastAPI, SQLAlchemy, Pydantic, pytest, httpx, React, TypeScript, Vite, Vitest

---

### Task 1: Add Python project and env loading

**Files:**
- Create: `pyproject.toml`
- Create: `.env.example`
- Create: `backend/app/config.py`
- Test: `backend/tests/test_config.py`

- [ ] **Step 1: Write the failing config test**
- [ ] **Step 2: Run `uv run pytest backend/tests/test_config.py -v` and verify it fails**
- [ ] **Step 3: Implement minimal settings loading with `.env` support**
- [ ] **Step 4: Re-run the test and verify it passes**

### Task 2: Add database models and initialization

**Files:**
- Create: `backend/app/db.py`
- Create: `backend/app/models.py`
- Create: `backend/app/seed.py`
- Test: `backend/tests/test_db_seed.py`

- [ ] **Step 1: Write the failing database seed test**
- [ ] **Step 2: Run `uv run pytest backend/tests/test_db_seed.py -v` and verify it fails**
- [ ] **Step 3: Implement SQLite models, session helpers, and seed initialization**
- [ ] **Step 4: Re-run the test and verify it passes**

### Task 3: Add Zhipu client and structured diagnosis service

**Files:**
- Create: `backend/app/zhipu_client.py`
- Create: `backend/app/schemas.py`
- Create: `backend/app/services/diagnosis.py`
- Test: `backend/tests/test_diagnosis_service.py`

- [ ] **Step 1: Write failing service tests for parsing structured diagnosis output**
- [ ] **Step 2: Run `uv run pytest backend/tests/test_diagnosis_service.py -v` and verify it fails**
- [ ] **Step 3: Implement the OpenAI-compatible Zhipu client wrapper and diagnosis service**
- [ ] **Step 4: Re-run the test and verify it passes**

### Task 4: Add persistence and teacher analytics services

**Files:**
- Create: `backend/app/services/students.py`
- Create: `backend/app/services/analytics.py`
- Test: `backend/tests/test_analytics_service.py`

- [ ] **Step 1: Write failing analytics tests for weak-point counts and student detail summaries**
- [ ] **Step 2: Run `uv run pytest backend/tests/test_analytics_service.py -v` and verify it fails**
- [ ] **Step 3: Implement persistence updates and teacher analytics aggregation**
- [ ] **Step 4: Re-run the test and verify it passes**

### Task 5: Add FastAPI routes

**Files:**
- Create: `backend/app/main.py`
- Create: `backend/app/api.py`
- Test: `backend/tests/test_api.py`

- [ ] **Step 1: Write failing API tests for health, student list, diagnosis submit, and teacher overview**
- [ ] **Step 2: Run `uv run pytest backend/tests/test_api.py -v` and verify it fails**
- [ ] **Step 3: Implement the FastAPI app and routes**
- [ ] **Step 4: Re-run the test and verify it passes**

### Task 6: Switch the frontend from localStorage to HTTP API

**Files:**
- Create: `src/api/client.ts`
- Create: `src/api/types.ts`
- Modify: `src/App.tsx`
- Modify: `src/components/student/StudentWorkspace.tsx`
- Modify: `src/components/teacher/TeacherDashboard.tsx`
- Test: `src/App.test.tsx`

- [ ] **Step 1: Write or update failing frontend tests for loading real backend-shaped data**
- [ ] **Step 2: Run `pnpm test src/App.test.tsx -v` and verify it fails**
- [ ] **Step 3: Implement minimal API fetch logic and remove mock state usage**
- [ ] **Step 4: Re-run the test and verify it passes**

### Task 7: Add local run flow and verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document `uv sync`, `.env`, backend startup, and frontend startup**
- [ ] **Step 2: Run `uv run pytest`**
- [ ] **Step 3: Run `pnpm test`**
- [ ] **Step 4: Run `pnpm build`**
- [ ] **Step 5: Record current limitations such as file upload parsing scope**
