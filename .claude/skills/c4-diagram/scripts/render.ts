/**
 * render.ts - Converts DiagramData JSON into a self-contained HTML viewer.
 *
 * Usage: deno run --allow-read --allow-write render.ts <input.json> <output.html>
 */

// Types (mirrors diagram-data-schema.md)

interface DiagramData {
  projectName: string;
  repoPath: string;
  repoUrl?: string; // GitHub/remote URL for source file links
  levels: Record<string, Level>;
  initialLevel: string;
}

interface Level {
  label: string;
  hint: string;
  groups: Group[];
  nodes: Node[];
  edges: Edge[];
  clickTargets: Record<string, string>;
}

interface Group {
  id: string;
  label: string;
  style: "boundary" | "ui" | "data" | "external" | "nuxt" | "custom";
  customColors?: { fill: string; stroke: string; textColor: string };
  direction?: "TB" | "LR";
  nodeIds: string[];
}

interface Node {
  id: string;
  title: string;
  description?: string;
  type: "person" | "system" | "container" | "component" | "external";
  sourceFiles?: string[];
  emoji?: string;
}

interface Edge {
  from: string;
  to: string;
  label?: string;
  style?: "solid" | "dashed";
}

// Color maps (dark theme)

const NODE_COLORS: Record<string, { fill: string; stroke: string }> = {
  person: { fill: "#1a4f8b", stroke: "#2563a8" },
  system: { fill: "#1a5fb4", stroke: "#2d7cd6" },
  container: { fill: "#2563a8", stroke: "#388bfd" },
  component: { fill: "#2563a8", stroke: "#388bfd" },
  external: { fill: "#2d333b", stroke: "#444c56" },
};

const GROUP_STYLES: Record<
  string,
  { fill: string; stroke: string; textColor: string }
> = {
  boundary: { fill: "#1c2028", stroke: "#30363d", textColor: "#8b949e" },
  ui: { fill: "#0d1d33", stroke: "#1f6feb", textColor: "#58a6ff" },
  data: { fill: "#16152b", stroke: "#6e40c9", textColor: "#a371f7" },
  external: { fill: "#1c2028", stroke: "#30363d", textColor: "#8b949e" },
  nuxt: { fill: "#0d261a", stroke: "#238636", textColor: "#3fb950" },
};

// HTML escaping

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Build HTML label for a node

function buildHtmlLabel(node: Node): string {
  const emoji = node.emoji ? `${node.emoji} ` : "";
  const title = `<b>${emoji}${escapeHtml(node.title)}</b>`;

  let desc = "";
  if (node.description) {
    const lines = node.description.split("\n").map(escapeHtml).join("<br>");
    const fontSize = node.type === "component" ? "11px" : "12px";
    desc = `<br><span style='font-size:${fontSize};opacity:0.85'>${lines}</span>`;
  }

  const fileIcon =
    node.sourceFiles && node.sourceFiles.length > 0
      ? ` <span style='font-size:10px' title='Has source files'>📄</span>`
      : "";

  return `"<div style='text-align:center;color:#e6edf3'>${title}${fileIcon}${desc}</div>"`;
}

// Map node type to classDef name

function classDefName(type: string): string {
  if (type === "external") return "ext";
  return type;
}

// Generate Mermaid flowchart code from a Level

function generateMermaidCode(level: Level): string {
  const lines: string[] = [];

  // Determine direction
  const direction =
    level.groups.some((g) => g.direction === "LR") && level.groups.length > 0
      ? "TB"
      : "TB";
  lines.push(`graph ${direction}`);

  // classDefs for used node types
  const usedTypes = new Set(level.nodes.map((n) => n.type));
  for (const type of usedTypes) {
    const colors = NODE_COLORS[type];
    if (!colors) continue;
    const name = classDefName(type);
    const strokeWidth = type === "external" ? "1px" : "2px";
    const rx = "rx:12,ry:12";
    lines.push(
      `    classDef ${name} fill:${colors.fill},stroke:${colors.stroke},color:#e6edf3,stroke-width:${strokeWidth},${rx}`,
    );
  }
  lines.push("");

  // Collect grouped node IDs
  const groupedNodeIds = new Set(level.groups.flatMap((g) => g.nodeIds));

  // Emit ungrouped nodes first
  for (const node of level.nodes) {
    if (!groupedNodeIds.has(node.id)) {
      lines.push(
        `    ${node.id}[${buildHtmlLabel(node)}]:::${classDefName(node.type)}`,
      );
    }
  }

  // Emit groups as subgraphs
  for (const group of level.groups) {
    lines.push(`    subgraph ${group.id} [" ${group.label} "]`);
    if (group.direction) {
      lines.push(`        direction ${group.direction}`);
    }
    for (const nodeId of group.nodeIds) {
      const node = level.nodes.find((n) => n.id === nodeId);
      if (node) {
        lines.push(
          `        ${node.id}[${buildHtmlLabel(node)}]:::${classDefName(node.type)}`,
        );
      }
    }
    lines.push("    end");
    lines.push("");
  }

  // Emit edges
  for (const edge of level.edges) {
    const label = edge.label ? `|"${escapeHtml(edge.label)}"| ` : "";
    if (edge.style === "dashed") {
      if (edge.label) {
        lines.push(
          `    ${edge.from} -.->|"${escapeHtml(edge.label)}"| ${edge.to}`,
        );
      } else {
        lines.push(`    ${edge.from} -.- ${edge.to}`);
      }
    } else {
      lines.push(`    ${edge.from} -->${label}${edge.to}`);
    }
  }

  // Emit subgraph styles
  lines.push("");
  for (const group of level.groups) {
    const colors =
      group.style === "custom" && group.customColors
        ? group.customColors
        : GROUP_STYLES[group.style];
    if (colors) {
      lines.push(
        `    style ${group.id} fill:${colors.fill},stroke:${colors.stroke},stroke-width:1px,stroke-dasharray:8,color:${colors.textColor},rx:12,ry:12`,
      );
    }
  }

  return lines.join("\n");
}

// Build the levels object for the viewer (with generated Mermaid code + sourceMap)

interface ViewerLevel {
  label: string;
  hint: string;
  code: string;
  clickTargets: Record<string, string>;
  sourceMap: Record<string, { title: string; files: string[] }>;
}

function buildViewerLevels(data: DiagramData): Record<string, ViewerLevel> {
  const result: Record<string, ViewerLevel> = {};

  for (const [levelId, level] of Object.entries(data.levels)) {
    const sourceMap: Record<string, { title: string; files: string[] }> = {};
    for (const node of level.nodes) {
      if (node.sourceFiles && node.sourceFiles.length > 0) {
        sourceMap[node.id] = {
          title: node.title,
          files: node.sourceFiles,
        };
      }
    }

    result[levelId] = {
      label: level.label,
      hint: level.hint,
      code: generateMermaidCode(level),
      clickTargets: level.clickTargets,
      sourceMap,
    };
  }

  return result;
}

// Main

async function main() {
  const args = Deno.args;
  if (args.length < 2) {
    console.error("Usage: render.ts <input.json> <output.html>");
    Deno.exit(1);
  }

  const [inputPath, outputPath] = args;

  // Read and parse input JSON
  const jsonText = await Deno.readTextFile(inputPath);
  const data: DiagramData = JSON.parse(jsonText);

  // Validate
  if (!data.projectName || !data.levels || !data.initialLevel) {
    console.error(
      "Error: JSON must have projectName, levels, and initialLevel",
    );
    Deno.exit(1);
  }
  if (!data.levels[data.initialLevel]) {
    console.error(
      `Error: initialLevel "${data.initialLevel}" not found in levels`,
    );
    Deno.exit(1);
  }

  // Build viewer levels
  const viewerLevels = buildViewerLevels(data);

  // Read template
  const scriptDir = new URL(".", import.meta.url).pathname;
  const templatePath = scriptDir + "../assets/viewer.html";
  const template = await Deno.readTextFile(templatePath);

  // Replace placeholders
  const html = template
    .replace(/\{\{PROJECT_NAME\}\}/g, escapeHtml(data.projectName))
    .replace("{{REPO_PATH}}", data.repoPath.replace(/\\/g, "/"))
    .replace("{{REPO_URL}}", data.repoUrl || "")
    .replace("{{LEVELS_JSON}}", JSON.stringify(viewerLevels, null, 2))
    .replace("{{INITIAL_LEVEL}}", data.initialLevel);

  // Write output
  await Deno.writeTextFile(outputPath, html);
  console.log(`Written: ${outputPath}`);
}

main();
