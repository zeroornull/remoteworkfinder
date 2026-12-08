<script>
  import { guides, payments } from '#lib/guides/content.ts'
</script>

<svelte:head><title>指南 · remoteworkfinder</title></svelte:head>

<main class="wrap">
  <h1>指南</h1>
  <p class="sub">第一次接海外的活，先看这几篇。</p>
  <ul class="glist">
    {#each guides as guide (guide.slug)}
      <li>
        <a href="/guides/{guide.slug}/">
          <span>
            <span class="gt">{guide.title}</span>
            <span class="gd">{guide.summary}</span>
          </span>
          <span class="gm">{guide.minutes} 分钟</span>
        </a>
      </li>
    {/each}
  </ul>
  <h2>钱怎么收到国内</h2>
  <p class="sub">海外平台的钱一般先到收款账户，再提到国内银行卡。先看 <a href="/guides/get-paid/">国外兼职的钱怎么收到国内</a>，再按平台选工具。也可以直接看 <a href="/payments/">收款工具对比</a>。</p>
  <ul class="glist">
    {#each payments as payment (payment.slug)}
      <li>
        <a href="/payments/{payment.slug}/">
          <span>
            <span class="gt">{payment.name}</span>
            <span class="gd">{payment.summary}</span>
          </span>
        </a>
      </li>
    {/each}
  </ul>
</main>
