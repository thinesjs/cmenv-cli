import { readFileSync } from "fs";

export function checkAllowedKeys(
  content: string,
  listPath: string,
  label: string
): void {
  const { required, optional = [] } = readList(listPath);
  const allowed = [...required, ...optional];
  const values = new Map<string, string>();
  const repeated = new Set<string>();
  const unreadable: number[] = [];

  content.split(/\r?\n/).forEach((line, index) => {
    if (/^\s*(#|$)/.test(line)) return;
    const match = line.match(
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/
    );
    if (!match) {
      unreadable.push(index + 1);
      return;
    }
    const [, name, value] = match;
    if (values.has(name)) repeated.add(name);
    values.set(name, value.trim().replace(/^(['"])(.*)\1$/, "$2").trim());
  });

  const problems = (
    [
      ["Not allowed", [...values.keys()].filter((n) => !allowed.includes(n))],
      ["Missing or empty", required.filter((n) => !values.get(n))],
      ["Set more than once", [...repeated]],
      ["Unreadable lines", unreadable],
    ] as [string, (string | number)[]][]
  ).filter(([, items]) => items.length > 0);

  if (problems.length > 0) {
    throw new Error(
      [
        `${label} does not match ${listPath}`,
        ...problems.map(([title, items]) => `  ${title}: ${items.join(", ")}`),
      ].join("\n")
    );
  }
}

function readList(path: string): { required: string[]; optional?: string[] } {
  let list;
  try {
    list = JSON.parse(readFileSync(path, "utf-8"));
  } catch (error) {
    throw new Error(
      `Could not read allowed_keys_file ${path}: ${(error as Error).message}`
    );
  }
  if (!Array.isArray(list?.required)) {
    throw new Error(`allowed_keys_file ${path} needs a "required" list of names`);
  }
  return list;
}
