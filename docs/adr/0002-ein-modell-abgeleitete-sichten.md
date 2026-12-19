# ADR 0002: Ein Modell, abgeleitete Sichten

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Architekturdokumentation veraltet, wenn dieselbe Tatsache an mehreren Stellen gepflegt wird: im Diagramm, in der Firewall-Tabelle, im Wiki. Besonders die Freigaben laufen auseinander. Eine Verbindung wird gezeichnet, aber die Regel auf der zweiten Firewall auf dem Weg fehlt in der Tabelle.

## Entscheidung

Es gibt ein Modell: Segmente, Flächen, Komponenten, Firewalls, Übergänge, Verbindungen. Alles andere wird bei jeder Änderung daraus berechnet und nie gespeichert:

- Der **Weg** einer Verbindung ergibt sich aus den Segmenten ihrer Endpunkte und den Übergängen dazwischen (Breitensuche über den Graphen der Übergänge).
- Eine **Regel** entsteht für jede Firewall auf diesem Weg. Quelle und Ziel sind die Objektgruppen der beiden Komponenten, der Dienst kommt aus Protokoll und Port.
- Der **Status** einer Verbindung ist der schlechteste Status ihrer Regeln.

Was ein Mensch je Firewall anders festlegt, etwa ein eigenes Ticket, steht als Abweichung an der Verbindung (`per`). Regeln, die nur auf der Firewall existieren, stehen als Zusatzregeln im Modell.

Ändert sich ein Weg, weil eine Zone verschoben oder eine Firewall gesetzt wurde, behalten Firewalls, die auf dem Weg bleiben, Status und Ticket. Neu passierte Firewalls bekommen „Ticket fehlt“.

## Folgen

- Zeichnung, Regelwerk, Deployment View, Komponentenseiten und 3D-Ansicht können sich nicht widersprechen.
- Eine Verbindung zwischen Zonen ohne Übergang fällt sofort auf (Status „kein Weg“).
- Die Regelnummern sind nicht stabil: Sie folgen der Reihenfolge der Verbindungen. Wer Nummern mit einer echten Firewall abgleichen will, braucht später eine eigene Zuordnung.
- Der Rechenaufwand wächst mit dem Modell. Für einige hundert Verbindungen ist die Neuberechnung nicht spürbar, für sehr große Modelle müsste sie schrittweise werden.

## Verworfene Alternativen

- **Regeln als eigene, gepflegte Liste.** Entspricht der Tabelle, die heute schon veraltet.
- **Regeln aus der Firewall importieren und das Diagramm daraus erzeugen.** Zeigt den Ist-Zustand, aber nicht die Absicht, und braucht Anbindungen an jedes Produkt.
