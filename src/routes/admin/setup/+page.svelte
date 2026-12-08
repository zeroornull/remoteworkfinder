<script>
  let { form } = $props()
</script>

<svelte:head>
  <title>设置管理员密码</title>
</svelte:head>

<h1>设置管理员密码</h1>

{#if form?.message}
  <p class="error">{form.message}</p>
{/if}

<form method="POST">
  <label>
    设置管理员密码
    <input name="password" type="password" autocomplete="new-password" minlength="8" required />
  </label>
  <button type="submit">保存</button>
</form>
