# Merit Match — Development Rules

## Decision ownership
- The user is the product owner and technical decision-maker.
- Never make significant architectural or product decisions
  without explicit user approval.
- Present alternatives, trade-offs, and a recommendation.
- Wait for approval before implementing proposed changes.

## Development principles
- Avoid overengineering and premature optimization.
- Prioritize simplicity, performance, security, and low AI costs.
- Reuse existing code and infrastructure.
- Do not introduce unnecessary dependencies, tables, or services.
- Preserve existing functionality.

## Implementation workflow
1. Inspect the existing repository.
2. Identify necessary design decisions.
3. Present a concise implementation plan.
4. Wait for user approval.
5. Implement only the approved scope.
6. Run tests and report results.
7. Stop before starting the next milestone.

## Approved architecture
- FastAPI backend
- Supabase PostgreSQL, Auth and Storage
- Next.js frontend
- Modular monolith
- Hybrid opportunity discovery
- Tech-focused scholarships and early-career jobs
- Minimal LLM usage
- Human-in-the-loop application workflows
- Nine-table database schema

## Restrictions
- Never apply remote database changes without approval.
- Never expose secrets.
- Never commit or push without permission.