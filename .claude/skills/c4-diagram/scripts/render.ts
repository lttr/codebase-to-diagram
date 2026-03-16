/**
 * render.ts - Converts DiagramData JSON into a self-contained HTML viewer.
 *
 * Usage: deno run --allow-read --allow-write render.ts <input.json> <output.html>
 */

// Types (mirrors diagram-data-schema.md)

interface DiagramData {
  projectName: string;
  repoPath: string;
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

// Color maps

const NODE_COLORS: Record<string, { fill: string; stroke: string }> = {
  person: { fill: "#08427B", stroke: "#052E56" },
  system: { fill: "#1168BD", stroke: "#0B4884" },
  container: { fill: "#438DD5", stroke: "#3C7FC0" },
  component: { fill: "#438DD5", stroke: "#3C7FC0" },
  external: { fill: "#666", stroke: "#444" },
};

const GROUP_STYLES: Record<
  string,
  { fill: string; stroke: string; textColor: string }
> = {
  boundary: { fill: "#f0f4f8", stroke: "#888", textColor: "#333" },
  ui: { fill: "#e8f0fe", stroke: "#438DD5", textColor: "#1e40af" },
  data: { fill: "#e8e8f8", stroke: "#08427B", textColor: "#08427B" },
  external: { fill: "#f4f4f4", stroke: "#555", textColor: "#333" },
  nuxt: { fill: "#e8f8ee", stroke: "#1e8a3e", textColor: "#166b31" },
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
    desc = `<br><span style='font-size:${fontSize}'>${lines}</span>`;
  }

  const fileIcon =
    node.sourceFiles && node.sourceFiles.length > 0
      ? ` <span style='font-size:10px' title='Has source files'>📄</span>`
      : "";

  return `"<div style='text-align:center'>${title}${fileIcon}${desc}</div>"`;
}

// Map node type to classDef name

function classDefName(type: string): string {
  if (type === "external") return "ext";
  return type;
}

// Generate Mermaid flowchart code from a Level

function generateMermaidCode(level: Level): string {
  const lines: string[] = [];

  // Determine direction: use LR if any group has direction LR set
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
    lines.push(
      `    classDef ${name} fill:${colors.fill},stroke:${colors.stroke},color:#fff,stroke-width:${strokeWidth}`,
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
        `    style ${group.id} fill:${colors.fill},stroke:${colors.stroke},stroke-width:2px,stroke-dasharray:8,color:${colors.textColor}`,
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
    .replace("{{LEVELS_JSON}}", JSON.stringify(viewerLevels, null, 2))
    .replace("{{INITIAL_LEVEL}}", data.initialLevel);

  // Write output
  await Deno.writeTextFile(outputPath, html);
  console.log(`Written: ${outputPath}`);
}

main();
