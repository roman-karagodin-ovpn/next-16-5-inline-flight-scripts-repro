export default function Home() {
  return (
    <ul>
      <li>
        <a href="/static-page">/static-page</a> — prerendered at build time
      </li>
      <li>
        <a href="/dynamic-page">/dynamic-page</a> — the same tree, rendered per
        request
      </li>
    </ul>
  );
}
