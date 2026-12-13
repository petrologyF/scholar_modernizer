# Scholar Modernizer

English | [日本語](README.ja.md)

A Chrome extension that adds sorting, filtering and citation tools to Google Scholar search results.

This is an unofficial extension. It is not affiliated with or endorsed by Google.

## Features

- **Sort** the results on the page by relevance, citations, citations per year, or year.
- **Filter** by minimum citations or open access only.
- **Copy a citation** as BibTeX, APA, MLA, Chicago or Harvard. Choose the style in Settings.
- **Export CSV** of the papers shown on the page.
- **Preview** a PDF inside the results page.
- **Open in Connected Papers** to explore related work.
- Compact result cards with citation counts, year and search keyword highlights.

It works on `scholar.google.com` and `scholar.google.co.jp`.

## Install

1. Download `scholar_modernizer.zip` from [Releases](https://github.com/petrologyF/scholar_modernizer/releases) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.
4. Search on Google Scholar.

## Privacy

- No analytics and no server of its own.
- Settings are kept in Chrome's synced storage.
- **Copy** requests the citation from Google Scholar.
- **Preview** and the PDF link load the file from the site that hosts it.
- **Map** sends the paper title to connectedpapers.com.

The last three happen only when you click.

## Limits

- Sorting, filtering and export cover the current results page only.
- Some sites do not allow their PDFs to be shown in the preview. Use **Open in New Tab**.
- Google Scholar can change its page at any time, which may break the extension.

## License

[MIT](LICENSE)
