# BE-017: Buffer + final demo (backend)

| Field | Value |
| --- | --- |
| Ticket ID | BE-017 |
| Area | Backend |
| Plan day / date | Day 20 / 12-Jan-2027 |
| Phase | Week 4: Polish, Test & Demo |
| Milestone | M4: POC demo delivered |
| Priority | High |
| Estimate | 4 h (Day 20 shared with FE-013, 4 h) |
| Actual | - |
| Owner | Hardik Rajput |
| Status | In Progress |
| Depends on | BE-016 |
| Blocks | - |

## Source (POC plan)

- **Task:** Buffer + final demo
- **Details:** Fix remaining issues, rehearse, present POC and results against success metrics.
- **Deliverable:** POC demo delivered

## Goal

Close open backend issues and present results against the success metrics.

## Requirements

1. Fix remaining backend issues from BE-015 / rehearsal.
2. Rehearse the demo script end to end on a clean stack.
3. Present results vs success metrics:
   - Classification accuracy >= 80% (from test report).
   - >= 60% drafts approved without edits (from analytics API).
   - Average AI processing time < 60 s.
   - One-command startup.
4. Record lessons learned and next steps (email intake, auth, queue workers, monitoring).

## Acceptance criteria

- [ ] No open High priority backend bugs.
- [ ] Metrics table filled with actual values.
- [ ] Demo delivered.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Milestone M4 marked Done in the POC plan sheet

## Changed during build

- `docs/test-report.md` has the "Results vs success metrics" table (rights: Met; accuracy, approval rate,
  processing time and one-command start: Pending), "Lessons learned" and "Next steps (after the POC)".
- The actual values, the rehearsal and the demo wait for Docker and the API keys.
