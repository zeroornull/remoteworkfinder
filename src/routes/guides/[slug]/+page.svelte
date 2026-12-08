<script>
  import Article from '#lib/guides/Article.svelte'

  let { data } = $props()
</script>

<svelte:head><title>{data.guide.title} · remoteworkfinder</title></svelte:head>

<main class="wrap">
  <p class="back"><a href="/guides/">‹ 全部指南</a></p>
  <h1>{data.guide.h1}</h1>
  <p class="hint">
    约 {data.guide.minutes} 分钟读完
    {#if data.guide.live}
      · 数据来自本地目录，截至 {data.updatedAt ?? '尚未抓取'}
    {/if}
  </p>
  <Article blocks={data.guide.blocks} />
  {#if data.guide.slug !== 'avoid-scams'}
    <p class="hint"><a href="/guides/avoid-scams/">先交钱的都别信</a></p>
  {/if}
</main>
