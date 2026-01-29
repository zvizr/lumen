# Contributing to Lumen

Thanks for your interest in contributing to Lumen! This guide will help you get started.

## Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/lumen.git
   cd lumen
   ```
3. **Start the dev server**:
   ```bash
   npm start
   ```

## Project Structure

```
lumen/
├── bin/
│   └── cli.js        # CLI entry point & server
├── css/
│   └── styles.css    # All styles (CSS variables for theming)
├── js/
│   └── app.js        # Application logic
├── index.html        # Main HTML
├── package.json
└── README.md
```

## Development Guidelines

### Code Style

- Use 4 spaces for indentation
- Use single quotes for strings in JavaScript
- Use meaningful variable and function names
- Add comments for complex logic

### CSS

- Use CSS variables for colors (defined in `:root` and `body.light-mode`)
- Follow the existing section structure with comment headers
- Keep selectors simple and avoid deep nesting

### JavaScript

- Keep functions focused and small
- Use `const` by default, `let` when reassignment is needed
- Handle errors gracefully with user-friendly messages

## Making Changes

1. **Create a branch** for your feature or fix:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes** and test thoroughly:
   - Test with local HTML files (drag & drop)
   - Test with external URLs
   - Test both light and dark modes
   - Test the expanded view
   - Check responsiveness

3. **Commit your changes**:
   ```bash
   git add .
   git commit -m "Add: brief description of your change"
   ```

4. **Push to your fork**:
   ```bash
   git push origin feature/your-feature-name
   ```

5. **Open a Pull Request** on GitHub

## Commit Message Format

Use clear, descriptive commit messages:

- `Add: new feature description`
- `Fix: bug description`
- `Update: what was changed`
- `Remove: what was removed`
- `Refactor: what was refactored`

## Adding New Device Presets

Device presets are defined in `js/app.js` in the `devices` object:

```javascript
const devices = {
    desktop: [
        { name: 'Device Name', width: 1920, height: 1080, scale: 0.28 },
    ],
    tablet: [...],
    mobile: [
        { name: 'Phone Name', width: 390, height: 844, scale: 0.5, inches: '6.1"' },
    ]
};
```

- `scale` determines the preview size (lower = smaller preview)
- `inches` is optional, used for mobile devices

## Reporting Bugs

Please use the GitHub issue templates and include:

- Steps to reproduce
- Expected behavior
- Actual behavior
- Browser and OS version
- Screenshots if applicable

## Feature Requests

We welcome feature ideas! Please check existing issues first to avoid duplicates.

## Questions?

Feel free to open an issue for questions or discussions.

---

Thank you for contributing!
