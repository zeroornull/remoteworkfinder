<script>
  let { children } = $props()
</script>

<header>
  <div class="wrap bar">
    <a class="logo" href="/">remoteworkfinder</a>
    <nav aria-label="管理">
      <a href="/">目录</a>
      <a href="/admin">管理</a>
    </nav>
  </div>
</header>

<main class="wrap">
  {@render children()}
</main>

<style>
  :global(html) {
    --bg: #ffffff;
    --bg-soft: #f5f7f6;
    --line: #e4e9e7;
    --fg: #1b2420;
    --fg-2: #56625d;
    --fg-3: #8b9792;
    --accent: #17795e;
    --accent-fg: #ffffff;
    --font: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Hiragino Sans GB", system-ui, sans-serif;
    color-scheme: light;
  }

  @media (prefers-color-scheme: dark) {
    :global(html) {
      --bg: #121715;
      --bg-soft: #1a211e;
      --line: #29322e;
      --fg: #e6ece9;
      --fg-2: #a7b3ae;
      --fg-3: #76837d;
      --accent: #4cbf98;
      --accent-fg: #0d1a15;
      color-scheme: dark;
    }
  }

  :global(*) { box-sizing: border-box; }

  :global(body) {
    margin: 0;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--font);
    font-size: 16px;
    line-height: 1.6;
  }

  :global(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  a { color: var(--accent); text-decoration: none; }
  a:hover { text-decoration: underline; }

  .wrap {
    max-width: 1040px;
    margin: 0 auto;
    padding-left: max(16px, env(safe-area-inset-left, 0px));
    padding-right: max(16px, env(safe-area-inset-right, 0px));
  }

  header {
    position: sticky;
    top: 0;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 24px;
    min-height: 64px;
  }

  .logo {
    font-weight: 700;
    font-size: 20px;
    color: var(--fg);
  }

  .logo:hover { text-decoration: none; }

  nav {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }

  nav a {
    padding: 8px 14px;
    border-radius: 6px;
    color: var(--fg-2);
    font-size: 17px;
  }

  nav a:hover {
    color: var(--fg);
    background: var(--bg-soft);
    text-decoration: none;
  }

  main { padding-block: 24px 48px; }

  main :global(h1) {
    font-size: 30px;
    line-height: 1.35;
    margin: 0 0 16px;
    font-weight: 600;
  }

  main :global(form) {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: end;
    margin: 0 0 20px;
  }

  main :global(label) {
    display: grid;
    gap: 6px;
    color: var(--fg-2);
    font-size: 14px;
  }

  main :global(input) {
    font: inherit;
    color: var(--fg);
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 6px;
    height: 40px;
    padding: 0 12px;
    min-width: min(100%, 240px);
  }

  main :global(button) {
    font: inherit;
    background: var(--accent);
    color: var(--accent-fg);
    border: 0;
    border-radius: 6px;
    height: 40px;
    padding: 0 16px;
    cursor: pointer;
  }

  main :global(button:disabled) {
    opacity: 0.5;
    cursor: not-allowed;
  }

  main :global(.error) {
    color: var(--fg);
    margin: 0 0 12px;
  }

  main :global(.muted) { color: var(--fg-2); }
</style>
