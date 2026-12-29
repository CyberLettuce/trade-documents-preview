// Separate tabs may update unrelated applications in the same storage entry.
// Keep both sets of edits without replacing a record currently being edited.
export function mergeRecords(original, local, incoming, openId) {
  const byId = list => new Map(list.map(r => [r.id, r]));
  const previous = byId(original), current = byId(local), latest = byId(incoming);
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  for (const id of new Set([...previous.keys(), ...latest.keys()])) {
    const before = previous.get(id), ours = current.get(id), theirs = latest.get(id);
    if (same(before, theirs) || same(ours, theirs)) continue;
    if (id === openId || !same(before, ours)) return null;
    if (theirs) current.set(id, theirs);
    else current.delete(id);
  }
  return [...current.values()];
}
