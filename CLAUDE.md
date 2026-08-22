# Project: [App Name] Remake

## Objective

This is a complete ground-up remake of an existing application.

The original application's functionality is documented in REMAKE_SPEC.md.

The goal is NOT to reproduce the original UI.

The goal is to preserve the application's functionality while creating a substantially better and completely redesigned UI/UX.

## Source of Truth

REMAKE_SPEC.md is the functional source of truth.

When implementing functionality, prioritize preserving the behavior documented there.

The existing application's visual design is NOT the design source of truth.

## Design Philosophy

The new application must:

- Have a completely different visual identity.
- Have a significantly improved information architecture.
- Be intuitive for first-time users.
- Be visually polished.
- Be simple to understand without being overly minimalist.
- Avoid visual clutter.
- Avoid overlapping elements.
- Be fully responsive.
- Use SVG icons instead of emojis.
- Provide clear feedback for user actions.
- Handle loading, empty, error, and success states properly.

## Critical Rule

Do not remove existing functionality merely because the new UI does not have an obvious place for it.

If a feature from REMAKE_SPEC.md has not yet been implemented, consider the remake incomplete.

## Architecture

Prefer clean, maintainable, reusable components.

Avoid unnecessary dependencies.

Do not introduce hacks to reproduce the old implementation.

The new implementation should be treated as a new product built from the functional requirements.