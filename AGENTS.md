# AGENTS.md

## Project

Kinet is a local motion editor for creating animated image showcases.

The goal is to reproduce the editor’s core experience, interaction patterns, and visual structure as closely as practical while keeping the codebase clean and maintainable.

## Priorities

1. Match editor behavior before visual polish.
2. Preserve the structure and interaction patterns of the reference product.
3. Keep the canvas, controls, panels, timeline, and preview/export logic modular.
4. Reuse existing components and patterns before introducing new abstractions.
5. Avoid unnecessary dependencies and over-engineering.

## Development Rules

- Inspect the existing codebase before making architectural changes.
- Prefer small, focused components with clear responsibilities.
- Keep editor state centralized where practical.
- Separate UI state from document/animation state.
- Do not rewrite working systems unless there is a clear reason.
- Maintain responsive behavior and sensible keyboard/mouse interactions.
- Match the reference UI closely, but prioritize usability when exact replication is impractical.

## Main Product Areas

- Editor canvas / stage
- Object selection and manipulation
- Property and tool panels
- Animation/timeline controls
- Playback and preview
- Project state
- Export

## Implementation Approach

Build features incrementally. For each feature:

1. Understand the reference behavior.
2. Check whether an existing component or state system can support it.
3. Implement the smallest complete version.
4. Verify interaction behavior before adding polish.
5. Keep future extension in mind without designing unused systems.