<script>
  import FavButton from '#lib/FavButton.svelte'
  import { CATEGORY_LABELS } from '#lib/crawl/taxonomy.ts'
  import { httpUrl } from '#lib/safe-url.ts'

  let { data } = $props()

  function companyText(company) {
    if (typeof company !== 'string') return ''
    return company.trim()
  }

  function clearCategoryHref() {
    const params = new URLSearchParams()
    if (data.q) params.set('q', data.q)
    if (data.catalog) params.set('catalog', data.catalog)
    const qs = params.toString()
    return qs ? `/?${qs}` : '/'
  }

  const categoryLabels = $derived(
    (data.category || '')
      .split(',')
      .filter(Boolean)
      .map((slug) => CATEGORY_LABELS[slug])
      .filter(Boolean),
  )
</script>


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
    {#if data.category}
      <input type="hidden" name="category" value={data.category} />
    {/if}
    <button type="submit">筛选</button>
    {#if categoryLabels.length > 0}
      <span>{categoryLabels.join('、')}</span>
      <a href={clearCategoryHref()}>清除工种</a>
    {/if}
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
    .listtools input { flex-basis: 100%; }
  }
</style>
