# ADR 0013: Interfaces as connections across the system boundary

- Status: accepted
- Date: 2026-12-19

## Context

The model knew components and connections, but no boundary of one's own system. In the sample, the customer portal, SAP and Active Directory stand on the drawing as equals. That made it impossible either to show a context diagram or to record what has been agreed with a neighboring system: partner, support, availability, volumes, technical users and their permissions. Such interface contracts used to live outside, for example in the wiki, and drifted apart there.

## Decision

- Every component carries `ext`. If it is set, the component does not belong to one's own system but is a **neighboring system**. All other components together form the system, which bears the name of the project.
- An **interface** is every connection where exactly one end is a neighboring system. The list of interfaces is not maintained; it follows from the model (`interfacesOf()` in `src/core/interfaces.js`).
- The **contract** is attached to the connection, as `conn.ifc`. It contains only what a person has entered. Its state is `draft`, `agreed` or `ended`. If `ifc` is missing, the user interface shows "Vertrag fehlt" (contract missing).
- The **context diagram** is computed and not stored (`contextLayout()`): the system in the middle, on the left the neighbors that call it, on the right those it calls, one row per interface.
- In older files without `ext`, the component types of the category `ext` (external, such as actor, external system, SaaS service) are read as neighboring systems, everything else as part of the system. The format version stays 1, because only fields with a default value are added.

## Consequences

- An interface exists in exactly one place. Its contract, its route through the firewalls and its clearance belong to the same connection and cannot drift apart.
- Whoever declares a component a neighboring system or takes it back changes which connections count as interfaces. A contract stays on the connection even when it is not an interface at the moment, and reappears as soon as it becomes one.
- A neighboring system has to be on the drawing as a component, even if little is known about its network.
- Details about the partner such as team and support are stored per interface. If a neighboring system has several interfaces, they are maintained several times. In return, every interface may have different contacts.
- A contract applies to one connection. A business interface made of an outbound and a return path consists of two connections, each with its own contract.
- The position in the context diagram cannot be changed by hand.

## Rejected alternatives

- **Separate lists for partners and interfaces next to the model.** Closer to the term "interface document", but the same fact would then be in the file twice: as a connection on the drawing and as an interface in the list. That contradicts ADR 0002.
- **Derive the system boundary from the component type.** No new field, but SAP is an "Anwendungssystem" (application system) and still a neighbor. The type says what something is, not who it belongs to.
- **Support and team on the neighboring system instead of on the contract.** Saves double maintenance, but does not fit when two interfaces of the same system are looked after by different teams.
- **A freely drawn context diagram.** More freedom in the presentation, but a second picture that would have to be maintained next to the canvas.
