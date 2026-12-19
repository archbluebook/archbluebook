# Sicherheit

## Eine Lücke melden

Bitte nicht als öffentliches Issue. Nutze im Repository unter „Security“ die Funktion „Report a vulnerability“ (GitHub Security Advisories). Beschreibe, was betroffen ist, wie sich die Lücke ausnutzen lässt und welche Version du verwendest.

## Was ArchBluebook absichert

- Die Oberfläche der Desktop-App läuft abgeschottet: ohne Node, mit `contextIsolation` und `sandbox`.
- Sie erreicht das Dateisystem nur über wenige geprüfte Kanäle und schreibt nur in Pfade, die in einem Dateidialog gewählt wurden.
- Die App lädt nichts aus dem Netz. Eine Content-Security-Policy erlaubt nur eigene Skripte und Schriften.
- Links aus einer Projektdatei öffnen sich im Browser des Systems, und nur wenn sie mit `http://` oder `https://` beginnen.

Die Gründe stehen in [docs/adr/0006-sicherheitsmodell-der-desktop-app.md](docs/adr/0006-sicherheitsmodell-der-desktop-app.md).

## Was du selbst beachten solltest

Eine Projektdatei enthält, was du hineinschreibst: Netze, IP-Gruppen, Firewall-Regeln, Ticketnummern. Behandle sie so vertraulich wie die Systeme, die sie beschreibt. Die App legt außerdem eine Zwischenkopie des offenen Projekts im Profilordner des Benutzers ab, damit nach einem Absturz nichts verloren geht.

Ein Confluence-Paket enthält dasselbe wie die Projektdatei, dazu die Projektdatei selbst als Anhang. Das beiliegende Skript schickt alles an die Adresse, die du ihm nennst, und nur dorthin. Das Token liest es aus der Umgebung oder einer verdeckten Eingabe und speichert es nicht.
