# Microsoft Store submission

Everything to paste into Partner Center for Wimap. Fields are in the order the submission pages show them.

## The package

Wimap's Store identity (Partner Center › Wimap › Product identity) is built into `installer\build-msix.ps1`:

| Field | Value |
| --- | --- |
| Package/Identity/Name | `Prism99.Wimap` |
| Package/Identity/Publisher | `CN=22A168C9-E643-49D5-80D3-35C64DB3A581` |
| PublisherDisplayName | `Prism99` |
| Store ID | `9PJP3PQ8LMVG` |
| Store page | https://apps.microsoft.com/detail/9PJP3PQ8LMVG |

`powershell -File installer\build-msix.ps1` builds `dist\Wimap-<version>.msix`, and every CI run keeps one as the `Wimap-Store` artifact. Upload it under **Packages**; the Store signs it, so it is uploaded unsigned. Each new upload needs a higher version than the last (`<Version>` in `src/Wimap/Wimap.csproj`).

## Pricing and availability

- Markets: all markets
- Visibility: public
- Price: free, or set a price and a free trial (Microsoft keeps 15% of sales for apps)

## Properties

- Category: **Utilities + tools**
- Subcategory: none
- Privacy policy URL: `https://github.com/Prism99-collab/Wimap/blob/main/PRIVACY.md`
- Website: `https://github.com/Prism99-collab/Wimap`
- Support contact: `https://github.com/Prism99-collab/Wimap/issues`
- Product declarations: tick "This app has been tested to meet accessibility guidelines" only if you agree; leave the others unticked.
- System requirements: Memory 4 GB recommended, x64.

## Age ratings

Answer the questionnaire as a utility with no user interaction, no shared location, no purchases inside the app and no unrestricted web access. The expected rating is 3+ / Everyone.

## Store listing (English)

**Product name:** Wimap

**Short description** (up to 100 characters):

> See everything on your PC as one map, and keep it for your next one.

**Description:**

> Setting up a new PC usually means trying to remember what was on the old one. Wimap scans your PC in a few seconds and draws everything it finds as one map you can search, fold and turn.
>
> It finds your installed apps and the folders they live in, your AI tools with their MCP servers, plugins and skills, browser bookmarks and extensions, your files and drives, developer tools, startup programs and fonts you installed.
>
> When you're done, save the map as a single HTML file that opens offline in any browser. It comes with a reinstall list: every app, extension and tool with a link to get it again, and boxes to tick as you set up the new PC. You can also save the map as a PNG, JPEG or SVG image.
>
> Wimap keeps your scan on this PC. You choose which files to export. No account is required. It reads names, sizes and versions, never passwords, cookies, browsing history or API keys.

**What's new in this version:**

> Wimap now fits better on smaller and high-DPI displays. Large scans use less temporary memory, and the progress bar shows how many branches have finished. Search reveals matches in hidden branches. Use F3 and Shift+F3 to move between matches, F6 to switch panes and F1 for all shortcuts. This update also fixes home folder masking in HTML exports and improves scan recovery.

**Features** (one per line, up to 20):

> Maps installed apps, Store apps, Steam and Epic games, with their folders
> Finds AI tools: MCP servers, plugins, skills, agents and local models
> Lists browser bookmarks and extensions for every profile
> Search that ignores accents and case, with filters
> Rotate, zoom and fold the map with mouse, keyboard or touch
> Exports one offline HTML file with a reinstall checklist
> Exports PNG, JPEG and SVG images
> Optional winget file to reinstall apps on a new PC
> No account or tracking. Scans stay on your PC.

**Search terms** (up to 7):

> pc map, migration, new pc, installed apps, backup list, mind map, mcp

**Screenshots:** use `docs/map.png`, `docs/search.png` and `docs/reinstall-list.png` (they show a made-up PC called STUDIO, not real data). The Store wants at least one at 1366×768 or larger; these are 1920 wide.

**Store logos:** optional. The package already carries its logos.

## Notes for certification

Paste this into **Submission options › Notes for certification**, and the second paragraph into the justification box that appears for the restricted capability:

> Wimap needs no account or test data. Start it and click "Map this PC"; a scan takes a few seconds and draws a map of the PC. Help › Shortcuts and search lists the controls.
>
> Wimap is a .NET 8 desktop app with WebView2. It needs runFullTrust to read installed program, startup and font entries in the registry and scan selected folders, browser bookmarks and extension metadata outside the app container. It does not modify scanned programs or upload the inventory. Settings and the last map are saved locally. Users can export maps or request a reinstall list via the installed winget tool, which may refresh its package sources. Microsoft Store manages updates.
