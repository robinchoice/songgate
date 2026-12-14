import { APP_NAME, APP_STORE_URL, type Locale, messages, PLAY_STORE_URL } from '@app/shared';

// A page anyone sees without a shared link. Agents get it as <path>.md,
// listed in llms.txt and joined in llms-full.txt (routes/agents.ts). body is
// Markdown below the title and description. path is the page's URL, so the
// browser test can open it.
export type PublicPage = { path: string; title: string; description: string; body?: string };

// Every static public page in the given language. Shared songs and invites are
// not listed: they belong to whoever shared them. The legal texts stay in their
// Svelte pages only, so there is one binding version; their Markdown points there.
export function publicPages(locale: Locale, url: string): PublicPage[] {
  const fullText = (path: string) => (locale === 'de' ? `Der vollständige Text steht unter ${url}${path}.` : `The full text is at ${url}${path}.`);
  if (locale === 'en') {
    return [
      {
        path: '/',
        title: APP_NAME,
        description: messages.en.tagline,
        body: [
          `Share songs and albums from YouTube Music, Apple Music, Spotify, Deezer or TIDAL as a link for your people’s favourite player, open a playlist on the service you pick, podcasts and episodes from Apple Podcasts, Spotify, Deezer and YouTube Music too. No account, no stored song history. As an app for [iPhone and iPad](${APP_STORE_URL}) and [Android](${PLAY_STORE_URL}), or in the browser at ${url}/app.`,
          '## Paste a link',
          'Copy a song, album, playlist or podcast link in your music app via “Share” and paste it. Songgate finds it on all services at once, on Amazon Music it offers a search. For a podcast it also links Overcast, Pocket Casts, Castro, AntennaPod and the RSS feed.',
          '## One link for everyone',
          'By default the message carries one link for everyone, where each person picks their own service. In a group chat that gives a single preview with the cover.',
          '## Pick services, contacts or groups',
          'Tap the services you want and the message gets one line per service. Save contacts with their music service, and picking them or a group picks their services. Contacts and groups stay on your device, an invite link only carries a name and a service.',
        ].join('\n\n'),
      },
      { path: '/imprint', title: 'Imprint', description: `Provider and contact of ${APP_NAME}.`, body: fullText('/imprint') },
      { path: '/privacy', title: 'Privacy policy', description: `${APP_NAME} works without sign-up, without ads and without tracking.`, body: fullText('/privacy') },
      { path: '/terms', title: 'Terms of use', description: `The terms for using ${APP_NAME}.`, body: fullText('/terms') },
    ];
  }
  return [
    {
      path: '/',
      title: APP_NAME,
      description: messages.de.tagline,
      body: [
        `Teile Songs und Alben aus YouTube Music, Apple Music, Spotify, Deezer oder TIDAL als Link für den Lieblingsplayer deiner Menschen, öffne Playlists beim Dienst deiner Wahl, dazu Podcasts und Folgen aus Apple Podcasts, Spotify, Deezer und YouTube Music. Ohne Konto, ohne gespeicherte Song-Historie. Als App für [iPhone und iPad](${APP_STORE_URL}) und [Android](${PLAY_STORE_URL}) oder im Browser unter ${url}/app.`,
        '## Link einfügen',
        'Den Link zu Song, Album, Playlist oder Podcast in deiner App über „Teilen“ kopieren und einfügen. Songgate findet ihn bei allen Diensten auf einmal, bei Amazon Music bietet es eine Suche an. Bei Podcasts verlinkt es außerdem Overcast, Pocket Casts, Castro, AntennaPod und den RSS-Feed.',
        '## Ein Link für alle',
        'Voreingestellt enthält die Nachricht einen Link für alle, auf dem alle den eigenen Dienst wählen. Im Gruppenchat gibt das eine einzige Vorschau mit Cover.',
        '## Dienste, Kontakte oder Gruppen wählen',
        'Tippe Dienste an, dann bekommt die Nachricht eine Zeile pro Dienst. Speichere Kontakte mit ihrem Musikdienst, dann wählen sie oder eine Gruppe ihre Dienste vor. Kontakte und Gruppen bleiben auf deinem Gerät, ein Einladungslink enthält nur Namen und Dienst.',
      ].join('\n\n'),
    },
    { path: '/impressum', title: 'Impressum', description: `Anbieter und Kontakt von ${APP_NAME}.`, body: fullText('/impressum') },
    { path: '/datenschutz', title: 'Datenschutz', description: `${APP_NAME} funktioniert ohne Anmeldung, ohne Werbung und ohne Tracking.`, body: fullText('/datenschutz') },
    { path: '/agb', title: 'Allgemeine Geschäftsbedingungen', description: `Die Bedingungen für die Nutzung von ${APP_NAME}.`, body: fullText('/agb') },
  ];
}
