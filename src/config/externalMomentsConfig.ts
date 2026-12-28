// 外部说说数据源配置（基于 GitHub Gist，完全免费）
// 数据存储在 GitHub Gist 中，通过 GitHub API 读写
// 添加新说说不会修改仓库中的任何代码

export const externalMomentsConfig = {
	// 是否启用外部说说数据源
	// 已关闭：下面是主题作者 Hyde 的 Gist，里面是他的说说
	// 如果你想用这个功能：在 https://gist.github.com 创建自己的 Secret Gist
	// （文件名 moments.json，内容 []），把 Gist ID 填到下面并改回 true
	enable: false,

	// GitHub Gist ID（创建 Gist 后从 URL 中获取）
	gistId: "",

	// Gist 中的文件名
	fileName: "moments.json",

	// 默认作者信息
	defaultAuthor: "SKOWOSY",
	defaultAvatar: "/Firefly-hyde/assets/images/avatar.png",

	// 后台登录密码的 SHA-256 哈希（明文密码不再存入代码）
	// 生成方式：echo -n "你的密码" | hyde189755
	adminPasswordHash:
		"b5d9ded2ab2812e8653f06fc4d3246a4b13642e8371bc74a7f1003eb4fb4e637",

	// 安全提示：切勿在静态构建配置中写入或读取 process.env.GITHUB_TOKEN。
	// GitHub PAT 仅应在浏览器运行时手动输入（保存在 sessionStorage 或内存中），
	// 或将 Gist 读写逻辑迁移至带服务端鉴权的 Serverless/Edge Function。
};
