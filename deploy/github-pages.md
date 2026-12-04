# GitHub Pages + Cloudflare 切换教程

目标：

```text
https://wintertool.bond/          → GitHub Pages（静态站 + /mcp/ 教程）
https://www.wintertool.bond/      → 301 到 apex
https://mcp.wintertool.bond/mcp   → 当前 VPS 上的 MCP
```

当前 VPS 上的旧静态站点先不要删，等 Pages 验证正常后再切换 nginx。

---

## 1. 先合并到 main

Pages workflow 只监听 `main`：

```bash
git checkout main
git merge dev
git push origin main
```

如果你的工作分支不是 `dev`，把它换成实际分支。

推送后 GitHub Actions 会执行：

1. `node scripts/build.js`
2. `node scripts/stage-public.js`
3. 上传 `public/` 到 GitHub Pages

不要上传仓库根目录，`mcp/` 源码和 PRD 不会进入 Pages 产物。

---

## 2. GitHub 设置

打开仓库：

```text
Settings → Pages
```

### Build and deployment

- Source 选择 **GitHub Actions**
- 不要选 “Deploy from a branch”

### Custom domain

填入：

```text
wintertool.bond
```

点击 Save。

如果 GitHub 提示添加 TXT 验证记录，先在 Cloudflare 加 TXT，再回 GitHub 点 Check again。

### Enforce HTTPS

等 DNS 检查通过后勾选 **Enforce HTTPS**。

GitHub Pages 证书可能需要几分钟到几十分钟签发。

---

## 3. Cloudflare DNS

打开 Cloudflare → 你的域名 → **DNS → Records**。

### 删除/替换旧的 apex 记录

删除 `wintertool.bond` 当前指向 VPS 的 A/AAAA 记录。

添加 GitHub Pages 的 A 记录（4 条）：

| 类型 | 名称 | 内容 | 代理状态 |
|---|---|---|---|
| A | `@` | `185.199.108.153` | **DNS only** |
| A | `@` | `185.199.109.153` | **DNS only** |
| A | `@` | `185.199.110.153` | **DNS only** |
| A | `@` | `185.199.111.153` | **DNS only** |

可选 IPv6（4 条）：

```text
2606:50c0:8000::153
2606:50c0:8001::153
2606:50c0:8002::153
2606:50c0:8003::153
```

### www

| 类型 | 名称 | 内容 | 代理状态 |
|---|---|---|---|
| CNAME | `www` | `seventhocean.github.io` | **DNS only** |

### mcp 保持不变

| 类型 | 名称 | 内容 | 代理状态 |
|---|---|---|---|
| A | `mcp` | 当前 VPS 公网 IP | 保持当前代理状态 |

`mcp` 继续由当前 VPS 提供，不要改成 GitHub Pages。

### 为什么不建议开橙色云

GitHub Pages 自己已经有 CDN。Cloudflare 代理可能会干扰 GitHub Pages 的域名校验或证书签发。

**先全部用 DNS only（灰色云）**，等 GitHub Pages 的 HTTPS 正常后，再决定是否给静态站开 Cloudflare 代理。

### GitHub TXT 验证

如果 GitHub 给出类似下面的记录：

```text
类型：TXT
名称：_github-pages-challenge-seventhocean
内容：GitHub 提供的值
代理：DNS only
```

按 GitHub 页面显示的完整名称和值添加，不要照抄这里的示例。

---

## 4. 验证顺序

先验证 Pages 的 DNS 是否生效：

```bash
dig +short wintertool.bond @1.1.1.1
dig +short www.wintertool.bond @1.1.1.1
```

应该返回 GitHub Pages 的 IP，而不是当前 VPS。

然后检查：

```bash
curl -I https://wintertool.bond/
curl -I https://wintertool.bond/mcp/
curl -I https://www.wintertool.bond/
```

预期：

```text
wintertool.bond         200
wintertool.bond/mcp/    200
www.wintertool.bond     301 → https://wintertool.bond/
```

MCP 仍应正常：

```bash
curl https://mcp.wintertool.bond/healthz
```

---

## 5. 切换后收拾 VPS

确认 Pages 正常后，当前 VPS 只保留 MCP：

```bash
cd /home/Winter-MotionSites
sudo cp deploy/nginx-mcp.conf /etc/nginx/sites-available/wintertool-mcp.conf
sudo ln -sfn /etc/nginx/sites-available/wintertool-mcp.conf /etc/nginx/sites-enabled/wintertool-mcp.conf
sudo rm -f /etc/nginx/sites-enabled/wintertool.conf
sudo nginx -t
sudo systemctl reload nginx
```

这样 VPS 不再对外提供 `wintertool.bond` 静态站，只保留：

```text
mcp.wintertool.bond → 127.0.0.1:13000
```

旧的 VPS 静态站可作为回滚备份，但不要继续作为生产入口。

---

## 6. 回滚方法

如果 Pages 出问题：

1. 在 Cloudflare 把 `@` 和 `www` 改回 VPS IP
2. 重新启用旧的 nginx 站点配置
3. `sudo nginx -t && sudo systemctl reload nginx`

MCP 子域不需要改，始终指向当前 VPS。

---

## 7. 注意事项

- GitHub Pages 站点大小软限制约 **1 GB**；当前 `public/` 约 134 MB，没问题。
- GitHub Pages 带宽软限制约 **100 GB/月**；当前规模足够，后续视频流量大时再考虑 R2/CDN。
- `CNAME` 文件已经在仓库根目录，workflow 会把它复制进 `public/`。
- 不要在 GitHub Pages 产物里放 `mcp/` 服务端源码；workflow 只上传 `public/`。
- 切换完成后，`PUBLIC_CATALOG_BASE_URL` 仍然是 `https://wintertool.bond`，MCP 不需要改。
