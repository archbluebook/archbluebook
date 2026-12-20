# ADR 0002: One model, derived views

- Status: accepted
- Date: 2026-12-19

## Context

Architecture documentation goes stale when the same fact is maintained in several places: in the diagram, in the firewall table, in the wiki. The clearances in particular drift apart. A connection gets drawn, but the rule on the second firewall along the route is missing from the table.

## Decision

There is one model: segments, areas, components, firewalls, crossings, connections. Everything else is computed from it on every change and never stored:

- The **route** of a connection follows from the segments of its endpoints and the crossings between them (breadth-first search over the graph of crossings).
- A **rule** arises for every firewall on that route. Source and destination are the object groups of the two components, the service comes from protocol and port.
- The **status** of a connection is the worst status of its rules.

What a person sets differently per firewall, such as a separate ticket, is stored as a deviation on the connection (`per`). Rules that exist only on the firewall are stored in the model as extra rules.

When a route changes because a zone was moved or a firewall was placed, firewalls that stay on the route keep their status and ticket. Newly passed firewalls get "Ticket fehlt" (ticket missing).

## Consequences

- Drawing, rule set, Deployment View, component pages and 3D view cannot contradict each other.
- A connection between zones without a crossing stands out immediately (status "kein Weg", no route).
- The rule numbers are not stable: they follow the order of the connections. Whoever wants to match numbers against a real firewall will later need a separate mapping.
- The computing effort grows with the model. For a few hundred connections the recomputation is not noticeable; for very large models it would have to become incremental.

## Rejected alternatives

- **Rules as a separate, maintained list.** That is the table that already goes stale today.
- **Import rules from the firewall and generate the diagram from them.** Shows the actual state but not the intent, and needs an integration for every product.
