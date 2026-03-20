# SiLicht Logseq Exporter

A [Logseq](https://logseq.com/) plugin to export pages to **Plaintext / Markdown** and **HTML/PDF** using customizable [Handlebars](https://handlebarsjs.com/) templates.

## Features

- Export the current Logseq page to Plaintext / Markdown or HTML
- Print / save to PDF via the browser's print dialog
- Copy rendered output to the clipboard with one click
- Two built-in templates: **Markdown** and **HTML**
- Create, edit, and delete custom Handlebars templates
- Handles nested blocks, headings, tags, properties, images, and code blocks
- Remembers the last-used template across sessions

## Installation

> Requires [Logseq](https://logseq.com/) desktop app.

1. Clone or download this repository.
2. Install dependencies:

   ```bash
   npm install
   ```

3. In Logseq, open **Settings → Plugins → Load unpacked plugin** and select the repository folder.

## Usage

1. Open any page in Logseq.
2. Open the plugin panel (via the toolbar icon or the plugin command).
3. Select a template from the dropdown.
4. The page is rendered immediately in the output area.
5. Use the toolbar buttons:

   | Button | Action |
   | --- | --- |
   | **Copy to Clipboard** | Copies the rendered text to the clipboard |
   | **Print** | Opens the browser print dialog (save as PDF) |
   | **Close** | Hides the plugin panel |

## Templates

Templates are written in [Handlebars](https://handlebarsjs.com/) and receive a `page` object.

### `page` object

| Field | Type | Description |
| --- | --- | --- |
| `title` | string | Page title |
| `fullTitle` | string | Full page title (including namespace) |
| `content` | string | Raw block content |
| `id` | number | Page ID |
| `createdAt` | number | Creation timestamp (ms) |
| `updatedAt` | number | Last-updated timestamp (ms) |
| `level` | number | Block nesting level |
| `levelAfterHeading` | number | Nesting level relative to the nearest heading |
| `tags` | string[] | List of tag names |
| `heading` | number \| undefined | Heading level (1–6) if the block is a heading |
| `code` | string \| undefined | Code language if the block is a code block |
| `image` | object \| undefined | Image metadata (`url`, `type`, `width`, `height`, `size`) |
| `properties` | object | Custom Logseq properties keyed by their display name |
| `children` | page[] | Nested child blocks (recursive) |

### Built-in Handlebars helpers

| Helper | Signature | Description |
| --- | --- | --- |
| `indentation` | `(depth)` | Returns `depth × 2` spaces |
| `repeat` | `(n, char)` | Repeats `char` `n` times |
| `DateToLocaleString` | `(timestamp)` | Formats a timestamp with `Date.toLocaleString()` |
| `listOrValue` | `(value)` | Returns a comma-joined string when `value` is an array |
| `inlineHtml` | `(content)` | Converts Markdown inline syntax to HTML (`**bold**`, `*italic*`, `` `code` ``, `~~strike~~`, `[[ref]]`) |

### Managing templates

- **Create** – Type a name in the text field and click **Create Template**.
- **Edit** – Select a template from the dropdown and edit it in the editor; changes are saved automatically.
- **HTML mode** – Check the **HTML** checkbox to render the template output as live HTML instead of plain text.
- **Delete** – Select a template and click **Delete Template**.

Default templates are stored in [`default-templates/`](default-templates/).

## Project structure

```
index.html              # Plugin UI
index.js                # Plugin logic
package.json
default-templates/
    Markdown.hbs        # Built-in Markdown template
    HTML.hbs            # Built-in HTML/PDF template
    templates.json      # Default template metadata
```

## Dependencies

| Package | Purpose |
| --- | --- |
| [`@logseq/libs`](https://github.com/logseq/logseq-plugin-samples) | Logseq plugin API |
| [`handlebars`](https://handlebarsjs.com/) | Template rendering |

## License

MIT
