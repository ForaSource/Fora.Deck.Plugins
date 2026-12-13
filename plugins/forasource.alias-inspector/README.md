# Alias Inspector

Find aliases shared by applications or matching another application’s name.

| Property | Value |
| --- | --- |
| Author | ForaSource |
| Plugin ID | `forasource.alias-inspector` |
| Version | 1.0.0 |
| Plugin API | 1 |
| Type | JavaScript |

## Installation

1. Install **Alias Inspector** from **Plugins → Plugin market** or import this folder's `manifest.json` locally.
2. Enable the package under **My plugins**.
3. Open **Permissions → Manual**, grant the permissions below and return to the plugin panel.

## Usage and limitations

Read-only. Matching trims outer spaces and compares lowercase strings. Each row identifies the owners by name and ID. Duplicate names alone are ignored.

Use RU or EN to switch languages for this session. Refresh rereads the catalog. For large collections, press Continue loading until the report is ready. Use Previous and Next to browse eight entries per page.

## Permissions

Applications — Read. No network or filesystem access.

## Dependencies

Fora.Deck with JavaScript Plugin API v1. No external dependencies.

## License

[MIT](LICENSE) © 2026 ForaSource.
