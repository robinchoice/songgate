<script lang="ts">
  import LegalPage from '#lib/components/LegalPage.svelte';
</script>

<LegalPage title="Datenschutz" lang="de">
  <p>Songgate funktioniert ohne Anmeldung, ohne Werbung und ohne Tracking. Ein Konto ist freiwillig und nur in den Apps möglich. Diese Erklärung gilt für die Website und die Apps für iOS und Android.</p>

  <h2>Verantwortlicher</h2>
  <p>Robin Wahl, Pleasance, Bugginger Straße 37, 79114 Freiburg<br />E-Mail: <a href="mailto:hello@pleasance.org">hello@pleasance.org</a></p>

  <h2>Hosting</h2>
  <p>Website und Server laufen bei der Hetzner Online GmbH, Serverstandort ist Deutschland. Beim Aufruf fallen technisch notwendige Server-Logfiles an (IP-Adresse, Zeitpunkt, aufgerufene Adresse, Browser bzw. App-Version). Sie dienen nur dem sicheren Betrieb und werden nicht ausgewertet. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.</p>

  <h2>Songs umwandeln</h2>
  <p>Wenn du einen Link einfügst oder aus einer anderen App teilst, schickt Songgate ihn an unseren Server. Der Server liest Titel und Interpret bei der jeweiligen Plattform aus und sucht den Song bei der Zielplattform. Dafür fragt er öffentliche Schnittstellen dieser Anbieter ab:</p>
  <ul>
    <li><strong>Apple</strong> (Apple Distribution International, Irland): iTunes Search API für Songs aus Apple Music und Podcasts aus Apple Podcasts</li>
    <li><strong>YouTube</strong> (Google Ireland Limited, Irland): Suche und Angaben zu Songs und Podcasts von YouTube Music</li>
    <li><strong>ListenBrainz</strong> (MetaBrainz Foundation, USA): ordnet Titel und Interpret den passenden Spotify-Songs zu</li>
    <li><strong>Spotify</strong> (Spotify AB, Schweden) und <strong>Deezer</strong> (Deezer S.A., Frankreich): Angaben zu Songs und Podcasts aus Links dieser Dienste und die Suche nach Podcasts</li>
    <li><strong>TIDAL</strong> (TIDAL Music AS, Norwegen): Song-Angaben zu TIDAL-Links und Suche bei TIDAL</li>
  </ul>
  <p>Bei Amazon Music fragt Songgate nichts ab, es baut nur einen Link zur Suche dort.</p>
  <p>Übermittelt werden nur der Link bzw. Titel, Interpret und Album, bei Podcasts der Name der Sendung und der Titel der Folge. Diese Abfragen stellt unser Server, deine IP-Adresse und andere Angaben zu dir gehen dabei nicht an die Anbieter. Links und Ergebnisse speichern wir nicht dauerhaft. Damit geteilte Song-Links schnell laden, behält der Server das Ergebnis bis zu 24 Stunden im Arbeitsspeicher, ohne Bezug zu dir. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.</p>
  <p>Die Cover der Ergebnisse lädt dein Gerät direkt von den Servern der Plattformen (Apple, Google, Spotify, Deezer, TIDAL). Dabei sehen diese deine IP-Adresse. Öffnest du einen Song in einer Musik-App oder auf einer Plattform, gilt deren Datenschutzerklärung.</p>

  <h2>Einstellungen auf deinem Gerät</h2>
  <p>Deine bevorzugte Zielplattform, den Dienst, den du auf einer geteilten Song-Seite zuletzt geöffnet hast, deine Kontakte und Gruppen (Name und Musikdienst) und, falls angegeben, deine E-Mail-Adresse für Feedback merkt sich Songgate lokal auf deinem Gerät. Ohne Konto erreichen Kontakte unseren Server nicht. Ein Einladungslink enthält nur den Namen und den Dienst, die du selbst angibst, mit Konto zusätzlich die zufällige Kennung deines Profils. Ein Cookie setzen wir nur, wenn du in der Fußzeile die Sprache umschaltest: Es merkt sich deine Wahl ein Jahr lang.</p>

  <h2>Konto (freiwillig, nur in der App)</h2>
  <p>Mit einem Konto bleiben deine Kontakte und Gruppen auf allen deinen Geräten erhalten. Angemeldet wird mit einem Code, den wir per E-Mail über die Proton AG (Schweiz) schicken. Dafür speichern wir deine E-Mail-Adresse, den Namen und den Musikdienst deines Profils, deine Kontakte und Gruppen (Name, Musikdienst und, wenn verbunden, die Profil-Kennung) und für jede Anmeldung einen Sitzungsschlüssel, von dem wir nur einen Hashwert behalten. Den Code speichern wir ebenfalls nur als Hashwert, er verfällt nach 15 Minuten. Gegen Missbrauch rechnet dein Gerät vor jeder Code-Anfrage eine kleine Aufgabe (ALTCHA, ohne Cookies und ohne Drittanbieter), und wir zählen Anfragen pro IP-Adresse und E-Mail-Adresse; diese Zähler werden nach spätestens einer Stunde gelöscht.</p>
  <p>Wer dich über deine Einladung gespeichert hat, kann Name und Musikdienst deines Profils über dessen zufällige Kennung abrufen, damit deine Songs auch nach einem Dienstwechsel richtig ankommen. Deine E-Mail-Adresse sieht niemand. Eine Suche nach Namen gibt es nicht.</p>
  <p>Eine Sitzung endet mit dem Abmelden oder nach einem Jahr ohne Nutzung. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.</p>

  <h2 id="delete-account">Songgate-Konto löschen</h2>
  <p>Öffne in der App „Einstellungen“ → „Kontakte und Einladung“ → dein Profil und bestätige „Konto löschen“.</p>
  <p>Auch ohne App kannst du die <a href="mailto:hello@pleasance.org?subject=Songgate-Konto%20l%C3%B6schen">Löschung per E-Mail beantragen</a>. Schreib von der Adresse deines Songgate-Kontos an hello@pleasance.org. Schick keinen Anmeldecode mit.</p>
  <p>Bei der Löschung entfernen wir Konto, Profil, synchronisierte Kontakte und Gruppen, die Verknüpfung zur Handynummer und alle Sitzungen vom Server. Lokale Kontakte und Gruppen bleiben auf deinem Gerät.</p>

  <h2>Kontakte über die Handynummer finden (freiwillig, nur mit Konto)</h2>
  <p>Fügst du in deinem Konto deine Handynummer hinzu, schicken wir dir einen Bestätigungscode per SMS über die seven communications GmbH &amp; Co. KG (Kiel). Dafür geht die Nummer einmal an diesen Anbieter. Wir speichern die Nummer nicht, sondern nur einen Schlüsselwert, den wir mit einem geheimen Serverschlüssel aus ihr berechnen (OPRF nach RFC 9497). Ohne diesen Schlüssel lässt sich die Nummer daraus nicht zurückgewinnen, auch nicht bei einem Datenleck. Den Code speichern wir nur als Hashwert, er verfällt nach 15 Minuten. Mit bestätigter Nummer bist du auffindbar: Wer deine Nummer im Adressbuch hat und Songgate nutzt, sieht dich mit dem Namen aus dem eigenen Adressbuch und dem Musikdienst deines Profils. Fehlt dort ein Name, zeigt die App deinen Profilnamen.</p>
  <p>Tippst du auf „Kontakte finden“, fragt die App nach dem Zugriff auf dein Adressbuch. Die Nummern daraus verschleiert dein Gerät, bevor sie es verlassen; unser Server wendet nur seinen Schlüssel an und sieht dabei keine einzige Nummer, auch nicht die von Personen ohne Songgate. Dein Gerät vergleicht das Ergebnis selbst mit einer verschlüsselten Liste aller auffindbaren Konten, deren Einträge (Profil-Kennung, Name und Musikdienst) nur öffnen kann, wer die jeweilige Nummer kennt. Die Suche sendet keine Treffer an unseren Server. Gegen Missbrauch prüft jede bestätigte Nummer höchstens 1000 Nummern am Tag; die Zähler laufen nach 24 Stunden ab. Welche Nummern schon geprüft sind, merkt sich nur dein Gerät.</p>
  <p>Du kannst die Nummer jederzeit im Konto unter „Nicht mehr auffindbar“ entfernen, dann löschen wir den Schlüsselwert und offene Codes sofort, ebenso beim Löschen des Kontos. Abgelaufene Codes löschen wir bei der nächsten Code-Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. a DSGVO.</p>

  <h2>Feedback</h2>
  <p>Über „Feedback geben“ kannst du uns Fehler und Ideen schicken. Dabei übertragen wir deine Nachricht, auf Wunsch einen Screenshot und deine E-Mail-Adresse sowie technische Angaben (Seite, Plattform, Gerät, Fenstergröße, letzte Fehlermeldungen). Die Meldung wird auf unserem Server gespeichert und per E-Mail über die Proton AG (Schweiz) an uns weitergeleitet. Für die Schweiz besteht ein Angemessenheitsbeschluss der EU-Kommission. Gegen Missbrauch zählen wir Meldungen pro IP-Adresse, dieser Zähler wird nach einer Stunde gelöscht.</p>
  <p>Wir nutzen die Angaben nur, um die Meldung zu bearbeiten und dir zu antworten. Wir löschen sie, sobald sie erledigt ist, oder auf deinen Wunsch. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO, für die freiwillige E-Mail-Adresse Art. 6 Abs. 1 lit. a DSGVO.</p>

  <h2>Fehlerberichte</h2>
  <p>Stürzt etwas ab, schickt Songgate einen technischen Fehlerbericht an unsere eigene GlitchTip-Installation bei Hetzner in Deutschland. Dafür nutzen Website, Server und Apps das Open-Source-SDK von Sentry. Die Berichte gehen nur an unseren Server, nicht an die Functional Software, Inc. (Sentry). Sie enthalten Fehlermeldung, Programmstelle, App- bzw. Browser-Version, Betriebssystem und Gerätetyp, aber keine Cookies, Eingaben oder personenbezogenen Angaben, und werden nach 90 Tagen gelöscht. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.</p>

  <h2>Deine Rechte</h2>
  <p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Schreib uns dafür an <a href="mailto:hello@pleasance.org">hello@pleasance.org</a>. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel beim Landesbeauftragten für den Datenschutz und die Informationsfreiheit Baden-Württemberg.</p>

  <p>Stand: Dezember 2026</p>
</LegalPage>
