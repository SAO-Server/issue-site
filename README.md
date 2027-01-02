# issue.saooath.com

刀剑神域·誓约的问题后台，给管理员看。纯静态页面，挂在 GitHub Pages，不需要服务器，也不需要 Actions。

页面打开后用管理员自己的 GitHub 只读令牌，直接在浏览器里读取 SAO-Server 组织的 issue（大肥鱼和阿尔戈提交的反馈都在里面）。没有令牌只能看到登录说明，看不到任何数据。

## 上线

1. 在 SAO-Server 组织建仓库 `issue-site`，把 `site/` 里的文件和 `CNAME` 放到仓库根目录。
2. Settings → Pages → Source 选 Deploy from a branch，main / root。Custom domain 填 `issue.saooath.com`，勾 Enforce HTTPS。
3. 在 saooath.com 的 DNS 加 CNAME：`issue` → `sao-server.github.io`。
4. 组织设置里允许细粒度令牌访问（Settings → Personal access tokens），否则管理员的令牌要等 Owner 批准。

## 管理员第一次使用

GitHub 新建细粒度令牌：Resource owner 选 SAO-Server，All repositories，权限给 Issues: Read and write（只看就选 Read-only）。粘贴进页面即可，令牌默认仅保存在当前标签页会话（`sessionStorage`，关闭即清除），也可按需勾选「在这台电脑记住令牌」保存到 `localStorage`。展开一条后可以直接：我来修（指派给自己）、选择并应用优先级（`P0 严重` / `P1 一般` / `P2 轻微` / `未分级`）、修好了 / 不修（关闭）、重新打开。

## 页面规则

- 默认只看标题以「[反馈]」开头的 issue，点击页脚开关可以看全部。
- 来源：正文带阿尔戈标记是阿尔戈，其他「[反馈]」是大肥鱼，其余是开发组。
- 级别读标签 `P0` / `P1` / `P2`（兼容 `严重` / `一般` / `较急` / `轻微`），工具栏支持按模块和按优先级筛选。
- +1 是 issue 的 👍 数。同一个问题又有人报，给 issue 点 👍 就会计数。
- 排除 fkm- 开头的方可梦仓库和机器人、发布流程仓库。
- `?demo` 用假数据预览。
