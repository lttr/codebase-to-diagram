# Diagram Data Schema

TypeScript interfaces defining the contract between Claude's codebase analysis and `render.ts`.

## Interfaces

```ts
interface DiagramData {
  projectName: string;
  repoPath: string; // absolute path to repo root
  repoUrl?: string; // GitHub/remote URL (e.g. "https://github.com/user/repo") - used for source file links
  levels: Record<string, Level>;
  initialLevel: string; // e.g. "context"
}

interface Level {
  label: string; // e.g. "Level 1: Context"
  hint: string; // HTML hint shown below breadcrumb. Use <span class="hl">Name</span> for highlighted clickable node names
  groups: Group[];
  nodes: Node[];
  edges: Edge[];
  clickTargets: Record<string, string>; // nodeId -> levelId (which level clicking a node navigates to)
}

interface Group {
  id: string;
  label: string; // displayed in subgraph header, can include emoji prefix
  style: "boundary" | "ui" | "data" | "external" | "nuxt" | "custom";
  customColors?: { fill: string; stroke: string; textColor: string };
  direction?: "TB" | "LR"; // inner subgraph direction
  nodeIds: string[]; // which nodes belong to this group
}

interface Node {
  id: string; // alphanumeric + hyphens only, max 20 chars
  title: string; // bold title line
  description?: string; // each line max ~30 chars, joined with <br>
  type: "person" | "system" | "container" | "component" | "external";
  sourceFiles?: string[]; // relative to repo root
  emoji?: string; // optional prefix emoji like "👤", "🌐"
}

interface Edge {
  from: string; // node id
  to: string; // node id
  label?: string; // edge label text
  style?: "solid" | "dashed"; // default: solid
}
```

## Node type color mapping (dark theme)

| Type      | Fill      | Stroke    | Text      |
| --------- | --------- | --------- | --------- |
| person    | `#1a4f8b` | `#2563a8` | `#e6edf3` |
| system    | `#1a5fb4` | `#2d7cd6` | `#e6edf3` |
| container | `#2563a8` | `#388bfd` | `#e6edf3` |
| component | `#2563a8` | `#388bfd` | `#e6edf3` |
| external  | `#2d333b` | `#444c56` | `#e6edf3` |

## Group style mapping (dark theme)

| Style    | Fill                       | Stroke    | Text Color |
| -------- | -------------------------- | --------- | ---------- |
| boundary | `#1c2028`                  | `#30363d` | `#8b949e`  |
| ui       | `#0d1d33`                  | `#1f6feb` | `#58a6ff`  |
| data     | `#16152b`                  | `#6e40c9` | `#a371f7`  |
| external | `#1c2028`                  | `#30363d` | `#8b949e`  |
| nuxt     | `#0d261a`                  | `#238636` | `#3fb950`  |
| custom   | Uses `customColors` fields |           |            |

## Example JSON (2 levels)

```json
{
  "projectName": "My App",
  "repoPath": "/home/user/code/my-app",
  "repoUrl": "https://github.com/user/my-app",
  "initialLevel": "context",
  "levels": {
    "context": {
      "label": "Level 1: Context",
      "hint": "Click <span class=\"hl\">My App</span> to drill down",
      "groups": [],
      "nodes": [
        {
          "id": "user",
          "title": "User",
          "description": "End user browsing\nthe application",
          "type": "person",
          "emoji": "👤"
        },
        {
          "id": "app",
          "title": "My App",
          "description": "Main web application\nNuxt 3 + Vue 3",
          "type": "system",
          "emoji": "🌐"
        },
        {
          "id": "db",
          "title": "PostgreSQL",
          "description": "Primary database",
          "type": "external"
        }
      ],
      "edges": [
        { "from": "user", "to": "app", "label": "HTTPS" },
        { "from": "app", "to": "db", "label": "SQL" }
      ],
      "clickTargets": { "app": "containers" }
    },
    "containers": {
      "label": "Level 2: Container",
      "hint": "Containers within My App",
      "groups": [
        {
          "id": "appBoundary",
          "label": "🏠 My App",
          "style": "boundary",
          "nodeIds": ["frontend", "api"]
        }
      ],
      "nodes": [
        {
          "id": "frontend",
          "title": "Frontend",
          "description": "Nuxt 3 SSR app",
          "type": "container",
          "sourceFiles": ["web/app/"]
        },
        {
          "id": "api",
          "title": "API Server",
          "description": "Express REST API",
          "type": "container",
          "sourceFiles": ["server/"]
        },
        {
          "id": "db",
          "title": "PostgreSQL",
          "type": "external"
        }
      ],
      "edges": [
        { "from": "frontend", "to": "api", "label": "REST" },
        { "from": "api", "to": "db", "label": "SQL" }
      ],
      "clickTargets": {}
    }
  }
}
```
