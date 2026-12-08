<script>
  import Article from '#lib/guides/Article.svelte'

  let { data } = $props()
</script>

<svelte:head><title>{data.payment.name} · remoteworkfinder</title></svelte:head>

<main class="wrap">
  <p class="back"><a href="/payments/">‹ 收款工具</a></p>
  <h1>{data.payment.name}</h1>
  <p class="sub">{data.payment.summary}</p>
  <Article blocks={data.payment.blocks} />
  <p class="hint">费用和规则会变，提现前以账户里显示的为准。</p>
</main>
