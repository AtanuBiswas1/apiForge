import type { Cookie, Header } from '@apiforge/domain';

export function ResponseHeadersTable({ headers }: { readonly headers: readonly Header[] }) {
  if (headers.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
        No response headers.
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
            <th className="w-1/3 px-3 py-1.5">Header</th>
            <th className="px-3 py-1.5">Value</th>
          </tr>
        </thead>
        <tbody>
          {headers.map((h) => (
            <tr
              key={h.id}
              className="border-b border-zinc-200/70 hover:bg-zinc-50 dark:border-zinc-800/50 dark:hover:bg-zinc-900/40"
            >
              <td className="px-3 py-1.5 font-mono text-violet-700 dark:text-violet-300">{h.key}</td>
              <td className="break-all px-3 py-1.5 font-mono text-zinc-800 dark:text-zinc-200">
                {h.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResponseCookiesTable({ cookies }: { readonly cookies: readonly Cookie[] }) {
  if (cookies.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
        No Set-Cookie headers exposed by this response.
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
            <th className="px-3 py-1.5">Name</th>
            <th className="px-3 py-1.5">Value</th>
            <th className="px-3 py-1.5">Domain</th>
            <th className="px-3 py-1.5">Path</th>
            <th className="px-3 py-1.5">Flags</th>
          </tr>
        </thead>
        <tbody>
          {cookies.map((c, idx) => (
            <tr
              key={`${c.name}-${String(idx)}`}
              className="border-b border-zinc-200/70 dark:border-zinc-800/50"
            >
              <td className="px-3 py-1.5 font-mono text-violet-700 dark:text-violet-300">
                {c.name}
              </td>
              <td className="break-all px-3 py-1.5 font-mono text-zinc-800 dark:text-zinc-200">
                {c.value}
              </td>
              <td className="px-3 py-1.5 font-mono text-zinc-500 dark:text-zinc-400">
                {c.domain ?? '-'}
              </td>
              <td className="px-3 py-1.5 font-mono text-zinc-500 dark:text-zinc-400">
                {c.path ?? '/'}
              </td>
              <td className="px-3 py-1.5 font-mono text-zinc-500 dark:text-zinc-400">
                {[c.httpOnly ? 'HttpOnly' : null, c.secure ? 'Secure' : null, c.sameSite ?? null]
                  .filter(Boolean)
                  .join(', ') || '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
