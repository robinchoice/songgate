/// Every text the app shows, one class per language. A text missing in one
/// language is a compile error. Web and API have theirs in packages/shared,
/// the iOS share extension in ShareTexts (ios/ShareExtension/ShareModel.swift).
enum AppLocale {
  de(De()),
  en(En());

  const AppLocale(this.messages);
  final Messages messages;
}

abstract class Messages {
  const Messages();

  // API
  String get serviceUnavailable;
  String get searchTimeout;
  String get sendTimeout;
  String get offline;
  String get invalidAnswer;

  // Converter
  String get preferencesFailed;
  String get setupSaveFailed;
  String get settingsTitle;
  String get settings;
  String get openGuide;
  String get friendsAndInvite;
  String get giveFeedback;
  String get testMode;
  String get testModeHint;
  String get support;
  String supportIntro(String app);
  String get supportSong;
  String get supportSingle;
  String get supportAlbum;
  String get supportThanks;
  String get supportUnavailable;
  String get supportFailed;

  /// Label of the language button, in the language it switches to
  String get otherLanguage;
  String get privacy;
  String get imprint;
  String get terms;
  String get sharedLinkUnreadable;
  String get clipboardEmpty;
  String get messageCopied;
  String get copyFailed;
  String get shareFailed;
  String get linkHint;
  String get paste;
  String get find;
  String get searching;
  String get linkFrom;
  String get quicker;
  String get stepOpen;
  String get stepShare;
  String get stepPick;
  String get howToSetUp;
  String kindFrom(String kind, String? service);
  String get otherApps;
  String get otherLink;
  String get share;
  String get copy;
  String openIn(String service);
  String get openFailed;
  String get searchOnly;
  String get source;
  String get found;
  String get madeBy;
  String get pleasanceTools;
  String get youAreHere;
  String get desktopApp;
  String get freeSpot;

  // Share setup
  String get shareMenuFallback;
  String get back;
  String get setupKicker;
  String get welcomeKicker;
  String get setupTitle;
  String get setupTitleAccent;
  String get welcomeTitle;
  String get welcomeTitleAccent;
  String get setupIntro;
  String get welcomeIntro;
  List<(String, String, String)> get setupSteps;
  String get tryAgain;
  String get setUpWithExample;
  String get continueToApp;
  String get setUpLater;
  String get guideReopen;
  String get orderNote;
  List<String> get welcomePoints;
  String get setUpShareMenu;
  String get laterTryNow;

  // Friends
  String get toWhom;
  String get edit;
  String get everyone;
  String get addNew;
  String get saveAsGroup;
  String groupOf(String names);
  String get groupNameLabel;
  String get friendsEmpty;
  String get cancel;
  String get save;
  String get addFriend;
  String get name;
  String get listensOn;
  String get myInvite;
  String get inviteQrLabel;
  String get scanHint;
  String get done;
  String get friends;
  String get friendsIntro;
  String get shareMyInvite;
  String shareInviteAs(String name, String service);
  String get showInviteQr;
  String get addFriendManually;
  String get noFriends;
  String get editFriend;
  String remove(String name);
  String get groups;
  String get groupsHint;
  String get invite;
  String get inviteIncomplete;
  String friendListensOn(String name, String service);
  String saveFriendHint(String name, String service);
  String saveName(String name);
  String get notNow;
  String inviteText(String service, String url);

  /// Lines in the message, the same as friendsMessage in packages/shared
  String get allServices;
  String get others;
  String get sharedWith;

  // Playlists, the same texts as packages/shared
  String get open;
  String playlistMeta(String? owner, String service, int count);
  String spotifyTruncated(int shown, int total);
  String get targetService;
  String foundOn(int found, int count, String service);
  String openCount(int count);
  String get sharePlaylist;
  String get copyList;
  String get listCopied;
  String get playOnYouTube;
  String playPart(int part, int from, int to);
  String get waitingForLimit;
  String get readingPlaylist;

  // Account
  String get accountCardTitle;
  String get accountCardText;
  String get logInWithMail;
  String get emailLabel;
  String get sendCode;
  String get codeLabel;
  String codeSentTo(String email);
  String get logIn;
  String get newCode;
  String get accountPrivacyNote;
  String get profileTitle;
  String get profileHint;
  String get profileSetUp;
  String localCopied(int friends, int groups);
  String get accountIntro;
  String get accountTitle;
  String accountSubtitle(String service, String email);
  String get accountServiceHint;
  String get logOut;
  String get deleteAccount;
  String get deleteAccountHint;
  String get deleteAccountConfirm;
  String get linked;
  String friendSwitched(String name, String service);

  // Phone number and finding contacts
  String get phoneCardTitle;
  String get phoneCardText;
  String get addNumber;
  String get discoverableOn;
  String get notDiscoverable;
  String get phoneTitle;
  String get phoneLabel;
  String get phoneSmsNote;
  String get sendSms;
  String get phoneKeyNote;
  String get phoneInvalid;
  String smsSentTo(String number);
  String get confirm;
  String get phoneOffHint;
  String get discoverCardTitle;
  String get discoverCardText;
  String get findContacts;
  String get discoverNeedsNumber;
  String get checkingContacts;
  String get foundTitle;
  String foundCount(int count);
  String get foundNote;
  String get alreadySaved;
  String get noMatches;
  String checkedPartly(int checked, int total);
  String get contactsDenied;

  // Feedback
  String get reportBug;
  String get feedbackThanks;
  String get feedbackThanksReply;
  String get bugPlaceholder;
  String get ideaPlaceholder;
  String get removeScreenshot;
  String get markSpot;
  String get whatIsSent;
  String get contextPage;
  String get contextDevice;
  String get contextViewport;
  String get contextErrors;
  String get loginEmailLabel;
  String get send;
  String get markHint;

  // Update
  String get updateTitle;
  String updateBody(String app);
  String get updateNow;
}

class De extends Messages {
  const De();

  @override
  String get serviceUnavailable => 'Der Dienst ist gerade nicht erreichbar.';
  @override
  String get searchTimeout => 'Die Suche dauert zu lange. Versuche es erneut.';
  @override
  String get sendTimeout => 'Das Senden dauert zu lange. Versuche es erneut.';
  @override
  String get offline => 'Keine Verbindung zum Server. Versuche es erneut.';
  @override
  String get invalidAnswer => 'Der Dienst hat eine ungültige Antwort gesendet.';

  @override
  String get preferencesFailed => 'Einstellungen konnten nicht geladen werden.';
  @override
  String get setupSaveFailed =>
      'Die Einrichtung konnte nicht gespeichert werden.';
  @override
  String get settingsTitle => 'Deine Einstellungen';
  @override
  String get settings => 'Einstellungen';
  @override
  String get openGuide => 'Favoriten-Anleitung öffnen';
  @override
  String get friendsAndInvite => 'Kontakte und Einladung';
  @override
  String get giveFeedback => 'Feedback geben';
  @override
  String get testMode => 'Testmodus';
  @override
  String get testModeHint =>
      'Zeigt den Käfer-Knopf, mit dem du Fehler samt Screenshot meldest.';
  @override
  String get support => 'Unterstützen';
  @override
  String supportIntro(String app) =>
      '$app bleibt gratis. Wenn es dir gefällt, unterstütze es mit einem einmaligen Kauf. Er schaltet nichts frei, er hilft nur, $app weiterzubauen.';
  @override
  String get supportSong => 'Ein Song';
  @override
  String get supportSingle => 'Eine Single';
  @override
  String get supportAlbum => 'Ein Album';
  @override
  String get supportThanks => 'Danke für deine Unterstützung!';
  @override
  String get supportUnavailable =>
      'Der Store ist gerade nicht erreichbar. Du kannst es später noch einmal versuchen.';
  @override
  String get supportFailed => 'Der Kauf hat nicht geklappt.';
  @override
  String get otherLanguage => 'English';
  @override
  String get privacy => 'Datenschutz';
  @override
  String get imprint => 'Impressum';
  @override
  String get terms => 'AGB';
  @override
  String get sharedLinkUnreadable =>
      'Der geteilte Link konnte nicht gelesen werden.';
  @override
  String get clipboardEmpty => 'In der Zwischenablage ist kein Link.';
  @override
  String get messageCopied => 'Nachricht kopiert.';
  @override
  String get copyFailed => 'Die Nachricht konnte nicht kopiert werden.';
  @override
  String get shareFailed =>
      'Teilen nicht möglich. Kopiere stattdessen die Nachricht.';
  @override
  String get linkHint => 'Link aus Spotify & Co.';
  @override
  String get paste => 'Einfügen';
  @override
  String get find => 'Finden';
  @override
  String get searching => 'Suche bei allen Diensten …';
  @override
  String get linkFrom => 'Link aus ';
  @override
  String get quicker => 'Noch schneller: direkt aus der Musik-App';
  @override
  String get stepOpen => 'Song öffnen';
  @override
  String get stepShare => 'Teilen tippen';
  @override
  String get stepPick => 'Songgate wählen';
  @override
  String get howToSetUp => 'So richtest du es ein';
  @override
  String kindFrom(String kind, String? service) =>
      '${const {'album': 'Album', 'podcast': 'Podcast', 'episode': 'Folge'}[kind] ?? 'Song'}${service == null ? '' : ' aus $service'}';
  @override
  String get otherApps => 'In anderen Podcast-Apps abonnieren';
  @override
  String get otherLink => 'Anderer Link';
  @override
  String get share => 'Teilen';
  @override
  String get copy => 'Kopieren';
  @override
  String openIn(String service) => 'In $service öffnen';
  @override
  String get openFailed => 'Der Link konnte nicht geöffnet werden.';
  @override
  String get searchOnly => 'Nur Suche';
  @override
  String get source => 'Quelle';
  @override
  String get found => 'Gefunden';
  @override
  String get madeBy => 'ein Werkzeug von';
  @override
  String get pleasanceTools => 'Werkzeuge von Pleasance';
  @override
  String get youAreHere => 'Du bist hier';
  @override
  String get desktopApp => 'Desktop-App';
  @override
  String get freeSpot => 'Freier Platz';

  @override
  String get shareMenuFallback =>
      'Öffne bei einem Song in deiner Musik-App das Teilen-Menü und folge dieser Anleitung.';
  @override
  String get back => 'Zurück';
  @override
  String get setupKicker => 'EINMAL KURZ EINRICHTEN';
  @override
  String get welcomeKicker => 'WENIGER SUCHEN. MEHR MUSIK.';
  @override
  String get setupTitle => 'Beim nächsten Song\n';
  @override
  String get setupTitleAccent => 'gleich zur Hand.';
  @override
  String get welcomeTitle => 'Dein Song.\n';
  @override
  String get welcomeTitleAccent => 'In jedem Player.';
  @override
  String get setupIntro =>
      'Füge Songgate zu deinen Favoriten im iPhone-Teilen-Menü hinzu.';
  @override
  String get welcomeIntro =>
      'Teile Musik so, dass sie bei allen im eigenen Dienst ankommt. Direkt aus deiner Musik-App.';
  @override
  List<(String, String, String)> get setupSteps => const [
    (
      '01',
      '„Mehr“ öffnen',
      'In der Reihe mit den Apps ganz nach rechts wischen.',
    ),
    (
      '02',
      '„Bearbeiten“ → Plus bei Songgate',
      'Damit kommt Songgate zu deinen Favoriten.',
    ),
    (
      '03',
      'Songgate nach oben ziehen',
      'Über den Griff rechts. Dann auf „Fertig“ tippen.',
    ),
  ];
  @override
  String get tryAgain => 'Noch einmal ausprobieren';
  @override
  String get setUpWithExample => 'Mit Beispiel-Song einrichten';
  @override
  String get continueToApp => 'Weiter zur App';
  @override
  String get setUpLater => 'Später einrichten';
  @override
  String get guideReopen =>
      'Du kannst die Anleitung jederzeit wieder öffnen. Deine Favoriten verwaltest du selbst im iOS-Menü.';
  @override
  String get orderNote => 'Die Reihenfolge legst du selbst im iOS-Menü fest.';
  @override
  List<String> get welcomePoints => const [
    'Ohne Anmeldung loslegen',
    'In deiner Musik-App bleiben',
    'Songgate einmal nach vorne holen',
  ];
  @override
  String get setUpShareMenu => 'Teilen-Menü einrichten';
  @override
  String get laterTryNow => 'Später · direkt ausprobieren';

  @override
  String get toWhom => 'An wen?';
  @override
  String get edit => 'Bearbeiten';
  @override
  String get everyone => 'Alle';
  @override
  String get addNew => '+ Neu';
  @override
  String get saveAsGroup => 'Als Gruppe speichern';
  @override
  String groupOf(String names) => 'Gruppe aus $names';
  @override
  String get groupNameLabel => 'Name, z. B. WG';
  @override
  String get friendsEmpty =>
      'Speichere, wer welchen Dienst hört. Dann bekommen alle den Link für ihren Player.';
  @override
  String get cancel => 'Abbrechen';
  @override
  String get save => 'Speichern';
  @override
  String get addFriend => 'Kontakt hinzufügen';
  @override
  String get name => 'Name';
  @override
  String get listensOn => 'Hört auf';
  @override
  String get myInvite => 'Meine Einladung';
  @override
  String get inviteQrLabel => 'QR-Code deiner Einladung';
  @override
  String get scanHint => 'Lass den Code mit der Kamera scannen.';
  @override
  String get done => 'Fertig';
  @override
  String get friends => 'Kontakte';
  @override
  String get friendsIntro =>
      'Damit Songgate weiß, wohin deine Songs sollen. Alles bleibt auf diesem Handy.';
  @override
  String get shareMyInvite => 'Meine Einladung teilen';
  @override
  String shareInviteAs(String name, String service) =>
      'Einladung teilen ($name · $service)';
  @override
  String get showInviteQr => 'Einladung als QR-Code zeigen';
  @override
  String get addFriendManually => 'Kontakt von Hand hinzufügen';
  @override
  String get noFriends =>
      'Noch keine Kontakte. Schick deine Einladung: Wer sie öffnet, kann dich speichern und die eigene zurückschicken.';
  @override
  String get editFriend => 'Kontakt bearbeiten';
  @override
  String remove(String name) => '$name entfernen';
  @override
  String get groups => 'Gruppen';
  @override
  String get groupsHint =>
      'Gruppen legst du beim Teilen an: mehrere Kontakte wählen, dann „Als Gruppe speichern“.';
  @override
  String get invite => 'Einladung';
  @override
  String get inviteIncomplete =>
      'Diese Einladung ist unvollständig. Bitte um einen neuen Link.';
  @override
  String friendListensOn(String name, String service) =>
      '$name hört auf $service';
  @override
  String saveFriendHint(String name, String service) =>
      'Speicher $name, dann landen deine Songs bei $name immer direkt in $service.';
  @override
  String saveName(String name) => '$name speichern';
  @override
  String get notNow => 'Nicht jetzt';
  @override
  String inviteText(String service, String url) =>
      'Ich höre auf $service. Speicher mich in Songgate, dann bekomme ich deine Songs immer passend:\n$url';
  @override
  String get allServices => 'Alle Dienste';
  @override
  String get others => 'Andere';
  @override
  String get sharedWith => 'Geteilt mit';

  @override
  String get open => 'Öffnen';
  @override
  String playlistMeta(String? owner, String service, int count) =>
      '${owner == null ? '' : '$owner · '}Playlist aus $service · $count ${count == 1 ? 'Song' : 'Songs'}';
  @override
  String spotifyTruncated(int shown, int total) =>
      'Spotify liefert öffentlich nur die ersten $shown von $total Songs.';
  @override
  String get targetService => 'Zieldienst';
  @override
  String foundOn(int found, int count, String service) =>
      '$found von $count auf $service gefunden';
  @override
  String openCount(int count) => '$count offen';
  @override
  String get sharePlaylist => 'Playlist teilen';
  @override
  String get copyList => 'Liste kopieren';
  @override
  String get listCopied => 'Liste kopiert.';
  @override
  String get playOnYouTube => 'Auf YouTube abspielen';
  @override
  String playPart(int part, int from, int to) =>
      'Abspielen, Teil $part ($from–$to)';
  @override
  String get waitingForLimit => 'Kurze Pause, die Dienste bremsen …';
  @override
  String get readingPlaylist => 'Playlist wird gelesen …';

  @override
  String get accountCardTitle => 'Kontakte auf allen Geräten';
  @override
  String get accountCardText =>
      'Mit Konto bleiben Kontakte und Gruppen beim Handywechsel erhalten, und wenn jemand den Dienst wechselt, passt Songgate es bei dir an. Ohne Konto geht alles wie bisher.';
  @override
  String get logInWithMail => 'Mit Mail anmelden';
  @override
  String get loginEmailLabel => 'E-Mail';
  @override
  String get sendCode => 'Code schicken';
  @override
  String get codeLabel => '6-stelliger Code';
  @override
  String codeSentTo(String email) =>
      'Wir haben einen Code an $email geschickt.';
  @override
  String get logIn => 'Anmelden';
  @override
  String get newCode => 'Neuen Code schicken';
  @override
  String get accountPrivacyNote =>
      'Gespeichert werden nur deine Mail, dein Name, dein Dienst und deine Kontakte. Kein Tracking, keine Werbung.';
  @override
  String get profileTitle => 'Dein Profil';
  @override
  String get profileHint =>
      'Das sehen alle, die dich über deine Einladung gespeichert haben.';
  @override
  String get profileSetUp => 'Profil vervollständigen';
  @override
  String localCopied(int friends, int groups) =>
      'Von diesem Handy kommen in dein Konto: ${[if (friends > 0) '$friends ${friends == 1 ? 'Kontakt' : 'Kontakte'}', if (groups > 0) '$groups ${groups == 1 ? 'Gruppe' : 'Gruppen'}'].join(' und ')}.';
  @override
  String get accountIntro =>
      'Deine Kontakte sind in deinem Konto und auf allen Geräten, auf denen du angemeldet bist.';
  @override
  String get accountTitle => 'Konto';
  @override
  String accountSubtitle(String service, String email) => '$service · $email';
  @override
  String get accountServiceHint =>
      'Wechselst du hier den Dienst, sehen es alle, die dich gespeichert haben.';
  @override
  String get logOut => 'Abmelden';
  @override
  String get deleteAccount => 'Konto löschen';
  @override
  String get deleteAccountHint =>
      'Löschen entfernt Konto, Profil und Kontakte auf dem Server sofort. Auf diesem Handy bleiben deine Kontakte.';
  @override
  String get deleteAccountConfirm =>
      'Konto endgültig löschen? Das lässt sich nicht rückgängig machen.';
  @override
  String get linked => 'verbunden';
  @override
  String friendSwitched(String name, String service) =>
      '$name hört jetzt auf $service.';

  @override
  String get phoneCardTitle => 'Über meine Handynummer auffindbar';
  @override
  String get phoneCardText =>
      'Wer deine Nummer im Adressbuch hat und Songgate nutzt, findet dich und deinen Dienst. Deine Nummer selbst sieht niemand, auch wir speichern sie nicht.';
  @override
  String get addNumber => 'Nummer hinzufügen';
  @override
  String get discoverableOn => '✓ Über deine Nummer auffindbar';
  @override
  String get notDiscoverable => 'Nicht mehr auffindbar';
  @override
  String get phoneTitle => 'Handynummer';
  @override
  String get phoneLabel => 'Handynummer';
  @override
  String get phoneSmsNote =>
      'Wir schicken dir einmal einen Code per SMS, damit niemand eine fremde Nummer eintragen kann.';
  @override
  String get sendSms => 'Code per SMS schicken';
  @override
  String get phoneKeyNote =>
      'Gespeichert wird nur ein Schlüsselwert, aus dem sich die Nummer nicht ablesen lässt.';
  @override
  String get phoneInvalid =>
      'Diese Nummer ist ungültig. Gib sie mit Ländervorwahl ein, zum Beispiel +49 151 …';
  @override
  String smsSentTo(String number) => 'Code an $number geschickt.';
  @override
  String get confirm => 'Bestätigen';
  @override
  String get phoneOffHint =>
      'Abschalten geht jederzeit hier im Konto, dann löschen wir den Schlüsselwert sofort.';
  @override
  String get discoverCardTitle => 'Wer aus deinem Adressbuch ist bei Songgate?';
  @override
  String get discoverCardText =>
      'Songgate prüft die Nummern auf deinem Handy, ohne sie uns zu zeigen. Nur wer selbst auffindbar ist, taucht auf.';
  @override
  String get findContacts => 'Kontakte finden';
  @override
  String get discoverNeedsNumber =>
      'Damit du Kontakte finden kannst, musst du selbst auffindbar sein. Füge dafür zuerst deine Nummer hinzu.';
  @override
  String get checkingContacts => 'Songgate prüft dein Adressbuch …';
  @override
  String get foundTitle => 'Gefunden';
  @override
  String foundCount(int count) => count == 1
      ? '1 Person aus deinem Adressbuch ist bei Songgate.'
      : '$count Personen aus deinem Adressbuch sind bei Songgate.';
  @override
  String get foundNote =>
      'Die Namen kommen aus deinem Adressbuch. Fehlt ein Name, siehst du den Profilnamen. Der Dienst kommt aus dem Profil.';
  @override
  String get alreadySaved => 'schon gespeichert';
  @override
  String checkedPartly(int checked, int total) =>
      'Heute ließen sich $checked von $total Nummern prüfen. Morgen geht es weiter.';
  @override
  String get noMatches =>
      'Noch niemand aus deinem Adressbuch ist auffindbar. Schick deine Einladung!';
  @override
  String get contactsDenied =>
      'Ohne Zugriff auf deine Kontakte kann Songgate dein Adressbuch nicht prüfen. Du kannst den Zugriff in den Einstellungen deines Handys erlauben.';

  @override
  String get reportBug => 'Fehler melden';
  @override
  String get feedbackThanks => 'Danke für dein Feedback!';
  @override
  String get feedbackThanksReply => 'Danke! Wir melden uns per Mail.';
  @override
  String get bugPlaceholder => 'Was ist passiert? Was hast du erwartet?';
  @override
  String get ideaPlaceholder =>
      'Was fehlt dir, was wünschst du dir, was gefällt dir?';
  @override
  String get removeScreenshot => 'Screenshot entfernen';
  @override
  String get markSpot => 'Stelle markieren';
  @override
  String get whatIsSent => 'Was mitgeschickt wird';
  @override
  String get contextPage => 'Seite';
  @override
  String get contextDevice => 'Gerät';
  @override
  String get contextViewport => 'Fenster';
  @override
  String get contextErrors => 'Letzte Fehler';
  @override
  String get emailLabel =>
      'Deine Mail, falls wir uns melden dürfen (freiwillig)';
  @override
  String get send => 'Senden';
  @override
  String get markHint => 'Zieh einen Rahmen um die Stelle, die nicht stimmt.';

  @override
  String get updateTitle => 'Update nötig';
  @override
  String updateBody(String app) =>
      'Diese Version von $app ist zu alt. Aktualisiere die App, um weiter Songs zu teilen.';
  @override
  String get updateNow => 'Jetzt aktualisieren';
}

class En extends Messages {
  const En();

  @override
  String get serviceUnavailable => 'The service can’t be reached right now.';
  @override
  String get searchTimeout =>
      'The search is taking too long. Please try again.';
  @override
  String get sendTimeout => 'Sending is taking too long. Please try again.';
  @override
  String get offline => 'No connection to the server. Please try again.';
  @override
  String get invalidAnswer => 'The service sent an invalid response.';

  @override
  String get preferencesFailed => 'Your settings couldn’t be loaded.';
  @override
  String get setupSaveFailed => 'The setup couldn’t be saved.';
  @override
  String get settingsTitle => 'Your settings';
  @override
  String get settings => 'Settings';
  @override
  String get openGuide => 'Open the favourites guide';
  @override
  String get friendsAndInvite => 'Contacts and invite';
  @override
  String get giveFeedback => 'Give feedback';
  @override
  String get testMode => 'Test mode';
  @override
  String get testModeHint =>
      'Shows the bug button for reporting problems with a screenshot.';
  @override
  String get support => 'Support';
  @override
  String supportIntro(String app) =>
      '$app stays free. If you like it, support it with a one-off purchase. It unlocks nothing, it just helps keep $app going.';
  @override
  String get supportSong => 'A song';
  @override
  String get supportSingle => 'A single';
  @override
  String get supportAlbum => 'An album';
  @override
  String get supportThanks => 'Thank you for your support!';
  @override
  String get supportUnavailable =>
      'The store isn’t available right now. You can try again later.';
  @override
  String get supportFailed => 'The purchase didn’t go through.';
  @override
  String get otherLanguage => 'Deutsch';
  @override
  String get privacy => 'Privacy';
  @override
  String get imprint => 'Imprint';
  @override
  String get terms => 'Terms';
  @override
  String get sharedLinkUnreadable => 'The shared link couldn’t be read.';
  @override
  String get clipboardEmpty => 'There’s no link on the clipboard.';
  @override
  String get messageCopied => 'Message copied.';
  @override
  String get copyFailed => 'The message couldn’t be copied.';
  @override
  String get shareFailed => 'Sharing isn’t possible. Copy the message instead.';
  @override
  String get linkHint => 'Link from Spotify & co.';
  @override
  String get paste => 'Paste';
  @override
  String get find => 'Find';
  @override
  String get searching => 'Searching all services …';
  @override
  String get linkFrom => 'Link from ';
  @override
  String get quicker => 'Even faster: straight from your music app';
  @override
  String get stepOpen => 'Open a song';
  @override
  String get stepShare => 'Tap Share';
  @override
  String get stepPick => 'Pick Songgate';
  @override
  String get howToSetUp => 'How to set it up';
  @override
  String kindFrom(String kind, String? service) =>
      '${const {'album': 'Album', 'podcast': 'Podcast', 'episode': 'Episode'}[kind] ?? 'Song'}${service == null ? '' : ' from $service'}';
  @override
  String get otherApps => 'Subscribe in other podcast apps';
  @override
  String get otherLink => 'Another link';
  @override
  String get share => 'Share';
  @override
  String get copy => 'Copy';
  @override
  String openIn(String service) => 'Open in $service';
  @override
  String get openFailed => 'The link couldn’t be opened.';
  @override
  String get searchOnly => 'Search only';
  @override
  String get source => 'Source';
  @override
  String get found => 'Found';
  @override
  String get madeBy => 'a tool by';
  @override
  String get pleasanceTools => 'Tools by Pleasance';
  @override
  String get youAreHere => 'You are here';
  @override
  String get desktopApp => 'Desktop app';
  @override
  String get freeSpot => 'Free spot';

  @override
  String get shareMenuFallback =>
      'Open the share menu on a song in your music app and follow this guide.';
  @override
  String get back => 'Back';
  @override
  String get setupKicker => 'A QUICK ONE-TIME SETUP';
  @override
  String get welcomeKicker => 'LESS SEARCHING. MORE MUSIC.';
  @override
  String get setupTitle => 'Your next song,\n';
  @override
  String get setupTitleAccent => 'right at hand.';
  @override
  String get welcomeTitle => 'Your song.\n';
  @override
  String get welcomeTitleAccent => 'On every player.';
  @override
  String get setupIntro =>
      'Add Songgate to your favourites in the iPhone share menu.';
  @override
  String get welcomeIntro =>
      'Share music so it reaches everyone on their own service. Straight from your music app.';
  @override
  List<(String, String, String)> get setupSteps => const [
    ('01', 'Open “More”', 'Swipe all the way right in the row of apps.'),
    (
      '02',
      '“Edit” → plus next to Songgate',
      'That adds Songgate to your favourites.',
    ),
    (
      '03',
      'Drag Songgate to the top',
      'Using the handle on the right. Then tap “Done”.',
    ),
  ];
  @override
  String get tryAgain => 'Try again';
  @override
  String get setUpWithExample => 'Set up with a sample song';
  @override
  String get continueToApp => 'Continue to the app';
  @override
  String get setUpLater => 'Set up later';
  @override
  String get guideReopen =>
      'You can reopen this guide any time. You manage your favourites yourself in the iOS menu.';
  @override
  String get orderNote => 'You set the order yourself in the iOS menu.';
  @override
  List<String> get welcomePoints => const [
    'Get going without signing up',
    'Stay in your music app',
    'Move Songgate to the front once',
  ];
  @override
  String get setUpShareMenu => 'Set up the share menu';
  @override
  String get laterTryNow => 'Later · try it right away';

  @override
  String get toWhom => 'Who’s it for?';
  @override
  String get edit => 'Edit';
  @override
  String get everyone => 'Everyone';
  @override
  String get addNew => '+ New';
  @override
  String get saveAsGroup => 'Save as group';
  @override
  String groupOf(String names) => 'Group of $names';
  @override
  String get groupNameLabel => 'Name, e.g. Flatmates';
  @override
  String get friendsEmpty =>
      'Save who listens on which service. Then everyone gets the link for their own player.';
  @override
  String get cancel => 'Cancel';
  @override
  String get save => 'Save';
  @override
  String get addFriend => 'Add contact';
  @override
  String get name => 'Name';
  @override
  String get listensOn => 'Listens on';
  @override
  String get myInvite => 'My invite';
  @override
  String get inviteQrLabel => 'QR code of your invite';
  @override
  String get scanHint => 'Let them scan the code with their camera.';
  @override
  String get done => 'Done';
  @override
  String get friends => 'Contacts';
  @override
  String get friendsIntro =>
      'So Songgate knows where your songs should go. Everything stays on this phone.';
  @override
  String get shareMyInvite => 'Share my invite';
  @override
  String shareInviteAs(String name, String service) =>
      'Share invite ($name · $service)';
  @override
  String get showInviteQr => 'Show invite as QR code';
  @override
  String get addFriendManually => 'Add a contact by hand';
  @override
  String get noFriends =>
      'No contacts yet. Send your invite: whoever opens it can save you and send theirs back.';
  @override
  String get editFriend => 'Edit contact';
  @override
  String remove(String name) => 'Remove $name';
  @override
  String get groups => 'Groups';
  @override
  String get groupsHint =>
      'You create groups while sharing: pick several contacts, then “Save as group”.';
  @override
  String get invite => 'Invite';
  @override
  String get inviteIncomplete =>
      'This invite is incomplete. Ask for a new link.';
  @override
  String friendListensOn(String name, String service) =>
      '$name listens on $service';
  @override
  String saveFriendHint(String name, String service) =>
      'Save $name and your songs will always reach $name straight in $service.';
  @override
  String saveName(String name) => 'Save $name';
  @override
  String get notNow => 'Not now';
  @override
  String inviteText(String service, String url) =>
      'I listen on $service. Save me in Songgate and your songs will always reach me in the right place:\n$url';
  @override
  String get allServices => 'All services';
  @override
  String get others => 'Others';
  @override
  String get sharedWith => 'Shared with';

  @override
  String get open => 'Open';
  @override
  String playlistMeta(String? owner, String service, int count) =>
      '${owner == null ? '' : '$owner · '}Playlist from $service · $count ${count == 1 ? 'song' : 'songs'}';
  @override
  String spotifyTruncated(int shown, int total) =>
      'Spotify publicly provides only the first $shown of $total songs.';
  @override
  String get targetService => 'Target service';
  @override
  String foundOn(int found, int count, String service) =>
      '$found of $count found on $service';
  @override
  String openCount(int count) => '$count open';
  @override
  String get sharePlaylist => 'Share playlist';
  @override
  String get copyList => 'Copy list';
  @override
  String get listCopied => 'List copied.';
  @override
  String get playOnYouTube => 'Play on YouTube';
  @override
  String playPart(int part, int from, int to) => 'Play, part $part ($from–$to)';
  @override
  String get waitingForLimit =>
      'Short break, the services are slowing us down …';
  @override
  String get readingPlaylist => 'Reading the playlist …';

  @override
  String get accountCardTitle => 'Contacts on all your devices';
  @override
  String get accountCardText =>
      'With an account, contacts and groups survive a new phone, and when someone switches service, Songgate adjusts it for you. Without an account everything works as before.';
  @override
  String get logInWithMail => 'Log in with email';
  @override
  String get loginEmailLabel => 'Email';
  @override
  String get sendCode => 'Send code';
  @override
  String get codeLabel => '6-digit code';
  @override
  String codeSentTo(String email) => 'We sent a code to $email.';
  @override
  String get logIn => 'Log in';
  @override
  String get newCode => 'Send a new code';
  @override
  String get accountPrivacyNote =>
      'Only your email, your name, your service and your contacts are stored. No tracking, no ads.';
  @override
  String get profileTitle => 'Your profile';
  @override
  String get profileHint =>
      'Everyone who saved you through your invite sees this.';
  @override
  String get profileSetUp => 'Complete profile';
  @override
  String localCopied(int friends, int groups) =>
      'From this phone, ${[if (friends > 0) '$friends ${friends == 1 ? 'contact' : 'contacts'}', if (groups > 0) '$groups ${groups == 1 ? 'group' : 'groups'}'].join(' and ')} will move into your account.';
  @override
  String get accountIntro =>
      'Your contacts are in your account and on every device you are logged in on.';
  @override
  String get accountTitle => 'Account';
  @override
  String accountSubtitle(String service, String email) => '$service · $email';
  @override
  String get accountServiceHint =>
      'If you switch service here, everyone who saved you sees it.';
  @override
  String get logOut => 'Log out';
  @override
  String get deleteAccount => 'Delete account';
  @override
  String get deleteAccountHint =>
      'Deleting removes account, profile and contacts on the server right away. Your contacts stay on this phone.';
  @override
  String get deleteAccountConfirm =>
      'Delete the account for good? This cannot be undone.';
  @override
  String get linked => 'linked';
  @override
  String friendSwitched(String name, String service) =>
      '$name now listens on $service.';

  @override
  String get phoneCardTitle => 'Findable by my phone number';
  @override
  String get phoneCardText =>
      'Anyone who has your number in their address book and uses Songgate finds you and your service. Nobody sees your number itself, and we do not store it either.';
  @override
  String get addNumber => 'Add number';
  @override
  String get discoverableOn => '✓ Findable by your number';
  @override
  String get notDiscoverable => 'No longer findable';
  @override
  String get phoneTitle => 'Phone number';
  @override
  String get phoneLabel => 'Phone number';
  @override
  String get phoneSmsNote =>
      'We text you a code once, so nobody can enter a number that is not theirs.';
  @override
  String get sendSms => 'Text me a code';
  @override
  String get phoneKeyNote =>
      'Only a key value is stored, from which the number cannot be read.';
  @override
  String get phoneInvalid =>
      'This number is not valid. Enter it with the country code, for example +1 415 …';
  @override
  String smsSentTo(String number) => 'Code sent to $number.';
  @override
  String get confirm => 'Confirm';
  @override
  String get phoneOffHint =>
      'You can switch this off any time here in the account, then we delete the key value right away.';
  @override
  String get discoverCardTitle => 'Who from your address book is on Songgate?';
  @override
  String get discoverCardText =>
      'Songgate checks the numbers on your phone without showing them to us. Only people who made themselves findable show up.';
  @override
  String get findContacts => 'Find contacts';
  @override
  String get discoverNeedsNumber =>
      'To find contacts you have to be findable yourself. Add your own number first.';
  @override
  String get checkingContacts => 'Songgate is checking your address book …';
  @override
  String get foundTitle => 'Found';
  @override
  String foundCount(int count) => count == 1
      ? '1 person from your address book is on Songgate.'
      : '$count people from your address book are on Songgate.';
  @override
  String get foundNote =>
      'Names come from your address book. If a name is missing, you see the profile name. The service comes from the profile.';
  @override
  String get alreadySaved => 'already saved';
  @override
  String checkedPartly(int checked, int total) =>
      'Today $checked of $total numbers could be checked. It continues tomorrow.';
  @override
  String get noMatches =>
      'Nobody from your address book is findable yet. Send your invite!';
  @override
  String get contactsDenied =>
      'Without access to your contacts Songgate cannot check your address book. You can allow it in your phone\'s settings.';

  @override
  String get reportBug => 'Report a bug';
  @override
  String get feedbackThanks => 'Thanks for your feedback!';
  @override
  String get feedbackThanksReply => 'Thanks! We’ll get back to you by email.';
  @override
  String get bugPlaceholder => 'What happened? What did you expect?';
  @override
  String get ideaPlaceholder =>
      'What’s missing, what would you like, what do you enjoy?';
  @override
  String get removeScreenshot => 'Remove screenshot';
  @override
  String get markSpot => 'Mark the spot';
  @override
  String get whatIsSent => 'What gets sent along';
  @override
  String get contextPage => 'Page';
  @override
  String get contextDevice => 'Device';
  @override
  String get contextViewport => 'Window';
  @override
  String get contextErrors => 'Recent errors';
  @override
  String get emailLabel => 'Your email, if we may get back to you (optional)';
  @override
  String get send => 'Send';
  @override
  String get markHint => 'Drag a frame around the spot that’s wrong.';

  @override
  String get updateTitle => 'Update needed';
  @override
  String updateBody(String app) =>
      'This version of $app is too old. Update the app to keep sharing songs.';
  @override
  String get updateNow => 'Update now';
}
