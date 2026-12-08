<script>
  import FavButton from '#lib/FavButton.svelte'
  import { httpUrl } from '#lib/safe-url.ts'
  import Inline from './Inline.svelte'

  let { blocks } = $props()

  function companyText(company) {
    if (typeof company !== 'string') return ''
    return company.trim()
  }
</script>

<article>
  {#each blocks as block, bi (bi)}
    {#if block.kind === 'p'}
      <p><Inline text={block.text} /></p>
    {:else if block.kind === 'h2'}
      <h2><Inline text={block.text} /></h2>
    {:else if block.kind === 'h3'}
      <h3><Inline text={block.text} /></h3>
    {:else if block.kind === 'ul'}
      <ul>
        {#each block.items as item, i (i)}
          <li><Inline text={item} /></li>
        {/each}
      </ul>
    {:else if block.kind === 'ol'}
      <ol>
        {#each block.items as item, i (i)}
          <li><Inline text={item} /></li>
        {/each}
      </ol>
    {:else if block.kind === 'table'}
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              {#each block.head as cell, i (i)}
                <th><Inline text={cell} /></th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each block.rows as row, ri (ri)}
              <tr>
                {#each row as cell, ci (ci)}
                  <td><Inline text={cell} /></td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if block.kind === 'faq'}
      {#each block.items as item, i (i)}
        <h3><Inline text={item.q} /></h3>
        <p><Inline text={item.a} /></p>
      {/each}
    {:else if block.kind === 'jobs'}
      {#each block.groups as group (group.catalog)}
        <h3>{group.label} · 共 {group.total} 条</h3>
        <ul class="guide-jobs">
          {#if group.rows.length === 0}
            <li>本地目录里没有这一类。</li>
          {:else}
            {#each group.rows as row (row.id)}
              {@const company = companyText(row.company)}
              {@const bits = [row.source, row.location, row.publishedAt].filter((value) => value != null && value !== '')}
              <li>
                <div class="title">{row.title}</div>
                <div class="orig">{company || '公司未写'}</div>
                <div class="meta">
                  {#each bits as bit, i (i)}
                    <span>{bit}</span>
                  {/each}
                  {#if httpUrl(row.url)}
                    <a href={httpUrl(row.url)}>原帖</a>
                  {/if}
                  <FavButton id={row.id} />
                </div>
              </li>
            {/each}
          {/if}
        </ul>
        {#if group.total > group.rows.length}
          <a class="more" href={group.more}>目录里还有 {group.total - group.rows.length} 条</a>
        {/if}
      {/each}
    {/if}
  {/each}
</article>
