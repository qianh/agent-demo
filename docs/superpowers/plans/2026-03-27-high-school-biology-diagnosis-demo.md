# High School Biology Diagnosis Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local React demo that shows a student-side diagnosis flow and a teacher-side class intervention dashboard for high school biology learning.

**Architecture:** Use a single Vite + React + TypeScript app with mock seed data and a local rule-based diagnosis engine. Persist all demo data in browser localStorage so student actions immediately update teacher analytics without any backend.

**Tech Stack:** Vite, React, TypeScript, Vitest, Testing Library

---

### Task 1: Scaffold the app

**Files:**
- Create: `package.json`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/index.css`
- Test: `src/App.test.tsx`

- [ ] **Step 1: Generate the base Vite React TypeScript project**
- [ ] **Step 2: Install test dependencies and configure Vitest**
- [ ] **Step 3: Run the default test command and confirm the harness works**

### Task 2: Add seed data and shared types

**Files:**
- Create: `src/types.ts`
- Create: `src/data/seed.ts`
- Create: `src/lib/storage.ts`
- Test: `src/lib/storage.test.ts`

- [ ] **Step 1: Write a failing storage test for seed loading**
- [ ] **Step 2: Run the test to verify it fails**
- [ ] **Step 3: Implement minimal seed and storage logic**
- [ ] **Step 4: Run the test to verify it passes**

### Task 3: Build the diagnosis engine

**Files:**
- Create: `src/lib/diagnosis.ts`
- Test: `src/lib/diagnosis.test.ts`

- [ ] **Step 1: Write failing tests for concept confusion and genetics reasoning diagnosis**
- [ ] **Step 2: Run the tests to verify they fail**
- [ ] **Step 3: Implement the minimal rule-based diagnosis engine**
- [ ] **Step 4: Run the tests to verify they pass**

### Task 4: Build the student experience

**Files:**
- Create: `src/components/student/StudentWorkspace.tsx`
- Create: `src/components/student/QuickTopics.tsx`
- Create: `src/components/student/ChatPanel.tsx`
- Create: `src/components/student/TaskPanel.tsx`
- Test: `src/components/student/StudentWorkspace.test.tsx`

- [ ] **Step 1: Write a failing UI test for submitting a question and seeing a diagnosis card**
- [ ] **Step 2: Run the test to verify it fails**
- [ ] **Step 3: Implement the student workspace with quick topics, upload metadata, and diagnosis output**
- [ ] **Step 4: Run the test to verify it passes**

### Task 5: Build the teacher dashboard

**Files:**
- Create: `src/components/teacher/TeacherDashboard.tsx`
- Create: `src/components/teacher/RadarChart.tsx`
- Create: `src/components/teacher/ClassOverview.tsx`
- Test: `src/components/teacher/TeacherDashboard.test.tsx`

- [ ] **Step 1: Write a failing test for showing weak-point counts and selected student details**
- [ ] **Step 2: Run the test to verify it fails**
- [ ] **Step 3: Implement the teacher dashboard and radar visualization**
- [ ] **Step 4: Run the test to verify it passes**

### Task 6: Integrate layout and polish

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/index.css`
- Test: `src/App.test.tsx`

- [ ] **Step 1: Write a failing integration test for tab switching between student and teacher views**
- [ ] **Step 2: Run the test to verify it fails**
- [ ] **Step 3: Implement the final layout and responsive styling**
- [ ] **Step 4: Run the full test suite to verify it passes**

### Task 7: Verify local demo build

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Write concise run instructions**
- [ ] **Step 2: Run `npm run test`**
- [ ] **Step 3: Run `npm run build`**
- [ ] **Step 4: Record any known demo limitations**
