# remoteworkfinder

远程工作目录。每天按上海时间抓取公开职位，网站直接读 SQLite 里的结果。

站点：https://remotework.173114.xyz

## 本地

需要 Node 22 和 pnpm。Redis 只用于抓取锁和定时任务，默认 `redis://127.0.0.1:6379`。

```bash
pnpm install
pnpm dev
```

第一次打开网站会要求设置管理员密码。设好之后，首页公开，`/admin` 可以手动抓取。

`pnpm test` 跑测试。`pnpm crawl -- all` 抓一次并写入 `data/catalog.sqlite`。
