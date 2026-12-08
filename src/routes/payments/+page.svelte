<script>
  import { payments } from '#lib/guides/content.ts'
</script>

<svelte:head><title>收款工具对比 · remoteworkfinder</title></svelte:head>

<main class="wrap">
  <h1>收款工具对比</h1>
  <p class="sub">先看接活的平台支持哪一个，再比提现费用。说明见 <a href="/guides/get-paid/">国外兼职的钱怎么收到国内</a>。</p>
  <div class="tablewrap">
    <table>
      <thead>
        <tr><th>工具</th><th>中国大陆个人</th><th>主要费用</th><th>要注意</th></tr>
      </thead>
      <tbody>
        {#each payments as payment (payment.slug)}
          <tr>
            <th><a href="/payments/{payment.slug}/">{payment.name}</a></th>
            <td>{payment.mainland}</td>
            <td>{payment.fee}</td>
            <td>{payment.caution}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <div class="tools">
    {#each payments as payment (payment.slug)}
      <a class="entry" href="/payments/{payment.slug}/">
        <strong>{payment.name}</strong>
        <span>{payment.summary}</span>
      </a>
    {/each}
  </div>
  <p class="hint">费用和规则会变，提现前以账户里显示的为准。</p>
</main>
