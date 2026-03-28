# VR Gallery Curator

Turn your GitHub projects into an immersive 3D exhibition space.

## What is this?

VR Gallery Curator is a browser-based tool that transforms your project screenshots and metadata into an interactive WebXR gallery you can walk through in VR or desktop mode. Connect your GitHub account, select your projects, and instantly generate a memorable portfolio experience with auto-generated plaques displaying project names, tech stacks, and star counts—perfect for showcasing 10+ projects beyond the typical grid layout.

## Features

- **One-click GitHub integration** — Fetch your repositories and metadata automatically
- **Interactive 3D gallery** — Walk through your portfolio in an immersive exhibition space
- **Auto-generated plaques** — Project names, tech stacks, and GitHub stars displayed elegantly
- **WebXR support** — Works on VR headsets, desktop browsers, and mobile devices
- **Zero backend required** — Runs entirely in the browser
- **Custom image uploads** — Add project screenshots or use defaults
- **Responsive navigation** — Intuitive controls for all platforms

## Quick Start

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/vr-gallery-curator.git
cd vr-gallery-curator

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will open at `http://localhost:5173`.

### Setup

1. **Generate a GitHub Personal Access Token**
   - Go to GitHub Settings → Developer settings → Personal access tokens
   - Create a token with `public_repo` scope
   - Save the token securely

2. **Fetch Your Repositories**
   ```bash
   GITHUB_TOKEN=your_token_here npm run fetch-repos
   ```

3. **Add Project Screenshots**
   - Place images in the `public/projects/` directory
   - Name them to match your repository names

4. **Build & Deploy**
   ```bash
   npm run build
   npm run preview
   ```

## Usage Example

```javascript
// Load your gallery
import { GalleryCurator } from './src/main.js';

const curator = new GalleryCurator({
  githubToken: process.env.GITHUB_TOKEN,
  projectsPerRow: 4,
  enableVR: true
});

curator.initialize();
curator.render();
```

Once loaded, navigate the gallery using:
- **Mouse/Touch** — Look around
- **WASD/Arrow Keys** — Move forward/backward/strafe
- **VR Controllers** — Full hand-tracked navigation on supported headsets

## Tech Stack

- **Vite** — Fast build tooling and dev server
- **Three.js** — 3D rendering engine
- **WebXR** — VR/AR device support
- **GitHub REST API** — Project metadata and stats
- **Vanilla JavaScript** — Lightweight, framework-agnostic

## License

MIT

---

**Questions?** Open an issue or check the [OVERVIEW.md](./OVERVIEW.md) for detailed documentation.