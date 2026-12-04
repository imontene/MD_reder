import { Command, CommanderError, Option } from "commander";
import type { RenderSettings } from "./convert.js";
import { setup } from "./browser/setup.js";
import { formatReport, runDoctor } from "./doctor.js";
import { runIcons } from "./icons.js";
import { MdRenderError } from "./errors.js";
import { ExitCode } from "./exit-codes.js";
import { expandInputs, planOutputs } from "./inputs.js";
import { MERMAID_THEMES, normalizeOptions, PAGE_SIZES, type DocumentOptions } from "./options.js";
import type { OutputFormat } from "./paths.js";
import { preview } from "./preview.js";
import { runJobs, type Io } from "./run.js";
import { version } from "./version.js";
import { watchAndConvert } from "./watch.js";

interface RenderCliOptions {
  output?: string;
  format: OutputFormat;
  watch?: boolean;
  quiet?: boolean;
  verbose?: boolean;
  browser?: string;
  config?: string | false;
}

interface PreviewCliOptions {
  port?: string;
  open: boolean;
  browser?: string;
  config?: string | false;
}

/** Command-line flags that map to document options (camelCase = DocumentOptions key). */
const DOCUMENT_FLAGS = [
  "pageSize",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  // --landscape before --orientation so an explicit --orientation wins.
  "landscape",
  "orientation",
  "toc",
  "tocDepth",
  "header",
  "footer",
  "pageNumbers",
  "font",
  "justify",
  "watermark",
  "watermarkField",
  "density",
  "fontSize",
  "css",
  "theme",
  "target",
  "bleed",
  "cropMarks",
  "padPages",
  "outputProfile",
  "outputCondition",
  "pdfx",
  "mermaidTheme",
  "mermaidAutofit",
  "mermaidFlip",
  "mermaidLayout",
  "icons",
  "iconSize",
  "iconStroke",
  "lang",
  "title",
] as const;

/** Options set on the command line only through their --no-… form. */
const NEGATED_FLAGS = new Set(["pageNumbers", "mermaidAutofit", "justify"]);

const toFlag = (key: string) => "--" + key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

export const defaultIo: Io = {
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
};

const collect = (value: string, previous: string[] = []) => [...previous, value];

/** Options shared by `mdrender` (render) and `mdrender preview`. */
function addDocumentOptions(command: Command): Command {
  return command
    .option("--page-size <size>", `paper size: ${PAGE_SIZES.join(", ")} (default: Letter)`)
    .option("--orientation <orientation>", "portrait or landscape (default: portrait)")
    .option("--landscape", "same as --orientation landscape")
    .option(
      "--margin <margin>",
      'all page margins, CSS-style: "10mm", "15mm 20mm"… (default: 10mm)',
    )
    .option("--margin-top <length>", "top margin, e.g. 15mm (overrides --margin)")
    .option("--margin-right <length>", "right margin")
    .option("--margin-bottom <length>", "bottom margin")
    .option("--margin-left <length>", "left margin")
    .option("--toc", "insert a table of contents (or place it with [[toc]])")
    .option("--toc-depth <n>", "deepest heading level in the table of contents (default: 3)")
    .option("--header <text>", 'page header, e.g. "{title} | | {date}"')
    .option("--footer <text>", 'page footer (default: "{page} / {pages}")')
    .option("--no-page-numbers", "no default page-number footer")
    .option("--font <font>", "text typeface: manrope or inter (default: manrope)")
    .option("--no-justify", "align paragraphs left in the PDF instead of justifying them")
    .option("--watermark <text>", "text across every PDF page, in the Anti-Gravity gradient")
    .option(
      "--watermark-field",
      "soft fields of light in the top-left and bottom-right corners of every PDF page",
    )
    .option("--density <density>", "normal or compact (tighter spacing) (default: normal)")
    .option("--font-size <size>", "text size, e.g. 10pt or 11pt (default: 10.5pt)")
    .option(
      "--theme <theme>",
      "antigravity, antigravity-dark, light, dark, academic_basic, tech_magazine, " +
        "tech_magazine-dark, preprint, open_access, popular_science, or a .css file " +
        "replacing the theme (default: antigravity)",
    )
    .option("--css <file>", "extra stylesheet (repeatable)", collect)
    .option(
      "--target <target>",
      "popular_science: screen PDF, print (name.print.pdf, for the printer) or both (default: screen)",
    )
    .option(
      "--bleed <length>",
      "printer's PDF: bleed on each side, e.g. 3mm or 0.125in (default: 3mm)",
    )
    .option("--crop-marks", "printer's PDF: crop marks outside the bleed")
    .option(
      "--pad-pages <n>",
      "printer's PDF: blank pages at the end up to a multiple of n (default: 2)",
    )
    .option(
      "--output-profile <file.icc>",
      "printer's PDF: the printer's CMYK ICC profile, for PDF/X-4 (ask the printer for it)",
    )
    .option(
      "--output-condition <name>",
      "printer's PDF: printing condition, e.g. FOGRA39 (default: the profile's description)",
    )
    .option(
      "--pdfx <level>",
      "printer's PDF: x4 (PDF/X-4, needs --output-profile) or none (default: x4)",
    )
    .option(
      "--mermaid-theme <theme>",
      `Mermaid theme: ${MERMAID_THEMES.join(", ")} ` +
        "(default: the page theme's — base in Anti-Gravity colours, neutral for light, dark for dark)",
    )
    .option("--no-mermaid-autofit", "draw flowcharts exactly as written (no layout search)")
    .option(
      "--mermaid-flip <mode>",
      "auto: turn a flowchart to the other axis if its text prints too small; never (default: auto)",
    )
    .option(
      "--mermaid-layout <mode>",
      "smart: flowcharts laid out by their shape (long chain, cycle, hub, subgraphs, layers) " +
        "when that prints better than Mermaid's layout; classic: always Mermaid's (default: smart)",
    )
    .option("--icons", "draw collection:name icons in flowcharts (without it they are left out)")
    .option(
      "--icon-size <lines>",
      "icons in flowchart boxes: 2, about two lines of text tall above the text; 1, the " +
        "height of the text before it (default: 2)",
    )
    .option(
      "--icon-stroke <width>",
      "line width of the icons in flowchart boxes, on a 24-unit grid where Lucide's is 2 " +
        "(default: 1.5)",
    )
    .option("--lang <tag>", "document language, e.g. es or en (default: es)")
    .option("--title <text>", "document title (shown as a title block)")
    .option("--config <file>", "config file (default: nearest mdrender.config.json)")
    .option("--no-config", "ignore mdrender.config.json files")
    .option("--browser <path>", "Chrome, Edge or Chromium executable (default: auto-detect)")
    .option("--allow-remote", "let the PDF load remote (http/https) images and stylesheets");
}

function configure(command: Command, io: Io): Command {
  return command.exitOverride().configureOutput({ writeOut: io.out, writeErr: io.err });
}

function buildRenderProgram(io: Io): Command {
  const program = new Command()
    .name("mdrender")
    .description("Render Markdown files to PDF (or self-contained HTML) set in Manrope (or Inter).")
    .version(version, "-V, --version")
    .argument("<inputs...>", "Markdown files, folders or glob patterns (e.g. docs/**/*.md)")
    .option("-o, --output <path>", "output file, or folder for several inputs")
    .addOption(
      new Option("-f, --format <format>", "output format").choices(["pdf", "html"]).default("pdf"),
    )
    .option("-w, --watch", "convert again whenever the inputs change")
    .option("-q, --quiet", "only print warnings and errors")
    .option("-v, --verbose", "also print config file, browser and timings");
  addDocumentOptions(program).addHelpText(
    "after",
    `
Commands:
  mdrender preview <file>  live HTML preview in the browser (see: mdrender preview --help)
  mdrender setup           download a headless Chrome if no browser is installed
  mdrender doctor          check the installation, browser and configuration
  mdrender icons           icon collections for flowchart boxes (see: mdrender icons --help)

Header/footer placeholders: {page} {pages} {title} {author} {date}; "|" separates
left | center | right columns.

Options can also be set in YAML front matter or in mdrender.config.json
(command line > front matter > config file).`,
  );
  return configure(program, io);
}

function buildPreviewProgram(io: Io): Command {
  const program = new Command()
    .name("mdrender preview")
    .description("Live HTML preview of a Markdown file, reloaded on every change.")
    .argument("<input>", "Markdown file")
    .option("--port <port>", "port on 127.0.0.1 (default: a free port)")
    .option("--no-open", "do not open the browser, only print the URL");
  addDocumentOptions(program);
  return configure(program, io);
}

/** Document options given explicitly on the command line (not commander defaults). */
function cliOverrides(program: Command): Partial<DocumentOptions> {
  const raw: Record<string, unknown> = {};
  for (const key of DOCUMENT_FLAGS) {
    if (program.getOptionValueSource(key) === "cli") raw[key] = program.getOptionValue(key);
  }
  return normalizeOptions(raw, "command line", process.cwd(), (key) =>
    NEGATED_FLAGS.has(key) ? `--no-${toFlag(key).slice(2)}` : toFlag(key),
  );
}

function settings(
  program: Command,
  options: { browser?: string; config?: string | false; allowRemote?: boolean },
): RenderSettings {
  return {
    browser: options.browser,
    config: options.config,
    overrides: cliOverrides(program),
    allowRemote: options.allowRemote ?? false,
  };
}

async function parse(program: Command, argv: string[]): Promise<number | undefined> {
  try {
    await program.parseAsync(argv, { from: "user" });
    return undefined;
  } catch (error) {
    if (error instanceof CommanderError) {
      // --help and --version are reported by commander as "errors" with exit code 0.
      return error.exitCode === 0 ? ExitCode.Ok : ExitCode.Usage;
    }
    throw error;
  }
}

export interface MainOptions {
  /** Stops --watch and preview (the CLI aborts it on Ctrl+C). */
  signal?: AbortSignal;
}

function buildSetupProgram(io: Io): Command {
  const program = new Command()
    .name("mdrender setup")
    .description(
      "Download Chrome Headless Shell (~130 MB download, ~300 MB on disk) into the user cache\n" +
        "folder, for machines without Chrome, Edge or Chromium. Does nothing when a browser is\n" +
        "already installed.",
    )
    .option("--force", "download even if a browser is already installed");
  return configure(program, io);
}

async function runSetup(argv: string[], io: Io): Promise<number> {
  const program = buildSetupProgram(io);
  const parsed = await parse(program, argv);
  if (parsed !== undefined) return parsed;
  return setup({ io, force: Boolean(program.opts<{ force?: boolean }>().force) });
}

function buildDoctorProgram(io: Io): Command {
  const program = new Command()
    .name("mdrender doctor")
    .description(
      "Check the installation, browser and configuration, and try a real conversion.\n" +
        "Exits with 1 when a problem is found.",
    )
    .option("--browser <path>", "check this browser instead of the detected one")
    .option("--config <file>", "check this config file (default: nearest mdrender.config.json)")
    .option("--no-config", "ignore mdrender.config.json files")
    .option("--quick", "skip starting the browser and the test conversion")
    .option("--json", "print the report as JSON");
  return configure(program, io);
}

async function runDoctorCommand(argv: string[], io: Io): Promise<number> {
  const program = buildDoctorProgram(io);
  const parsed = await parse(program, argv);
  if (parsed !== undefined) return parsed;
  const options = program.opts<{
    browser?: string;
    config?: string | false;
    quick?: boolean;
    json?: boolean;
  }>();
  const report = await runDoctor({
    browser: options.browser,
    config: options.config,
    render: !options.quick,
  });
  io.out(options.json ? `${JSON.stringify(report, null, 2)}\n` : formatReport(report));
  return report.ok ? ExitCode.Ok : ExitCode.Usage;
}

function buildIconsProgram(io: Io): Command {
  const program = new Command()
    .name("mdrender icons")
    .description(
      "Icon collections a flowchart box can use (write collection:name before its text):\n" +
        "the built-in ones and your own in iconos/. With a collection, its icons.",
    )
    .argument("[collection]", "list this collection's icons, e.g. imma-ia")
    .option("-s, --search <text>", "find icons whose name holds the text")
    .option("--catalog <file>", "draw the icons, each with what to write (.html or .pdf)")
    .option("--dir <folder>", "folder whose iconos/ adds your own collections (default: .)")
    .option("--icon-stroke <width>", "line width of the catalogue's icons (default: 1.5)")
    .option("--browser <path>", "browser for a PDF catalogue (default: auto-detect)");
  return configure(program, io);
}

async function runIconsCommand(argv: string[], io: Io): Promise<number> {
  const program = buildIconsProgram(io);
  const parsed = await parse(program, argv);
  if (parsed !== undefined) return parsed;
  const options = program.opts<{
    search?: string;
    catalog?: string;
    dir?: string;
    iconStroke?: string;
    browser?: string;
  }>();
  const { iconStroke } =
    options.iconStroke === undefined
      ? { iconStroke: undefined }
      : normalizeOptions(
          { iconStroke: options.iconStroke },
          "command line",
          process.cwd(),
          () => "--icon-stroke",
        );
  return runIcons({ ...options, iconStroke, collection: program.args[0] }, io);
}

async function runPreview(argv: string[], io: Io, signal: AbortSignal): Promise<number> {
  const program = buildPreviewProgram(io);
  const parsed = await parse(program, argv);
  if (parsed !== undefined) return parsed;
  const options = program.opts<PreviewCliOptions>();
  const port = options.port === undefined ? 0 : Number(options.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    io.err(`error: invalid port: ${options.port}\n`);
    return ExitCode.Usage;
  }
  const [input] = expandInputs(program.args);
  return preview({
    input: input!.file,
    settings: settings(program, options),
    io,
    signal,
    port,
    open: options.open,
  });
}

async function runRender(argv: string[], io: Io, signal: AbortSignal): Promise<number> {
  const program = buildRenderProgram(io);
  const parsed = await parse(program, argv);
  if (parsed !== undefined) return parsed;
  const options = program.opts<RenderCliOptions>();
  const run = settings(program, options);
  io = { ...io, quiet: options.quiet, verbose: options.verbose && !options.quiet };

  if (options.watch) {
    return watchAndConvert({
      inputs: program.args,
      format: options.format,
      output: options.output,
      settings: run,
      io,
      signal,
    });
  }
  const jobs = planOutputs(expandInputs(program.args), options.format, options.output);
  return runJobs(jobs, options.format, run, io);
}

/** Run the CLI and return the exit code instead of exiting, so it can be tested in-process. */
export async function main(
  argv: string[],
  io: Io = defaultIo,
  { signal = new AbortController().signal }: MainOptions = {},
): Promise<number> {
  try {
    if (argv[0] === "preview") return await runPreview(argv.slice(1), io, signal);
    if (argv[0] === "setup") return await runSetup(argv.slice(1), io);
    if (argv[0] === "doctor") return await runDoctorCommand(argv.slice(1), io);
    if (argv[0] === "icons" || argv[0] === "iconos")
      return await runIconsCommand(argv.slice(1), io);
    return await runRender(argv, io, signal);
  } catch (error) {
    if (error instanceof MdRenderError) {
      io.err(`error: ${error.message}\n`);
      return error.exitCode;
    }
    throw error;
  }
}
