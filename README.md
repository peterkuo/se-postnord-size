# PostNord SE Size & Rate

An offline-first calculator for **PostNord Sweden (`SE`) domestic** mail and parcel dimensions & 2025–2026 postage rates:
- **Inrikes Brev** (`50 g / 100 g / 250 g / 500 g / 1 kg / 2 kg`, 22 kr per non-denominated stamp, `> 3 cm` *skrymmande* / mailbox slot check, optional `+22 kr` legacy/contract bulky comparison)
- **Spårbart brev (Skicka hem)** (`250 g / 500 g / 1 kg` tracked letter to mailbox/door)
- **Skicka Direkt Paket** (`1 kg – 20 kg` online vs *ombud* pricing, `> 120 cm` / `> 60 cm` / tube *Särskild hantering* `+125 kr / +215 kr` detection)
- **100% local & offline**: integer öre & millimeter arithmetic, `Date.UTC()` tariff review alert, A4 print sheet, and bilingual `[sv, en]` Beta UI.

> **Applicable Region**: Sweden domestic (`SE`) only. Calculations are local reference estimates based on PostNord Sverige AB 2025–2026 tariffs and do not constitute binding carrier or legal advice.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/se-postnord-size/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Both modes can use their last complete copy offline.

With the page focused, use Ctrl+S, ⌘S or **? → Download offline HTML** to save a fixed standalone HTML snapshot (`offline.html`).

For iPhone and iPad, use Safari’s Share menu and Add to Home Screen. For Android phones and tablets, open Chrome’s menu and choose Install or Add to Home screen.

## Version history

Open Help (?) and expand **Version history** while online. The three most recent older releases appear first. Choose **Open** to try a fixed version in a separate tab or **Download** to keep its standalone HTML. Each release has separate preferences.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [More apps by TaiOne](https://peterkuo.github.io/webApps/)
