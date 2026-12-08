<script>
  let { form } = $props()
</script>

<svelte:head>
  <title>登录</title>
</svelte:head>

<h1>登录</h1>

{#if form?.message}
  <p class="error">{form.message}</p>
{/if}

<form method="POST">
  <label>
    密码
    <input name="password" type="password" autocomplete="current-password" required />
  </label>
  <button type="submit">登录</button>
</form>
