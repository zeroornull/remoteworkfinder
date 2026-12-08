<script>
  import FavButton from '#lib/FavButton.svelte'
  import { httpUrl } from '#lib/safe-url.ts'

  let { data } = $props()

  function companyText(company) {
    if (typeof company !== 'string') return ''
    return company.trim()
  }

  function catalogHref(catalog) {
    const q = encodeURIComponent(data.q ?? '')
    return catalog ? `?q=${q}&catalog=${catalog}` : `?q=${q}&catalog=`
  }
</script>

<header>
  <div class="wrap bar">
    <a class="logo" href="/"><img src="/favicon.svg" width="20" height="20" alt="" />remoteworkfinder</a>
    <nav aria-label="目录">
      <a href={catalogHref('')} aria-current={data.catalog === '' ? 'page' : undefined}>全部</a>
      <a href={catalogHref('jobs')} aria-current={data.catalog === 'jobs' ? 'page' : undefined}>海外远程</a>
      <a href={catalogHref('domestic')} aria-current={data.catalog === 'domestic' ? 'page' : undefined}>国内远程</a>
      <a href="/admin">管理</a>
    </nav>
  </div>
</header>

<main class="wrap">
  <h1>职位目录</h1>
  <p class="intro">留下的职位记录。每天 08:00（上海）更新。</p>

  <form class="listtools" method="GET">
    <input name="q" type="search" value={data.q} placeholder="搜职位或公司" aria-label="搜索" />
    <select name="catalog" aria-label="分类">
      <option value="" selected={data.catalog === ''}>全部</option>
      <option value="jobs" selected={data.catalog === 'jobs'}>海外远程</option>
      <option value="domestic" selected={data.catalog === 'domestic'}>国内远程</option>
    </select>
    <button type="submit">筛选</button>
    {#if data.rows.length > 0}
      <span class="num">{data.rows.length} 条</span>
    {/if}
  </form>

  <ul class="list">
    {#if data.rows.length === 0}
      <li class="empty">没有记录</li>
    {:else}
      {#each data.rows as row (row.id)}
        {@const company = companyText(row.company)}
        {@const bits = [row.source, row.location, row.publishedAt].filter((value) => value != null && value !== '')}
        <li class="row">
          <div class="title">{row.title}</div>
          <div class="orig">{company || '公司未写'}</div>
          <div class="meta">
            {#each bits as bit, i (i)}
              <span class:dot={i > 0}>{bit}</span>
            {/each}
            {#if httpUrl(row.url)}
              <a class="go" href={httpUrl(row.url)}>原帖</a>
            {/if}
            <FavButton id={row.id} />
          </div>
        </li>
      {/each}
    {/if}
  </ul>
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
    -webkit-font-smoothing: antialiased;
  }

  :global(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: 4px;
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
    z-index: 5;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 24px;
    min-height: 64px;
    flex-wrap: wrap;
  }

  .logo {
    font-weight: 700;
    font-size: 20px;
    color: var(--fg);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .logo:hover { text-decoration: none; }

  .logo .en {
    font-size: 13px;
    font-weight: 500;
    color: var(--fg-3);
    letter-spacing: 0.02em;
  }

  .logo img {
    width: 20px;
    height: 20px;
    border-radius: 4px;
    flex-shrink: 0;
    display: block;
  }

  .bar nav {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }

  .bar nav a {
    padding: 8px 14px;
    border-radius: 6px;
    color: var(--fg-2);
    font-size: 17px;
    white-space: nowrap;
  }

  .bar nav a:hover {
    color: var(--fg);
    background: var(--bg-soft);
    text-decoration: none;
  }

  .bar nav a[aria-current='page'] {
    color: var(--accent);
    font-weight: 600;
  }

  main { padding-block: 24px 8px; }

  h1 {
    font-size: 30px;
    line-height: 1.35;
    margin: 0 0 6px;
    text-wrap: balance;
    font-weight: 600;
  }

  .intro {
    font-size: 16px;
    color: var(--fg-2);
    margin: 12px 0 0;
  }

  .listtools {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
    margin-top: 12px;
    font-size: 14px;
    color: var(--fg-3);
  }

  .listtools input,
  .listtools select,
  .listtools button {
    font: inherit;
    color: inherit;
  }

  .listtools input {
    flex: 1 1 220px;
    min-width: 0;
    height: 40px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--bg);
    font-size: 15px;
    color: var(--fg);
  }

  .listtools select {
    height: 40px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--bg);
    font-size: 14px;
    color: var(--fg-2);
    max-width: 100%;
  }

  .listtools button {
    display: inline-flex;
    align-items: center;
    height: 40px;
    padding: 0 18px;
    border-radius: 8px;
    border: 0;
    background: var(--accent);
    color: var(--accent-fg);
    font-weight: 600;
    font-size: 15px;
    cursor: pointer;
    white-space: nowrap;
  }

  .listtools button:hover { opacity: 0.92; }

  .num { font-variant-numeric: tabular-nums; }

  .list {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
  }

  .row {
    border-bottom: 1px solid var(--line);
    padding: 16px 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    row-gap: 3px;
    align-items: start;
  }

  .title {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.45;
    min-width: 0;
    color: var(--fg);
    overflow-wrap: break-word;
  }

  .orig {
    font-size: 14px;
    color: var(--fg-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 10px;
    row-gap: 2px;
    font-size: 14px;
    color: var(--fg-2);
    margin-top: 2px;
    min-width: 0;
  }

  .meta .dot::before {
    content: "·";
    margin-right: 10px;
    color: var(--fg-3);
  }

  .meta .go {
    margin-left: auto;
    font-size: 14px;
    white-space: nowrap;
  }

  .empty {
    padding: 32px 0;
    text-align: center;
    color: var(--fg-3);
    list-style: none;
  }

  @media (max-width: 560px) {
    :global(body) { font-size: 15px; }
    h1 { font-size: 24px; }
    .title { font-size: 16px; }
    .orig, .meta { font-size: 13px; }
    .bar { gap: 0; padding-top: 8px; }
    .logo { width: 100%; padding: 4px 0; }
    .bar nav { margin-left: -12px; width: calc(100% + 12px); }
    .bar nav a { flex: 1; padding: 10px 4px; text-align: center; }
    .listtools input { flex-basis: 100%; }
  }
</style>
