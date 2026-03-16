# SiLicht Logseq Exporter

A Logseq plugin that exports your pages to Markdown and PDF formats.

## Features

- **Export to Markdown**: Convert your Logseq pages into clean, portable Markdown files
- **Preserve Structure**: Maintains your page structure including:
  - Headings
  - Nested bullet points with proper indentation
  - Tags and metadata
  - Properties table
  - Asset references (images and files)
- **Metadata Inclusion**: Automatically includes:
  - Page title
  - Tags
  - Creation and update timestamps
  - Custom properties

## Installation

### From Marketplace (Coming Soon)

1. Open Logseq
2. Go to Settings → Plugins
3. Search for "SiLicht Logseq Exporter"
4. Click Install

### Manual Installation

1. Download the latest release from the [Releases page](https://github.com/silicht/logseq-exporter/releases)
2. Extract the archive
3. Open Logseq and go to Settings → Plugins
4. Click "Load unpacked plugin"
5. Select the extracted plugin folder

### Development Installation

1. Clone this repository
2. Run `npm install` to install dependencies
3. In Logseq, go to Settings → Plugins → Load unpacked plugin
4. Select the cloned folder

## Usage

1. Open the page you want to export in Logseq
2. Trigger the export command (configure your preferred keyboard shortcut in plugin settings)
3. The page will be exported to Markdown format
4. PDF export functionality (coming soon)

## Development

### Prerequisites

- Node.js and npm
- Logseq installed

### Setup

```bash
npm install
```

### Building

Load the plugin in Logseq using the "Load unpacked plugin" option to test your changes.

## Project Structure

- `index.js` - Main plugin logic and export functionality
- `index.html` - Plugin entry point
- `package.json` - Plugin metadata and dependencies

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

[Add your license here]

## Author

Simon Lichtinghagen <simon@lichtinghagen.com>

## Support

If you encounter any issues or have feature requests, please [open an issue](https://github.com/silicht/logseq-exporter/issues) on GitHub.
