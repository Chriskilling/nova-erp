# Nova ERP 静态部署

当前仅完成本地预览。GitHub Pages **预期**地址为 `https://chriskilling.github.io/nova-erp/`，尚未上线。发布前确认源码与字体分发授权、仓库可见性和对外联系方式。

## 构建与配置

在 nova-erp 仓库根目录使用 Node 22.13+（22.x）、npm 10。执行 `npm ci`、`npm run typecheck`、`npm test`、`npm run build`。预览用 `npm run preview -- --host 127.0.0.1 --port 5323 --strictPort`。只发布 dist **内容**。采用相对 base 和 Hash 路由，目录 URL 以 / 结尾，勿从 file 协议打开。正式环境启用 HTTPS 以支持 Web Locks。

本地可复制 .env.example 到 .env.local。VITE_APP_MODE 默认为 sandbox，restricted 隐藏体验快捷入口与指南，仍为本地模拟。VITE_PUBLIC_GITHUB_URL 指定仓库，VITE_PUBLIC_SITE_URL 为部署成功后填写的完整站点 URL。VITE_PUBLIC_CONTACT_URL 优先，其次是 VITE_PUBLIC_CONTACT_EMAIL（需清空 URL），都空时回退到作者 GitHub 主页。URL 使用 HTTPS。所有变量在构建时公开，修改后重新构建。不得写入密码、私钥或访问令牌。

## GitHub Pages

1. 经授权把该仓库及 .github/workflows/deploy-pages.yml 上传至 GitHub。Settings → Pages → Source 选 GitHub Actions。
2. 在 Settings → Secrets and variables → Actions → Variables 设置所需的公开网址。默认使用仓库和作者主页，站点链接可暂留空。
3. 在 Actions 的 Deploy Nova ERP to GitHub Pages 选择 Run workflow 和目标分支。仅支持手动触发，常规 CI 不发布。构建任务只读源码，部署任务通过 OIDC 发布 Pages artifact。
4. 成功后从部署输出复制实际 URL。分别访问站点下的 #/showcase、#/showcase?lang=en、#/login，登录后刷新 #/orders/SO-260918，导出 Excel 与中文 PDF。确认网络无 404，再对外分享。

## 其他托管

Vercel 选 Vite，Netlify 选静态站点。项目根均为包含 package.json 的目录，Node 22，安装 npm ci，构建 npm run build，输出 dist。无需 SPA 重写。自有域名在平台添加后按控制台要求配置 DNS 和 HTTPS，证书生效后再设置站点变量。不同域名隔离浏览器数据，切换前先导出备份。

Nginx 示例（放在启用 HTTPS 的 server 内，dist 内容复制到 /srv/www/nova-erp/）。确保 http 块加载 mime.types，支持 js、css、webp、svg 和 ttf。

~~~nginx
root /srv/www;
location = /nova-erp { return 301 /nova-erp/; }
location /nova-erp/ {
    index index.html;
    try_files $uri $uri/ =404;
    add_header Cache-Control "no-cache";
}
~~~

根路径可将 root 改为 /srv/www/nova-erp 并使用 location /。同源多个子路径共享本地库，独立演示建议使用不同子域名。

## 更新、回滚与排查

发布前备份本地数据并保留上一版完整构建。静态服务器使用版本目录原子切换，Pages 对已验证提交建立回滚分支后手动运行工作流。Vercel、Netlify 可恢复上一部署。代码回滚不会自动还原浏览器数据。白屏先查尾斜线、缓存、JS MIME 和 assets 目录。截图丢失检查 showcase 目录。导出失败检查中文字体请求与下载权限。不能写入时检查 HTTPS、浏览器锁支持、存储额度和多窗口版本冲突，先备份再恢复。
