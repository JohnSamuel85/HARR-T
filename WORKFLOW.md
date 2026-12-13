# WORKFLOW.md — 3-Person Collaboration & Multi-AI Handoff Guide

## 1. Team Setup (3 Developers on Different Laptops)
* **Repository:** `https://github.com/Mavraiken/Prepit`
* **Working Branch:** `Prepit-co` (do **not** commit or push to `main`).
* **Permissions:** All 3 developers must have **Write** access under `Settings → Collaborators and teams`.

### First-Time Setup for Teammates
```powershell
git clone -b Prepit-co [https://github.com/Mavraiken/Prepit.git](https://github.com/Mavraiken/Prepit.git)
cd Prepit
npm install