export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = 'true';
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

export function requireArgs(args, keys) {
  const missing = keys.filter((key) => !(key in args));
  if (missing.length) {
    throw new Error(`Missing required args: ${missing.join(', ')}`);
  }
}
