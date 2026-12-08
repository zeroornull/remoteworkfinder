<script>
  import { httpUrl } from '#lib/safe-url.ts'
  import { inlineParts } from './inline.ts'

  let { text } = $props()
</script>

{#each inlineParts(text) as part, i (i)}
  {#if part.kind === 'bold'}
    <strong>{part.text}</strong>
  {:else if part.kind === 'link'}
    {@const href = part.href.startsWith('/') ? part.href : httpUrl(part.href)}
    {#if href}<a href={href}>{part.label}</a>{:else}{part.label}{/if}
  {:else}{part.text}{/if}
{/each}
