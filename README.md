# remoteworkfinder

远程工作目录。每天 08:00（上海时间）抓取公开职位，网站直接读 SQLite 里的结果。

站点：https://remotework.173114.xyz

## Redis

抓取锁和定时任务都要连 Redis。不配 Redis 页面能开，手动抓取和定时任务会失败。

应用读环境变量 `REDIS_URL`，默认 `redis://127.0.0.1:6379`。没有密码。

只起 Redis，本机再用 pnpm：

```bash
docker compose up -d redis
```

站点和 Redis 一起起，应用用已发布的镜像 `ghcr.io/zeroornull/remoteworkfinder:latest`。SQLite 放在当前目录的 `data/`，对应容器里的 `/app/data`。镜像如果是私有的，先 `docker login ghcr.io`。

```bash
docker compose up -d
```

浏览器打开 http://localhost:3000 。

## 本地

需要 Node 22 和 pnpm，以及上面的 Redis。

```bash
pnpm install
pnpm dev
```

第一次打开网站会要求设置管理员密码。设好之后，首页公开，`/admin` 可以手动抓取。

`pnpm test` 跑测试。`pnpm crawl -- all` 抓一次并写入 `data/catalog.sqlite`。
