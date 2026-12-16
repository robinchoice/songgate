# Songgate

One link, everyone listens in their own service. Songgate takes a link to a song, album or podcast and finds it on Spotify, Apple Music, YouTube Music, Deezer and TIDAL, with a search link for Amazon Music. No sign-up; contacts and groups stay on your device.

**Live:** [songgate.app](https://songgate.app) · iOS (App Store, TestFlight) and Android (Google Play) apps with a share extension.

![Songgate on desktop](docs/screenshots/home-desktop-en.webp)

## What's inside

- `apps/web`: SvelteKit web app
- `apps/api`: Hono API that matches songs, albums and podcasts across services
- `apps/cli`: `songgate` command line client for the public API
- `apps/mobile`: Flutter app with iOS share extension
- `packages/shared`, `packages/db`: shared texts and logic, Postgres schema (feedback only)

## Development

```sh
cp -n .env.example .env && docker compose up -d
bun install --frozen-lockfile && bun run dev
```

Checks, deploy, conventions and pitfalls are in [AGENTS.md](AGENTS.md).

## License and contributions

Songgate's own code is available under the [GNU Affero General Public License, version 3](LICENSE) (`AGPL-3.0-only`). Versions published under [MIT through 7c39b05](https://github.com/robinchoice/songgate/blob/7c39b05dac6f6158d87fd6605f83041a9113d440/LICENSE) remain available on those terms. The MIT notice below applies to retained MIT code, including material from [starter](https://github.com/robinchoice/starter).

Third-party components retain their licenses. Bricolage Grotesque uses the SIL Open Font License ([web](apps/web/static/fonts/OFL.txt), [mobile](apps/mobile/assets/fonts/OFL.txt)). The code license grants no rights to logos, trademarks or store badges.

Before we merge your first contribution, sign the [Contributor License Agreement](CLA.md) by commenting as requested on your pull request. You retain copyright. The agreement lets Pleasance also license Songgate commercially and distribute official builds under separate app store terms. Signatures are [public](https://github.com/robinchoice/songgate/blob/cla-signatures/signatures/cla.json).

## Lizenz und Beiträge

Der eigene Code von Songgate steht unter der [GNU Affero General Public License, Version 3](LICENSE) (`AGPL-3.0-only`). Die [bis 7c39b05 unter MIT veröffentlichten Fassungen](https://github.com/robinchoice/songgate/blob/7c39b05dac6f6158d87fd6605f83041a9113d440/LICENSE) bleiben unter diesen Bedingungen verfügbar. Der folgende MIT-Hinweis gilt für übernommenen MIT-Code einschließlich der Bestandteile aus [starter](https://github.com/robinchoice/starter).

Für fremde Komponenten gelten die jeweiligen Lizenzen. Bricolage Grotesque steht unter der SIL Open Font License ([Web](apps/web/static/fonts/OFL.txt), [App](apps/mobile/assets/fonts/OFL.txt)). Die Codelizenz räumt keine Rechte an Logos, Marken oder Store-Badges ein.

Vor der ersten Übernahme deines Beitrags unterschreibst du die [Beitragsvereinbarung](CLA.md) per Kommentar im Pull Request. Dein Urheberrecht bleibt bei dir. Pleasance kann Songgate damit auch kommerziell lizenzieren und offizielle Builds zu gesonderten Store-Bedingungen vertreiben. Die [Unterschriften](https://github.com/robinchoice/songgate/blob/cla-signatures/signatures/cla.json) sind öffentlich.

### MIT notices / MIT-Hinweise

MIT License

Copyright (c) 2026 Songgate contributors

Copyright (c) 2026 Robin Wahl (Pleasance)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
