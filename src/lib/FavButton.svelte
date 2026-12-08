<script>
  import { onMount } from 'svelte'

  let { id } = $props()
  let on = $state(false)
  const key = 'remoteworkfinder.fav'

  function readFavs() {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]')
      if (!Array.isArray(parsed)) return []
      return parsed.filter((item) => typeof item === 'string')
    } catch {
      return []
    }
  }

  onMount(() => {
    on = readFavs().includes(id)
  })

  function toggle() {
    const current = readFavs()
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    localStorage.setItem(key, JSON.stringify(next))
    on = next.includes(id)
  }
</script>

<button type="button" class="fav" aria-pressed={on} aria-label={on ? '取消收藏' : '收藏'} onclick={toggle}>
  {on ? '★' : '☆'}
</button>

<style>
  .fav {
    border: 0;
    background: none;
    padding: 2px 0;
    font: inherit;
    font-size: 14px;
    color: var(--fg-3, #8b9792);
    cursor: pointer;
    white-space: nowrap;
  }

  .fav:focus,
  .fav:focus-visible {
    outline: 2px solid var(--accent, #17795e);
    outline-offset: 2px;
  }

  .fav[aria-pressed='true'] { color: #c98a00; }

  @media (hover: hover) {
    .fav:hover { color: var(--fg, #1b2420); }
  }
</style>
