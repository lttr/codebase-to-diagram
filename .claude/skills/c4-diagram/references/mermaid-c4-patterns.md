# Mermaid C4 Patterns

Proven patterns for rendering C4-style architecture diagrams using Mermaid flowcharts.

## Critical rules

1. **Never use `C4Context`, `C4Container`, `C4Component`** diagram types - they have text overlap bugs in Mermaid
2. Use `graph TB` or `graph LR` flowcharts with C4-like styling instead
3. `securityLevel: "loose"` + `htmlLabels: true` are **required** for HTML labels to render

## Mermaid initialization

```js
mermaid.initialize({
  startOnLoad: false,
  theme: "base",
  securityLevel: "loose",
  flowchart: {
    htmlLabels: true,
    curve: "basis",
    padding: 15,
    nodeSpacing: 40,
    rankSpacing: 60,
  },
  themeVariables: {
    fontSize: "14px",
    fontFamily: "system-ui, -apple-system, sans-serif",
    primaryColor: "#438DD5",
    primaryTextColor: "#fff",
    primaryBorderColor: "#3C7FC0",
    lineColor: "#888",
    secondaryColor: "#85BBF0",
    tertiaryColor: "#f4f4f4",
  },
});
```

## Color palette (C4 standard)

| Element   | Fill      | Stroke    | Text  |
| --------- | --------- | --------- | ----- |
| Person    | `#08427B` | `#052E56` | white |
| System    | `#1168BD` | `#0B4884` | white |
| Container | `#438DD5` | `#3C7FC0` | white |
| External  | `#666`    | `#444`    | white |

## classDef syntax

```mermaid
classDef person fill:#08427B,stroke:#052E56,color:#fff,stroke-width:2px
classDef system fill:#1168BD,stroke:#0B4884,color:#fff,stroke-width:2px
classDef container fill:#438DD5,stroke:#3C7FC0,color:#fff,stroke-width:2px
classDef ext fill:#666,stroke:#444,color:#fff,stroke-width:1px
```

## HTML label pattern

```
nodeId["<div style='text-align:center'><b>Title</b><br><span style='font-size:12px'>Line1<br>Line2</span></div>"]:::className
```

- Always use `text-align:center` on the wrapping div
- Description lines go in a `<span>` with smaller font size (11-12px)
- Keep lines to ~30 chars max for readability
- Use `&amp;` not `&` (HTML entity escaping required)

## Subgraph styling

```mermaid
subgraph groupId [" 🏠 Group Label "]
    direction LR
    node1[...]:::className
    node2[...]:::className
end

style groupId fill:#e8f0fe,stroke:#438DD5,stroke-width:2px,stroke-dasharray:8,color:#1e40af
```

- Space padding in label: `[" Label "]` prevents text touching edges
- `stroke-dasharray:8` for dashed boundary appearance

## Edge syntax

```mermaid
%% Solid edge with label
nodeA -->|"Label text"| nodeB

%% Dashed edge (dependency/association)
nodeA -.- nodeB

%% Dashed edge with label
nodeA -.->|"Label"| nodeB
```

## Post-render click handlers

Mermaid generates nodes with IDs like `flowchart-{nodeId}-{n}`. Use partial match:

```js
const nodeEl = svgEl.querySelector(`[id*="flowchart-${nodeId}-"]`);
if (nodeEl) {
  nodeEl.setAttribute("data-clickable", "true");
  nodeEl.style.cursor = "pointer";
  nodeEl.addEventListener("click", (e) => {
    e.stopPropagation();
    navigateTo(targetLevel);
  });
}
```

## CSS for clickable nodes

```css
[data-clickable="true"] {
  cursor: pointer !important;
}
[data-clickable="true"]:hover {
  filter: brightness(1.1) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.3));
}
```

## Layout tips

- Use `graph LR` when groups are stacked vertically
- Use `graph TB` for hierarchical top-down flow
- Max 2-3 nodes per rank for readability
- Use `direction LR` inside subgraphs to arrange nodes horizontally within a vertical flowchart

## Node ID rules

- Alphanumeric + hyphens only
- Max 20 characters
- Must be unique across all levels (since render happens in same page context)
  - Exception: reusing the same external service node (e.g. `directus`) across levels is fine since levels render independently
