<script>
  import { shanghaiClock } from '../../lib/crawl/text.ts'
  let { data, form } = $props()
  let runs = $state(data.runs)
  let open = $state(data.open)
  let blocked = $state(data.blocked)

  function crawlLabel(detail) {
    const steps = Array.isArray(detail?.steps) ? detail.steps : []
    const total = Number(detail?.total) || data.sourceCount || 0
    const current = typeof detail?.current === 'string' ? detail.current : ''
    const counted = current !== '' && steps.some((step) => step.name === current)
    const index = current === '' ? steps.length : counted ? steps.length : steps.length + 1
    const ratio = `${index}/${total}`
    return current ? `正在抓取 ${current}（${ratio}）` : `正在抓取（${ratio}）`
  }

  function resultText(run) {
    if (!run?.finishedAt) return '进行中'
    const outcome = run.ok ? '成功' : '失败'
    if (!run.failedSources?.length) return outcome
    return `${outcome}（${run.failedSources.join('、')}）`
  }

  async function poll(timer) {
    try {
      const response = await fetch('/admin/runs', { redirect: 'manual', cache: 'no-store' })
      if (!response.ok) return
      const body = await response.json()
      runs = body.runs
      open = body.open
      blocked = body.blocked
      if (!body.open) clearInterval(timer)
    } catch {
      // keep the timer; the next tick retries
    }
  }

  $effect(() => {
    runs = data.runs
    open = data.open
    blocked = data.blocked
    if (!data.open) return
    const timer = setInterval(() => { void poll(timer) }, 2000)
    return () => clearInterval(timer)
  })
</script>

<svelte:head>
  <title>管理</title>
</svelte:head>

<h1>管理</h1>

{#if form?.message}
  <p class="error">{form.message}</p>
{/if}

<form method="POST" action="?/crawl">
  <button type="submit" disabled={blocked}>立即抓取</button>
</form>

<form method="POST" action="?/logout">
  <button type="submit">退出</button>
</form>

{#if open}
  {@const steps = Array.isArray(open.detail?.steps) ? open.detail.steps : []}
  {@const total = Number(open.detail?.total) || data.sourceCount || 1}
  <p>{crawlLabel(open.detail)}</p>
  <progress value={steps.length} max={total || 1} aria-label={crawlLabel(open.detail)}></progress>
{:else if runs.length > 0}
  <p>{resultText(runs[0])}</p>
{:else}
  <p class="muted">还没有抓取记录</p>
{/if}

<table>
  <caption>最近 30 次抓取</caption>
  <thead>
    <tr>
      <th>id</th>
      <th>开始</th>
      <th>结束</th>
      <th>结果</th>
      <th>失败来源</th>
    </tr>
  </thead>
  <tbody>
    {#if runs.length === 0}
      <tr>
        <td colspan="5" class="muted">还没有抓取记录</td>
      </tr>
    {:else}
      {#each runs as run (run.id)}
        <tr>
          <td>{run.id}</td>
          <td>{shanghaiClock(run.startedAt)}</td>
          <td>{shanghaiClock(run.finishedAt)}</td>
          <td>{run.finishedAt ? (run.ok ? '成功' : '失败') : '进行中'}</td>
          <td>{run.failedSources.join('、')}</td>
        </tr>
      {/each}
    {/if}
  </tbody>
</table>

<style>
  progress {
    display: block;
    width: min(100%, 420px);
    height: 10px;
    margin: 0 0 24px;
    accent-color: var(--accent);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  caption {
    text-align: left;
    margin-bottom: 8px;
    color: var(--fg-2);
  }

  th, td {
    text-align: left;
    padding: 8px 10px;
    border-bottom: 1px solid var(--line);
    vertical-align: top;
    word-break: break-word;
  }

  th { color: var(--fg-2); font-weight: 600; }
</style>
