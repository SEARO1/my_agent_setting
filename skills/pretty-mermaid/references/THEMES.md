# Beautiful-Mermaid Theme Reference

Beautiful-Mermaid ships 15 carefully designed built-in themes covering light and dark schemes. Each theme is built on two core colors (background `bg` and foreground `fg`) and can be enhanced with optional rich colors.

## Quick Selection Guide

### Light Themes
| Theme | Background | Foreground | Use |
|------|------|------|------|
| `zinc-light` | #FFFFFF | Auto-derived | General-purpose light theme |
| `tokyo-night-light` | #d5d6db | #34548a | Soft light theme |
| `catppuccin-latte` | #eff1f5 | #8839ef | Fresh light theme |
| `nord-light` | #eceff4 | #5e81ac | Ice-blue light theme |
| `github-light` | #ffffff | #0969da | GitHub light style |
| `solarized-light` | #fdf6e3 | #268bd2 | Solarized light |

### Dark Themes
| Theme | Background | Foreground | Use |
|------|------|------|------|
| `zinc-dark` | #18181B | Auto-derived | General-purpose dark theme |
| `tokyo-night` | #1a1b26 | #a9b1d6 | Modern Japanese style |
| `tokyo-night-storm` | #24283b | #a9b1d6 | Tokyo Night variant |
| `catppuccin-mocha` | #1e1e2e | #cba6f7 | Warm dark theme |
| `nord` | #2e3440 | Auto-derived | Nordic ice-blue style |
| `dracula` | #282a36 | #f8f8f2 | Classic dark theme |
| `github-dark` | #0d1117 | #4493f8 | GitHub dark style |
| `solarized-dark` | #002b36 | #268bd2 | Solarized dark |
| `one-dark` | #282c34 | Auto-derived | Atom One Dark style |

---

## Detailed Theme Descriptions

### `zinc-light` (Light)
**Characteristics:** Clean, general-purpose light theme, suitable for print and high-contrast scenarios.

**Configuration:**
```javascript
{
  bg: '#FFFFFF',
  fg: '#27272A'
}
```

**Best for:**
- Formal documents and reports
- Printed output
- Presentation slides

**Example:**
```mermaid
graph TD
  A[Start] --> B{Decision}
  B -->|Yes| C[Action]
  B -->|No| D[End]
```

---

### `zinc-dark` (Dark)
**Characteristics:** Pure dark theme with a system-derived foreground color. Minimalist style.

**Configuration:**
```javascript
{
  bg: '#18181B',
  fg: 'auto-derived'
}
```

**Best for:**
- Terminal applications
- Dark UI integration
- Code editors

---

### `tokyo-night` (Dark) ⭐ Recommended
**Characteristics:** Modern Japanese style with soft blue tones, designed for developers.

**Configuration:**
```javascript
{
  bg: '#1a1b26',
  fg: '#a9b1d6',
  accent: '#7aa2f7'
}
```

**Best for:**
- Modern development documentation
- AI-assisted coding
- Code samples and tutorials

**Visual characteristics:**
- Deep blue background (#1a1b26)
- Soft purple text (#a9b1d6)
- Bright blue accent (#7aa2f7)

---

### `tokyo-night-storm` (Dark)
**Characteristics:** Darker variant of Tokyo Night with a deeper background color.

**Configuration:**
```javascript
{
  bg: '#24283b',
  fg: '#a9b1d6',
  accent: '#7aa2f7'
}
```

**Best for:**
- Very low-light environments
- OLED screen optimization
- Long reading sessions

---

### `tokyo-night-light` (Light)
**Characteristics:** Light version of Tokyo Night, keeping the same color philosophy.

**Configuration:**
```javascript
{
  bg: '#d5d6db',
  fg: '#34548a'
}
```

**Best for:**
- Daytime use
- High-contrast needs
- Print-friendly output

---

### `catppuccin-mocha` (Dark)
**Characteristics:** Warm, comfortable dark theme with red-purple accents.

**Configuration:**
```javascript
{
  bg: '#1e1e2e',
  fg: '#cba6f7'
}
```

**Best for:**
- Long reading sessions (easy on the eyes)
- Creative projects
- Design documents

---

### `catppuccin-latte` (Light)
**Characteristics:** Light Catppuccin variant — warm and soft.

**Configuration:**
```javascript
{
  bg: '#eff1f5',
  fg: '#8839ef'
}
```

**Best for:**
- Bright daytime environments
- Purple lovers
- Design-oriented documentation

---

### `nord` (Dark)
**Characteristics:** Nordic-inspired ice-blue palette — professional and calm.

**Configuration:**
```javascript
{
  bg: '#2e3440',
  fg: 'auto-derived'
}
```

**Best for:**
- Enterprise documentation
- Technical specifications
- System architecture diagrams

**Visual characteristics:**
- Deep gray-blue background
- High-contrast text
- Cool-toned overall

---

### `nord-light` (Light)
**Characteristics:** Light version of Nord.

**Configuration:**
```javascript
{
  bg: '#eceff4',
  fg: '#5e81ac'
}
```

**Best for:**
- Daytime light use
- Print
- Nordic-style projects

---

### `dracula` (Dark) ⭐ Recommended
**Characteristics:** Classic deep dark theme with high contrast.

**Configuration:**
```javascript
{
  bg: '#282a36',
  fg: '#f8f8f2'
}
```

**Best for:**
- Code editor integration
- Developer documentation
- Command-line tools

**Visual characteristics:**
- Very dark background
- Bright text
- Purple and pink accents

---

### `github-light` (Light)
**Characteristics:** GitHub light theme — web-friendly.

**Configuration:**
```javascript
{
  bg: '#ffffff',
  fg: '#0969da'
}
```

**Best for:**
- GitHub READMEs
- Web documentation
- Online tutorials

---

### `github-dark` (Dark)
**Characteristics:** GitHub dark theme — familiar to GitHub users.

**Configuration:**
```javascript
{
  bg: '#0d1117',
  fg: '#4493f8'
}
```

**Best for:**
- GitHub documentation
- GitHub Issues and Discussions
- Open-source projects

---

### `solarized-light` (Light)
**Characteristics:** Classic light theme designed by Ethan Schoonover.

**Configuration:**
```javascript
{
  bg: '#fdf6e3',
  fg: '#268bd2'
}
```

**Best for:**
- Research papers
- Academic documents
- Precise color work

---

### `solarized-dark` (Dark)
**Characteristics:** Dark version of Solarized with carefully tuned contrast.

**Configuration:**
```javascript
{
  bg: '#002b36',
  fg: '#268bd2'
}
```

**Best for:**
- Reading long documents
- Scientific papers
- Programming textbooks

---

### `one-dark` (Dark)
**Characteristics:** Classic One Dark theme from the Atom editor.

**Configuration:**
```javascript
{
  bg: '#282c34',
  fg: 'auto-derived'
}
```

**Best for:**
- Atom users
- JavaScript projects
- Web development documentation

---

## Custom Themes

### Basic Customization (Mono Mode)

Only two colors are needed to create a beautiful theme:

```python
python render_mermaid.py \
  --input diagram.mmd \
  --output output.svg \
  --bg '#0f0f0f' \
  --fg '#e0e0e0'
```

The system automatically derives all other colors.

### Advanced Customization (Enriched Mode)

For richer color schemes, supply optional accent colors:

```python
python render_mermaid.py \
  --input diagram.mmd \
  --output output.svg \
  --bg '#0f0f0f' \
  --fg '#e0e0e0' \
  --accent '#ff6b6b' \
  --muted '#666666' \
  --line '#4a90e2' \
  --surface '#1a1a1a' \
  --border '#2a2a2a'
```

### Color Selection Guide

| Argument | Purpose | Example |
|------|------|------|
| `--bg` | Background color (required) | `#1a1a1a` |
| `--fg` | Text color (required) | `#e0e0e0` |
| `--accent` | Arrowheads and emphasis | `#7aa2f7` |
| `--muted` | Secondary text and labels | `#666666` |
| `--line` | Edges/connectors | `#3d59a1` |
| `--surface` | Node fill | `#292e42` |
| `--border` | Node border | `#3d59a1` |

---

## Theme Selection Decision Tree

```
What theme style do you want?
├── Light
│   ├── Minimal/clean? → zinc-light
│   ├── GitHub style? → github-light
│   ├── Solarized? → solarized-light
│   ├── Ice blue? → nord-light
│   ├── Purple? → catppuccin-latte
│   └── Soft Japanese? → tokyo-night-light
│
└── Dark
    ├── Recommended general-purpose? → tokyo-night ⭐
    ├── Classic dark? → dracula ⭐
    ├── Minimal/pure? → zinc-dark
    ├── Nordic style? → nord
    ├── Warm and cozy? → catppuccin-mocha
    ├── GitHub style? → github-dark
    ├── Very deep background? → tokyo-night-storm
    ├── Academic/precise? → solarized-dark
    └── Atom style? → one-dark
```

---

## Practical Examples

### Example 1: Using Tokyo Night in documentation

```bash
python render_mermaid.py \
  --input architecture.mmd \
  --output architecture.svg \
  --theme tokyo-night
```

### Example 2: Creating print-friendly diagrams

```bash
python render_mermaid.py \
  --input diagram.mmd \
  --output diagram.svg \
  --theme zinc-light
```

### Example 3: Batch-applying a theme

```bash
python batch_render.py \
  --input-dir ./diagrams \
  --output-dir ./output \
  --format svg \
  --theme dracula
```

### Example 4: Custom enterprise theme

```bash
python render_mermaid.py \
  --input diagram.mmd \
  --output output.svg \
  --bg '#1a1a1a' \
  --fg '#ffffff' \
  --accent '#0066cc' \
  --border '#333333'
```

---

## Color Value Cheat Sheet

### Common Hex Colors
| Color name | Hex | Use |
|--------|---------|------|
| Pure white | #FFFFFF | Light background |
| Pure black | #000000 | Dark background |
| Dark gray | #1a1a1a | Friendly dark |
| Light gray | #f0f0f0 | Friendly light |
| Blue | #0066cc | Accent color |
| Green | #00cc00 | Success color |
| Red | #cc0000 | Warning/error |
| Purple | #9966cc | Creative projects |

---

## FAQ

**Q: Which theme should I use?**
A: If unsure, use `tokyo-night` (dark) or `zinc-light` (light).

**Q: How do I choose a theme for a GitHub README?**
A: Use `github-light` or `github-dark` to match GitHub's theme.

**Q: Can I mix colors from multiple themes?**
A: Yes — use Enriched Mode to customize any color combination.

**Q: Do themes support transparent backgrounds?**
A: Yes — add the `--transparent` flag.

**Q: How should I recommend a theme to users in an AI chat?**
A: Based on project type: development → Tokyo Night, enterprise → Nord, print → Zinc Light.
