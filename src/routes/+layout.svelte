<script>
  import '../lib/site.css'
  import { page } from '$app/stores'

  let { children } = $props()

  const path = $derived($page.url.pathname)
  const catalog = $derived($page.url.searchParams.get('catalog') ?? '')
  const category = $derived($page.url.searchParams.get('category') ?? '')
  const home = $derived(path === '/')
  const guidesOn = $derived(path.startsWith('/guides') || path.startsWith('/payments'))

  function navHref(next) {
    const params = new URLSearchParams()
    if (next) params.set('catalog', next)
    if (category) params.set('category', category)
    const qs = params.toString()
    return qs ? `/?${qs}` : '/'
  }
</script>

{#if !path.startsWith('/admin')}
  <header>
    <div class="wrap bar">
      <a class="logo" href="/"><img src="/favicon.svg" width="20" height="20" alt="" />remoteworkfinder</a>
      <nav aria-label="目录">
        <a href={navHref('')} aria-current={home && catalog === '' ? 'page' : undefined}>全部</a>
        <a href={navHref('jobs')} aria-current={home && catalog === 'jobs' ? 'page' : undefined}>海外远程</a>
        <a href={navHref('domestic')} aria-current={home && catalog === 'domestic' ? 'page' : undefined}>国内远程</a>
        <a href="/guides" aria-current={guidesOn ? 'page' : undefined}>指南</a>
        <a href="/admin">管理</a>
      </nav>
    </div>
  </header>
{/if}

{@render children()}
