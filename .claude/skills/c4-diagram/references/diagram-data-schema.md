# Diagram Data Schema

TypeScript interfaces defining the contract between Claude's codebase analysis and `render.ts`.

## Interfaces

```ts
interface DiagramData {
  projectName: string;
  repoPath: string; // absolute path to repo root (for source file links)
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

## Node type color mapping

| Type      | Fill      | Stroke    | Text  |
| --------- | --------- | --------- | ----- |
| person    | `#08427B` | `#052E56` | white |
| system    | `#1168BD` | `#0B4884` | white |
| container | `#438DD5` | `#3C7FC0` | white |
| component | `#438DD5` | `#3C7FC0` | white |
| external  | `#666`    | `#444`    | white |

## Group style mapping

| Style    | Fill                       | Stroke    | Text Color |
| -------- | -------------------------- | --------- | ---------- |
| boundary | `#f0f4f8`                  | `#888`    | `#333`     |
| ui       | `#e8f0fe`                  | `#438DD5` | `#1e40af`  |
| data     | `#e8e8f8`                  | `#08427B` | `#08427B`  |
| external | `#f4f4f4`                  | `#555`    | `#333`     |
| nuxt     | `#e8f8ee`                  | `#1e8a3e` | `#166b31`  |
| custom   | Uses `customColors` fields |           |            |

## Example JSON (2 levels)

```json
{
  "projectName": "My App",
  "repoPath": "/home/user/code/my-app",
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
