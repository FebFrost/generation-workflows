# Anima · LoRA 加载器

[组件规范 v1](https://febfrost.github.io/local-ai-knowledge/workflows.html#comp-lora-loader) 的独立文生图试画页。复用本机 ComfyUI。与原 8200 画室并行运行，不包含其参考图输入、词库或历史图库。Python 3.10+，仅标准库。

## 安装

在仓库根目录打开 PowerShell，将第一行改为已有的模型目录。若使用 Portable 内置 Python，可将 python 替换为其 python.exe 路径。安装命令通过 Civitai API 按版本、底模、主文件类型筛选，并核验 SHA-256，不会覆盖已存在的文件。

~~~powershell
$loras = 'D:\ComfyUI_windows_portable\ComfyUI\models\loras'
python adapters/anima_lora.py --install "$loras"
python adapters/anima_panel.py --engine 8199
~~~

如站点要求登录、版本变更或下载失败，请在以下页面选中对应 **Anima** 版本，手动下载并核对哈希，按表格重命名后放入上述目录。不要使用默认的 MOSS 或 Krea 2 文件。模型不随仓库分发，使用前核对作者许可。

|页面与版本|本地约定文件名|可选触发词|Model / CLIP 初值|
|---|---|---|---|
|[AniFrame](https://civitai.red/models/3048873/animamossaniframe-anime-through-the-lens) · Anima v2.0|anima-aniframe-v2.safetensors|@anifr|0.8 / 1|
|[sekali_p](https://civitai.red/models/3005005/animamosskr2-sekalip-style) · anima v2-nor|anima-sekali-p-v2-nor.safetensors|@skp_n|0.7 / 1|

启动原有 Anima 引擎，打开 [试画页](http://127.0.0.1:18200/)。安装后刷新页面，若仍缺文件，核对引擎端口和模型搜索目录，必要时重启引擎。可用性根据引擎的 LoraLoader 列表判断，仅校验名称。该页沿用仓库 api.json 中三个基础模型的文件名。

## 验收

默认都关闭。固定种子后依次测试无 LoRA、单选、双选。建议 Euler / Simple、8 步、CFG 1 起步。触发词按钮只在点击时插入，取消勾选后自行移除。双权重由服务端限幅到 [-2,2]，CLIP 实际影响取决于文件是否含编码器权重。超过 200 万像素自动使用分块解码。

浏览器保存勾选与双权重草稿，最近 20 个任务按 ID 查询 ComfyUI 历史。载入参数恢复启用项、双权重、采样器、提示词、尺寸和种子。清空引擎历史后可用包含工作流的 PNG 回到原生编辑器。仅在本机访问，切勿公开端口。

实现入口为 adapters/anima_panel.py，注入函数为 adapters/anima_lora.py 中的 inject。可在已有服务的 prepare 之后调用，传入待提交数据、选中项、引擎认可的名称列表和采样器。仅适用于本仓库九节点图。GET /loras 返回白名单和可用性，POST /render 返回 prompt_id，GET /meta?id=任务ID 返回 studio_loras 及参数。

运行 python tests/test_anima_lora.py 检查图连接和边界条件。真实模型下载、Windows 浏览器和 GPU 出图仍待验证。
