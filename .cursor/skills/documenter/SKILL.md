---
name: documenter
description: DailyDot admin-web / store-listings documenter — What's New for App Store/Play and admin host commit notes. Use for coordinated releases; do not treat sales leavebehinds or meetings/ as part of admin web.
---

# Documenter (admin web host)

In this repo, **web = admin web host** (`admin/` export from `DailyDot_admin`) plus site pages that support the product (e.g. store listing paste packs).  
**Not in scope:** `meetings/`, Nicole leavebehinds, sales PDFs — keep those local / gitignored.

Canonical release workflow: `dailydot_backend/.cursor/skills/documenter/SKILL.md`.

## This repo

- Update **What's New** in `store-listings-admin.md`, `store-listings-teacher.md`, and `store-listings-parent.md` for App Store / Play paste
- Keep `store-listings.md` as the index that points at those three files
- Note `admin/` / Pages commit only when Admin **admin-web** published
- Do not invent product claims; match shipped Admin/Teacher/Parent behavior
