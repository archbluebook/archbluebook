# ADR 0013: Schnittstellen als Verbindungen über die Systemgrenze

- Status: angenommen
- Datum: 2026-12-19

## Kontext

Das Modell kannte Komponenten und Verbindungen, aber keine Grenze des eigenen Systems. Im Beispiel stehen das Kundenportal, SAP und das Active Directory gleichberechtigt auf der Zeichnung. Damit ließ sich weder ein Kontextdiagramm zeigen noch festhalten, was mit einem Nachbarsystem vereinbart ist: Partner, Support, Verfügbarkeit, Mengen, technische Benutzer und ihre Berechtigungen. Solche Schnittstellenverträge lagen bisher außerhalb, etwa im Wiki, und liefen dort auseinander.

## Entscheidung

- Jede Komponente trägt `ext`. Ist es gesetzt, gehört sie nicht zum eigenen System, sondern ist ein **Nachbarsystem**. Alle übrigen Komponenten bilden zusammen das System, das den Namen des Projekts trägt.
- Eine **Schnittstelle** ist jede Verbindung, bei der genau ein Ende ein Nachbarsystem ist. Die Liste der Schnittstellen wird nicht gepflegt, sie ergibt sich aus dem Modell (`interfacesOf()` in `src/core/interfaces.js`).
- Der **Vertrag** hängt an der Verbindung, als `conn.ifc`. Er enthält nur, was ein Mensch eingetragen hat. Sein Stand ist `draft`, `agreed` oder `ended`. Fehlt `ifc`, zeigt die Oberfläche „Vertrag fehlt“.
- Das **Kontextdiagramm** wird berechnet und nicht gespeichert (`contextLayout()`): das System in der Mitte, links die Nachbarn, die es aufrufen, rechts die, die es aufruft, je Schnittstelle eine Zeile.
- Ältere Dateien ohne `ext` lesen die Bausteintypen der Kategorie „extern“ (etwa Akteur, externes System, SaaS-Dienst) als Nachbarsysteme, alles andere als Teil des Systems. Die Formatversion bleibt 1, weil nur Felder mit Vorgabewert hinzukommen.

## Folgen

- Eine Schnittstelle steht an genau einer Stelle. Ihr Vertrag, ihr Weg durch die Firewalls und ihre Freigabe gehören zur selben Verbindung und können nicht auseinanderlaufen.
- Wer einen Baustein zum Nachbarsystem erklärt oder zurückholt, ändert damit, welche Verbindungen als Schnittstellen gelten. Ein Vertrag bleibt an der Verbindung, auch wenn sie gerade keine Schnittstelle ist, und erscheint wieder, sobald sie eine wird.
- Ein Nachbarsystem muss als Baustein auf der Zeichnung stehen, auch wenn über sein Netz wenig bekannt ist.
- Angaben zum Partner wie Team und Support stehen je Schnittstelle. Hat ein Nachbarsystem mehrere Schnittstellen, werden sie mehrfach gepflegt. Dafür darf jede Schnittstelle andere Ansprechpartner haben.
- Ein Vertrag gilt für eine Verbindung. Eine fachliche Schnittstelle aus Hin- und Rückweg besteht aus zwei Verbindungen mit je eigenem Vertrag.
- Die Lage im Kontextdiagramm lässt sich nicht von Hand ändern.

## Verworfene Alternativen

- **Eigene Listen für Partner und Schnittstellen neben dem Modell.** Näher am Wort „Schnittstellendokument“, aber dieselbe Tatsache stünde dann zweimal in der Datei: als Verbindung auf der Zeichnung und als Schnittstelle in der Liste. Das widerspricht ADR 0002.
- **Die Systemgrenze aus dem Bausteintyp ableiten.** Ohne neues Feld, aber SAP ist ein „Anwendungssystem“ und trotzdem ein Nachbar. Der Typ sagt, was etwas ist, nicht, wem es gehört.
- **Support und Team am Nachbarsystem statt am Vertrag.** Spart doppelte Pflege, passt aber nicht, wenn zwei Schnittstellen desselben Systems von verschiedenen Teams betreut werden.
- **Ein frei gezeichnetes Kontextdiagramm.** Mehr Freiheit in der Darstellung, aber ein zweites Bild, das neben dem Canvas gepflegt werden müsste.
